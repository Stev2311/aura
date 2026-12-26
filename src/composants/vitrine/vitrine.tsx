"use client";
import Link from "next/link";
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Demo } from "./demo";

/** Un grand titre dont chaque mot monte à sa place quand on y arrive. */
function Titre({ children }: { children: string }) {
  return <motion.h2 aria-label={children} initial="bas" whileInView="haut" viewport={{ once: true, amount: .6 }} transition={{ staggerChildren: .06 }}>
    {children.split(" ").map((m, i) => <span key={i} className="v-cache" aria-hidden="true"><motion.span variants={{ bas: { y: "105%" }, haut: { y: 0 } }} transition={{ type: "spring", stiffness: 190, damping: 24 }}>{m}</motion.span> </span>)}</motion.h2>;
}
const ETAPES = [
  ["Décrivez votre offre", "Une phrase suffit. Ajoutez votre prix si vous voulez voir d’abord celles qui peuvent le payer."],
  ["Choisissez votre zone", "Un à trois départements. Flair lit les annonces officielles et l’annuaire des entreprises pour vous."],
  ["Ouvrez les entreprises", "Vous voyez qui elle est, pourquoi elle a besoin de vous et comment la joindre. Vous la contactez vous-même."],
];
const METIERS: { nom: string; clients: [string, string][] }[] = [
  { nom: "Création de sites", clients: [["Un restaurant repris", "Le nouveau propriétaire n’a pas encore de site"], ["Un artisan déjà en ligne", "Son site ne s’affiche pas bien sur téléphone"], ["Un commerce qui déménage", "L’adresse a changé, il faut tout remettre à jour"]] },
  { nom: "Nettoyage", clients: [["Un cabinet qui déménage", "Des locaux neufs, sans prestataire"], ["Une salle de sport reprise", "La nouvelle direction revoit ses contrats"], ["Une agence qui augmente son capital", "Elle a de quoi investir dans ses locaux"]] },
  { nom: "Comptabilité", clients: [["Une boulangerie rachetée", "Le repreneur choisit son comptable"], ["Une entreprise qui vient d’ouvrir", "Premier bilan à préparer"], ["Une société qui augmente son capital", "Des formalités à suivre de près"]] },
  { nom: "Assurance", clients: [["Un commerce repris", "Les contrats sont à refaire au nouveau nom"], ["Un artisan qui démarre", "Il lui faut sa garantie avant le premier chantier"], ["Un bureau qui déménage", "Le local à assurer n’est plus le même"]] },
  { nom: "Enseignes et travaux", clients: [["Un magasin qui déménage", "Une façade à refaire"], ["Un commerce qui vient d’ouvrir", "Une vitrine à habiller"], ["Un hôtel repris", "Le nouveau propriétaire rénove"]] },
];
function Metiers() {
  const [i, setI] = useState(0); const m = METIERS[i]!;
  return <div className="v-metiers">
    <div className="v-choix-metier" role="group" aria-label="Votre métier">{METIERS.map((x, k) => <button key={x.nom} type="button" aria-pressed={k === i} onClick={() => setI(k)}>{k === i && <motion.span layoutId="metier" className="v-choix" transition={{ type: "spring", stiffness: 380, damping: 34 }} />}<span>{x.nom}</span></button>)}</div>
    <AnimatePresence mode="wait" initial={false}><motion.ul key={m.nom} initial="bas" animate="haut" exit={{ opacity: 0, transition: { duration: .12 } }} transition={{ staggerChildren: .07 }}>{m.clients.map(([qui, raison]) => <motion.li key={qui} variants={{ bas: { opacity: 0, y: 24 }, haut: { opacity: 1, y: 0 } }} transition={{ type: "spring", stiffness: 260, damping: 26 }}><h3>{qui}</h3><p>{raison}</p></motion.li>)}</motion.ul></AnimatePresence>
  </div>;
}
const FICHE: [string, [string, string][]][] = [
  ["La joindre", [["Téléphone", "05 00 00 00 00"], ["E-mail", "contact@exemple.fr"], ["Adresse", "12 quai des Tanneurs, Cognac"]]],
  ["Ses chiffres", [["Ventes", "310 000 € en 2025"], ["Résultat", "Bénéfice de 24 000 €"], ["Salariés", "3 à 5"]]],
  ["Son site", [["Adresse", "Aucun site trouvé"], ["Réseaux sociaux", "Facebook"]]],
  ["Son parcours", [["Décembre 2026", "Changement de propriétaire"], ["Juin 2026", "Comptes 2025 déposés"], ["Mars 2016", "Ouverture"]]],
];
const QUESTIONS: [string, string][] = [
  ["Est-ce que Flair écrit aux entreprises à ma place ?", "Non. Flair vous dit qui contacter et pourquoi. C’est vous qui appelez, écrivez ou passez les voir."],
  ["Est-ce que je trouverai toujours un téléphone ou un e-mail ?", "Non, seulement quand l’entreprise les publie. Vous voyez avant d’ouvrir une entreprise si elle est joignable. L’adresse, elle, est presque toujours connue."],
  ["Mon métier est-il pris en charge ?", "Oui, si vous vendez à des entreprises. Vous décrivez votre offre avec vos mots et vous choisissez les activités à viser."],
  ["D’où viennent les informations ?", "Du bulletin officiel des annonces commerciales, de l’annuaire officiel des entreprises, et de ce que chaque entreprise publie sur son site ou sur OpenStreetMap."],
  ["Et les entreprises qui ne veulent pas être démarchées ?", "Elles sont écartées. Toute entreprise peut aussi se retirer de Flair en une minute."],
];

export function Vitrine({ clients }: { clients: number }) {
  return <div className="v">
    <section className="v-haut v-cadre">
      <div className="v-dire">
        <h1>Trouvez qui achète.</h1>
        <p>Écrivez ce que vous vendez. Flair vous donne les entreprises françaises qui ont une raison de l’acheter en ce moment, et comment les joindre.</p>
        <form action="/inscription"><label htmlFor="offre">Je vends</label><input id="offre" name="offre" maxLength={300} autoComplete="off" placeholder="des sites internet" /><button>Trouver mes clients</button></form>
        <p className="v-petit">{clients} entreprises offertes, sans carte bancaire.</p>
      </div>
      <Demo />
    </section>

    <section className="v-noir" id="etapes"><div className="v-cadre">
      <Titre>Comment ça marche</Titre>
      <ol className="v-etapes">{ETAPES.map(([t, d], i) => <li key={t}><b>{i + 1}</b><h3>{t}</h3><p>{d}</p></li>)}</ol>
    </div></section>

    <section className="v-cadre v-bloc">
      <div className="v-titre"><Titre>Et pour votre métier ?</Titre><p>Une entreprise achète quand quelque chose change chez elle. Choisissez ce que vous vendez, voici qui Flair cherche.</p></div>
      <Metiers />
    </section>

    <section className="v-cadre v-bloc" id="fiche">
      <div className="v-titre"><Titre>Une entreprise, en détail.</Titre><p>Voilà ce que vous voyez quand vous ouvrez une entreprise. Celle-ci est inventée, les rubriques sont les vraies.</p></div>
      <article className="v-fiche"><header><h3>La Table du Quai</h3><p>Restaurant, Cognac</p><p className="v-raison">Nouveau propriétaire depuis 4 jours, et aucun site internet</p></header>
        {FICHE.map(([t, l]) => <section key={t}><h4>{t}</h4><dl>{l.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></section>)}</article>
    </section>

    <section className="v-cadre v-bloc" id="prix">
      <div className="v-titre"><Titre>Commencez sans payer.</Titre></div>
      <div className="v-prix"><div className="v-plein"><h3>Découverte</h3><p className="v-gros">0 €</p><p>{clients} entreprises à ouvrir, une seule fois. Recherche et filtres compris.</p><Link className="v-bouton" href="/inscription">Créer mon compte</Link></div>
        <div><h3>Solo</h3><p className="v-gros">Bientôt</p><p>Pour trouver des clients chaque mois quand on travaille seul.</p></div>
        <div><h3>Pro</h3><p className="v-gros">Bientôt</p><p>Pour ceux qui prospectent toutes les semaines.</p></div></div>
    </section>

    <section className="v-cadre v-bloc v-deux" id="questions">
      <Titre>Vos questions</Titre>
      <div>{QUESTIONS.map(([q, r], i) => <details key={q} open={i === 0}><summary>{q}</summary><p>{r}{i === 4 && <> <Link href="/retrait">Retirer mon entreprise</Link></>}</p></details>)}</div>
    </section>

    <section className="v-noir v-fin"><div className="v-cadre"><Titre>Qui va acheter chez vous ?</Titre><Link className="v-bouton" href="/inscription">Trouver mes clients</Link></div></section>
  </div>;
}
