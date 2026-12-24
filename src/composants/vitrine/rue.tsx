"use client";
import { useEffect, useRef, useState } from "react";
import { animate, motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "motion/react";
import { Arbre, BOUTIQUES, Commerce, Degrades, Etiquette, H, L, OFFRES_DEMO, Reverbere, SOL, Teckel } from "./boutiques";

const porte = (id: string) => { const b = BOUTIQUES.find((x) => x.id === id)!; return b.x + b.l / 2; };
const NEZ = 118; // distance entre le ventre et la truffe

function useMesure() {
  const ref = useRef<HTMLDivElement>(null);
  const [m, setM] = useState({ e: 1, w: 1280 });
  useEffect(() => {
    const el = ref.current!; const o = new ResizeObserver(() => { const r = el.getBoundingClientRect(); setM({ e: Math.max(r.height / H, r.width / L), w: r.width }); });
    o.observe(el); return () => o.disconnect();
  }, []);
  return { ref, ...m };
}

function Decor({ allumes, retards = {} }: { allumes: ReadonlySet<string>; retards?: Record<string, number> }) {
  return <>
    <Degrades />
    <g fill="#0B3527"><path d={`M0 ${SOL}V300h90v-50h70v70h110v-120l50 -40 50 40v90h130v-60h90v110h120v-150h84v80h110v60h90v-110l40 -30 40 30v60h150v90h100v-140h110v70h130v-50h80v100h120v-160h70v120h140v-70h90v70h140v-110h96v90h120v-50h130V${SOL}z`} /></g>
    <rect x="0" y={SOL} width={L} height={H - SOL} fill="url(#trottoir)" />
    <Arbre x={872} t={1.15} /><Reverbere x={836} />
    {BOUTIQUES.map((b) => <Commerce key={b.id} b={b} allume={allumes.has(b.id)} retard={retards[b.id]} />)}
    <Reverbere x={1462} /><Arbre x={28} t={.9} /><Arbre x={2490} />
  </>;
}

/** La rue du haut de page : le teckel suit la piste, chaque trouvaille s'allume. */
export function RueVivante({ offre, onFin }: { offre: number; onFin: () => void }) {
  const { ref, e, w } = useMesure();
  const calme = useReducedMotion();
  const [allumes, setAllumes] = useState<ReadonlySet<string>>(new Set());
  const [vu, setVu] = useState<string | null>(null);
  const [court, setCourt] = useState(false);
  const [sens, setSens] = useState(1);
  const chien = useMotionValue(120);
  const fin = useRef(onFin); fin.current = onFin;
  const mesure = useRef({ e, w }); mesure.current = { e, w };
  const visee = useMotionValue(0);
  const camera = useSpring(visee, { stiffness: 38, damping: 18, mass: 1 });
  const viser = (x: number) => { const { e, w } = mesure.current; visee.set(-Math.min(Math.max(x * e - w / 2, 0), Math.max(L * e - w, 0))); };
  useEffect(() => { viser(chien.get()); }, [e, w]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const pistes = OFFRES_DEMO[offre]!.pistes;
    if (calme) { setAllumes(new Set(pistes)); setVu(pistes[0]!); viser(porte(pistes[0]!)); return; }
    let vivant = true; let course: { stop: () => void } | undefined;
    const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
    (async () => {
      setVu(null); setAllumes(new Set()); await pause(500);
      for (const id of [...pistes].sort((a, b) => (porte(a) - porte(b)) * (chien.get() > L / 2 ? -1 : 1))) {
        if (!vivant) return;
        const but = porte(id), s = but >= chien.get() ? 1 : -1, arrivee = but - s * NEZ;
        setSens(s); setVu(null); setCourt(true); viser(but);
        const a = animate(chien, arrivee, { duration: Math.min(Math.max(Math.abs(arrivee - chien.get()) / 420, .7), 3), ease: [.35, 0, .3, 1] });
        course = a; await a; if (!vivant) return;
        setCourt(false); await pause(260); if (!vivant) return;
        setAllumes((v) => new Set([...v, id])); await pause(620); if (!vivant) return;
        setVu(id); await pause(2500);
      }
      if (vivant) fin.current();
    })();
    return () => { vivant = false; course?.stop(); };
  }, [offre, calme]); // eslint-disable-line react-hooks/exhaustive-deps

  return <div className="rue" ref={ref} role="img" aria-label="Une rue la nuit. Un teckel suit la piste et les commerces qui viennent d'ouvrir s'allument sur son passage.">
    <motion.svg viewBox={`0 0 ${L} ${H}`} width={L * e} height={H * e} style={{ x: camera }} aria-hidden="true">
      <Decor allumes={allumes} />
      <motion.g style={{ x: chien, y: SOL + 32 }}><g className={court ? "court" : "flaire"} transform={`scale(${sens} 1)`}><Teckel /></g></motion.g>
      {BOUTIQUES.map((b) => <motion.g key={b.id} initial={false} animate={vu === b.id ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0, y: 16, scale: .92 }} transition={{ type: "spring", stiffness: 320, damping: 22 }}><Etiquette b={b} /></motion.g>)}
    </motion.svg></div>;
}

/** La rue de fin : tout s'allume quand on y arrive, et le teckel a fini sa journée. */
export function RueAllumee() {
  const { ref, e, w } = useMesure();
  const calme = useReducedMotion();
  const [on, setOn] = useState(false);
  const x = useMotionValue(0); const glisse = useTransform(x, (v) => v);
  useEffect(() => { const el = ref.current!; const o = new IntersectionObserver(([i]) => { if (i!.isIntersecting) { setOn(true); o.disconnect(); } }, { threshold: .45 }); o.observe(el); return () => o.disconnect(); }, [ref]);
  useEffect(() => { x.set(-Math.max(L * e - w, 0) / 2); }, [e, w, x]);
  const milieu = L / 2;
  return <div className="rue fin" ref={ref} aria-hidden="true"><motion.svg viewBox={`0 0 ${L} ${H}`} width={L * e} height={H * e} style={{ x: glisse }}>
    <Decor allumes={on ? new Set(BOUTIQUES.map((b) => b.id)) : new Set()} retards={Object.fromEntries(BOUTIQUES.map((b) => [b.id, calme ? 0 : Math.abs(b.x + b.l / 2 - milieu) / 620]))} />
    <g transform={`translate(${milieu - 60} ${SOL + 34})`}><g className="flaire"><Teckel /></g></g></motion.svg></div>;
}
