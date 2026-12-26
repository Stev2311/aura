"use client";
import { FONDATEUR, OFFRES } from "@/lib/config";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform } from "motion/react";
import { Carte } from "./carte";
import { Demo } from "./demo";
import { Apercu, Mini } from "./apercu";
import { Signe } from "../marque";

/** La lumière s'allume quand on arrive : le texte sort de l'ombre au lieu de glisser. */
function Allume({ children, className, delai = 0 }: { children: React.ReactNode; className?: string; delai?: number }) {
  const calme = useReducedMotion();
  return <motion.div className={className} initial={calme ? false : { opacity: .08, filter: "blur(7px)", y: 18 }} whileInView={{ opacity: 1, filter: "blur(0px)", y: 0 }} viewport={{ once: true, margin: "0px 0px -12% 0px" }} transition={{ duration: .8, delay: delai, ease: [.2, .7, .2, 1] }}>{children}</motion.div>;
}
/** Une lueur bordeaux suit la souris, et passe derrière les cartes. Rien au doigt. */
function Lueur() {
  const x = useMotionValue(-600), y = useMotionValue(-600), sx = useSpring(x, { stiffness: 90, damping: 20 }), sy = useSpring(y, { stiffness: 90, damping: 20 }), [oui, setOui] = useState(false);
  useEffect(() => { if (!matchMedia("(hover:hover) and (pointer:fine)").matches || matchMedia("(prefers-reduced-motion:reduce)").matches) return;
    const f = (e: PointerEvent) => { setOui(true); x.set(e.clientX); y.set(e.clientY); }; window.addEventListener("pointermove", f, { passive: true }); return () => window.removeEventListener("pointermove", f); }, [x, y]);
  return oui ? <motion.div className="l-souris" style={{ x: sx, y: sy }} aria-hidden="true" /> : null;
}
const JeVends = ({ id }: { id: string }) => <form action="/inscription" className="je-vends"><label htmlFor={id}>Je vends</label><input id={id} name="offre" maxLength={300} autoComplete="off" placeholder="des sites internet" /><button className="brille">Trouver mes clients</button></form>;

function Ouverture({ clients, places }: { clients: number; places: number }) {
  const ref = useRef<HTMLElement>(null), calme = useReducedMotion(), { scrollYProgress: p } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const incline = useTransform(p, [.12, .45], [calme ? 0 : 16, 0]), monte = useTransform(p, [.1, .6], [0, calme ? 0 : -50]);
  const entre = (d: number) => ({ initial: calme ? false as const : { opacity: 0, y: 26, filter: "blur(8px)" }, animate: { opacity: 1, y: 0, filter: "blur(0px)" }, transition: { duration: .9, delay: d, ease: [.2, .7, .2, 1] as const } });
  return <section className="l-ouverture" ref={ref}>
    <div className="l-faisceaux" aria-hidden="true"><i /><i /><i /></div>
    <div className="l-dire">
      <motion.p className="l-pastille" {...entre(.05)}><b>Offert</b>{clients} entreprises, {places ? `encore ${places} place${places > 1 ? "s" : ""}` : "sans carte bancaire"}</motion.p>
      <motion.h1 {...entre(.12)}>Trouvez qui achète.</motion.h1>
      <motion.p className="l-sous" {...entre(.2)}>Écrivez ce que vous vendez. Flair trouve les entreprises françaises qui ont une raison de l’acheter en ce moment, et comment les joindre.</motion.p>
      <motion.div className="l-champ" {...entre(.28)}><JeVends id="offre" /></motion.div>
    </div>
    <div className="l-scene">
      <div className="l-fond"><Carte /></div>
      <motion.div className="l-ecran" style={{ rotateX: incline, y: monte }}><motion.div initial={calme ? false : { opacity: 0, y: 160 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1.2, delay: .55, ease: [.16, .8, .24, 1] }}><Apercu /></motion.div></motion.div>
    </div></section>;
}

const EVENEMENTS = ["Nouveau propriétaire", "Vient de déménager", "Nouvelle direction", "Vient d’être créée", "Capital modifié"];
const METIERS: { nom: string; clients: [string, string][] }[] = [
  { nom: "Création de sites", clients: [["Un restaurant repris", "Le nouveau propriétaire n’a pas encore de site"], ["Un artisan déjà en ligne", "Son site ne s’affiche pas bien sur téléphone"], ["Un commerce qui déménage", "L’adresse a changé, il faut tout remettre à jour"]] },
  { nom: "Nettoyage", clients: [["Un cabinet qui déménage", "Des locaux neufs, sans prestataire"], ["Une salle de sport reprise", "La nouvelle direction revoit ses contrats"], ["Une agence qui augmente son capital", "Elle a de quoi investir dans ses locaux"]] },
  { nom: "Comptabilité", clients: [["Une boulangerie rachetée", "Le repreneur choisit son comptable"], ["Une entreprise qui vient d’ouvrir", "Premier bilan à préparer"], ["Une société qui augmente son capital", "Des formalités à suivre de près"]] },
  { nom: "Assurance", clients: [["Un commerce repris", "Les contrats sont à refaire au nouveau nom"], ["Un artisan qui démarre", "Il lui faut sa garantie avant le premier chantier"], ["Un bureau qui déménage", "Le local à assurer n’est plus le même"]] },
  { nom: "Enseignes et travaux", clients: [["Un magasin qui déménage", "Une façade à refaire"], ["Un commerce qui vient d’ouvrir", "Une vitrine à habiller"], ["Un hôtel repris", "Le nouveau propriétaire rénove"]] },
];
function Metiers() {
  const [i, setI] = useState(0), m = METIERS[i]!;
  return <div className="l-metiers"><div className="l-choix" role="group" aria-label="Votre métier">{METIERS.map((x, k) => <button key={x.nom} type="button" aria-pressed={k === i} onClick={() => setI(k)}>{k === i && <motion.span layoutId="metier" className="l-actif" transition={{ type: "spring", stiffness: 380, damping: 34 }} />}<span>{x.nom}</span></button>)}</div>
    <AnimatePresence mode="wait" initial={false}><motion.ul key={m.nom} initial="bas" animate="haut" exit={{ opacity: 0, transition: { duration: .12 } }} transition={{ staggerChildren: .08 }}>{m.clients.map(([q, r]) => <motion.li key={q} className="l-carte" variants={{ bas: { opacity: 0, y: 20, filter: "blur(6px)" }, haut: { opacity: 1, y: 0, filter: "blur(0px)" } }} transition={{ duration: .45 }}><span className="sigle" aria-hidden="true">{q.split(" ")[1]![0]!.toUpperCase()}</span><h3>{q}</h3><p>{r}</p></motion.li>)}</motion.ul></AnimatePresence></div>;
}
const QUESTIONS: [string, string][] = [
  ["Est-ce que Flair écrit aux entreprises à ma place ?", "Non. Flair vous dit qui contacter et pourquoi. C’est vous qui appelez, écrivez ou passez les voir."],
  ["Est-ce que je trouverai toujours un téléphone ou un e-mail ?", "Non, seulement quand l’entreprise les publie. Vous voyez si elle est joignable avant de la débloquer. L’adresse, elle, est presque toujours connue."],
  ["Mon métier est-il pris en charge ?", "Oui, si vous vendez à des entreprises. Vous décrivez votre offre avec vos mots et vous choisissez les activités à viser."],
  ["D’où viennent les informations ?", "Du bulletin officiel des annonces commerciales, de l’annuaire officiel des entreprises, et de ce que chaque entreprise publie sur son site ou sur OpenStreetMap."],
  ["Et les entreprises qui ne veulent pas être démarchées ?", "Elles sont écartées. Toute entreprise peut aussi se retirer de Flair en une minute."],
];

export function Vitrine({ clients, places, paiement, fondateur, activites }: { clients: number; places: number; paiement: boolean; fondateur: boolean; activites: string[] }) {
  const ruban = activites.filter((a) => a.length < 24).slice(0, 26);
  return <div className="l"><Lueur /><Ouverture clients={clients} places={places} />

    <section className="l-ruban"><p>{activites.length} activités à viser, du restaurant au cabinet d’architecte</p><div aria-hidden="true"><ul>{[...ruban, ...ruban].map((a, i) => <li key={i}>{a}</li>)}</ul></div></section>

    <section className="l-cadre l-bloc" id="etapes">
      <Allume className="l-titre"><h2>Vous vendez. Il repère.</h2><p>Une entreprise achète quand quelque chose change chez elle. Flair lit ces changements pour vous dans les annonces officielles.</p></Allume>
      <div className="l-grille">
        <Allume className="l-carte g1"><h3>Le bon moment</h3><p>Reprise, déménagement, nouvelle direction. Vous arrivez quand elle en a besoin.</p><div className="g-defile" aria-hidden="true">{[0, 1].map((k) => <div key={k}>{[...EVENEMENTS, ...EVENEMENTS].map((e, i) => <span key={i} className={(i + k * 2) % 5 === 0 ? "chaud" : undefined}><b>{e[0]}</b>{e}</span>)}</div>)}</div></Allume>
        <Allume className="l-carte g2" delai={.08}><h3>Les vrais chiffres</h3><p>Ventes, résultat et salariés, quand l’entreprise publie ses comptes.</p><div className="g-pile" aria-hidden="true"><i /><i /><div><small>Ventes en 2025</small><b>310 000 €</b><Mini v={[2, 4, 3, 6, 5, 8, 7, 11]} /></div></div></Allume>
        <Allume className="l-carte g3" delai={.16}><div className="g-entonnoir" aria-hidden="true"><svg viewBox="0 0 300 330" preserveAspectRatio="xMidYMin slice"><defs><linearGradient id="fil" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3A0A18" stopOpacity="0" /><stop offset=".45" stopColor="#8C1030" /><stop offset="1" stopColor="#EE8EA4" /></linearGradient></defs>
          {Array.from({ length: 23 }, (_, k) => { const x = 8 + k * 12.9, f = 141 + k * .82, d = `M${x},0C${x},150 ${f.toFixed(1)},120 ${f.toFixed(1)},262`; return <g key={k}><path d={d} fill="none" stroke="url(#fil)" strokeWidth="1.5" opacity={k % 4 === 2 ? 1 : .5} />{k % 4 === 2 && <circle r="2.6" fill="#fff"><animateMotion dur={`${2.6 + k % 5 * .5}s`} begin={`${k * .21}s`} repeatCount="indefinite" path={d} /></circle>}</g>; })}</svg><span><Signe /></span></div><h3>Un seul tri à faire, le vôtre</h3><p>Il lit des centaines d’entreprises et ne vous montre que celles qui collent à votre offre.</p></Allume>
        <Allume className="l-carte g4" delai={.1}><div><h3>Vos filtres</h3><p>Ville, ventes, salariés, site internet. Il reste celles que vous voulez vraiment.</p></div><ul aria-hidden="true"><li className="chaud"><Signe />Restaurants<b>48</b></li><li>Nouveau propriétaire<b>12</b></li><li>Aucun site trouvé<b>7</b></li><li>Joignables<b>5</b></li><li>Gagnent de l’argent<b>3</b></li></ul></Allume>
      </div></section>

    <section className="l-cadre l-bloc l-duo">
      <Allume className="l-texte"><h2>Il lit tout, vous gardez l’essentiel.</h2><p>Vous écrivez une phrase. Il passe les entreprises une par une et vous dit pourquoi chacune est là.</p><ul className="coche"><li>Une phrase suffit pour commencer</li><li>Toute la France, ou seulement vos départements</li><li>Celles qui ferment ou refusent le démarchage sont écartées</li></ul></Allume>
      <Allume delai={.1}><Demo /></Allume></section>

    <section className="l-cadre l-bloc l-duo inverse">
      <Allume className="l-texte"><h2>Vous savez quoi dire avant d’appeler.</h2><p>Débloquez une entreprise, tout est là. Qui elle est, ce qui vient de changer, ce qu’elle vend et comment la joindre.</p><ul className="coche"><li>Téléphone, e-mail et itinéraire quand ils sont publics</li><li>Ventes, bénéfice, salariés, année de création</li><li>État de son site et réseaux sociaux</li><li>Un suivi simple, à contacter, contacté, client</li></ul></Allume>
      <Allume delai={.1} className="l-relief"><div aria-hidden="true"><article className="fond f1"><b>Volt Ouest</b><small>Électricien, Saintes</small></article><article className="fond f2"><b>Fournil Aubin</b><small>Boulangerie, Pau</small></article><article className="devant"><header><span className="sigle">L</span><span><b>La Table du Quai</b><small>Restaurant, Cognac</small></span></header><p>Nouveau propriétaire, aucun site</p><dl><div><dt>Ventes</dt><dd>310 000 €</dd></div><div><dt>Salariés</dt><dd>3 à 5</dd></div><div><dt>Téléphone</dt><dd>05 00 00 00 00</dd></div></dl></article><article className="fond f3"><b>Salon Josette</b><small>Coiffeur, Jarnac</small></article></div></Allume></section>

    <section className="l-cadre l-bloc" id="metiers"><Allume className="l-titre"><h2>Et pour votre métier ?</h2><p>Choisissez ce que vous vendez, voici qui Flair cherche.</p></Allume><Metiers /></section>

    <section className="l-cadre l-bloc" id="prix"><Allume className="l-titre"><h2>Commencez sans payer.</h2><p>Essayez sur de vraies entreprises. {fondateur ? `Les 50 premiers comptes gardent ${FONDATEUR.remise} % de remise s’ils s’abonnent avant la fin du ${FONDATEUR.finDite}.` : "Vous déciderez après."}</p></Allume>
      <div className="l-prix">
        <Allume className="l-carte" delai={.08}><h3>Solo</h3><p className="gros">{OFFRES.solo.prix} €<small> par mois</small></p><p>Pour trouver des clients chaque mois quand on travaille seul.</p>{paiement ? <Link className="bouton simple ouvre" href="/inscription">Essayer d’abord</Link> : <span className="bouton simple" aria-disabled="true">Ouvre dans quelques jours</span>}<ul className="coche"><li>{OFFRES.solo.fiches} entreprises à débloquer chaque mois</li><li>Recherche et filtres</li><li>Suivi et export pour Excel</li></ul></Allume>
        <Allume className="l-carte l-phare"><h3>Découverte</h3><p className="gros">0 €</p><p>{clients} entreprises à débloquer, une seule fois, sans carte bancaire.{places > 0 && ` Réservé aux 50 premiers comptes, encore ${places} place${places > 1 ? "s" : ""}.`}</p><Link className="brille" href="/inscription">Créer mon compte</Link><ul className="coche"><li>{clients} entreprises complètes</li><li>Recherche et filtres</li><li>Suivi et export pour Excel</li><li>Toutes les activités</li></ul></Allume>
        <Allume className="l-carte" delai={.16}><h3>Pro</h3><p className="gros">{OFFRES.pro.prix} €<small> par mois</small></p><p>Pour ceux qui prospectent toutes les semaines.</p>{paiement ? <Link className="bouton simple ouvre" href="/inscription">Essayer d’abord</Link> : <span className="bouton simple" aria-disabled="true">Ouvre dans quelques jours</span>}<ul className="coche"><li>{OFFRES.pro.fiches} entreprises à débloquer chaque mois</li><li>Recherche et filtres</li><li>Suivi et export pour Excel</li></ul></Allume></div></section>

    <section className="l-cadre l-bloc l-questions" id="questions"><Allume><h2>Vos questions</h2></Allume><Allume delai={.08}>{QUESTIONS.map(([q, r], i) => <details key={q} open={i === 0}><summary>{q}</summary><p>{r}{i === 4 && <> <Link href="/retrait">Retirer mon entreprise</Link></>}</p></details>)}</Allume></section>

    <section className="l-cadre l-bloc"><Allume className="l-fin"><div><h2>Qui va acheter chez vous ?</h2><p>Écrivez ce que vous vendez, la liste arrive en une minute environ.</p><JeVends id="offre-fin" /></div><div className="l-coupe"><Apercu /></div></Allume></section>
  </div>;
}
