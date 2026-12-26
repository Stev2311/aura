"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const T = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const ICONES = {
  "/tableau": <><rect x="4" y="4" width="7" height="7" rx="1.8" /><rect x="13.5" y="4" width="6.5" height="4.5" rx="1.6" /><rect x="4" y="13.5" width="7" height="6.5" rx="1.8" /><rect x="13.5" y="11" width="6.5" height="9" rx="1.8" /></>,
  "/recherche": <><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></>,
  "/fiches": <><path d="M4 10v9.5h16V10M3 10l2-5.5h14L21 10a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0Z" /><path d="M10 19.5V15h4v4.5" /></>,
  "/compte": <><circle cx="12" cy="8" r="4" /><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0" /></>,
  "/reglages": <><path d="M4 7h9M18 7h2M4 17h2M11 17h9" /><circle cx="15.5" cy="7" r="2.5" /><circle cx="8.5" cy="17" r="2.5" /></>,
};
const NOMS: [keyof typeof ICONES, string][] = [["/tableau", "Accueil"], ["/recherche", "Rechercher"], ["/fiches", "Mes entreprises"], ["/compte", "Compte"], ["/reglages", "Réglages"]];

/** En haut sur ordinateur, en bas sous le pouce sur téléphone. */
export function Onglets({ admin }: { admin: boolean }) {
  const ici = usePathname();
  return <nav className="onglets" aria-label="Navigation principale">{NOMS.filter(([h]) => admin || h !== "/reglages").map(([h, nom]) =>
    <Link key={h} href={h} aria-current={ici.startsWith(h) ? "page" : undefined}><svg viewBox="0 0 24 24" aria-hidden="true" {...T}>{ICONES[h]}</svg><span>{nom}</span></Link>)}</nav>;
}
