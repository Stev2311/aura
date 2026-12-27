import Stripe from "stripe";
import { sql, un, tx, maintenant } from "./db";
import { FONDATEUR, OFFRES, PAYANTES, PRODUIT, type Payante } from "./config";
import { adresseSite, lire, regler } from "./reglages";
import { editeur } from "./editeur";

/** Les prix actuels, pour savoir si Stripe est à jour. */
export const tarifActuel = () => PAYANTES.map((o) => OFFRES[o].prix).join("-");
export const stripe = (cle = lire("stripe_cle")) => new Stripe(cle, { timeout: 15_000, maxNetworkRetries: 2 });

const EVENEMENTS: Stripe.WebhookEndpointCreateParams.EnabledEvent[] = ["invoice.paid", "customer.subscription.updated", "customer.subscription.deleted"];

/** Prépare tout dans Stripe à partir de la seule clé. Relançable sans doublon. */
export async function preparerStripe(cle: string) {
  const s = stripe(cle);
  const reference = (o: Payante) => `eclaireur_${o}_${OFFRES[o].prix}`;
  const trouves = await s.prices.list({ lookup_keys: PAYANTES.map(reference), active: true });
  const prix: Record<string, string> = {};
  for (const o of PAYANTES) {
    const deja = trouves.data.find((p) => p.lookup_key === reference(o));
    prix[o] = deja?.id ?? (await s.prices.create({ currency: "eur", unit_amount: OFFRES[o].prix * 100, recurring: { interval: "month" }, lookup_key: reference(o), product_data: { name: `${PRODUIT.nom} ${OFFRES[o].nom}, ${OFFRES[o].fiches} entreprises par mois` } })).id;
  }
  const coupon = `flair_fondateur_${FONDATEUR.remise}`;
  await s.coupons.retrieve(coupon).catch((e) => { if ((e as { code?: string }).code !== "resource_missing") throw e; return s.coupons.create({ id: coupon, name: `Fondateur, ${FONDATEUR.remise} % de remise`, percent_off: FONDATEUR.remise, duration: "forever" }); });
  const url = `${adresseSite()}/api/stripe`;
  if (!url.startsWith("https://")) throw new Error("Le site doit être en https pour relier Stripe.");
  const anciens = (await s.webhookEndpoints.list({ limit: 100 })).data.filter((w) => w.url === url);
  const nouveau = await s.webhookEndpoints.create({ url, enabled_events: EVENEMENTS, api_version: Stripe.API_VERSION as Stripe.WebhookEndpointCreateParams.ApiVersion });
  for (const w of anciens) await s.webhookEndpoints.del(w.id);
  const portail = await s.billingPortal.configurations.create({
    business_profile: { privacy_policy_url: `${adresseSite()}/confidentialite`, terms_of_service_url: `${adresseSite()}/conditions` },
    features: { invoice_history: { enabled: true }, payment_method_update: { enabled: true }, subscription_cancel: { enabled: true, mode: "at_period_end" }, customer_update: { enabled: true, allowed_updates: ["address", "tax_id", "name"] } },
  });
  await regler("stripe_cle", cle); await regler("stripe_webhook", nouveau.secret ?? ""); await regler("stripe_portail", portail.id);
  for (const o of PAYANTES) await regler(`stripe_prix_${o}`, prix[o]!);
  await regler("stripe_coupon", coupon); await regler("stripe_tarif", tarifActuel());
}

/** Le client dans Stripe, avec les mentions que chaque facture doit porter. Refait à neuf si la clé a changé de compte. */
export async function clientStripe(u: { id: number; email: string; societe: string | null; client_stripe: string | null }, s = stripe()): Promise<string> {
  const e = editeur(), pied = [e.complet && `${e.nom}, ${e.forme}, ${e.adresse}. SIRET ${e.siret}`, e.tva].filter(Boolean).join(". ");
  if (u.client_stripe) {
    const c = await s.customers.retrieve(u.client_stripe).catch((x) => { if ((x as { code?: string }).code !== "resource_missing") throw x; return null; });
    if (c && !c.deleted) return c.id;
  }
  const c = await s.customers.create({ email: u.email, ...(u.societe ? { name: u.societe } : {}), preferred_locales: ["fr"], metadata: { utilisateur: String(u.id) }, ...(pied ? { invoice_settings: { footer: pied } } : {}) });
  await sql("update utilisateurs set client_stripe=$1 where id=$2", [c.id, u.id]);
  return c.id;
}

type Abonnement = Pick<Stripe.Subscription, "id" | "status" | "metadata" | "customer" | "cancel_at"> & { prix: string | undefined };
export const simplifierAbonnement = (a: Stripe.Subscription): Abonnement => ({ id: a.id, status: a.status, metadata: a.metadata, customer: a.customer, cancel_at: a.cancel_at, prix: a.items.data[0]?.price.id });

/** Applique un événement Stripe. Rejouer le même ne redonne jamais de fiches. */
export async function appliquer(e: Stripe.Event, lireAbonnement: (id: string) => Promise<Abonnement>): Promise<void> {
  if (e.type === "invoice.paid") {
    const fac = e.data.object;
    const lien = fac.parent?.subscription_details?.subscription;
    if (!lien || !fac.id || !["subscription_create", "subscription_cycle"].includes(fac.billing_reason ?? "")) return;
    const a = await lireAbonnement(typeof lien === "string" ? lien : lien.id);
    if (a.status !== "active" && a.status !== "trialing") return;
    const offre = PAYANTES.find((o) => lire(`stripe_prix_${o}`) === a.prix) ?? PAYANTES.find((o) => a.metadata.offre === o);
    const id = Number(a.metadata.utilisateur);
    if (!offre || !Number.isInteger(id)) return;
    await tx(async (t) => {
      const neuf = await t.un("insert into factures(id,cree) values($1,$2) on conflict(id) do nothing returning id", [fac.id, maintenant()]);
      if (!neuf) return;
      await t.q("update utilisateurs set offre=$1, credits=utilises+$2, abonnement=$3, client_stripe=$4, abonnement_fin=$5 where id=$6",
        [offre, OFFRES[offre].fiches, a.id, typeof a.customer === "string" ? a.customer : a.customer.id, a.cancel_at ? new Date(a.cancel_at * 1000).toISOString() : null, id]);
    });
  } else if (e.type === "customer.subscription.updated" || e.type === "customer.subscription.deleted") {
    const a = await lireAbonnement(e.data.object.id);
    if (a.status === "canceled" || a.status === "unpaid" || a.status === "incomplete_expired")
      await sql("update utilisateurs set offre='gratuit', credits=utilises, abonnement=null, abonnement_fin=null where abonnement=$1", [a.id]);
    else
      await sql("update utilisateurs set abonnement_fin=$1 where abonnement=$2", [a.cancel_at ? new Date(a.cancel_at * 1000).toISOString() : null, a.id]);
  }
}
