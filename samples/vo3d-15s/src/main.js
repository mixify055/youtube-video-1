import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import * as K from './kit.js';
import * as UI from './ui.js';
import { DURATION, INTRO } from './script.js';
import { Film } from './film.js';

const { clamp, lerp, span, sat, ease, pulse, smooth, spring, rng } = K;

const QUERY = new URLSearchParams(location.search);
const RENDER = QUERY.has('render');

/**
 * Cut points and beat cues, taken from the word-timed transcript of the
 * first 16.3 s of the voiceover ("Be honest with yourself for five seconds…
 * …I'm going to be rich by Tuesday?").
 */
const TL = {
  duration: DURATION,
  s2: 3.05, // "When was the last time you opened an AI coding tool,"
  s3: 6.35, // "typed three sentences, watched an entire dark mode dashboard…"
  s4: 12.35, // "and genuinely thought, I'm going to be rich by Tuesday?"
  opened: 4.44,
  type1: [6.5, 6.93],
  type2: [7.0, 7.45],
  type3: [7.5, 7.93],
  send: 7.99,
  morph: 8.08,
  dash: 9.0,
  appear: 10.26,
  rich: 14.46,
  tuesday: 15.0,
};

const COL = {
  cobalt: '#3F5CFF',
  cobaltHi: '#8EA2FF',
  gold: '#FFB43C',
  mint: '#2EE6A6',
  card: '#0C111E',
  cardHi: '#101728',
};

/* ───────────────────────── stage ───────────────────────── */

const canvas = document.getElementById('view');
const stage = document.getElementById('stage');
const flashEl = document.getElementById('flash');
const grainEl = document.getElementById('grain');
grainEl.style.backgroundImage = `url(${K.grainTile()})`;
const boardEl = document.getElementById('board');
const film = new Film(boardEl, flashEl);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#05060c');
scene.fog = new THREE.Fog('#05060c', 13, 30);

const camera = new THREE.PerspectiveCamera(34, 16 / 9, 0.1, 80);
const lookTarget = new THREE.Vector3();

/* lighting */
const key = new THREE.DirectionalLight('#ffffff', 2.0);
key.position.set(2.6, 6, 5);
scene.add(key);
const hemi = new THREE.HemisphereLight('#93a7ff', '#04060d', 0.38);
scene.add(hemi);
const rimBlue = new THREE.PointLight(COL.cobalt, 130, 0, 2);
rimBlue.position.set(-4.6, 1.8, -2.2);
scene.add(rimBlue);
const rimGold = new THREE.PointLight(COL.gold, 0, 0, 2);
rimGold.position.set(3.6, -0.2, -1.4);
scene.add(rimGold);
const rimCool = new THREE.PointLight('#5f7cff', 60, 0, 2);
rimCool.position.set(4.2, 2.4, 2.6);
scene.add(rimCool);

/* floor + light pool */
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(70, 70),
  new THREE.MeshStandardMaterial({ color: '#03050a', metalness: 0.72, roughness: 0.58, envMapIntensity: 0.26 }),
);
floor.rotation.x = -Math.PI / 2;
floor.position.y = -2.08;
scene.add(floor);

/* textures / shared assets */
let glowTex, ringTex, dotTex;
let backdrop;

function glowSprite(color, opacity, sx, sy = sx) {
  const s = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  s.scale.set(sx, sy, 1);
  s.renderOrder = 4;
  return s;
}
function ringSprite(color, size) {
  const s = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: ringTex,
      color,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  s.scale.set(size, size, 1);
  s.renderOrder = 5;
  return s;
}
function uiPlane(surf, w, h, y = 0) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: surf.texture, transparent: true, toneMapped: false, depthWrite: false }),
  );
  m.position.z = y;
  m.renderOrder = 2;
  return m;
}
function slab(w, h, d, r, color = COL.card) {
  return new THREE.Mesh(
    new RoundedBoxGeometry(w, h, d, 4, r),
    new THREE.MeshPhysicalMaterial({ color, metalness: 0.9, roughness: 0.34, clearcoat: 0.75, clearcoatRoughness: 0.28, envMapIntensity: 0.85 }),
  );
}
function ripple(ring, t, t0, dur, s0, s1, alpha = 0.9) {
  const k = span(t, t0, t0 + dur);
  if (k <= 0 || k >= 1) {
    ring.visible = false;
    ring.material.opacity = 0;
    return;
  }
  ring.visible = true;
  const e = ease.outCubic(k);
  const s = lerp(s0, s1, e);
  ring.scale.set(s, s, 1);
  ring.material.opacity = alpha * Math.pow(1 - k, 2);
}
function setGroupOpacity(root, o) {
  root.traverse((n) => {
    if (!n.material) return;
    const mats = Array.isArray(n.material) ? n.material : [n.material];
    for (const m of mats) {
      if (m.userData.base === undefined) m.userData.base = m.opacity;
      m.transparent = true;
      m.opacity = m.userData.base * o;
    }
  });
}

/* ───────────────────────── props ───────────────────────── */

const rig = {};

function buildStage() {
  glowTex = K.glowTexture(256);
  ringTex = K.ringTexture(512);
  dotTex = K.glowTexture(64, [[0, 1], [0.45, 0.85], [1, 0]]);

  /* environment for PBR reflections */
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.5;
  pmrem.dispose();

  /* soft studio backdrop */
  const bd = K.surface(1024, 576, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h * 0.56, 10, w / 2, h * 0.56, w * 0.62);
    g.addColorStop(0, 'rgba(40,62,190,0.55)');
    g.addColorStop(0.45, 'rgba(20,32,110,0.25)');
    g.addColorStop(1, 'rgba(4,6,14,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
  backdrop = new THREE.Mesh(
    new THREE.PlaneGeometry(46, 26),
    new THREE.MeshBasicMaterial({ map: bd.texture, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, opacity: 0.85 }),
  );
  backdrop.position.set(0, 0.5, -12);
  backdrop.renderOrder = -2;
  scene.add(backdrop);

  const pool = new THREE.Mesh(
    new THREE.PlaneGeometry(26, 26),
    new THREE.MeshBasicMaterial({ map: glowTex, color: '#2843ff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, opacity: 0.26 }),
  );
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(0, -2.06, 0);
  pool.renderOrder = -1;
  pool.material.opacity = 0.16;
  scene.add(pool);
  rig.pool = pool;

  /* ── shot 1 · countdown ── */
  const cd = new THREE.Group();
  cd.position.set(0, 0.26, 0);
  scene.add(cd);
  rig.cd = cd;

  rig.cdRingGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: ringTex, color: COL.cobalt, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
  );
  rig.cdRingGlow.scale.set(4.9, 4.9, 1);
  rig.cdRingGlow.position.z = -0.25;
  rig.cdRingGlow.renderOrder = 1;
  cd.add(rig.cdRingGlow);

  rig.cdRingHalo = glowSprite('#2f49ff', 0.35, 6.4);
  rig.cdRingHalo.position.z = -0.5;
  cd.add(rig.cdRingHalo);

  rig.cdTrack = new THREE.Mesh(
    new THREE.TorusGeometry(1.64, 0.035, 16, 180),
    new THREE.MeshStandardMaterial({ color: '#141a2e', metalness: 0.9, roughness: 0.3, envMapIntensity: 0.9 }),
  );
  rig.cdTrack.rotation.z = Math.PI / 2;
  cd.add(rig.cdTrack);

  rig.cdArcMat = new THREE.MeshStandardMaterial({
    color: '#2b46d8',
    emissive: '#5c79ff',
    emissiveIntensity: 1.1,
    metalness: 0.4,
    roughness: 0.25,
    toneMapped: false,
  });
  rig.cdArc = new THREE.Mesh(new THREE.TorusGeometry(1.64, 0.055, 18, 160, 0.001), rig.cdArcMat);
  rig.cdArc.rotation.z = Math.PI / 2;
  cd.add(rig.cdArc);

  rig.cdPulseRing = ringSprite('#9fb4ff', 4.4);
  cd.add(rig.cdPulseRing);

  rig.cdDigits = [];
  for (let i = 0; i < 5; i++) {
    const digit = 5 - i;
    const g = new THREE.Group();
    const body = slab(1.28, 1.74, 0.16, 0.078, '#0d1222');
    body.material.transparent = true;
    g.add(body);
    const front = K.surface(540, 740, (ctx, w, h) => UI.drawDigit(ctx, w, h, digit));
    const back = K.surface(540, 740, (ctx, w, h) => UI.drawDigit(ctx, w, h, digit));
    const pf = uiPlane(front, 1.18, 1.62, 0.086);
    const pb = uiPlane(back, 1.18, 1.62, -0.086);
    pb.rotation.y = Math.PI;
    g.add(pf, pb);
    g.visible = false;
    cd.add(g);
    rig.cdDigits.push(g);
  }

  /* countdown burst sparks */
  const SDN = 90;
  const sp = new Float32Array(SDN * 3);
  const sd = new Float32Array(SDN * 3);
  const sr = rng(77);
  for (let i = 0; i < SDN; i++) {
    const a = sr() * Math.PI * 2;
    const b = Math.acos(2 * sr() - 1);
    const v = 1.4 + sr() * 3.4;
    sd[i * 3] = Math.sin(b) * Math.cos(a) * v;
    sd[i * 3 + 1] = Math.cos(b) * v * 0.8;
    sd[i * 3 + 2] = Math.sin(b) * Math.sin(a) * v;
  }
  const sgeo = new THREE.BufferGeometry();
  sgeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  rig.cdSparks = new THREE.Points(
    sgeo,
    new THREE.PointsMaterial({ size: 0.12, map: dotTex, color: '#a9bcff', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
  );
  rig.cdSparks.frustumCulled = false;
  rig.cdSparks.userData = { dir: sd };
  cd.add(rig.cdSparks);

  /* ── shot 2 · AI coding tool window ── */
  const win = new THREE.Group();
  scene.add(win);
  rig.win = win;

  rig.winGlow = glowSprite('#2e49ff', 0.0, 7.6, 5.4);
  rig.winGlow.position.z = -0.6;
  win.add(rig.winGlow);

  const winBody = slab(4.72, 3.08, 0.16, 0.07, '#0a0e19');
  win.add(winBody);
  const winUI = K.surface(UI.WINDOW.cw, UI.WINDOW.ch, UI.drawAiWindow);
  rig.winUI = uiPlane(winUI, UI.WINDOW.w, UI.WINDOW.h, 0.086);
  win.add(rig.winUI);

  const focusSurf = K.surface(1080, 120, UI.drawWindowFocus);
  rig.winFocus = uiPlane(focusSurf, 3.51, 0.38, 0.095);
  rig.winFocus.position.set(0.479, -1.262, 0.095);
  rig.winFocus.material.opacity = 0;
  win.add(rig.winFocus);

  rig.winRipple = ringSprite(COL.cobaltHi, 0.8);
  rig.winRipple.position.set(0.479, -1.262, 0.16);
  win.add(rig.winRipple);

  const gem = new THREE.Group();
  const gemMesh = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.15, 0),
    new THREE.MeshStandardMaterial({ color: '#b7c6ff', metalness: 0.2, roughness: 0.08, emissive: '#3f5cff', emissiveIntensity: 1.3, toneMapped: false }),
  );
  gem.add(gemMesh);
  gem.add(glowSprite('#4d69ff', 0.75, 1.15));
  gem.position.set(2.62, 1.72, 0.55);
  win.add(gem);
  rig.winGem = gem;

  const cursorSurf = K.surface(128, 160, UI.drawCursor);
  rig.winCursor = uiPlane(cursorSurf, 0.3, 0.375, 0.3);
  rig.winCursor.renderOrder = 6;
  win.add(rig.winCursor);

  /* ── shot 3a · prompt being typed ── */
  const prompt = new THREE.Group();
  scene.add(prompt);
  rig.prompt = prompt;

  rig.promptGlow = glowSprite('#3350ff', 0.28, 8.6, 3.6);
  rig.promptGlow.position.z = -0.5;
  prompt.add(rig.promptGlow);

  prompt.add(slab(5.56, 1.76, 0.22, 0.1, '#0c1120'));
  rig.promptSurf = K.surface(UI.PROMPT.cw, UI.PROMPT.ch, (ctx, w, h, arg) => UI.drawPrompt(ctx, w, h, arg));
  rig.promptUI = uiPlane(rig.promptSurf, UI.PROMPT.w, UI.PROMPT.h, 0.113);
  prompt.add(rig.promptUI);

  const btn = new THREE.Group();
  btn.position.set(2.06, -0.4, 0.16);
  const disc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.29, 0.29, 0.1, 48),
    new THREE.MeshStandardMaterial({ color: '#3F5CFF', emissive: '#3f5cff', emissiveIntensity: 0.9, metalness: 0.35, roughness: 0.28, toneMapped: false }),
  );
  disc.rotation.x = Math.PI / 2;
  btn.add(disc);
  const arrowSurf = K.surface(256, 256, (ctx, w, h) => {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 28;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(w / 2, h * 0.74);
    ctx.lineTo(w / 2, h * 0.28);
    ctx.moveTo(w * 0.29, h * 0.48);
    ctx.lineTo(w / 2, h * 0.26);
    ctx.lineTo(w * 0.71, h * 0.48);
    ctx.stroke();
  });
  const arrow = uiPlane(arrowSurf, 0.32, 0.32, 0.056);
  arrow.renderOrder = 3;
  btn.add(arrow);
  rig.sendBtn = btn;
  rig.sendBtnDisc = disc;
  prompt.add(btn);

  rig.promptRipple = ringSprite('#9fb4ff', 0.6);
  rig.promptRipple.position.set(2.06, -0.4, 0.24);
  prompt.add(rig.promptRipple);

  rig.promptCursor = uiPlane(cursorSurf, 0.3, 0.375, 0.24);
  rig.promptCursor.renderOrder = 6;
  prompt.add(rig.promptCursor);

  /* ── shot 3b · particles → dashboard ── */
  const PN = 1900;
  rig.PN = PN;
  const pPos = new Float32Array(PN * 3);
  const pStart = new Float32Array(PN * 3);
  const pTarget = new Float32Array(PN * 3);
  const pDelay = new Float32Array(PN);
  const pDur = new Float32Array(PN);
  const pSwirl = new Float32Array(PN);
  const pLift = new Float32Array(PN);
  const pPhase = new Float32Array(PN);
  const pCol = new Float32Array(PN * 3);
  const pr = rng(20261227);
  const dashRest = new THREE.Matrix4().compose(
    new THREE.Vector3(0, 0.05, 0),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0.05, -0.06, 0)),
    new THREE.Vector3(1, 1, 1),
  );
  const tv = new THREE.Vector3();
  const tc = new THREE.Color();
  for (let i = 0; i < PN; i++) {
    pStart[i * 3] = (pr() - 0.5) * 5.3;
    pStart[i * 3 + 1] = (pr() - 0.5) * 1.5;
    pStart[i * 3 + 2] = (pr() - 0.5) * 0.2 + 0.12;
    tv.set((pr() - 0.5) * 5.45, (pr() - 0.5) * 3.12, 0.1).applyMatrix4(dashRest);
    pTarget[i * 3] = tv.x;
    pTarget[i * 3 + 1] = tv.y;
    pTarget[i * 3 + 2] = tv.z;
    pDelay[i] = pr() * 0.62 + Math.abs(pStart[i * 3]) * 0.03;
    pDur[i] = 0.5 + pr() * 0.32;
    pSwirl[i] = (pr() - 0.5) * 2.2;
    pLift[i] = 0.45 + pr() * 1.8;
    pPhase[i] = pr() * Math.PI * 2;
    const pick = pr();
    if (pick < 0.08) tc.set('#FFB43C');
    else if (pick < 0.6) tc.set('#6C86FF');
    else tc.set('#DCE4FF');
    pCol[i * 3] = tc.r;
    pCol[i * 3 + 1] = tc.g;
    pCol[i * 3 + 2] = tc.b;
  }
  rig.particle = { start: pStart, target: pTarget, delay: pDelay, dur: pDur, swirl: pSwirl, lift: pLift, phase: pPhase };
  const pgeo = new THREE.BufferGeometry();
  pgeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  pgeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
  rig.pPoints = new THREE.Points(
    pgeo,
    new THREE.PointsMaterial({ size: 0.1, map: dotTex, vertexColors: true, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, toneMapped: false }),
  );
  rig.pPoints.frustumCulled = false;
  rig.pPoints.renderOrder = 3;
  scene.add(rig.pPoints);

  const dash = new THREE.Group();
  scene.add(dash);
  rig.dash = dash;

  rig.dashGlow = glowSprite('#2c48ff', 0, 9.2, 6.4);
  rig.dashGlow.position.z = -0.7;
  dash.add(rig.dashGlow);

  rig.dashBody = slab(5.74, 3.44, 0.16, 0.075, '#0a0e19');
  rig.dashBody.material.transparent = true;
  dash.add(rig.dashBody);

  rig.dashSurf = K.surface(UI.DASH.cw, UI.DASH.ch, (ctx, w, h, arg) => UI.drawDashboard(ctx, w, h, arg));
  rig.dashUI = uiPlane(rig.dashSurf, UI.DASH.w, UI.DASH.h, 0.086);
  dash.add(rig.dashUI);

  rig.dashFlash = glowSprite('#b9c8ff', 0, 10, 7);
  rig.dashFlash.position.z = 0.3;
  dash.add(rig.dashFlash);

  /* satellites */
  function satellite(surf, w, h, pos, ry) {
    const g = new THREE.Group();
    const body = slab(w + 0.08, h + 0.08, 0.12, 0.055, '#0c111f');
    body.material.transparent = true;
    g.add(body);
    const ui = uiPlane(surf, w, h, 0.066);
    g.add(ui);
    g.position.set(pos[0], pos[1], pos[2]);
    g.visible = false;
    scene.add(g);
    return { g, ry };
  }
  rig.satNotice = satellite(K.surface(UI.NOTICE.cw, UI.NOTICE.ch, UI.drawNotice), UI.NOTICE.w, UI.NOTICE.h, [-3.15, 1.62, 0.92], 0.4);
  rig.satMini = satellite(K.surface(UI.MINI.cw, UI.MINI.ch, UI.drawMini), UI.MINI.w, UI.MINI.h, [3.2, -1.42, 0.8], -0.42);

  /* ── shot 4 · calendar, coins, gold curve ── */
  const cal = new THREE.Group();
  scene.add(cal);
  rig.cal = cal;

  rig.calGlow = glowSprite('#ff9d2e', 0, 5.6, 6.2);
  rig.calGlow.position.z = -0.6;
  cal.add(rig.calGlow);

  cal.add(slab(2.78, 3.08, 0.16, 0.07, '#0c111e'));
  const calSurf = K.surface(UI.CAL.cw, UI.CAL.ch, UI.drawCalendar);
  cal.add(uiPlane(calSurf, UI.CAL.w, UI.CAL.h, 0.086));

  const cell = UI.calCellCenter();
  rig.cell = cell;
  const tile = new THREE.Group();
  tile.position.set(cell.x, cell.y, 0.12);
  const tileBody = slab(0.31, 0.34, 0.08, 0.036, '#151d33');
  tile.add(tileBody);
  const tileDarkSurf = K.surface(300, 330, (ctx, w, h) => UI.drawDayTile(ctx, w, h, false));
  const tileGoldSurf = K.surface(300, 330, (ctx, w, h) => UI.drawDayTile(ctx, w, h, true));
  const tFront = uiPlane(tileDarkSurf, 0.3, 0.33, 0.043);
  const tBack = uiPlane(tileGoldSurf, 0.3, 0.33, -0.043);
  tBack.rotation.y = Math.PI;
  tile.add(tFront, tBack);
  tile.add(glowSprite('#ffb43c', 0.0, 1.5, 1.6));
  tile.userData.glow = tile.children[tile.children.length - 1];
  cal.add(tile);
  rig.tile = tile;

  rig.tileRipple = ringSprite('#ffd27a', 0.9);
  rig.tileRipple.position.set(cell.x, cell.y, 0.2);
  cal.add(rig.tileRipple);

  /* tile burst sparks */
  const TSN = 30;
  const tsp = new Float32Array(TSN * 3);
  const tdir = new Float32Array(TSN * 3);
  const tr = rng(909);
  for (let i = 0; i < TSN; i++) {
    const a = tr() * Math.PI * 2;
    const v = 0.7 + tr() * 1.7;
    tdir[i * 3] = Math.cos(a) * v;
    tdir[i * 3 + 1] = Math.sin(a) * v;
    tdir[i * 3 + 2] = (tr() - 0.4) * 1.2;
  }
  const tsgeo = new THREE.BufferGeometry();
  tsgeo.setAttribute('position', new THREE.BufferAttribute(tsp, 3));
  rig.tileSparks = new THREE.Points(
    tsgeo,
    new THREE.PointsMaterial({ size: 0.11, map: dotTex, color: '#ffd27a', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
  );
  rig.tileSparks.frustumCulled = false;
  rig.tileSparks.userData = { dir: tdir };
  rig.tileSparks.position.set(cell.x, cell.y, 0.2);
  cal.add(rig.tileSparks);

  /* coins */
  const CN = 150;
  rig.CN = CN;
  const coinGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.05, 40, 1);
  const goldSide = new THREE.MeshStandardMaterial({ color: '#F2B23C', metalness: 1, roughness: 0.3, envMapIntensity: 1.2 });
  const faceSurf = K.surface(256, 256, UI.drawCoinFace);
  const goldFace = new THREE.MeshStandardMaterial({ color: '#ffffff', map: faceSurf.texture, metalness: 0.55, roughness: 0.46, envMapIntensity: 0.85 });
  const coins = new THREE.InstancedMesh(coinGeo, [goldSide, goldFace, goldFace], CN);
  coins.frustumCulled = false;
  scene.add(coins);
  rig.coins = coins;

  const cr = rng(424242);
  const rain = [];
  for (let i = 0; i < 120; i++) {
    rain.push({
      x: (cr() - 0.5) * 9.6,
      y0: 2.9 + cr() * 2.6,
      z: -1.9 + cr() * 3.9,
      t0: 12.4 + cr() * 3.05,
      v: 1.3 + cr() * 1.05,
      sx: 1.1 + cr() * 2.2,
      sy: 0.8 + cr() * 1.9,
      sz: 0.5 + cr() * 1.5,
      ph: cr() * Math.PI * 2,
      sc: 0.8 + cr() * 0.55,
      burst: false,
    });
  }
  for (let i = 120; i < CN; i++) {
    rain.push({
      x: (cr() - 0.5) * 3.0,
      y0: -2.1,
      z: 0.3 + cr() * 1.3,
      t0: TL.rich,
      v: 0,
      vx: (cr() - 0.5) * 3.6,
      vy: 3.4 + cr() * 2.4,
      vz: (cr() - 0.7) * 1.6,
      sx: 1.6 + cr() * 2.4,
      sy: 1.0 + cr() * 2.2,
      sz: 0.8 + cr() * 1.8,
      ph: cr() * Math.PI * 2,
      sc: 0.85 + cr() * 0.5,
      burst: true,
    });
  }
  rig.coinData = rain;

  /* gold growth curve */
  const curvePts = [
    new THREE.Vector3(-3.9, -1.35, 0.95),
    new THREE.Vector3(-2.5, -0.55, 1.0),
    new THREE.Vector3(-1.0, -0.95, 1.08),
    new THREE.Vector3(0.55, 0.12, 1.02),
    new THREE.Vector3(2.0, 0.85, 0.92),
    new THREE.Vector3(3.55, 2.1, 0.78),
  ];
  const fullCurve = new THREE.CatmullRomCurve3(curvePts, false, 'catmullrom', 0.5);
  const curveSamples = fullCurve.getPoints(160);
  const goldMat = new THREE.MeshStandardMaterial({ color: '#FFC35A', emissive: '#FF9E1F', emissiveIntensity: 0.85, metalness: 0.9, roughness: 0.24, toneMapped: false });
  rig.arrowMat = goldMat;
  rig.arrow = new THREE.Mesh(new THREE.BufferGeometry(), goldMat);
  rig.arrow.visible = false;
  rig.arrow.frustumCulled = false;
  scene.add(rig.arrow);
  rig.arrowHead = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.42, 22), goldMat);
  rig.arrowHead.visible = false;
  scene.add(rig.arrowHead);
  rig.arrowGlow = glowSprite('#ffb43c', 0, 1.1);
  rig.arrowGlow.visible = false;
  scene.add(rig.arrowGlow);
  rig.curve = { samples: curveSamples, full: fullCurve };
  rig.arrowBuilt = -1;

  /* gold embers */
  const EN = 220;
  const ePos = new Float32Array(EN * 3);
  const eData = [];
  const er = rng(555);
  for (let i = 0; i < EN; i++) {
    eData.push({
      x: (er() - 0.5) * 11,
      y: er() * 5.4,
      z: -2.4 + er() * 4.8,
      v: 0.12 + er() * 0.3,
      ph: er() * Math.PI * 2,
      sc: 0.5 + er() * 0.9,
    });
  }
  const egeo = new THREE.BufferGeometry();
  egeo.setAttribute('position', new THREE.BufferAttribute(ePos, 3));
  rig.embers = new THREE.Points(
    egeo,
    new THREE.PointsMaterial({ size: 0.075, map: dotTex, color: '#ffbe58', transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
  );
  rig.embers.frustumCulled = false;
  rig.embers.visible = false;
  rig.emberData = eData;
  scene.add(rig.embers);

  /* screen flash at "appear" */
  rig.appearRing = ringSprite('#c8d6ff', 1);
  rig.appearRing.position.set(0, 0.05, 0.4);
  scene.add(rig.appearRing);
}

/* ───────────────────────── camera ───────────────────────── */

function camKeys(t, keys) {
  let a = keys[0];
  let b = keys[keys.length - 1];
  let k = 0;
  if (t >= b.t) {
    k = 1;
    a = b;
  } else if (t > a.t) {
    for (let i = 0; i < keys.length - 1; i++) {
      if (t <= keys[i + 1].t) {
        a = keys[i];
        b = keys[i + 1];
        k = smooth(a.t, b.t, t);
        break;
      }
    }
  }
  camera.position.set(lerp(a.p[0], b.p[0], k), lerp(a.p[1], b.p[1], k), lerp(a.p[2], b.p[2], k));
  lookTarget.set(lerp(a.l[0], b.l[0], k), lerp(a.l[1], b.l[1], k), lerp(a.l[2], b.l[2], k));
  camera.fov = lerp(a.fov ?? 34, b.fov ?? 34, k);
  camera.lookAt(lookTarget);
  camera.updateProjectionMatrix();
  const roll = lerp(a.r ?? 0, b.r ?? 0, k);
  if (roll) camera.rotateZ(roll);
}

const CAM = {
  s1: [
    { t: 0.0, p: [1.55, 0.82, 10.1], l: [0, 0.22, 0], fov: 35.5, r: -0.02 },
    { t: 1.5, p: [0.75, 0.5, 8.7], l: [0, 0.26, 0], fov: 33.5, r: -0.008 },
    { t: 2.5, p: [0.25, 0.34, 7.75], l: [0, 0.28, 0], fov: 31.5, r: 0.008 },
    { t: 3.05, p: [0.1, 0.3, 7.35], l: [0, 0.28, 0], fov: 31, r: 0.012 },
  ],
  s2: [
    { t: 3.05, p: [2.7, 1.1, 10.0], l: [0.15, 0.05, 0], fov: 35, r: -0.012 },
    { t: 3.85, p: [1.0, 0.5, 9.0], l: [0.1, 0.0, 0], fov: 34, r: -0.006 },
    { t: 4.5, p: [0.4, 0.22, 8.35], l: [0.4, -0.4, 0.15], fov: 33.5, r: 0 },
    { t: 5.5, p: [-0.8, 0.14, 8.1], l: [0.05, -0.1, 0], fov: 33.5, r: 0.008 },
    { t: 6.35, p: [0.42, -0.72, 3.7], l: [0.44, -1.04, 0.14], fov: 36, r: 0.01 },
  ],
  s3: [
    { t: 6.35, p: [0.0, 0.3, 8.3], l: [0, 0.0, 0], fov: 32, r: 0.006 },
    { t: 7.35, p: [0.24, 0.16, 7.6], l: [0.1, -0.02, 0], fov: 32, r: 0.0 },
    { t: 8.08, p: [-0.12, 0.06, 6.95], l: [0.06, -0.02, 0], fov: 32, r: -0.006 },
    { t: 9.5, p: [1.65, 0.75, 8.6], l: [0.05, 0.0, 0], fov: 33, r: -0.01 },
    { t: 10.3, p: [-0.65, 0.3, 8.95], l: [0, 0.05, 0], fov: 33, r: 0.008 },
    { t: 11.7, p: [-0.3, 0.18, 8.55], l: [0, 0.08, 0], fov: 33, r: 0.004 },
    { t: 12.35, p: [0.25, 0.28, 9.3], l: [0, 0.1, 0], fov: 33, r: 0.0 },
  ],
  s4: [
    { t: 12.35, p: [-2.35, -0.4, 8.7], l: [0.4, 0.06, 0], fov: 34, r: -0.02 },
    { t: 13.5, p: [-0.95, 0.02, 8.95], l: [0.1, 0.12, 0], fov: 33.5, r: -0.006 },
    { t: 14.5, p: [1.15, 0.42, 8.6], l: [-0.05, 0.2, 0], fov: 33, r: 0.008 },
    { t: 15.05, p: [0.38, 0.16, 7.75], l: [-0.28, 0.02, 0.08], fov: 32.5, r: 0.004 },
    { t: 15.85, p: [-0.12, 0.48, 8.6], l: [-0.08, 0.2, 0], fov: 33, r: -0.004 },
    { t: 16.3, p: [0.0, 0.62, 9.3], l: [0, 0.26, 0], fov: 33, r: 0 },
  ],
};

/* ───────────────────────── timeline ───────────────────────── */

const CD = { t0: 0.2, slot: 0.45 };
const cdEnd = CD.t0 + CD.slot * 5; // 2.45

function shot1(t) {
  const g = rig.cd;
  g.visible = true;

  const p = span(t, CD.t0, cdEnd);
  const remain = 1 - ease.inOutCubic(p);
  // depleting timer arc
  const arc = Math.max(0.001, Math.PI * 2 * remain);
  rig.cdArc.geometry.dispose();
  rig.cdArc.geometry = new THREE.TorusGeometry(1.64, 0.055, 18, Math.max(12, Math.round(180 * remain)), arc);
  rig.cdArc.rotation.z = Math.PI / 2;

  const endK = span(t, cdEnd, TL.s2);
  const endPulse = pulse(span(t, cdEnd, cdEnd + 0.55));
  g.scale.setScalar(1 + endPulse * 0.05);
  const outK = ease.inCubic(span(t, TL.s2 - 0.28, TL.s2));
  g.position.y = 0.26 + outK * 0.35;
  setGroupOpacity(g, 1 - outK);
  rig.cdRingGlow.material.opacity = 0.42 + 0.1 * Math.sin(t * 6.0) + endPulse * 0.35;
  rig.cdRingHalo.material.opacity = 0.3 + endPulse * 0.4;

  // digit cards
  rig.cdDigits.forEach((d, i) => {
    const a = CD.t0 + i * CD.slot;
    const last = i === 4;
    const b = a + CD.slot;
    const exitAt = last ? cdEnd + 0.32 : b;
    const on = t >= a - 0.03 && t <= b + 0.04;
    d.visible = t >= a - 0.03 && t < exitAt;
    if (!d.visible) return;
    const enter = span(t, a, a + 0.2);
    const exit = span(t, exitAt - (last ? 0.34 : 0.14), exitAt);
    const eIn = ease.outCubic(enter);
    const eEx = ease.inCubic(exit);
    d.rotation.x = lerp(-1.35, 0, eIn) + eEx * 1.65;
    d.position.y = lerp(0.55, 0, eIn) - eEx * 0.5 + Math.sin(t * 2.0 + i) * 0.012;
    d.position.z = -eEx * 0.3;
    d.scale.setScalar(lerp(0.93, 1, eIn) * (1 - 0.07 * eEx));
    d.rotation.y = Math.sin(t * 1.3 + i * 0.7) * 0.05;
    d.rotation.z = Math.sin(t * 1.7 + i) * 0.012;
    setGroupOpacity(d, Math.min(1, enter * 2.4) * (1 - eEx));
  });

  // impact ring + sparks at zero
  ripple(rig.cdPulseRing, t, cdEnd, 0.75, 3.9, 9.5, 0.9);
  const sp = rig.cdSparks;
  const age = t - cdEnd;
  if (age > 0 && age < 0.9) {
    sp.visible = true;
    const pos = sp.geometry.attributes.position.array;
    const dir = sp.userData.dir;
    for (let i = 0; i < pos.length; i++) {
      pos[i] = dir[i] * age * (1 - age * 0.35);
    }
    pos[1] -= 0; // vertical handled by dir
    sp.geometry.attributes.position.needsUpdate = true;
    sp.material.opacity = Math.pow(1 - age / 0.9, 1.6) * 0.95;
  } else {
    sp.visible = false;
  }
}

function shot2(t) {
  const g = rig.win;
  g.visible = true;
  const enter = span(t, TL.s2, TL.s2 + 0.8);
  const e = ease.outCubic(enter);
  const mid = span(t, TL.s2 + 0.85, TL.s3);
  const clickK = pulse(span(t, TL.opened, TL.opened + 0.3));
  const dive = span(t, 5.95, TL.s3);

  g.scale.setScalar(lerp(0.7, 1, e) * (1 + clickK * 0.014));
  g.position.set(lerp(-1.7, 0, e), lerp(-0.35, 0.06, e) + Math.sin((t - TL.s2) * 1.55) * 0.045, lerp(-3.6, 0, e));
  g.rotation.y = lerp(-0.82, -0.22, ease.outCubic(enter)) + mid * 0.12 + Math.sin((t - TL.s2) * 0.85) * 0.045 - dive * 0.06;
  g.rotation.x = lerp(0.24, 0.06, e) + Math.sin((t - TL.s2) * 1.2 + 1) * 0.012;
  g.rotation.z = lerp(-0.06, 0.0, e);

  rig.winGlow.material.opacity = (0.26 + 0.08 * Math.sin(t * 2.2) + clickK * 0.25) * e;

  // focus ring on the prompt bar
  const focus = span(t, TL.opened - 0.02, TL.opened + 0.09) * (0.62 + 0.38 * Math.exp(-Math.max(0, t - TL.opened) * 2.4));
  rig.winFocus.material.opacity = focus * (1 - dive);

  // gem orbiting the window
  const gem = rig.winGem;
  const ga = (t - TL.s2) * 0.9;
  gem.position.set(2.5 + Math.cos(ga) * 0.22, 1.66 + Math.sin(ga * 1.3) * 0.14, 0.6 + Math.sin(ga) * 0.2);
  gem.rotation.y = ga * 1.6;
  gem.rotation.x = ga * 0.9;
  gem.visible = e > 0.05;

  // cursor
  const cur = rig.winCursor;
  const cIn = span(t, 3.42, 3.66);
  const cOut = span(t, 5.9, 6.1);
  cur.visible = cIn > 0 && cOut < 1;
  if (cur.visible) {
    let cx;
    let cy;
    if (t < 4.36) {
      const k = ease.inOutCubic(span(t, 3.42, 4.36));
      cx = lerp(2.55, 1.0, k);
      cy = lerp(-1.85, -1.16, k);
    } else if (t < 5.0) {
      const k = ease.inOutCubic(span(t, 4.36, 5.0));
      cx = lerp(1.0, 1.52, k);
      cy = lerp(-1.16, -0.98, k);
    } else {
      const k = ease.inOutCubic(span(t, 5.0, 6.0));
      cx = lerp(1.52, 0.95, k);
      cy = lerp(-0.98, -0.82, k);
    }
    const press = pulse(span(t, TL.opened - 0.02, TL.opened + 0.14));
    cur.position.set(cx, cy - press * 0.035, 0.3 - press * 0.06);
    cur.scale.setScalar(lerp(0.9, 1, cIn) * (1 - press * 0.14));
    cur.material.opacity = cIn * (1 - cOut);
    // keep cursor facing the camera (parent group is rotated)
    cur.quaternion.copy(camera.quaternion).premultiply(g.quaternion.clone().invert());
  }

  ripple(rig.winRipple, t, TL.opened, 0.46, 0.45, 1.85, 0.75);
}

function shot3(t) {
  const isA = t < TL.morph + 0.05;
  const prompt = rig.prompt;
  prompt.visible = isA;

  if (isA) {
    const k = span(t, TL.s3, TL.s3 + 0.24);
    const e = ease.outCubic(k);
    const sendK = pulse(span(t, TL.send - 0.02, TL.send + 0.16));
    prompt.scale.setScalar(lerp(1.35, 1, e) * (1 - sendK * 0.022));
    prompt.position.set(0, Math.sin((t - TL.s3) * 1.6) * 0.025, 0);
    prompt.rotation.x = lerp(0.34, 0.12, e);
    prompt.rotation.y = lerp(-0.24, -0.07, e) + Math.sin((t - TL.s3) * 0.9) * 0.04;
    prompt.rotation.z = Math.sin((t - TL.s3) * 1.1) * 0.008;

    rig.promptGlow.material.opacity = 0.22 + 0.06 * Math.sin(t * 2.6) + sendK * 0.5;

    // typed text
    const counts = [
      Math.floor(UI.PROMPT.lines[0].length * span(t, TL.type1[0], TL.type1[1])),
      Math.floor(UI.PROMPT.lines[1].length * span(t, TL.type2[0], TL.type2[1])),
      Math.floor(UI.PROMPT.lines[2].length * span(t, TL.type3[0], TL.type3[1])),
    ];
    const typing = t > TL.type1[0] - 0.05 && t < TL.type3[1] + 0.02;
    const caretOn = typing || Math.floor((t - TL.type3[1]) / 0.16) % 2 === 0;
    const sig = `${counts.join(',')}|${caretOn}`;
    if (rig.promptSig !== sig) {
      rig.promptSig = sig;
      rig.promptSurf.redraw({ typed: counts, caretOn });
    }

    // send button press
    const btn = rig.sendBtn;
    btn.position.z = 0.16 - sendK * 0.075;
    btn.scale.setScalar(1 - sendK * 0.14);
    rig.sendBtnDisc.material.emissiveIntensity = 0.9 + sendK * 1.6;

    // cursor
    const cur = rig.promptCursor;
    const cIn = span(t, 7.24, 7.5);
    const cOut = span(t, TL.send + 0.06, TL.morph);
    cur.visible = cIn > 0 && cOut < 1;
    if (cur.visible) {
      const k = ease.inOutCubic(span(t, 7.24, TL.send - 0.01));
      const press = pulse(span(t, TL.send - 0.02, TL.send + 0.12));
      cur.position.set(lerp(1.55, 2.1, k), lerp(-0.95, -0.38, k) - press * 0.03, 0.24 - press * 0.05);
      cur.scale.setScalar(lerp(0.9, 1, cIn) * (1 - press * 0.14));
      cur.material.opacity = cIn * (1 - cOut);
      cur.quaternion.copy(camera.quaternion).premultiply(prompt.quaternion.clone().invert());
    }
    ripple(rig.promptRipple, t, TL.send, 0.55, 0.5, 2.6, 0.9);
  } else {
    ripple(rig.promptRipple, t, TL.send, 0.0);
  }

  /* particles + dashboard */
  const in3b = t >= TL.morph - 0.05 && t < TL.s4;
  rig.pPoints.visible = in3b;
  rig.dash.visible = in3b;
  rig.satNotice.g.visible = false;
  rig.satMini.g.visible = false;
  rig.appearRing.visible = false;
  if (!in3b) return;

  // particles
  const pts = rig.pPoints;
  const pos = pts.geometry.attributes.position.array;
  const P = rig.particle;
  const fadeIn = span(t, TL.morph - 0.03, TL.morph + 0.1);
  const fadeOut = 1 - span(t, 9.85, 10.42);
  pts.material.opacity = fadeIn * fadeOut;
  for (let i = 0; i < rig.PN; i++) {
    const i3 = i * 3;
    const k = span(t, TL.morph + P.delay[i], TL.morph + P.delay[i] + P.dur[i]);
    const e = ease.inOutCubic(k);
    let x = lerp(P.start[i3], P.target[i3], e);
    let y = lerp(P.start[i3 + 1], P.target[i3 + 1], e);
    let z = lerp(P.start[i3 + 2], P.target[i3 + 2], e);
    const ang = P.swirl[i] * (1 - e) * 0.6;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const rx = x * ca - y * sa;
    const ry = x * sa + y * ca;
    x = rx;
    y = ry + Math.sin(e * Math.PI) * P.lift[i] * 0.55;
    z += Math.sin(e * Math.PI) * P.lift[i] * (0.5 + 0.5 * Math.abs(P.swirl[i])) + Math.sin(t * 3 + P.phase[i]) * 0.012;
    pos[i3] = x;
    pos[i3 + 1] = y;
    pos[i3 + 2] = z;
  }
  pts.geometry.attributes.position.needsUpdate = true;

  /* dashboard */
  const dash = rig.dash;
  const appear = TL.appear;
  const ghost = span(t, 9.35, appear); // faint assembly while particles land
  const snap = span(t, appear, appear + 0.1);
  const settle = t < appear ? 0.62 * ghost : 0.62 + 0.38 * spring((t - appear) * 1.9, 9.5, 4.2); // 0.62 → 1 with overshoot
  const after = span(t, appear, TL.s4);
  const hiddenBefore = t < 9.3;

  dash.position.set(0, 0.05 + (1 - settle) * -0.2 + Math.sin((t - 11) * 1.25) * 0.035 * after, 0);
  dash.scale.setScalar(hiddenBefore ? 0.84 : 0.84 + 0.16 * settle + 0.045 * pulse(span(t, appear, appear + 0.55)));
  dash.rotation.y = lerp(0.04, -0.06, settle) + Math.sin((t - 11) * 0.85) * 0.03 * after;
  dash.rotation.x = lerp(0.1, 0.05, settle) + Math.sin((t - 11) * 1.05) * 0.014 * after;
  const op = t < appear ? ghost * 0.34 : lerp(0.34, 1, ease.outCubic(Math.min(1, (t - appear) / 0.14)));
  setGroupOpacity(rig.dashBody, op);
  rig.dashUI.material.opacity = op;
  rig.dashGlow.material.opacity = ghost * 0.18 + snap * 0.22 + after * 0.26 + 0.06 * Math.sin(t * 2.2) * after;
  rig.dashFlash.material.opacity = Math.max(0, 1 - Math.abs(t - appear - 0.04) / 0.18) * 0.4;
  ripple(rig.appearRing, t, appear, 0.66, 1.0, 7.6, 0.42);

  // dashboard content animation
  const chart = ease.outCubic(span(t, 9.55, 11.35));
  const bars = ease.outCubic(span(t, 10.0, 11.5));
  const ring = ease.outCubic(span(t, 10.3, 11.6));
  const mrr = ease.outCubic(span(t, 9.85, 11.2));
  const users = ease.outCubic(span(t, 10.05, 11.3));
  const conv = ease.outCubic(span(t, 10.25, 11.5));
  const glow = sat(Math.sin((t - 11.2) * 3.4) * 0.5 + 0.5) * span(t, 11.0, 11.6);
  const dsig = `${chart.toFixed(3)}|${bars.toFixed(3)}|${ring.toFixed(3)}|${mrr.toFixed(3)}|${users.toFixed(3)}|${conv.toFixed(3)}|${glow.toFixed(2)}`;
  if (rig.dashSig !== dsig) {
    rig.dashSig = dsig;
    rig.dashSurf.redraw({ chart, bars, ring, mrr, users, conv, glow });
  }

  // satellites flip in one after another
  const sats = [
    [rig.satNotice, appear + 0.22],
    [rig.satMini, appear + 0.52],
  ];
  for (const [sat, t0] of sats) {
    const k = span(t, t0, t0 + 0.55);
    if (k <= 0) continue;
    sat.g.visible = true;
    const e = ease.outBack(k, 1.25);
    sat.g.rotation.y = lerp(sat.ry + 1.5, sat.ry, e) + Math.sin((t - t0) * 1.1) * 0.05;
    sat.g.rotation.x = -0.04 + Math.sin((t - t0) * 1.4) * 0.02;
    sat.g.scale.setScalar(lerp(0.4, 1, e));
    setGroupOpacity(sat.g, Math.min(1, k * 1.8));
  }
}

function shot4(t) {
  const g = rig.cal;
  g.visible = true;

  const enter = span(t, TL.s4, TL.s4 + 0.7);
  const e = ease.outCubic(enter);
  const over = ease.outBack(span(t, TL.s4 + 0.5, TL.s4 + 0.95), 1.1);
  const after = span(t, TL.s4 + 0.6, TL.s4 + 1.3);
  g.position.set(lerp(2.4, 0, e), 0.1 + Math.sin((t - TL.s4) * 1.15) * 0.04 * after, lerp(-2.6, 0, e));
  g.rotation.y = lerp(-0.85, -0.17, e) + 0.09 * after + Math.sin((t - TL.s4) * 0.8) * 0.035 * after;
  g.rotation.x = lerp(0.2, 0.05, e) + Math.sin((t - TL.s4) * 1.05 + 0.6) * 0.014 * after;
  g.rotation.z = lerp(0.08, 0.0, e);
  g.scale.setScalar(lerp(0.82, 1, e) * (0.94 + 0.06 * Math.min(1, over)));
  setGroupOpacity(g, Math.min(1, enter * 2.2));

  rig.calGlow.material.opacity = 0.2 + 0.06 * Math.sin(t * 2.4) + pulse(span(t, TL.tuesday, TL.tuesday + 0.7)) * 0.35;

  // day tile flips to gold on "Tuesday"
  const tile = rig.tile;
  const flip = ease.inOutCubic(span(t, TL.tuesday, TL.tuesday + 0.42));
  const antic = -0.12 * pulse(span(t, 14.62, 14.96));
  const pop = pulse(span(t, TL.tuesday, TL.tuesday + 0.62));
  tile.rotation.y = flip * Math.PI + antic;
  tile.position.z = 0.12 + pop * 0.3 + flip * 0.06;
  tile.scale.setScalar(1 + pop * 0.34 + 0.03 * Math.sin(t * 3.2));
  tile.userData.glow.material.opacity = flip * 0.6 + pop * 0.4;
  ripple(rig.tileRipple, t, TL.tuesday, 0.75, 0.6, 3.4, 0.9);

  // tile sparks
  const tsp = rig.tileSparks;
  const sAge = t - TL.tuesday;
  if (sAge > 0 && sAge < 0.95) {
    tsp.visible = true;
    const pos = tsp.geometry.attributes.position.array;
    const dir = tsp.userData.dir;
    for (let i = 0; i < pos.length; i++) pos[i] = dir[i] * sAge * (1 - sAge * 0.4);
    tsp.geometry.attributes.position.needsUpdate = true;
    tsp.material.opacity = Math.pow(1 - sAge / 0.95, 1.5);
  } else {
    tsp.visible = false;
  }

  /* coins */
  const coins = rig.coins;
  const dummy = new THREE.Object3D();
  const data = rig.coinData;
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < rig.CN; i++) {
    const c = data[i];
    if (t < c.t0) {
      coins.setMatrixAt(i, zero);
      continue;
    }
    const age = t - c.t0;
    let x;
    let y;
    let z;
    if (c.burst) {
      x = c.x + c.vx * age;
      y = c.y0 + c.vy * age - 4.6 * age * age;
      z = c.z + c.vz * age;
    } else {
      x = c.x + Math.sin(age * 0.9 + c.ph) * 0.22;
      y = c.y0 - c.v * age - 0.3 * age * age;
      z = c.z + Math.cos(age * 0.7 + c.ph) * 0.12;
    }
    if (y < -1.9) {
      coins.setMatrixAt(i, zero);
      continue;
    }
    dummy.position.set(x, y, z);
    dummy.rotation.set(c.sx * age + c.ph, c.sy * age, c.sz * age + c.ph);
    dummy.scale.setScalar(c.sc);
    dummy.updateMatrix();
    coins.setMatrixAt(i, dummy.matrix);
  }
  coins.instanceMatrix.needsUpdate = true;
  coins.visible = t > TL.s4 + 0.02;

  /* gold growth curve */
  const q = ease.outCubic(span(t, TL.rich - 0.04, 15.3));
  const built = Math.round(q * 1000);
  if (q > 0.004) {
    rig.arrow.visible = true;
    rig.arrowHead.visible = true;
    rig.arrowGlow.visible = true;
    if (built !== rig.arrowBuilt) {
      rig.arrowBuilt = built;
      const n = Math.max(3, Math.round(q * 160));
      const pts = rig.curve.samples.slice(0, n + 1);
      const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.5);
      rig.arrow.geometry.dispose();
      rig.arrow.geometry = new THREE.TubeGeometry(curve, Math.max(8, n), 0.052, 12, false);
      const tip = pts[pts.length - 1];
      const tan = curve.getTangentAt(1).normalize();
      rig.arrowHead.position.copy(tip).addScaledVector(tan, 0.1);
      rig.arrowHead.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tan);
      rig.arrowHead.scale.setScalar(0.85 + 0.25 * pulse(span(t, 15.0, 15.3)));
      rig.arrowGlow.position.copy(tip);
      rig.arrowGlow.scale.setScalar(1.5 + 0.5 * Math.sin(t * 5));
    }
    rig.arrowGlow.material.opacity = 0.7;
  } else {
    rig.arrow.visible = false;
    rig.arrowHead.visible = false;
    rig.arrowGlow.visible = false;
  }

  /* embers */
  rig.embers.visible = true;
  const ep = rig.embers.geometry.attributes.position.array;
  for (let i = 0; i < rig.emberData.length; i++) {
    const e = rig.emberData[i];
    ep[i * 3] = e.x + Math.sin(t * 0.5 + e.ph) * 0.3;
    ep[i * 3 + 1] = ((e.y + (t - TL.s4) * e.v) % 5.6) - 2.2;
    ep[i * 3 + 2] = e.z + Math.cos(t * 0.4 + e.ph) * 0.25;
  }
  rig.embers.geometry.attributes.position.needsUpdate = true;
  rig.embers.material.opacity = 0.5 * ease.outCubic(span(t, TL.s4, TL.s4 + 0.8));
}

function setFx(t) {
  // warm/cool rim balance per shot
  const warm = ease.inOutCubic(span(t, TL.s4 - 0.1, TL.rich + 0.2));
  rimGold.intensity = 150 * warm + 90 * pulse(span(t, TL.tuesday, TL.tuesday + 0.65));
  rimBlue.intensity = 130 - 60 * warm;
  backdrop.material.opacity = 0.85 - 0.15 * warm;
  rig.pool.material.color.set(warm > 0.5 ? '#5b3a12' : '#2843ff');
  rig.pool.material.opacity = 0.16 + 0.08 * pulse(span(t, TL.appear, TL.appear + 0.7));

  // white flash at cuts and reveals
  let f = 0;
  for (const [c, amp, dec] of [
    [TL.s2, 0.32, 0.05],
    [TL.s3, 0.34, 0.05],
    [cdEnd, 0.16, 0.06],
    [TL.appear, 0.26, 0.06],
    [TL.s4, 0.34, 0.055],
    [TL.tuesday, 0.2, 0.06],
  ]) {
    const d = t - c;
    if (d >= 0 && d < dec * 6) f = Math.max(f, amp * Math.exp(-d / dec));
  }
  flashEl.style.opacity = f.toFixed(3);
  flashEl.style.background = t > TL.s4 - 0.5 ? '#ffe6bd' : '#dfe6ff';

  // deterministic grain jitter, stepped at 30 fps
  const frame = Math.round(t * 30);
  const gx = (frame * 53 + 17) % 192;
  const gy = (frame * 97 + 41) % 192;
  grainEl.style.backgroundPosition = `${-gx}px ${-gy}px`;
}

function setCamera(t) {
  if (t < TL.s2) camKeys(t, CAM.s1);
  else if (t < TL.s3) camKeys(t, CAM.s2);
  else if (t < TL.s4) camKeys(t, CAM.s3);
  else camKeys(t, CAM.s4);
}

function hideAll() {
  rig.cd.visible = false;
  rig.win.visible = false;
  rig.prompt.visible = false;
  rig.dash.visible = false;
  rig.pPoints.visible = false;
  rig.satNotice.g.visible = false;
  rig.satMini.g.visible = false;
  rig.cal.visible = false;
  rig.coins.visible = false;
  rig.arrow.visible = false;
  rig.arrowHead.visible = false;
  rig.arrowGlow.visible = false;
  rig.embers.visible = false;
  rig.appearRing.visible = false;
}

function setTime(t) {
  if (t >= INTRO.end) {
    // full-film section: 2D boards on their own canvas over the WebGL stage
    boardEl.style.display = 'block';
    film.draw(t);
    return;
  }
  boardEl.style.display = 'none';
  hideAll();
  setCamera(t);
  if (t < TL.s2) shot1(t);
  else if (t < TL.s3) shot2(t);
  else if (t < TL.s4) shot3(t);
  else shot4(t);
  setFx(t);
  renderer.render(scene, camera);
}

/* ───────────────────────── sizing ───────────────────────── */

function resize() {
  let w;
  let h;
  if (RENDER) {
    w = 1920;
    h = 1080;
  } else {
    w = stage.clientWidth;
    h = stage.clientHeight;
  }
  const dpr = RENDER ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
  renderer.setPixelRatio(dpr);
  renderer.setSize(w, h, false);
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}

/* ───────────────────────── offline frame capture ───────────────────────── */

let capCv = null;
let capCtx = null;
let capGrain = null;
let capVig = null;

async function initCapture() {
  capCv = document.createElement('canvas');
  capCv.width = 1920;
  capCv.height = 1080;
  capCtx = capCv.getContext('2d');

  const img = new Image();
  img.src = K.grainTile();
  await img.decode();
  capGrain = capCtx.createPattern(img, 'repeat');

  // same vignette as the CSS overlay, pre-rendered once
  capVig = document.createElement('canvas');
  capVig.width = 1920;
  capVig.height = 1080;
  const v = capVig.getContext('2d');
  v.save();
  v.translate(960, 1080 * 0.46);
  v.scale(1920 * 1.2, 1080 * 0.95);
  const rg = v.createRadialGradient(0, 0, 0, 0, 0, 1);
  rg.addColorStop(0.52, 'rgba(0,0,0,0)');
  rg.addColorStop(0.88, 'rgba(0,0,0,0.55)');
  rg.addColorStop(1, 'rgba(0,0,0,0.82)');
  v.fillStyle = rg;
  v.fillRect(-2, -2, 4, 4);
  v.restore();
  const lg = v.createLinearGradient(0, 0, 0, 1080);
  lg.addColorStop(0, 'rgba(4,6,14,0.25)');
  lg.addColorStop(0.22, 'rgba(0,0,0,0)');
  lg.addColorStop(0.8, 'rgba(0,0,0,0)');
  lg.addColorStop(1, 'rgba(0,0,0,0.35)');
  v.fillStyle = lg;
  v.fillRect(0, 0, 1920, 1080);
}

/** Composite the current frame (WebGL or board) + grain + vignette + flash → base64 JPEG. */
window.__captureFrame = (t, q = 0.9) => {
  setTime(t);
  const src = t >= INTRO.end ? boardEl : canvas;
  capCtx.globalAlpha = 1;
  capCtx.globalCompositeOperation = 'source-over';
  capCtx.drawImage(src, 0, 0, 1920, 1080);
  capCtx.globalCompositeOperation = 'overlay';
  capCtx.globalAlpha = 0.16;
  capCtx.fillStyle = capGrain;
  capCtx.fillRect(0, 0, 1920, 1080);
  capCtx.globalCompositeOperation = 'source-over';
  capCtx.globalAlpha = 1;
  capCtx.drawImage(capVig, 0, 0);
  const f = parseFloat(flashEl.style.opacity || '0');
  if (f > 0.002) {
    capCtx.globalCompositeOperation = 'screen';
    capCtx.globalAlpha = Math.min(1, f);
    capCtx.fillStyle = flashEl.style.background || '#dfe6ff';
    capCtx.fillRect(0, 0, 1920, 1080);
    capCtx.globalAlpha = 1;
    capCtx.globalCompositeOperation = 'source-over';
  }
  return capCv.toDataURL('image/jpeg', q).slice(23);
};

/* ───────────────────────── boot + player ───────────────────────── */

async function boot() {
  if (RENDER) document.body.classList.add('render');
  await Promise.all([
    document.fonts.load('900 100px Inter'),
    document.fonts.load('800 100px Inter'),
    document.fonts.load('700 100px Inter'),
    document.fonts.load('600 100px Inter'),
    document.fonts.load('500 100px Inter'),
    document.fonts.load('500 40px "JetBrains Mono"'),
    document.fonts.load('600 40px "JetBrains Mono"'),
  ]);
  await document.fonts.ready;

  buildStage();
  resize();
  window.addEventListener('resize', () => {
    if (RENDER) return;
    resize();
    setTime(currentT);
  });

  setTime(0);
  await initCapture();

  window.__duration = TL.duration;
  window.__renderFrame = (t) => {
    setTime(t);
    return true;
  };
  window.__renderInfo = { renderer: renderer.info.render, memory: renderer.info.memory };
  window.__ready = true;

  if (RENDER) return;

  /* interactive player */
  const audio = new Audio('./audio/full-mix.m4a');
  audio.preload = 'auto';
  const playBtn = document.getElementById('play');
  const playIcon = document.getElementById('playIcon');
  const track = document.getElementById('track');
  const fill = document.getElementById('fill');
  const head = document.getElementById('head');
  const timeEl = document.getElementById('time');
  let playing = false;

  const ICON_PLAY = 'M8 5v14l11-7z';
  const ICON_PAUSE = 'M6 5h4v14H6zM14 5h4v14h-4z';
  const chrome = document.getElementById('chrome');
  const caption = document.getElementById('caption');

  function setPlaying(v) {
    playing = v;
    playIcon.setAttribute('d', v ? ICON_PAUSE : ICON_PLAY);
    playBtn.setAttribute('aria-label', v ? 'Pause' : 'Play');
    if (v) {
      if (currentT >= TL.duration - 0.1) {
        // resting on the closing frame: play restarts from the top
        currentT = 0;
        audio.currentTime = 0;
      } else if (audio.currentTime > currentT + 0.2 || Math.abs(audio.currentTime - currentT) > 0.35) {
        audio.currentTime = currentT;
      }
      audio.play().catch((err) => console.warn('audio play rejected:', err && err.name));
    } else {
      audio.pause();
    }
  }

  playBtn.addEventListener('click', () => setPlaying(!playing));
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
      e.preventDefault();
      setPlaying(!playing);
    }
  });
  function seek(clientX) {
    const r = track.getBoundingClientRect();
    const k = clamp((clientX - r.left) / r.width);
    currentT = k * TL.duration;
    audio.currentTime = currentT;
    setTime(currentT);
  }
  track.addEventListener('pointerdown', (e) => {
    seek(e.clientX);
    const move = (ev) => seek(ev.clientX);
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  });
  audio.addEventListener('ended', () => setPlaying(false));

  // idle: hold on the closing frame until the user presses play, unless the
  // library links straight to the first frame
  currentT = QUERY.get('start') === '0' ? 0 : TL.duration - 0.05;
  setTime(currentT);
  audio.addEventListener('loadedmetadata', () => {
    setTime(currentT);
  });

  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (playing) {
      currentT = audio.currentTime;
      if (currentT >= TL.duration) {
        currentT = TL.duration;
        setPlaying(false);
      }
    }
    const t = clamp(currentT, 0, TL.duration);
    setTime(t);
    const pct = (t / TL.duration) * 100;
    fill.style.width = `${pct}%`;
    head.style.left = `${pct}%`;
    track.setAttribute('aria-valuenow', t.toFixed(1));
    timeEl.textContent = `${t.toFixed(2)} / ${TL.duration.toFixed(2)}`;
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}

let currentT = 0;
boot().catch((err) => {
  console.error('sample boot failed', err);
  window.__error = String(err && err.stack ? err.stack : err);
});
