import type { PlusSite, Reseau } from "../besoin";

/** Avec quoi le site est fait et ce qu'il utilise. On cherche des traces connues dans la page d'accueil, rien d'autre. */
const OUTILS: [string, RegExp][] = [
  ["WooCommerce", /woocommerce/i], ["WordPress", /wp-content|wp-includes/i], ["Shopify", /cdn\.shopify\.com/i], ["Wix", /wixstatic\.com|static\.parastorage\.com/i], ["PrestaShop", /prestashop/i], ["Squarespace", /static1?\.squarespace\.com/i], ["Webflow", /website-files\.com|data-wf-site/i],
  ["Jimdo", /jimdo(static|free)?\.com|jimstatic/i], ["Joomla", /content=["']Joomla|\/media\/jui\//i], ["Drupal", /drupal-settings-json|\/sites\/default\/files/i], ["SiteW", /sitew\.(com|fr)/i], ["Next.js", /\/_next\/static/i],
  ["Google Analytics", /gtag\/js\?id=(G|UA)-|google-analytics\.com/i], ["Google Tag Manager", /googletagmanager\.com\/gtm/i], ["Publicité Google", /gtag\/js\?id=AW-|googleadservices/i], ["Publicité Meta", /connect\.facebook\.net\/[^"']+\/fbevents/i],
  ["Planity", /planity\.com/i], ["Zenchef", /zenchef/i], ["TheFork", /thefork|lafourchette/i], ["Doctolib", /doctolib\.fr/i], ["Calendly", /calendly\.com/i], ["HubSpot", /js\.hs-scripts\.com|hsforms/i], ["Brevo", /sibforms\.com|sendinblue|brevo\.com/i], ["Mailchimp", /list-manage\.com|chimpstatic/i], ["Stripe", /js\.stripe\.com/i],
];
/** Seulement les pages d'entreprise. Les profils de personnes et les boutons de partage sont ignorés. */
const RESEAUX: [string, RegExp][] = [
  ["Facebook", /https?:\/\/(?:www\.|fr-fr\.)?facebook\.com\/(?!sharer|share|profile\.php|people\/|groups\/|dialog|plugins|tr\b|policy|privacy|help|login|events\/)[\w.%-]{3,}/i],
  ["Instagram", /https?:\/\/(?:www\.)?instagram\.com\/(?!p\/|reel|explore|accounts|embed|share)[\w.]{2,}/i],
  ["LinkedIn", /https?:\/\/(?:\w+\.)?linkedin\.com\/(?:company|showcase|school)\/[\w%.-]+/i],
  ["YouTube", /https?:\/\/(?:www\.)?youtube\.com\/(?:@[\w.-]+|channel\/[\w-]+|c\/[\w.-]+|user\/[\w.-]+)/i],
  ["TikTok", /https?:\/\/(?:www\.)?tiktok\.com\/@[\w.]+/i],
];
const ENTITES: Record<string, string> = { amp: "&", quot: "\"", apos: "'", lt: "<", gt: ">", nbsp: " ", eacute: "é", egrave: "è", agrave: "à", ecirc: "ê", ccedil: "ç", rsquo: "’" };
const clair = (t: string) => t.replace(/&#(x?)([0-9a-f]+);/gi, (_, x: string, n: string) => { const c = parseInt(n, x ? 16 : 10); return c > 31 && c < 0x10ffff ? String.fromCodePoint(c) : " "; }).replace(/&([a-z]+);/gi, (m, n: string) => ENTITES[n.toLowerCase()] ?? m).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
/** La phrase par laquelle l'entreprise se présente. Sans adresse ni numéro, qui ont leur propre place et leurs propres règles. */
export function presentation(html: string): string | null {
  const balise = (html.match(/<meta\b[^>]*>/gi) ?? []).find((b) => /name\s*=\s*["']?description\b/i.test(b));
  const m = balise?.match(/content\s*=\s*"([^"]*)"/i) ?? balise?.match(/content\s*=\s*'([^']*)'/i);
  const t = clair(m?.[1] ?? "").replace(/\S+@\S+/g, "").replace(/(?:\+33|0)\s?[1-9](?:[\s.-]?\d{2}){4}/g, "").replace(/\s+/g, " ").trim();
  if (t.length < 25) return null;
  return t.length <= 220 ? t : `${t.slice(0, 217).replace(/\s\S*$/, "")}…`;
}
export function plusDePage(html: string): PlusSite {
  const reseaux = RESEAUX.flatMap(([nom, re]): Reseau[] => { const u = html.match(re)?.[0]; return u ? [{ nom, url: u }] : []; });
  let outils = OUTILS.filter(([, re]) => re.test(html)).map(([n]) => n);
  if (outils.includes("WooCommerce")) outils = outils.filter((o) => o !== "WordPress");
  return { outils: outils.slice(0, 8), reseaux, presentation: presentation(html) };
}
