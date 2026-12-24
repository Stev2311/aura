"use client";
import { useActionState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import type { Etat } from "@/app/actions";

export function Bouton({ children, attente, genre = "plein" }: { children: ReactNode; attente: string; genre?: "plein" | "simple" | "danger" }) {
  const { pending } = useFormStatus();
  return <button className={`bouton ${genre}`} disabled={pending}>{pending ? attente : children}</button>;
}

/** Formulaire relié à une action du serveur, avec le message d'erreur ou de réussite. */
export function Formulaire({ action, children, className, initial }: { action: (e: Etat, f: FormData) => Promise<Etat>; children: ReactNode | ((v: Record<string, string>) => ReactNode); className?: string; initial?: Record<string, string> }) {
  const [etat, envoyer] = useActionState(action, {});
  return (
    <form action={envoyer} className={className}>
      {typeof children === "function" ? children({ ...initial, ...etat.valeurs }) : children}
      {etat.erreur && <p className="erreur" role="alert">{etat.erreur}</p>}
      {etat.ok && <p className="reussite" role="status">{etat.ok}</p>}
    </form>
  );
}
