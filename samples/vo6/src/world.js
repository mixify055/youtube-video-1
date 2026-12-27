/**
 * The Loop District — one continuous Three.js set for video 6, shot 14 ways.
 *
 * A roundabout island in a night void: the ring road you keep circling, the
 * feature tower piling up in the middle, the roadside billboard keeping score,
 * the DOPAMINE meter beside it, the marketing desk that flat-lines, the
 * graveyard of finished features, five floating platforms spiralling around
 * the centre, a glass funnel with four leaks hanging over the island, and the
 * atai console that turns the whole place into one workspace.
 *
 * Every shot is a pure function of absolute time t and its beat (src/script.js).
 */

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { span, clamp, sat, lerp, smooth, ease, pulse, rng, surface, glowTexture, ringTexture } from './kit.js';
import * as WUI from './worldui.js';

const TAU = Math.PI * 2;
const RING_R = 9.5;
const CUBE_Y = 2.05;
const PYLON_POS = new THREE.Vector3(12.8, 0, 6.8);
const FUN_TOP = 22.2;
const FUN_BOT = 14.6;
const FUN_RT = 9.0;
const FUN_RB = 1.5;
const LEAKS = [
  { y: 20.6, ang: 0.55 },
  { y: 18.85, ang: -0.75 },
  { y: 17.05, ang: 2.35 },
  { y: 15.55, ang: -2.25 },
];
const FAR_BIZ = new THREE.Vector3(-46, 0, -34);
const FAR_PEOPLE = new THREE.Vector3(17, 0, -27);

const CO = {
  cobalt: '#3F5CFF',
  cobaltHi: '#8EA2FF',
  gold: '#FFB43C',
  cyan: '#38E8FF',
  mint: '#2EE6A6',
  red: '#FF4D5E',
  ink: '#F2F5FF',
};

const funR = (y) => FUN_RB + (clamp(y, FUN_BOT, FUN_TOP) - FUN_BOT) * ((FUN_RT - FUN_RB) / (FUN_TOP - FUN_BOT));
const v3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);

export function createWorld(renderer) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#04060c');
  scene.fog = new THREE.Fog('#04060c', 34, 118);

  const camera = new THREE.PerspectiveCamera(34, 16 / 9, 0.1, 600);
  const lookTarget = new THREE.Vector3();

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.4;
  pmrem.dispose();

  const glowTex = glowTexture(256);
  const ringTex = ringTexture(512);
  const dotTex = glowTexture(64, [[0, 1], [0.45, 0.85], [1, 0]]);
  const rnd = rng(60606);
  const rr = (a, b) => a + (b - a) * rnd();

  /* ───────────────────────── helpers ───────────────────────── */

  const std = (color, o = {}) =>
    new THREE.MeshStandardMaterial({
      color,
      metalness: o.metal ?? 0.82,
      roughness: o.rough ?? 0.38,
      envMapIntensity: o.env ?? 0.85,
      emissive: o.emissive ?? '#000000',
      emissiveIntensity: o.ei ?? 0,
    });
  const basic = (color, o = {}) => new THREE.MeshBasicMaterial({ color, toneMapped: false, ...o });
  const addBasic = (color, o = {}) =>
    new THREE.MeshBasicMaterial({ color, toneMapped: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, ...o });

  function box(w, h, d, mat) {
    return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  }
  function rbox(w, h, d, r, mat) {
    return new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 4, r), mat);
  }
  function glowSprite(color, opacity, sx, sy = sx) {
    const s = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
    );
    s.scale.set(sx, sy, 1);
    s.renderOrder = 4;
    return s;
  }
  function ringSprite(color, size) {
    const s = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: ringTex, color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
    );
    s.scale.set(size, size, 1);
    s.renderOrder = 5;
    return s;
  }
  function planeWith(surf, w, h, mat = {}) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: surf.texture, transparent: true, toneMapped: false, depthWrite: false, ...mat }));
    m.renderOrder = 2;
    return m;
  }
  function labelSurface(text, color = '#c9d3f5') {
    return surface(512, 128, (ctx, w, h) => {
      ctx.font = "700 44px 'JetBrains Mono', ui-monospace, monospace";
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = color;
      ctx.fillText(text.toUpperCase(), w / 2, h / 2);
    });
  }

  /* ───────────────────────── lights ───────────────────────── */

  scene.add(new THREE.HemisphereLight('#93a7ff', '#04060d', 0.42));
  const key = new THREE.DirectionalLight('#ffffff', 1.5);
  key.position.set(7, 16, 11);
  scene.add(key);
  const rimBlue = new THREE.PointLight(CO.cobalt, 140, 0, 2);
  rimBlue.position.set(-20, 7, -13);
  scene.add(rimBlue);
  const rimGold = new THREE.PointLight(CO.gold, 110, 0, 2);
  rimGold.position.set(8, 6, -10);
  scene.add(rimGold);
  const centreLight = new THREE.PointLight(CO.cobaltHi, 40, 0, 2);
  centreLight.position.set(0, 3.4, 0);
  scene.add(centreLight);

  /* ───────────────────────── the island + ring road ───────────────────────── */

  const island = new THREE.Mesh(new THREE.CircleGeometry(32, 96), new THREE.MeshStandardMaterial({ color: '#070b16', metalness: 0.55, roughness: 0.5, envMapIntensity: 0.3 }));
  island.rotation.x = -Math.PI / 2;
  island.position.y = -0.02;
  scene.add(island);

  const islandEdge = new THREE.Mesh(new THREE.TorusGeometry(32, 0.07, 8, 160), addBasic(CO.cobalt, { opacity: 0.55 }));
  islandEdge.rotation.x = Math.PI / 2;
  islandEdge.position.y = 0.02;
  scene.add(islandEdge);

  const grid = new THREE.GridHelper(64, 32, CO.cobalt, CO.cobalt);
  grid.position.y = 0;
  grid.material.transparent = true;
  grid.material.opacity = 0.1;
  grid.material.depthWrite = false;
  scene.add(grid);

  const ring = new THREE.Group();
  scene.add(ring);
  {
    const road = new THREE.Mesh(new THREE.RingGeometry(7.9, 11.1, 96), new THREE.MeshStandardMaterial({ color: '#0b1122', metalness: 0.65, roughness: 0.42, envMapIntensity: 0.5 }));
    road.rotation.x = -Math.PI / 2;
    road.position.y = 0.015;
    ring.add(road);
    const rimIn = new THREE.Mesh(new THREE.TorusGeometry(7.9, 0.06, 8, 140), addBasic(CO.cobaltHi, { opacity: 0.9 }));
    rimIn.rotation.x = Math.PI / 2;
    rimIn.position.y = 0.05;
    ring.add(rimIn);
    const rimOut = new THREE.Mesh(new THREE.TorusGeometry(11.1, 0.06, 8, 140), addBasic(CO.cobalt, { opacity: 0.75 }));
    rimOut.rotation.x = Math.PI / 2;
    rimOut.position.y = 0.05;
    ring.add(rimOut);
    for (let i = 0; i < 44; i++) {
      const a = (i / 44) * TAU;
      const d = box(0.95, 0.03, 0.14, basic(CO.cobaltHi, { transparent: true, opacity: 0.55 }));
      d.position.set(Math.cos(a) * RING_R, 0.04, Math.sin(a) * RING_R);
      d.rotation.y = -a - Math.PI / 2;
      ring.add(d);
    }
  }
  const ringChevrons = [];
  for (let i = 0; i < 8; i++) {
    const pivot = new THREE.Group();
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.9, 3), addBasic(CO.gold, { opacity: 0.8 }));
    c.rotation.x = Math.PI / 2;
    pivot.add(c);
    ring.add(pivot);
    ringChevrons.push(pivot);
  }

  /* ───────────────────────── pedestal + the app cube ───────────────────────── */

  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.7, 0.9, 48), std('#0d1428', { metal: 0.85, rough: 0.3 }));
  pedestal.position.y = 0.45;
  scene.add(pedestal);
  const pedRing = new THREE.Mesh(new THREE.TorusGeometry(2.24, 0.05, 8, 80), addBasic(CO.gold, { opacity: 0.85 }));
  pedRing.rotation.x = Math.PI / 2;
  pedRing.position.y = 0.92;
  scene.add(pedRing);

  const cubeMat = std('#ffc45c', { metal: 0.55, rough: 0.22, emissive: CO.gold, ei: 0.9 });
  const appCube = rbox(1.5, 1.5, 1.5, 0.2, cubeMat);
  appCube.position.set(0, CUBE_Y, 0);
  scene.add(appCube);
  const cubeEdges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.54, 1.54, 1.54)), new THREE.LineBasicMaterial({ color: '#fff3d6', transparent: true, opacity: 0.55, toneMapped: false }));
  appCube.add(cubeEdges);
  const cubeGlow = glowSprite(CO.gold, 0.4, 5.2);
  scene.add(cubeGlow);

  /* ───────────────────────── the roadside billboard ───────────────────────── */

  const billboard = new THREE.Group();
  billboard.position.set(0, 9.6, -17);
  scene.add(billboard);
  const billboardSurf = surface(1600, 800, WUI.drawBillboard, { transparent: false });
  const billboardMesh = planeWith(billboardSurf, 16, 8);
  billboardMesh.position.z = 0.26;
  billboardMesh.material.depthWrite = true;
  billboard.add(billboardMesh);
  {
    const frame = box(16.9, 8.9, 0.4, std('#0b1120', { metal: 0.8, rough: 0.4 }));
    billboard.add(frame);
    for (const sx of [-5.6, 5.6]) {
      const post = box(0.42, 9.4, 0.42, std('#0b1120', { metal: 0.8, rough: 0.45 }));
      post.position.set(sx, -8.9, -0.1);
      billboard.add(post);
    }
    const edge = new THREE.Mesh(new THREE.TorusGeometry(10.6, 0.05, 6, 8), addBasic(CO.cobalt, { opacity: 0.4 }));
    edge.scale.set(1, 0.54, 1);
    edge.position.z = 0.3;
    edge.visible = false;
    billboard.add(edge);
  }
  const billboardGlow = glowSprite(CO.cobalt, 0.22, 26);
  billboardGlow.position.set(0, 0, -0.4);
  billboard.add(billboardGlow);
  let billboardKey = '';

  function setBillboard(arg) {
    const a = { mode: 'idle', ...arg };
    const key = [a.mode, a.views | 0, a.bots | 0, a.signups | 0, Math.round((a.dim || 0) * 20), Math.round((a.live || 0) * 10), Math.round((a.domain || 0) * 5), Math.round((a.qa || 0) * 12), Math.round((a.qb || 0) * 12), Math.floor((a.t || 0) * 1.6)].join('|');
    if (key === billboardKey) return;
    billboardKey = key;
    billboardSurf.redraw(a);
  }

  /* ───────────────────────── the DOPAMINE meter ───────────────────────── */

  const pylon = new THREE.Group();
  scene.add(pylon);
  const DOPE_N = 10;
  const DOPE_STEP = 0.62;
  const dopeSegs = [];
  {
    const base = box(3.0, 0.7, 1.5, std('#0d1428', { metal: 0.85, rough: 0.35 }));
    base.position.y = 0.35;
    pylon.add(base);
    const spine = box(2.1, 7.1, 0.5, std('#0a1020', { metal: 0.7, rough: 0.45 }));
    spine.position.y = 4.4;
    pylon.add(spine);
    for (let i = 0; i < DOPE_N; i++) {
      const m = basic('#1a2440');
      const seg = box(1.9, 0.5, 0.62, m);
      seg.position.set(0, 1.35 + i * DOPE_STEP, 0.08);
      pylon.add(seg);
      dopeSegs.push(seg);
    }
  }
  const dopeFace = new THREE.Group();
  dopeFace.position.set(0, 0, 0);
  pylon.add(dopeFace);

  /* ───────────────────────── the marketing desk ───────────────────────── */

  const deskGrp = new THREE.Group();
  deskGrp.position.set(-12.5, 0, 5.5);
  deskGrp.rotation.y = 0.44;
  scene.add(deskGrp);
  const martSurf = surface(1400, 800, WUI.drawMarketing, { transparent: false });
  const martMesh = planeWith(martSurf, 11.4, 6.5);
  martMesh.position.set(0, 5.5, 0.24);
  martMesh.material.depthWrite = true;
  deskGrp.add(martMesh);
  {
    const frame = box(12.1, 7.2, 0.34, std('#0b1120', { metal: 0.8, rough: 0.4 }));
    frame.position.set(0, 5.5, 0);
    deskGrp.add(frame);
    const neck = box(1.0, 2.1, 0.34, std('#0b1120', { metal: 0.8, rough: 0.45 }));
    neck.position.set(0, 0.95, 0);
    deskGrp.add(neck);
    const top = box(9.6, 0.26, 3.4, std('#111a33', { metal: 0.7, rough: 0.4 }));
    top.position.set(0, 1.85, 1.4);
    deskGrp.add(top);
    const legL = box(0.3, 1.8, 3.0, std('#0b1120', { metal: 0.8, rough: 0.45 }));
    legL.position.set(-4.2, 0.9, 1.4);
    deskGrp.add(legL);
    const legR = legL.clone();
    legR.position.x = 4.2;
    deskGrp.add(legR);
    const kb = box(2.2, 0.1, 0.8, basic('#263252'));
    kb.position.set(0, 2.03, 2.1);
    deskGrp.add(kb);
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.42, 16), std('#c9d3f5', { metal: 0.2, rough: 0.5 }));
    mug.position.set(2.6, 2.2, 1.9);
    deskGrp.add(mug);
  }
  const martGlow = glowSprite(CO.cyan, 0.16, 18);
  martGlow.position.set(0, 5.5, -0.4);
  deskGrp.add(martGlow);
  let martKey = '';

  function setMarketing(arg) {
    const key = [Math.round(arg.hours * 8), Math.round((arg.flat || 0) * 10), Math.round((arg.nobar || 0) * 10), arg.replies | 0].join('|');
    if (key === martKey) return;
    martKey = key;
    martSurf.redraw(arg);
  }

  /* ───────────────────────── the graveyard of features ───────────────────────── */

  const graveyard = new THREE.Group();
  scene.add(graveyard);
  const GRAVE_LABELS = ['dark mode', 'animated charts', '17 toggles', 'page transitions', 'team permissions', '3D cards', 'pricing page v4', 'custom cursor', 'command palette', 'push notifications', 'AI chatbot', 'multi-language', 'onboarding tour', 'glassmorphism', 'streak counter'];
  let graveLabelSurfs = null;
  {
    const slabMat = std('#0e1529', { metal: 0.55, rough: 0.55 });
    let idx = 0;
    for (let c = 0; c < 3; c++) {
      for (let r = 0; r < 5; r++) {
        const g = new THREE.Group();
        const h = 2.1 + ((c * 5 + r) % 4) * 0.42;
        const slab = rbox(1.5, h, 0.42, 0.14, slabMat);
        slab.position.y = h / 2;
        g.add(slab);
        const mound = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.3, 0.16, 24), std('#080d19', { metal: 0.4, rough: 0.7 }));
        mound.position.y = 0.08;
        g.add(mound);
        // label plate (texture attached lazily once fonts are ready)
        const holder = new THREE.Mesh(new THREE.PlaneGeometry(1.34, 0.34), new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false, depthWrite: false, opacity: 0.92 }));
        holder.position.set(0, h * 0.62, 0.24);
        g.add(holder);
        g.position.set(-21.5 + c * 3.8 + rr(-0.3, 0.3), 0, -9.6 + r * 4.8 + rr(-0.4, 0.4));
        g.rotation.y = 0.5 + rr(-0.12, 0.12);
        graveyard.add(g);
        g.userData = { holder, idx: idx++, h };
      }
    }
  }
  function ensureGraveLabels() {
    if (graveLabelSurfs) return;
    graveLabelSurfs = GRAVE_LABELS.map((s) => labelSurface(s, '#b9c5ee'));
    for (const g of graveyard.children) {
      const s = graveLabelSurfs[g.userData.idx % graveLabelSurfs.length];
      g.userData.holder.material.map = s.texture;
      g.userData.holder.material.needsUpdate = true;
    }
  }

  /* ───────────────────────── five platforms + the buyers' platform ───────────────────────── */

  const platforms = [];
  const PLAT_LABELS = ['LINKEDIN', 'X', 'REDDIT', 'COLD EMAIL', 'SEO BLOGS'];
  for (let i = 0; i < 5; i++) {
    const g = new THREE.Group();
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.3, 0.36, 40), std('#0e162c', { metal: 0.8, rough: 0.35 }));
    g.add(disc);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(2.52, 0.055, 8, 64), addBasic(CO.cobaltHi, { opacity: 0.85 }));
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.2;
    g.add(rim);
    const under = glowSprite(CO.cobalt, 0.28, 7.5);
    under.position.y = -0.6;
    g.add(under);
    const lab = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.05), new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false, depthWrite: false }));
    lab.position.set(0, 1.8, 0);
    g.add(lab);
    g.userData = { lab, rim };
    scene.add(g);
    platforms.push(g);
  }
  const community = new THREE.Group();
  {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 2.8, 0.42, 48), std('#1a1408', { metal: 0.8, rough: 0.3, emissive: CO.gold, ei: 0.12 }));
    community.add(disc);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(3.12, 0.07, 8, 72), addBasic(CO.gold, { opacity: 0.95 }));
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.24;
    community.add(rim);
    const under = glowSprite(CO.gold, 0.4, 10);
    under.position.y = -0.7;
    community.add(under);
    const lab = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.9), new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false, depthWrite: false }));
    lab.position.set(0, 1.7, 0);
    community.add(lab);
    community.userData = { lab };
    scene.add(community);
  }
  const beam = new THREE.Mesh(new THREE.ConeGeometry(4.8, 22, 40, 1, true), addBasic(CO.gold, { opacity: 0.05, side: THREE.DoubleSide }));
  beam.position.set(0, 6.6 + 11, 0);
  scene.add(beam);

  /* ───────────────────────── the glass funnel ───────────────────────── */

  const funnelGrp = new THREE.Group();
  scene.add(funnelGrp);
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#3d63c8',
    metalness: 0.9,
    roughness: 0.12,
    transparent: true,
    opacity: 0.2,
    side: THREE.DoubleSide,
    envMapIntensity: 1.4,
    depthWrite: false,
  });
  {
    const pts = [
      new THREE.Vector2(FUN_RT, FUN_TOP),
      new THREE.Vector2(7.2, 21.0),
      new THREE.Vector2(4.6, 18.9),
      new THREE.Vector2(2.9, 16.9),
      new THREE.Vector2(1.7, 15.2),
      new THREE.Vector2(1.2, FUN_BOT),
    ];
    const lathe = new THREE.Mesh(new THREE.LatheGeometry(pts, 72), glassMat);
    lathe.renderOrder = 1;
    funnelGrp.add(lathe);
    for (const [r, y] of [
      [FUN_RT, FUN_TOP],
      [6.0, 19.8],
      [3.4, 17.4],
      [1.5, FUN_BOT],
    ]) {
      const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.06, 8, 110), addBasic(CO.cobaltHi, { opacity: 0.8 }));
      t.rotation.x = Math.PI / 2;
      t.position.y = y;
      funnelGrp.add(t);
    }
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 3.1, 32, 1, true), glassMat);
    neck.position.y = 13.05;
    funnelGrp.add(neck);
    const spoutRing = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.05, 8, 48), addBasic(CO.gold, { opacity: 0.85 }));
    spoutRing.rotation.x = Math.PI / 2;
    spoutRing.position.y = 11.5;
    funnelGrp.add(spoutRing);
    // rim spokes so the top reads as a funnel mouth
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      const spoke = box(FUN_RT - 0.6, 0.05, 0.08, addBasic(CO.cobaltHi, { opacity: 0.35 }));
      spoke.position.set(Math.cos(a) * (FUN_RT - 0.4) / 2 + Math.cos(a) * 0.3, FUN_TOP, Math.sin(a) * (FUN_RT - 0.4) / 2 + Math.sin(a) * 0.3);
      spoke.rotation.y = -a;
      spoke.scale.x = 1.0;
      funnelGrp.add(spoke);
    }
  }
  const leakPorts = [];
  for (let k = 0; k < 4; k++) {
    const L = LEAKS[k];
    const dir = new THREE.Vector3(Math.cos(L.ang), -0.36, Math.sin(L.ang)).normalize();
    const base = new THREE.Vector3(Math.cos(L.ang) * funR(L.y) * 0.92, L.y, Math.sin(L.ang) * funR(L.y) * 0.92);
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 2.7, 14, 1, true), std('#1a2444', { metal: 0.85, rough: 0.3 }));
    pipe.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    pipe.position.copy(base).addScaledVector(dir, 1.35);
    funnelGrp.add(pipe);
    const tip = base.clone().addScaledVector(dir, 2.75);
    const glow = glowSprite(CO.red, 0, 4.6);
    glow.position.copy(tip);
    funnelGrp.add(glow);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.07, 8, 24), addBasic(CO.red, { opacity: 0 }));
    collar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
    collar.position.copy(tip);
    funnelGrp.add(collar);
    leakPorts.push({ base, tip, dir, glow, collar, yExit: L.y - 0.1 });
  }
  const scanMesh = new THREE.Mesh(new THREE.TorusGeometry(1, 0.1, 8, 96), addBasic(CO.gold, { opacity: 0 }));
  scanMesh.rotation.x = Math.PI / 2;
  funnelGrp.add(scanMesh);

  // pellets (traffic) streaming through the funnel
  const dopeHalo = ringSprite(CO.gold, 4);
  scene.add(dopeHalo);
  const PELLET_N = 64;
  const pellets = [];
  {
    const geo = new THREE.SphereGeometry(0.19, 10, 8);
    for (let i = 0; i < PELLET_N; i++) {
      const m = basic(i % 5 === 4 ? '#ffd27a' : i % 3 === 0 ? CO.mint : CO.cyan);
      const s = new THREE.Mesh(geo, m);
      s.visible = false;
      scene.add(s);
      pellets.push(s);
    }
  }
  const pelletSeed = (i) => {
    const x = Math.sin(i * 127.1 + 3.7) * 43758.5453;
    return x - Math.floor(x);
  };
  /** emit stream config: {start, every, slow, hot} */
  function updatePellets(t, emit) {
    for (let i = 0; i < PELLET_N; i++) {
      const p = pellets[i];
      const birth = emit.start + i * emit.every;
      const dt = t - birth;
      const fate = i % 5 === 4 ? 4 : i % 4;
      const ang0 = pelletSeed(i) * TAU;
      const fall = emit.fall || 2.6;
      const s = dt / fall;
      let alpha = 1;
      let x = 0;
      let y = 0;
      let z = 0;
      let vis = true;
      if (dt < 0) vis = false;
      if (vis && s < 1) {
        const yExit = fate === 4 ? FUN_BOT - 0.1 : leakPorts[fate].yExit;
        y = lerp(FUN_TOP + 0.3, yExit, Math.pow(s, 0.92));
        const r = funR(y) * 0.78;
        const ang = ang0 + s * 2.3;
        x = Math.cos(ang) * r;
        z = Math.sin(ang) * r;
      } else if (vis) {
        const lt = leakPorts[fate === 4 ? 0 : fate];
        if (fate !== 4) {
          const u = (dt - fall) / 0.55;
          if (u > 1.25) vis = false;
          else {
            const b = lt.base.clone().addScaledVector(lt.dir, 1.2 + u * 2.6);
            x = b.x;
            y = b.y - 1.3 * u * u;
            z = b.z;
            alpha = 1 - Math.max(0, (u - 0.7) / 0.55);
          }
        } else {
          // slips through the spout and lands on the island (the paid few)
          const u = (dt - fall) / 1.9;
          if (u > 1) vis = false;
          else if (u < 0.45) {
            y = lerp(FUN_BOT - 0.1, 11.4, u / 0.45);
            x = Math.cos(ang0) * 0.4;
            z = Math.sin(ang0) * 0.4;
          } else {
            const w = (u - 0.45) / 0.55;
            y = lerp(11.4, 0.35, w * w);
            x = lerp(Math.cos(ang0) * 0.4, Math.cos(ang0) * 1.6, w);
            z = lerp(Math.sin(ang0) * 0.4, Math.sin(ang0) * 1.6, w);
            alpha = 1 - Math.max(0, (w - 0.8) / 0.2);
          }
        }
      }
      p.visible = vis;
      if (vis) {
        p.position.set(x, y, z);
        p.material.opacity = alpha;
        p.material.transparent = alpha < 0.999;
        p.scale.setScalar(emit.size || 1);
      }
    }
  }

  /* ───────────────────────── the atai console ───────────────────────── */

  const consoleGrp = new THREE.Group();
  scene.add(consoleGrp);
  const consoleSurf = surface(1600, 900, WUI.drawConsole);
  const consoleMesh = planeWith(consoleSurf, 8.0, 4.5);
  consoleMesh.position.set(0, 6.0, 0.5);
  consoleMesh.rotation.x = -0.08;
  consoleGrp.add(consoleMesh);
  {
    const hex = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.9, 0.55, 6), std('#131c36', { metal: 0.85, rough: 0.3 }));
    hex.position.y = 0.28;
    consoleGrp.add(hex);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(2.72, 0.06, 8, 6), addBasic(CO.gold, { opacity: 0.9 }));
    halo.rotation.x = Math.PI / 2;
    halo.rotation.z = Math.PI / 6;
    halo.position.y = 0.58;
    consoleGrp.add(halo);
    const baseGlow = glowSprite(CO.gold, 0.3, 9);
    baseGlow.position.y = 0.7;
    consoleGrp.add(baseGlow);
    for (const sx of [-1, 1]) {
      const post = box(0.1, 3.6, 0.1, addBasic(CO.cobaltHi, { opacity: 0.5 }));
      post.position.set(sx * 3.6, 3.1, 0.4);
      consoleGrp.add(post);
    }
    const topLine = box(7.4, 0.06, 0.06, addBasic(CO.cobaltHi, { opacity: 0.55 }));
    topLine.position.set(0, 4.9, 0.45);
    consoleGrp.add(topLine);
  }
  let consoleKey = '';
  function setConsole(arg) {
    const key = [arg.mode, Math.round((arg.k || 0) * 12), Math.round((arg.sub || 0) * 12), (arg.checks || []).map((c) => Math.round(c * 10)).join(','), Math.floor((arg.t || 1) * 0)].join('|');
    if (key === consoleKey) return;
    consoleKey = key;
    consoleSurf.redraw(arg);
  }

  /* ───────────────────────── workspace ring panels ───────────────────────── */

  const WS_DEFS = [
    { title: 'HONEST ASSESSMENT', kind: 'assess' },
    { title: 'ANALYTICS', kind: 'analytics' },
    { title: 'CUSTOMERS + PAYMENTS', kind: 'revenue' },
    { title: 'AI MARKETING', kind: 'marketing' },
    { title: 'AI OPS', kind: 'ops' },
  ];
  const wsPanels = WS_DEFS.map((d) => {
    const surf = surface(960, 600, WUI.drawPanel);
    const mesh = planeWith(surf, 3.5, 2.19);
    const grp = new THREE.Group();
    const back = box(3.72, 2.4, 0.1, std('#0c1328', { metal: 0.8, rough: 0.35 }));
    back.position.z = -0.08;
    grp.add(back);
    grp.add(mesh);
    const under = glowSprite(CO.cobalt, 0.25, 4.6);
    under.position.y = -1.5;
    grp.add(under);
    const pedestalBit = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.62, 0.3, 6), std('#101931', { metal: 0.85, rough: 0.3 }));
    pedestalBit.position.y = -1.65;
    grp.add(pedestalBit);
    scene.add(grp);
    return { grp, mesh, surf, key: '', def: d };
  });
  const wsRing = new THREE.Mesh(new THREE.TorusGeometry(8.6, 0.07, 8, 140), addBasic(CO.gold, { opacity: 0 }));
  wsRing.rotation.x = Math.PI / 2;
  wsRing.position.y = 0.08;
  scene.add(wsRing);

  /* ───────────────────────── satellites, builder chips, far places ───────────────────────── */

  const satGeo = new THREE.SphereGeometry(0.26, 12, 10);
  const satellites = [0, 1, 2].map(() => {
    const m = new THREE.Mesh(satGeo, basic(CO.cobaltHi));
    scene.add(m);
    return m;
  });

  const builders = [0, 1, 2, 3].map(() => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.85), new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false, depthWrite: false }));
    scene.add(m);
    return m;
  });
  let builderSurfs = null;
  const BUILDER_NAMES = ['LOVABLE', 'CURSOR', 'BOLT', 'CLAUDE CODE'];

  const farBiz = new THREE.Group();
  {
    const beacon = glowSprite(CO.gold, 0.85, 9);
    beacon.position.set(FAR_BIZ.x, 2.6, FAR_BIZ.z);
    farBiz.add(beacon);
    const pill = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 3.2, 8), addBasic(CO.gold, { opacity: 0.7 }));
    pill.position.set(FAR_BIZ.x, 1.6, FAR_BIZ.z);
    farBiz.add(pill);
    const light = new THREE.PointLight(CO.gold, 260, 0, 2);
    light.position.set(FAR_BIZ.x, 3, FAR_BIZ.z);
    farBiz.add(light);
  }
  scene.add(farBiz);
  const farDashes = [];
  for (let i = 0; i < 12; i++) {
    const d = box(1.1, 0.05, 0.34, addBasic(CO.gold, { opacity: 0.6 }));
    d.visible = false;
    scene.add(d);
    farDashes.push(d);
  }

  const peopleGrp = new THREE.Group();
  {
    const glow = glowSprite(CO.gold, 0.9, 11);
    glow.position.set(FAR_PEOPLE.x, 3.2, FAR_PEOPLE.z);
    peopleGrp.add(glow);
    const light = new THREE.PointLight(CO.gold, 320, 0, 2);
    light.position.set(FAR_PEOPLE.x, 3.4, FAR_PEOPLE.z);
    peopleGrp.add(light);
    for (let i = 0; i < 5; i++) {
      const p = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 1.0, 4, 10), basic(i % 2 ? CO.gold : CO.ink));
      const a = (i / 5) * 1.6 - 0.8;
      p.position.set(FAR_PEOPLE.x + Math.sin(a) * 2.6, 0.85, FAR_PEOPLE.z + Math.cos(a) * 1.1 - 0.5);
      peopleGrp.add(p);
    }
  }
  scene.add(peopleGrp);
  const forkDir = new THREE.Vector3(FAR_PEOPLE.x, 0, FAR_PEOPLE.z).normalize();
  const forkLen = Math.hypot(FAR_PEOPLE.x, FAR_PEOPLE.z);
  const forkStrip = new THREE.Mesh(new THREE.PlaneGeometry(1.9, forkLen - 3), addBasic(CO.gold, { opacity: 0.3 }));
  forkStrip.rotation.x = -Math.PI / 2;
  forkStrip.position.set((forkDir.x * (forkLen + 3)) / 2, 0.06, (forkDir.z * (forkLen + 3)) / 2);
  forkStrip.rotation.z = -Math.atan2(forkDir.x, forkDir.z) + Math.PI;
  scene.add(forkStrip);
  const forkDots = [];
  for (let i = 0; i < 8; i++) {
    const d = box(0.5, 0.06, 0.5, basic(CO.gold, { transparent: true, opacity: 0.9 }));
    d.rotation.y = Math.PI / 4;
    scene.add(d);
    forkDots.push(d);
  }

  /* ───────────────────────── the token, feature cubes, prompt bits ───────────────────────── */

  const token = new THREE.Group();
  {
    const body = rbox(1.5, 0.7, 0.92, 0.18, std(CO.gold, { metal: 0.5, rough: 0.25, emissive: CO.gold, ei: 0.75 }));
    token.add(body);
    const visor = box(0.4, 0.32, 0.94, basic('#0a1020'));
    visor.position.set(0.36, 0.08, 0);
    token.add(visor);
    const glow = glowSprite(CO.gold, 0.5, 3.6);
    glow.position.y = -0.2;
    token.add(glow);
  }
  scene.add(token);

  const STACK_MATS = [std(CO.cobalt, { metal: 0.5, rough: 0.28, emissive: CO.cobalt, ei: 0.55 }), std('#ffb43c', { metal: 0.5, rough: 0.28, emissive: CO.gold, ei: 0.55 }), std('#1ea8c4', { metal: 0.5, rough: 0.28, emissive: CO.cyan, ei: 0.5 }), std('#1f9c74', { metal: 0.5, rough: 0.28, emissive: CO.mint, ei: 0.5 })];
  const featCubes = [];
  for (let i = 0; i < 8; i++) {
    const m = rbox(1.4, 1.4, 1.4, 0.2, STACK_MATS[i % 4].clone());
    m.visible = false;
    scene.add(m);
    featCubes.push(m);
  }
  const promptBits = [0, 1, 2, 3].map(() => {
    const m = box(1.5, 0.16, 0.16, addBasic(CO.cobaltHi, { opacity: 0.9 }));
    m.visible = false;
    scene.add(m);
    return m;
  });

  /* ───────────────────────── plates (pill labels) ───────────────────────── */

  const PLATES = [];
  let plateN = 0;
  function ensurePlate(i) {
    while (PLATES.length <= i) {
      const s = surface(1024, 256, WUI.drawTag);
      const m = planeWith(s, 3.6, 0.9);
      m.visible = false;
      m.renderOrder = 6;
      scene.add(m);
      PLATES.push({ surf: s, mesh: m, key: '' });
    }
    return PLATES[i];
  }
  function plate(text, x, y, z, o = {}) {
    const { tone = 'cobalt', sub = '', k = 1, scale = 1, face = true } = o;
    if (k <= 0.02) return null;
    const p = ensurePlate(plateN++);
    const key = `${text}|${sub}|${tone}`;
    if (p.key !== key) {
      p.key = key;
      p.surf.redraw({ text, sub, tone, k: 1 });
    }
    p.mesh.visible = true;
    p.mesh.position.set(x, y, z);
    p.mesh.scale.setScalar(scale * (0.84 + 0.16 * ease.outBack(sat(k))));
    p.mesh.material.opacity = sat(k);
    if (face) p.mesh.lookAt(camera.position);
    return p.mesh;
  }

  /* ───────────────────────── sparks + rings ───────────────────────── */

  const SPARK_N = 150;
  const sparks = [];
  for (let i = 0; i < SPARK_N; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, opacity: 0 }));
    s.visible = false;
    scene.add(s);
    sparks.push({ s, t0: -99, p: new THREE.Vector3(), v: new THREE.Vector3(), life: 0.8, size: 0.5, col: new THREE.Color() });
  }
  let sparkIdx = 0;
  function burst(t0, p, o = {}) {
    const { n = 14, color = CO.gold, speed = 4.2, up = 2.6, life = 0.8, size = 0.55, spread = 0.4 } = o;
    const col = new THREE.Color(color);
    for (let i = 0; i < n; i++) {
      const sp = sparks[sparkIdx++ % SPARK_N];
      const a = rr(0, TAU);
      const r = rr(0.2, 1) * spread;
      sp.t0 = t0 + rr(0, 0.05);
      sp.p.set(p[0] + Math.cos(a) * r, p[1] + rr(-0.2, 0.3), p[2] + Math.sin(a) * r);
      sp.v.set(Math.cos(a) * rr(0.4, 1) * speed, rr(0.3, 1) * up, Math.sin(a) * rr(0.4, 1) * speed);
      sp.life = life * rr(0.7, 1.2);
      sp.size = size * rr(0.7, 1.3);
      sp.col.copy(col);
      sp.s.material.color.copy(col);
    }
  }
  function updateSparks(t) {
    for (const sp of sparks) {
      const dt = t - sp.t0;
      if (dt < 0 || dt > sp.life) {
        sp.s.visible = false;
        continue;
      }
      sp.s.visible = true;
      sp.s.position.set(sp.p.x + sp.v.x * dt, sp.p.y + sp.v.y * dt - 3.4 * dt * dt, sp.p.z + sp.v.z * dt);
      const k = 1 - dt / sp.life;
      sp.s.material.opacity = k * k;
      const sc = sp.size * (0.7 + 0.8 * dt * 2);
      sp.s.scale.set(sc, sc, 1);
    }
  }

  const RING_N = 14;
  const rings = [];
  for (let i = 0; i < RING_N; i++) {
    const s = ringSprite('#ffb43c', 4);
    s.visible = false;
    scene.add(s);
    rings.push({ s, at: -99, x: 0, y: 0, z: 0, size: 4, life: 0.7, on: false });
  }
  let ringIdx = 0;
  function ringPulse(at, x, y, z, o = {}) {
    const r = rings[ringIdx++ % RING_N];
    r.at = at;
    r.x = x;
    r.y = y;
    r.z = z;
    r.size = o.size || 4;
    r.life = o.life || 0.7;
    r.s.material.color.set(o.color || CO.gold);
    r.on = true;
    r.s.rotation.z = o.rot || 0;
  }
  function updateRings(t) {
    for (const r of rings) {
      if (!r.on) {
        r.s.visible = false;
        continue;
      }
      const k = (t - r.at) / r.life;
      if (k < 0 || k > 1) {
        r.s.visible = false;
        continue;
      }
      r.s.visible = true;
      r.s.position.set(r.x, r.y, r.z);
      const sc = r.size * (0.3 + 0.9 * ease.outCubic(k));
      r.s.scale.set(sc, sc, 1);
      r.s.material.opacity = Math.pow(1 - k, 1.5);
    }
  }
  let ringPulsesThisFrame = [];
  function ringAt(at, x, y, z, o) {
    ringPulsesThisFrame.push([at, x, y, z, o]);
  }

  /* ───────────────────────── dust orbs ───────────────────────── */

  const dust = [];
  for (let i = 0; i < 34; i++) {
    const s = glowSprite(i % 3 === 0 ? CO.gold : CO.cobaltHi, 0.35, rr(0.35, 0.8));
    const a = rr(0, TAU);
    const r = rr(13, 30);
    s.userData = { a, r, y: rr(1.5, 15), sp: rr(0.01, 0.04), ph: rr(0, TAU) };
    scene.add(s);
    dust.push(s);
  }
  function updateDust(t) {
    for (const d of dust) {
      const u = d.userData;
      const a = u.a + t * u.sp;
      d.position.set(Math.cos(a) * u.r, u.y + Math.sin(t * 0.4 + u.ph) * 0.8, Math.sin(a) * u.r);
    }
  }

  /* ───────────────────────── camera helper ───────────────────────── */

  function camKeys(t, keys) {
    let i = 0;
    while (i < keys.length - 2 && t >= keys[i + 1][0]) i++;
    const a = keys[i];
    const b = keys[Math.min(keys.length - 1, i + 1)];
    const k = b[0] > a[0] ? ease.inOutCubic(sat((t - a[0]) / (b[0] - a[0]))) : 1;
    camera.position.set(lerp(a[1][0], b[1][0], k), lerp(a[1][1], b[1][1], k), lerp(a[1][2], b[1][2], k));
    lookTarget.set(lerp(a[2][0], b[2][0], k), lerp(a[2][1], b[2][1], k), lerp(a[2][2], b[2][2], k));
    camera.lookAt(lookTarget);
  }

  /* ───────────────────────── safe-frame camera fit ─────────────────────────
     Same pass as video 5. Every shot names what the viewer has to see as
     weighted groups of boxes — world AABBs [x0,x1,y0,y1,z0,z1] or plates that
     face the camera { p, hw, hh } — and fitShot() dollies the camera back
     along its own view axis (never sideways, never closer, never re-aimed)
     just far enough for every corner to sit inside the safe rect, clear of
     the frame edges and the player chrome. Group weights ramp with each
     plate pop-in, so the push-back stays smooth and a frame remains a pure
     function of t. */

  const SAFE_X = 0.88;
  const SAFE_Y = 0.7;
  const _fwd = new THREE.Vector3();
  const _rgt = new THREE.Vector3();
  const _upv = new THREE.Vector3();
  const _rel = new THREE.Vector3();
  const _box3 = new THREE.Box3();

  function frameFit(groups) {
    camera.updateMatrixWorld();
    camera.getWorldDirection(_fwd);
    _rgt.crossVectors(_fwd, camera.up).normalize();
    _upv.crossVectors(_rgt, _fwd).normalize();
    const tanY = Math.tan((camera.fov * Math.PI) / 360);
    const tanX = tanY * camera.aspect;
    const { x: cx, y: cy, z: cz } = camera.position;
    let acc = 0;
    let wsum = 0;
    for (const [w, boxes] of groups) {
      if (w <= 0.001) continue;
      let back = 0;
      for (const bx of boxes) {
        if (bx.p) {
          for (let i = 0; i < 4; i++) {
            _rel.set(bx.p[0] - cx, bx.p[1] - cy, bx.p[2] - cz)
              .addScaledVector(_rgt, i & 1 ? bx.hw : -bx.hw)
              .addScaledVector(_upv, i & 2 ? bx.hh : -bx.hh);
            const depth = _rel.dot(_fwd);
            const need = Math.max(Math.abs(_rel.dot(_rgt)) / (tanX * SAFE_X), Math.abs(_rel.dot(_upv)) / (tanY * SAFE_Y));
            if (need - depth > back) back = need - depth;
          }
          continue;
        }
        for (let i = 0; i < 8; i++) {
          _rel.set((i & 1 ? bx[1] : bx[0]) - cx, (i & 2 ? bx[3] : bx[2]) - cy, (i & 4 ? bx[5] : bx[4]) - cz);
          const depth = _rel.dot(_fwd);
          const need = Math.max(Math.abs(_rel.dot(_rgt)) / (tanX * SAFE_X), Math.abs(_rel.dot(_upv)) / (tanY * SAFE_Y));
          if (need - depth > back) back = need - depth;
        }
      }
      // the farthest any requested group needs; the weight ramps it in smoothly
      const needBack = w * Math.min(45, Math.max(0, back));
      if (needBack > acc) acc = needBack;
      wsum += w;
    }
    if (wsum > 0 && acc > 0.001) camera.position.addScaledVector(_fwd, -acc);
  }

  // bounding box of the visible meshes under an object — glow sprites and
  // other billboards are skipped so a soft light halo never drags the frame
  const _bxTmp = new THREE.Box3();
  function boxOf(o) {
    _box3.makeEmpty();
    const visit = (n) => {
      if (!n.visible) return;
      if (n.isMesh) {
        _bxTmp.setFromObject(n);
        _box3.union(_bxTmp);
      }
      for (const c of n.children) visit(c);
    };
    visit(o);
    return [_box3.min.x, _box3.max.x, _box3.min.y, _box3.max.y, _box3.min.z, _box3.max.z];
  }
  const union = (objs) => {
    let b = null;
    for (const o of objs) {
      if (!o.visible) continue;
      const wb = boxOf(o);
      if (!Number.isFinite(wb[0])) continue;
      b = b
        ? [Math.min(b[0], wb[0]), Math.max(b[1], wb[1]), Math.min(b[2], wb[2]), Math.max(b[3], wb[3]), Math.min(b[4], wb[4]), Math.max(b[5], wb[5])]
        : wb;
    }
    return b;
  };
  // a plate() chip is a 3.6 × 0.9 plane scaled by `scale` and turned to face the camera
  const pl = (x, y, z, scale = 1) => ({ p: [x, y, z], hw: 1.78 * scale, hh: 0.45 * scale });
  const PED = [-2.7, 2.7, 0, 0.95, -2.7, 2.7];

  function fitShot(shot, t, beat) {
    scene.updateMatrixWorld(true);
    const cube = boxOf(appCube);
    const g = [];
    switch (shot) {
      case 'hook':
        g.push([1, [cube, PED]], [span(t, 3.64, 4.14), [pl(0, 4.35, 0.6, 0.95)]]);
        break;
      case 'sunday': {
        g.push([1, [cube, PED]]);
        const toolOut = 1 - span(t, 11.3, 11.9);
        for (const [at, x, y, z] of [[7.18, -4.0, 3.9, 2.72], [8.48, 0.2, 5.1, 1.6], [9.22, 4.0, 3.9, 0.48]]) {
          g.push([span(t, at, at + 0.4) * toolOut, [pl(x, y, z, 0.82)]]);
        }
        for (const [at, x, y, z] of [[14.54, -4.5, 3.2, 1.6], [15.16, -1.6, 5.1, 1.2], [16.66, 1.7, 5.1, 1.2], [17.1, 4.4, 3.4, 1.9]]) {
          g.push([span(t, at, at + 0.4), [pl(x, y, z, 0.78)]]);
        }
        break;
      }
      case 'billboard':
        g.push([1, [[-8.6, 8.6, 5.1, 14.3, -17.4, -16.6]]], [0.45, [cube]]);
        break;
      case 'loop': {
        const k = span(t, 40.3, 46.9);
        const top = CUBE_Y + 1.2 + 7.4 * 1.45 * k;
        g.push([1, [cube, [-1.05, 1.05, CUBE_Y, top, -1.05, 1.05]]]);
        break;
      }
      case 'arcade': {
        g.push([1, [boxOf(pylon), pl(PYLON_POS.x, 8.5, PYLON_POS.z + 0.6, 0.95)]]);
        const toolOut = 1 - span(t, 75.4, 76.0);
        for (const [at, ox, oy] of [[71.6, -3.4, 6.6], [72.38, 3.3, 6.2], [72.9, 0.0, 7.6]]) {
          g.push([span(t, at, at + 0.4) * toolOut, [pl(PYLON_POS.x + ox, oy, PYLON_POS.z + 2.0, 0.66)]]);
        }
        g.push([span(t, 81.9, 82.4), [pl(PYLON_POS.x - 0.2, 9.9, PYLON_POS.z + 1.0, 1.05)]]);
        break;
      }
      case 'flatline':
        g.push([1, [boxOf(deskGrp), boxOf(pylon)]]);
        break;
      case 'graveyard':
        g.push([1, [boxOf(graveyard)]], [span(t, 114.2, 114.8), [pl(-15.2, 6.6, -8.0, 2.5)]]);
        break;
      case 'flip': {
        g.push([1, [cube, PED]]);
        const plat = union(platforms);
        if (plat) g.push([1, [plat]]);
        if (community.visible) g.push([1, [boxOf(community)]]);
        for (const [at, x, y, z] of [[175.72, -4.6, 10.4, 1.8], [177.28, 0.3, 11.6, 1.4], [178.22, 4.7, 10.4, 1.8]]) {
          g.push([span(t, at, at + 0.4), [pl(x, y, z, 0.72)]]);
        }
        break;
      }
      case 'funnel': {
        g.push([1, [boxOf(funnelGrp)]]);
        for (const [x, y, z, sc] of [[-11.4, 22.4, 1.2, 0.9], [-(funR(19.8) + 2.4), 20.0, 1.2, 0.7], [-(funR(17.4) + 2.4), 17.6, 1.2, 0.7], [-(funR(12.6) + 2.4), 12.8, 1.2, 0.6]]) {
          g.push([0.95, [pl(x, y, z, sc)]]);
        }
        for (const [at, x, y, sc] of [[219.6, -6.6, 24.4, 0.8], [223.94, -0.3, 25.3, 0.8], [224.88, 6.2, 24.4, 0.8]]) {
          g.push([span(t, at, at + 0.4), [pl(x, y, 2.6, sc)]]);
        }
        leakPorts.forEach((p, k) => {
          const at = 227.66 + k * 0.22;
          g.push([smooth(at, at + 0.35, t), [pl(p.tip.x * 1.25, p.tip.y + 0.5, p.tip.z * 1.25 + 0.6, 0.62)]]);
        });
        g.push([span(t, 227.66, 228.2), [pl(0, 25.2, 1.6, 1.1)]], [span(t, 229.9, 230.4), [pl(0, 11.4, 6.4, 1.0)]]);
        break;
      }
      case 'dropoff': {
        g.push([1, [boxOf(funnelGrp)]]);
        const tip = leakPorts[2].tip;
        g.push([1, [pl(tip.x * 1.22, tip.y + 1.2, tip.z * 1.22 + 0.4, 0.8)]], [span(t, 273.8, 274.3), [pl(tip.x * 1.05, tip.y + 3.4, tip.z * 1.05 + 1.2, 1.0)]]);
        const crate = featCubes[7];
        if (crate.visible) {
          const cp = crate.position;
          g.push([0.9, [boxOf(crate), pl(cp.x + 0.2, cp.y + 1.9, cp.z + 0.2, 0.78)]]);
        }
        break;
      }
      case 'live': {
        g.push([1, [cube]]);
        for (const [at, ph] of [[322.32, 0.0], [323.02, 2.1], [324.02, 4.2]]) {
          const a = ph + (t - beat.t0) * 0.75;
          g.push([span(t, at, at + 0.4), [pl(Math.cos(a) * 5.2, 6.1, Math.sin(a) * 5.2, 0.72)]]);
        }
        const fling = ease.inCubic(span(t, 325.34, 326.6));
        builders.forEach((b, i) => {
          if (!b.visible) return;
          const a = -1.35 + i * 0.9 + 0.2;
          const r = lerp(7.4, 21, fling);
          g.push([b.material.opacity, [pl(Math.sin(a) * r, lerp(2.6, 4.6, fling), Math.cos(a) * r, 0.76 * (1 - fling * 0.7))]]);
        });
        break;
      }
      case 'console': {
        g.push([1, [boxOf(consoleGrp), cube, PED]]);
        g.push([span(t, 345.12, 345.7), [pl(0, 9.4, 0.8, 1.2)]]);
        for (const [at, x] of [[349.68, -3.6], [350.5, 3.6]]) g.push([span(t, at, at + 0.4), [pl(x, 6.6, 1.6, 0.8)]]);
        BUILDER_NAMES.forEach((name, i) => {
          const at = [352.7, 353.7, 354.42, 355.14][i];
          const x = [-5.0, -1.9, 1.9, 5.0][i];
          const y = [2.9, 2.0, 2.0, 2.9][i];
          g.push([span(t, at, at + 0.4), [pl(x, y, 2.9, 0.6)]]);
        });
        break;
      }
      case 'workspace': {
        g.push([1, [boxOf(consoleGrp)]]);
        const pan = union(wsPanels.map((w) => w.grp));
        if (pan) g.push([1, [pan]]);
        g.push([span(t, 367.44, 367.9), [pl(0, 10.2, 1.6, 1.3)]]);
        break;
      }
      case 'fork': {
        g.push([1, [cube, PED, [-8.6, 8.6, 5.1, 14.3, -17.4, -16.6]]]);
        g.push([0.7, [boxOf(peopleGrp)]], [span(t, 399.9, 400.5), [pl(FAR_PEOPLE.x, 6.4, FAR_PEOPLE.z + 2, 2.4)]]);
        break;
      }
    }
    frameFit(g);
  }

  /* ───────────────────────── reset ───────────────────────── */

  function resetSet() {
    plateN = 0;
    ringPulsesThisFrame = [];
    for (const p of PLATES) p.mesh.visible = false;
    for (const r of rings) r.on = false;
    for (const sp of sparks) {
      sp.t0 = -99;
      sp.s.visible = false;
    }
    ring.visible = true;
    grid.visible = true;
    pedestal.visible = true;
    pedRing.visible = true;
    appCube.visible = true;
    appCube.position.set(0, CUBE_Y, 0);
    appCube.rotation.set(0, 0, 0);
    appCube.scale.setScalar(1);
    cubeEdges.material.opacity = 0.55;
    cubeMat.emissiveIntensity = 0.9;
    cubeMat.color.set('#ffc45c');
    cubeGlow.visible = true;
    cubeGlow.position.set(0, CUBE_Y, 0);
    cubeGlow.scale.set(5.2, 5.2, 1);
    cubeGlow.material.opacity = 0.4;
    billboard.visible = true;
    billboardGlow.material.opacity = 0.22;
    setBillboard({ mode: 'idle', t: 0 });
    graveyard.visible = false;
    pylon.visible = false;
    pylon.position.copy(PYLON_POS);
    pylon.rotation.set(0, -0.35, 0);
    dopeHalo.position.set(PYLON_POS.x, 11.4, PYLON_POS.z);
    dopeHalo.scale.set(4, 4, 1);
    dopeHalo.material.opacity = 0;
    deskGrp.visible = false;
    platformGroup(false);
    community.visible = false;
    beam.visible = false;
    funnelGrp.visible = false;
    for (const p of pellets) p.visible = false;
    consoleGrp.visible = false;
    for (const w of wsPanels) w.grp.visible = false;
    wsRing.visible = false;
    wsRing.material.opacity = 0;
    for (const s of satellites) s.visible = false;
    for (const b of builders) b.visible = false;
    farBiz.visible = false;
    for (const d of farDashes) d.visible = false;
    peopleGrp.visible = false;
    forkStrip.visible = false;
    for (const d of forkDots) d.visible = false;
    token.visible = false;
    token.rotation.set(0, 0, 0);
    for (const c of featCubes) c.visible = false;
    for (const p of promptBits) p.visible = false;
    centreLight.intensity = 40;
    islandEdge.material.opacity = 0.55;
    ringChevrons.forEach((c) => {
      c.visible = true;
    });
    for (const g of platforms) {
      g.scale.setScalar(1);
      g.visible = false;
    }
  }
  function platformGroup(show) {
    for (const g of platforms) g.visible = show;
  }

  /* ───────────────────────── ring helpers ───────────────────────── */

  function updateRing(t) {
    ringChevrons.forEach((c, i) => {
      const a = (i / 8) * TAU + t * 0.9;
      c.position.set(Math.cos(a) * RING_R, 0.2, Math.sin(a) * RING_R);
      c.rotation.y = -a;
    });
  }
  function tokenAt(t, speed = 0.32, r = RING_R, phase = -0.9) {
    const a = phase + (t - 38.5) * speed;
    return { a, x: Math.cos(a) * r, z: Math.sin(a) * r };
  }
  function placeToken(t, speed = 0.32, bob = 0.07) {
    const p = tokenAt(t, speed);
    token.visible = true;
    token.position.set(p.x, 0.42 + Math.sin(t * 6) * bob, p.z);
    token.rotation.y = -p.a - Math.PI / 2;
  }

  /* ═════════════════════════ SHOTS ═════════════════════════ */

  /* 1 — hook: the app you built in a weekend, glowing in the dark, nobody in it */
  function shotHook(t, beat) {
    ring.visible = false;
    billboard.visible = false;
    grid.material.opacity = 0.03;
    const flick = t > 3.64 ? 0.35 + 0.25 * Math.abs(Math.sin(t * 22)) : 1;
    cubeMat.emissiveIntensity = 0.9 * flick;
    cubeGlow.material.opacity = 0.4 * flick;
    appCube.rotation.y = 0.5 + (t - beat.t0) * 0.32;
    camKeys(t, [
      [beat.t0, [0.9, 0.95, 15.4], [0, 2.2, 0]],
      [beat.t1, [0.2, 1.5, 10.4], [0, 2.6, 0]],
    ]);
    if (t >= 0.55) ringPulse(0.55, 0, 0.55, 0, { size: 9, color: CO.gold, life: 1.1 });
    if (t >= 0.55 && t < 0.64) burst(0.55, [0, 2.05, 0], { n: 16, color: CO.gold, speed: 3.6, up: 3.2 });
    plate('USERS: 0', 0.0, 4.35, 0.6, { tone: 'red', k: span(t, 3.64, 4.15), scale: 0.95 });
    if (t >= 3.64) burst(3.64, [0, 2.05, 0.7], { n: 8, color: CO.red, speed: 2.2, up: 1.4, size: 0.35 });
  }

  /* 2 — Sunday night: prompts fly in, the cube solidifies, four tags pop */
  function shotSunday(t, beat) {
    billboard.visible = false;
    grid.material.opacity = 0.07;
    const k = span(t, beat.t0, beat.t1);
    const ang = lerp(-0.6, 0.42, ease.inOutCubic(k));
    camera.position.set(Math.sin(ang) * 12.8, lerp(4.0, 5.3, k), Math.cos(ang) * 12.8);
    lookTarget.set(0, 2.5, 0);
    camera.lookAt(lookTarget);

    // wireframe → solid
    const solid = smooth(10.3, 13.04, t);
    cubeMat.emissiveIntensity = 0.25 + 0.85 * solid;
    cubeGlow.material.opacity = 0.12 + 0.36 * solid;
    cubeEdges.material.opacity = 0.9 - 0.35 * solid;
    const pop = t >= 13.04 ? 1 + 0.22 * Math.exp(-(t - 13.04) * 6) * Math.cos((t - 13.04) * 14) : 1;
    appCube.scale.setScalar(0.82 + 0.18 * solid + (pop - 1) * 0.5);
    appCube.rotation.y = 0.5 + t * 0.25;
    cubeGlow.position.set(0, CUBE_Y, 0);
    cubeGlow.scale.setScalar(4.2 + 1.6 * solid);

    if (t >= 13.04) {
      ringPulse(13.04, 0, 0.5, 0, { size: 11, color: CO.gold, life: 1.0 });
      burst(13.04, [0, 2.1, 0], { n: 26, color: CO.gold, speed: 5.2, up: 4.6, life: 1.0 });
    }

    // the tools that built it
    const tools = [
      ['LOVABLE', 7.18, -4.0, 3.9, -0.8],
      ['CURSOR', 8.48, 0.2, 5.1, 0.0],
      ['CLAUDE CODE', 9.22, 4.0, 3.9, 0.8],
    ];
    for (const [name, at, x, y, rot] of tools) {
      const kin = span(t, at, at + 0.45);
      const kout = 1 - span(t, 11.3, 11.9);
      if (kin > 0 && kout > 0) {
        const m = plate(name, x, y, 1.6, { tone: 'cobalt', k: kin * kout, scale: 0.82 });
        if (m) {
          m.position.z = 1.6 - rot * 1.4;
        }
        if (t - at < 0.06) burst(at, [x, y, 1.6], { n: 8, color: CO.cobaltHi, speed: 2.6, up: 1.8, size: 0.4 });
      }
    }

    // prompts flying into the cube
    const promptTimes = [10.35, 10.8, 11.25, 11.62];
    promptTimes.forEach((pt, i) => {
      const m = promptBits[i];
      const u = span(t, pt, pt + 0.75);
      m.visible = u > 0 && u < 1;
      if (m.visible) {
        const sx = -2.6 + i * 1.7;
        const e = ease.inCubic(u);
        m.position.set(sx * (1 - e), lerp(3.4, CUBE_Y, e) + Math.sin(u * Math.PI) * 0.6, lerp(8.2, 0.8, e));
        m.rotation.y = 0.4;
        m.material.opacity = 0.9;
        if (u < 0.08) burst(pt, [sx, 3.4, 8.0], { n: 6, color: CO.cobaltHi, speed: 1.6, up: 1.2, size: 0.35 });
      }
    });

    // what's inside the weekend build
    const tags = [
      ['LOG IN', 'auth · works', 14.54, -4.5, 3.2, 1.6],
      ['DATABASE', 'reads · writes', 15.16, -1.6, 5.1, 1.2],
      ['DASHBOARD', 'charts · filters', 16.66, 1.7, 5.1, 1.2],
      ['YOUR-APP.COM', 'deployed to a real domain', 17.1, 4.4, 3.4, 1.9],
    ];
    for (const [name, sub, at, x, y, z] of tags) {
      const kk = span(t, at, at + 0.45);
      if (kk > 0) {
        plate(name, x, y, z, { tone: 'gold', sub, k: kk, scale: 0.78 });
        if (t - at < 0.06) {
          burst(at, [x, y, z], { n: 8, color: CO.gold, speed: 2.4, up: 1.8, size: 0.38 });
          ringPulse(at, x, y, z, { size: 3.2, color: CO.gold, life: 0.55 });
        }
      }
    }
  }

  /* 3 — the billboard: 3 views, 2 bots, and silence */
  function shotBillboard(t, beat) {
    grid.material.opacity = 0.05;
    const views = t < 28.28 ? 0 : Math.min(3, Math.floor((t - 28.28) * 5) + 1);
    const bots = t < 29.48 ? 0 : Math.min(2, Math.floor((t - 29.48) * 4) + 1);
    const dim = smooth(30.2, 30.85, t);
    setBillboard({ mode: 'launch', views, bots, signups: 0, dim, live: smooth(24.9, 25.3, t), domain: smooth(25.1, 25.5, t), t });
    billboardGlow.material.opacity = 0.26 * (1 - dim * 0.7);
    cubeMat.emissiveIntensity = 0.5;
    camera.position.set(lerp(10.6, 5.2, ease.inOutCubic(span(t, beat.t0, beat.t1))), lerp(5.0, 5.9, span(t, beat.t0, beat.t1)), lerp(7.6, 5.2, span(t, beat.t0, beat.t1)));
    lookTarget.set(0, 8.8, -17);
    camera.lookAt(lookTarget);
    ringPulse(24.92, 0, 9.6, -17, { size: 15, color: CO.cobaltHi, life: 0.7 });
    ringPulse(28.28, 0, 9.6, -16.7, { size: 9, color: CO.cobaltHi, life: 0.45 });
    ringPulse(29.48, 0, 9.6, -16.7, { size: 9, color: CO.cyan, life: 0.45 });
    ringPulse(30.54, 0, 9.6, -16.7, { size: 12, color: CO.red, life: 0.8 });
    if (t >= 28.28 && t < 28.37) burst(28.28, [-5, 8, -16.6], { n: 10, color: CO.cobaltHi, speed: 3, up: 2.4, size: 0.45 });
    if (t >= 29.48 && t < 29.57) burst(29.48, [0, 8, -16.6], { n: 10, color: CO.cyan, speed: 3, up: 2.4, size: 0.45 });
    if (t >= 30.54 && t < 30.63) burst(30.54, [5, 8, -16.6], { n: 10, color: CO.red, speed: 2.6, up: 1.6, size: 0.45 });
  }

  /* 4 — building in circles: laps pile up as a tower of features */
  function shotLoop(t, beat) {
    billboard.visible = false;
    grid.material.opacity = 0.08;
    placeToken(t, 0.33);
    const spawns = [40.3, 41.42, 42.86, 43.7, 44.4, 45.08, 46.22];
    spawns.forEach((at, i) => {
      const c = featCubes[i];
      const u = span(t, at, at + 0.8);
      if (u <= 0) return;
      if (u >= 1) {
        c.visible = true;
        c.position.set(0, CUBE_Y + 1.5 + i * 1.45, 0);
        c.rotation.y = 0.2 + i * 0.5;
        c.scale.setScalar(1);
        // freshly arrived tower blocks settle with a small bounce
        const settle = t - (at + 0.8);
        if (settle < 0.5) c.position.y += Math.sin(settle * 26) * 0.06 * Math.exp(-settle * 7);
        return;
      }
      const src = tokenAt(at, 0.33);
      const e = ease.outCubic(u);
      c.visible = true;
      c.position.set(src.x * (1 - e), lerp(0.9, CUBE_Y + 1.5 + i * 1.45, e) + Math.sin(u * Math.PI) * 2.2, src.z * (1 - e));
      c.rotation.y = u * 3.2;
      c.scale.setScalar(0.7 + 0.3 * e);
    });
    spawns.forEach((at, i) => {
      if (t >= at && t < at + 0.08) {
        const src = tokenAt(at, 0.33);
        burst(at, [src.x, 1.0, src.z], { n: 10, color: i % 2 ? CO.gold : CO.cobaltHi, speed: 2.8, up: 2.6, size: 0.42 });
      }
      const arrive = at + 0.8;
      if (t >= arrive && t < arrive + 0.08) {
        ringPulse(arrive, 0, CUBE_Y + 0.5, 0, { size: 5 + i * 0.6, color: i % 2 ? CO.gold : CO.cobaltHi, life: 0.5 });
        burst(arrive, [0, CUBE_Y + 1.5 + i * 1.45, 0], { n: 6, color: i % 2 ? CO.gold : CO.cobaltHi, speed: 2.2, up: 1.4, size: 0.35 });
      }
    });

    // far away: the business you actually wanted to build
    if (t >= 47.4) {
      farBiz.visible = true;
      const k = span(t, 47.4, 48.0);
      ringPulse(47.4, FAR_BIZ.x, 3, FAR_BIZ.z, { size: 12, color: CO.gold, life: 1.2 });
      plate('THE BUSINESS', FAR_BIZ.x, 8.0, FAR_BIZ.z + 1.5, { tone: 'gold', sub: 'still out there', k, scale: 3.0 });
      const dn = new THREE.Vector3(FAR_BIZ.x, 0, FAR_BIZ.z).normalize();
      farDashes.forEach((d, i) => {
        const r = 13 + i * 2.6;
        d.visible = i * 2.6 < 30 && k > i * 0.04;
        d.position.set(dn.x * r, 0.08, dn.z * r);
        d.rotation.y = -Math.atan2(dn.x, dn.z);
        d.material.opacity = 0.55 * k;
      });
    }
    camKeys(t, [
      [38.5, [0, 6.4, 17.5], [0, 2.2, 0]],
      [44.4, [0, 12.4, 13.0], [0, 2.6, 0]],
      [46.6, [0, 19.5, 27.0], [0, 2.4, 0]],
      [beat.t1, [0, 22.0, 32.0], [0, 2.2, 0]],
    ]);
  }

  /* 5 — the DOPAMINE meter: every action spikes it */
  function shotArcade(t, beat) {
    grid.material.opacity = 0.07;
    pylon.visible = true;
    billboard.visible = false;
    placeToken(t, 0.85);
    let level = 0.16;
    for (const at of [73.8, 76.76, 77.86, 79.46, 80.42]) {
      if (t >= at) level += 0.15 * Math.exp(-(t - at) / 1.1) * Math.min(1, (t - at) * 9);
    }
    if (t >= 81.56) level = Math.min(1, level + 0.95 * ease.outCubic(span(t, 81.56, 82.35)));
    level = clamp(level, 0, 1);
    const lit = Math.round(level * DOPE_N);
    for (let i = 0; i < DOPE_N; i++) {
      const on = i < lit;
      dopeSegs[i].material.color.set(on ? (i >= DOPE_N - 2 ? CO.gold : i > 5 ? CO.mint : CO.cobaltHi) : '#1a2440');
    }
    const topY = 1.35 + (DOPE_N - 1) * DOPE_STEP + level * DOPE_STEP;
    dopeHalo.visible = true;
    dopeHalo.position.set(PYLON_POS.x, topY, PYLON_POS.z + 0.2);
    dopeHalo.scale.setScalar(1.8 + level * 1.6);
    dopeHalo.material.opacity = 0.35 + 0.5 * level;
    dopeHalo.material.color.set(level > 0.8 ? CO.gold : CO.mint);

    plate('DOPAMINE', PYLON_POS.x, 8.5, PYLON_POS.z + 0.6, { tone: 'mint', sub: `${Math.round(level * 100)}% · instant reward`, scale: 0.95 });
    for (const [at, dx, color] of [
      [73.8, -2.6, CO.mint],
      [76.76, 2.4, CO.cobaltHi],
      [77.86, -1.9, CO.mint],
      [79.46, 2.2, CO.cobaltHi],
      [80.42, -1.5, CO.mint],
    ]) {
      if (t >= at && t < at + 0.1) burst(at, [PYLON_POS.x + dx, 6.2, PYLON_POS.z + 1.4], { n: 14, color, speed: 3.4, up: 3.6, size: 0.45 });
      if (t >= at && t < at + 0.1) ringPulse(at, PYLON_POS.x + dx * 0.5, 4.5, PYLON_POS.z + 1, { size: 4.6, color, life: 0.5 });
    }
    if (t >= 82.3) {
      ringPulse(82.3, PYLON_POS.x, 9.2, PYLON_POS.z, { size: 8, color: CO.gold, life: 0.9 });
      burst(82.3, [PYLON_POS.x, 8.6, PYLON_POS.z], { n: 24, color: CO.gold, speed: 4.4, up: 3.8, life: 0.9 });
    }
    const tools = [
      ['CURSOR', 71.6, -3.4, 6.6],
      ['BOLT', 72.38, 3.3, 6.2],
      ['REPLIT', 72.9, 0.0, 7.6],
    ];
    for (const [name, at, ox, oy] of tools) {
      const a = span(t, at, at + 0.4) * (1 - span(t, 75.4, 76.0));
      if (a > 0) plate(name, PYLON_POS.x + ox, oy, PYLON_POS.z + 2.0, { tone: 'cobalt', k: a, scale: 0.66 });
    }
    plate('FEELS LIKE FLYING', PYLON_POS.x - 0.2, 9.9, PYLON_POS.z + 1.0, { tone: 'gold', k: span(t, 81.9, 82.4), scale: 1.05 });
    camKeys(t, [
      [beat.t0, [24.6, 6.2, 18.6], [12.8, 5.2, 6.8]],
      [77.2, [23.4, 6.4, 18.0], [12.8, 5.4, 6.8]],
      [81.56, [22.2, 6.8, 17.6], [12.8, 5.6, 6.8]],
      [beat.t1, [21.4, 7.6, 18.2], [12.8, 6.0, 6.8]],
    ]);
  }

  /* 6 — marketing: four hours, zero replies, flat line */
  function shotFlatline(t, beat) {
    ring.visible = false;
    grid.material.opacity = 0.04;
    billboard.visible = false;
    deskGrp.visible = true;
    pylon.visible = true;
    pylon.position.set(-18.2, 0, 9.6);
    pylon.rotation.y = 0.55;
    for (let i = 0; i < DOPE_N; i++) dopeSegs[i].material.color.set(i < 1 ? '#2a3350' : '#1a2440');
    dopeHalo.visible = false;
    cubeMat.emissiveIntensity = 0.35;
    cubeGlow.material.opacity = 0.16;
    const hours = clamp((t - 87.06) / 0.78, 0, 4);
    const flat = smooth(93.1, 93.8, t);
    const nobar = smooth(94.3, 94.85, t);
    setMarketing({ t, hours, replies: 0, flat, nobar });
    martGlow.material.opacity = 0.12 + 0.1 * flat;
    if (t >= 83.4 && t < 83.5) ringPulse(83.4, -12.5, 5.5, 6.2, { size: 10, color: CO.cyan, life: 0.8 });
    for (const at of [87.06, 88.44, 89.92]) {
      if (t >= at && t < at + 0.08) burst(at, [-8.4, 5.2, 8.6], { n: 6, color: CO.cyan, speed: 2, up: 1.6, size: 0.32 });
    }
    if (t >= 91.36) burst(91.36, [-11.4, 5.3, 7.0], { n: 12, color: CO.red, speed: 2.6, up: 1.8, size: 0.4 });
    if (t >= 93.26) ringPulse(93.26, -12.5, 5.6, 6.4, { size: 12, color: CO.red, life: 1.2 });
    if (t >= 94.34) burst(94.34, [-12.5, 4.0, 6.4], { n: 10, color: CO.cobaltHi, speed: 2, up: 1.0, size: 0.32 });
    camKeys(t, [
      [beat.t0, [1.6, 4.6, 22.6], [-11.6, 4.9, 5.0]],
      [90.4, [-0.6, 5.0, 21.2], [-12.0, 5.1, 5.2]],
      [beat.t1, [-3.0, 5.4, 20.0], [-12.2, 5.3, 5.4]],
    ]);
  }

  /* 7 — the graveyard of finished features nobody asked for */
  function shotGraveyard(t, beat) {
    ensureGraveLabels();
    graveyard.visible = true;
    billboard.visible = false;
    grid.material.opacity = 0.04;
    cubeGlow.material.opacity = 0.3;
    ringPulse(115.42, -20, 1.6, -5, { size: 6, color: CO.cobaltHi, life: 0.6 });
    ringPulse(116.2, -16.2, 1.8, 0, { size: 6, color: CO.cobaltHi, life: 0.6 });
    ringPulse(117.02, -12.6, 1.6, 5, { size: 6, color: CO.red, life: 0.7 });
    if (t >= 115.42 && t < 115.51) burst(115.42, [-19.6, 2.4, -8.8], { n: 8, color: CO.cobaltHi, speed: 2.2, up: 1.6, size: 0.35 });
    if (t >= 116.2 && t < 116.29) burst(116.2, [-15.8, 2.6, -3.6], { n: 8, color: CO.cobaltHi, speed: 2.2, up: 1.6, size: 0.35 });
    if (t >= 117.02 && t < 117.11) burst(117.02, [-12.2, 2.2, 1.4], { n: 10, color: CO.red, speed: 2.4, up: 1.6, size: 0.38 });
    plate('FINISHED FEATURES', -15.2, 6.6, -8.0, { tone: 'red', sub: 'nobody asked for these', k: span(t, 114.2, 114.8), scale: 2.5 });
    camKeys(t, [
      [beat.t0, [-7.6, 1.4, 12.6], [-16.4, 1.9, -1.0]],
      [beat.t1, [-3.6, 6.6, 15.6], [-16.0, 1.6, -0.5]],
    ]);
  }

  /* 8 — flip the order: the spiral collapses, buyers' room rises */
  function shotFlip(t, beat) {
    billboard.visible = false;
    grid.material.opacity = 0.05;
    cubeMat.emissiveIntensity = 0.4;
    // ensure label textures exist
    for (let i = 0; i < platforms.length; i++) {
      const g = platforms[i];
      const lab = g.userData.lab;
      if (!lab.material.map) {
        lab.material.map = labelSurface(PLAT_LABELS[i], '#dfe6ff').texture;
        lab.material.needsUpdate = true;
      }
    }
    if (!community.userData.lab.material.map) {
      community.userData.lab.material.map = labelSurface('SMALL AGENCY OWNERS', '#ffe3ad').texture;
      community.userData.lab.material.needsUpdate = true;
    }
    const flip = ease.inOutCubic(span(t, 171.72, 173.2));
    platforms.forEach((g, i) => {
      const a0 = -Math.PI / 2 + (i / 5) * TAU;
      const a1 = a0 + (TAU / 5) * flip;
      const r = lerp(12.6, 16.5, flip);
      const y = lerp(3.0 + i * 2.0, 1.2 + i * 0.25, flip);
      g.position.set(Math.cos(a1) * r, y, Math.sin(a1) * r);
      g.rotation.y = -a1 + Math.PI / 2;
      g.scale.setScalar(lerp(1, 0.72, flip));
      g.userData.lab.lookAt(camera.position);
      g.userData.rim.material.opacity = lerp(0.85, 0.25, flip);
      g.visible = true;
    });
    const ck = ease.outBack(span(t, 173.1, 174.2), 1.4);
    if (ck > 0) {
      community.visible = true;
      community.position.set(0, lerp(0.6, 6.9, ck), 0);
      community.scale.setScalar(Math.max(0.001, ck));
      community.rotation.y = (t - 173) * 0.25;
      community.userData.lab.lookAt(camera.position);
      if (ck > 0.6) {
        beam.visible = true;
        beam.material.opacity = 0.045 + 0.015 * Math.sin(t * 3);
        beam.position.set(0, 6.9 + 11.2, 0);
      }
    }
    if (t >= 173.54) ringPulse(173.54, 0, 7.0, 0, { size: 14, color: CO.gold, life: 1.0 });
    if (t >= 173.54 && t < 173.63) burst(173.54, [0, 8.0, 0], { n: 26, color: CO.gold, speed: 5.4, up: 3.4, life: 1.0 });
    if (t >= 173.4) {
      token.visible = true;
      const s = ease.outCubic(span(t, 173.4, 174.5));
      token.position.set(lerp(10.5, 0.6, s), lerp(3.2, 7.6, s) + Math.sin(s * Math.PI) * 2.2, lerp(12.0, 0.6, s));
      token.rotation.y = -0.6;
    }
    const bubbles = [
      ['“CLIENT APPROVALS”', 175.72, -4.6, 10.4, 1.8],
      ['“JUGGLING THREE TOOLS”', 177.28, 0.3, 11.6, 1.4],
      ['“EVERY SINGLE WEEK”', 178.22, 4.7, 10.4, 1.8],
    ];
    for (const [s, at, x, y, z] of bubbles) {
      const k = span(t, at, at + 0.45);
      if (k > 0) {
        plate(s, x, y, z, { tone: 'gold', k, scale: 0.72 });
        if (t - at < 0.07) burst(at, [x, y - 0.4, z], { n: 8, color: CO.gold, speed: 2.2, up: 1.8, size: 0.34 });
      }
    }
    if (t >= 179.0 && t < 179.1) ringPulse(179.0, 0, 7.0, 0, { size: 9, color: CO.gold, life: 0.7 });
    camKeys(t, [
      [beat.t0, [0, 15.6, 26.6], [0, 5.8, 0]],
      [171.6, [1.8, 13.6, 24.6], [0, 5.4, 0]],
      [174.2, [-1.6, 8.6, 15.0], [0, 5.8, 0]],
      [176.4, [2.6, 8.2, 14.2], [0, 6.0, 0]],
      [beat.t1, [-1.8, 8.8, 14.6], [0, 6.2, 0]],
    ]);
  }

  /* 9 — the funnel: four specific leaks, spotted in ten minutes */
  function shotFunnel(t, beat) {
    billboard.visible = false;
    grid.material.opacity = 0.04;
    funnelGrp.visible = true;
    const emit = { start: beat.t0 - 1.9, every: 0.16, fall: 2.7 };
    updatePellets(t, emit);
    leakPorts.forEach((p, k) => {
      const at = 227.66 + k * 0.22;
      const hot = smooth(at, at + 0.35, t);
      p.glow.material.opacity = 0.75 * hot;
      p.collar.material.opacity = 0.9 * hot;
      p.glow.scale.setScalar(3.2 + 1.8 * hot + 0.4 * Math.sin(t * 6 + k));
      plate(`LEAK 0${k + 1}`, p.tip.x * 1.25, p.tip.y + 0.5, p.tip.z * 1.25 + 0.6, { tone: 'red', k: hot, scale: 0.62 });
      if (t >= at && t < at + 0.08) burst(at, [p.tip.x, p.tip.y, p.tip.z], { n: 10, color: CO.red, speed: 2.4, up: 1.2, size: 0.36 });
    });
    // scan ring that finds all four leaks
    if (t >= 229.72) {
      const u = span(t, 229.72, 231.5);
      const y = lerp(FUN_TOP + 0.2, 14.6, ease.inOutCubic(u));
      scanMesh.visible = true;
      scanMesh.position.y = y;
      scanMesh.scale.setScalar(funR(y) + 0.35);
      scanMesh.material.opacity = u < 1 ? 0.85 * (1 - Math.pow(u, 3)) : 0;
      if (t < 229.82) ringPulse(229.72, 0, FUN_TOP, 0, { size: 20, color: CO.gold, life: 0.9 });
    } else scanMesh.visible = false;
    // tier labels
    const tiers = [
      ['VISITORS', FUN_TOP, 0.9],
      ['SIGN-UPS', 19.8, 0.7],
      ['CORE FEATURE', 17.4, 0.7],
      ['PAID', 12.6, 0.6],
    ];
    for (const [s, y, sc] of tiers) {
      plate(s, -(funR(y) + 2.4), y + 0.2, 1.2, { tone: y < 14 ? 'gold' : 'cobalt', k: 0.95, scale: sc });
    }
    const chips = [
      ['atai analytics', 219.6, -6.6, 24.4, 'gold'],
      ['PostHog', 223.94, -0.3, 25.3, 'cobalt'],
      ['Google Analytics', 224.88, 6.2, 24.4, 'cyan'],
    ];
    for (const [s, at, x, y, tone] of chips) {
      const k = span(t, at, at + 0.45);
      if (k > 0) {
        plate(s, x, y, 2.6, { tone, k, scale: 0.8 });
        if (t - at < 0.07) {
          ringPulse(at, x, y, 2.6, { size: 3.6, color: tone === 'gold' ? CO.gold : tone === 'cyan' ? CO.cyan : CO.cobaltHi, life: 0.5 });
          burst(at, [x, y, 2.6], { n: 8, color: CO.cobaltHi, speed: 2.2, up: 1.6, size: 0.34 });
        }
      }
    }
    plate('4 SPECIFIC LEAKS', 0, 25.2, 1.6, { tone: 'red', k: span(t, 227.66, 228.2), scale: 1.1 });
    plate('SPOT IT IN 10 MINUTES', 0, 11.4, 6.4, { tone: 'gold', k: span(t, 229.9, 230.4), scale: 1.0 });
    camKeys(t, [
      [beat.t0, [0, 9.2, 34.0], [0, 15.4, 0]],
      [223.6, [9.8, 13.0, 31.0], [0, 15.4, 0]],
      [229.4, [12.8, 15.8, 28.0], [0, 15.2, 0]],
      [beat.t1, [10.4, 17.4, 26.6], [0, 14.4, 0]],
    ]);
  }

  /* 10 — dropoff: watch where they fall out; the "new feature" crate bounces off */
  function shotDropoff(t, beat) {
    billboard.visible = false;
    grid.material.opacity = 0.04;
    funnelGrp.visible = true;
    const emit = { start: beat.t0 - 3.4, every: 0.085, fall: 2.1 };
    updatePellets(t, emit);
    leakPorts.forEach((p, k) => {
      const hot = k === 2 ? 1 : 0.16;
      p.glow.material.opacity = 0.8 * hot;
      p.collar.material.opacity = 0.9 * hot;
      p.glow.scale.setScalar(3.6 + (k === 2 ? 2.2 + 0.5 * Math.sin(t * 7) : 0));
    });
    const tip = leakPorts[2].tip;
    plate('LEAK 03', tip.x * 1.22, tip.y + 1.2, tip.z * 1.22 + 0.4, { tone: 'red', scale: 0.8 });
    plate('WATCH WHERE THEY DROP OFF', tip.x * 1.05, tip.y + 3.4, tip.z * 1.05 + 1.2, { tone: 'gold', k: span(t, 273.8, 274.3), scale: 1.0 });

    // the crate nobody asked for
    const crate = featCubes[7];
    const hit = 276.2;
    if (t >= 275.35) {
      crate.visible = true;
      crate.material.color.set('#8a2a35');
      crate.material.emissive.set(CO.red);
      crate.material.emissiveIntensity = 0.45;
      if (t < hit) {
        const u = ease.inCubic(span(t, 275.35, hit));
        crate.position.set(lerp(11.5, 6.4, u), lerp(24.6, 19.9, u), lerp(9.4, 6.6, u));
        crate.rotation.set(u * 2.0, u * 1.2, u * 1.6);
      } else {
        const u = span(t, hit, hit + 1.3);
        crate.position.set(lerp(6.4, 15.0, u), lerp(19.9, 8.0, u) + 2.2 * Math.sin(u * Math.PI) * 0.4 - 3 * u * u, lerp(6.6, 12.6, u));
        crate.rotation.set(2.0 + u * 4.2, 1.2 + u * 3.0, 1.6 + u * 5.5);
        if (u > 0.92) crate.visible = false;
      }
      const cp = crate.position;
      plate('NEW FEATURE', cp.x + 0.2, cp.y + 1.9, cp.z + 0.2, { tone: 'red', k: 1, scale: 0.78 });
    }
    if (t >= hit && t < hit + 0.08) {
      burst(hit, [6.4, 20.2, 6.6], { n: 18, color: CO.red, speed: 4.2, up: 3.2, size: 0.45 });
      ringPulse(hit, 6.4, 20.2, 6.6, { size: 6, color: CO.red, life: 0.55 });
    }
    camKeys(t, [
      [beat.t0, [7.2, 13.8, 19.0], [0.2, 17.2, 4.2]],
      [beat.t1, [3.6, 12.6, 17.0], [-1.0, 16.6, 4.6]],
    ]);
  }

  /* 11 — once your app is live: the app rises, satellites orbit, builders fall away */
  function shotLive(t, beat) {
    grid.material.opacity = 0.07;
    billboard.visible = false;
    const lift = ease.outCubic(span(t, beat.t0, beat.t0 + 1.0));
    appCube.position.y = lerp(CUBE_Y, 4.7, lift);
    cubeMat.emissiveIntensity = 1.0 + 0.3 * lift;
    cubeGlow.position.y = appCube.position.y;
    cubeGlow.material.opacity = 0.5;
    appCube.rotation.y = t * 0.3;
    islandEdge.material.opacity = 0.95;
    if (t >= 320.4 && t < 320.5) {
      ringPulse(320.4, 0, 0.6, 0, { size: 16, color: CO.gold, life: 1.0 });
      burst(320.4, [0, 4.4, 0], { n: 30, color: CO.gold, speed: 5.6, up: 4.4, life: 1.0 });
    }
    const sats = [
      ['CODE BASE', 322.32, 0.0, CO.cobaltHi],
      ['DATABASE', 323.02, 2.1, CO.cyan],
      ['REAL USERS', 324.02, 4.2, CO.gold],
    ];
    sats.forEach(([name, at, ph, color], i) => {
      const k = span(t, at, at + 0.45);
      const a = ph + (t - beat.t0) * 0.75;
      const x = Math.cos(a) * 5.2;
      const z = Math.sin(a) * 5.2;
      satellites[i].visible = true;
      satellites[i].position.set(x, 4.9 + Math.sin(t * 1.6 + i) * 0.2, z);
      satellites[i].material.color.set(color);
      if (k > 0) {
        plate(name, x, 6.1, z, { tone: i === 2 ? 'gold' : i === 1 ? 'cyan' : 'cobalt', k, scale: 0.72 });
        if (t - at < 0.07) burst(at, [x, 4.9, z], { n: 8, color: color, speed: 2.2, up: 1.8, size: 0.34 });
      }
    });
    // the builders drift off into the night
    if (!builderSurfs) {
      builderSurfs = BUILDER_NAMES.map((n) => surface(1024, 256, WUI.drawTag));
      builderSurfs.forEach((s, i) => {
        s.redraw({ text: BUILDER_NAMES[i], tone: 'cobalt', k: 1 });
        builders[i].material.map = s.texture;
        builders[i].material.needsUpdate = true;
      });
    }
    const fling = ease.inCubic(span(t, 325.34, 326.6));
    builders.forEach((b, i) => {
      const a = -1.35 + i * 0.9 + 0.2;
      const r = lerp(7.4, 21, fling);
      b.visible = fling < 1;
      b.position.set(Math.sin(a) * r, lerp(2.6, 4.6, fling), Math.cos(a) * r);
      b.lookAt(camera.position);
      b.scale.setScalar(0.8 * (1 - fling * 0.7));
      b.material.opacity = 0.9 * (1 - fling);
    });
    if (t >= 325.34 && t < 325.42) ringPulse(325.34, 0, 2.4, 0, { size: 13, color: CO.red, life: 0.7 });
    camKeys(t, [
      [beat.t0, [0, 3.8, 12.8], [0, 3.4, 0]],
      [322.8, [2.0, 4.6, 13.4], [0, 3.8, 0]],
      [beat.t1, [3.6, 5.4, 13.8], [0, 4.0, 0]],
    ]);
  }

  /* 12 — the atai console: it reads what you built, wherever you built it */
  function shotConsole(t, beat) {
    billboard.visible = false;
    grid.material.opacity = 0.06;
    consoleGrp.visible = true;
    const rise = ease.outCubic(span(t, beat.t0, beat.t0 + 0.95));
    consoleGrp.position.y = lerp(-2.6, 0, rise);
    cubeMat.emissiveIntensity = 0.45;
    cubeGlow.material.opacity = 0.24;
    islandEdge.material.opacity = 0.8;
    setConsole({ mode: 'brand', k: span(t, beat.t0 + 0.5, beat.t0 + 1.5), sub: span(t, 348.74, 349.7), t });
    plate('atai.ink', 0, 9.4, 0.8, { tone: 'gold', sub: 'link in the description', k: span(t, 345.12, 345.7), scale: 1.2 });
    if (t >= 343.1 && t < 343.2) ringPulse(343.1, 0, 0.8, 0, { size: 14, color: CO.gold, life: 1.0 });
    if (t >= 344.06 && t < 344.15) burst(344.06, [0, 3.0, 0], { n: 22, color: CO.gold, speed: 4.4, up: 3.6, size: 0.45 });
    if (t >= 345.8 && t < 345.9) {
      ringPulse(345.8, 0, 6.0, 0.5, { size: 11, color: CO.gold, life: 0.9 });
      burst(345.8, [0, 6.0, 0.6], { n: 20, color: CO.gold, speed: 4.2, up: 3.0, size: 0.4 });
    }
    // the two ports
    const ports = [
      ['LIVE WEBSITE', 349.68, -3.6, 6.6, 'cobalt'],
      ['GITHUB CODEBASE', 350.5, 3.6, 6.6, 'gold'],
    ];
    for (const [s, at, x, y, tone] of ports) {
      const k = span(t, at, at + 0.45);
      if (k > 0) {
        plate(s, x, y, 1.6, { tone, k, scale: 0.8 });
        if (t - at < 0.07) ringPulse(at, x, y, 1.6, { size: 3.6, color: tone === 'gold' ? CO.gold : CO.cobaltHi, life: 0.5 });
      }
    }
    // builders plugging in
    BUILDER_NAMES.forEach((name, i) => {
      const at = [352.7, 353.7, 354.42, 355.14][i];
      const k = span(t, at, at + 0.4);
      if (k <= 0) return;
      const x = [-5.0, -1.9, 1.9, 5.0][i];
      const y = [2.9, 2.0, 2.0, 2.9][i];
      if (!builderSurfs) {
        builderSurfs = BUILDER_NAMES.map((n) => surface(1024, 256, WUI.drawTag));
        builderSurfs.forEach((s, j) => s.redraw({ text: BUILDER_NAMES[j], tone: 'cobalt', k: 1 }));
      }
      const b = builders[i];
      b.visible = true;
      b.material.map = builderSurfs[i].texture;
      b.material.needsUpdate = true;
      b.material.opacity = sat(k);
      b.position.set(x, y, 2.9);
      b.lookAt(camera.position);
      b.scale.setScalar(0.62 * (0.85 + 0.15 * ease.outBack(k)));
      if (t - at < 0.07) {
        burst(at, [x, y, 2.6], { n: 8, color: CO.cobaltHi, speed: 2.2, up: 1.8, size: 0.34 });
        ringPulse(at, x, y, 2.6, { size: 3.2, color: CO.cobaltHi, life: 0.5 });
      }
    });
    camKeys(t, [
      [beat.t0, [0, 3.6, 13.6], [0, 3.8, 0]],
      [346.0, [0, 4.3, 11.2], [0, 4.3, 0]],
      [350.2, [0, 4.8, 12.8], [0, 4.4, 0]],
      [beat.t1, [0, 4.8, 14.4], [0, 4.4, 0]],
    ]);
  }

  /* 13 — one workspace: the panels rise around the console */
  function shotWorkspace(t, beat) {
    billboard.visible = false;
    grid.material.opacity = 0.06;
    consoleGrp.visible = true;
    consoleGrp.position.y = 0;
    cubeMat.emissiveIntensity = 0.4;
    cubeGlow.material.opacity = 0.2;
    islandEdge.material.opacity = 0.9;
    const times = [358.56, 360.84, 362.12, 364.12, 366.0];
    const checks = [1, span(t, 360.84, 361.4), span(t, 362.12, 362.7), span(t, 364.12, 364.7), span(t, 366.0, 366.6)];
    setConsole({ mode: 'workspace', k: span(t, 356.1, 357.0), checks: checks.slice(1), t });
    if (t >= 358.56 && t < 358.65) {
      ringPulse(358.56, 0, 6.0, 0.5, { size: 10, color: CO.gold, life: 0.9 });
      burst(358.56, [0, 6.0, 0.8], { n: 18, color: CO.gold, speed: 3.8, up: 3.0, size: 0.4 });
    }
    const ringR = 8.9;
    wsPanels.forEach((w, i) => {
      const k = ease.outBack(span(t, times[i], times[i] + 0.7), 1.3);
      if (k <= 0) return;
      const a = ((36 + i * 72) * Math.PI) / 180;
      const x = Math.sin(a) * ringR;
      const z = Math.cos(a) * ringR;
      const y = lerp(1.6, 4.7, sat(k)) + Math.sin(t * 1.2 + i) * 0.08;
      w.grp.visible = true;
      w.grp.position.set(x, y + (1 - sat(k)) * -1.4, z);
      w.grp.scale.setScalar(Math.max(0.001, sat(k) * 1.0));
      w.grp.lookAt(camera.position.x, y, camera.position.z);
      const key = `${i}|${Math.round(checks[i] * 8)}`;
      if (w.key !== key) {
        w.key = key;
        w.surf.redraw({ kind: w.def.kind, title: w.def.title, k: 1, t: 0 });
      }
      if (t >= times[i] && t < times[i] + 0.08) {
        burst(times[i], [x, 4.6, z], { n: 10, color: i === 0 ? CO.gold : CO.cobaltHi, speed: 2.6, up: 2.2, size: 0.38 });
        ringPulse(times[i], x, 4.6, z, { size: 5, color: i === 0 ? CO.gold : CO.cobaltHi, life: 0.6 });
      }
    });
    // one workspace
    wsRing.visible = true;
    wsRing.material.opacity = 0.25 + 0.65 * span(t, 367.44, 368.2);
    if (t >= 367.44) {
      ringPulse(367.44, 0, 0.3, 0, { size: 26, color: CO.gold, life: 1.1 });
      burst(367.44, [0, 0.8, 0], { n: 30, color: CO.gold, speed: 6.0, up: 3.2, life: 1.0 });
      plate('ONE WORKSPACE', 0, 10.2, 1.6, { tone: 'gold', k: span(t, 367.44, 367.9), scale: 1.3 });
    }
    camKeys(t, [
      [beat.t0, [0, 9.2, 18.0], [0, 4.2, 0]],
      [361.6, [6.8, 11.4, 17.8], [0, 4.4, 0]],
      [365.6, [11.2, 13.2, 17.6], [0, 4.2, 0]],
      [beat.t1, [13.0, 14.6, 17.0], [0, 3.8, 0]],
    ]);
  }

  /* 14 — fork: the loop, or the road to actual people */
  function shotFork(t, beat) {
    grid.material.opacity = 0.04;
    graveyard.visible = false;
    billboard.visible = true;
    setBillboard({ mode: 'question', qa: smooth(396.44, 396.95, t), qb: smooth(399.98, 400.5, t), t });
    billboardGlow.material.opacity = 0.18;
    appCube.rotation.y = 0.4 + (t - beat.t0) * 0.2;
    cubeMat.emissiveIntensity = 0.75 + 0.2 * Math.sin(t * 3);
    placeToken(t, 0.12); // barely moving — circling, not leaving
    // the road toward actual people
    peopleGrp.visible = true;
    forkStrip.visible = true;
    forkStrip.material.opacity = 0.22 + 0.08 * Math.sin(t * 2.4);
    forkDots.forEach((d, i) => {
      const u = (((t - beat.t0) * 0.16 + i / forkDots.length) % 1 + 1) % 1;
      const r = 4 + u * (forkLen - 6);
      d.position.set(forkDir.x * r, 0.1, forkDir.z * r);
      d.material.opacity = 0.85 * Math.sin(Math.PI * u);
    });
    plate('ACTUAL PEOPLE', FAR_PEOPLE.x, 6.4, FAR_PEOPLE.z + 2, { tone: 'gold', sub: 'the harder, better road', k: span(t, 399.9, 400.5), scale: 2.4 });
    if (t >= 395.22 && t < 395.32) ringPulse(395.22, 0, 0.6, 0, { size: 9, color: CO.cobaltHi, life: 0.8 });
    if (t >= 396.44 && t < 396.54) {
      ringPulse(396.44, 0, 5.6, -8, { size: 7, color: CO.cobaltHi, life: 0.7 });
      burst(396.44, [0, 5.2, -8], { n: 12, color: CO.cobaltHi, speed: 2.6, up: 2.2, size: 0.38 });
    }
    if (t >= 397.98 && t < 398.08) burst(397.98, [0, 2.1, 0], { n: 10, color: CO.gold, speed: 2.2, up: 2.0, size: 0.34 });
    if (t >= 399.98 && t < 400.08) {
      ringPulse(399.98, FAR_PEOPLE.x, 3.2, FAR_PEOPLE.z, { size: 14, color: CO.gold, life: 1.0 });
      burst(399.98, [FAR_PEOPLE.x, 3.2, FAR_PEOPLE.z], { n: 18, color: CO.gold, speed: 3.4, up: 3.0, size: 0.42 });
    }
    if (t >= 401.2 && t < 401.3) ringPulse(401.2, 0, 5.6, -8, { size: 5, color: CO.red, life: 0.6 });
    camKeys(t, [
      [beat.t0, [3.0, 3.6, 15.2], [0, 5.0, -8.0]],
      [398.6, [1.4, 3.0, 12.6], [0, 4.8, -8.0]],
      [beat.t1, [0.2, 2.7, 10.6], [0.6, 4.6, -8.0]],
    ]);
  }

  /* ───────────────────────── frame dispatcher ───────────────────────── */

  let baseAspect = 16 / 9;

  function render(t, beat) {
    resetSet();
    grid.material.opacity = 0.08;
    updateRing(t);
    updateDust(t);
    switch (beat.shot) {
      case 'hook':
        shotHook(t, beat);
        break;
      case 'sunday':
        shotSunday(t, beat);
        break;
      case 'billboard':
        shotBillboard(t, beat);
        break;
      case 'loop':
        shotLoop(t, beat);
        break;
      case 'arcade':
        shotArcade(t, beat);
        break;
      case 'flatline':
        shotFlatline(t, beat);
        break;
      case 'graveyard':
        shotGraveyard(t, beat);
        break;
      case 'flip':
        shotFlip(t, beat);
        break;
      case 'funnel':
        shotFunnel(t, beat);
        break;
      case 'dropoff':
        shotDropoff(t, beat);
        break;
      case 'live':
        shotLive(t, beat);
        break;
      case 'console':
        shotConsole(t, beat);
        break;
      case 'workspace':
        shotWorkspace(t, beat);
        break;
      case 'fork':
        shotFork(t, beat);
        break;
      default:
        camKeys(t, [
          [0, [0, 6, 18], [0, 2.4, 0]],
          [1, [0, 6, 18], [0, 2.4, 0]],
        ]);
    }
    // deterministic cue-driven rings (kept in one place so any shot can use ringAt)
    for (const [at, x, y, z, o] of ringPulsesThisFrame) ringPulse(at, x, y, z, o);
    fitShot(beat.shot, t, beat);
    updateSparks(t);
    updateRings(t);
    renderer.render(scene, camera);
  }

  return {
    render,
    scene,
    camera,
    setAspect(a) {
      baseAspect = a;
      camera.aspect = a;
      camera.updateProjectionMatrix();
    },
  };
}
