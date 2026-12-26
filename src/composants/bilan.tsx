"use client";
import { envoyerBilan } from "@/app/actions";
import { Bouton, Formulaire } from "./formulaire";

const Choix = ({ nom, valeur, titre, detail, garde }: { nom: string; valeur: string; titre: string; detail?: string; garde?: string }) =>
  <label className="choix"><input type="radio" name={nom} value={valeur} required defaultChecked={garde === valeur} /><span><b>{titre}</b>{detail && <small>{detail}</small>}</span></label>;
/** Payer ou non, on demande la même chose à tout le monde. */
export const Bilan = ({ solo, pro, ouvert }: { solo: string; pro: string; ouvert: boolean }) => (
  <Formulaire action={envoyerBilan} className="pile">{(v) => <>
    <fieldset><legend>Avez-vous contacté des entreprises ?</legend>
      <Choix nom="contact" valeur="resultat" garde={v.contact} titre="Oui, et ça a donné quelque chose" /><Choix nom="contact" valeur="sans_reponse" garde={v.contact} titre="Oui, sans réponse pour l'instant" /><Choix nom="contact" valeur="pas_encore" garde={v.contact} titre="Pas encore" /></fieldset>
    <label>Qu'est-ce qu'on devrait améliorer ?<textarea name="texte" rows={4} maxLength={2000} required defaultValue={v.texte} key={v.texte} placeholder="Ce qui manque, ce qui n'est pas clair, ce qui vous a servi" /></label>
    <fieldset><legend>Et maintenant ?</legend>
      <Choix nom="suite" valeur="solo" garde={v.suite} titre="Je continue avec Solo" detail={solo} /><Choix nom="suite" valeur="pro" garde={v.suite} titre="Je continue avec Pro" detail={pro} /><Choix nom="suite" valeur="non" garde={v.suite} titre="Je m'arrête là pour l'instant" detail="Votre compte reste ouvert et gratuit" /></fieldset>
    {!ouvert && <p className="note">Les formules payantes ne sont pas encore ouvertes. Choisir ne vous engage à rien.</p>}
    <Bouton attente="Envoi">Envoyer</Bouton></>}</Formulaire>);
