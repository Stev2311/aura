"use client";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useInView, useReducedMotion } from "motion/react";

/** La démonstration de l'accueil : de vraies lignes, dans l'ordre où Flair travaille. Entreprises inventées. */
type Ligne = { nom: string; quoi: string; garde?: string; refus?: string; ventes?: string; contact?: string };
const OFFRES: { je: string; lignes: Ligne[] }[] = [
  { je: "des sites internet", lignes: [
    { nom: "La Table du Quai", quoi: "Restaurant, Cognac", garde: "Nouveau propriétaire, aucun site", ventes: "310 000 € par an", contact: "05 00 00 00 00" }, { nom: "Garage Lunel", quoi: "Garage, Cognac", refus: "Elle ferme" },
    { nom: "Salon Josette", quoi: "Coiffeur, Jarnac", garde: "Site illisible sur téléphone", ventes: "120 000 € par an", contact: "05 00 00 00 01" }, { nom: "Cave Marlin", quoi: "Caviste, Segonzac", refus: "Ne veut pas être démarchée" }, { nom: "Fleurs d’Émile", quoi: "Fleuriste, Cognac", garde: "Vient de déménager, aucun site", ventes: "180 000 € par an", contact: "bonjour@exemple.fr" } ] },
  { je: "du nettoyage de bureaux", lignes: [
    { nom: "Cabinet Orlane", quoi: "Dentiste, Niort", garde: "Vient de déménager", ventes: "640 000 € par an", contact: "accueil@exemple.fr" }, { nom: "Studio Bresle", quoi: "Agence web, Niort", refus: "Ne veut pas être démarchée" },
    { nom: "Salle Octave", quoi: "Salle de sport, Niort", garde: "Nouvelle direction", ventes: "260 000 € par an", contact: "05 00 00 00 02" }, { nom: "Assur Plus", quoi: "Assureur, Chauray", garde: "Augmente son capital", ventes: "900 000 € par an", contact: "05 00 00 00 03" }, { nom: "Meubles Tardy", quoi: "Magasin, Niort", refus: "Elle ferme" } ] },
  { je: "de la comptabilité", lignes: [
    { nom: "Imprimerie Vasco", quoi: "Imprimerie, Pau", refus: "Elle ferme" }, { nom: "Fournil Aubin", quoi: "Boulangerie, Pau", garde: "Nouveau propriétaire", ventes: "480 000 € par an", contact: "05 00 00 00 04" },
    { nom: "Volt Ouest", quoi: "Électricien, Lescar", garde: "Augmente son capital", ventes: "1 200 000 € par an", contact: "contact@exemple.fr" }, { nom: "Bar du Port", quoi: "Bar, Pau", refus: "Ne veut pas être démarchée" }, { nom: "Vert Pays", quoi: "Paysagiste, Billère", garde: "Vient d’ouvrir", ventes: "Pas encore connues", contact: "05 00 00 00 05" } ] },
];
const ETAPES = ["Vous dites ce que vous vendez", "Flair lit les entreprises une par une", "Il garde celles qui ont une raison d’acheter"];
const LIRE = 620;

export function Demo() {
  const boite = useRef<HTMLDivElement>(null), vue = useInView(boite, { amount: .3 }), calme = useReducedMotion();
  const [o, setO] = useState(0), [etape, setEtape] = useState(0), [lues, setLues] = useState(0), [lettres, setLettres] = useState(0), [auto, setAuto] = useState(true);
  const offre = OFFRES[o]!, n = offre.lignes.length;
  // Une seule horloge : écrire, lire chaque ligne, garder, puis passer à l'offre suivante
  useEffect(() => {
    if (!vue || calme) return;
    const plus = (f: () => void, ms: number) => { const t = setTimeout(f, ms); return () => clearTimeout(t); };
    if (etape === 0) return lettres < offre.je.length ? plus(() => setLettres(lettres + 1), 55) : auto ? plus(() => { setEtape(1); setLues(0); }, 900) : undefined;
    if (etape === 1) return lues < n ? plus(() => setLues(lues + 1), LIRE) : auto ? plus(() => setEtape(2), 700) : undefined;
    return auto ? plus(() => { setO((o + 1) % OFFRES.length); setLettres(0); setLues(0); setEtape(0); }, 5200) : undefined;
  }, [vue, calme, etape, lettres, lues, auto, o, n, offre.je.length]);
  const aller = (e: number) => { setAuto(false); setEtape(e); setLettres(e === 0 ? 0 : offre.je.length); setLues(e === 2 ? n : 0); };
  const e = calme && auto ? 2 : etape, texte = calme || e > 0 ? offre.je : offre.je.slice(0, lettres), lu = calme ? n : lues;
  const lignes = e === 2 ? offre.lignes.filter((l) => l.garde) : offre.lignes;
  return <div className="demo-flair" ref={boite}>
    <ol className="demo-etapes">{ETAPES.map((t, i) => <li key={t}><button type="button" aria-pressed={e === i} onClick={() => aller(i)}>{e === i && <motion.span layoutId="demo-etape" className="demo-fond" transition={{ type: "spring", stiffness: 380, damping: 34 }} />}<b>{i + 1}</b><span>{t}</span></button></li>)}</ol>
    <div className="demo-ecran" role="img" aria-label="Exemple. Vous vendez des sites internet. Flair lit cinq entreprises, écarte celle qui ferme et celle qui refuse d'être démarchée, et garde les trois qui en ont besoin.">
      <p className="demo-champ">Je vends <b>{texte}</b>{e === 0 && !calme && <i />}</p>
      <ul><AnimatePresence initial={false} mode="popLayout">{lignes.map((l) => { const i = offre.lignes.indexOf(l), vu = e === 2 || (e === 1 && i < lu), ici = e === 1 && i === lu;
        return <motion.li key={`${o}-${l.nom}`} layout={!calme} className={e === 0 ? "attend" : vu ? l.garde ? "garde" : "ecarte" : ici ? "ici" : "attend"} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 60, transition: { duration: .25 } }} transition={{ type: "spring", stiffness: 320, damping: 32 }}>
          <span className="demo-qui"><b>{l.nom}</b><small>{l.quoi}</small></span>
          <span className="demo-avis">{vu ? l.garde ?? l.refus : ici ? "Lecture" : ""}</span>
          {e === 2 && <motion.span className="demo-plus" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: calme ? 0 : .3 }}><span>{l.ventes}</span><span>{l.contact}</span></motion.span>}
        </motion.li>; })}</AnimatePresence></ul>
    </div>
    <p className="demo-note">Exemple avec des entreprises inventées</p>
  </div>;
}
