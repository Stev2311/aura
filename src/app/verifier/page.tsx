import { Confirmer } from "@/composants/champs";
export const metadata = { title: "Confirmer mon adresse", robots: { index: false }, referrer: "no-referrer" as const };
export default async function Page({ searchParams }: { searchParams: Promise<{ jeton?: string }> }) {
  const { jeton } = await searchParams;
  return <div className="etroit"><h1>Confirmer votre adresse</h1><p>Un clic, et vos 10 premières entreprises sont prêtes.</p><Confirmer jeton={typeof jeton === "string" ? jeton : ""} /></div>;
}
