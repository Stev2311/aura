import { NouveauPasse } from "@/composants/champs";
export const metadata = { title: "Nouveau mot de passe", robots: { index: false }, referrer: "no-referrer" as const };
export default async function Page({ searchParams }: { searchParams: Promise<{ jeton?: string }> }) {
  const { jeton } = await searchParams;
  return <div className="etroit"><h1>Choisir un nouveau mot de passe</h1><NouveauPasse jeton={typeof jeton === "string" ? jeton : ""} /></div>;
}
