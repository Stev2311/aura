/** Le score, en fenêtre : plus il y a de carreaux allumés, plus le client vous correspond. */
export function Fenetre({ n, taille = 26 }: { n: number; taille?: number }) {
  return <svg className="fenetre" viewBox="0 0 26 26" width={taille} height={taille} role="img" aria-label={`${n} carreaux allumés sur 4`}>
    {[[0, 0], [14, 0], [0, 14], [14, 14]].map(([x, y], i) => <rect key={i} x={x} y={y} width="12" height="12" rx="3" className={i < n ? "plein" : "vide"} />)}</svg>;
}
export const carreaux = (score: number) => Math.min(4, Math.max(1, Math.round(score / 25)));
