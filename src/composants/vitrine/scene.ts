import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import CONTOURS from "./departements.json";

/** La France en relief, un bloc par département. Contours : IGN Admin Express, licence ouverte, simplifiés. */
export type Reglage = { calme: boolean; signaux: string[]; surSignal: (i: number) => void; surSurvol: (nom: string | null) => void; carte: HTMLElement; nom: HTMLElement; pret: () => void };
const EPAISSEUR = .34, DUREE = 3.4;
type Bloc = { code: string; nom: string; groupe: THREE.Group; dessus: THREE.MeshStandardMaterial; cote: THREE.MeshStandardMaterial; trait: THREE.LineBasicMaterial; x: number; y: number; z: number; v: number; feu: number; survol: number };

export function monter(toile: HTMLCanvasElement, r: Reglage) {
  const rendu = new THREE.WebGLRenderer({ canvas: toile, antialias: true, alpha: true, powerPreference: "high-performance" });
  rendu.toneMapping = THREE.ACESFilmicToneMapping; rendu.toneMappingExposure = 1.12;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(26, 1, .1, 100), pays = new THREE.Group(); scene.add(pays);
  const pmrem = new THREE.PMREMGenerator(rendu), salle = new RoomEnvironment(), env = pmrem.fromScene(salle, .05).texture; scene.environment = env; scene.environmentIntensity = .34;
  const rasant = new THREE.DirectionalLight("#DDE3FF", 2.6); rasant.position.set(-7, 8, 5); const face = new THREE.DirectionalLight("#FFB9C8", .9); face.position.set(6, -7, 6); scene.add(rasant, face);
  const lampes = [0, 1, 2].map(() => { const l = new THREE.PointLight("#C9285A", 0, 3.4, 1.7); pays.add(l); return l; });

  const blocs: Bloc[] = [], sols: THREE.Shape[] = [], cibles: THREE.Mesh[] = [];
  for (const [code, [nom, ...anneaux]] of Object.entries(CONTOURS as unknown as Record<string, [string, ...number[][]]>)) {
    const boucles = anneaux.map((a) => { const p: THREE.Vector2[] = []; for (let i = 0; i < a.length; i += 2) p.push(new THREE.Vector2(a[i]! / 200, -a[i + 1]! / 200)); return p; });
    const grand = boucles[0]!, boite = new THREE.Box2().setFromPoints(grand), c = boite.getCenter(new THREE.Vector2());
    sols.push(...boucles.map((b) => new THREE.Shape(b)));
    const formes = boucles.map((b) => new THREE.Shape(b.map((p) => new THREE.Vector2((p.x - c.x) * .962, (p.y - c.y) * .962))));
    const geo = new THREE.ExtrudeGeometry(formes, { depth: EPAISSEUR, bevelEnabled: true, bevelThickness: .022, bevelSize: .014, bevelSegments: 2, curveSegments: 1 });
    const dessus = new THREE.MeshStandardMaterial({ color: "#1B1B20", roughness: .46, metalness: .58, emissive: "#A3143C", emissiveIntensity: 0 }), cote = new THREE.MeshStandardMaterial({ color: "#131317", roughness: .5, metalness: .5, emissive: "#A3143C", emissiveIntensity: .03 });
    const trait = new THREE.LineBasicMaterial({ color: "#FFFFFF", transparent: true, opacity: .13 }), groupe = new THREE.Group(), bloc = new THREE.Mesh(geo, [dessus, cote]);
    groupe.add(bloc, ...formes.map((f) => new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(f.getPoints().map((p) => new THREE.Vector3(p.x, p.y, EPAISSEUR + .026))), trait)));
    groupe.position.set(c.x, c.y, r.calme ? 0 : -3); bloc.userData.i = blocs.length; cibles.push(bloc); pays.add(groupe);
    blocs.push({ code, nom, groupe, dessus, cote, trait, x: c.x, y: c.y, z: r.calme ? 0 : -3, v: 0, feu: 0, survol: 0 });
  }
  // La lumière passe entre les blocs, et une vague la parcourt : Flair lit le pays
  const lueur = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, force: { value: 0 } },
    vertexShader: "varying vec2 p; void main(){ p=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
    fragmentShader: "varying vec2 p; uniform float t,force; void main(){ float d=length(p-vec2(.1,.9)); float v=fract(d*.16-t*.11); float vague=smoothstep(.0,.05,v)*smoothstep(.34,.05,v); vec3 c=mix(vec3(.20,.012,.045),vec3(1.05,.10,.25),vague); gl_FragColor=vec4(c,force*(.55+.45*vague)); }" });
  const sol = new THREE.Mesh(new THREE.ShapeGeometry(sols), lueur); sol.position.z = .06; pays.add(sol);

  const actifs = r.signaux.map((c) => blocs.findIndex((b) => b.code === c)), souris = new THREE.Vector2(9, 9), viseur = new THREE.Raycaster(), but = { x: 0, y: 0 };
  let L = 1, H = 1, vise = -1, etape = -1, vue = true, image = 0, avant = performance.now(), temps = 0, pret = false;
  const tailler = () => { const b = toile.parentElement!.getBoundingClientRect(); L = Math.max(1, b.width); H = Math.max(1, b.height); rendu.setPixelRatio(Math.min(devicePixelRatio, 2)); rendu.setSize(L, H, false); camera.aspect = L / H;
    const loin = Math.max(17.6, 10.6 / Math.tan(13 * Math.PI / 180) / 2 / camera.aspect * 1.13); camera.position.set(0, -loin * .69, loin * .72); camera.up.set(0, 0, 1); camera.lookAt(0, -.15, 0); camera.updateProjectionMatrix(); };
  const poser = (e: HTMLElement, b: Bloc, haut: number) => { const p = new THREE.Vector3(b.x, b.y, b.z + EPAISSEUR + haut).applyMatrix4(pays.matrixWorld).project(camera); const y = (-p.y * .5 + .5) * H, brut = (p.x * .5 + .5) * L, m = Math.min(116, L * .3), x = L > 760 || e === r.nom ? brut : Math.max(m, Math.min(L - m, brut));
    // Assez de place : l'étiquette sort du pays, à gauche ou à droite. Sur un téléphone, elle passe au-dessus, ou dessous si elle toucherait le formulaire
    e.dataset.cote = L > 760 ? (b.x < .1 ? "gauche" : "droite") : y < 118 ? "bas" : "haut"; e.style.setProperty("--ecart", `${(brut - x).toFixed(1)}px`); e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; };
  const bouger = (e: PointerEvent) => { const b = toile.getBoundingClientRect(); but.x = ((e.clientX - b.left) / b.width - .5); but.y = ((e.clientY - b.top) / b.height - .5); if (e.pointerType === "mouse") souris.set(but.x * 2, -but.y * 2); };
  const rouge = new THREE.Color("#8C1030"), gris = new THREE.Color("#1B1B20"), clair = new THREE.Color("#3A3A43");

  const dessiner = (maintenant: number) => {
    image = 0; const dt = Math.min(.05, (maintenant - avant) / 1000); avant = maintenant; temps += dt;
    const debut = r.calme ? 9 : temps, k = Math.max(0, Math.floor((debut - 2.1) / DUREE)), allume = debut > 2.1;
    if (allume && k !== etape) { etape = k; r.surSignal(k % actifs.length); }
    if (!r.calme) { pays.rotation.z += ((Math.sin(temps * .16) * .07 + but.x * .16) - pays.rotation.z) * .04; pays.rotation.x += (but.y * .08 - pays.rotation.x) * .04; }
    if (Math.abs(souris.x) < 1 && Math.abs(souris.y) < 1) { viseur.setFromCamera(souris, camera); const t = viseur.intersectObjects(cibles, false)[0]; const n = t ? t.object.userData.i as number : -1; if (n !== vise) { vise = n; r.surSurvol(n < 0 ? null : blocs[n]!.nom); } } else if (vise >= 0) { vise = -1; r.surSurvol(null); }
    lueur.uniforms.t!.value = r.calme ? 3 : temps; lueur.uniforms.force!.value = Math.min(1, Math.max(0, debut - 1.1));
    blocs.forEach((b, i) => {
      const loin = Math.hypot(b.x - .1, b.y - .9), age = allume ? [0, 1, 2].find((a) => k - a >= 0 && actifs[(k - a) % actifs.length] === i) : undefined, feu = age === undefined ? 0 : [1, .5, .22][age]!, visee = i === vise ? 1 : 0;
      const cible = (debut > .15 + loin * .16 ? 0 : -3) + feu * .62 + visee * .24 + (r.calme ? 0 : Math.sin(loin * 1.5 - temps * 1.3) * .028);
      if (r.calme) b.z = cible; else { b.v += (cible - b.z) * 62 * dt; b.v *= Math.exp(-8.2 * dt); b.z += b.v * dt; }
      const a = r.calme ? 1 : 1 - Math.exp(-5 * dt); b.feu += (feu - b.feu) * a; b.survol += (visee - b.survol) * a; b.groupe.position.z = b.z;
      b.dessus.color.copy(gris).lerp(clair, b.survol).lerp(rouge, b.feu); b.dessus.emissiveIntensity = b.feu * .42; b.cote.emissiveIntensity = .03 + b.feu * .85 + b.survol * .18; b.trait.opacity = .13 + b.feu * .6 + b.survol * .35;
    });
    lampes.forEach((l, a) => { const b = allume && k - a >= 0 ? blocs[actifs[(k - a) % actifs.length]!]! : null; l.intensity += ((b ? [4.2, 1.8, .7][a]! : 0) - l.intensity) * .12; if (b) l.position.set(b.x, b.y, b.z + 1.05); });
    pays.updateMatrixWorld(); if (allume) poser(r.carte, blocs[actifs[k % actifs.length]!]!, .05); if (vise >= 0) poser(r.nom, blocs[vise]!, .02);
    rendu.render(scene, camera); if (!pret) { pret = true; r.pret(); }
    if (vue && !r.calme) image = requestAnimationFrame(dessiner);
  };
  const relancer = () => { if (!image) { avant = performance.now(); image = requestAnimationFrame(dessiner); } };
  tailler(); relancer();
  const taille = new ResizeObserver(() => { tailler(); relancer(); }); taille.observe(toile.parentElement!);
  const oeil = new IntersectionObserver(([e]) => { vue = e!.isIntersecting; if (vue) relancer(); }); oeil.observe(toile);
  if (!r.calme) window.addEventListener("pointermove", bouger, { passive: true });
  return () => { cancelAnimationFrame(image); vue = false; taille.disconnect(); oeil.disconnect(); window.removeEventListener("pointermove", bouger);
    scene.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); for (const x of [m.material].flat()) x?.dispose?.(); }); env.dispose(); pmrem.dispose(); salle.dispose(); rendu.dispose(); };
}
