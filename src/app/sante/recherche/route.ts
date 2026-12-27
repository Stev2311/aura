import { after } from "next/server";
import { autorise, maintenant, sql, un } from "@/lib/db";
import { lancer, sourcesActives } from "@/lib/moteur";
import { choixValable } from "@/lib/viser";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Contrôle du service : une vraie recherche sur toute la France, huit fois par jour au plus. On ne montre que des nombres, jamais une entreprise. */
async function controler(dep: string | null, vise: string[]) {
  const debut = Date.now(), adresse = "controle@flair.invalid"; // compte technique, sans mot de passe ni crédit : personne ne peut s'y connecter
  await sql("insert into utilisateurs(email,cree,credits) values($1,$2,0) on conflict(email) do nothing", [adresse, maintenant()]);
  const r = (await un<{ id: number }>("insert into recherches(utilisateur,offre,departements,codes,taille,cree,etat,lancee) select id,'Je crée des sites internet',$4,$2,'toutes',$3,'en_cours',$3 from utilisateurs where email=$1 returning id", [adresse, JSON.stringify(vise.length ? vise : ["56.10A", "96.02A", "43.22A", "43.21A", "81.30Z"]), maintenant(), JSON.stringify(dep ? [dep] : [])]))!.id;
  await lancer(r, await sourcesActives());
  const b = await un(`select r.etat,r.erreur,r.codes vise,count(x.siren)::int trouvees,count(x.precis)::int metier_precis,count(*) filter (where e.tel is not null)::int telephone,count(*) filter (where e.email is not null)::int email,count(*) filter (where e.tel is not null or e.email is not null)::int joignables,
    count(distinct e.departement)::int departements,count(*) filter (where e.site_etat='aucun')::int sans_site,count(*) filter (where e.site_etat='aucun' and e.tel is not null)::int sans_site_avec_telephone,count(*) filter (where e.site_etat='trouve')::int avec_site,count(*) filter (where e.ca is not null)::int ventes_publiees,count(*) filter (where e.effectif is not null and e.effectif<>'NN')::int salaries_connus,count(*) filter (where e.tel is not null and e.email is not null and e.site_etat in ('trouve','aucun') and e.ca is not null and e.effectif is not null and e.effectif<>'NN')::int tout_connu,count(*) filter (where e.tel is not null and e.ca is not null and e.effectif is not null and e.effectif<>'NN')::int telephone_ventes_salaries,count(*) filter (where x.rang<=30 and (e.tel is not null or e.email is not null))::int joignables_dans_les_30_premieres,count(*) filter (where x.signal in ('creation','reprise','demenagement','capital','direction','recrutement'))::int changements,count(*) filter (where x.signal='reprise')::int reprises
    from recherches r left join resultats x on x.recherche=r.id left join entreprises e on e.siren=x.siren where r.id=$1 group by r.id`, [r]);
  await sql("delete from recherches where id=$1", [r]);
  await sql("insert into travaux(cle,valeur,maj) values('controle',$1,$2) on conflict(cle) do update set valeur=excluded.valeur, maj=excluded.maj", [JSON.stringify({ zone: dep ?? "France", ...b, secondes: Math.round((Date.now() - debut) / 1000) }), maintenant()]);
}
export async function GET(q: Request) {
  const d = new URL(q.url).searchParams.get("dep"), dep = d && /^\d[\dAB]\d?$/.test(d) ? d : null;
  const vise = new URL(q.url).searchParams.getAll("vise").slice(0, 3).flatMap((v) => choixValable(v.slice(0, 60)) ?? []);
  const dernier = await un<{ valeur: string; maj: string }>("select valeur,maj from travaux where cle='controle'");
  const vieux = !dernier || Date.now() - Date.parse(dernier.maj) > 240_000;
  const lance = vieux && await autorise("controle", 8, 86_400_000);
  if (lance) after(() => controler(dep, vise).catch((e) => console.error("Contrôle", e)));
  return Response.json({ dernier: dernier ? { ...JSON.parse(dernier.valeur), le: dernier.maj } : null, en_cours: lance });
}
