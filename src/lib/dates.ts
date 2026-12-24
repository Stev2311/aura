const JOUR = 86_400_000;
export const joursDepuis = (iso: string | null, ref = new Date()) => {
  if (!iso) return null;
  const t = Date.parse(iso.slice(0, 10) + "T00:00:00Z");
  return Number.isNaN(t) ? null : Math.max(0, Math.floor((ref.getTime() - t) / JOUR));
};
export const ilYA = (jours: number, ref = new Date()) => new Date(ref.getTime() - jours * JOUR).toISOString().slice(0, 10);
export const dateFr = (iso: string | null) => {
  if (!iso) return "date non connue";
  const d = new Date(iso.slice(0, 10) + "T00:00:00Z");
  const s = d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  return s.replace(/^1 /, "1er ");
};
export const anciennete = (j: number) =>
  j === 0 ? "aujourd'hui" : j === 1 ? "hier" : j < 14 ? `il y a ${j} jours` : j < 60 ? `il y a ${Math.round(j / 7)} semaines`
  : j < 730 ? `il y a ${Math.round(j / 30.4)} mois` : `il y a ${Math.floor(j / 365.25)} ans`;
