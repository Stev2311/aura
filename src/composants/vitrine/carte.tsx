"use client";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";

/** Ce que fait Flair, vu de haut : le département se soulève quand une entreprise y change. Exemples inventés. */
const SIGNAUX: [string, string, string, string][] = [["35", "Restaurant", "Rennes", "Change de propriétaire"], ["51", "Cabinet dentaire", "Reims", "Vient de déménager"], ["69", "Agence de voyage", "Lyon", "Nouvelle direction"], ["33", "Salon de coiffure", "Bordeaux", "Aucun site trouvé"], ["76", "Hôtel", "Rouen", "Change de propriétaire"], ["67", "Garage", "Strasbourg", "Vient de déménager"], ["45", "Boulangerie", "Orléans", "Vient d’être créée"], ["31", "Salle de sport", "Toulouse", "Augmente son capital"], ["59", "Électricien", "Lille", "Nouvelle direction"], ["63", "Magasin de meubles", "Clermont-Ferrand", "Site à refaire"]];
export function Carte() {
  const toile = useRef<HTMLCanvasElement>(null), carte = useRef<HTMLDivElement>(null), nom = useRef<HTMLDivElement>(null);
  const [i, setI] = useState(-1), [vise, setVise] = useState<string | null>(null), [pret, setPret] = useState(false), [secours, setSecours] = useState(false), s = SIGNAUX[i];
  useEffect(() => {
    let fermer: (() => void) | undefined, parti = false;
    // La 3D arrive après la page : le texte et le formulaire ne l'attendent jamais. Sans WebGL, une image fixe la remplace
    const t = setTimeout(async () => { try { const { monter } = await import("./scene"); if (parti || !toile.current) return;
      fermer = monter(toile.current, { calme: matchMedia("(prefers-reduced-motion:reduce)").matches, signaux: SIGNAUX.map((x) => x[0]), surSignal: setI, surSurvol: setVise, carte: carte.current!, nom: nom.current!, pret: () => setPret(true) }); } catch (e) { console.warn("Carte indisponible", e); if (!parti) setSecours(true); } }, 60);
    return () => { parti = true; clearTimeout(t); fermer?.(); };
  }, []);
  return <div className="l-relief-pays" aria-hidden="true"><canvas ref={toile} style={{ opacity: pret ? 1 : 0 }} />{secours && <img src="/france.webp" alt="" />}
    <div className="pays-carte" ref={carte}><AnimatePresence>{s && <motion.div key={i} initial={{ opacity: 0, y: 14, scale: .94 }} animate={{ opacity: 1, y: 0, scale: 1, transition: { delay: .22, type: "spring", stiffness: 260, damping: 22 } }} exit={{ opacity: 0, y: -8, transition: { duration: .16 } }}><span className="sigle">{s[1][0]}</span><p><b>{s[1]}</b><small>{s[2]}</small></p><em>{s[3]}</em></motion.div>}</AnimatePresence></div>
    <div className="pays-nom" ref={nom} style={{ opacity: vise ? 1 : 0 }}><span>{vise}</span></div></div>;
}
