import { redirect } from "next/navigation";
import { exiger } from "@/lib/session";
import { DEPARTEMENTS } from "@/lib/departements";
import { Accueil } from "@/composants/accueil";
export const metadata = { title: "Bienvenue" };
export default async function Page({ searchParams }: { searchParams: Promise<{ offre?: string | string[] }> }) {
  const u = await exiger(), { offre } = await searchParams, dite = typeof offre === "string" ? offre.slice(0, 300) : "";
  if (u.accueil) redirect(dite ? `/recherche?offre=${encodeURIComponent(dite)}` : "/tableau");
  return <Accueil offre={dite} credits={u.credits - u.utilises} departements={DEPARTEMENTS} />;
}
