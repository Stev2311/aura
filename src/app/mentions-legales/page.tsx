import { PRODUIT } from "@/lib/config";
export const metadata = { title: "Mentions légales" };
export default function Page() { return <div className="etroit texte"><p className="info">Brouillon à compléter et à faire relire avant l'ouverture.</p><h1>Mentions légales</h1>
  <h2>Éditeur</h2><p>{PRODUIT.editeur}, [forme juridique], [adresse], SIREN [numéro]. Contact : [adresse e-mail]. Responsable de la publication : [nom].</p>
  <h2>Hébergeur</h2><p>Vercel Inc., 440 N Barranca Avenue #4133, Covina, CA 91723, États-Unis.</p>
  <h2>Sources des données</h2><p>Annonces du BODACC, publiées par la DILA, et annuaire officiel des entreprises, à partir des données de l'Insee et de l'Inpi, réutilisées sous licence ouverte. Une partie des coordonnées vient d'OpenStreetMap, © ses contributeurs, licence ODbL, et de la liste des professionnels RGE de l'ADEME, licence ouverte. La date de relevé figure sur la page de chaque entreprise. Les contours des départements viennent d'Admin Express de l'IGN, licence ouverte. Ces organismes ne sont pas partenaires de {PRODUIT.nom}.</p></div>; }
