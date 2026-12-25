import Link from "next/link";
import { notFound } from "next/navigation";
import { un } from "@/lib/db";
import { exiger } from "@/lib/session";
import { activite, codeConnu, nomEffectif } from "@/lib/naf";
import { anciennete, dateFr, joursDepuis } from "@/lib/dates";
import { phraseSignal, type Raison } from "@/lib/score";
import { STATUTS, type Statut } from "@/lib/fiches";
import type { TypeSignal } from "@/lib/sources/types";
import { carreaux, Fenetre } from "@/composants/fenetre";
import { Bouton, Formulaire } from "@/composants/formulaire";
import { Copier, Partager } from "@/composants/champs";
import { preparerMessage, suivre } from "../../actions";
export const metadata = { title: "Fiche" };

type F = { siren: string; recherche: number | null; raisons: string; score: number; signal: TypeSignal; signal_date: string | null; source: string; statut: Statut; note: string; message: string; nom: string; naf: string | null; naf25: string | null; adresse: string | null; ville: string | null; effectif: string | null; creation: string | null; maj: string };
export default async function Page({ params }: { params: Promise<{ siren: string }> }) {
  const u = await exiger();
  const { siren } = await params;
  const f = await un<F>("select f.*,e.nom,e.naf,e.naf25,e.adresse,e.ville,e.effectif,e.creation,e.maj from fiches f join entreprises e using(siren) where f.utilisateur=$1 and f.siren=$2", [u.id, siren]);
  if (!f) notFound();
  const j = joursDepuis(f.signal_date);
  const vif = f.signal === "creation" || f.signal === "reprise";
  const nomSource = f.source.includes("bodacc") ? "BODACC" : "Annuaire des entreprises";
  return <div className="large">
    <p className="retour"><Link href={f.recherche ? `/recherche/${f.recherche}` : "/fiches"}>Retour à la liste</Link></p>
    <div className="fiche"><article>
      <div className="nom"><h1>{f.nom}</h1><Fenetre n={carreaux(f.score)} taille={44} /></div>
      <p className="signal grand">{vif ? <mark>{phraseSignal(f.signal)}</mark> : phraseSignal(f.signal)}{j !== null && `${vif ? "" : ","} ${anciennete(j).replace(/ /g, "\u00a0")}`}</p>
      <dl className="infos">
        <div><dt>Activité</dt><dd>{activite(codeConnu(f.naf, f.naf25))?.nom ?? "Non connue"}</dd></div>
        <div><dt>Adresse</dt><dd>{f.adresse ?? f.ville ? <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(f.adresse ?? f.ville ?? "")}`} target="_blank" rel="noreferrer">{f.adresse ?? f.ville}</a> : "Non connue"}</dd></div>
        <div><dt>Taille</dt><dd>{nomEffectif(f.effectif)}</dd></div>
        <div><dt>Création</dt><dd>{f.creation ? dateFr(f.creation) : "Non connue"}</dd></div>
        <div><dt>SIREN</dt><dd>{f.siren.replace(/(\d{3})(?=\d)/g, "$1 ")}</dd></div>
      </dl>
    </article>
    <div className="agir">
      <section><h2>Premier message</h2>
        {f.message ? <><p className="message">{f.message}</p><div className="duo"><Copier texte={f.message} /><Partager texte={f.message} /></div></> : <p>Un message court, basé sur les informations de cette fiche. Vous le relisez et l'envoyez vous-même.</p>}
        <Formulaire action={preparerMessage}><input type="hidden" name="siren" value={f.siren} /><Bouton attente="Rédaction" genre={f.message ? "simple" : "plein"}>{f.message ? "Refaire le message" : "Préparer un message"}</Bouton></Formulaire>
      </section>
      <section><h2>Suivi</h2>
        <Formulaire action={suivre} className="pile"><input type="hidden" name="siren" value={f.siren} />
          <label>Où en êtes-vous ?<select name="statut" defaultValue={f.statut} key={f.statut}>{Object.entries(STATUTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label>Note<textarea name="note" rows={3} maxLength={2000} defaultValue={f.note} key={f.note} /></label>
          <Bouton attente="Enregistrement" genre="simple">Enregistrer le suivi</Bouton></Formulaire>
      </section>
    </div>
    <details className="pourquoi"><summary><h2>Pourquoi cette entreprise</h2><span>{f.score} sur 100</span></summary>
      <table className="raisons"><tbody>{(JSON.parse(f.raisons) as Raison[]).map((r) => <tr key={r.texte}><th>{r.texte}</th><td>{r.points} points</td></tr>)}</tbody><tfoot><tr><th>Score</th><td>{f.score} sur 100</td></tr></tfoot></table>
      <p className="note">Source <a href={f.source} rel="noreferrer" target="_blank">{nomSource}</a>. Informations relevées le {dateFr(f.maj)}.</p>
    </details></div></div>;
}
