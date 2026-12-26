"use client";
import { useState } from "react";
import { PROFILS } from "@/lib/profil";

export const ChoixProfil = ({ initial = "toutes" }: { initial?: string }) => <label>Quelles entreprises préférez-vous contacter ?<select name="profil" defaultValue={initial}>{Object.entries(PROFILS).map(([k, p]) => <option key={k} value={k}>{p.nom}. {p.detail}</option>)}</select></label>;
type D = { code: string; nom: string };
/** Où chercher. Rien de choisi veut dire toute la France. */
export function ChoixZone({ departements, initial = [], titre = "Où cherchez-vous ?" }: { departements: D[]; initial?: string[]; titre?: string }) {
  const [choisis, setChoisis] = useState<string[]>(initial), nom = (c: string) => departements.find((d) => d.code === c)?.nom ?? c;
  return <><label>{titre}<small>{choisis.length ? `Seulement dans ${choisis.length > 1 ? `ces ${choisis.length} départements` : "ce département"}` : "Partout en France. Choisissez un département pour resserrer"}</small>
    <select value="" onChange={(e) => { const c = e.target.value; if (c) setChoisis((l) => (l.includes(c) ? l : [...l, c])); }}>
      <option value="">{choisis.length ? "Ajouter un département" : "Toute la France"}</option>
      {departements.filter((d) => !choisis.includes(d.code)).map((d) => <option key={d.code} value={d.code}>{d.code} {d.nom}</option>)}
    </select></label>
    {choisis.length > 0 && <ul className="choisis">{choisis.map((c) => <li key={c}><input type="hidden" name="departement" value={c} />{nom(c)}
      <button type="button" onClick={() => setChoisis((l) => l.filter((x) => x !== c))} aria-label={`Retirer ${nom(c)}`}>×</button></li>)}</ul>}</>;
}
