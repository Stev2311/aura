import type { Details } from "../identite";

/** Seuls ces champs entrent dans l'application. Aucun nom de personne. Les coordonnées de l'entreprise sont lues à part (contact.ts). */
export type Entreprise = {
  siren: string;
  nom: string;
  naf: string | null;
  naf25: string | null;
  adresse: string | null;
  codePostal: string | null;
  ville: string | null;
  departement: string | null;
  effectif: string | null; // code de tranche Insee
  creation: string | null; // aaaa-mm-jj
  enseigne: string | null; // nom affiché sur la devanture
  ca: number | null; // dernier chiffre d'affaires publié, en euros
  caAnnee: number | null;
  lat: number | null;
  lon: number | null;
  details?: Details | null; // forme, comptes, labels
};

export type TypeSignal = "creation" | "reprise" | "demenagement" | "capital" | "direction" | "recrutement" | "jeune" | "aucun";

export type Signal = { siren: string; type: TypeSignal; date: string | null; source: string; capital?: number | null };

export class SourceIndisponible extends Error {
  constructor(readonly source: string, detail: string) {
    super(`${source} ne répond pas (${detail})`);
    this.name = "SourceIndisponible";
  }
}
