import { beforeEach, describe, expect, it } from "vitest";
import { sql } from "@/lib/db";
import { completerContacts, contactsDe, departementDuPoint, graines, lireArtisan, lireCommerce } from "@/lib/sources/joignables";
beforeEach(async () => { await sql("truncate joignables, ecartees, oppositions, entreprises cascade"); });
describe("entreprises joignables", () => {
  it("place un point dans le bon département", () => { expect(departementDuPoint(44.8378, -.5792)).toBe("33"); expect(departementDuPoint(48.8566, 2.3522)).toBe("75"); expect(departementDuPoint(45.764, 4.8357)).toBe("69"); expect(departementDuPoint(51.5, 0)).toBeNull(); });
  it("lit un commerce, jamais un portable ni une adresse nominative", () => {
    const t = { name: "La Clara", "contact:instagram": "@laclara", "ref:FR:SIRET": "514 937 374 00015", amenity: "restaurant", phone: "+33 2 99 79 01 11", email: "jean.dupont@orange.fr", "contact:website": "https://www.facebook.com/x" };
    expect(lireCommerce({ lat: 48.111, lon: -1.6809, tags: t })).toEqual({ siren: "514937374", tel: "02 99 79 01 11", email: null, site: null, genre: "restaurant", departement: "35", source: "osm", nom: "La Clara", reseaux: JSON.stringify([{ nom: "Instagram", url: "https://www.instagram.com/laclara" }]) });
    expect(lireCommerce({ lat: 48.1, lon: -1.6, tags: { ...t, phone: "+33 6 12 34 56 78" } })).toBeNull(); expect(lireCommerce({ tags: { ...t, amenity: "parking" } })).toBeNull(); expect(lireCommerce({ tags: { amenity: "restaurant", phone: "0299790111" } })).toBeNull();
  });
  it("lit un artisan certifié", () => { expect(lireArtisan({ siret: "31151176000010", telephone: "03 81 56 23 08", email: "contact@x.fr", site_internet: "https://www.qualit-enr.org/x", code_postal: "25800", nom_entreprise: "OPTIMAL", domaine: "Pompe à chaleur : chauffage" })).toEqual({ siren: "311511760", tel: "03 81 56 23 08", email: "contact@x.fr", site: null, genre: "plumber", departement: "25", source: "rge", nom: "OPTIMAL", reseaux: null }); });
  it("choisit par activité et par zone, et complète sans écraser", async () => {
    const m = "2026-12-26"; for (const [s, g, d] of [["111111111", "restaurant", "33"], ["222222222", "restaurant", "59"], ["333333333", "hairdresser", "33"]]) await sql("insert into joignables(siren,tel,email,site,genre,departement,source,maj) values($1,'05 00 00 00 00',null,null,$2,$3,'osm',$4)", [s, g, d, m]);
    expect((await graines(["56.10A"], [], 9, true)).sort()).toEqual(["111111111", "222222222"]); expect(await graines(["56.10A"], ["33"], 9, false)).toEqual(["111111111"]); expect(await graines(["*"], ["33"], 9, false)).toHaveLength(2);
    await sql("insert into ecartees values('111111111',$1)", [m]); expect(await graines(["56.10A"], ["33"], 9, false)).toEqual([]); expect((await contactsDe(["222222222"])).size).toBe(1);
    await sql("insert into entreprises(siren,nom,maj,email,contact_source) values('222222222','E',$1,'contact@e.fr','site'),('333333333','F',$1,null,null)", [m]); await completerContacts(["222222222", "333333333"]);
    expect(await sql("select tel,email,contact_source from entreprises order by siren")).toEqual([{ tel: "05 00 00 00 00", email: "contact@e.fr", contact_source: "site" }, { tel: "05 00 00 00 00", email: null, contact_source: "osm" }]);
  });
});
