import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "@fontsource-variable/mona-sans/wdth.css";
import "./style.css";
import "@/composants/vitrine/vitrine.css";
import { DEMO, PRODUIT } from "@/lib/config";
import { utilisateur } from "@/lib/session";
import { Onglets } from "@/composants/onglets";
import { charger, emailActif } from "@/lib/reglages";

export const metadata: Metadata = { title: { default: `${PRODUIT.nom}, trouvez les entreprises qui ont besoin de vous`, template: `%s, ${PRODUIT.nom}` }, description: PRODUIT.promesse };
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#FFFFFF" };
export const dynamic = "force-dynamic";

export default async function Cadre({ children }: { children: React.ReactNode }) {
  await charger();
  const u = await utilisateur();
  return (
    <html lang="fr"><body className={u ? "app" : undefined}>
      <a className="saut" href="#contenu">Aller au contenu</a>
      {DEMO && <p className="demo">Version d'essai, toutes les entreprises affichées sont inventées.</p>}
      <header className="tete"><div className="large">
        <Link href={u ? "/recherche" : "/"} className="marque"><svg viewBox="0 0 26 26" aria-hidden="true"><rect width="12" height="12" rx="3" fill="currentColor" /><rect x="14" width="12" height="12" rx="3" fill="#8C1030" /><rect y="14" width="12" height="12" rx="3" fill="currentColor" /><rect x="14" y="14" width="12" height="12" rx="3" fill="currentColor" /></svg>{PRODUIT.nom}</Link>
        {u ? <><Onglets admin={Boolean(u.admin)} /><div className="reste"><p><b>{u.credits - u.utilises}</b> entreprise{u.credits - u.utilises > 1 ? "s" : ""} à ouvrir</p><nav aria-label="Informations"><Link href="/conditions">Conditions</Link><Link href="/confidentialite">Données personnelles</Link><Link href="/mentions-legales">Mentions légales</Link></nav></div></>
          : <nav aria-label="Navigation principale"><Link className="ancre" href="/#etapes">Comment ça marche</Link><Link className="ancre" href="/#prix">Prix</Link><Link className="ancre" href="/#questions">Questions</Link><Link href="/connexion">Se connecter</Link><Link href="/inscription" className="fort">Créer un compte</Link></nav>}</div>
      </header>
      {u && !u.verifie && emailActif() && <p className="bandeau">Confirmez votre adresse avec le lien reçu par e-mail. <Link href="/compte">Recevoir un nouveau lien</Link></p>}
      <main id="contenu">{children}</main>
      <footer className="pied"><div className="large">
        <p>Les informations viennent du BODACC et de l'annuaire officiel des entreprises.</p>
        <nav aria-label="Informations"><Link href="/retrait">Retirer mon entreprise</Link><Link href="/confidentialite">Données personnelles</Link><Link href="/conditions">Conditions</Link><Link href="/mentions-legales">Mentions légales</Link></nav>
      </div></footer>
    </body></html>);
}
