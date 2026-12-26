"use client";
import { changerAdresse, changerPasse, enregistrerActivite, enregistrerProfil, fermerAutresSessions } from "@/app/actions";
import { Bouton, Formulaire } from "./formulaire";
import { ChoixProfil, ChoixZone } from "./zone";

export const MonProfil = ({ prenom, societe }: { prenom: string; societe: string }) => (
  <Formulaire action={enregistrerProfil} className="pile" initial={{ prenom, societe }}>{(v) => <>
    <div className="deux"><label>Prénom<input name="prenom" maxLength={60} autoComplete="given-name" defaultValue={v.prenom} key={`p${v.prenom}`} /></label><label>Entreprise<input name="societe" maxLength={100} autoComplete="organization" defaultValue={v.societe} key={`s${v.societe}`} /></label></div>
    <Bouton genre="simple" attente="Enregistrement">Enregistrer</Bouton></>}</Formulaire>);
export const MonActivite = ({ offre, zone, profil, departements }: { offre: string; zone: string[]; profil: string; departements: { code: string; nom: string }[] }) => (
  <Formulaire action={enregistrerActivite} className="pile" initial={{ offre }}>{(v) => <>
    <label>Ce que vous vendez<textarea name="offre" rows={2} maxLength={300} defaultValue={v.offre} key={v.offre} placeholder="Je crée des sites internet pour les restaurants" /></label>
    <ChoixZone departements={departements} initial={zone} titre="Votre zone habituelle" />
    <ChoixProfil initial={profil} />
    <Bouton genre="simple" attente="Enregistrement">Enregistrer</Bouton></>}</Formulaire>);
export const MonAdresse = ({ email }: { email: string }) => <details><summary>Adresse e-mail<small>{email}</small></summary>
  <Formulaire action={changerAdresse} className="pile">{(v) => <>
    <label>Nouvelle adresse<input name="email" type="email" required autoComplete="email" defaultValue={v.email} /></label>
    <label>Votre mot de passe, pour confirmer<input name="passe" type="password" required autoComplete="current-password" /></label>
    <Bouton genre="simple" attente="Enregistrement">Changer mon adresse</Bouton></>}</Formulaire></details>;
export const MonPasse = () => <details><summary>Mot de passe<small>Le changer déconnecte vos autres appareils</small></summary>
  <Formulaire action={changerPasse} className="pile">
    <label>Mot de passe actuel<input name="actuel" type="password" required autoComplete="current-password" /></label>
    <label>Nouveau mot de passe<small>10 caractères au minimum</small><input name="passe" type="password" minLength={10} required autoComplete="new-password" /></label>
    <Bouton genre="simple" attente="Enregistrement">Changer mon mot de passe</Bouton></Formulaire></details>;
export const AutresAppareils = () => <Formulaire action={fermerAutresSessions}><Bouton genre="simple" attente="Déconnexion">Déconnecter les autres</Bouton></Formulaire>;
