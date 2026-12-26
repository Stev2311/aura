import { redirect } from "next/navigation";
/** Ancienne adresse de la page Réglages, encore utilisée au retour du paiement. */
export default async function Page({ searchParams }: { searchParams: Promise<{ paiement?: string }> }) { redirect((await searchParams).paiement === "ok" ? "/reglages?paiement=ok" : "/reglages"); }
