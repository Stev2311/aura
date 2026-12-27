import Link from "next/link";
import { notFound } from "next/navigation";
import { reparer, sql, un } from "@/lib/db";
import { exiger } from "@/lib/session";
import { activite, codeConnu, nomEffectif } from "@/lib/naf";
import { nomDuChoix, precis } from "@/lib/viser";
import { nomDepartement } from "@/lib/departements";
import { nomZone } from "@/lib/zone";
import { anciennete, dateFr, joursDepuis } from "@/lib/dates";
import { phraseSignal, VIFS } from "@/lib/score";
import { REGLAGES } from "@/lib/config";
import { charger } from "@/lib/reglages";
import { depuisBase, siteDeLigne, type LigneSite, type Recherche } from "@/lib/moteur";
import { infosConnues, PROFILS } from "@/lib/profil";
import { besoinDe, phraseSite } from "@/lib/besoin";
import { budgetDe, euros } from "@/lib/budget";
import { formeCourte, rentable, villeLisible } from "@/lib/identite";
import type { TypeSignal } from "@/lib/sources/types";
import { Actualiser } from "@/composants/champs";
import { Etapes } from "@/composants/etapes";
import { Activites } from "@/composants/activites";
import { Liste, type LigneListe } from "@/composants/liste";
import { Bouton, Formulaire } from "@/composants/formulaire";
import { lancerRecherche } from "../../actions";
/** Une recherche lit des centaines d'annonces : on laisse cinq minutes. */
export const maxDuration = 300;
export const metadata = { title: "Résultats" };

type Ligne = Parameters<typeof depuisBase>[0] & LigneSite & { rang: number; precis: string | null; signal: TypeSignal; signal_date: string | null; ouverte: boolean };

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ raison?: string | string[] }> }) {
  const u = await exiger();
  const { id } = await params, { raison } = await searchParams;
  await charger();
  await reparer();
  const r = await un<Recherche>("select * from recherches where id=$1 and utilisateur=$2", [Number(id), u.id]);
  if (!r) notFound();
  const codes = JSON.parse(r.codes) as string[];
  const lieux = nomZone(JSON.parse(r.departements) as string[]);

  const vises = codes.map(nomDuChoix), fins = codes.flatMap((c) => precis(c)?.nom ?? []);
  const rappel = <>{r.offre}<span>{r.etat !== "brouillon" && r.etat !== "echec" && vises.length > 0 && <>Vous visez {vises.slice(0, 3).join(", ")}{vises.length > 3 && ` et ${vises.length - 3} autre${vises.length > 4 ? "s" : ""}`}. </>}{lieux}{r.profil !== "toutes" && `, ${PROFILS[r.profil].nom.toLowerCase()}`}{r.prix ? `, vente à ${euros(r.prix)}` : ""}. <Link href={`/recherche?offre=${encodeURIComponent(r.offre)}`}>Changer</Link></span></>;
  if (r.etat === "brouillon" || r.etat === "echec") {
    return <div className="large"><Etapes ici={2} /><h1>Qui voulez-vous viser ?</h1>
      <p className="rappel">{rappel}</p>
      {r.erreur && <p className="erreur" role="alert">{r.erreur}</p>}
      <Formulaire action={lancerRecherche} className="pile carton"><input type="hidden" name="id" value={r.id} />
        <Activites proposees={codes} />
      </Formulaire></div>;
  }

  if (r.etat === "en_cours") return <div className="large"><Actualiser /><Etapes ici={3} /><h1>Flair cherche</h1>
    <p className="rappel">{rappel}</p>
    <div className="carton"><div className="lecture" aria-hidden="true"><i /><i /><i /><i /><i /></div>
    <p role="status">Flair lit les annonces officielles, puis vérifie les entreprises une par une. Cela peut prendre jusqu'à cinq minutes. Vous pouvez quitter cette page, la recherche continue et vous la retrouverez dans vos recherches.</p></div></div>;

  const brutes = await sql<Ligne>(`select x.rang,x.precis,x.siren,x.signal,x.signal_date,e.*,exists(select 1 from fiches f where f.utilisateur=$1 and f.siren=x.siren) ouverte
    from resultats x join entreprises e using(siren) where x.recherche=$2 order by x.rang limit $3`, [u.id, r.id, REGLAGES.resultatsAffiches]);
  const besoin = besoinDe(r.offre), an = new Date().getFullYear();
  // Seulement ce que l'écran montre : le nom et le SIREN restent ici tant que la fiche n'est pas ouverte
  const lignes = brutes.map((l): LigneListe => {
    const e = depuisBase(l), d = e.details ?? null, j = joursDepuis(l.signal_date), site = siteDeLigne(l), b = budgetDe(e), creation = e.creation ? Number(e.creation.slice(0, 4)) : null;
    return {
      rang: l.rang, ouverte: l.ouverte ? { siren: e.siren, nom: e.nom } : null, activite: l.precis ?? activite(codeConnu(e.naf, e.naf25))?.nom ?? "Autre activité", ville: villeLisible(e.ville), codePostal: e.codePostal ?? "", departement: nomDepartement(e.departement ?? ""),
      evenement: phraseSignal(l.signal), vif: VIFS.includes(l.signal), quand: j === null ? "" : anciennete(j).replace(/ /g, "\u00a0"), jours: j, manque: site && phraseSite(site, besoin),
      ventes: b ? `${b.publie ? "" : "Environ "}${euros(b.ca)}${b.publie ? ` en ${b.annee}` : ""}` : "Pas encore connues", ca: b?.ca ?? null, effectif: nomEffectif(e.effectif).replace("Effectif non connu", "Non connu"), creation, age: creation ? an - creation : null, forme: formeCourte(d?.forme ?? null),
      site: !site || site.etat === "inconnu" ? "Vérifié au déblocage" : site.etat === "trouve" ? site.plus?.outils[0] ? `Oui, fait avec ${site.plus.outils[0]}` : "Oui" : site.etat === "aucun" ? "Aucun trouvé" : "À vérifier", siteEtat: site?.etat ?? "inconnu",
      tel: Boolean(l.tel), email: Boolean(l.email), etablissements: d?.etablissements ?? null, labels: d?.labels ?? [], rentable: rentable(d), infos: infosConnues({ tel: l.tel, email: l.email, site: site?.etat, ca: e.ca, effectif: e.effectif }),
    };
  });
  const publics = await sql<{ id: string; objet: string; acheteur: string; limite: string; lien: string }>("select id,objet,acheteur,limite,lien from marches where recherche=$1 and limite >= $2 order by limite limit 8", [r.id, new Date().toISOString().slice(0, 10)]);
  const reste = u.credits - u.utilises;
  return <div className="large"><Etapes ici={3} />
    <h1>{lignes.length ? `${lignes.length} entreprise${lignes.length > 1 ? "s" : ""} trouvée${lignes.length > 1 ? "s" : ""}` : "Aucune entreprise trouvée"}</h1>
    <p className="rappel">{rappel}</p>
    {r.erreur && <p className="erreur" role="alert">{r.erreur}</p>}
    {fins.length > 0 && <p className="note">Pour {fins.map((x) => `« ${x} »`).join(", ")}, Flair garde les entreprises qui le disent dans leur nom ou leur annonce officielle. Pour en voir plus, <Link href={`/recherche?offre=${encodeURIComponent(r.offre)}`}>agrandissez la zone ou ajoutez une activité proche</Link>.</p>}
    {!lignes.length && <p>Aucune entreprise ne correspond à ces activités ici. <Link href="/recherche">Élargissez avec d'autres activités ou une zone plus grande.</Link></p>}
    {lignes.length > 0 && <p className="info credits">{reste ? <><b>Le nom est caché.</b> Débloquez-le pour 1 crédit, avec l'adresse et le contact publié. Il vous en reste {reste}.</> : <><b>Vous avez utilisé vos {u.credits} crédits.</b> Vos entreprises sont dans <Link href="/fiches">Mes entreprises</Link>.</>} {reste === 0 && <Link href="/bilan">Continuer, ou nous dire ce qui manque</Link>}</p>}
    {lignes.length > 0 && <div className="mesures">
      <div className="panneau mesure"><span>Viennent de changer</span><b>{lignes.filter((l) => l.vif).length}</b><small>propriétaire, adresse, direction, création</small></div>
      <div className="panneau mesure"><span>Joignables</span><b>{lignes.filter((l) => l.tel || l.email).length}</b><small>par téléphone ou e-mail</small></div>
      <div className="panneau mesure"><span>Sans site trouvé</span><b>{lignes.filter((l) => l.siteEtat === "aucun").length}</b><small>sur {lignes.filter((l) => l.siteEtat !== "inconnu").length} vérifiées</small></div>
      <div className="panneau mesure"><span>Gagnent de l'argent</span><b>{lignes.filter((l) => l.rentable).length}</b><small>sur {lignes.filter((l) => l.rentable !== null).length} qui publient leur résultat</small></div></div>}
    {lignes.length > 0 && <Liste lignes={lignes} recherche={r.id} reste={reste} depart={VIFS.includes(raison as TypeSignal) ? phraseSignal(raison as TypeSignal) : undefined} />}
    {publics.length > 0 && <section className="publics"><h2>Ils le demandent déjà</h2><p>Des acheteurs publics cherchent en ce moment ce type de service. C'est offert, sans utiliser vos crédits.</p>
      <ul>{publics.map((m) => <li key={m.id}><a href={m.lien} target="_blank" rel="noreferrer">{m.objet}</a><span>{m.acheteur}. Réponse avant le {dateFr(m.limite)}</span></li>)}</ul><p className="note">Source BOAMP</p></section>}</div>;
}
