"use client";
import { useRef } from "react";
import { usePathname } from "next/navigation";
import { donnerAvis } from "@/app/actions";
import { Bouton, Formulaire } from "./formulaire";

/** Toujours à portée de main : ce qui gêne se dit sur la page où ça gêne. */
export function Avis() {
  const boite = useRef<HTMLDialogElement>(null), page = usePathname();
  return <div className="avis"><button type="button" onClick={() => boite.current?.showModal()}><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M20 11.5a7.5 7.5 0 0 1-11 6.6L4 19.5l1.5-4.6A7.5 7.5 0 1 1 20 11.5Z" /></svg>Donner mon avis</button>
    <dialog ref={boite} aria-labelledby="titre-avis" onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}><div>
      <h2 id="titre-avis">Qu'est-ce qu'on peut améliorer ?</h2><p>Un mot pas clair, une entreprise mal choisie, une idée. Dites-le simplement.</p>
      <Formulaire action={donnerAvis} className="pile">{(v) => <><input type="hidden" name="page" value={page} />
        <label>Votre avis<textarea name="texte" rows={5} maxLength={2000} required defaultValue={v.texte} /></label>
        <div className="boutons"><button type="button" className="bouton simple" onClick={() => boite.current?.close()}>Fermer</button><Bouton attente="Envoi">Envoyer</Bouton></div></>}</Formulaire></div></dialog></div>;
}
