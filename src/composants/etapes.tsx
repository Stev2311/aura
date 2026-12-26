/** Où l'on en est : décrire, viser, choisir. La même suite sur les trois pages d'une recherche. */
const NOMS = ["Votre offre", "Qui viser", "Vos clients"];
export function Etapes({ ici }: { ici: 1 | 2 | 3 }) {
  return <ol className="etapes" aria-label="Étapes de la recherche">{NOMS.map((n, i) => <li key={n} className={i + 1 < ici ? "faite" : undefined} aria-current={i + 1 === ici ? "step" : undefined}><b>{i + 1}</b>{n}</li>)}</ol>;
}
