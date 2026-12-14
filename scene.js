// La page d'accueil : un geste de défilement = un écran, et l'animation se joue d'elle-même
// jusqu'à lui. "p" compte les écrans (0 à 4), "u" est l'horloge de l'animation (0 à 4).
// Les images viennent de Blender (blender/anime.py) ; ici on les pose sur un canvas.
import META from './assets/meta.js';
import FACE from './assets/face.js';           // la fin : il se présente de face, « Agir » bien droit
import E from './assets/etagere.js';          // le classeur qu'on range dans l'étagère, qu'on en tire, puis qui tourne

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const seg = (u, a, b) => clamp((u - a) / (b - a));
const lerp = (a, b, t) => a + (b - a) * t;
const doux = t => t * t * (3 - 2 * t);
const inOut = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const pt = (x, y) => ({ x, y });
const mel = (p, q, t) => pt(lerp(p.x, q.x, t), lerp(p.y, q.y, t));

const fixe = matchMedia('(prefers-reduced-motion: reduce)').matches || navigator.connection?.saveData === true;
const petit = matchMedia('(max-width: 820px), (max-height: 500px)').matches;
const portrait = matchMedia('(max-width: 820px), (max-aspect-ratio: 17/20)');
const JEU = petit ? 'assets/t' : 'assets/o';

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');
const halo = document.getElementById('halo');
const signature = document.querySelector('.signature');
const sections = [...document.querySelectorAll('[data-u]')];

const B = META.bureau, C = META.classeur, G = META.logo, F = META.feuilles, D = C.debut;

// l'horloge à chaque écran, et la durée (en secondes) du passage d'un écran au suivant
// écrans : bureau · feuilles en l'air · feuilles rangées · étagère · classeur sorti (trois sociétés) · signature
const U = [0, 1.85, 2.62, 2.62, 3.25, 4];
const DUREE = [1.0, 1.5, 1.6, 1.8, 1.15];
const uDe = p => { const i = Math.min(4, Math.floor(p)); return lerp(U[i], U[i + 1], p - i); };
const pDe = u => { let i = 0; while (i < 4 && u > U[i + 1]) i++; return i + clamp((u - U[i]) / (U[i + 1] - U[i])); };

let W = 0, H = 0, dpr = 1, etroit = false, reperes = null;
let pCourant = 0, uCourant = 0, sale = true, avant = 0, premiere = 0;

/* ---------- quelle image à quel moment ---------- */
function imageBureau(u) {
  let i = 0;
  while (i < B.length - 1 && B[i + 1].u <= u + 1e-6) i++;
  return i;
}
const imageClasseur = u =>
  u < 2.24 ? 0 :
  u < 2.52 ? D.pile + Math.floor(seg(u, 2.24, 2.52) * 11.999) :
  u < 2.60 ? D.clac + Math.floor(seg(u, 2.52, 2.60) * 5.999) :
  u < 2.66 ? D.ferme - 1 :
  u < 2.84 ? D.ferme + Math.floor(seg(u, 2.66, 2.84) * 19.999) :
  u < 3.18 ? D.vol + Math.floor(seg(u, 2.84, 3.18) * 35.999) :
  u < 3.30 ? D.heros : D.nu;
const uClasseur = i =>
  i < D.pile ? 1.9 : i < D.clac ? 2.24 + (i - D.pile) * .025 : i < D.ferme ? 2.56 :
  i < D.vol ? 2.66 + (i - D.ferme) * .009 : i < D.heros ? 2.84 + (i - D.vol) * .0094 : 3.25;
const imageLogo = u => Math.round(seg(u, 3.30, 3.98) * (G.images.length - 1));

/* ---------- chargement : l'essentiel d'abord, puis ce qui est proche du défilement ---------- */
const cache = new Map();
const file = [];
let enCours = 0;
function demander(suite, i, u, rang) {
  const cle = suite + '/' + i;
  if (cache.has(cle)) return;
  const nom = suite === 'feuilles' ? i : String(i).padStart(3, '0');
  const e = { img: null, u, rang, url: `${JEU}/${suite}/${nom}.webp` };
  cache.set(cle, e);
  file.push(e);
}
const score = e => e.rang * 10 + Math.abs(e.u - uCourant);
function charger() {
  while (enCours < (petit ? 4 : 6) && file.length) {
    let m = 0;
    for (let i = 1; i < file.length; i++) if (score(file[i]) < score(file[m])) m = i;
    const e = file.splice(m, 1)[0];
    enCours++;
    const img = new Image();
    const fini = () => { if (img.naturalWidth) e.img = img; enCours--; sale = true; charger(); };
    img.src = e.url;
    img.decode().then(fini, () => { if (img.complete) fini(); else img.onload = img.onerror = fini; });
  }
}
/* l'image voulue, ou à défaut la plus proche déjà arrivée */
function trouver(suite, i, n) {
  for (let d = 0; d < n; d++)
    for (const j of d ? [i - d, i + d] : [i]) {
      const e = cache.get(suite + '/' + j);
      if (e && e.img) return [e.img, j];
    }
  return null;
}

demander('bureau', 0, 0, 0);
for (let t = 0; t < 4; t++) demander('feuilles', t, 1, 1);
const PLAT = 29;                    // dans les images du logo : à partir d'ici il est de face et ne tourne plus
if (!fixe) FACE.images.forEach((m, i) => demander('face', i, 3.25, 2));
const SUITES = ['range', 'sortie'];
for (const s of SUITES) { demander(s, 0, 2.62, 1); demander(s, E[s].length - 1, 3.25, 1); }
if (!fixe) SUITES.forEach(s => E[s].forEach((m, i) => demander(s, i, 2.8, 2)));
if (fixe) {
  demander('bureau', B.length - 1, 1.1, 1);
  for (const u of U.slice(2, 4)) demander('classeur', imageClasseur(u), u, 1);
} else {
  demander('bureau', B.length - 1, 1.1, 1);
  demander('classeur', 0, 1.9, 1);
  demander('classeur', D.heros, 3.25, 1);
  demander('classeur', D.nu, 3.3, 1);
  demander('logo', 0, 3.3, 1);
  demander('logo', G.images.length - 1, 4, 1);
  B.forEach((m, i) => { if (!petit || i % 2 === 0 || i === B.length - 1) demander('bureau', i, m.u, 2); });
  C.images.forEach((m, i) => demander('classeur', i, uClasseur(i), 2));
  G.images.forEach((m, i) => i >= PLAT && demander('logo', i, 3.30 + .68 * i / (G.images.length - 1), 2));
}
charger();

/* ---------- mise en page de la scène ---------- */
function taille() {
  W = canvas.clientWidth;
  H = canvas.clientHeight;
  dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  etroit = portrait.matches;
  reperes = null;
  sale = true;
}
/* le bureau commence à droite et passe à gauche pendant que le tiroir bascule : le 2e texte est à droite */
function placeBureau(u) {
  if (etroit) return { x: W * .515, y: H * .80, pm: Math.min(.98 * W, .52 * H) / 2.1 };
  const va = 1 - Math.pow(1 - seg(u, 0, .95), 2.2), bord = W < 1200 ? .75 : .735;
  return { x: W * lerp(bord, 1 - bord, va), y: H * .56, pm: Math.min(W < 1200 ? .48 * W : .50 * W, .92 * H) / 2.1 };
}
/* o : ouvert, à droite (3e écran) ; h : fermé, passé à gauche (4e écran) */
function posesClasseur() {
  if (etroit) return {
    o: { x: W * .5, y: H * .80, pm: Math.min(.98 * W, .46 * H) / .72 },
    h: { x: W * .5, y: H * .78, pm: Math.min(.62 * W / .42, .30 * H / .45) },
    m: { x: W * .5, y: H * .74, pm: Math.min(.66 * W / .42, .34 * H / .45) },
  };
  return {
    o: { x: W * .735, y: H * .57, pm: Math.min(.45 * W, .95 * H) / .72 },
    h: { x: W * .265, y: H * .53, pm: Math.min(.36 * W / .42, .64 * H / .45) },
    m: { x: W * .5, y: H * .50, pm: Math.min(.36 * W / .42, .64 * H / .45) },
  };
}

/* ---------- le bureau ---------- */
function bureau(u) {
  const part = inOut(seg(u, 1.88, 2.3));
  if (part >= 1) return;
  const t = trouver('bureau', imageBureau(u), B.length);
  if (!t) return;
  const [img, j] = t, m = B[j], P = placeBureau(u), s = P.pm / m.ppm;
  ctx.globalAlpha = 1 - seg(part, .75, 1);
  ctx.drawImage(img, P.x - part * .72 * W + (m.x - m.a[0]) * s, P.y + part * .36 * H + (m.y - m.a[1]) * s, m.w * s, m.h * s);
  ctx.globalAlpha = 1;
  if (!premiere) premiere = performance.now();
}
/* la bouche du tiroir et le point de chute, à l'écran */
function pointsBureau(u, P) {
  const i = imageBureau(u), j = Math.min(B.length - 1, i + 1);
  const t = B[j].u > B[i].u ? clamp((u - B[i].u) / (B[j].u - B[i].u)) : 0;
  const lire = (k, cle) => pt(P.x + (B[k][cle][0] - B[k].a[0]) * P.pm / B[k].ppm, P.y + (B[k][cle][1] - B[k].a[1]) * P.pm / B[k].ppm);
  return { bouche: mel(lire(i, 'bouche'), lire(j, 'bouche'), t), sol: mel(lire(i, 'sol'), lire(j, 'sol'), t) };
}

/* ---------- le classeur ---------- */
function etatClasseur(u) {
  const p = posesClasseur();
  const entre = doux(seg(u, 1.9, 2.25)), v = inOut(seg(u, 2.84, 3.18)), sort = inOut(seg(u, 3.38, 3.80));
  let x = lerp(p.o.x, p.h.x, v), y = lerp(p.o.y, p.h.y, v), pm = lerp(p.o.pm, p.h.pm, v);
  y -= Math.sin(v * Math.PI) * H * (etroit ? .07 : .13);       // il se lève pour tournoyer
  pm *= 1 + Math.sin(v * Math.PI) * .14;
  return { p, x, y, pm, entre, v, sort };
}
function ombre(x, y, rx, ry, a) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, ry / rx);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, `rgba(54,40,22,${a})`);
  g.addColorStop(.55, `rgba(54,40,22,${a * .45})`);
  g.addColorStop(1, 'rgba(54,40,22,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
function classeur(u) {
  const p = pCourant;
  const rangee = Math.abs(p - 3) < .004;
  place.classList.toggle('pose', rangee);
  document.body.classList.toggle('devant', p > 2.02 && p < 3.996 && !rangee);   // le classeur passe devant les livres
  if (rangee) return;
  if (p > 4.002) { finale(p - 4); return; }
  if (p > 2.004 && p < 3) { ranger(p - 2); return; }
  if (p > 3 && p < 3.996) { sortir(p - 3); return; }
  const e = etatClasseur(u);
  if (e.entre <= 0 || e.sort >= 1) return;
  const t = trouver('classeur', imageClasseur(u), C.images.length);
  if (!t) return;
  const [img, j] = t, m = C.images[j], s = e.pm / C.ppm, a = 1 - seg(e.sort, .75, 1);
  ombre(e.x, e.y + e.pm * lerp(.20, .245, e.v), e.pm * lerp(.40, .22, e.v), e.pm * lerp(.04, .032, e.v), lerp(.17, .13, e.v) * a * e.entre);
  ctx.globalAlpha = a;
  ctx.drawImage(img, e.x + (m.x - m.a[0]) * s, e.y + (m.y - m.a[1]) * s, m.w * s, m.h * s);
  ctx.globalAlpha = 1;
}

/* ---------- l'étagère des guides : le classeur s'y range, on l'en tire, il revient au premier plan ---------- */
const place = document.querySelector('.place');
/* la place du classeur, telle qu'elle sera quand l'étagère sera arrêtée à l'écran */
function casier() {
  const r = place.getBoundingClientRect(), s = place.closest('section').getBoundingClientRect();
  const couche = r.width > r.height, long = couche ? r.width : r.height, ep = couche ? r.height : r.width;
  return { x: r.left + r.width / 2, y: r.top - s.top + r.height / 2, long, ep, couche };
}
function image(suite, k) {
  const liste = suite === 'face' ? FACE.images : E[suite], n = liste.length, t = trouver(suite, Math.round(clamp(k) * (n - 1)), n);
  return t && { img: t[0], m: liste[t[1]] };
}
/* dessine une image en posant son point (ax, ay) en (x, y), tournée d'un angle, étirée de (kx, ky) */
function poser(o, x, y, s, ax, ay, angle = 0, kx = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(kx, 1);
  ctx.drawImage(o.img, (o.m.x - ax) * s, (o.m.y - ay) * s, o.m.w * s, o.m.h * s);
  ctx.restore();
}
function sol(P, a) { if (a > 0) ombre(P.x, P.y + P.pm * .245, P.pm * .22, P.pm * .032, .13 * a); }

/* 2e -> 3e écran : il se referme là où il est (sans montrer le logo), puis file sur la tranche à sa place */
function ranger(q) {
  const c = casier(), de = posesClasseur().o;
  const va = inOut(seg(q, .24, .86)), entree = inOut(seg(q, .82, 1));
  const o = image('range', q < .24 ? seg(q, 0, .24) * 19 / 43 : (19 + seg(q, .24, .86) * 24) / 43);
  if (!o) return;
  const fin = c.long / E.tranche.h, debut = de.pm / E.ppm;
  const s = debut * Math.pow(fin / debut, va);
  // il se présente juste au-dessus de sa place puis y descend
  const x = lerp(de.x, c.x, va), y = lerp(lerp(de.y, c.y - (c.couche ? c.ep * .9 : c.long * .3), va), c.y, entree);
  const tourne = seg(q, .24, .86);
  const ax = lerp(o.m.a[0], E.tranche.c[0], tourne), ay = lerp(o.m.a[1], E.tranche.c[1], tourne);
  const kx = c.ep / (E.tranche.l * fin);                                   // l'épaisseur exacte de la place
  if (q < .2) ombre(de.x, de.y + de.pm * .2, de.pm * .4, de.pm * .04, .17 * (1 - seg(q, 0, .2)));
  poser(o, x, y, s, ax, ay, c.couche ? -Math.PI / 2 * va : 0, lerp(1, kx, va));
}

/* 3e -> 4e écran : on le tire par le haut, il bascule vers l'avant, vient au premier plan et se retourne */
function sortir(q) {
  const c = casier(), P = posesClasseur().h;
  const tire = inOut(seg(q, 0, .3)), vient = inOut(seg(q, .22, 1));
  const o = image('sortie', q < .3 ? seg(q, 0, .3) * 10 / 35 : (10 + seg(q, .3, 1) * 25) / 35);
  if (!o) return;
  const fin = c.long / E.tranche.h, gros = P.pm / E.ppm;
  const s = fin * (1 + .12 * tire) * Math.pow(gros / (fin * 1.12), vient);
  // d'abord il pivote sur son arête du bas, posée sur la planche ; puis on le tient par son milieu
  const bas0 = E.sortie[0].bas;
  const piedY = c.y + (bas0[1] - E.tranche.c[1]) * fin;
  const tenuX = c.x + (o.m.bas[0] - E.tranche.c[0]) * fin, tenuY = piedY + tire * c.long * .12;
  const ax = lerp(o.m.bas[0], o.m.a[0], vient), ay = lerp(o.m.bas[1], o.m.a[1], vient);
  const x = lerp(tenuX, P.x, vient), y = lerp(tenuY, P.y, vient) - Math.sin(vient * Math.PI) * H * .06;
  const kx = c.ep / (E.tranche.l * fin);
  sol(P, seg(q, .75, 1));
  poser(o, x, y, s, ax, ay, c.couche ? -Math.PI / 2 * (1 - seg(q, .1, .55)) : 0, lerp(kx, 1, tire));
}

/* ---------- les feuilles ---------- */
let graine = 7;
const alea = () => (graine = (graine * 16807) % 2147483647) / 2147483647;
const N = petit ? 62 : 112;
const lot = Array.from({ length: N }, (_, i) => ({ genre: i % 4, d: i / N, r: Array.from({ length: 6 }, alea) }));
const TOUR = Math.PI * 2;

function feuilles(u, t) {
  if (u <= .66 || u >= 2.56) return [];
  const P = placeBureau(u), pts = pointsBureau(u, P), pose = posesClasseur().o;
  const liste = [];
  // les feuilles s'estompent derrière le texte affiché : plus besoin d'un voile qui masque la scène
  const vu = document.querySelector('.texte.vu'), r = vu && vu.getBoundingClientRect();
  const sousTexte = (x, y) => r ? lerp(.14, 1, clamp(Math.max(r.left - x, x - r.right, r.top - y, y - r.bottom) / 60)) : 1;
  for (const o of lot) {
    const [a, b, c, d, e, f] = o.r;
    const depart = .66 + o.d * .26, atterrit = 2.24 + o.d * .28;
    if (u <= depart) continue;
    const avale = seg(u, atterrit - .008, atterrit + .018);     // elle rejoint la pile rendue avec le classeur
    if (avale >= 1) continue;
    const chute = seg(u, depart, depart + .24);
    const folie = inOut(seg(u, depart + .12, depart + .45));
    const range = inOut(seg(u, atterrit - .24, atterrit));
    const loin = -4 + c * c * 10, persp = 19.8 / (19.8 - loin);

    // 1. à la bouche du tiroir, puis elle tombe vers l'avant
    const x0 = pts.bouche.x + (a - .5) * .2 * P.pm, y0 = pts.bouche.y + (b - .5) * .14 * P.pm;
    const x1 = pts.sol.x + (c - .65) * 1.1 * P.pm, y1 = pts.sol.y + (e - .62) * .34 * P.pm;
    let x = lerp(x0, x1, doux(chute));
    let y = lerp(y0, y1, doux(chute)) - Math.sin(chute * Math.PI) * .2 * P.pm * (1 - d);
    // 2. la folie : partout sur l'écran
    const cx = W / 2 + ((a - .5) * 1.04 * W + Math.sin(u * 5.2 + d * TOUR) * .05 * H) * Math.min(persp, 1.15);
    const cy = H / 2 + ((b - .5) * 1.02 * H + Math.cos(u * 4.1 + e * TOUR) * .045 * H) * Math.min(persp, 1.1);
    x = lerp(x, cx, folie);
    y = lerp(y, cy, folie);
    // 3. la file vers la pile du classeur
    const pile = C.images[imageClasseur(atterrit - .001)], sp = pose.pm / C.ppm;
    const sx = pose.x + (pile.pile[0] - pile.a[0]) * sp + (e - .5) * .012 * pose.pm;
    const sy = pose.y + (pile.pile[1] - pile.a[1]) * sp + (f - .5) * .012 * pose.pm;
    if (range > 0) {
      const kx = W / 2 + (sx - W / 2) * .35 + (cx - W / 2) * .12, ky = H * (.2 - (c - .5) * .08);
      const r = range, q = 1 - r;
      x = q * q * x + 2 * q * r * kx + r * r * sx;
      y = q * q * y + 2 * q * r * ky + r * r * sy;
    }
    const vol = chute * (1 - range);
    if (!fixe && vol > 0) {
      x += Math.sin(t * 1.3 + a * 20) * 5 * vol;
      y += Math.cos(t * 1.7 + b * 20) * 6 * vol;
    }

    const hTiroir = .297 * P.pm, hAir = H * (etroit ? .068 : .105) * (.85 + f * .5) * persp, hPile = .297 * pose.pm;
    const haut = lerp(lerp(hTiroir, hAir, folie), hPile, range);

    // l'orientation : elle tournoie, puis se couche à plat sur la pile
    const vit = 18 + d * 26, giro = 1.2 + e * 2.4;
    let phase = c * 36 + (u - depart) * vit, angle = d * TOUR + u * giro;
    if (!fixe) angle += Math.sin(t + a * 9) * .09 * vol;
    if (chute < 1) {
      phase = lerp(7, phase, doux(chute));
      angle = lerp((c - .5) * .6, angle, doux(chute));
    }
    const pose_ = doux(clamp(range * 1.15 - .1));
    if (pose_ > 0) {
      const phaseFin = 36 * Math.ceil((c * 36 + (atterrit - depart) * vit) / 36);
      const angleFin = TOUR * Math.ceil((d * TOUR + atterrit * giro) / TOUR) + (e - .5) * .12;
      phase = lerp(phase, phaseFin, pose_);
      angle = lerp(angle, angleFin, pose_);
    }
    liste.push({
      genre: o.genre, k: ((Math.round(phase) % 36) + 36) % 36, x, y, haut, angle,
      alpha: seg(chute, 0, .18) * (1 - avale) * sousTexte(x, y),
      derriere: folie > .5 && persp < .95 && range < .15,        // les plus lointaines passent derrière le meuble
      z: lerp(persp, 1.3, range),
    });
  }
  return liste.sort((p, q) => p.z - q.z);
}
function poserFeuilles(liste) {
  for (const o of liste) {
    const e = cache.get('feuilles/' + o.genre);
    if (!e || !e.img) continue;
    const cote = e.img.naturalWidth / 6;
    const dw = o.haut / (.297 * F.ppm) * F.cellule;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.translate(o.x, o.y);
    ctx.rotate(o.angle);
    ctx.globalAlpha = o.alpha;
    ctx.drawImage(e.img, (o.k % 6) * cote, Math.floor(o.k / 6) * cote, cote, cote, -dw / 2, -dw / 2, dw, dw);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.globalAlpha = 1;
}

/* ---------- la fin : « Agir » vient se placer exactement là où le logo doit rester ----------
   Le classeur avance et se redresse jusqu'à ce que le « Agir » de sa couverture recouvre la signature
   du bas de page ; il s'efface autour, et « Agir » change de couleur sur place. Tout dépend de q :
   en remontant, la même chose se rejoue à l'envers. */
function lieuSignature() {
  const r = signature.getBoundingClientRect(), s = signature.closest('footer').getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top - s.top + r.height / 2, l: r.width };
}
function finale(q) {
  const but = lieuSignature(), de = posesClasseur().h;
  const va = inOut(seg(q, 0, .9));
  const fin = but.l / FACE.logo.l, debut = de.pm / FACE.ppm;           // pixels écran par pixel de rendu
  const s = debut * Math.pow(fin / debut, va);
  const o = image('face', seg(va, 0, .22));
  // plus il grossit, plus le classeur s'efface (il est parti avant que l'agrandissement ne le rende flou)
  const reste = 1 - seg(va, .1, .72);
  if (o && reste > 0) {
    ombre(de.x, de.y + de.pm * .245, de.pm * .22, de.pm * .032, .13 * (1 - seg(q, 0, .2)));
    ctx.globalAlpha = reste;
    poser(o, lerp(de.x, but.x, va), lerp(de.y, but.y, va), s, lerp(o.m.a[0], FACE.logo.c[0], va), lerp(o.m.a[1], FACE.logo.c[1], va));
    ctx.globalAlpha = 1;
  }
  // pendant le même mouvement, « Agir » prend le relais à la place exacte du titre et change de couleur
  const vient = seg(va, .08, .28);
  if (o && vient > 0 && q < .995) {
    // la couleur avance avec la taille (images 31 à 59 : de l'or au bleu), et finit en arrivant
    const i = va > .985 ? G.images.length - 1 : 31 + Math.round(seg(va, .2, .98) * 28);
    const t = trouver('logo', i, G.images.length);
    if (t) {
      const [img, j] = t, f = G.images[j], k = s * FACE.logo.l / G.ppu;
      const x = lerp(de.x, but.x, va) + (FACE.logo.c[0] - o.m.a[0]) * s * (1 - va);
      const y = lerp(de.y, but.y, va) + (FACE.logo.c[1] - o.m.a[1]) * s * (1 - va);
      ctx.globalAlpha = vient;
      ctx.drawImage(img, x + (f.x - f.a[0]) * k, y + (f.y - f.a[1]) * k, f.w * k, f.h * k);
      ctx.globalAlpha = 1;
    }
  }
}
function logo() {
  signature.style.opacity = fixe ? 1 : seg(pCourant - 4, .96, .995);
}

/* ---------- halo : derrière le classeur révélé, puis derrière la signature ---------- */
function lueur(u) {
  const h1 = doux(seg(u, 3.0, 3.2)) * (1 - doux(seg(u, 3.34, 3.52))), h2 = doux(seg(u, 3.7, 3.95));
  const o = Math.max(h1, h2);
  halo.style.opacity = o;
  if (!o) return;
  let c = etatClasseur(u);
  if (h2 > h1) {
    const r = signature.getBoundingClientRect();
    c = pt(r.left + r.width / 2, r.top + r.height / 2);
  }
  halo.style.setProperty('--hx', c.x + 'px');
  halo.style.setProperty('--hy', c.y + 'px');
}

function dessiner(u, t) {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.imageSmoothingQuality = 'high';
  const f = feuilles(u, t);
  poserFeuilles(f.filter(o => o.derriere));
  bureau(u);
  classeur(u);
  poserFeuilles(f.filter(o => !o.derriere));
  logo();
  lueur(u);
}

/* ---------- le défilement ---------- */
function calculerReperes() {
  const fin = document.documentElement.scrollHeight - innerHeight;
  reperes = sections.map(s => Math.min(fin, s.getBoundingClientRect().top + scrollY));
}
/* l'écran où se trouve le défilement (0 à 4, avec décimales entre deux) */
function lireP() {
  if (!reperes) calculerReperes();
  const y = scrollY + 1;
  for (let i = 1; i < reperes.length; i++)
    if (y < reperes[i]) return i - 1 + clamp((y - 1 - reperes[i - 1]) / (reperes[i] - reperes[i - 1]));
  return reperes.length - 1;
}

const textes = sections.map(s => (s.tagName === 'FOOTER' ? s : s.querySelector('.texte')));
function afficherTextes(u) {
  textes.forEach((el, i) => el.classList.toggle('vu', i === 1 ? pCourant > .72 && pCourant < 1.42 : i === 3 ? Math.abs(pCourant - i) < .8 : i === 5 ? pCourant > 4.6 : Math.abs(pCourant - i) < .42));
}

function boucle(ms) {
  const cible = attente ? 4 : fixe ? Math.round(lireP()) : lireP();
  if (attente === 1 && pCourant >= 3.52) { attente = 2; depart = ms; scrollTo({ top: reperes[4], behavior: 'smooth' }); }
  if (attente === 2 && (lireP() >= 3.999 || ms - depart > 1600)) attente = 0;
  const dt = Math.min(.1, Math.max(0, (ms - avant) / 1000));
  avant = ms;
  let p = cible;
  const ecart = cible - pCourant;
  if (!fixe && Math.abs(ecart) > 1e-4) {
    // vitesse réglée sur la durée de l'écran en cours : plus vite si on a pris de l'avance ou en remontant,
    // et on ralentit en arrivant
    const i = Math.min(4, Math.max(0, Math.floor(pCourant + (ecart < 0 ? -1e-4 : 1e-4))));
    const vitesse = Math.max(1, Math.abs(ecart)) * (ecart < 0 ? 1.4 : 1) * Math.min(1, .3 + Math.abs(ecart) * 4) / DUREE[i];
    p = pCourant + Math.sign(ecart) * Math.min(Math.abs(ecart), vitesse * dt);
  }
  const bouge = p !== pCourant;
  pCourant = p;
  const u = uCourant = uDe(p);
  const flotte = !fixe && u > .9 && u < 2.56;       // les feuilles en l'air frémissent même à l'arrêt
  if (bouge || sale || flotte) {
    sale = false;
    afficherTextes(u);
    dessiner(u, ms / 1000);
  }
  requestAnimationFrame(boucle);
}

/* un geste (cran de molette, pavé tactile, poussée du doigt) = l'écran suivant : l'accrochage du
   navigateur seul ramène en arrière les petits gestes. Le clavier, lui, n'a besoin de rien. */
/* l'écran visé par un geste parti de la position y ; null s'il faut laisser le navigateur faire */
function voisin(sens, y) {
  calculerReperes();
  let i = 0;
  while (i < reperes.length - 1 && reperes[i + 1] <= y + 2) i++;
  const bas = sections[i].offsetHeight - innerHeight;      // écran plus haut que la fenêtre : on le lit d'abord
  if (bas > 4 && (sens > 0 ? y - reperes[i] < bas - 2 : y - reperes[i] > 2)) return null;
  const v = sens > 0 ? i + 1 : (y - reperes[i] > 2 ? i : i - 1);
  return v < 0 || v >= reperes.length ? null : v;
}
let attente = 0, depart = 0;      // 1 : le classeur sort, la page attend · 2 : elle descend
function allerEcran(v) {
  if (v === 4 && !fixe && (attente || Math.abs(lireP() - 3) < .05)) { attente = attente || 1; return; }
  attente = 0;
  scrollTo({ top: reperes[v], behavior: 'smooth' });
}

let verrou = 0, dernierCran = 0;
addEventListener('wheel', e => {
  if (fixe || e.ctrlKey || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
  const v = voisin(Math.sign(e.deltaY), scrollY);
  if (v === null) return;
  e.preventDefault();
  const t = performance.now(), pause = t - dernierCran;
  dernierCran = t;
  if (t < verrou || (pause < 140 && !(Math.abs(e.deltaY) >= 90 && t > verrou + 450))) return;
  verrou = t + 650;
  if (attente === 1 && e.deltaY < 0) { attente = 0; return; }    // on se ravise : le classeur retourne à sa place
  allerEcran(v);
}, { passive: false });

let doigt = null;
addEventListener('touchstart', e => {
  doigt = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY, defil: scrollY } : null;
}, { passive: true });
addEventListener('touchmove', e => {       // au doigt aussi, la page ne doit pas glisser avant que le classeur soit sorti
  if (!fixe && doigt && e.cancelable && doigt.y > e.touches[0].clientY && voisin(1, doigt.defil) === 4) e.preventDefault();
}, { passive: false });
addEventListener('touchend', e => {
  const d = doigt;
  doigt = null;
  if (fixe || !d) return;
  const dx = d.x - e.changedTouches[0].clientX, dy = d.y - e.changedTouches[0].clientY;
  if (Math.abs(dy) < 40 || Math.abs(dy) < Math.abs(dx)) return;
  const v = voisin(Math.sign(dy), d.defil);
  if (v !== null) allerEcran(v);
}, { passive: true });

/* pour les captures : aller à une position donnée de l'histoire, sans accrochage */
window.__aller = u => {
  document.documentElement.style.scrollSnapType = 'none';
  calculerReperes();
  const p = pDe(u), i = Math.min(4, Math.floor(p));
  scrollTo(0, reperes[i] + (reperes[i + 1] - reperes[i]) * (p - i));
  pCourant = fixe ? Math.round(lireP()) : lireP();
  sale = true;
};

/* pour les mesures : images restant à charger, première image dessinée, horloge courante */
window.__etat = () => ({ reste: file.length + enCours, premiere, u: uCourant });

addEventListener('resize', taille);
addEventListener('scroll', () => { sale = true; }, { passive: true });
addEventListener('load', () => { reperes = null; sale = true; });
document.fonts.ready.then(() => { reperes = null; sale = true; });
if (!fixe) document.documentElement.classList.add('anime');   // accrochage et apparition des textes
taille();
pCourant = fixe ? Math.round(lireP()) : lireP();
requestAnimationFrame(boucle);
