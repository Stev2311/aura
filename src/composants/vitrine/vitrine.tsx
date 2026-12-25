"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { animate, AnimatePresence, motion, useInView, useMotionValueEvent, useReducedMotion, useScroll, useTransform, type MotionValue } from "motion/react";
import { carreaux, Fenetre } from "@/composants/fenetre";
import { OFFRES_DEMO, Tri } from "./tri";

/** Un grand titre dont chaque mot monte à sa place quand on y arrive. */
function Titre({ children }: { children: string }) {
  return <motion.h2 aria-label={children} initial="bas" whileInView="haut" viewport={{ once: true, amount: .6 }} transition={{ staggerChildren: .07 }}>
    {children.split(" ").map((m, i) => <span key={i} className="v-cache" aria-hidden="true"><motion.span variants={{ bas: { y: "105%", rotate: 5 }, haut: { y: 0, rotate: 0 } }} transition={{ type: "spring", stiffness: 190, damping: 22 }}>{m}</motion.span> </span>)}</motion.h2>;
}

const CRITERES = [
  { titre: "Le bon métier.", texte: "Quel que soit votre métier, Flair trouve à qui le vendre, dans vos départements." },
  { titre: "Le bon besoin.", texte: "Un repreneur a besoin d’une enseigne, d’une assurance, d’un comptable. Flair fait le lien avec ce que vous vendez." },
  { titre: "Le bon budget.", texte: "Donnez votre prix. Flair met devant celles qui peuvent le payer." },
  { titre: "Le bon moment.", texte: "Une reprise, un déménagement, une nouvelle direction. Flair le voit dans les annonces officielles." },
  { titre: "C’est pour vous.", texte: "Tout est réuni. L’entreprise entre dans votre fiche." },
];
const COINS = [[0, 0], [52, 0], [0, 52], [52, 52]] as const;
/** On descend, les quatre carreaux du logo s'allument un par un, puis se rejoignent. */
function Criteres() {
  const ref = useRef<HTMLElement>(null); const [n, setN] = useState(0);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  useMotionValueEvent(scrollYProgress, "change", (v) => setN(Math.min(4, Math.max(0, Math.floor(v * 5)))));
  const c = CRITERES[n]!, tout = n === 4;
  return <section className="v-criteres" ref={ref}><div className="v-fixe">
    <motion.svg viewBox="-8 -8 116 116" aria-hidden="true" animate={{ rotate: tout ? 90 : 0, scale: tout ? 1.04 : 1 }} transition={{ type: "spring", stiffness: 120, damping: 15 }}>
      {COINS.map(([x, y], i) => <motion.rect key={i} width="48" height="48" rx="12" initial={false}
        animate={{ x: tout ? (x ? 50 : 2) : x, y: tout ? (y ? 50 : 2) : y, scale: i <= n ? 1 : .34, fill: tout ? "#B0173C" : i <= n ? "#FFFFFF" : "#3A3A3A" }} transition={{ type: "spring", stiffness: 260, damping: 20, delay: tout ? i * .05 : 0 }} />)}
    </motion.svg>
    <div className="v-crit"><AnimatePresence mode="wait" initial={false}><motion.div key={n} initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -50, opacity: 0 }} transition={{ duration: .24, ease: [.2, .8, .2, 1] }}><p className="v-geant">{c.titre}</p><p>{c.texte}</p></motion.div></AnimatePresence></div>
  </div></section>;
}

type Client = { nom: string; ville: string; metier: string; raison: string; quand: string; taille: string; site: string; besoin: number; budget: number; moment: number };
const CLIENTS: Client[] = [
  { nom: "La Table du Quai", ville: "Cognac", metier: "Restaurant", raison: "Change de propriétaire", quand: "il y a 4 jours", taille: "1 à 2 salariés", site: "Aucun site trouvé", besoin: 30, budget: 15, moment: 20 },
  { nom: "Pivoine", ville: "Saintes", metier: "Fleuriste", raison: "Vient d’ouvrir", quand: "il y a 8 jours", taille: "1 à 2 salariés", site: "Aucun site trouvé", besoin: 30, budget: 12, moment: 19 },
  { nom: "Salon Josette", ville: "Jarnac", metier: "Coiffeur", raison: "Change d’adresse", quand: "il y a 3 semaines", taille: "Aucun salarié", site: "Site pas adapté au téléphone", besoin: 22, budget: 15, moment: 17 },
  { nom: "Fournil Aubin", ville: "Angoulême", metier: "Boulangerie", raison: "Change de propriétaire", quand: "il y a 6 semaines", taille: "3 à 5 salariés", site: "Site pas adapté au téléphone", besoin: 22, budget: 16, moment: 12 },
  { nom: "Salle Octave", ville: "Royan", metier: "Salle de sport", raison: "Nouvelle direction", quand: "il y a 4 mois", taille: "1 à 2 salariés", site: "Aucun site trouvé", besoin: 30, budget: 6, moment: 8 },
];
const note = (c: Client) => 30 + c.besoin + c.budget + c.moment;
function Compteur({ n }: { n: number }) {
  const ref = useRef<HTMLSpanElement>(null), avant = useRef(0), vu = useInView(ref, { once: true, amount: .5 }), calme = useReducedMotion();
  useEffect(() => { if (!vu) return; const a = animate(avant.current, n, { duration: calme ? 0 : .7, ease: [.2, .8, .2, 1], onUpdate: (v) => { avant.current = v; if (ref.current) ref.current.textContent = String(Math.round(v)); } }); return () => a.stop(); }, [n, vu, calme]);
  return <span ref={ref}>0</span>;
}
function Fiche() {
  const [i, setI] = useState(0); const c = CLIENTS[i]!;
  const barres = [["Métier", 30, 30], ["Besoin", c.besoin, 30], ["Budget", c.budget, 20], ["Moment", c.moment, 20]] as const;
  return <div className="v-fiche">
    <ul>{CLIENTS.map((x, k) => <li key={x.nom}><button type="button" aria-pressed={k === i} onClick={() => setI(k)}>
      {k === i && <motion.span layoutId="choix" className="v-choix" transition={{ type: "spring", stiffness: 380, damping: 34 }} />}
      <Fenetre n={carreaux(note(x))} /><span><b>{x.metier}</b><small>{x.ville}</small></span><em>{x.raison}</em></button></li>)}
      <li className="v-suite">et cinq autres dans la même fiche</li></ul>
    <article><AnimatePresence mode="wait" initial={false}><motion.div key={c.nom} initial={{ opacity: 0, y: 22 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -14 }} transition={{ duration: .2 }}>
      <p className="v-raison">{c.raison} {c.quand}</p><h3>{c.nom}</h3><p>{c.metier}, {c.ville}. {c.site}. {c.taille}.</p></motion.div></AnimatePresence>
      <p className="v-note"><Compteur n={note(c)} /><small>sur 100</small></p>
      <dl>{barres.map(([nom, v, max]) => <div key={nom}><dt>{nom}</dt><dd><motion.i initial={{ scaleX: 0 }} whileInView={{ scaleX: v / max }} animate={{ scaleX: v / max }} viewport={{ once: true }} transition={{ type: "spring", stiffness: 120, damping: 20 }} /></dd></div>)}</dl>
    </article></div>;
}

const ANNONCE: [string, boolean][] = [["Greffe du tribunal de commerce d’Angoulême. Immatriculation au registre du commerce et des sociétés. Dénomination", false], ["LA TABLE DU QUAI,", true], ["forme société à responsabilité limitée, au capital de 8 000 euros, siège social", false], ["12 quai des Tanneurs, Cognac,", true], ["objet et activité principale", false], ["restauration traditionnelle", true], ["sur place, toutes opérations s’y rapportant directement ou indirectement, durée 99 ans, date de commencement d’activité", false], ["20 décembre.", true], ["Établissement principal acquis par création. Avis publié au bulletin officiel, page 46.", false]];
function Mot({ p, a, b, utile, children }: { p: MotionValue<number>; a: number; b: number; utile: boolean; children: string }) {
  const color = useTransform(p, [a, b], ["#6F6F6C", utile ? "#0A0A0A" : "#DEDEDC"]);
  return <motion.span className={utile ? "utile" : undefined} style={{ color }}>{children} </motion.span>;
}
function Annonce() {
  const ref = useRef<HTMLParagraphElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 0.8", "end 0.55"] });
  const mots = ANNONCE.flatMap(([t, u]) => t.split(" ").map((m) => [m, u] as const));
  return <p className="v-annonce" ref={ref}>{mots.map(([m, u], i) => <Mot key={i} p={scrollYProgress} a={i / mots.length * .85} b={i / mots.length * .85 + .15} utile={u}>{m}</Mot>)}</p>;
}

export function Vitrine({ clients }: { clients: number }) {
  const [o, setO] = useState(0); const [saisie, setSaisie] = useState("");
  const calme = useReducedMotion();
  return <div className="v">
    <section className="v-haut">
      <h1 aria-label="Trouvez qui achète."><span className="v-cache" aria-hidden="true"><span>Trouvez</span> </span><span className="v-cache" aria-hidden="true"><span>qui</span> </span><span className="v-cache" aria-hidden="true"><span>achète.</span></span></h1>
      <div className="v-dire">
        <p>Dites ce que vous vendez. Flair trouve les entreprises à qui le vendre.</p>
        <div className="v-agir"><form action="/inscription">
          <label htmlFor="offre">Je vends</label>
          <div className="v-champ"><input id="offre" name="offre" maxLength={300} value={saisie} onChange={(e) => setSaisie(e.target.value)} autoComplete="off" placeholder={calme ? OFFRES_DEMO[0]!.texte : " "} />
            {!saisie && !calme && <AnimatePresence mode="wait" initial={false}><motion.span key={o} aria-hidden="true" initial={{ y: 18, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -18, opacity: 0 }} transition={{ duration: .25 }}>{OFFRES_DEMO[o]!.texte}</motion.span></AnimatePresence>}</div>
          <button>Trouver mes clients</button>
        </form>
        <p className="v-petit">Les {clients} premiers sont offerts, sans carte bancaire.</p></div>
      </div>
      <Tri offre={o} onFin={() => setO((v) => (v + 1) % OFFRES_DEMO.length)} />
      <p className="v-invente">Démonstration, avec des entreprises inventées.</p>
    </section>

    <Criteres />

    <section className="v-large" id="fiche">
      <div className="v-titre"><Titre>Dix clients. Pas mille.</Titre><p>Une fiche contient les dix entreprises les mieux notées pour ce que vous vendez. Vous savez pourquoi chacune est là.</p></div>
      <Fiche />
    </section>

    <section className="v-large">
      <div className="v-titre"><Titre>Flair lit tout.</Titre><p>Les annonces légales sont publiques, longues et illisibles. Flair ne garde que ce qui vous sert.</p></div>
      <Annonce />
    </section>

    <section className="v-large v-regles">
      <div className="v-titre"><Titre>Tout est officiel.</Titre><p>Flair ne lit que des sources publiques. Celles qui refusent la prospection sont écartées. Une autre ne veut pas apparaître ? <Link href="/retrait">Elle se retire toute seule</Link>, et c’est immédiat.</p></div>
    </section>

    <section className="v-final"><div className="v-titre"><Titre>Vos dix premiers.</Titre>
      <motion.div className="v-dix" aria-hidden="true" initial="bas" whileInView="haut" viewport={{ once: true, amount: .5 }} transition={{ staggerChildren: .06 }}>{Array.from({ length: 10 }, (_, i) => <motion.i key={i} variants={{ bas: { y: -180, rotate: -40, opacity: 0 }, haut: { y: 0, rotate: 0, opacity: 1 } }} transition={{ type: "spring", stiffness: 210, damping: 13 }} whileHover={{ y: -14, rotate: 12 }} />)}</motion.div>
      <p>La formule Découverte est offerte. Solo et Pro arrivent bientôt.</p>
      <Link className="v-bouton" href="/inscription">Créer mon compte</Link></div></section>
  </div>;
}
