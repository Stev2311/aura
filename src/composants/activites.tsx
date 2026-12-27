"use client";
import { useMemo, useState } from "react";
import { Bouton } from "./formulaire";
import { ENTREES, FAMILLES, familleDe, libre, nomDuChoix, trouver } from "@/lib/viser";

const TOUT = "*";
const lister = (l: string[]) => (l.length < 4 ? l : [...l.slice(0, 2), `${l.length - 2} autres`]).join(", ").replace(/, ([^,]*)$/, " et $1");
/** Qui viser. On écrit n'importe quelle activité, on corrige ce que Flair propose, ou on parcourt toute la liste. */
export function Activites({ proposees }: { proposees: string[] }) {
  const [vues, setVues] = useState(proposees), [choix, setChoix] = useState(() => new Set(proposees)), [mot, setMot] = useState(""), [touche, setTouche] = useState(false);
  const idees = useMemo(() => trouver(mot, ENTREES, 6).map((x) => x.e), [mot]), exact = useMemo(() => (mot.trim().length > 2 ? libre(mot) : null), [mot]);
  const familles = useMemo(() => FAMILLES.map((nom) => ({ nom, l: ENTREES.filter((e) => familleDe(e.cle) === nom).sort((a, b) => a.nom.localeCompare(b.nom, "fr")) })), []);
  const basculer = (c: string) => { setTouche(true); setChoix((v) => { if (c === TOUT) return new Set(v.has(TOUT) ? [] : [TOUT]); const n = new Set(v); n.delete(TOUT); if (!n.delete(c)) n.add(c); return n; }); if (c !== TOUT) setVues((v) => (v.includes(c) ? v : [...v, c])); };
  // Une activité écrite à la main remplace la proposition de Flair tant qu'on n'y a pas touché : c'est elle que la personne veut
  const prendre = (c: string) => { setChoix((v) => { const n = new Set(touche ? v : []); n.delete(TOUT); n.add(c); return n; }); setVues((v) => [c, ...v.filter((x) => x !== c)]); setTouche(true); setMot(""); };
  const noms = [...choix].map(nomDuChoix), fins = [...choix].filter((c) => /^[=~]/.test(c));
  const Puce = (c: string) => <label key={c} className="puce"><input type="checkbox" checked={choix.has(c)} onChange={() => basculer(c)} />{nomDuChoix(c)}</label>;
  return <>
    {[...choix].map((c) => <input key={c} type="hidden" name="code" value={c} />)}
    <div className="ajout"><label>Écrivez l'activité que vous cherchez<small>N'importe laquelle, même très précise</small>
      <input type="search" value={mot} maxLength={60} onChange={(e) => setMot(e.target.value)} onKeyDown={(e) => { if (e.key !== "Enter") return; e.preventDefault(); const c = idees[0]?.cle ?? exact?.cle; if (c) prendre(c); }} placeholder="Tatoueur, fromagerie, garage" autoComplete="off" enterKeyHint="done" /></label>
      {(idees.length > 0 || exact) && <ul className="idees" aria-label="Activités trouvées">
        {idees.map((e) => <li key={e.cle}><button type="button" onClick={() => prendre(e.cle)}><b>{e.nom}</b><span>{choix.has(e.cle) ? "Déjà choisi" : "Choisir"}</span></button></li>)}
        {exact && <li><button type="button" onClick={() => prendre(exact.cle)}><b>Chercher « {exact.nom} »<small>Les entreprises qui l'écrivent dans leur nom ou leur annonce officielle</small></b><span>Choisir</span></button></li>}</ul>}</div>
    <div className="vise"><h2>{touche ? "Vous visez" : choix.size ? "Flair vous propose de viser" : "Vous ne visez encore personne"}</h2>
      {choix.size > 0 && <><div className="puces">{(choix.has(TOUT) ? [TOUT] : vues.filter((c) => choix.has(c))).map(Puce)}</div><p className="note">Touchez une activité pour l'enlever.</p></>}
      {fins.length > 0 && <p className="info">Pour {lister(fins.map((c) => `« ${nomDuChoix(c)} »`))}, Flair garde les entreprises qui le disent elles-mêmes, dans leur nom ou dans leur annonce officielle. Il y en a moins, mais elles correspondent.</p>}</div>
    {!(choix.size === 1 && choix.has(TOUT)) || vues.length ? <div className="vise"><h2>Ajouter aussi</h2><div className="puces">{[...vues.filter((c) => c !== TOUT && !choix.has(c)), ...(choix.has(TOUT) ? [] : [TOUT])].map(Puce)}</div></div> : null}
    <details className="parcourir"><summary>Parcourir toute la liste</summary>{familles.map((f) => <details key={f.nom}><summary>{f.nom}</summary><div className="puces">{f.l.map((e) => <label key={e.cle} className="puce"><input type="checkbox" checked={choix.has(e.cle)} onChange={() => basculer(e.cle)} />{e.nom}</label>)}</div></details>)}</details>
    <div className="barre"><Bouton attente="Lancement">{choix.has(TOUT) ? "Chercher partout" : noms.length === 1 ? `Chercher « ${noms[0]} »` : noms.length ? `Chercher dans ${noms.length} activités` : "Choisissez une activité"}</Bouton></div>
  </>;
}
