import Link from "next/link";
import { sql } from "@/lib/db";
import { exiger } from "@/lib/session";
import { OFFRES } from "@/lib/config";
import { STATUTS, type Statut } from "@/lib/fiches";
import { phraseSignal, VIFS } from "@/lib/score";
import { nomDepartement } from "@/lib/departements";
import { activite, codeConnu } from "@/lib/naf";
import { villeLisible } from "@/lib/identite";
import { dateFr } from "@/lib/dates";
import type { TypeSignal } from "@/lib/sources/types";
import { Courbe, Jauge } from "@/composants/graphes";
export const metadata = { title: "Tableau de bord" };

const PERIODES = [15, 30, 45], JOUR = 86_400_000;
const COULEURS: Record<Statut, string> = { a_contacter: "#4A4A54", contacte: "#8C1030", repondu: "#C42650", client: "#F39BAF", refus: "#2A2A30" } as Record<Statut, string>;
/** « 12 entreprises viennent de changer de propriétaire » : l'événement le plus fréquent, dit en toutes lettres. */
const DIRE: Partial<Record<TypeSignal, [string, string]>> = { reprise: ["a changé de propriétaire", "ont changé de propriétaire"], creation: ["vient d'être créée", "viennent d'être créées"], demenagement: ["a déménagé", "ont déménagé"], direction: ["a une nouvelle direction", "ont une nouvelle direction"], capital: ["a modifié son capital", "ont modifié leur capital"], recrutement: ["recrute", "recrutent"] } as Partial<Record<TypeSignal, [string, string]>>;

export default async function Page({ searchParams }: { searchParams: Promise<{ jours?: string | string[] }> }) {
  const u = await exiger();
  const demande = Number((await searchParams).jours), n = PERIODES.includes(demande) ? demande : 30;
  const [trouvees, fiches, recherches] = await Promise.all([
    sql<{ siren: string; signal: TypeSignal; signal_date: string | null; joignable: boolean; site_etat: string | null }>(`select distinct on (x.siren) x.siren,x.signal,x.signal_date,(e.tel is not null or e.email is not null) joignable,e.site_etat
      from resultats x join recherches r on r.id=x.recherche join entreprises e on e.siren=x.siren where r.utilisateur=$1 order by x.siren,x.recherche desc limit 5000`, [u.id]),
    sql<{ siren: string; nom: string; naf: string | null; naf25: string | null; ville: string | null; tel: string | null; statut: Statut; signal: TypeSignal; debloquee: string }>("select f.siren,e.nom,e.naf,e.naf25,e.ville,e.tel,f.statut,f.signal,f.debloquee from fiches f join entreprises e using(siren) where f.utilisateur=$1 order by f.debloquee desc", [u.id]),
    sql<{ id: number; offre: string; departements: string; cree: string; etat: string; n: number }>("select r.id,r.offre,r.departements,r.cree,r.etat,(select count(*)::int from resultats x where x.recherche=r.id) n from recherches r where r.utilisateur=$1 order by r.id desc limit 5", [u.id]),
  ]);
  const heure = Number(new Intl.DateTimeFormat("fr-FR", { hour: "numeric", hourCycle: "h23", timeZone: "Europe/Paris" }).format(new Date())), salut = heure >= 18 || heure < 5 ? "Bonsoir" : "Bonjour";
  const reste = u.credits - u.utilises;
  if (!trouvees.length && !fiches.length) return <div className="large"><div className="haut-page"><h1>{salut}</h1></div>
    <section className="panneau bienvenue"><h2>Que vendez-vous ?</h2><p>Dites-le en quelques mots. Flair cherche les entreprises qui ont une raison de l'acheter, et ce tableau se remplit tout seul.</p>
      <form action="/recherche" className="je-vends"><label htmlFor="offre">Je vends</label><input id="offre" name="offre" maxLength={300} autoComplete="off" placeholder="des sites internet" /><button className="brille">Commencer</button></form>
      {recherches.length > 0 && <p className="note"><Link href={`/recherche/${recherches[0]!.id}`}>Reprendre ma dernière recherche</Link></p>}</section></div>;

  const aujourdhui = new Date(new Date().toISOString().slice(0, 10)).getTime(), debut = aujourdhui - (n - 1) * JOUR;
  const vifs = trouvees.filter((t) => t.signal_date && VIFS.includes(t.signal) && Date.parse(t.signal_date.slice(0, 10)) >= debut);
  let total = 0;
  const points = Array.from({ length: n }, (_, i) => { const d = new Date(debut + i * JOUR), cle = d.toISOString().slice(0, 10), plus = vifs.filter((v) => v.signal_date!.slice(0, 10) === cle).length; total += plus;
    return { jour: d.toLocaleDateString("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" }), long: d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }), total, plus }; });
  const joignables = trouvees.filter((t) => t.joignable).length, part = trouvees.length ? Math.round(joignables / trouvees.length * 100) : 0;
  const semaine = new Date(Date.now() - 7 * JOUR).toISOString(), recentes = fiches.filter((f) => f.debloquee >= semaine).length, contactees = fiches.filter((f) => f.statut !== "a_contacter").length;
  const parType = new Map<TypeSignal, number>(); for (const v of vifs) if (DIRE[v.signal]) parType.set(v.signal, (parType.get(v.signal) ?? 0) + 1);
  const [type, combien] = [...parType].sort((a, b) => b[1] - a[1])[0] ?? [null, 0], joint = vifs.filter((v) => v.signal === type && v.joignable).length;
  const suivi = (Object.keys(STATUTS) as Statut[]).map((s) => ({ s, n: fiches.filter((f) => f.statut === s).length })), aFaire = fiches.filter((f) => f.statut === "a_contacter").slice(0, 5), derniere = recherches[0];
  return <div className="large">
    <div className="haut-page"><h1>{salut}</h1><div className="outils">
      <nav className="periode" aria-label="Période">{PERIODES.map((p) => <Link key={p} href={`/tableau?jours=${p}`} aria-current={p === n ? "true" : undefined} scroll={false}>{p} jours</Link>)}</nav>
      <Link className="bouton" href="/recherche">Nouvelle recherche</Link></div></div>
    <div className="bord">
      <div>
        <div className="mesures trois">
          <div className="panneau mesure"><span>Trouvées</span><b>{trouvees.length}</b><small>en {recherches.length > 4 ? "plusieurs recherches" : `${recherches.length} recherche${recherches.length > 1 ? "s" : ""}`}</small></div>
          <div className="panneau mesure"><span>Ouvertes</span><b>{fiches.length}</b><small>{recentes ? <><i>{recentes} de plus</i> cette semaine</> : "aucune cette semaine"}</small></div>
          <div className="panneau mesure"><span>Contactées</span><b>{contactees}</b><small>{fiches.length ? `sur ${fiches.length} ouverte${fiches.length > 1 ? "s" : ""}` : "ouvrez-en une pour commencer"}</small></div>
        </div>
        <section className="panneau"><div className="tete-panneau"><div><b className="chiffre">{total}</b><p className="sous">Entreprises où quelque chose vient de changer, sur {n} jours</p></div></div>
          <Courbe key={n} points={points} quoi={total > 1 ? "changements" : "changement"} /></section>
        <div className="deux-panneaux">
          <section className="panneau constat"><h2 className="titre-ico"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v3M12 18v3M3 12h3M18 12h3M6 6l1.8 1.8M16.2 16.2 18 18M18 6l-1.8 1.8M7.8 16.2 6 18" /></svg>À saisir</h2>
            <p>{type ? <><b>{combien} entreprise{combien > 1 ? "s" : ""}</b> {DIRE[type]![combien > 1 ? 1 : 0]} ces {n} derniers jours{joint > 0 ? <>, dont <b>{joint} que vous pouvez joindre</b> tout de suite.</> : "."}</> : <>Rien n'a bougé ces {n} derniers jours. <b>Élargissez votre zone</b> pour en voir plus.</>}</p>
            <Link className="bouton simple" href={type && derniere ? `/recherche/${derniere.id}` : "/recherche"}>{type ? "Voir la liste" : "Chercher ailleurs"}</Link></section>
          <section className="panneau"><h2 className="titre-ico">Suivi de vos clients</h2>
            <div className="segments" aria-hidden="true">{fiches.length ? suivi.filter((x) => x.n).map((x) => <i key={x.s} style={{ flex: x.n, "--c": COULEURS[x.s] ?? "#4A4A54" } as React.CSSProperties} />) : <i style={{ flex: 1, "--c": "#2A2A30" } as React.CSSProperties} />}</div>
            <ul className="legende">{suivi.map((x) => <li key={x.s} style={{ "--c": COULEURS[x.s] ?? "#4A4A54" } as React.CSSProperties}>{STATUTS[x.s]}<b>{x.n}</b></li>)}</ul></section>
        </div>
        {aFaire.length > 0 && <section className="panneau"><div className="tete-panneau"><h2>À contacter</h2><Link className="lien" href="/fiches?statut=a_contacter">Tout voir</Link></div>
          <ul className="a-faire">{aFaire.map((f) => <li key={f.siren}><Link href={`/fiches/${f.siren}`}><span className="sigle" aria-hidden="true">{f.nom[0]}</span><span><b>{f.nom}</b><small>{activite(codeConnu(f.naf, f.naf25))?.nom ?? "Autre activité"}, {villeLisible(f.ville)}</small></span><span className={VIFS.includes(f.signal) ? "raison" : "raison calme"}>{phraseSignal(f.signal)}</span><span className="pastille">{f.tel ? "Appeler" : "Ouvrir"}</span></Link></li>)}</ul></section>}
      </div>
      <div>
        <section className="panneau"><Jauge part={u.credits ? u.utilises / u.credits : 0}><b className="chiffre">{reste}</b><span className="sous">entreprise{reste > 1 ? "s" : ""} à ouvrir</span></Jauge>
          <p className="note" style={{ textAlign: "center", margin: ".2rem 0 1rem" }}>{u.utilises} ouverte{u.utilises > 1 ? "s" : ""} sur {u.credits}, formule {(OFFRES[u.offre as keyof typeof OFFRES] ?? OFFRES.gratuit).nom}</p>
          <Link className="bouton simple" href="/fiches" style={{ width: "100%" }}>Voir mes clients</Link></section>
        <section className="panneau"><p className="sous">Joignables par téléphone ou e-mail</p><div className="tete-panneau" style={{ margin: ".45rem 0 .9rem", alignItems: "baseline" }}><b className="chiffre">{joignables}</b><span className="sous">{part} %</span></div>
          <div className="graduation" aria-hidden="true">{Array.from({ length: 50 }, (_, k) => <i key={k} className={k < part / 2 ? "plein" : undefined} />)}</div></section>
        {derniere && <section className="panneau"><h2>Dernière recherche</h2><dl className="fiche-mini">
          <div><dt>Offre</dt><dd>{derniere.offre}</dd></div><div><dt>Zone</dt><dd>{(JSON.parse(derniere.departements) as string[]).map(nomDepartement).join(", ")}</dd></div><div><dt>Date</dt><dd>{dateFr(derniere.cree)}</dd></div>
          <div><dt>État</dt><dd><span className="pastille">{derniere.etat === "en_cours" ? "En cours" : derniere.etat === "brouillon" ? "À terminer" : `${derniere.n} trouvée${derniere.n > 1 ? "s" : ""}`}</span></dd></div></dl>
          <Link className="bouton simple" href={`/recherche/${derniere.id}`} style={{ width: "100%", marginTop: "1.1rem" }}>Ouvrir</Link></section>}
      </div>
    </div></div>;
}
