import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "@fontsource-variable/mona-sans/wdth.css";
import "./style.css";
import "@/composants/vitrine/vitrine.css";
import { DEMO, OFFRES, PRODUIT } from "@/lib/config";
import { utilisateur } from "@/lib/session";
import { Marque } from "@/composants/marque";
import { Onglets } from "@/composants/onglets";
import { Avis } from "@/composants/avis";
import { FenetreFondateur } from "@/composants/fondateur";
import { offreFondateur } from "@/lib/lancement";
import { adresseSite, charger, emailActif } from "@/lib/reglages";

export const metadata: Metadata = { title: { default: `${PRODUIT.nom}, trouvez les entreprises qui ont besoin de vous`, template: `%s, ${PRODUIT.nom}` }, description: PRODUIT.promesse,
  metadataBase: new URL(adresseSite()), openGraph: { type: "website", locale: "fr_FR", siteName: PRODUIT.nom, title: `${PRODUIT.nom}, trouvez qui achète`, description: PRODUIT.promesse, images: [{ url: "/partage.png", width: 1200, height: 630, alt: "Flair, trouvez qui achète" }] }, twitter: { card: "summary_large_image" } };
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#08080A" };
export const dynamic = "force-dynamic";

export default async function Cadre({ children }: { children: React.ReactNode }) {
  await charger();
  const u = await utilisateur(), reste = u ? u.credits - u.utilises : 0, fondateur = u && reste === 0 ? offreFondateur(u) : null, formule = OFFRES[u?.offre as keyof typeof OFFRES] ?? OFFRES.gratuit;
  return (
    <html lang="fr"><body className={u ? "app" : undefined}>
      <a className="saut" href="#contenu">Aller au contenu</a>
      {DEMO && <p className="demo">Version d'essai, toutes les entreprises affichées sont inventées.</p>}
      <header className="tete"><div className="large">
        <Marque vers={u ? "/tableau" : "/"} />
        {u ? <>
          <Link href="/reglages" className="cote-haut"><span className="avatar" aria-hidden="true">{(u.prenom || u.email)[0]!.toUpperCase()}</span><span>{u.prenom || formule.nom}<small>{u.societe || u.email}</small></span></Link>
          <p className="groupe" aria-hidden="true">Votre espace</p>
          <Onglets />
          <Avis />
          <div className="cote-bas"><div className="quota"><p><b>{reste} crédit{reste > 1 ? "s" : ""}</b>1 crédit débloque le nom et le contact d'une entreprise</p><div className="graduation" aria-hidden="true">{Array.from({ length: 30 }, (_, i) => <i key={i} className={i / 30 < reste / Math.max(1, u.credits) ? "plein" : undefined} />)}</div></div>
            <nav aria-label="Informations"><Link href="/conditions">Conditions</Link><Link href="/confidentialite">Données personnelles</Link><Link href="/mentions-legales">Mentions légales</Link></nav></div></>
          : <nav className="visite" aria-label="Navigation principale"><Link className="ancre" href="/#etapes">Ce qu'il fait</Link><Link className="ancre" href="/#metiers">Pour qui</Link><Link className="ancre" href="/#prix">Prix</Link><Link className="ancre" href="/#questions">Questions</Link><Link href="/connexion">Se connecter</Link><Link href="/inscription" className="brille">Essayer</Link></nav>}</div>
      </header>
      {u && !u.verifie && emailActif() && <p className="bandeau">Confirmez votre adresse avec le lien reçu par e-mail. <Link href="/reglages">Recevoir un nouveau lien</Link></p>}
      {u && fondateur && <FenetreFondateur o={fondateur} credits={u.credits} compte={u.id} />}
      <main id="contenu">{children}</main>
      <footer className="pied"><div className="large">
        <div><Marque vers="/" /><p>Flair lit le bulletin officiel des annonces commerciales et l'annuaire des entreprises, et vous dit qui a une raison d'acheter.</p></div>
        <nav aria-label="Flair"><b>Flair</b><Link href="/#etapes">Ce qu'il fait</Link><Link href="/#prix">Prix</Link><Link href="/#questions">Questions</Link></nav>
        <nav aria-label="Votre compte"><b>Votre compte</b><Link href="/inscription">Créer un compte</Link><Link href="/connexion">Se connecter</Link></nav>
        <nav aria-label="Informations"><b>Informations</b><Link href="/retrait">Retirer mon entreprise</Link><Link href="/confidentialite">Données personnelles</Link><Link href="/conditions">Conditions</Link><Link href="/mentions-legales">Mentions légales</Link></nav>
      </div></footer>
    </body></html>);
}
