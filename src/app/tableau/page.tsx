import Link from "next/link";
import { redirect } from "next/navigation";
import { reparer, sql } from "@/lib/db";
import { exiger } from "@/lib/session";
import type { Statut } from "@/lib/fiches";
import { phraseSignal, VIFS } from "@/lib/score";
import { nomZone } from "@/lib/zone";
import { activite, codeConnu } from "@/lib/naf";
import { villeLisible } from "@/lib/identite";
import { anciennete, joursDepuis } from "@/lib/dates";
import type { TypeSignal } from "@/lib/sources/types";
import { Jauge } from "@/composants/graphes";
import { Bouton, Formulaire } from "@/composants/formulaire";
import { debloquerFiche } from "../actions";
export const metadata = { title: "Accueil" };
export const maxDuration = 60;

type Trouvee = { rang: number; signal: TypeSignal; signal_date: string | null; naf: string | null; naf25: string | null; ville: string | null; tel: boolean; email: boolean; ouverte: boolean };
type Fiche = { siren: string; nom: string; naf: string | null; naf25: string | null; ville: string | null; tel: string | null; statut: Statut; signal: TypeSignal };
const metier = (x: { naf: string | null; naf25: string | null }) => activite(codeConnu(x.naf, x.naf25))?.nom ?? "Autre activité";
const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? "s" : ""}`;

export default async function Page() {
  const u = await exiger();
  if (!u.accueil && !u.utilises) redirect("/bienvenue");
  await reparer();
  const [recherches, fiches, [compte], [bilan]] = await Promise.all([
    sql<{ id: number; offre: string; departements: string; etat: string; n: number }>("select r.id,r.offre,r.departements,r.etat,(select count(*)::int from resultats x where x.recherche=r.id) n from recherches r where r.utilisateur=$1 order by r.id desc limit 4", [u.id]),
    sql<Fiche>("select f.siren,e.nom,e.naf,e.naf25,e.ville,e.tel,f.statut,f.signal from fiches f join entreprises e using(siren) where f.utilisateur=$1 order by f.debloquee desc", [u.id]),
    sql<{ n: number }>("select count(distinct x.siren)::int n from resultats x join recherches r on r.id=x.recherche where r.utilisateur=$1", [u.id]),
    sql("select 1 from avis where utilisateur=$1 and page='/bilan' limit 1", [u.id]),
  ]);
  const derniere = recherches.find((r) => r.n > 0), trouvees = compte?.n ?? 0, reste = u.credits - u.utilises;
  // Le nom des entreprises non débloquées n'est même pas lu ici
  const liste = derniere ? await sql<Trouvee>(`select x.rang,x.signal,x.signal_date,e.naf,e.naf25,e.ville,(e.tel is not null) tel,(e.email is not null) email,exists(select 1 from fiches f where f.utilisateur=$1 and f.siren=x.siren) ouverte
    from resultats x join entreprises e using(siren) where x.recherche=$2 order by x.rang`, [u.id, derniere.id]) : [];
  const heure = Number(new Intl.DateTimeFormat("fr-FR", { hour: "numeric", hourCycle: "h23", timeZone: "Europe/Paris" }).format(new Date())), salut = heure >= 18 || heure < 5 ? "Bonsoir" : "Bonjour", nomme = u.prenom ? `${salut} ${u.prenom}` : salut;

  if (!trouvees && !fiches.length) return <div className="large"><div className="haut-page"><h1>{nomme}</h1></div>
    <section className="panneau bienvenue"><h2>Que vendez-vous ?</h2><p>Dites-le en quelques mots. Flair cherche les entreprises qui ont une raison de l'acheter en ce moment.</p>
      <form action="/recherche" className="je-vends"><label htmlFor="offre">Je vends</label><input id="offre" name="offre" maxLength={300} autoComplete="off" defaultValue={u.offre_defaut ?? ""} placeholder="des sites internet" /><button className="brille">Commencer</button></form>
      {recherches.length > 0 && <p className="note"><Link href={`/recherche/${recherches[0]!.id}`}>Reprendre ma dernière recherche</Link></p>}</section>
    <ol className="suite"><li><b>Flair vous montre une liste</b><p>L'activité, la ville et la raison de contacter chaque entreprise. Son nom est caché.</p></li>
      <li><b>Vous débloquez celles qui vous plaisent</b><p>1 crédit donne le nom, l'adresse et le contact publié. Vous en avez {reste} offerts.</p></li>
      <li><b>Vous les contactez</b><p>Vous notez où vous en êtes, Flair garde tout au même endroit.</p></li></ol></div>;

  const de = (...s: Statut[]) => fiches.filter((f) => s.includes(f.statut)), aContacter = de("a_contacter"), contactees = fiches.length - aContacter.length, clients = de("client").length;
  const cachees = liste.filter((l) => !l.ouverte), lien = derniere ? `/recherche/${derniere.id}` : "/recherche", enCours = recherches.find((r) => r.etat === "en_cours");
  const raisons = VIFS.map((s) => ({ s, n: liste.filter((l) => l.signal === s).length })).filter((x) => x.n).sort((a, b) => b.n - a.n), max = raisons[0]?.n ?? 1;
  const suivante = aContacter[0];
  const [quoi, pourquoi, ou, bouton] = enCours ? ["Flair cherche en ce moment", "La liste arrive en une minute environ.", `/recherche/${enCours.id}`, "Voir la recherche"]
    : reste === 0 && !bilan ? ["Vos crédits sont utilisés, et maintenant ?", "Dites-nous en une minute ce qu'on doit améliorer, et si vous continuez.", "/bilan", "Répondre"]
    : suivante ? [`Contactez ${suivante.nom}`, `${phraseSignal(suivante.signal)}. ${suivante.tel ? "Son téléphone est affiché." : "Vous verrez comment la joindre."}`, `/fiches/${suivante.siren}`, "Voir comment la joindre"]
    : reste > 0 && cachees.length ? [fiches.length ? "Débloquez la prochaine entreprise" : "Débloquez votre première entreprise", `${cachees.length > 1 ? `${cachees.length} vous attendent` : "Une vous attend"} dans votre dernière recherche. Choisissez celle qui vous plaît.`, lien, "Voir la liste"]
    : ["Lancez une nouvelle recherche", "Autre offre, autre ville ou toute la France.", "/recherche", "Nouvelle recherche"];
  const parcours: [string, number, string, string][] = [
    ["Trouvées", trouvees, "par vos recherches, le nom est caché", lien],
    ["Débloquées", fiches.length, "vous avez leur nom et leur contact", "/fiches"],
    ["Contactées", contactees, contactees ? "vous leur avez parlé ou écrit" : "notez-le après votre premier appel", "/fiches"],
    ["Clients", clients, clients ? "elles ont dit oui" : "bientôt la première", "/fiches?statut=client"]];

  return <div className="large">
    <div className="haut-page"><h1>{nomme}</h1><Link className="bouton simple" href="/recherche">Nouvelle recherche</Link></div>
    <section className="maintenant"><div><small>À faire maintenant</small><h2>{quoi}</h2><p>{pourquoi}</p></div><Link className="bouton" href={ou!}>{bouton}</Link></section>
    <ol className="parcours-app">{parcours.map(([t, n, d, h]) => <li key={t}><Link href={h} className="panneau"><span>{t}</span><b>{n}</b><small>{d}</small></Link></li>)}</ol>
    <div className="bord">
      <div>
        {aContacter.length > 0 && <section className="panneau"><div className="tete-panneau"><div><h2>À contacter</h2><p className="sous">Vous les avez débloquées, il reste à leur parler</p></div>{aContacter.length > 5 && <Link className="lien" href="/fiches?statut=a_contacter">Tout voir</Link>}</div>
          <ul className="a-faire">{aContacter.slice(0, 5).map((f) => <li key={f.siren}><Link href={`/fiches/${f.siren}`}><span className="sigle" aria-hidden="true">{f.nom[0]}</span><span><b>{f.nom}</b><small>{metier(f)}, {villeLisible(f.ville)}</small></span><span className={VIFS.includes(f.signal) ? "raison" : "raison calme"}>{phraseSignal(f.signal)}</span><span className="pastille">{f.tel ? "Appeler" : "Voir"}</span></Link></li>)}</ul></section>}
        {cachees.length > 0 && derniere && <section className="panneau"><div className="tete-panneau"><div><h2>À débloquer</h2><p className="sous">Les plus proches de votre offre « {derniere.offre} »</p></div><Link className="lien" href={lien}>Voir les {liste.length}</Link></div>
          <ul className="a-faire cachees">{cachees.slice(0, 5).map((l) => { const j = joursDepuis(l.signal_date); return <li key={l.rang}><div><span className="sigle cadenas" aria-hidden="true" /><span><b>{metier(l)}</b><small>{villeLisible(l.ville)}{l.tel || l.email ? `, ${l.tel && l.email ? "téléphone et e-mail" : l.tel ? "téléphone" : "e-mail"}` : ""}</small></span>
            <span className={VIFS.includes(l.signal) ? "raison" : "raison calme"}>{phraseSignal(l.signal)}{VIFS.includes(l.signal) && j !== null && <small>{anciennete(j)}</small>}</span>
            {reste > 0 ? <Formulaire action={debloquerFiche}><input type="hidden" name="recherche" value={derniere.id} /><input type="hidden" name="rang" value={l.rang} /><Bouton genre="simple" attente="Un instant">Débloquer</Bouton></Formulaire> : <span className="pastille">Plus de crédit</span>}</div></li>; })}</ul></section>}
      </div>
      <div>
        <section className="panneau"><Jauge part={u.credits ? reste / u.credits : 0}><b className="chiffre">{reste}</b><span className="sous">crédit{reste > 1 ? "s" : ""} sur {u.credits}</span></Jauge>
          <p className="note centre">1 crédit débloque une entreprise, avec son nom, son adresse et le contact qu'elle publie. Chercher ne coûte aucun crédit.</p></section>
        {raisons.length > 0 && <section className="panneau"><h2>Ce qui vient de leur arriver</h2><p className="sous">Des changements récents, publiés au bulletin officiel, qui donnent une raison de les appeler</p>
          <ul className="raisons">{raisons.map(({ s, n }) => <li key={s}><Link href={`${lien}?raison=${s}`}><span>{phraseSignal(s).replace("Vient d", "Viennent d").replace("être créée", "être créées").replace("son capital", "leur capital").replace("Recrute", "Recrutent")}</span><b>{n}</b><i style={{ width: `${Math.max(6, n / max * 100)}%` }} /></Link></li>)}</ul></section>}
        <section className="panneau"><h2>Vos recherches</h2><ul className="passees">{recherches.slice(0, 3).map((r) => <li key={r.id}><Link href={`/recherche/${r.id}`}>{r.offre}</Link><span>{nomZone(JSON.parse(r.departements) as string[])}</span><b>{r.etat === "en_cours" ? "En cours" : r.etat === "brouillon" ? "À terminer" : r.etat === "echec" ? "À relancer" : pluriel(r.n, "entreprise")}</b></li>)}</ul></section>
      </div>
    </div></div>;
}
