"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { debloquerFiche } from "@/app/actions";
import { Bouton, Formulaire } from "./formulaire";

/** Ce que le navigateur reçoit. Le nom et le SIREN n'y sont que pour les fiches déjà ouvertes. */
export type LigneListe = {
  rang: number; ouverte: { siren: string; nom: string } | null; activite: string; ville: string; codePostal: string; departement: string;
  evenement: string; vif: boolean; quand: string; jours: number | null; manque: string | null;
  ventes: string; ca: number | null; effectif: string; creation: number | null; age: number | null; forme: string | null;
  site: string; siteEtat: string; tel: boolean; email: boolean; etablissements: number | null; labels: string[]; rentable: boolean | null; infos: string[];
};
type Cle = "evenement" | "activite" | "ville" | "ventes" | "effectif" | "age" | "site" | "departement";
const VENTES = ["Moins de 250 000 €", "250 000 € à 1 million", "Plus de 1 million", "Pas encore connues"];
const AGES = ["Moins de 2 ans", "2 à 5 ans", "5 à 15 ans", "Plus de 15 ans", "Non connue"];
const SITES: Record<string, string> = { trouve: "Avec un site", aucun: "Sans site trouvé", possible: "À vérifier", inconnu: "À vérifier" };
const lire: Record<Cle, (l: LigneListe) => string> = {
  evenement: (l) => l.evenement, activite: (l) => l.activite, ville: (l) => l.ville, departement: (l) => l.departement, effectif: (l) => l.effectif, site: (l) => SITES[l.siteEtat] ?? "À vérifier",
  ventes: (l) => VENTES[l.ca === null ? 3 : l.ca < 250_000 ? 0 : l.ca <= 1_000_000 ? 1 : 2]!,
  age: (l) => AGES[l.age === null ? 4 : l.age < 2 ? 0 : l.age < 5 ? 1 : l.age < 15 ? 2 : 3]!,
};
const FILTRES: [Cle, string][] = [["evenement", "Ce qui s'est passé"], ["activite", "Activité"], ["departement", "Département"], ["ville", "Ville"], ["ventes", "Ventes"], ["effectif", "Salariés"], ["age", "Ancienneté"], ["site", "Site"]];
const TRIS = { adaptees: "Les plus adaptées", completes: "Les plus d'informations", recentes: "Les plus récentes", ventes: "Les plus grosses ventes", anciennes: "Les plus anciennes", ville: "Par ville" };
type Tri = keyof typeof TRIS;
const COMPARER: Record<Tri, (a: LigneListe, b: LigneListe) => number> = {
  adaptees: (a, b) => a.rang - b.rang, completes: (a, b) => b.infos.length - a.infos.length || a.rang - b.rang, recentes: (a, b) => (a.jours ?? 1e9) - (b.jours ?? 1e9) || a.rang - b.rang, ventes: (a, b) => (b.ca ?? -1) - (a.ca ?? -1) || a.rang - b.rang,
  anciennes: (a, b) => (b.age ?? -1) - (a.age ?? -1) || a.rang - b.rang, ville: (a, b) => a.ville.localeCompare(b.ville, "fr") || a.rang - b.rang,
};
const PAR_PAGE = 30;

export function Liste({ lignes, recherche, reste, depart }: { lignes: LigneListe[]; recherche: number; reste: number; depart?: string }) {
  const [choix, setChoix] = useState<Partial<Record<Cle, string>>>(depart ? { evenement: depart } : {}), [tri, setTri] = useState<Tri>("adaptees");
  const [joignable, setJoignable] = useState(false), [gagne, setGagne] = useState(false), [montre, setMontre] = useState(false), [n, setN] = useState(PAR_PAGE), [deplie, setDeplie] = useState<number | null>(null);
  const calme = useReducedMotion();
  const passe = (l: LigneListe, sauf?: Cle) => FILTRES.every(([c]) => c === sauf || !choix[c] || lire[c](l) === choix[c]) && (!joignable || l.tel || l.email) && (!gagne || l.rentable === true);
  const vues = useMemo(() => lignes.filter((l) => passe(l)).sort(COMPARER[tri]), [lignes, choix, joignable, gagne, tri]); // eslint-disable-line react-hooks/exhaustive-deps
  const options = (c: Cle) => {
    const total = new Map<string, number>(); for (const l of lignes) if (passe(l, c)) total.set(lire[c](l), (total.get(lire[c](l)) ?? 0) + 1);
    if (choix[c] && !total.has(choix[c]!)) total.set(choix[c]!, 0);
    const ordre = c === "ventes" ? VENTES : c === "age" ? AGES : null;
    return [...total].sort(ordre ? ([a], [b]) => ordre.indexOf(a) - ordre.indexOf(b) : ([a, x], [b, y]) => y - x || a.localeCompare(b, "fr"));
  };
  const actifs = Object.values(choix).filter(Boolean).length + Number(joignable) + Number(gagne);
  const effacer = () => { setChoix({}); setJoignable(false); setGagne(false); setN(PAR_PAGE); };
  const ouvrir = (l: LigneListe) => l.ouverte ? <Link className="bouton simple" href={`/fiches/${l.ouverte.siren}`}>Voir l'entreprise</Link>
    : reste > 0 ? <Formulaire action={debloquerFiche}><input type="hidden" name="recherche" value={recherche} /><input type="hidden" name="rang" value={l.rang} /><Bouton attente="Un instant">Débloquer</Bouton></Formulaire>
    : <span className="note">Plus de crédit</span>;
  return <div className="tableau">
    <div className="commandes">
      <button type="button" className="bouton simple bascule" aria-expanded={montre} onClick={() => setMontre(!montre)}>{montre ? "Fermer" : actifs ? `Filtres, ${actifs}` : "Filtres"}</button>
      <label className="trier"><span>Trier</span><select value={tri} onChange={(e) => setTri(e.target.value as Tri)}>{Object.entries(TRIS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      <div className={montre ? "filtres ouvert" : "filtres"} role="group" aria-label="Filtres">
        {FILTRES.map(([c, nom]) => { const o = options(c); return (o.length > 1 || choix[c]) && <select key={c} aria-label={nom} value={choix[c] ?? ""} className={choix[c] ? "actif" : undefined} onChange={(e) => { setChoix({ ...choix, [c]: e.target.value || undefined }); setN(PAR_PAGE); }}>
          <option value="">{nom}</option>{o.map(([v, k]) => <option key={v} value={v}>{v} ({k})</option>)}</select>; })}
        <label className="puce"><input type="checkbox" checked={joignable} onChange={(e) => setJoignable(e.target.checked)} />Joignable</label>
        <label className="puce"><input type="checkbox" checked={gagne} onChange={(e) => setGagne(e.target.checked)} />Gagne de l'argent</label>
        {actifs > 0 && <button type="button" className="lien" onClick={effacer}>Tout effacer</button>}
      </div>
      <p role="status" className="bilan">{actifs > 0 ? <><b>{vues.length}</b> sur {lignes.length} avec vos filtres</> : tri === "adaptees" ? "Les plus proches de votre offre sont en haut" : ""}</p></div>
    {!vues.length && <p className="info">Aucune entreprise avec ces filtres. <button type="button" className="lien" onClick={effacer}><b>Tout effacer</b></button></p>}
    <div className="colonnes" aria-hidden="true"><span>Entreprise</span><span>Pourquoi la contacter</span><span>Ventes par an</span><span>Salariés</span><span>Joignable par</span></div>
    <ul className="rangs">{vues.slice(0, n).map((l) => { const plein = deplie === l.rang; return <motion.li key={l.rang} layout={calme ? false : "position"} transition={{ type: "spring", stiffness: 420, damping: 40 }} className={plein ? "plein" : undefined}>
      <div className="r-qui"><span className={l.ouverte ? "sigle" : "sigle cadenas"} aria-hidden="true">{l.ouverte?.nom[0]}</span><h2>{l.ouverte?.nom ?? l.activite}</h2><p>{l.ouverte ? `${l.activite}, ` : ""}{l.ville}</p></div>
      <div className="r-raison">{l.vif || !l.manque ? <><b className={l.vif ? "vif" : undefined}>{l.evenement}</b>{l.quand && <span>{l.quand}</span>}</> : null}{l.manque && <b className="vif">{l.manque}</b>}</div>
      <div className="r-fait"><small>Ventes par an</small><span>{l.ventes}</span></div>
      <div className="r-fait"><small>Salariés</small><span>{l.effectif.replace(" salariés", "").replace(" salarié", "")}</span></div>
      <div className="r-fait"><small>Joignable par</small><span>{l.tel && l.email ? "Téléphone, e-mail" : l.tel ? "Téléphone" : l.email ? "E-mail" : "Adresse"}</span></div>
      <div className="r-agir">{ouvrir(l)}<button type="button" className="deplier" aria-expanded={plein} aria-label={plein ? "Moins de détails" : "Plus de détails"} onClick={() => setDeplie(plein ? null : l.rang)}><span>{plein ? "Moins" : "Détails"}</span></button></div>
      {plein && <motion.dl className="faits" initial={calme ? false : { opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}>
        <div><dt>Informations connues</dt><dd>{l.infos.length} sur 5<small>{l.infos.join(", ")}</small></dd></div><div><dt>Créée en</dt><dd>{l.creation ?? "Non connue"}</dd></div>{l.forme && <div><dt>Forme</dt><dd>{l.forme}</dd></div>}
        <div><dt>Site internet</dt><dd>{l.site}</dd></div>{l.rentable !== null && <div><dt>Dernier résultat publié</dt><dd>{l.rentable ? "Gagne de l'argent" : "En perte"}</dd></div>}
        {l.codePostal && <div><dt>Code postal</dt><dd>{l.codePostal}</dd></div>}{(l.etablissements ?? 0) > 1 && <div><dt>Adresses ouvertes</dt><dd>{l.etablissements}</dd></div>}{l.labels.length > 0 && <div><dt>Labels</dt><dd>{l.labels.join(", ")}</dd></div>}</motion.dl>}
    </motion.li>; })}</ul>
    {vues.length > n && <button type="button" className="bouton simple plus" onClick={() => setN(n + PAR_PAGE)}>Voir {Math.min(PAR_PAGE, vues.length - n)} entreprises de plus</button>}
  </div>;
}
