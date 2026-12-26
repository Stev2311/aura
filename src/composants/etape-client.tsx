"use client";
import { changerEtape } from "@/app/actions";
import { Formulaire } from "./formulaire";

/** L'étape se change directement dans la liste. */
export function EtapeClient({ siren, nom, statut, etapes }: { siren: string; nom: string; statut: string; etapes: [string, string][] }) {
  return <Formulaire action={changerEtape} className="etape-client"><input type="hidden" name="siren" value={siren} />
    <select name="statut" key={statut} defaultValue={statut} className={statut} aria-label={`Où en êtes-vous avec ${nom}`} onChange={(e) => e.currentTarget.form?.requestSubmit()}>{etapes.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Formulaire>;
}
