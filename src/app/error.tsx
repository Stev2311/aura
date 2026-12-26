"use client";
export default function Page({ reset }: { reset: () => void }) { return <div className="etroit"><h1>La page n'a pas pu s'afficher</h1><p>Vos entreprises sont bien enregistrées. Essayez de recharger.</p><button className="bouton plein" onClick={reset}>Recharger la page</button></div>; }
