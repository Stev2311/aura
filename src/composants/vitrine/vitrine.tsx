"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useInView, useReducedMotion, useScroll, useTransform, type MotionValue } from "motion/react";
import { OFFRES_DEMO } from "./boutiques";
import { RueAllumee, RueVivante } from "./rue";

/** Le score, en fenêtre : plus il y a de carreaux allumés, plus le client vous correspond. */
export function Fenetre({ n, taille = 26 }: { n: number; taille?: number }) {
  return <svg className="fenetre" viewBox="0 0 26 26" width={taille} height={taille} role="img" aria-label={`${n} carreaux allumés sur 4`}>
    {[[0, 0], [14, 0], [0, 14], [14, 14]].map(([x, y], i) => <rect key={i} x={x} y={y} width="12" height="12" rx="3" className={i < n ? "plein" : "vide"} />)}</svg>;
}

type Client = { nom: string; ville: string; metier: string; raison: string; quand: string; taille: string; creee: string; n: number; message: string };
const CLIENTS: Client[] = [
  { nom: "La Table du Quai", ville: "Cognac", metier: "Restaurant", raison: "Vient d’ouvrir", quand: "il y a 4 jours", taille: "1 à 2 salariés", creee: "Ce mois-ci", n: 4, message: "Bonjour, j’ai vu que La Table du Quai vient d’ouvrir à Cognac, félicitations. Je crée des sites pour les restaurants, avec la carte et la réservation. Si vous n’en avez pas encore, je peux vous montrer un exemple cette semaine." },
  { nom: "Salon Josette", ville: "Jarnac", metier: "Coiffure", raison: "Vient d’ouvrir", quand: "il y a 9 jours", taille: "Pas de salarié", creee: "Ce mois-ci", n: 4, message: "Bonjour, le Salon Josette vient d’ouvrir à Jarnac et je tenais à vous souhaiter un bon démarrage. Je crée des sites avec prise de rendez-vous pour les salons. Est-ce que je peux vous en montrer un ?" },
  { nom: "Pivoine", ville: "Saintes", metier: "Fleuriste", raison: "Change de propriétaire", quand: "il y a 8 jours", taille: "1 à 2 salariés", creee: "2014", n: 3, message: "Bonjour, j’ai appris que Pivoine changeait de mains à Saintes. C’est souvent le moment de rafraîchir le site. Je peux regarder l’actuel et vous dire en deux minutes ce que je garderais." },
  { nom: "Fournil Aubin", ville: "Angoulême", metier: "Boulangerie", raison: "Change de propriétaire", quand: "il y a 6 jours", taille: "3 à 5 salariés", creee: "2009", n: 3, message: "Bonjour, vous venez de reprendre le Fournil Aubin à Angoulême, bravo. Je crée des sites pour les commerces de bouche. Si l’ancien site est parti avec l’ancien propriétaire, je peux vous aider à repartir vite." },
  { nom: "Salle Octave", ville: "Royan", metier: "Salle de sport", raison: "Vient d’ouvrir", quand: "il y a 3 jours", taille: "1 à 2 salariés", creee: "Ce mois-ci", n: 3, message: "Bonjour, la Salle Octave vient d’ouvrir à Royan. Je crée des sites où les adhérents s’inscrivent en ligne. Est-ce que le sujet est déjà réglé de votre côté ?" },
];

function Machine({ texte }: { texte: string }) {
  const calme = useReducedMotion(); const ref = useRef<HTMLParagraphElement>(null); const vu = useInView(ref, { amount: .3 });
  const [n, setN] = useState(0);
  useEffect(() => { if (!vu) return; if (calme) { setN(texte.length); return; } setN(0); const t = setInterval(() => setN((v) => { if (v >= texte.length) clearInterval(t); return v + 2; }), 26); return () => clearInterval(t); }, [texte, vu, calme]);
  return <p ref={ref} className="v-message"><span className="v-lu">{texte}</span><span aria-hidden="true">{texte.slice(0, n)}{n < texte.length && <i />}<span className="v-reste">{texte.slice(n)}</span></span></p>;
}

function Fiche() {
  const [i, setI] = useState(0); const c = CLIENTS[i]!;
  return <div className="v-fiche">
    <ul>{CLIENTS.map((x, k) => <li key={x.nom}><button type="button" aria-pressed={k === i} onClick={() => setI(k)}>
      {k === i && <motion.span layoutId="choix" className="v-choix" transition={{ type: "spring", stiffness: 380, damping: 34 }} />}
      <Fenetre n={x.n} /><span><b>{x.metier}</b><small>{x.ville}</small></span><em>{x.raison}</em></button></li>)}
      <li className="v-suite">et cinq autres dans la même fiche</li></ul>
    <AnimatePresence mode="wait" initial={false}><motion.article key={c.nom} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} transition={{ duration: .24, ease: [.2, .7, .2, 1] }}>
      <div className="v-nom"><h3>{c.nom}</h3><Fenetre n={c.n} taille={46} /></div>
      <p className="v-raison">{c.raison} {c.quand}</p>
      <dl><div><dt>Activité</dt><dd>{c.metier}</dd></div><div><dt>Ville</dt><dd>{c.ville}</dd></div><div><dt>Équipe</dt><dd>{c.taille}</dd></div><div><dt>Création</dt><dd>{c.creee}</dd></div></dl>
      <Machine texte={c.message} />
    </motion.article></AnimatePresence>
  </div>;
}

const ANNONCE: [string, boolean][] = [["Greffe du tribunal de commerce d’Angoulême. Immatriculation au registre du commerce et des sociétés. Dénomination", false], ["LA TABLE DU QUAI,", true], ["forme société à responsabilité limitée, au capital de 8 000 euros, siège social", false], ["12 quai des Tanneurs, Cognac,", true], ["objet et activité principale", false], ["restauration traditionnelle", true], ["sur place, toutes opérations s’y rapportant directement ou indirectement, durée 99 ans, date de commencement d’activité", false], ["20 décembre.", true], ["Établissement principal acquis par création. Avis publié au bulletin officiel, page 46.", false]];
function Mot({ p, a, b, utile, children }: { p: MotionValue<number>; a: number; b: number; utile: boolean; children: string }) {
  const color = useTransform(p, [a, b], ["#A9C9B4", utile ? "#FFD76A" : "#2C6650"]);
  return <motion.span style={{ color }}>{children} </motion.span>;
}
function Annonce() {
  const ref = useRef<HTMLParagraphElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 0.8", "end 0.55"] });
  const mots = ANNONCE.flatMap(([t, u]) => t.split(" ").map((m) => [m, u] as const));
  return <p className="v-annonce" ref={ref}>{mots.map(([m, u], i) => <Mot key={i} p={scrollYProgress} a={i / mots.length * .85} b={i / mots.length * .85 + .15} utile={u}>{m}</Mot>)}</p>;
}

const Monte = ({ children, className }: { children: React.ReactNode; className?: string }) => <motion.div className={className} initial={{ opacity: 0, y: 60, scale: .97 }} whileInView={{ opacity: 1, y: 0, scale: 1 }} viewport={{ once: true, amount: .2 }} transition={{ type: "spring", stiffness: 70, damping: 18 }}>{children}</motion.div>;

export function Vitrine({ clients }: { clients: number }) {
  const [o, setO] = useState(0); const [saisie, setSaisie] = useState("");
  const calme = useReducedMotion();
  return <div className="v">
    <section className="v-haut">
      <div className="v-dire">
        <h1>Ça <span className="v-allume">vient d’ouvrir</span><br /> à côté de chez vous.</h1>
        <p>Dites ce que vous vendez. Flair suit la piste dans les annonces officielles, trouve les entreprises qui bougent autour de vous et vous donne une bonne raison d’aller les voir.</p>
        <div className="v-agir"><form action="/inscription">
          <label htmlFor="offre">Je vends</label>
          <div className="v-champ"><input id="offre" name="offre" maxLength={300} value={saisie} onChange={(e) => setSaisie(e.target.value)} autoComplete="off" placeholder={calme ? OFFRES_DEMO[0]!.texte : " "} />
            {!saisie && !calme && <AnimatePresence mode="wait" initial={false}><motion.span key={o} aria-hidden="true" initial={{ y: 18, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -18, opacity: 0 }} transition={{ duration: .25 }}>{OFFRES_DEMO[o]!.texte}</motion.span></AnimatePresence>}</div>
          <button>Trouver mes clients</button>
        </form>
        <p className="v-petit">Les {clients} premiers sont offerts, sans carte bancaire.</p></div>
      </div>
      <RueVivante offre={o} onFin={() => setO((v) => (v + 1) % OFFRES_DEMO.length)} />
      <div className="v-essais" role="group" aria-label="Changer ce que vous vendez dans la démonstration">{OFFRES_DEMO.map((x, i) => <button key={x.texte} type="button" aria-pressed={i === o} onClick={() => { setSaisie(""); setO(i); }}>{i === o && <motion.span layoutId="essai" className="v-choix" transition={{ type: "spring", stiffness: 380, damping: 34 }} />}<span>{x.texte}</span></button>)}</div>
      <p className="v-invente">Rue et commerces inventés pour la démonstration.</p>
    </section>

    <section className="v-large" id="fiche">
      <div className="v-titre"><h2>Une fiche, dix clients. Pas un annuaire.</h2><p>Dix entreprises choisies pour ce que vous vendez, avec la raison d’y aller et un premier message déjà écrit. Vous relisez, vous envoyez.</p></div>
      <Monte><Fiche /></Monte>
    </section>

    <section className="v-large v-lecture">
      <div className="v-titre"><h2>Les annonces officielles sont publiques. Personne n’a envie de les lire.</h2><p>Flair les épluche pour vous et ne garde que ce qui vous sert.</p></div>
      <Annonce />
    </section>

    <section className="v-large v-promesse">
      <h2>Aucun numéro de téléphone. Aucun nom de dirigeant. Juste des entreprises, et une bonne raison de leur écrire.</h2>
      <p>Une entreprise ne veut pas apparaître ? <Link href="/retrait">Elle se retire toute seule</Link>, et c’est immédiat.</p>
    </section>

    <section className="v-final">
      <div className="v-titre"><h2>La prochaine vitrine qui s’allume peut devenir votre client.</h2>
        <p>Avec la formule Découverte, votre première fiche de {clients} clients est offerte. Les formules Solo et Pro arrivent bientôt.</p>
        <Link className="v-bouton" href="/inscription">Créer mon compte</Link></div>
      <RueAllumee />
    </section>
  </div>;
}
