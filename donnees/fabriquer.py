"""Transforme les noms simples (activites.txt, precises.txt) en JSON pour l'application, avec la liste officielle de l'Insee en complément.
Usage : python3 donnees/fabriquer.py chemin/vers/codes-naf/index.json"""
import json, re, sys, pathlib
ici = pathlib.Path(__file__).parent; lib = ici.parent / "src/lib"
connus = set(re.findall(r'A\("(\d\d\.\d\d[A-Z])"', (lib / "naf.ts").read_text()))
ecrits = {}
for l in (ici / "activites.txt").read_text().splitlines():
    code, nom, mots = l.split("|"); assert code not in connus, code; assert code not in ecrits, code; ecrits[code] = [code, nom, mots]
EXCLUS = re.compile(r"^(0[5679]|84|94|97|98|99|64\.(11|19|20|30)|65\.[23]0|66\.(11|19A)|68\.32B|70\.10|41\.10D|24\.46|20\.13A|51\.22|53\.10|35\.(12|13|2)|87\.10|87\.20|86\.90C|12|30\.40|32\.11|49\.50)")
def simple(t):
    t = re.sub(r"\s*n\.c\.a\.?", "", t).replace("  ", " ").replace("’", "'").replace(" ; ", " et ").strip()
    t = re.sub(r", à l'exception.*| \(à l'exception.*", "", t)
    t = re.sub(r"^Fabrication et (\w+)", r"Fabrication", t)
    for a, b in ((r"^Commerce de gros \(commerce interentreprises\) (de |d')", r"Grossistes en "), (r"^Fabrication d'autres ", "Fabricants d'autres "), (r"^Fabrication ", "Fabricants "), (r"^Culture ", "Producteurs "), (r"^Élevage ", "Éleveurs "), (r"^Construction ", "Constructeurs "), (r"^Production ", "Producteurs "), (r"^Location et location-bail ", "Location "), (r"^Activités de(s)? ", "")):
        n = re.sub(a, b, t)
        if n != t: t = n; break
    return t[0].upper() + t[1:]
for x in json.load(open(sys.argv[1])):
    c = x["id"]
    if re.match(r"^\d\d\.\d\d[A-Z]$", c) and c not in connus and c not in ecrits and not EXCLUS.match(c): ecrits[c] = [c, simple(x["label"]), ""]
(lib / "officielles.json").write_text(json.dumps(sorted(ecrits.values()), ensure_ascii=False, separators=(",", ":")).replace("],[", "],\n["))
tous, precis, cles = connus | set(ecrits), [], set()
for l in (ici / "precises.txt").read_text().splitlines():
    nom, codes, mots, motifs = l.split("|"); codes = [c for c in codes.split() if c in tous or c == "97.00Z" and False]
    import unicodedata
    cle = re.sub(r"[^a-z0-9]+", "-", unicodedata.normalize("NFD", nom.lower()).encode("ascii", "ignore").decode()).strip("-"); assert cle not in cles and codes, nom; cles.add(cle)
    precis.append([cle, nom, codes, mots, motifs.split()])
(lib / "precises.json").write_text(json.dumps(precis, ensure_ascii=False, separators=(",", ":")).replace("]],[", "]],\n["))
print(len(ecrits), "activités officielles en plus,", len(precis), "métiers précis")
# Les codes du 1er janvier 2027. Ce qui a été relevé avant reste prioritaire.
vers, inv = json.load(open(lib / "naf25.json")), json.load(open(lib / "naf25inverse.json"))
dits = {l.split()[0]: l.split()[1:] for l in (ici / "codes2025.txt").read_text().splitlines() if l and l[0] != "#"}
assert set(dits) <= set(ecrits), set(dits) - set(ecrits)
lettre = {"Z": "Y", "A": "G", "B": "H", "C": "J"}
ajout = {c: dits.get(c) or [c[:5] + lettre[c[5]]] for c in sorted(ecrits)}
for c, l in ajout.items(): vers[c] = l
for tour in (0, 1):
    for c, l in ajout.items():
        for n in l[:1] if tour == 0 else l:
            if (tour or n[:5] == c[:5]) and n not in inv: inv[n] = c
(lib / "naf25.json").write_text(json.dumps(vers, separators=(",", ":"))); (lib / "naf25inverse.json").write_text(json.dumps(inv, separators=(",", ":")))
print(len(vers), "codes suivis,", len(inv), "nouveaux codes reconnus")
