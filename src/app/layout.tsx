import type { Metadata } from "next";
import Link from "next/link";
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/public-sans";
import "./style.css";
import { DEMO, PRODUIT } from "@/lib/config";
import { utilisateur } from "@/lib/session";
import { charger, emailActif } from "@/lib/reglages";

export const metadata: Metadata = { title: { default: `${PRODUIT.nom}, trouver des entreprises à contacter`, template: `%s, ${PRODUIT.nom}` }, description: PRODUIT.promesse };
export const dynamic = "force-dynamic";

export default async function Cadre({ children }: { children: React.ReactNode }) {
  await charger();
  const u = await utilisateur();
  return (
    <html lang="fr"><body>
      <a className="saut" href="#contenu">Aller au contenu</a>
      {DEMO && <p className="demo">Version d'essai, toutes les entreprises affichées sont inventées.</p>}
      <header className="tete"><div className="large">
        <Link href={u ? "/recherche" : "/"} className="marque">{PRODUIT.nom}</Link>
        <nav aria-label="Navigation principale">
          {u ? <>
            <Link href="/recherche">Rechercher</Link><Link href="/fiches">Mes fiches</Link><Link href="/compte">Compte</Link>{u.admin ? <Link href="/reglages">Réglages</Link> : null}
          </> : <><Link href="/connexion">Se connecter</Link><Link href="/inscription" className="fort">Créer un compte</Link></>}
        </nav></div>
      </header>
      {u && !u.verifie && emailActif() && <p className="bandeau">Confirmez votre adresse avec le lien reçu par e-mail. <Link href="/compte">Recevoir un nouveau lien</Link></p>}
      <main id="contenu">{children}</main>
      <footer className="pied"><div className="large">
        <p>Données issues du BODACC et de l'annuaire officiel des entreprises.</p>
        <nav aria-label="Informations"><Link href="/retrait">Retirer mon entreprise</Link><Link href="/confidentialite">Données personnelles</Link><Link href="/conditions">Conditions</Link><Link href="/mentions-legales">Mentions légales</Link></nav>
      </div></footer>
    </body></html>);
}
