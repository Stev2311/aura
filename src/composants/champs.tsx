"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { abonner, choisirPasse, confirmerAdresse, connecter, demanderNouveauPasse, demanderRetrait, devenirAdmin, gererAbonnement, inscrire, proposer, relierClaude, relierEmploi, relierEmail, relierGoogleReglage, relierStripe, renvoyerVerification, supprimerCompte } from "@/app/actions";
import { Bouton, Formulaire } from "./formulaire";

function Compte({ v, nouveau }: { v: Record<string, string>; nouveau: boolean }) {
  return <>
    <label>Adresse e-mail professionnelle<input name="email" type="email" autoComplete="email" required defaultValue={v.email} /></label>
    <label>Mot de passe{nouveau && <small>10 caractères au minimum</small>}
      <input name="passe" type="password" autoComplete={nouveau ? "new-password" : "current-password"} minLength={nouveau ? 10 : undefined} required /></label>
  </>;
}
export const Inscription = ({ offre }: { offre: string }) => (
  <Formulaire action={inscrire} className="pile" initial={{ offre }}>{(v) => <>
    <input type="hidden" name="offre" value={v.offre ?? ""} />
    <Compte v={v} nouveau /><Bouton attente="Création du compte">Créer mon compte</Bouton></>}
  </Formulaire>);
export const Connexion = () => (
  <Formulaire action={connecter} className="pile">{(v) => <><Compte v={v} nouveau={false} /><Bouton attente="Connexion">Se connecter</Bouton></>}</Formulaire>);
export function AvecGoogle({ offre = "" }: { offre?: string }) {
  return <><a className="google" href={`/api/google/depart${offre ? `?offre=${encodeURIComponent(offre)}` : ""}`}>
    <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#4285F4" d="M45.1 24.5c0-1.6-.1-3.1-.4-4.5H24v8.5h11.8a10.1 10.1 0 0 1-4.4 6.6v5.5h7.1c4.2-3.8 6.6-9.5 6.6-16.1z"/><path fill="#34A853" d="M24 46c5.9 0 10.9-2 14.5-5.4l-7.1-5.5a13.3 13.3 0 0 1-19.8-7H4.3v5.7A22 22 0 0 0 24 46z"/><path fill="#FBBC05" d="M11.6 28.1a13.2 13.2 0 0 1 0-8.3v-5.7H4.3a22 22 0 0 0 0 19.7z"/><path fill="#EA4335" d="M24 10.8c3.2 0 6.1 1.1 8.4 3.3l6.3-6.3A22 22 0 0 0 4.3 14.1l7.3 5.7A13.2 13.2 0 0 1 24 10.8z"/></svg>
    Continuer avec Google</a><p className="ou">ou avec votre e-mail</p></>;
}
export const Suppression = ({ aPasse }: { aPasse: boolean }) => (
  <Formulaire action={supprimerCompte} className="pile">
    {aPasse ? <label>Votre mot de passe, pour confirmer<input name="passe" type="password" autoComplete="current-password" required /></label>
      : <label>Votre adresse e-mail, pour confirmer<input name="email" type="email" required /></label>}
    <Bouton genre="danger" attente="Suppression">Supprimer mon compte</Bouton>
  </Formulaire>);
export const Retrait = () => (
  <Formulaire action={demanderRetrait} className="pile">{(v) => <>
    <label>Numéro SIREN<small>9 chiffres, présents sur vos factures</small><input name="siren" inputMode="numeric" required defaultValue={v.siren} /></label>
    <label>Adresse e-mail<small>Facultatif, seulement si vous attendez une réponse</small><input name="email" type="email" defaultValue={v.email} /></label>
    <Bouton attente="Retrait en cours">Retirer mon entreprise</Bouton></>}
  </Formulaire>);

const EXEMPLES = ["Je crée des sites internet", "Je nettoie des bureaux", "Je suis comptable", "Je vends des assurances", "Je pose des enseignes"];
export function NouvelleRecherche({ offre, departements, tailles }: { offre: string; departements: { code: string; nom: string }[]; tailles: { code: string; nom: string }[] }) {
  const [choisis, setChoisis] = useState<string[]>([]), champ = useRef<HTMLTextAreaElement>(null);
  const nom = (c: string) => departements.find((d) => d.code === c)?.nom ?? c;
  return (
    <Formulaire action={proposer} className="pile demande" initial={{ offre, taille: "toutes" }}>{(v) => <>
      <div className="question"><label>Votre offre, en une phrase
        <textarea ref={champ} name="offre" rows={2} maxLength={300} required defaultValue={v.offre} placeholder="Je crée des sites internet pour les restaurants" /></label>
        <div className="exemples"><span>Par exemple</span>{EXEMPLES.map((e) => <button key={e} type="button" onClick={() => { if (champ.current) { champ.current.value = e; champ.current.focus(); } }}>{e}</button>)}</div></div>
      <div className="question"><label>Où cherchez-vous ?<small>{choisis.length ? `Seulement dans ${choisis.length > 1 ? `ces ${choisis.length} départements` : "ce département"}` : "Partout en France. Choisissez un département pour resserrer"}</small>
        <select value="" onChange={(e) => { const c = e.target.value; if (c) setChoisis((l) => (l.includes(c) ? l : [...l, c])); }}>
          <option value="">{choisis.length ? "Ajouter un département" : "Toute la France"}</option>
          {departements.filter((d) => !choisis.includes(d.code)).map((d) => <option key={d.code} value={d.code}>{d.code} {d.nom}</option>)}
        </select></label>
        {choisis.length > 0 && <ul className="choisis">{choisis.map((c) => <li key={c}><input type="hidden" name="departement" value={c} />{nom(c)}
          <button type="button" onClick={() => setChoisis((l) => l.filter((x) => x !== c))} aria-label={`Retirer ${nom(c)}`}>×</button></li>)}</ul>}</div>
      <details className="question precisions"><summary>Préciser, si vous voulez</summary>
        <label>Votre prix<small>Pour une vente, sur un an. Flair montre d'abord celles qui peuvent le payer</small><input name="prix" inputMode="numeric" maxLength={9} defaultValue={v.prix} placeholder="1500" /></label>
        <label>Des clients en tête ?<small>Sinon Flair propose</small><input name="clients" maxLength={200} defaultValue={v.clients} placeholder="Restaurants, traiteurs" /></label>
        <label>Nombre de salariés<select name="taille" defaultValue={v.taille}>{tailles.map((t) => <option key={t.code} value={t.code}>{t.nom}</option>)}</select></label></details>
      <Bouton attente="Préparation">Continuer</Bouton></>}
    </Formulaire>);
}

/** Relit la page tant que la recherche tourne. */
export function Actualiser() {
  const r = useRouter();
  useEffect(() => { const t = setInterval(() => r.refresh(), 2500); return () => clearInterval(t); }, [r]);
  return null;
}
export const Renvoyer = () => <Formulaire action={renvoyerVerification}><Bouton genre="simple" attente="Envoi">Recevoir un nouveau lien</Bouton></Formulaire>;
export const Confirmer = ({ jeton }: { jeton: string }) => <Formulaire action={confirmerAdresse}><input type="hidden" name="jeton" value={jeton} /><Bouton attente="Confirmation">Confirmer mon adresse</Bouton></Formulaire>;
export const Oubli = () => (
  <Formulaire action={demanderNouveauPasse} className="pile">{(v) => <><label>Adresse e-mail<input name="email" type="email" autoComplete="email" required defaultValue={v.email} /></label><Bouton attente="Envoi">Recevoir un lien</Bouton></>}</Formulaire>);
export const NouveauPasse = ({ jeton }: { jeton: string }) => (
  <Formulaire action={choisirPasse} className="pile"><input type="hidden" name="jeton" value={jeton} />
    <label>Nouveau mot de passe<small>10 caractères au minimum</small><input name="passe" type="password" autoComplete="new-password" minLength={10} required /></label>
    <Bouton attente="Enregistrement">Enregistrer et me connecter</Bouton></Formulaire>);
export const PremierAcces = ({ jeton }: { jeton: string }) => (
  <Formulaire action={devenirAdmin} className="pile">{(v) => <><input type="hidden" name="jeton" value={jeton} /><Compte v={v} nouveau /><Bouton attente="Création du compte">Créer mon compte administrateur</Bouton></>}</Formulaire>);

export const Abonner = ({ offre, nom, genre }: { offre: string; nom: string; genre?: "plein" | "simple" }) => (
  <Formulaire action={abonner}><input type="hidden" name="offre" value={offre} /><Bouton genre={genre} attente="Ouverture du paiement">{`S'abonner à ${nom}`}</Bouton></Formulaire>);
export const Gerer = () => <Formulaire action={gererAbonnement}><Bouton genre="simple" attente="Ouverture">Gérer mon abonnement</Bouton></Formulaire>;

export const ReglageGoogle = ({ id, pose }: { id: string; pose: boolean }) => (
  <Formulaire action={relierGoogleReglage} className="pile" initial={{ id }}>{(v) => <>
    <label>Identifiant client<input name="id" required defaultValue={v.id} autoComplete="off" /></label>
    <label>Code secret du client{pose && <small>Déjà enregistré. Laissez vide pour le garder</small>}<input name="secret" type="password" autoComplete="off" /></label>
    <Bouton attente="Enregistrement">Relier Google</Bouton></>}</Formulaire>);
export const ReglageEmail = ({ initial, pose }: { initial: Record<string, string>; pose: boolean }) => (
  <Formulaire action={relierEmail} className="pile" initial={initial}>{(v) => <>
    <label>Adresse d'envoi<input name="utilisateur" type="email" required defaultValue={v.utilisateur} autoComplete="off" /></label>
    <label>Mot de passe de cette adresse{pose && <small>Déjà enregistré. Laissez vide pour le garder</small>}<input name="passe" type="password" autoComplete="off" /></label>
    <label>Nom affiché<input name="nom" defaultValue={v.nom} /></label>
    <div className="deux"><label>Serveur d'envoi<input name="hote" required defaultValue={v.hote} /></label><label>Port<input name="port" inputMode="numeric" required defaultValue={v.port} /></label></div>
    <Bouton attente="Vérification">Relier cette adresse</Bouton></>}</Formulaire>);
export const ReglageStripe = () => (
  <Formulaire action={relierStripe} className="pile"><label>Clé secrète Stripe<small>Commence par sk_test_ pour un essai, sk_live_ pour de vrais paiements</small><input name="cle" type="password" required autoComplete="off" /></label>
    <Bouton attente="Préparation de Stripe">Relier Stripe</Bouton></Formulaire>);
export const ReglageEmploi = ({ id, pose }: { id: string; pose: boolean }) => (
  <Formulaire action={relierEmploi} className="pile"><label>Identifiant client<input name="identifiant" autoComplete="off" defaultValue={id} /></label>
    <label>Clé secrète{pose && <small>Déjà enregistrée. Laissez vide pour la garder</small>}<input name="cle" type="password" autoComplete="off" /></label>
    <Bouton genre="simple" attente="Vérification">Relier France Travail</Bouton></Formulaire>);
export const ReglageClaude = () => (
  <Formulaire action={relierClaude} className="pile"><label>Clé de l'API Claude<small>Laissez vide pour désactiver</small><input name="cle" type="password" autoComplete="off" /></label>
    <Bouton genre="simple" attente="Enregistrement">Enregistrer la clé</Bouton></Formulaire>);
