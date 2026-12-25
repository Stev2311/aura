"use client";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

export type Trouvaille = { quoi: string; raison: string };
export type OffreDemo = { texte: string; trouve: Trouvaille[] };
export const OFFRES_DEMO: OffreDemo[] = [
  { texte: "des sites internet", trouve: [{ quoi: "Restaurant, Cognac", raison: "Aucun site trouvé" }, { quoi: "Fleuriste, Saintes", raison: "Change de propriétaire" }, { quoi: "Coiffeur, Jarnac", raison: "Site à refaire" }] },
  { texte: "du nettoyage de locaux", trouve: [{ quoi: "Cabinet dentaire, Niort", raison: "Change d’adresse" }, { quoi: "Salle de sport, Royan", raison: "Change de propriétaire" }, { quoi: "Agence immobilière, Pau", raison: "Change d’adresse" }] },
  { texte: "de la comptabilité", trouve: [{ quoi: "Garage, Angoulême", raison: "Change de propriétaire" }, { quoi: "Boulangerie, Dax", raison: "Nouvelle direction" }, { quoi: "Paysagiste, Limoges", raison: "Vient d’ouvrir" }] },
  { texte: "des enseignes", trouve: [{ quoi: "Opticien, Bordeaux", raison: "Change d’adresse" }, { quoi: "Bar, La Rochelle", raison: "Change de propriétaire" }, { quoi: "Hôtel, Biarritz", raison: "Change de propriétaire" }] },
  { texte: "des assurances", trouve: [{ quoi: "Plombier, Tarbes", raison: "Vient d’ouvrir" }, { quoi: "Pharmacie, Agen", raison: "Change de propriétaire" }, { quoi: "Architecte, Poitiers", raison: "Change d’adresse" }] },
  { texte: "du mobilier de bureau", trouve: [{ quoi: "Agence web, Tours", raison: "Change d’adresse" }, { quoi: "Notaire, Saintes", raison: "Change d’adresse" }, { quoi: "Bureau d’études, Brive", raison: "Nouvelle direction" }] },
];

const hasard = (g: number) => () => { g = (g * 16807) % 2147483647; return g / 2147483647; };
/** Dix cases bien réparties, les mêmes à chaque passage pour une offre donnée. */
function tirer(offre: number, col: number, lig: number) {
  const r = hasard(97 + offre * 7919), pris: number[] = [];
  for (let e = 0; pris.length < 10 && e < 4000; e++) {
    const c = 1 + Math.floor(r() * (col - 2)), l = 1 + Math.floor(r() * (lig - 2)), ecart = e < 2500 ? 2.6 : 1.5;
    if (l >= lig - 3 && c < 11) continue; // la place du compteur
    if (pris.every((p) => Math.hypot((p % col) - c, Math.floor(p / col) - l) >= ecart)) pris.push(l * col + c);
  }
  return pris;
}
type Case = { t: number; v: number; but: number; ton: number; tonBut: number; rouge: boolean };

/** Le tri : chaque carré est une entreprise. Flair passe, il en garde dix. */
export function Tri({ offre, onFin }: { offre: number; onFin: () => void }) {
  const boite = useRef<HTMLDivElement>(null), toile = useRef<HTMLCanvasElement>(null);
  const calme = useReducedMotion();
  const [g, setG] = useState({ w: 0, h: 0, col: 0, lig: 0, pas: 0, cote: 0, ox: 0, oy: 0 });
  const [vu, setVu] = useState(-1); const [fini, setFini] = useState(false);
  const cases = useRef<Case[]>([]); const doigt = useRef({ x: -999, y: -999 });
  const fin = useRef(onFin); fin.current = onFin;

  useEffect(() => {
    const el = boite.current!;
    const o = new ResizeObserver(() => {
      const w = el.clientWidth, h = el.clientHeight, pas = w < 700 ? 21 : w < 1100 ? 26 : 31, cote = pas * .7;
      const col = Math.floor(w / pas), lig = Math.floor(h / pas);
      setG((v) => v.w === w && v.h === h ? v : { w, h, col, lig, pas, cote, ox: (w - col * pas) / 2 + pas / 2, oy: (h - lig * pas) / 2 + pas / 2 });
    });
    o.observe(el); return () => o.disconnect();
  }, []);

  const pris = g.col > 2 ? tirer(offre, g.col, g.lig) : [];
  useEffect(() => {
    if (!g.col) return;
    const n = g.col * g.lig, choisis = new Set(tirer(offre, g.col, g.lig));
    if (cases.current.length !== n) cases.current = Array.from({ length: n }, () => ({ t: 0, v: 0, but: 1, ton: 0, tonBut: 0, rouge: false }));
    const c = cases.current, el = toile.current!, x = el.getContext("2d")!, d = Math.min(devicePixelRatio || 1, 2);
    el.width = g.w * d; el.height = g.h * d;
    const dessiner = () => {
      x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, g.w, g.h);
      const trace = (i: number) => {
        const k = c[i]!, cx = g.ox + (i % g.col) * g.pas, cy = g.oy + Math.floor(i / g.col) * g.pas;
        const pres = Math.max(0, 1 - Math.hypot(cx - doigt.current.x, cy - doigt.current.y) / 110);
        const s = g.cote * Math.max(0, k.t + (k.rouge ? 0 : pres * .55)); if (s < .4) return;
        const gris = Math.round(222 - 212 * Math.min(1, k.ton + pres * .9));
        x.fillStyle = k.rouge ? "#8C1030" : `rgb(${gris},${gris},${gris})`;
        x.beginPath(); x.roundRect(cx - s / 2, cy - s / 2, s, s, s * .25); x.fill();
      };
      for (let i = 0; i < n; i++) if (!c[i]!.rouge) trace(i);
      for (let i = 0; i < n; i++) if (c[i]!.rouge) trace(i);
    };
    setVu(-1); setFini(false);
    if (calme) { c.forEach((k, i) => { k.rouge = choisis.has(i); k.t = k.rouge ? 1.75 : .26; k.ton = 0; }); dessiner(); setVu(0); setFini(true); return; }

    let id = 0, avant = performance.now(), t = 0, visible = true, etape = -1;
    const REMISE = 900, PASSAGE = 1900, LECTURE = 7200;
    c.forEach((k) => { k.but = 1; k.tonBut = 0; });
    const tour = (m: number) => {
      const dt = Math.min(m - avant, 40); avant = m; if (visible) t += dt;
      const front = (t - REMISE) / PASSAGE * (g.col + 7);
      for (let i = 0; i < n; i++) {
        const k = c[i]!, retard = front - (i % g.col) - (Math.floor(i / g.col) % 5) * .5, bon = choisis.has(i);
        if (retard < 0) { k.but = 1; k.tonBut = 0; if (k.t < 1.25) k.rouge = false; }
        else if (retard < 4) { k.but = 1.16; k.tonBut = 1; k.rouge = false; }
        else { k.rouge = bon; k.but = bon ? 1.75 : .26; k.tonBut = 0; }
        const f = dt / 1000; k.v += ((k.but - k.t) * (bon ? 210 : 260) - k.v * (bon ? 15 : 27)) * f; k.t += k.v * f; k.ton += (k.tonBut - k.ton) * Math.min(1, f * 14);
      }
      dessiner();
      const l = t - REMISE - PASSAGE - 350, e = l < 0 ? -1 : Math.min(2, Math.floor(l / 2200));
      if (e !== etape) { etape = e; setVu(e); if (e === 0) setFini(true); }
      if (l > LECTURE) { fin.current(); return; }
      id = requestAnimationFrame(tour);
    };
    id = requestAnimationFrame(tour);
    const o = new IntersectionObserver(([e]) => { visible = e!.isIntersecting; }); o.observe(el);
    return () => { cancelAnimationFrame(id); o.disconnect(); };
  }, [offre, g, calme]);

  // Les étiquettes se posent sur trois carrés, loin des bords et du haut.
  const cibles = [...pris].filter((p) => Math.floor(p / g.col) >= 2).sort((a, b) => Math.abs((a % g.col) - g.col / 2) - Math.abs((b % g.col) - g.col / 2)).slice(0, 3);
  const k = vu >= 0 ? cibles[vu] : undefined, info = vu >= 0 ? OFFRES_DEMO[offre]!.trouve[vu] : undefined;
  const px = k === undefined ? 0 : g.ox + (k % g.col) * g.pas, py = k === undefined ? 0 : g.oy + Math.floor(k / g.col) * g.pas;
  const demi = 118, gauche = Math.min(Math.max(px, demi + 8), g.w - demi - 8);
  return <div className="tri" ref={boite} role="img" aria-label="Des centaines de carrés, un par entreprise. Flair passe et n'en garde que dix."
    onPointerMove={(e) => { const r = boite.current!.getBoundingClientRect(); doigt.current = { x: e.clientX - r.left, y: e.clientY - r.top }; }} onPointerLeave={() => { doigt.current = { x: -999, y: -999 }; }}>
    <canvas ref={toile} aria-hidden="true" />
    <AnimatePresence>{info && k !== undefined && <motion.div key={`${offre}-${vu}`} className="tri-mot" aria-hidden="true" style={{ left: gauche - demi, top: py - g.cote * .95 - 74, width: demi * 2, transformOrigin: `${px - gauche + demi}px 100%`, ["--fleche" as string]: `${px - gauche + demi}px` }}
      initial={{ opacity: 0, scale: .5, y: 14 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: .8, y: 6 }} transition={{ type: "spring", stiffness: 420, damping: 26 }}><b>{info.quoi}</b><span>{info.raison}</span></motion.div>}</AnimatePresence>
    <p className="tri-compte" aria-hidden="true"><AnimatePresence mode="wait" initial={false}><motion.span key={fini ? "dix" : "tout"} initial={{ y: 16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -16, opacity: 0 }} transition={{ duration: .22 }}>{fini ? <><b>10</b> pour vous</> : <><b>{g.col * g.lig || ""}</b> entreprises</>}</motion.span></AnimatePresence></p>
  </div>;
}
