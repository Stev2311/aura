// Contrôle provisoire des sources publiques depuis Vercel. À retirer après vérification.
import { autorise, maintenant, sql, un } from "@/lib/db";
import { cibler } from "@/lib/ciblage";
import { mettreEnFile } from "@/lib/moteur";
import { ilYA } from "@/lib/dates";
import { ACTIVITES } from "@/lib/naf";
import * as annuaire from "@/lib/sources/recherche";
import * as bodacc from "@/lib/sources/bodacc";
import { evenements, changements, natureModification } from "@/lib/sources/evenements";
import { marches } from "@/lib/sources/boamp";
import { preparerLieux, trouverLieu } from "@/lib/sources/osm";
import { chercherSite } from "@/lib/sources/site";
import { lireJson } from "@/lib/sources/http";
export const dynamic = "force-dynamic";
export const maxDuration = 300;
const compter = (l: string[]) => l.reduce<Record<string, number>>((t, x) => ({ ...t, [x]: (t[x] ?? 0) + 1 }), {});
export async function GET(req: Request) {
  if (!(await autorise("diagnostic", 40, 36e5))) return new Response("Trop d'essais", { status: 429 });
  const p = new URL(req.url).searchParams, quoi = p.get("quoi"), dep = /^\d\d$/.test(p.get("dep") ?? "") ? p.get("dep")! : "16";
  const essai = async (f: () => Promise<unknown>) => { const t = Date.now(); try { return { ms: 0, r: await f(), duree: Date.now() - t }; } catch (e) { return { erreur: e instanceof Error ? e.message.slice(0, 200) : "?", duree: Date.now() - t }; } };
  if (quoi === "naf") {
    const de = Number(p.get("de")) || 0, sortie: Record<string, unknown> = {};
    await Promise.all(ACTIVITES.slice(de, de + 50).map(async (a) => { sortie[a.code] = await annuaire.correspondance(a.code).then((x) => [x.total, x.vers]).catch(() => "erreur"); }));
    return Response.json(sortie);
  }
  const MAIL = "controle@flair.invalid";
  if (quoi === "moteur") {
    const u = (await un<{ id: number }>("insert into utilisateurs(email,cree,credits) values($1,$2,0) on conflict(email) do update set credits=0 returning id", [MAIL, maintenant()]))!;
    const offre = (p.get("offre") ?? "").slice(0, 80), codes = await cibler(offre, "");
    const r = (await un<{ id: number }>("insert into recherches(utilisateur,offre,departements,codes,taille,prix,cree,etat,lancee) values($1,$2,$3,$4,'toutes',1500,$5,'en_cours',$5) returning id", [u.id, offre, JSON.stringify([dep]), JSON.stringify(codes), maintenant()]))!;
    mettreEnFile(r.id); return Response.json({ id: r.id, codes });
  }
  if (quoi === "lire") {
    const r = await un<{ etat: string; erreur: string; offre: string }>("select r.etat,r.erreur,r.offre from recherches r join utilisateurs u on u.id=r.utilisateur where r.id=$1 and u.email=$2", [Number(p.get("id")), MAIL]);
    if (!r) return Response.json("introuvable");
    const l = await sql<Record<string, unknown>>("select x.score,x.signal,x.signal_date,x.raisons,e.nom,e.ville,e.site_etat,e.site_url,e.contact_source,(e.email is not null) mail,(e.tel is not null) tel,e.ca from resultats x join entreprises e using(siren) where x.recherche=$1 order by x.score desc limit 200", [Number(p.get("id"))]);
    const m = await un<{ n: number }>("select count(*)::int n from marches where recherche=$1", [Number(p.get("id"))]);
    return Response.json({ ...r, n: l.length, marches: m?.n, signaux: compter(l.map((x) => String(x.signal))), sites: compter(l.slice(0, 80).map((x) => String(x.site_etat))), contacts: l.filter((x) => x.mail || x.tel).length, scores: l.slice(0, 40).map((x) => x.score), tete: l.slice(0, 8) });
  }
  if (quoi === "fin") { await sql("delete from utilisateurs where email=$1", [MAIL]); return Response.json("effacé"); }
  if (quoi === "rejets") return Response.json(await essai(async () => {
    const l = await bodacc.annonces("creation", dep, ilYA(45), 200, ""), t: string[] = [];
    await Promise.all(l.map(async (s) => {
      const { results: [x] } = (await lireJson("a", `https://recherche-entreprises.api.gouv.fr/search?q=${s.siren}&per_page=1`)) as { results: Record<string, any>[] }; // eslint-disable-line
      if (!x || x.siren !== s.siren) return t.push("absente de l'annuaire");
      const garde = annuaire.convertir(x);
      t.push(garde ? `gardée ${garde.departement === dep ? "ici" : "ailleurs"} ${ACTIVITES.some((a) => a.code === garde.naf) ? "connue" : "naf " + garde.naf}` : `rejetée etat=${x.etat_administratif} opp=${x.opposition_diffusion_commerciale} diff=${x.statut_diffusion} nat=${String(x.nature_juridique).slice(0, 1)}`);
    }));
    return { n: l.length, dates: [l[0]?.date, l.at(-1)?.date], t: Object.entries(compter(t)).sort((a, b) => b[1] - a[1]) };
  }));
  if (quoi === "osm") return Response.json(await essai(() => preparerLieux(dep)));
  if (quoi === "site") return Response.json(await essai(async () => {
    const l = await annuaire.parActivite((p.get("code") ?? "56.10A").split(",").filter((c) => /^[\d.]+[A-Z]$/.test(c)), dep, ["01", "02", "03", "11"], 30); let osm = 0;
    const r = await Promise.all(l.map(async (e) => { const lieu = await trouverLieu(e); if (lieu) osm++; const s = await chercherSite({ ...e, indice: lieu?.site }); return [e.nom, e.enseigne, e.ville, s.etat, s.url, Boolean(s.email ?? lieu?.email), Boolean(s.tel ?? lieu?.tel), s.constats.length]; }));
    return { osm, etats: compter(r.map((x) => String(x[3]))), ca: l.filter((e) => e.ca).length, position: l.filter((e) => e.lat).length, enseigne: l.filter((e) => e.enseigne).length, r };
  }));
  const url = (w: string, n: number) => `${bodacc.URL_API}?${new URLSearchParams({ where: w, limit: String(n), order_by: "dateparution desc" })}`;
  return Response.json({
    creations: await essai(async () => (await bodacc.annonces("creation", dep, ilYA(45), 60, "restaurant")).length),
    reprises: await essai(async () => (await bodacc.annonces("reprise", dep, ilYA(45), 30, "restaurant")).length),
    changements: await essai(async () => compter((await changements(dep, ilYA(60))).map((s) => s.type))),
    natures: await essai(async () => { const { results } = (await lireJson("t", url(`familleavis="modification" and numerodepartement="${dep}"`, 40))) as { results: { modificationsgenerales?: unknown }[] }; return compter(results.map((x) => { const v = x.modificationsgenerales; const o = typeof v === "string" ? (() => { try { return JSON.parse(v); } catch { return {}; } })() : v ?? {}; return `${natureModification(v)} | ${Object.keys(o).join(",")} | ${String(o.descriptif ?? "").slice(0, 45)}`; })); }),
    difficultes: await essai(async () => { const { results } = (await lireJson("t", url(`familleavis="collective" and numerodepartement="${dep}"`, 10))) as { results: { registre?: string[] }[] }; const s = results.flatMap((x) => bodacc.sirenDuRegistre(x.registre) ?? []); const ev = await evenements(s, ilYA(120), ilYA(730)); return { demandes: new Set(s).size, retrouvees: new Set(ev.filter((e) => e.difficulte).map((e) => e.siren)).size }; }),
    marches: await essai(async () => { const m = await marches(dep, ["nettoyage", "propreté", "travaux"], ilYA(0)); return [m.length, m[0]]; }),
    toutes: await essai(async () => { const l = await annuaire.parActivite(["*"], dep, ["01", "02", "03", "11", "12"], 50); return [l.length, compter(l.map((e) => e.naf ?? "?"))]; }),
  });
}
