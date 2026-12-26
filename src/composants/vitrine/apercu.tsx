"use client";
import { motion, useReducedMotion } from "motion/react";
import { Signe } from "../marque";

const MESURES: [string, string, string, number[]][] = [["Trouvées", "186", "en Gironde", [3, 5, 4, 7, 6, 9, 8, 12]], ["Viennent de changer", "42", "sur 30 jours", [2, 3, 3, 5, 4, 6, 8, 9]], ["Joignables", "97", "téléphone ou e-mail", [4, 4, 6, 5, 7, 7, 9, 10]], ["À ouvrir", "7", "sur 10 offertes", [10, 10, 9, 9, 8, 8, 7, 7]]];
const LIGNES: [string, string, string][] = [["La Table du Quai", "Restaurant, Bordeaux", "Nouveau propriétaire"], ["Volt Ouest", "Électricien, Mérignac", "Vient de déménager"], ["Salon Josette", "Coiffeur, Pessac", "Aucun site trouvé"], ["Fournil Aubin", "Boulangerie, Libourne", "Nouvelle direction"]];
const SEMAINES: [string, number, number][] = [["1", 62, 30], ["8", 44, 52], ["15", 70, 38], ["22", 36, 24], ["29", 88, 46], ["5", 58, 40], ["12", 78, 60]];
const mini = (v: number[]) => { const a = Math.min(...v), b = Math.max(...v); return v.map((x, i) => `${i ? "L" : "M"}${i * 10},${(22 - (x - a) / (b - a || 1) * 18).toFixed(1)}`).join(""); };
export const Mini = ({ v }: { v: number[] }) => <svg className="mini" viewBox="0 0 70 26" aria-hidden="true"><path d={mini(v)} fill="none" stroke="#DB4166" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>;

/** Le tableau de bord de Flair, en petit. Mêmes rubriques que dans l'app, entreprises inventées. */
export function Apercu() {
  const calme = useReducedMotion();
  return <div className="apercu" role="img" aria-label="Aperçu du tableau de bord de Flair, avec des entreprises inventées">
    <div className="ap-barre"><span className="marque"><Signe />Flair</span><span className="ap-menu"><b>Tableau</b><i>Trouver</i><i>Mes clients</i><i>Compte</i></span><span className="avatar">S</span></div>
    <div className="ap-corps"><p className="ap-titre">Bonjour <span className="brille">Nouvelle recherche</span></p>
      <div className="ap-mesures">{MESURES.map(([t, v, s, d]) => <div key={t} className="ap-carte"><small>{t}</small><b>{v}</b><em>{s}</em><Mini v={d} /></div>)}</div>
      <div className="ap-deux"><div className="ap-carte ap-liste"><p>À contacter</p>{LIGNES.map(([n, q, r]) => <div key={n}><span className="sigle">{n[0]}</span><span><b>{n}</b><small>{q}</small></span><mark>{r}</mark></div>)}</div>
        <div className="ap-carte ap-barres"><p>Ce qui change dans votre zone</p><div>{SEMAINES.map(([j, a, b], i) => <span key={i}><i>{[a, b].map((h, k) => <motion.u key={k} style={{ height: `${h}%` }} initial={calme ? false : { scaleY: 0 }} whileInView={{ scaleY: 1 }} viewport={{ once: true }} transition={{ delay: .2 + i * .07 + k * .04, type: "spring", stiffness: 120, damping: 18 }} />)}</i><small>{j}</small></span>)}</div></div></div></div>
  </div>;
}
