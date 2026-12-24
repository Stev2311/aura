import { PRODUIT } from "@/lib/config";
import { Retrait } from "@/composants/champs";
export const metadata = { title: "Retirer mon entreprise" };
export default function Page() { return <div className="etroit"><h1>Retirer votre entreprise</h1><p>Vous ne voulez pas apparaître dans {PRODUIT.nom} ? Donnez votre numéro SIREN. Le retrait est immédiat, gratuit et définitif, y compris chez les utilisateurs qui avaient déjà votre fiche.</p><Retrait /><p className="note">On garde seulement votre numéro SIREN, pour ne plus jamais vous afficher.</p></div>; }
