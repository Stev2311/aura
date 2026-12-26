"use client";
import { useEffect, useRef, useState } from "react";
import { passerAccueil, terminerAccueil } from "@/app/actions";
import { Bouton, Formulaire } from "./formulaire";
import { ChoixProfil, ChoixZone } from "./zone";

const EXEMPLES = ["Je crée des sites internet", "Je nettoie des bureaux", "Je suis comptable", "Je vends des assurances", "Je pose des enseignes"];
/** Trois questions, une par écran, puis la première recherche. */
export function Accueil({ offre, credits, departements }: { offre: string; credits: number; departements: { code: string; nom: string }[] }) {
  const [n, setN] = useState(0), [prenom, setPrenom] = useState(""), [societe, setSociete] = useState(""), [vend, setVend] = useState(offre), [manque, setManque] = useState("");
  const boite = useRef<HTMLDivElement>(null);
  useEffect(() => { boite.current?.querySelector<HTMLElement>("[data-ici] input:not([type=hidden]), [data-ici] textarea")?.focus({ preventScroll: true }); }, [n]);
  const suivant = () => { const m = n === 0 && !prenom.trim() ? "Dites-nous votre prénom." : n === 1 && vend.trim().length < 5 ? "Décrivez ce que vous vendez en quelques mots." : ""; setManque(m); if (!m) setN(n + 1); };
  const ici = (k: number) => ({ hidden: n !== k, "data-ici": n === k ? "" : undefined });
  return <div className="bienvenir" ref={boite}><div className="avance" role="progressbar" aria-label="Avancement" aria-valuemin={1} aria-valuemax={3} aria-valuenow={n + 1}>{[0, 1, 2].map((k) => <i key={k} className={k <= n ? "plein" : undefined} />)}</div>
    <Formulaire action={terminerAccueil} className="pile">
      <section {...ici(0)}><h1>Bienvenue sur Flair</h1><p>Trois questions, et vous voyez vos premières entreprises.</p>
        <label>Votre prénom<input name="prenom" value={prenom} maxLength={60} autoComplete="given-name" onChange={(e) => setPrenom(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); suivant(); } }} /></label>
        <label>Votre entreprise<small>Facultatif</small><input name="societe" value={societe} maxLength={100} autoComplete="organization" onChange={(e) => setSociete(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); suivant(); } }} /></label></section>
      <section {...ici(1)}><h1>Que vendez-vous{prenom.trim() ? `, ${prenom.trim()}` : ""} ?</h1><p>Une phrase suffit. Flair s'en sert pour choisir qui vous montrer.</p>
        <label>Votre offre<textarea name="offre" rows={2} maxLength={300} value={vend} placeholder="Je crée des sites internet pour les restaurants" onChange={(e) => setVend(e.target.value)} /></label>
        <div className="exemples"><span>Par exemple</span>{EXEMPLES.map((e) => <button key={e} type="button" onClick={() => setVend(e)}>{e}</button>)}</div></section>
      <section {...ici(2)}><h1>Quels clients cherchez-vous ?</h1><p>Vous pourrez changer à chaque recherche.</p>
        <ChoixZone departements={departements} titre="Votre zone" /><ChoixProfil />
        <p className="info"><b>Vous avez {credits} crédits offerts.</b> Chercher est gratuit. 1 crédit débloque le nom et le contact d'une entreprise qui vous plaît.</p></section>
      {manque && <p className="erreur" role="alert">{manque}</p>}
      <div className="boutons">{n > 0 && <button type="button" className="bouton simple" onClick={() => { setManque(""); setN(n - 1); }}>Retour</button>}
        {n < 2 ? <button type="button" key="suivant" className="bouton" onClick={suivant}>Continuer</button> : <Bouton key="fin" attente="Préparation">Trouver mes entreprises</Bouton>}</div>
    </Formulaire>
    <form action={passerAccueil}><button className="lien">Plus tard</button></form></div>;
}
