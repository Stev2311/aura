"use client";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useInView, useReducedMotion } from "motion/react";
import { CADRE, POINTS, VILLES } from "./france";

/** Ce que fait Flair, vu de haut : le pays entier dans l'ombre, et un point qui s'allume là où une entreprise change. Exemples inventés. */
const SIGNAUX: [string, string][] = [["Rennes", "Un restaurant change de propriétaire"], ["Reims", "Un cabinet déménage"], ["Paris", "Une agence a une nouvelle direction"], ["Strasbourg", "Un salon de coiffure est repris"], ["Caen", "Une boulangerie vient d’ouvrir"], ["Rouen", "Un hôtel change de propriétaire"], ["Metz", "Un garage déménage"]];
export function Carte() {
  const ref = useRef<HTMLDivElement>(null), vue = useInView(ref), calme = useReducedMotion(), [i, setI] = useState(0);
  useEffect(() => { if (!vue || calme) return; const t = setInterval(() => setI((x) => x + 1), 2600); return () => clearInterval(t); }, [vue, calme]);
  const n = SIGNAUX.length, [ville, quoi] = SIGNAUX[i % n]!, [x, y] = VILLES[ville]!, [L, H] = CADRE;
  return <div className="l-carte-france" ref={ref} aria-hidden="true">
    <motion.div className="cf-sol" initial={calme ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1.8, delay: .3 }}>
      <svg viewBox={`0 0 ${L} ${H}`}><path d={POINTS} stroke="#fff" strokeOpacity=".24" strokeWidth="5" strokeLinecap="round" />
        {SIGNAUX.map(([v], k) => { const [a, b] = VILLES[v]!, age = ((i - k) % n + n) % n, o = calme ? .7 : age === 0 ? 1 : age < 4 ? .55 - age * .12 : 0; return <g key={v} style={{ opacity: o, transition: "opacity 1.2s" }}><circle cx={a} cy={b} r="34" fill="url(#cf)" /><circle cx={a} cy={b} r="5.5" fill="#F3B4C3" /></g>; })}
        <defs><radialGradient id="cf"><stop offset="0" stopColor="#B71B45" stopOpacity=".85" /><stop offset="1" stopColor="#B71B45" stopOpacity="0" /></radialGradient></defs></svg>
      <AnimatePresence mode="wait"><div key={i} className="cf-mot" style={{ left: `${x / L * 100}%`, top: `${y / H * 100}%` }}><motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: .45 }}>{quoi}<small>{ville}</small></motion.span></div></AnimatePresence>
    </motion.div></div>;
}
