"use client";
import { useEffect, useId, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";

type Point = { jour: string; long: string; total: number; plus: number };
/** Une courbe douce qui ne dépasse jamais ses points : les tangentes restent horizontales. */
const lisse = (p: [number, number][]) => p.reduce((d, [x, y], i) => { if (!i) return `M${x},${y}`; const [a, b] = p[i - 1]!, m = (a + x) / 2; return `${d}C${m},${b} ${m},${y} ${x},${y}`; }, "");
const G = 40, B = 40;

/** Les événements repérés, en cumul. On passe le doigt ou la souris pour lire un jour. */
export function Courbe({ points, quoi }: { points: Point[]; quoi: string }) {
  const id = useId(), ref = useRef<HTMLDivElement>(null), calme = useReducedMotion(), [vise, setVise] = useState(points.length - 1), [L, setL] = useState(760), H = L < 520 ? 215 : 270;
  // Le dessin suit la vraie largeur de l'écran, pour que les chiffres restent lisibles sur un téléphone
  useEffect(() => { const e = ref.current; if (!e) return; const o = new ResizeObserver(([x]) => setL(Math.max(260, Math.round(x!.contentRect.width)))); o.observe(e); return () => o.disconnect(); }, []);
  const max = Math.max(4, points.at(-1)?.total ?? 0), pas = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000].find((x) => max / x <= 4) ?? Math.ceil(max / 4), haut = Math.ceil(max / pas) * pas;
  const x = (i: number) => G + i / Math.max(1, points.length - 1) * (L - G - 14), y = (v: number) => 12 + (1 - v / haut) * (H - B - 12);
  const trace = lisse(points.map((p, i) => [x(i), y(p.total)])), i = Math.min(vise, points.length - 1), p = points[i]!, marques = (L < 520 ? [0, .4] : [0, .25, .5, .75]).map((f) => Math.round(f * (points.length - 1)));
  const viser = (cx: number) => { const r = ref.current?.getBoundingClientRect(); if (!r) return; setVise(Math.max(0, Math.min(points.length - 1, Math.round(((cx - r.left) / r.width * L - G) / (L - G - 14) * (points.length - 1))))); };
  return <div className="courbe" ref={ref} onPointerMove={(e) => viser(e.clientX)} onPointerDown={(e) => viser(e.clientX)} onPointerLeave={() => setVise(points.length - 1)}>
    <svg viewBox={`0 0 ${L} ${H}`} role="img" aria-label={`${points.at(-1)?.total ?? 0} ${quoi} en ${points.length} jours`}>
      <defs><linearGradient id={`${id}f`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#A5163C" stopOpacity=".42" /><stop offset="1" stopColor="#A5163C" stopOpacity="0" /></linearGradient><linearGradient id={`${id}l`} x1="0" x2="1"><stop offset="0" stopColor="#6A1029" /><stop offset="1" stopColor="#DB4166" /></linearGradient></defs>
      {Array.from({ length: Math.round(haut / pas) + 1 }, (_, k) => k * pas).map((v) => <g key={v}><line x1={G} x2={L - 14} y1={y(v)} y2={y(v)} stroke="#fff" strokeOpacity=".055" /><text x={G - 12} y={y(v) + 4} textAnchor="end">{v}</text></g>)}
      <motion.path d={`${trace}L${x(points.length - 1)},${y(0)}L${G},${y(0)}Z`} fill={`url(#${id}f)`} initial={calme ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: .9, delay: .35 }} />
      <motion.path d={trace} fill="none" stroke={`url(#${id}l)`} strokeWidth="2.5" strokeLinecap="round" initial={calme ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.1, ease: "easeOut" }} />
      {marques.map((m) => <text key={m} x={x(m)} y={H - 12} textAnchor={m ? "middle" : "start"} opacity={Math.abs(x(m) - x(i)) < 70 ? 0 : 1}>{points[m]?.jour}</text>)}
      <line x1={x(i)} x2={x(i)} y1="12" y2={y(0)} stroke="#fff" strokeOpacity=".25" /><circle cx={x(i)} cy={y(p.total)} r="9" fill="#DB4166" opacity=".25" /><circle cx={x(i)} cy={y(p.total)} r="4.5" fill="#fff" />
      <rect x={Math.min(L - 80, Math.max(G - 8, x(i) - 38))} y={H - 30} width="76" height="27" rx="13.5" fill="#fff" /><text x={Math.min(L - 80, Math.max(G - 8, x(i) - 38)) + 38} y={H - 12} textAnchor="middle" style={{ fill: "#0A0A0A", fontWeight: 620 }}>{p.jour}</text>
    </svg>
    <div className="bulle" style={{ left: Math.min(L - 100, Math.max(100, x(i) - 95)), top: `${Math.max(32, y(p.total) / H * 100 + 10)}%` }}><span>{p.long}</span><b>{p.total} {quoi}</b>{p.plus > 0 && <span>{p.plus} de plus ce jour-là</span>}</div>
  </div>;
}

/** Une couronne de traits, comme un cadran. La part allumée est ce qui est déjà utilisé. */
export function Jauge({ part, children }: { part: number; children: React.ReactNode }) {
  const calme = useReducedMotion(), n = 56;
  return <div className="jauge"><svg viewBox="0 0 220 186" aria-hidden="true">{Array.from({ length: n }, (_, k) => { const a = (-225 + k / (n - 1) * 270) * Math.PI / 180, plein = k / n < part, c = Math.cos(a), s = Math.sin(a);
    return <motion.line key={k} x1={(110 + c * 78).toFixed(2)} y1={(106 + s * 78).toFixed(2)} x2={(110 + c * 98).toFixed(2)} y2={(106 + s * 98).toFixed(2)} strokeWidth="3.4" strokeLinecap="round" stroke={plein ? "#DB4166" : "#2A2A30"} initial={calme ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: k * .014, duration: .25 }} />; })}</svg><div>{children}</div></div>;
}
