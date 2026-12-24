import { appliquer, simplifierAbonnement, stripe } from "@/lib/paiement";
import { charger, lire, paiementActif } from "@/lib/reglages";
export async function POST(q: Request) {
  await charger();
  if (!paiementActif()) return new Response("Paiement non relié", { status: 503 });
  const s = stripe();
  let evenement;
  try { evenement = s.webhooks.constructEvent(await q.text(), q.headers.get("stripe-signature") ?? "", lire("stripe_webhook")); }
  catch { return new Response("Signature refusée", { status: 400 }); }
  try { await appliquer(evenement, async (id) => simplifierAbonnement(await s.subscriptions.retrieve(id))); }
  catch (e) { console.error("Stripe", evenement.type, e instanceof Error ? e.message : ""); return new Response("À renvoyer", { status: 500 }); }
  return new Response("ok");
}
