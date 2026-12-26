"use client";
import { motion, useReducedMotion } from "motion/react";

/** Une couronne de traits, comme un cadran. La part allumée est ce qui reste. */
export function Jauge({ part, children }: { part: number; children: React.ReactNode }) {
  const calme = useReducedMotion(), n = 56;
  return <div className="jauge"><svg viewBox="0 0 220 186" aria-hidden="true">{Array.from({ length: n }, (_, k) => { const a = (-225 + k / (n - 1) * 270) * Math.PI / 180, plein = k / n < part, c = Math.cos(a), s = Math.sin(a);
    return <motion.line key={k} x1={(110 + c * 78).toFixed(2)} y1={(106 + s * 78).toFixed(2)} x2={(110 + c * 98).toFixed(2)} y2={(106 + s * 98).toFixed(2)} strokeWidth="3.4" strokeLinecap="round" stroke={plein ? "#DB4166" : "#2A2A30"} initial={calme ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: k * .014, duration: .25 }} />; })}</svg><div>{children}</div></div>;
}
