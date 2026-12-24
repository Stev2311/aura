import "server-only";
import { lire } from "./reglages";
const cle = () => process.env.ANTHROPIC_API_KEY || lire("claude_cle");
export const iaActive = () => Boolean(cle());
/** Appel direct à l'API Claude. null en cas de souci : l'app garde toujours une voie sans IA. */
export async function demander(systeme: string, contenu: string, max = 600): Promise<string | null> {
  if (!iaActive()) return null;
  try {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST", headers: { "content-type": "application/json", "x-api-key": cle(), "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: process.env.MODELE_CLAUDE || "claude-haiku-5-5", max_tokens: max, system: systeme, messages: [{ role: "user", content: contenu }] }),
      signal: AbortSignal.timeout(25_000),
    });
    if (!r.ok) { console.error("API Claude, code", r.status); return null; }
    const d = (await r.json()) as { content?: { type: string; text?: string }[] };
    return d.content?.filter((b) => b.type === "text").map((b) => b.text ?? "").join("").trim() || null;
  } catch (e) { console.error("API Claude injoignable", e instanceof Error ? e.name : ""); return null; }
}
