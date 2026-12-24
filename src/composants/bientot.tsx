import Link from "next/link";
/** Affiché tant que la base n'est pas branchée. Disparaît tout seul ensuite. */
export const Bientot = () => <div className="etroit"><h1>Les comptes ouvrent très vite</h1><p>Flair se prépare. La création de compte n'est pas encore ouverte, revenez dans quelques jours.</p><Link className="bouton plein" href="/">Revenir à l'accueil</Link></div>;
