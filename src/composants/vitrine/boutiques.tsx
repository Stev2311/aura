/** Les commerces de la rue. Tous inventés. Unités du dessin : 1 = 1 px à l’échelle 1, le trottoir est à y = SOL. */
export const L = 2520, H = 560, SOL = 500;
export type Objet = "pains" | "bureau" | "tables" | "coiffure" | "voiture" | "plantes" | "etabli" | "sport" | "epicerie";
export type Boutique = { id: string; x: number; l: number; h: number; nom: string; store: string; rideau: number; toit: "mansarde" | "plat" | "pignon" | "scie"; objet: Objet; etages: number; travees: number; mur: string; quoi: string; quand: string };

export const BOUTIQUES: Boutique[] = [
  { id: "pain", x: 60, l: 250, h: 318, nom: "Fournil Aubin", store: "#F39DB2", rideau: 170, toit: "mansarde", objet: "pains", etages: 1, travees: 3, mur: "#15553F", quoi: "Change de propriétaire", quand: "il y a 6 jours" },
  { id: "cabinet", x: 310, l: 210, h: 392, nom: "Cabinet Roche", store: "#9BDDB4", rideau: 130, toit: "plat", objet: "bureau", etages: 2, travees: 2, mur: "#0F4735", quoi: "Vient d’emménager", quand: "il y a 11 jours" },
  { id: "table", x: 520, l: 300, h: 296, nom: "La Table du Quai", store: "#E0475E", rideau: 220, toit: "mansarde", objet: "tables", etages: 1, travees: 3, mur: "#1A6049", quoi: "Vient d’ouvrir", quand: "il y a 4 jours" },
  { id: "salon", x: 935, l: 220, h: 352, nom: "Salon Josette", store: "#9BDDB4", rideau: 140, toit: "mansarde", objet: "coiffure", etages: 2, travees: 2, mur: "#124C39", quoi: "Vient d’ouvrir", quand: "il y a 9 jours" },
  { id: "garage", x: 1155, l: 310, h: 212, nom: "Garage des Tilleuls", store: "#FFD76A", rideau: 230, toit: "pignon", objet: "voiture", etages: 0, travees: 0, mur: "#1A6049", quoi: "Augmente son capital", quand: "il y a 2 jours" },
  { id: "fleurs", x: 1465, l: 220, h: 336, nom: "Pivoine", store: "#F39DB2", rideau: 140, toit: "mansarde", objet: "plantes", etages: 1, travees: 2, mur: "#0F4735", quoi: "Change de propriétaire", quand: "il y a 8 jours" },
  { id: "atelier", x: 1685, l: 290, h: 236, nom: "Atelier Vigier", store: "#FFD76A", rideau: 210, toit: "scie", objet: "etabli", etages: 0, travees: 0, mur: "#15553F", quoi: "Vient de s’agrandir", quand: "il y a 5 jours" },
  { id: "sport", x: 1975, l: 250, h: 372, nom: "Salle Octave", store: "#E0475E", rideau: 170, toit: "plat", objet: "sport", etages: 2, travees: 3, mur: "#1A6049", quoi: "Vient d’ouvrir", quand: "il y a 3 jours" },
  { id: "mado", x: 2225, l: 235, h: 306, nom: "Chez Mado", store: "#9BDDB4", rideau: 160, toit: "mansarde", objet: "epicerie", etages: 1, travees: 2, mur: "#124C39", quoi: "Vient d’ouvrir", quand: "il y a 12 jours" },
];

export const OFFRES_DEMO = [
  { texte: "des sites internet", pistes: ["table", "salon", "fleurs"] },
  { texte: "du nettoyage de locaux", pistes: ["cabinet", "table", "sport"] },
  { texte: "de la comptabilité", pistes: ["pain", "garage", "atelier"] },
  { texte: "des enseignes", pistes: ["pain", "fleurs", "mado"] },
];

const N = "#0B3528"; // silhouettes à contre-jour
function Objets({ o, x, y, l, h }: { o: Objet; x: number; y: number; l: number; h: number }) {
  const b = y + h;
  switch (o) {
    case "pains": return <g fill={N}>
      <rect x={x} y={b - 34} width={l} height={34} /><rect x={x + 12} y={y + 34} width={l - 24} height={5} rx="2" />
      {[0, 1, 2, 3, 4].map((i) => <ellipse key={i} cx={x + 30 + i * ((l - 60) / 4)} cy={y + 27} rx="13" ry="8" />)}
      {[0, 1, 2].map((i) => <rect key={i} x={x + 24 + i * 44} y={b - 46} width="36" height="13" rx="6.5" />)}</g>;
    case "bureau": return <g fill={N}>
      <rect x={x + 14} y={b - 36} width={l - 28} height="6" rx="2" /><rect x={x + 20} y={b - 30} width="5" height="30" /><rect x={x + l - 25} y={b - 30} width="5" height="30" />
      <rect x={x + 40} y={b - 62} width="38" height="24" rx="3" /><path d={`M${x + l - 34} ${b - 36}v-18l-10 -14M${x + l - 34} ${b - 54}`} stroke={N} strokeWidth="4" fill="none" strokeLinecap="round" /><path d={`M${x + l - 58} ${b - 62}l14 -14 10 10z`} /></g>;
    case "tables": return <g fill={N}>
      {[0, 1, 2].map((i) => { const c = x + 40 + i * ((l - 80) / 2); return <g key={i}><rect x={c - 1.5} y={y} width="3" height="22" /><path d={`M${c - 14} ${y + 34}a14 13 0 0 1 28 0z`} /><rect x={c - 22} y={b - 32} width="44" height="5" rx="2.5" /><rect x={c - 2} y={b - 30} width="4" height="30" /><path d={`M${c - 34} ${b}v-46h4v26h14v20h-4v-16h-10v16zM${c + 34} ${b}v-46h-4v26h-14v20h4v-16h10v16z`} /></g>; })}</g>;
    case "coiffure": return <g fill={N}>
      {[0, 1].map((i) => { const c = x + 38 + i * (l - 76); return <g key={i}><circle cx={c} cy={y + 34} r="19" /><circle cx={c} cy={y + 34} r="14" fill="#FFF1B8" /><path d={`M${c - 16} ${b - 44}h9v18h20v8h-10v12h9v6h-26v-6h9v-12h-11z`} /></g>; })}</g>;
    case "voiture": return <g fill={N}>
      <path d={`M${x + 36} ${b - 14}v-22q2 -11 18 -13l18 -3 24 -21q6 -5 16 -5h38q10 0 16 7l16 19 12 3q10 3 10 13v22z`} /><circle cx={x + 74} cy={b - 13} r="13" /><circle cx={x + 172} cy={b - 13} r="13" /><circle cx={x + 74} cy={b - 13} r="5" fill="#FFD76A" /><circle cx={x + 172} cy={b - 13} r="5" fill="#FFD76A" />
      <path d={`M${x + 100} ${b - 54}l17 -14h14v14zM${x + 138} ${b - 54}v-14h13l12 14z`} fill="#FFE9A3" /><rect x={x + l - 22} y={b - 70} width="14" height="70" rx="2" /></g>;
    case "plantes": return <g fill={N}>
      {[0, 1, 2, 3].map((i) => { const c = x + 20 + i * ((l - 40) / 3), t = [46, 66, 40, 58][i]!; return <g key={i}><path d={`M${c - 11} ${b - 20}h22l-4 20h-14z`} /><path d={`M${c} ${b - 18}q-20 -${t * .3} -13 -${t * .8}q13 8 13 ${t * .5}q-2 -${t * .6} 5 -${t}q12 ${t * .3} -1 ${t * .72}q12 -${t * .4} 16 -${t * .36}q2 ${t * .3} -20 ${t * .64}z`} /></g>; })}</g>;
    case "etabli": return <g fill={N}>
      <rect x={x + 18} y={b - 38} width={l - 36} height="8" /><rect x={x + 28} y={b - 32} width="8" height="32" /><rect x={x + l - 36} y={b - 32} width="8" height="32" />
      {[0, 1, 2, 3].map((i) => <rect key={i} x={x + 40 + i * 34} y={y + 14} width={i % 2 ? 7 : 11} height={[34, 26, 38, 22][i]} rx="2" />)}<rect x={x + 60} y={b - 54} width="58" height="16" rx="2" /><path d={`M${x + l - 78} ${b - 38}v-20h26l8 20z`} /></g>;
    case "sport": return <g fill={N}>
      <rect x={x + 18} y={b - 58} width={l - 36} height="5" rx="2.5" />{[24, 36, l - 46, l - 34].map((d, i) => <rect key={i} x={x + d} y={b - (i % 3 ? 74 : 68)} width="10" height={i % 3 ? 38 : 26} rx="4" />)}<rect x={x + l / 2 - 26} y={b - 24} width="52" height="8" rx="4" /><rect x={x + l / 2 - 20} y={b - 18} width="5" height="18" /><rect x={x + l / 2 + 15} y={b - 18} width="5" height="18" /></g>;
    case "epicerie": return <g fill={N}>
      {[0, 1].map((r) => <g key={r}><rect x={x + 10} y={y + 36 + r * 34} width={l - 20} height="4" />{[0, 1, 2, 3, 4, 5].map((i) => <rect key={i} x={x + 18 + i * ((l - 44) / 5)} y={y + 36 + r * 34 - [18, 12, 20, 14, 18, 11][(i + r) % 6]!} width="11" height={[18, 12, 20, 14, 18, 11][(i + r) % 6]} rx="2" />)}</g>)}<rect x={x} y={b - 16} width={l} height="16" /></g>;
  }
}

function Toit({ b, y }: { b: Boutique; y: number }) {
  const { x, l, mur } = b, t = "#0A2F24";
  if (b.toit === "mansarde") return <g><path d={`M${x + 4} ${y}l14 -46h${l - 36}l14 46z`} fill={t} /><rect x={x + l - 62} y={y - 74} width="20" height="36" fill={mur} /><rect x={x + l - 65} y={y - 78} width="26" height="7" fill={t} />
    {Array.from({ length: Math.max(1, Math.round(l / 110)) }, (_, i, ) => { const n = Math.max(1, Math.round(l / 110)), c = x + (l / (n + 1)) * (i + 1); return <g key={i}><path d={`M${c - 15} ${y - 4}v-22a15 13 0 0 1 30 0v22z`} fill={mur} /><rect x={c - 9} y={y - 25} width="18" height="20" rx="2" fill="#0C3528" /></g>; })}</g>;
  if (b.toit === "pignon") return <path d={`M${x - 4} ${y + 2}L${x + l / 2} ${y - 58}L${x + l + 4} ${y + 2}z`} fill={t} />;
  if (b.toit === "scie") return <path d={[0, 1, 2].map((i) => `M${x + (l / 3) * i} ${y + 1}v-44l${l / 3} 44z`).join("")} fill={t} />;
  return <g><rect x={x - 4} y={y - 9} width={l + 8} height="12" fill={t} /><rect x={x + 26} y={y - 42} width="46" height="34" fill={t} /></g>;
}

/** Un commerce : le rideau se lève et la couleur arrive avec la lumière. */
export function Commerce({ b, allume, retard = 0 }: { b: Boutique; allume: boolean; retard?: number }) {
  const y = SOL - b.h, porte = 48, vl = b.rideau, vh = 118, marge = (b.l - vl - (b.rideau > 200 ? 0 : porte + 12)) / 2;
  const vx = b.x + marge, vy = SOL - vh, seule = b.rideau > 200, px = vx + vl + 12;
  const haut = b.h - vh - 76;
  return <g className={`commerce${allume ? " on" : ""}`} style={{ ["--r" as string]: `${retard}s` }}>
    <Toit b={b} y={y} /><rect x={b.x} y={y} width={b.l} height={b.h} fill={b.mur} />
    <ellipse className="halo" cx={vx + vl / 2} cy={SOL + 8} rx={vl * .95} ry="34" fill="url(#sol)" />
    <rect className="halo" x={b.x - 40} y={vy - 90} width={b.l + 80} height={vh + 100} fill="url(#mur)" />
    {Array.from({ length: b.etages * b.travees }, (_, i) => {
      const c = i % b.travees, r = Math.floor(i / b.travees), fl = 30, fh = Math.min(56, haut / b.etages - 24), pas = b.l / b.travees;
      const fx = b.x + pas * c + pas / 2 - fl / 2, fy = y + 20 + r * (haut / b.etages);
      return <g key={i}><rect x={fx} y={fy} width={fl} height={fh} rx="2" fill="#0C3528" />
        {(i * 7 + b.x) % 3 === 0 && <rect className="veille" x={fx} y={fy} width={fl} height={fh} rx="2" fill="#FFD76A" style={{ animationDelay: `${(b.x % 11) + i * 3}s` }} />}
        <path d={`M${fx + fl / 2} ${fy}v${fh}M${fx} ${fy + fh * .4}h${fl}`} stroke={b.mur} strokeWidth="3" />
        <rect x={fx - 14} y={fy} width="11" height={fh} rx="1.5" fill="#0A2F24" /><rect x={fx + fl + 3} y={fy} width="11" height={fh} rx="1.5" fill="#0A2F24" /></g>;
    })}
    <clipPath id={`v-${b.id}`}><rect x={vx} y={vy} width={vl} height={vh} rx="3" /></clipPath>
    <g clipPath={`url(#v-${b.id})`}>
      <rect x={vx} y={vy} width={vl} height={vh} fill="#0C3528" />
      <g className="dedans"><rect x={vx} y={vy} width={vl} height={vh} fill="url(#lampe)" /><Objets o={b.objet} x={vx} y={vy + 14} l={vl} h={vh - 14} /></g>
      <g className="rideau"><rect x={vx} y={vy} width={vl} height={vh} fill="#0E4030" />{Array.from({ length: 12 }, (_, i) => <rect key={i} x={vx} y={vy + i * 10} width={vl} height="3" fill="#0A3125" />)}</g>
    </g>
    {!seule && <g><rect x={px} y={SOL - 100} width={porte} height="100" rx="3" fill="#0A2F24" /><rect className="dedans" x={px + 8} y={SOL - 90} width={porte - 16} height="54" rx="2" fill="url(#lampe)" /><circle cx={px + porte - 7} cy={SOL - 26} r="2.6" fill="#A9C9B4" /></g>}
    {/* store rayé : gris-vert éteint, en couleur une fois allumé */}
    {(() => { const n = Math.round(vl / 22), w = (vl + 20) / n, sx = vx - 10, sy = vy - 14; return <g>
      {Array.from({ length: n }, (_, i) => <path key={i} d={`M${sx + i * w} ${sy}h${w}v26a${w / 2} 9 0 0 1 ${-w} 0z`} fill={i % 2 ? "#2B6B54" : "#1F5A45"} />)}
      <g className="couleur">{Array.from({ length: n }, (_, i) => <path key={i} d={`M${sx + i * w} ${sy}h${w}v26a${w / 2} 9 0 0 1 ${-w} 0z`} fill={i % 2 ? "#F1F6E4" : b.store} />)}</g></g>; })()}
    <text className="enseigne" x={b.x + b.l / 2} y={vy - 28} textAnchor="middle" style={{ fontSize: Math.min(22, (b.l - 30) / (b.nom.length * .79)) }}>{b.nom}</text>
  </g>;
}

export function Etiquette({ b }: { b: Boutique }) {
  const w = Math.max(b.quoi.length * 11.6, b.quand.length * 9) + 44, c = b.x + b.l / 2, y = SOL - 118 - 142;
  return <g><rect x={c - w / 2} y={y} width={w} height="70" rx="16" fill="#F1F6E4" /><path d={`M${c - 11} ${y + 69}h22l-11 13z`} fill="#F1F6E4" />
    <text x={c} y={y + 31} textAnchor="middle" className="et-quoi">{b.quoi}</text><text x={c} y={y + 54} textAnchor="middle" className="et-quand">{b.quand}</text></g>;
}

export function Arbre({ x, t = 1 }: { x: number; t?: number }) {
  return <g transform={`translate(${x} ${SOL}) scale(${t})`}><rect x="-5" y="-90" width="10" height="90" fill="#0A2F24" /><ellipse cx="0" cy="-138" rx="44" ry="62" fill="#1D6B4F" /><ellipse cx="13" cy="-124" rx="26" ry="42" fill="#237A5B" /></g>;
}
export function Reverbere({ x }: { x: number }) {
  return <g><path d={`M${x} ${SOL}v-190q0 -18 18 -18h10`} stroke="#0A2F24" strokeWidth="6" fill="none" strokeLinecap="round" /><path d={`M${x + 18} ${SOL - 208}h24l6 12h-36z`} fill="#0A2F24" /><ellipse cx={x + 30} cy={SOL - 195} rx="13" ry="5" fill="#FFE9A3" /><path d={`M${x + 17} ${SOL - 194}h26l46 194h-118z`} fill="url(#cone)" /></g>;
}

/** Le teckel. Origine : milieu du ventre, pattes posées sur y = 0. */
export function Teckel() {
  const c = "#F1F6E4", o = "#F39DB2";
  return <g className="teckel">
    <ellipse cx="4" cy="1" rx="74" ry="6" fill="#072219" opacity=".5" />
    <g className="corps">
      <path className="queue" d="M-58 -38q-20 -6 -30 -26" stroke={c} strokeWidth="8" strokeLinecap="round" fill="none" />
      {[[-46, "a"], [-34, "b"], [34, "b"], [46, "a"]].map(([x, k], i) => <rect key={i} className={`patte ${k}`} x={x as number} y="-22" width="10" height="22" rx="5" fill={i === 1 || i === 2 ? "#C9DAC2" : c} />)}
      <rect x="-64" y="-50" width="128" height="34" rx="17" fill={c} />
      <g className="tete">
        <path d="M46 -30q0 -30 22 -40q18 -7 30 5l24 17q8 6 4 13q-4 6 -13 6h-34q-14 0 -18 6z" fill={c} />
        <circle cx="124" cy="-44" r="6.5" fill="#0A2F24" /><circle cx="93" cy="-54" r="3.6" fill="#0A2F24" />
        <path className="oreille" d="M70 -66q-20 6 -19 32q1 17 12 17q12 0 14 -17z" fill={o} />
        <path d="M52 -28q8 9 20 8l-2 7q-13 1 -22 -8z" fill="#E0475E" />
      </g>
    </g>
  </g>;
}
export function Degrades() {
  return <defs>
    <linearGradient id="lampe" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFF1B8" /><stop offset="1" stopColor="#FFD05A" /></linearGradient>
    <radialGradient id="sol"><stop offset="0" stopColor="#FFD76A" stopOpacity=".55" /><stop offset="1" stopColor="#FFD76A" stopOpacity="0" /></radialGradient>
    <radialGradient id="mur" cy=".75"><stop offset="0" stopColor="#FFD76A" stopOpacity=".34" /><stop offset="1" stopColor="#FFD76A" stopOpacity="0" /></radialGradient>
    <linearGradient id="trottoir" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#08291F" /><stop offset="1" stopColor="#0C3B2E" /></linearGradient>
    <linearGradient id="cone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFE9A3" stopOpacity=".28" /><stop offset="1" stopColor="#FFE9A3" stopOpacity="0" /></linearGradient>
  </defs>;
}
