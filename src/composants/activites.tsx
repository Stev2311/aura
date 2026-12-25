"use client";
import { useState } from "react";
import { Bouton } from "./formulaire";
import { racine } from "./racine";

type A = { code: string; nom: string };
/** Les activités à viser, en étiquettes à toucher, avec une recherche au clavier. */
export function Activites({ toutes, proposees }: { toutes: A[]; proposees: string[] }) {
  const [choix, setChoix] = useState(() => new Set(proposees));
  const [mot, setMot] = useState("");
  const [ouvert, setOuvert] = useState(!proposees.length);
  const basculer = (c: string) => setChoix((v) => { const n = new Set(v); if (!n.delete(c)) n.add(c); return n; });
  const Puce = ({ code, nom }: A) => <label className="puce"><input type="checkbox" checked={choix.has(code)} onChange={() => basculer(code)} />{nom}</label>;
  const devant = toutes.filter((a) => proposees.includes(a.code) || choix.has(a.code));
  const cle = racine(mot);
  const autres = toutes.filter((a) => !devant.includes(a) && racine(a.nom).includes(cle));
  return <>
    {[...choix].map((c) => <input key={c} type="hidden" name="code" value={c} />)}
    {devant.length > 0 && <div className="puces">{devant.map((a) => <Puce key={a.code} {...a} />)}</div>}
    {ouvert ? <div className="ajout"><label>Ajouter une activité<input type="search" value={mot} onChange={(e) => setMot(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }} placeholder="Coiffeur, garage, hôtel" autoComplete="off" /></label>
      {autres.length ? <div className="puces">{autres.map((a) => <Puce key={a.code} {...a} />)}</div> : <p className="note">Aucune activité ne porte ce nom. Essayez un mot plus simple.</p>}</div>
      : <button type="button" className="bouton simple" onClick={() => setOuvert(true)}>Ajouter d'autres activités</button>}
    <div className="barre"><Bouton attente="Lancement">{choix.size ? `Chercher dans ${choix.size} activité${choix.size > 1 ? "s" : ""}` : "Choisissez une activité"}</Bouton></div>
  </>;
}
