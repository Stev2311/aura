import Link from "next/link";
import { PRODUIT } from "@/lib/config";
/** Le F de Flair. Sa barre du milieu est un point : l'entreprise repérée, celle qui s'allume sur la carte. */
export const Signe = () => <svg viewBox="4.5 1.5 19 23.5" aria-hidden="true"><path d="M7.5 22.5V11A6.5 6.5 0 0 1 14 4.5h6.5" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" /><circle cx="17.6" cy="15" r="3.6" fill="#D22A56" /></svg>;
export const Marque = ({ vers }: { vers: string }) => <Link href={vers} className="marque"><Signe />{PRODUIT.nom}</Link>;
