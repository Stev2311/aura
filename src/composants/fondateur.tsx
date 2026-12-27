"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { abonner, appliquerCode, reserverPrix } from "@/app/actions";
import { Bouton, Formulaire } from "./formulaire";

export type OffreFondateur = { code: string; remise: number; fin: string; applique: boolean; paiement: boolean; reservee: string | null; formules: { cle: string; nom: string; prix: string; reduit: string; credits: number }[] };
/** Le code barre le prix de base et affiche le prix gardé tant que l'on reste abonné. */
export function Formules({ o }: { o: OffreFondateur }) {
  return <div className="fondateur">
    {o.applique ? <p className="reussite" role="status">Code appliqué. Vous avez {o.remise} % de remise tant que vous restez abonné.</p>
      : <Formulaire action={appliquerCode} className="code-fondateur">{(v) => <><label>Écrivez le code {o.code}<input name="code" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={30} required defaultValue={v.code} /></label><Bouton attente="Un instant">Appliquer</Bouton></>}</Formulaire>}
    <ul className="trois-formules">{o.formules.map((f) => <li key={f.cle} className={f.cle === "pro" ? "phare" : undefined}><h3>{f.nom}</h3>
      <p className="tarif">{o.applique ? <><s><span className="saut">Au lieu de </span>{f.prix}</s><b>{f.reduit}</b></> : <b>{f.prix}</b>}<small>par mois</small></p><p>{f.credits} crédits chaque mois</p>
      {o.paiement ? <Formulaire action={abonner}><input type="hidden" name="offre" value={f.cle} /><Bouton genre={f.cle === "pro" ? "plein" : "simple"} attente="Ouverture du paiement">{`Prendre ${f.nom}`}</Bouton></Formulaire>
        : o.reservee === f.cle ? <p className="pastille">Prix réservé</p>
        : o.applique ? <Formulaire action={reserverPrix}><input type="hidden" name="offre" value={f.cle} /><Bouton genre={f.cle === "pro" ? "plein" : "simple"} attente="Un instant">Réserver</Bouton></Formulaire> : null}</li>)}</ul>
    {!o.paiement && <p className="note">{o.reservee ? "C'est réservé, rien n'est débité. Vous retrouverez ce prix dans vos Réglages dès l'ouverture du paiement." : "Le paiement ouvre dans quelques jours. Vous pouvez déjà réserver votre prix, rien n'est débité."}</p>}
  </div>;
}
/** S'ouvre une seule fois, quand le dernier crédit est utilisé. On la retrouve ensuite dans Réglages. */
export function FenetreFondateur({ o, credits, compte }: { o: OffreFondateur; credits: number; compte: number }) {
  const boite = useRef<HTMLDialogElement>(null), cle = `flair-fondateur-${compte}`;
  useEffect(() => { let vue = false; try { vue = localStorage.getItem(cle) === "1"; } catch { /* stockage refusé */ } if (vue) return; const t = setTimeout(() => { if (!document.querySelector("dialog[open]")) boite.current?.showModal(); }, 1400); return () => clearTimeout(t); }, [cle]);
  const fermer = () => boite.current?.close();
  return <dialog ref={boite} className="fenetre" aria-labelledby="titre-fondateur" onClose={() => { try { localStorage.setItem(cle, "1"); } catch { /* elle se rouvrira */ } }} onClick={(e) => { if (e.target === e.currentTarget) fermer(); }}><div>
    <button type="button" className="fermer" onClick={fermer} aria-label="Fermer">×</button>
    <h2 id="titre-fondateur">Vos {credits} crédits sont utilisés</h2>
    {!o.applique && <p>Vous êtes parmi les 50 premiers. Votre code vous donne {o.remise} % de remise tant que vous restez abonné. Il marche jusqu'au {o.fin}.</p>}
    <Formules o={o} />
    <p className="suite-bilan">Vous ne continuez pas ? <Link href="/bilan" onClick={fermer}>Dites-nous ce qu'on doit améliorer</Link></p></div></dialog>;
}
