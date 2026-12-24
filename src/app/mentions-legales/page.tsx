import { PRODUIT } from "@/lib/config";
export const metadata = { title: "Mentions légales" };
export default function Page() { return <div className="etroit texte"><p className="info">Brouillon à compléter et à faire relire avant l'ouverture.</p><h1>Mentions légales</h1>
  <h2>Éditeur</h2><p>{PRODUIT.editeur}, [forme juridique], [adresse], SIREN [numéro]. Contact : [adresse e-mail]. Responsable de la publication : [nom].</p>
  <h2>Hébergeur</h2><p>OVH SAS, 2 rue Kellermann, 59100 Roubaix, France.</p>
  <h2>Sources des données</h2><p>Annonces du BODACC, publiées par la DILA, et annuaire officiel des entreprises, à partir des données de l'Insee et de l'Inpi, réutilisées sous licence ouverte. La date de relevé figure sur chaque fiche. Ces organismes ne sont pas partenaires de {PRODUIT.nom}.</p></div>; }
