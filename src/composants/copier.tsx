"use client";
import { useState } from "react";
export function Copier({ texte }: { texte: string }) {
  const [fait, setFait] = useState(false);
  return <button type="button" className="bouton simple" onClick={async () => { try { await navigator.clipboard.writeText(texte); setFait(true); setTimeout(() => setFait(false), 2000); } catch { /* copie refusée par le navigateur */ } }}>{fait ? "Copié" : "Copier"}</button>;
}
