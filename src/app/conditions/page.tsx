import { OFFRES, PRODUIT } from "@/lib/config";
export const metadata = { title: "Conditions d'utilisation" };
export default function Page() { return <div className="etroit texte"><p className="info">Brouillon à compléter et à faire relire avant l'ouverture.</p><h1>Conditions d'utilisation</h1>
  <h2>Le service</h2><p>{PRODUIT.nom} aide à repérer des entreprises à partir de sources officielles. Les ventes marquées « environ » sont des estimations. Le service ne garantit ni réponse, ni vente.</p>
  <h2>La formule gratuite</h2><p>{OFFRES.gratuit.fiches} entreprises, une seule fois par personne.</p>
  <h2>Les abonnements</h2><p>Solo, {OFFRES.solo.fiches} entreprises pour {OFFRES.solo.prix} € par mois. Pro, {OFFRES.pro.fiches} entreprises pour {OFFRES.pro.prix} € par mois. Le paiement est mensuel et sans engagement. Les entreprises non ouvertes ne passent pas au mois suivant. Vous résiliez depuis votre compte, et la formule reste active jusqu'à la fin du mois payé. [Droit de rétractation et TVA à compléter.]</p>
  <h2>Votre prospection</h2><p>Vous restez responsable de vos messages. Ils doivent concerner l'activité professionnelle de l'entreprise, dire qui vous êtes et d'où vient l'information, et permettre de refuser simplement. Vous cessez d'écrire à toute entreprise qui le demande. L'envoi en masse et la revente des informations sont interdits.</p>
  <h2>Exactitude</h2><p>Les données viennent de sources publiques qui peuvent avoir du retard ou contenir des erreurs. Vérifiez avant de contacter.</p></div>; }
