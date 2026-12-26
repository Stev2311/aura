import Link from "next/link";
import { PRODUIT } from "@/lib/config";
/** Quatre entreprises, une seule allumée : la bonne. */
export const Signe = () => <svg viewBox="0 0 26 26" aria-hidden="true"><rect width="12" height="12" rx="3" fill="currentColor" /><rect x="14" width="12" height="12" rx="3" fill="#C42650" /><rect y="14" width="12" height="12" rx="3" fill="currentColor" /><rect x="14" y="14" width="12" height="12" rx="3" fill="currentColor" /></svg>;
export const Marque = ({ vers }: { vers: string }) => <Link href={vers} className="marque"><Signe />{PRODUIT.nom}</Link>;
