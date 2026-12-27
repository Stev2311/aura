import "server-only";
import { Pool, type PoolClient } from "pg";

/**
 * Base Postgres (Neon sur Vercel). Tout est asynchrone.
 * `sql` pour une requête simple, `tx` pour un groupe tout-ou-rien.
 */
const SCHEMA = `
create table if not exists utilisateurs(
  id serial primary key, email text not null unique, passe text, cree text not null,
  verifie boolean not null default false, admin boolean not null default false, google text unique,
  client_stripe text unique, abonnement text, abonnement_fin text,
  offre text not null default 'gratuit', credits integer not null, utilises integer not null default 0,
  check (utilises <= credits));
create table if not exists sessions(jeton text primary key, utilisateur integer not null references utilisateurs(id) on delete cascade, expire bigint not null);
create table if not exists jetons(jeton text primary key, type text not null, utilisateur integer references utilisateurs(id) on delete cascade, expire bigint not null);
create table if not exists reglages(cle text primary key, valeur text not null);
create table if not exists factures(id text primary key, cree text not null);
create table if not exists recherches(
  id serial primary key, utilisateur integer not null references utilisateurs(id) on delete cascade,
  offre text not null, departements text not null, codes text not null, taille text not null, cree text not null,
  etat text not null default 'prete', erreur text);
create index if not exists i_recherches on recherches(utilisateur, id);
create table if not exists entreprises(
  siren text primary key, nom text not null, naf text, naf25 text, adresse text, code_postal text, ville text, departement text,
  effectif text, creation text, maj text not null);
create table if not exists resultats(
  recherche integer not null references recherches(id) on delete cascade, siren text not null references entreprises(siren) on delete cascade,
  score integer not null, raisons text not null, signal text not null, signal_date text, source text not null,
  primary key(recherche, siren));
create table if not exists fiches(
  utilisateur integer not null references utilisateurs(id) on delete cascade, siren text not null references entreprises(siren) on delete cascade,
  recherche integer references recherches(id) on delete set null, offre text not null, raisons text not null, score integer not null,
  signal text not null, signal_date text, source text not null,
  debloquee text not null, statut text not null default 'a_contacter', note text not null default '', message text not null default '',
  primary key(utilisateur, siren));
create table if not exists oppositions(siren text primary key, email text, cree text not null);
alter table recherches add column if not exists prix integer;
alter table resultats add column if not exists precis text;
alter table entreprises add column if not exists enseigne text;
alter table entreprises add column if not exists ca bigint;
alter table entreprises add column if not exists ca_annee integer;
alter table entreprises add column if not exists site_etat text;
alter table entreprises add column if not exists site_url text;
alter table entreprises add column if not exists site_constats text;
alter table entreprises add column if not exists site_maj text;
alter table recherches add column if not exists lancee text;
alter table entreprises add column if not exists lat double precision;
alter table entreprises add column if not exists lon double precision;
alter table entreprises add column if not exists email text;
alter table entreprises add column if not exists tel text;
alter table entreprises add column if not exists contact_source text;
alter table entreprises add column if not exists details text;
alter table entreprises add column if not exists site_plus text;
alter table entreprises add column if not exists historique text;
alter table entreprises add column if not exists historique_maj text;
alter table resultats add column if not exists rang integer;
update resultats r set rang=n.rang from (select recherche,siren,row_number() over (partition by recherche order by score desc, signal_date desc, siren) rang from resultats where recherche in (select recherche from resultats where rang is null)) n where r.rang is null and n.recherche=r.recherche and n.siren=r.siren;
alter table utilisateurs add column if not exists prenom text;
alter table utilisateurs add column if not exists societe text;
alter table utilisateurs add column if not exists offre_defaut text;
alter table utilisateurs add column if not exists zone_defaut text;
alter table utilisateurs add column if not exists accueil text;
alter table utilisateurs add column if not exists lancement boolean not null default false;
alter table utilisateurs add column if not exists fondateur text;
alter table utilisateurs add column if not exists fondateur_offre text;
create table if not exists ecartees(siren text primary key, maj text not null);
create table if not exists lieux(departement text not null, nom text not null, cle text not null, lat double precision not null, lon double precision not null, site text, tel text, email text);
create index if not exists i_lieux on lieux(departement, cle);
create table if not exists lieux_maj(departement text primary key, n integer not null, maj text not null);
create table if not exists marches(
  recherche integer not null references recherches(id) on delete cascade, id text not null, objet text not null, acheteur text not null, limite text not null, lien text not null,
  primary key(recherche, id));
create table if not exists avis(id serial primary key, utilisateur integer not null references utilisateurs(id) on delete cascade, page text not null, texte text not null, cree text not null);
alter table avis add column if not exists contact text;
alter table avis add column if not exists suite text;
create table if not exists joignables(siren text primary key, tel text, email text, site text, genre text not null, departement text, source text not null, maj text not null);
alter table joignables add column if not exists nom text;
alter table joignables add column if not exists reseaux text;
create index if not exists i_joignables on joignables(genre, departement);
alter table recherches add column if not exists profil text not null default 'toutes';
alter table utilisateurs add column if not exists profil_defaut text;
alter table entreprises add column if not exists capital bigint;
create table if not exists mesures(jour text primary key, valeur text not null);
create table if not exists travaux(cle text primary key, valeur text not null, maj text not null);
create table if not exists compteurs(cle text primary key, total integer not null, expire bigint not null);
`;

const g = globalThis as unknown as { bassin?: Pool; prete?: Promise<void> };
/**
 * Flair vit dans son propre espace (« flair ») : la base peut servir à un autre projet sans que les tables se mélangent.
 * On prend l'adresse directe, car l'adresse partagée de Neon ignore le réglage search_path.
 */
export const ESPACE = "flair";
const adresseBase = () => process.env.DATABASE_URL_UNPOOLED || process.env.POSTGRES_URL_NON_POOLING || process.env.DATABASE_URL || process.env.POSTGRES_URL;
/** Vrai dès que la base est branchée sur Vercel. */
export const baseBranchee = () => Boolean(adresseBase());
function bassin(): Pool {
  if (!g.bassin) {
    const url = adresseBase();
    if (!url) throw new Error("DATABASE_URL manquant");
    g.bassin = new Pool({ connectionString: url, options: `-c search_path=${ESPACE}`, max: Number(process.env.PG_MAX) || 3, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 10_000 });
    // Neon coupe les connexions inactives en se mettant en veille : on en ouvrira une autre, sans faire tomber la page.
    g.bassin.on("error", (e) => console.warn("Connexion inactive fermée par la base", e.message));
  }
  return g.bassin;
}
/** Refuse de travailler si l'espace n'est pas le bon : mieux vaut une panne que d'écrire chez le voisin. */
async function verifierEspace() {
  const { rows } = await bassin().query("select current_schema() as espace");
  if (rows[0]?.espace !== ESPACE) throw new Error("Espace de base incorrect");
}
/**
 * Demandé par le propriétaire le 26 décembre 2026 : repartir d'un compte neuf avec la même adresse.
 * L'ancien compte est mis de côté, pas effacé. Ne se fait qu'une fois, et jamais sur un compte créé après.
 */
async function libererAdresse() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase(); if (!email) return;
  const c = await bassin().connect();
  try {
    await c.query("begin");
    const fait = await c.query("insert into travaux(cle,valeur,maj) values('liberer-adresse','fait',$1) on conflict(cle) do nothing returning cle", [new Date().toISOString()]);
    if (fait.rowCount) {
      const u = await c.query("update utilisateurs set email='ancien-'||id||'-'||email, admin=false, google=null where email=$1 and cree < '2026-12-26T21:30:00Z' returning id", [email]);
      for (const { id } of u.rows) await c.query("delete from sessions where utilisateur=$1", [id]);
      console.log(`Adresse du propriétaire libérée, ${u.rowCount} compte mis de côté`);
    }
    // Son nouveau compte, créé avant l'offre de lancement, reçoit les mêmes crédits que les premiers inscrits
    if ((await c.query("insert into travaux(cle,valeur,maj) values('credits-proprietaire','fait',$1) on conflict(cle) do nothing returning cle", [new Date().toISOString()])).rowCount) await c.query("update utilisateurs set credits=15 where email=$1 and offre='gratuit' and credits=10", [email]);
    await c.query("commit");
  } catch (e) { await c.query("rollback").catch(() => {}); throw e; } finally { c.release(); }
}
/** Crée les tables une seule fois par instance. Le verrou évite que deux instances les créent en même temps. */
export function pret(): Promise<void> {
  if (!g.prete) g.prete = (async () => { await bassin().query(`select pg_advisory_lock(7300124); create schema if not exists ${ESPACE}; select pg_advisory_unlock(7300124);`); await verifierEspace(); await bassin().query(`begin; select pg_advisory_xact_lock(7300124); ${SCHEMA} commit;`); await libererAdresse(); })().catch((e) => { g.prete = undefined; throw e; });
  return g.prete;
}

export type Ligne = Record<string, unknown>;
export async function sql<T = Ligne>(texte: string, params: unknown[] = []): Promise<T[]> {
  await pret();
  return (await bassin().query(texte, params)).rows as T[];
}
export const un = async <T = Ligne>(texte: string, params: unknown[] = []): Promise<T | undefined> => (await sql<T>(texte, params))[0];

export type Tx = { q: <T = Ligne>(texte: string, params?: unknown[]) => Promise<T[]>; un: <T = Ligne>(texte: string, params?: unknown[]) => Promise<T | undefined> };
/** Transaction : tout réussit, ou rien n'est écrit. */
export async function tx<R>(travail: (t: Tx) => Promise<R>): Promise<R> {
  await pret();
  const c: PoolClient = await bassin().connect();
  try {
    await c.query("begin");
    const t: Tx = { q: async (s, p = []) => (await c.query(s, p)).rows as never[], un: async (s, p = []) => ((await c.query(s, p)).rows[0] as never) };
    const r = await travail(t);
    await c.query("commit");
    return r;
  } catch (e) { await c.query("rollback").catch(() => {}); throw e; }
  finally { c.release(); }
}

export const maintenant = () => new Date().toISOString();

/** Limite simple : au plus `max` actions par fenêtre. Faux si dépassé. */
export async function autorise(cle: string, max: number, fenetreMs: number): Promise<boolean> {
  return tx(async (t) => {
    const now = Date.now();
    await t.q("delete from compteurs where expire < $1", [now]);
    await t.q("insert into compteurs(cle,total,expire) values($1,1,$2) on conflict(cle) do update set total=compteurs.total+1", [cle, now + fenetreMs]);
    return ((await t.un("select total from compteurs where cle=$1", [cle])) as { total: number }).total <= max;
  });
}

/** Une recherche coupée ne reste pas « en cours ». On laisse six minutes, le temps qu'une autre instance la termine. */
export async function reparer() {
  if (process.env.OUTILS) return;
  await sql("update recherches set etat='echec', erreur='La recherche a été interrompue. Relancez-la.' where etat='en_cours' and (lancee is null or lancee < $1)", [new Date(Date.now() - 360_000).toISOString()]).catch(() => {});
}
