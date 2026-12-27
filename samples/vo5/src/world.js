/**
 * The Feature Factory — one continuous Three.js set, shot many ways.
 *
 * A dark-mode conveyor belt assembles a glowing product cube, a concrete wall
 * stops it dead, a glass dome wraps the whole factory while a dark city of
 * real buyers walks past outside. Later the dome shatters, the line flips
 * backwards, a glowing pain point rides in first and a stripped-down MVP cube
 * rolls straight out of a storefront door marked PAID.
 *
 * Every shot is a pure function of absolute time t and its beat (src/script.js).
 */

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { span, clamp, sat, lerp, smooth, ease, pulse, rng, surface, glowTexture, ringTexture } from './kit.js';
import * as WUI from './worldui.js';

const G = -1.3; // ground plane
const BELT_TOP = -0.06;
const BELT_X0 = -13.1;
const BELT_X1 = 5.9;
const WALL_X = 7.15;
const CUBE = 1.35;
const CUBE_Y = BELT_TOP + CUBE / 2;
const DOOR_X = 7.15;
const LANE_Z = [-6, 0, 6];
const DOME_C = new THREE.Vector3(-2.2, G, 0);
const DOME_R = 16;
const SPLIT_L = 62;
const SPLIT_R = -62;

const CO = {
  cobalt: '#3F5CFF',
  cobaltHi: '#8EA2FF',
  gold: '#FFB43C',
  cyan: '#38E8FF',
  mint: '#2EE6A6',
  red: '#FF4D5E',
  ink: '#F2F5FF',
};

const v3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);

export function createWorld(renderer) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#04060c');
  scene.fog = new THREE.Fog('#04060c', 30, 90);

  const camera = new THREE.PerspectiveCamera(34, 16 / 9, 0.1, 500);
  const lookTarget = new THREE.Vector3();

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.42;
  pmrem.dispose();

  const glowTex = glowTexture(256);
  const ringTex = ringTexture(512);
  const dotTex = glowTexture(64, [[0, 1], [0.45, 0.85], [1, 0]]);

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
  const dummy = new THREE.Object3D();

  /* ───────────────────────── shared lights ───────────────────────── */

  const hemi = new THREE.HemisphereLight('#93a7ff', '#04060d', 0.42);
  scene.add(hemi);
  const key = new THREE.DirectionalLight('#ffffff', 1.55);
  key.position.set(5, 12, 9);
  scene.add(key);
  const rimBlue = new THREE.PointLight(CO.cobalt, 120, 0, 2);
  rimBlue.position.set(-17, 6, -11);
  scene.add(rimBlue);
  const rimGold = new THREE.PointLight(CO.gold, 110, 0, 2);
  rimGold.position.set(5, 5, -9);
  scene.add(rimGold);

  /* ───────────────────────── ground + city ───────────────────────── */

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(520, 520), new THREE.MeshStandardMaterial({ color: '#03050a', metalness: 0.62, roughness: 0.56, envMapIntensity: 0.22 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = G - 0.02;
  scene.add(floor);

  const cityMapSurf = surface(2048, 2048, WUI.drawCityMap, { transparent: false });
  cityMapSurf.texture.anisotropy = 8;
  const cityMap = new THREE.Mesh(new THREE.PlaneGeometry(196, 196), new THREE.MeshBasicMaterial({ map: cityMapSurf.texture, toneMapped: false, transparent: true, opacity: 0.92, depthWrite: false }));
  cityMap.rotation.x = -Math.PI / 2;
  cityMap.position.set(0, G + 0.004, 0);
  scene.add(cityMap);

  const city = new THREE.Group();
  scene.add(city);
  {
    const r = rng(9001);
    const bMat = std('#070b15', { metal: 0.35, rough: 0.62, env: 0.3 });
    const winMats = [basic(CO.cyan, { transparent: true, opacity: 0.55 }), basic(CO.gold, { transparent: true, opacity: 0.5 })];
    for (let i = 0; i < 96; i++) {
      const ang = r() * Math.PI * 2;
      const rad = 22 + r() * 52;
      const x = DOME_C.x + Math.cos(ang) * rad;
      const z = Math.sin(ang) * rad;
      // keep the whole camera stage (factory + front city) free of towers
      if (x > -46 && x < 50 && z > -20 && z < 46) continue;
      if (Math.abs(x) > 50 && Math.abs(z) < 20) continue;
      const w = 2.4 + r() * 3.6;
      const d = 2.4 + r() * 3.6;
      const h = 1.8 + r() * 8.5 * (rad > 34 ? 1.35 : 1);
      const b = box(w, h, d, bMat);
      b.position.set(x, G + h / 2, z);
      b.rotation.y = (r() - 0.5) * 0.5;
      city.add(b);
      if (r() > 0.45) {
        const strip = box(w * 0.86, 0.1, 0.08, winMats[r() > 0.5 ? 0 : 1]);
        strip.position.set(x, G + h + 0.06, z + d / 2 - 0.1);
        city.add(strip);
      }
    }
    // street lamps along the door corridor
    for (const z of [-4.6, 4.6]) {
      for (const x of [11.5, 19, 26.5]) {
        const pole = box(0.12, 3.4, 0.12, std('#101728', { metal: 0.6, rough: 0.5 }));
        pole.position.set(x, G + 1.7, z);
        city.add(pole);
        const lamp = glowSprite(CO.gold, 0.55, 1.6, 1.6);
        lamp.position.set(x, G + 3.5, z);
        city.add(lamp);
      }
    }
  }

  /* moving buyer orbs on the street grid */
  const ORBS = 240;
  const orbGeo = new THREE.BufferGeometry();
  const orbPos = new Float32Array(ORBS * 3);
  const orbCol = new Float32Array(ORBS * 3);
  {
    const r = rng(7331);
    const c = new THREE.Color();
    for (let i = 0; i < ORBS; i++) {
      const t = r();
      if (t < 0.72) c.set('#9fd0ff');
      else if (t < 0.9) c.set(CO.gold);
      else c.set('#d8e6ff');
      orbCol[i * 3] = c.r;
      orbCol[i * 3 + 1] = c.g;
      orbCol[i * 3 + 2] = c.b;
    }
  }
  orbGeo.setAttribute('position', new THREE.BufferAttribute(orbPos, 3));
  orbGeo.setAttribute('color', new THREE.BufferAttribute(orbCol, 3));
  const orbs = new THREE.Points(
    orbGeo,
    new THREE.PointsMaterial({ size: 0.62, map: dotTex, vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, toneMapped: false }),
  );
  orbs.frustumCulled = false;
  scene.add(orbs);
  const orbData = (() => {
    const r = rng(1234);
    const out = [];
    for (let i = 0; i < ORBS; i++) {
      out.push({
        axis: r() < 0.5 ? 0 : 1, // 0: travels along x, 1: along z
        lane: Math.round((r() * 24 - 12) * 5.5),
        off: r() * 132,
        dir: r() < 0.5 ? -1 : 1,
        speed: 1.1 + r() * 2.6,
        wob: r() * 6.28,
      });
    }
    return out;
  })();
  function updateOrbs(t) {
    for (let i = 0; i < ORBS; i++) {
      const o = orbData[i];
      const along = (((o.off + t * o.speed * o.dir) % 132) + 132) % 132 - 66;
      let x;
      let z;
      if (o.axis === 0) {
        x = along;
        z = o.lane + Math.sin(t * 0.6 + o.wob) * 0.5;
      } else {
        x = o.lane + Math.sin(t * 0.6 + o.wob) * 0.5;
        z = along;
      }
      // hide anyone who would be walking through the factory itself
      const d = Math.hypot(x - DOME_C.x, z - DOME_C.z);
      orbPos[i * 3] = x;
      orbPos[i * 3 + 1] = d < DOME_R - 0.6 && gate.domeSolid ? -999 : G + 0.32;
      orbPos[i * 3 + 2] = z;
    }
    orbGeo.attributes.position.needsUpdate = true;
  }

  /* gates that shots flip (orb hiding in the dome, etc.) */
  const gate = { domeSolid: false };

  /* ───────────────────────── the belt ───────────────────────── */

  const belt = new THREE.Group();
  scene.add(belt);
  const beltSurf = surface(512, 64, WUI.drawBelt, { transparent: false });
  beltSurf.texture.wrapS = THREE.RepeatWrapping;
  beltSurf.texture.repeat.set(7, 1);
  {
    const len = BELT_X1 - BELT_X0;
    const cx = (BELT_X0 + BELT_X1) / 2;
    const deck = box(len, 0.55, 2.5, std('#0a0f1d', { metal: 0.9, rough: 0.32 }));
    deck.position.set(cx, BELT_TOP - 0.34, 0);
    belt.add(deck);
    const top = new THREE.Mesh(new THREE.PlaneGeometry(len, 2.3), basic('#ffffff', { map: beltSurf.texture }));
    top.rotation.x = -Math.PI / 2;
    top.position.set(cx, BELT_TOP, 0);
    belt.add(top);
    for (const z of [-1.32, 1.32]) {
      const rail = box(len, 0.13, 0.14, basic('#2c47d8'));
      rail.position.set(cx, BELT_TOP - 0.1, z);
      belt.add(rail);
      const skirt = box(len, 0.34, 0.1, std('#101728', { metal: 0.85, rough: 0.35 }));
      skirt.position.set(cx, BELT_TOP - 0.32, z * 1.04);
      belt.add(skirt);
    }
    for (let x = BELT_X0 + 0.6; x < BELT_X1; x += 2.1) {
      for (const z of [-1.05, 1.05]) {
        const leg = box(0.16, 0.7, 0.16, std('#0c1120', { metal: 0.8, rough: 0.4 }));
        leg.position.set(x, -1.0, z);
        belt.add(leg);
      }
    }
  }
  /** piecewise scroll: dir flips at optional tFlip */
  function beltScroll(t, t0, tFlip, dir, speed) {
    if (!tFlip) return dir * speed * (t - t0);
    if (t < tFlip) return dir * speed * (t - t0);
    const before = dir * speed * (tFlip - t0);
    return before - dir * speed * (t - tFlip);
  }
  function setBelt(scroll) {
    beltSurf.texture.offset.x = -scroll * 0.14;
  }

  /* ───────────────────────── the product cube ───────────────────────── */

  const cubeFaceSurf = surface(256, 256, WUI.drawCubeFace, { transparent: false });

  function makeCube(size = CUBE, { simple = false } = {}) {
    const g = new THREE.Group();
    const core = rbox(size, size, size, 0.13, std('#0b1226', { metal: 0.92, rough: 0.22, env: 1.25, emissive: '#122a78', ei: 0.5 }));
    g.add(core);
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(size * 1.008, size * 1.008, size * 1.008)), new THREE.LineBasicMaterial({ color: '#86a0ff', toneMapped: false }));
    g.add(edges);
    const halo = glowSprite(CO.cobalt, 0.4, size * 2.5);
    g.add(halo);
    if (simple) return { g, core, edges, halo, mods: [] };

    const face = planeWith(cubeFaceSurf, size * 0.6, size * 0.6);
    face.position.z = size / 2 + 0.012;
    g.add(face);

    const mods = [];
    const mk = (fn) => {
      const m = new THREE.Group();
      fn(m);
      g.add(m);
      mods.push(m);
      return m;
    };
    // 0 · neon trim
    mk((m) => {
      const mat = basic(CO.gold);
      for (const [x, z, w, d] of [
        [0, size / 2, size * 1.08, 0.07],
        [0, -size / 2, size * 1.08, 0.07],
        [size / 2, 0, 0.07, size * 1.08],
        [-size / 2, 0, 0.07, size * 1.08],
      ]) {
        const bar = box(w, 0.07, d, mat);
        bar.position.set(x, size / 2 + 0.03, z);
        m.add(bar);
      }
      const glow = box(size * 1.1, 0.02, size * 0.16, addBasic(CO.gold, { opacity: 0.6 }));
      glow.position.y = size / 2 + 0.06;
      m.add(glow);
    });
    // 1 · spinning badge
    mk((m) => {
      m.position.set(0, size / 2 + 0.42, 0);
      const badge = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), std('#2a1a05', { emissive: CO.gold, ei: 2.2, metal: 0.5, rough: 0.25 }));
      m.add(badge);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.035, 12, 48), basic(CO.cobaltHi));
      ring.rotation.x = Math.PI / 2;
      m.add(ring);
      m.add(glowSprite(CO.gold, 0.6, 1.5));
      m.userData.spin = { badge, ring };
    });
    // 2 · polished glass panels
    mk((m) => {
      const gm = new THREE.MeshPhysicalMaterial({ color: '#9fd8ff', metalness: 0.1, roughness: 0.06, clearcoat: 1, transparent: true, opacity: 0.34, side: THREE.DoubleSide });
      const a = new THREE.Mesh(new THREE.PlaneGeometry(size * 0.86, size * 0.86), gm);
      a.position.z = size / 2 + 0.09;
      m.add(a);
      const b2 = new THREE.Mesh(new THREE.PlaneGeometry(size * 0.86, size * 0.86), gm);
      b2.position.x = size / 2 + 0.09;
      b2.rotation.y = Math.PI / 2;
      m.add(b2);
    });
    // 3 · antenna
    mk((m) => {
      m.position.set(size / 2 - 0.26, size / 2, 0);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.8, 8), std('#1a2340', { metal: 0.8, rough: 0.3 }));
      pole.position.y = 0.4;
      m.add(pole);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 12), std('#3a0a10', { emissive: CO.red, ei: 3 }));
      tip.position.y = 0.82;
      m.add(tip);
      m.add(glowSprite(CO.red, 0.7, 0.9)).position.y = 0.82;
      m.userData.tip = tip;
    });
    // 4 · ridiculous halo ring
    mk((m) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(size * 0.82, 0.04, 12, 72), basic(CO.cyan));
      ring.rotation.x = Math.PI / 2.35;
      m.add(ring);
      m.userData.ring = ring;
    });
    // 5 · satellites
    mk((m) => {
      const sats = [];
      for (let i = 0; i < 3; i++) {
        const s = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), std('#221505', { emissive: CO.gold, ei: 2 }));
        m.add(s);
        sats.push(s);
      }
      m.userData.sats = sats;
    });
    // 6 · spikes + second ring
    mk((m) => {
      for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.52, 10), std('#2a1a05', { emissive: CO.gold, ei: 1.6 }));
        spike.position.set(sx * size * 0.46, size / 2 + 0.26, sz * size * 0.46);
        m.add(spike);
      }
      const ring2 = new THREE.Mesh(new THREE.TorusGeometry(size * 0.95, 0.032, 10, 72), basic(CO.gold));
      ring2.rotation.set(0.5, 0.3, 0.9);
      m.add(ring2);
      m.userData.ring2 = ring2;
    });
    return { g, core, edges, face, halo, mods };
  }

  const hero = makeCube();
  hero.g.visible = false;
  scene.add(hero.g);

  function setMods(rig, list, times, t) {
    for (let i = 0; i < rig.mods.length; i++) {
      const m = rig.mods[i];
      const k0 = list.indexOf(i);
      if (k0 < 0) {
        m.visible = false;
        continue;
      }
      const at = times[k0] ?? -1e9;
      const k = span(t, at, at + 0.34);
      m.visible = k > 0;
      if (k > 0) m.scale.setScalar(k >= 1 ? 1 : Math.max(0.001, ease.outBack(k)));
    }
  }
  function animateCube(rig, t) {
    for (const m of rig.mods) {
      if (!m.visible) continue;
      const u = m.userData;
      if (u.spin) {
        u.spin.badge.rotation.y = t * 2.4;
        u.spin.badge.rotation.x = 0.5;
        u.spin.ring.rotation.z = t * 1.2;
      }
      if (u.tip) u.tip.material.emissiveIntensity = 2 + 2 * Math.max(0, Math.sin(t * 5));
      if (u.ring) u.ring.rotation.z = t * 0.9;
      if (u.ring2) u.ring2.rotation.y = t * 0.7;
      if (u.sats) u.sats.forEach((s, i) => {
        const a = t * 1.3 + (i * Math.PI * 2) / 3;
        s.position.set(Math.cos(a) * 1.15, Math.sin(a * 1.7) * 0.35, Math.sin(a) * 1.15);
      });
    }
  }

  /* ───────────────────────── robotic arms ───────────────────────── */

  const armMat = std('#141b30', { metal: 0.9, rough: 0.3 });
  const armMat2 = std('#1c2545', { metal: 0.9, rough: 0.28 });
  const arms = [];
  function buildArm(i) {
    const root = new THREE.Group();
    root.position.set(0, G, (i % 2 === 0 ? 1 : -1) * 2.15);
    root.rotation.y = i % 2 === 0 ? Math.PI : 0; // local +z points at the belt
    scene.add(root);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.5, 0.72, 24), armMat);
    base.position.y = 0.36;
    root.add(base);
    const shoulder = new THREE.Group();
    shoulder.position.y = 0.85;
    root.add(shoulder);
    const joint = new THREE.Mesh(new THREE.SphereGeometry(0.34, 20, 16), armMat2);
    shoulder.add(joint);
    const up = new THREE.Group();
    shoulder.add(up);
    const upMesh = box(0.3, 2.0, 0.36, armMat);
    upMesh.position.y = 1.0;
    up.add(upMesh);
    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.27, 18, 14), armMat2);
    elbow.position.y = 2.0;
    up.add(elbow);
    const fore = new THREE.Group();
    fore.position.y = 2.0;
    up.add(fore);
    const foreMesh = box(0.24, 1.7, 0.3, armMat2);
    foreMesh.position.y = 0.85;
    fore.add(foreMesh);
    const tip = new THREE.Group();
    tip.position.y = 1.74;
    fore.add(tip);
    const tool = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.42, 12), std('#2a1a05', { emissive: CO.gold, ei: 1.4, metal: 0.6, rough: 0.3 }));
    tool.rotation.x = Math.PI;
    tool.position.y = -0.2;
    tip.add(tool);
    const glow = glowSprite(CO.gold, 0, 1.3);
    tip.add(glow);
    const arm = { root, shoulder, up, fore, tip, glow, i, strikes: [], rest: [3.5, 1.0], hit: [2.52, 2.0] };
    arms.push(arm);
    return arm;
  }
  for (let i = 0; i < 4; i++) {
    const a = buildArm(i);
    a.root.visible = false;
  }
  const _tip = new THREE.Vector3();
  function armPose(arm, t) {
    let lift = 0;
    for (const ts of arm.strikes) {
      const pre = smooth(0, 1, span(t, ts - 0.36, ts));
      const post = 1 - ease.outCubic(span(t, ts + 0.07, ts + 0.66));
      const k = pre * post;
      if (k > lift) lift = k;
    }
    const sway = Math.sin(t * 1.25 + arm.i * 1.9) * 0.07;
    const ty = lerp(arm.rest[0] + sway, arm.hit[0], lift);
    const tz = lerp(arm.rest[1] + sway * 0.5, arm.hit[1], lift);
    // two-bone IK in the local (y, z) plane
    const sy = 0.85;
    const L1 = 2.0;
    const L2 = 1.76;
    let dy = ty - sy;
    let dz = tz;
    let d = Math.hypot(dy, dz);
    d = clamp(d, 0.4, L1 + L2 - 0.02);
    const a0 = Math.atan2(dz, dy);
    const cosE = clamp((d * d + L1 * L1 - L2 * L2) / (2 * d * L1), -1, 1);
    const e = Math.acos(cosE);
    const a = a0 + e;
    const ey = L1 * Math.cos(a);
    const ez = L1 * Math.sin(a);
    const a2 = Math.atan2(tz - ez, ty - sy - ey);
    arm.up.rotation.x = a;
    arm.fore.rotation.x = a2 - a;
    arm.glow.material.opacity = lift * lift * 0.95;
  }
  function autoStrikes(arm, t0, t1, period, phase) {
    const out = [];
    for (let s = t0 + phase; s < t1 + 0.4; s += period) out.push(s);
    arm.strikes = out;
  }

  /* sparks */
  const sparks = (() => {
    const MAXE = 8;
    const PER = 40;
    const N = MAXE * PER;
    const pos = new Float32Array(N * 3);
    const col = new Float32Array(N * 3);
    const dirs = new Float32Array(N * 3);
    const r = rng(555);
    for (let i = 0; i < N; i++) {
      const a = r() * Math.PI * 2;
      const b2 = Math.acos(2 * r() - 1);
      const v = 0.8 + r() * 2.6;
      dirs[i * 3] = Math.sin(b2) * Math.cos(a) * v;
      dirs[i * 3 + 1] = Math.abs(Math.cos(b2)) * v * 1.2 + 0.4;
      dirs[i * 3 + 2] = Math.sin(b2) * Math.sin(a) * v;
      pos[i * 3 + 1] = -999;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const points = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.17, map: dotTex, vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    points.frustumCulled = false;
    scene.add(points);
    let emits = [];
    const colA = new THREE.Color();
    const colB = new THREE.Color('#fff2cc');
    return {
      set(list) {
        emits = list.slice(0, MAXE);
      },
      update(t) {
        let i = 0;
        for (let e = 0; e < MAXE; e++) {
          const em = emits[e];
          for (let j = 0; j < PER; j++, i++) {
            if (!em) {
              pos[i * 3 + 1] = -999;
              continue;
            }
            const dt = t - em.at;
            if (dt < 0 || dt > 0.8) {
              pos[i * 3 + 1] = -999;
              continue;
            }
            const sp = (em.speed ?? 1) * 0.6;
            pos[i * 3] = em.o.x + dirs[i * 3] * dt * sp;
            pos[i * 3 + 1] = em.o.y + dirs[i * 3 + 1] * dt * sp - 4.4 * dt * dt;
            pos[i * 3 + 2] = em.o.z + dirs[i * 3 + 2] * dt * sp;
            const k = Math.max(0, 1 - dt / 0.8);
            colA.set(em.color || '#FFD27A').lerp(colB, Math.max(0, 1 - dt * 3) * 0.5);
            col[i * 3] = colA.r * k * 1.6;
            col[i * 3 + 1] = colA.g * k * 1.6;
            col[i * 3 + 2] = colA.b * k * 1.6;
          }
        }
        geo.attributes.position.needsUpdate = true;
        geo.attributes.color.needsUpdate = true;
      },
    };
  })();

  /* ───────────────────────── overhead counter + prompt chips ───────────────────────── */

  const counterSurf = surface(1280, 340, WUI.drawCounter);
  const counterGrp = new THREE.Group();
  counterGrp.position.set(-3.4, 4.35, 0.2);
  counterGrp.rotation.y = 0.1;
  scene.add(counterGrp);
  const counterPlane = planeWith(counterSurf, 6.4, 1.7);
  counterGrp.add(counterPlane);
  const counterGlow = glowSprite(CO.cobalt, 0.22, 9, 4.2);
  counterGlow.position.z = -0.4;
  counterGrp.add(counterGlow);
  for (const x of [-2.6, 2.6]) {
    const post = box(0.1, 0.9, 0.1, std('#101728', { metal: 0.8, rough: 0.4 }));
    post.position.set(x, 1.2, -0.3);
    counterGrp.add(post);
  }
  function setCounter(s) {
    WUI.drawCounter(counterSurf.ctx, counterSurf.width, counterSurf.height, s);
    counterSurf.texture.needsUpdate = true;
  }

  const promptChips = [];
  for (let i = 0; i < 4; i++) {
    const surf = surface(1024, 256, WUI.drawPromptChip);
    const m = planeWith(surf, 4.4, 1.1);
    m.visible = false;
    m.renderOrder = 6;
    scene.add(m);
    promptChips.push({ mesh: m, surf, text: '' });
  }
  function showPromptChip(i, text, x, y, z, k) {
    const c = promptChips[i];
    if (k <= 0 || k >= 1) {
      c.mesh.visible = false;
      return;
    }
    if (c.text !== text) {
      c.text = text;
      WUI.drawPromptChip(c.surf.ctx, c.surf.width, c.surf.height, { text, k: 1, color: k > 0.5 ? CO.gold : CO.gold });
      c.surf.texture.needsUpdate = true;
    }
    const pop = ease.outBack(sat(k * 2.2));
    c.mesh.visible = true;
    c.mesh.position.set(x, y + (1 - pop) * -0.4, z + 0.2);
    c.mesh.scale.setScalar(lerp(0.6, 1, pop));
    c.mesh.material.opacity = Math.min(1, k * 5) * (1 - smooth(0.72, 1, k));
  }

  /* ───────────────────────── concrete wall + neon sign + paperweight pile ───────────────────────── */

  const concreteSurf = surface(512, 512, WUI.drawConcrete, { transparent: false });
  concreteSurf.texture.wrapS = concreteSurf.texture.wrapT = THREE.RepeatWrapping;
  concreteSurf.texture.repeat.set(2.2, 1);
  const wallGrp = new THREE.Group();
  scene.add(wallGrp);
  {
    const w = new THREE.Mesh(new THREE.BoxGeometry(1.0, 6.6, 34), new THREE.MeshStandardMaterial({ map: concreteSurf.texture, color: '#c8ccd6', roughness: 0.92, metalness: 0.05, envMapIntensity: 0.35 }));
    w.position.set(WALL_X, G + 3.3, 0);
    wallGrp.add(w);
    const cap = box(1.3, 0.34, 34.4, std('#20242e', { metal: 0.25, rough: 0.8 }));
    cap.position.set(WALL_X, G + 6.77, 0);
    wallGrp.add(cap);
    // curb
    const curb = box(1.6, 0.3, 34.6, std('#171b24', { metal: 0.2, rough: 0.85 }));
    curb.position.set(WALL_X, G + 0.15, 0);
    wallGrp.add(curb);
  }
  const signSurf = surface(1024, 300, WUI.drawCustomerSign);
  const signGrp = new THREE.Group();
  signGrp.position.set(WALL_X - 0.75, 6.55, 0);
  signGrp.rotation.y = -Math.PI / 2;
  scene.add(signGrp);
  const signPlane = planeWith(signSurf, 5.4, 1.58);
  signGrp.add(signPlane);
  const signGlow = glowSprite(CO.red, 0.3, 7.5, 3.2);
  signGlow.position.z = -0.3;
  signGrp.add(signGlow);
  for (const z of [-1.9, 1.9]) {
    const post = box(0.12, 1.25, 0.12, std('#101728', { metal: 0.8, rough: 0.4 }));
    post.position.set(z, -0.92, -0.1);
    signGrp.add(post);
  }
  function setSign(glow, flick = 1) {
    WUI.drawCustomerSign(signSurf.ctx, signSurf.width, signSurf.height, { glow: 1, flick });
    signSurf.texture.needsUpdate = true;
    signPlane.material.opacity = glow;
    signGlow.material.opacity = 0.28 * glow * flick;
  }

  const pileGrp = new THREE.Group();
  scene.add(pileGrp);
  const pileCubes = [];
  {
    const r = rng(808);
    const spots = [
      [6.0, -1.9, 0, 0.3],
      [6.1, 1.6, 0, -0.4],
      [5.75, 0.2, 0, 0.1],
      [5.35, -0.9, 0, 0.7],
      [5.5, 1.0, 0, -0.2],
      [5.95, 0.75, 1, 0.4],
      [6.05, -0.7, 1, -0.25],
      [5.7, -0.1, 2, 0.55],
      [6.2, 2.4, 0, 0.9],
    ];
    for (const [x, z, lvl, rot] of spots) {
      const c = makeCube(0.95, { simple: true });
      c.g.position.set(x, G + 0.475 + lvl * 0.95, z);
      c.g.rotation.set((r() - 0.5) * 0.25, rot, (r() - 0.5) * 0.25);
      c.halo.material.opacity = 0.16 + r() * 0.14;
      pileGrp.add(c.g);
      pileCubes.push(c);
    }
  }

  /* ───────────────────────── the glass dome ───────────────────────── */

  const domeGrp = new THREE.Group();
  domeGrp.position.copy(DOME_C);
  scene.add(domeGrp);
  const domeMat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color('#5fd8ff') }, uAlpha: { value: 0.85 }, uPower: { value: 2.6 } },
    vertexShader: 'varying vec3 vN; varying vec3 vP; void main(){ vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vP = mv.xyz; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform vec3 uColor; uniform float uAlpha; uniform float uPower; varying vec3 vN; varying vec3 vP; void main(){ float f = pow(1.0 - abs(dot(normalize(vN), normalize(-vP))), uPower); gl_FragColor = vec4(uColor * f, f * uAlpha); }',
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const domeShell = new THREE.Mesh(new THREE.SphereGeometry(DOME_R, 64, 48), domeMat);
  domeGrp.add(domeShell);
  const domeWire = new THREE.LineSegments(
    new THREE.WireframeGeometry(new THREE.IcosahedronGeometry(DOME_R + 0.06, 2)),
    new THREE.LineBasicMaterial({ color: '#7fe0ff', transparent: true, opacity: 0.085, toneMapped: false }),
  );
  domeGrp.add(domeWire);
  const domeLightGold = new THREE.PointLight(CO.gold, 0, 40, 1.6);
  domeLightGold.position.set(-6, 3.2, 1.5);
  domeGrp.add(domeLightGold);
  const domeLightCyan = new THREE.PointLight(CO.cyan, 0, 36, 1.6);
  domeLightCyan.position.set(1, 3.4, -2);
  domeGrp.add(domeLightCyan);
  const domeHaloGold = glowSprite(CO.gold, 0.35, 22, 12);
  domeHaloGold.position.set(-6, 2.4, 0);
  domeGrp.add(domeHaloGold);
  const domeHaloCyan = glowSprite(CO.cyan, 0.3, 20, 11);
  domeHaloCyan.position.set(2, 2.6, -1);
  domeGrp.add(domeHaloCyan);

  function setDome(k, warm = 0.5) {
    domeGrp.visible = k > 0.01;
    domeMat.uniforms.uAlpha.value = 0.85 * k;
    domeWire.material.opacity = 0.085 * k;
    domeLightGold.intensity = 150 * k * (0.6 + warm * 0.7);
    domeLightCyan.intensity = 120 * k * (1 - warm * 0.35);
    domeHaloGold.material.opacity = 0.34 * k * (0.5 + warm * 0.8);
    domeHaloCyan.material.opacity = 0.3 * k;
    gate.domeSolid = k > 0.5;
  }

  /* dome shards for the shatter */
  const shardCount = 190;
  const shardGeo = new THREE.BufferGeometry();
  shardGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.42, -0.3, 0, 0.44, -0.22, 0.04, 0.02, 0.46, 0]), 3));
  shardGeo.computeVertexNormals();
  const shards = new THREE.InstancedMesh(
    shardGeo,
    new THREE.MeshPhysicalMaterial({ color: '#c8f0ff', emissive: '#5fd8ff', emissiveIntensity: 0.55, metalness: 0.2, roughness: 0.1, transparent: true, opacity: 0.7, side: THREE.DoubleSide, clearcoat: 1 }),
    shardCount,
  );
  shards.visible = false;
  shards.frustumCulled = false;
  scene.add(shards);
  const shardData = (() => {
    const r = rng(3131);
    const out = [];
    for (let i = 0; i < shardCount; i++) {
      const a = r() * Math.PI * 2;
      const b2 = Math.acos(2 * r() - 1);
      const n = new THREE.Vector3(Math.sin(b2) * Math.cos(a), Math.abs(Math.cos(b2)) * 0.9 + 0.1, Math.sin(b2) * Math.sin(a)).normalize();
      out.push({ n, pos: n.clone().multiplyScalar(DOME_R), sp: 3.5 + r() * 8, rot: new THREE.Euler(r() * 6.28, r() * 6.28, r() * 6.28), spin: (r() - 0.5) * 5, delay: r() * 0.22, size: 0.7 + r() * 1.8 });
    }
    return out;
  })();
  function updateShards(t, tShatter) {
    const dt0 = t - tShatter;
    if (dt0 < 0 || dt0 > 5.5) {
      shards.visible = false;
      return;
    }
    shards.visible = true;
    const k = dt0;
    shards.material.opacity = 0.75 * (1 - smooth(2.6, 5.2, k));
    for (let i = 0; i < shardCount; i++) {
      const s = shardData[i];
      const dt = Math.max(0, k - s.delay);
      const dist = s.sp * (1 - Math.exp(-dt * 1.4)) + 0.4;
      const yDrop = 4.2 * dt * dt;
      dummy.position.set(DOME_C.x + s.pos.x + s.n.x * dist, Math.max(G + 0.08, DOME_C.y + s.pos.y + s.n.y * dist - yDrop), DOME_C.z + s.pos.z + s.n.z * dist);
      dummy.rotation.set(s.rot.x + s.spin * dt, s.rot.y + s.spin * dt * 0.7, s.rot.z + s.spin * dt * 1.2);
      dummy.scale.setScalar(s.size * (1 - smooth(3.6, 5.4, k)));
      dummy.updateMatrix();
      shards.setMatrixAt(i, dummy.matrix);
    }
    shards.instanceMatrix.needsUpdate = true;
  }

  /* ───────────────────────── storefront doors ───────────────────────── */

  const paidSurf = surface(640, 280, (ctx, w, h) => WUI.drawPlate(ctx, w, h, { text: 'PAID', sub: '$29 / month', color: CO.mint, size: 90 }));
  const openSurf = surface(560, 200, (ctx, w, h) => WUI.drawPlate(ctx, w, h, { text: 'OPEN', color: CO.gold, size: 84, mono: false }));
  const awningSurf = surface(512, 64, WUI.drawAwning, { transparent: false });

  function makeDoor(z) {
    const g = new THREE.Group();
    g.position.set(DOOR_X, G, z);
    g.rotation.y = -Math.PI / 2; // local +z → world -x (faces the factory)
    scene.add(g);
    const frameMat = std('#131a2c', { metal: 0.92, rough: 0.28 });
    for (const x of [-2.2, 2.2]) {
      const pillar = box(0.5, 4.7, 0.55, frameMat);
      pillar.position.set(x, 2.35, 0);
      g.add(pillar);
      const strip = box(0.07, 4.3, 0.06, basic(CO.gold));
      strip.position.set(x * 0.86, 2.3, 0.3);
      g.add(strip);
    }
    const lintel = box(5.0, 0.55, 0.65, frameMat);
    lintel.position.set(0, 4.95, 0);
    g.add(lintel);
    // warm interior
    const warm = new THREE.Mesh(
      new THREE.PlaneGeometry(3.9, 4.5),
      addBasic('#FFB43C', { map: glowTex, opacity: 0.85 }),
    );
    warm.position.set(0, 2.2, -0.35);
    g.add(warm);
    const warmCore = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 3.4), addBasic('#FFE3B0', { map: glowTex, opacity: 0.8 }));
    warmCore.position.set(0, 1.5, -0.2);
    g.add(warmCore);
    const dLight = new THREE.PointLight('#FFB43C', 120, 22, 1.8);
    dLight.position.set(0, 2.2, 1.4);
    g.add(dLight);
    // awning
    const awn = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.1, 1.5), new THREE.MeshStandardMaterial({ map: awningSurf.texture, roughness: 0.7, metalness: 0.05 }));
    awn.position.set(0, 5.35, 0.72);
    awn.rotation.x = 0.36;
    g.add(awn);
    // signs
    const paid = planeWith(paidSurf, 3.1, 1.36);
    paid.position.set(0, 6.55, 0.25);
    g.add(paid);
    const paidGlow = glowSprite(CO.mint, 0.25, 5, 2.6);
    paidGlow.position.set(0, 6.55, 0.1);
    g.add(paidGlow);
    const open = planeWith(openSurf, 2.0, 0.72);
    open.position.set(1.0, 4.18, 0.42);
    g.add(open);
    // light pool
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(11, 8), addBasic('#FFB43C', { map: glowTex, opacity: 0.5 }));
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(0, 0.035, 3.2);
    g.add(pool);
    g.visible = false;
    return { g, paid, paidGlow, open, warm, warmCore, dLight, pool };
  }
  const doors = [makeDoor(0), makeDoor(-6), makeDoor(6)];

  function setDoors(list, { brightness = 1, paidK = 0, openK = 1 } = {}) {
    doors.forEach((d, i) => {
      const on = list.includes(i);
      d.g.visible = on;
      if (!on) return;
      d.dLight.intensity = 120 * brightness;
      d.warm.material.opacity = 0.8 * brightness;
      d.warmCore.material.opacity = 0.7 * brightness;
      d.pool.material.opacity = 0.45 * brightness;
      d.paid.material.opacity = 0.35 + 0.65 * paidK;
      d.paidGlow.material.opacity = 0.1 + 0.55 * paidK;
      d.paid.scale.setScalar(0.9 + 0.16 * paidK);
      d.open.material.opacity = openK;
    });
  }

  /* extra lanes for the flood shot */
  const lanesGrp = new THREE.Group();
  scene.add(lanesGrp);
  for (const z of [-6, 6]) {
    const deck = box(BELT_X1 - BELT_X0, 0.5, 2.2, std('#0a0f1d', { metal: 0.9, rough: 0.32 }));
    deck.position.set((BELT_X0 + BELT_X1) / 2, BELT_TOP - 0.36, z);
    lanesGrp.add(deck);
    for (const rz of [-1.16, 1.16]) {
      const rail = box(BELT_X1 - BELT_X0, 0.11, 0.12, basic('#2c47d8'));
      rail.position.set((BELT_X0 + BELT_X1) / 2, BELT_TOP - 0.1, z + rz);
      lanesGrp.add(rail);
    }
    const top = new THREE.Mesh(new THREE.PlaneGeometry(BELT_X1 - BELT_X0, 2.0), basic('#ffffff', { map: beltSurf.texture }));
    top.rotation.x = -Math.PI / 2;
    top.position.set((BELT_X0 + BELT_X1) / 2, BELT_TOP, z);
    lanesGrp.add(top);
  }
  lanesGrp.visible = false;

  /* glowing pathways from the city to the doors */
  const pathSurf = surface(512, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(255,180,60,0)');
    g.addColorStop(0.3, 'rgba(255,190,80,0.65)');
    g.addColorStop(0.5, 'rgba(255,236,190,0.95)');
    g.addColorStop(0.7, 'rgba(255,190,80,0.65)');
    g.addColorStop(1, 'rgba(255,180,60,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    for (let x = 0; x < w; x += 64) ctx.fillRect(x + 18, h / 2 - 6, 28, 12);
  });
  pathSurf.texture.wrapS = THREE.RepeatWrapping;
  pathSurf.texture.repeat.set(3, 1);
  const pathMat = addBasic('#ffffff', { map: pathSurf.texture, opacity: 0 });
  function makePath(x, z, len) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(len, 3.0), pathMat);
    p.rotation.x = -Math.PI / 2;
    p.rotation.z = Math.PI / 2;
    p.position.set(x, G + 0.05, z);
    p.renderOrder = 1;
    scene.add(p);
    p.visible = false;
    return p;
  }
  const pathOut = [makePath(20.6, 0, 27), makePath(20.6, -6, 27), makePath(20.6, 6, 27)];
  const pathIn = makePath(-23.0, 0, 20);
  function setPaths(k, list = 'all') {
    pathMat.opacity = 0.75 * k;
    pathMat.map.offset.x = -(performance.now() * 0.00013) % 1;
    const show = (p) => {
      p.visible = k > 0.02;
    };
    if (list === 'all') {
      pathOut.forEach(show);
      show(pathIn);
    } else if (list === 'out') {
      pathOut.forEach(show);
      pathIn.visible = false;
    } else if (list === 'out0') {
      pathOut.forEach((p, i) => (p.visible = i === 0 && k > 0.02));
      pathIn.visible = false;
    } else {
      pathOut.forEach((p) => (p.visible = false));
      pathIn.visible = k > 0.02;
    }
  }

  /* ───────────────────────── LAUNCH lever console ───────────────────────── */

  const leverGrp = new THREE.Group();
  leverGrp.position.set(-11.4, G, 3.5);
  leverGrp.rotation.y = 0.45;
  scene.add(leverGrp);
  let leverPivot;
  {
    const ped = rbox(1.9, 1.05, 1.35, 0.07, std('#0c1222', { metal: 0.9, rough: 0.3 }));
    ped.position.y = 0.52;
    leverGrp.add(ped);
    const topPlate = box(2.05, 0.14, 1.5, std('#182241', { metal: 0.9, rough: 0.25 }));
    topPlate.position.y = 1.1;
    leverGrp.add(topPlate);
    for (let i = 0; i < 3; i++) {
      const led = box(0.16, 0.05, 0.16, basic(i === 0 ? CO.red : CO.gold));
      led.position.set(-0.7 + i * 0.28, 1.19, 0.52);
      leverGrp.add(led);
    }
    const labelSurf = surface(560, 170, (ctx, w, h) => WUI.drawPlate(ctx, w, h, { text: 'LAUNCH', color: CO.red, size: 92 }));
    const label = planeWith(labelSurf, 1.7, 0.52);
    label.position.set(0, 0.62, 0.69);
    leverGrp.add(label);
    const housing = box(0.56, 0.42, 0.7, std('#182241', { metal: 0.9, rough: 0.25 }));
    housing.position.set(0.55, 1.28, 0);
    leverGrp.add(housing);
    leverPivot = new THREE.Group();
    leverPivot.position.set(0.55, 1.32, 0);
    leverGrp.add(leverPivot);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 1.55, 14), std('#aab4cc', { metal: 0.95, rough: 0.2 }));
    shaft.position.y = 0.78;
    leverPivot.add(shaft);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.24, 24, 18), std('#3a0a10', { emissive: CO.red, ei: 1.9, metal: 0.4, rough: 0.3 }));
    knob.position.y = 1.6;
    leverPivot.add(knob);
    const kg = glowSprite(CO.red, 0.45, 1.6);
    kg.position.y = 1.6;
    leverPivot.add(kg);
  }
  function setLever(k) {
    leverPivot.rotation.z = lerp(-0.42, 0.92, k);
  }

  /* ───────────────────────── overhead spotlights ───────────────────────── */

  const coneSurf = surface(128, 512, WUI.drawCone);
  const spotsGrp = new THREE.Group();
  scene.add(spotsGrp);
  const spots = [];
  for (let i = 0; i < 3; i++) {
    const x = -7.2 + i * 4.2;
    const light = new THREE.SpotLight('#dfe6ff', 0, 34, 0.6, 0.65, 0.4);
    light.position.set(x, 9.4, 0.6);
    light.target.position.set(x, -0.4, 0);
    spotsGrp.add(light);
    spotsGrp.add(light.target);
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(3.1, 9.6, 40, 1, true),
      new THREE.MeshBasicMaterial({ map: coneSurf.texture, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, color: '#cfe0ff' }),
    );
    cone.position.set(x, 9.4 - 4.8, 0.6);
    cone.renderOrder = 1;
    spotsGrp.add(cone);
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 0.62, 16), std('#141b30', { metal: 0.9, rough: 0.3 }));
    can.position.set(x, 9.55, 0.6);
    spotsGrp.add(can);
    spots.push({ light, cone, can });
  }
  function setSpots(k, flicker = 0) {
    spotsGrp.visible = k > 0.005;
    spots.forEach((s, i) => {
      const f = flicker ? 0.72 + 0.28 * Math.sin(flicker * 9 + i * 2.1) : 1;
      s.light.intensity = 900 * k * f;
      s.cone.material.opacity = 0.62 * k * f;
      s.cone.visible = k > 0.02;
      s.can.visible = k > 0.02;
    });
  }

  /* ───────────────────────── confetti ───────────────────────── */

  const CONF = 260;
  const confetti = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.17, 0.25), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), CONF);
  confetti.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  confetti.frustumCulled = false;
  confetti.visible = false;
  scene.add(confetti);
  const confData = (() => {
    const r = rng(777);
    const pal = [new THREE.Color(CO.cobaltHi), new THREE.Color(CO.gold), new THREE.Color('#ffffff'), new THREE.Color(CO.cyan), new THREE.Color(CO.gold)];
    const out = [];
    for (let i = 0; i < CONF; i++) {
      confetti.setColorAt(i, pal[Math.floor(r() * pal.length)]);
      out.push({ x0: -11 + r() * 15, z0: -3.4 + r() * 6.8, vx: (r() - 0.5) * 2.4, vz: (r() - 0.5) * 2.0, delay: r() * 1.1, ph: r() * 6.28, spin: 2 + r() * 6, sway: 0.2 + r() * 0.4 });
    }
    return out;
  })();
  confetti.instanceColor.needsUpdate = true;
  function updateConfetti(t, t0) {
    const dt0 = t - t0;
    if (dt0 < 0 || dt0 > 15) {
      confetti.visible = false;
      return;
    }
    confetti.visible = true;
    for (let i = 0; i < CONF; i++) {
      const p = confData[i];
      const dt = dt0 - p.delay;
      if (dt < 0) {
        dummy.position.set(p.x0, 12, p.z0);
        dummy.scale.setScalar(0.001);
      } else {
        const y = 9.6 - (2.6 * dt + 0.9 * dt * dt);
        const ground = G + 0.03 + (i % 3) * 0.012;
        if (y <= ground) {
          dummy.position.set(p.x0 + p.vx * dt + Math.sin(dt * 2 + p.ph) * p.sway * 0.2, ground, p.z0 + p.vz * dt);
          dummy.rotation.set(-Math.PI / 2, 0, p.ph);
        } else {
          dummy.position.set(p.x0 + p.vx * dt + Math.sin(dt * 2.4 + p.ph) * p.sway, y, p.z0 + p.vz * dt + Math.cos(dt * 2 + p.ph) * p.sway);
          dummy.rotation.set(dt * p.spin + p.ph, dt * p.spin * 0.6, p.ph);
        }
        dummy.scale.setScalar(1);
      }
      dummy.updateMatrix();
      confetti.setMatrixAt(i, dummy.matrix);
    }
    confetti.instanceMatrix.needsUpdate = true;
  }

  /* ───────────────────────── the giant revenue monitor ───────────────────────── */

  const monitorSurf = surface(1400, 787, WUI.drawMonitor, { transparent: false });
  const monitorGrp = new THREE.Group();
  scene.add(monitorGrp);
  {
    const bezel = rbox(9.5, 5.5, 0.22, 0.09, std('#05070f', { metal: 0.6, rough: 0.35 }));
    bezel.position.set(WALL_X - 0.66, 3.0, 0);
    bezel.rotation.y = -Math.PI / 2;
    monitorGrp.add(bezel);
    const screen = planeWith(monitorSurf, 8.9, 5.0);
    screen.position.set(WALL_X - 0.8, 3.0, 0);
    screen.rotation.y = -Math.PI / 2;
    monitorGrp.add(screen);
    const glow = glowSprite(CO.cobalt, 0.3, 13, 7.6);
    glow.position.set(WALL_X - 1.5, 3.0, 0);
    monitorGrp.add(glow);
    // side brackets
    for (const z of [-4.2, 4.2]) {
      const br = box(0.3, 1.4, 0.5, std('#101728', { metal: 0.85, rough: 0.3 }));
      br.position.set(WALL_X - 0.5, 3.0, z * 0.92);
      monitorGrp.add(br);
    }
  }
  monitorGrp.visible = false;

  const hypeCards = (() => {
    const texts = ['+$19 · Pro plan', '+$49 · Team plan', '+$19 · Pro plan', '+$199 · Yearly', '+$9 · Hobby', '+$19 · Pro plan', '+$29 · Team', '+$49 · Team plan', '+$19 · Pro plan', '+$99 · Agency'];
    return texts.map((text, i) => ({ text, at: 0.12 + i * 0.36, slot: i % 5, right: '', idx: i }));
  })();
  function monitorState(t, beat) {
    if (beat.mode === 'silence') {
      return {
        mode: 'silence',
        t,
        flash: 1 - span(t, 289.7, 290.9),
        drop: pulse(span(t, 304.4, 305.8)) + pulse(span(t, 308.4, 309.8)),
      };
    }
    if (beat.mode === 'buzz') {
      return {
        mode: 'buzz',
        t,
        buzz: pulse(span(t, 311.9, 313.3)) + pulse(span(t, 314.9, 316.0)),
        card: span(t, 317.2, 317.9),
        drop: span(t, 325.4, 326.2),
      };
    }
    // launch hype
    const tStart = 278.2;
    if (t < tStart) return { mode: 'silence', t, flash: 0, drop: 0 };
    const since = t - tStart;
    const cards = hypeCards
      .map((c) => {
        const kIn = span(since, c.at, c.at + 0.22);
        const kOut = 1 - span(since, c.at + 2.3, c.at + 2.7);
        return { ...c, k: kIn * kOut };
      })
      .filter((c) => c.k > 0.01);
    return {
      mode: 'hype',
      t,
      since,
      cards,
      crash: span(since, 3.7, 4.0) * (1 - span(since, 6.2, 6.6)),
      forbes: span(since, 6.8, 7.1) * (1 - span(since, 10.0, 10.6)),
      flash: Math.max(0, 1 - since * 4),
    };
  }
  function setMonitor(t, beat) {
    const s = monitorState(t, beat);
    WUI.drawMonitor(monitorSurf.ctx, monitorSurf.width, monitorSurf.height, s);
    monitorSurf.texture.needsUpdate = true;
  }

  /* ───────────────────────── the 3D button pedestal ───────────────────────── */

  const buttonGrp = new THREE.Group();
  buttonGrp.position.set(-9.6, G, 3.3);
  buttonGrp.rotation.y = 0.32;
  scene.add(buttonGrp);
  const btnRings = [];
  let btnDisc;
  let btnGlow;
  {
    const ped = rbox(2.7, 0.95, 2.3, 0.08, std('#0b1020', { metal: 0.9, rough: 0.3 }));
    ped.position.y = 0.48;
    buttonGrp.add(ped);
    const plate = box(3.0, 0.12, 2.6, std('#141d38', { metal: 0.85, rough: 0.32 }));
    plate.position.y = 1.0;
    buttonGrp.add(plate);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.07, 16, 64), std('#1b2a55', { metal: 0.95, rough: 0.25 }));
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 1.1;
    buttonGrp.add(rim);
    btnDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.86, 0.2, 48), std('#152352', { metal: 0.85, rough: 0.3 }));
    btnDisc.position.y = 1.2;
    buttonGrp.add(btnDisc);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.78, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), std('#142570', { emissive: '#3552e8', ei: 1.15, metal: 0.45, rough: 0.28 }));
    cap.scale.y = 0.45;
    cap.position.y = 1.3;
    buttonGrp.add(cap);
    btnGlow = glowSprite(CO.cobalt, 0.4, 4.2);
    btnGlow.position.y = 1.7;
    buttonGrp.add(btnGlow);
    // the ridiculous animation: two orbit rings + sparkles
    for (let i = 0; i < 2; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.04 + i * 0.26, 0.035, 12, 64), basic(i ? CO.cyan : CO.gold));
      ring.position.y = 1.45;
      ring.rotation.x = Math.PI / 2;
      ring.visible = false;
      buttonGrp.add(ring);
      btnRings.push(ring);
    }
    for (let i = 0; i < 3; i++) {
      const sp = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), std('#2a1a05', { emissive: CO.gold, ei: 2.4 }));
      sp.visible = false;
      buttonGrp.add(sp);
      btnRings.push(sp);
    }
  }
  const clicksSurf = surface(640, 360, WUI.drawClicks);
  const clicksGrp = new THREE.Group();
  clicksGrp.position.set(-9.6, G + 3.35, 3.4);
  clicksGrp.rotation.y = 0.28;
  scene.add(clicksGrp);
  clicksGrp.add(planeWith(clicksSurf, 2.7, 1.52));
  clicksGrp.visible = false;

  /* ───────────────────────── split-screen vignettes ───────────────────────── */

  // left: one exhausted builder wrenching bolts onto an overgrown cube
  const splitL = new THREE.Group();
  splitL.position.set(SPLIT_L, G, 0);
  scene.add(splitL);
  const slL = { wrench: null, torso: null, lamp: null, debris: [], cube: null };
  {
    const deck = box(9.5, 0.5, 2.4, std('#0a0f1d', { metal: 0.9, rough: 0.32 }));
    deck.position.set(0.4, -0.34, 0);
    splitL.add(deck);
    for (const z of [-1.3, 1.3]) {
      const rail = box(9.5, 0.12, 0.13, basic('#7a2b35'));
      rail.position.set(0.4, -0.12, z);
      splitL.add(rail);
    }
    const top = new THREE.Mesh(new THREE.PlaneGeometry(9.5, 2.2), basic('#ffffff', { map: beltSurf.texture, color: '#9a7b86' }));
    top.rotation.x = -Math.PI / 2;
    top.position.set(0.4, BELT_TOP, 0);
    splitL.add(top);

    const cube = makeCube(1.35);
    cube.g.position.set(1.1, CUBE_Y, 0);
    cube.g.rotation.set(0.12, 0.4, -0.08);
    splitL.add(cube.g);
    setMods(cube, [0, 1, 3, 4], [0, 0, 0, 0], 10);
    slL.cube = cube;

    // the builder
    const fig = new THREE.Group();
    fig.position.set(-2.5, 0, 0.35);
    fig.rotation.y = 0.72;
    splitL.add(fig);
    for (const x of [-0.24, 0.24]) {
      const leg = box(0.3, 1.1, 0.34, std('#0e1426', { metal: 0.5, rough: 0.6 }));
      leg.position.set(x, 0.55, 0);
      fig.add(leg);
    }
    const torso = rbox(0.86, 1.25, 0.56, 0.12, std('#16203c', { metal: 0.55, rough: 0.45 }));
    torso.position.y = 1.72;
    fig.add(torso);
    slL.torso = torso;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 24, 18), std('#1d2948', { metal: 0.6, rough: 0.35 }));
    head.position.y = 2.66;
    fig.add(head);
    const visor = box(0.44, 0.12, 0.08, basic(CO.cyan));
    visor.position.set(0, 2.68, 0.33);
    fig.add(visor);
    // arms reaching toward the wrench
    const armA = box(0.22, 1.15, 0.24, std('#16203c', { metal: 0.5, rough: 0.5 }));
    armA.position.set(0.46, 1.92, 0.34);
    armA.rotation.set(-0.75, 0, -0.42);
    fig.add(armA);
    const armB = box(0.2, 1.05, 0.22, std('#131a30', { metal: 0.5, rough: 0.5 }));
    armB.position.set(-0.3, 1.86, 0.42);
    armB.rotation.set(-0.85, 0, 0.4);
    fig.add(armB);

    const wrench = new THREE.Group();
    wrench.position.set(0.35, 1.05, 0.55);
    fig.add(wrench);
    const handle = box(1.05, 0.13, 0.17, std('#93a1bd', { metal: 0.95, rough: 0.25 }));
    handle.position.x = 0.5;
    wrench.add(handle);
    const jaw = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.06, 10, 20, Math.PI * 1.4), std('#93a1bd', { metal: 0.95, rough: 0.25 }));
    jaw.position.x = 1.05;
    jaw.rotation.z = 0.7;
    wrench.add(jaw);
    slL.wrench = wrench;

    const post = box(0.12, 3.6, 0.12, std('#101728', { metal: 0.7, rough: 0.5 }));
    post.position.set(-3.4, 1.8, -0.8);
    splitL.add(post);
    const lamp = glowSprite(CO.red, 0.7, 2.4);
    lamp.position.set(-3.4, 3.7, -0.8);
    splitL.add(lamp);
    const lampMesh = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), std('#3a0a10', { emissive: CO.red, ei: 2.6 }));
    lampMesh.position.set(-3.4, 3.6, -0.8);
    splitL.add(lampMesh);
    slL.lamp = lamp;

    for (let i = 0; i < 6; i++) {
      const d = box(0.13, 0.13, 0.13, std('#2a3350', { metal: 0.8, rough: 0.35 }));
      splitL.add(d);
      slL.debris.push(d);
    }
    const l1 = new THREE.PointLight('#ff8a6a', 95, 26, 1.7);
    l1.position.set(1.6, 2.4, 3.2);
    splitL.add(l1);
    const l2 = new THREE.PointLight(CO.cobalt, 60, 24, 1.8);
    l2.position.set(-3.2, 2.4, 2.6);
    splitL.add(l2);
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(13, 7), addBasic('#7a2b35', { map: glowTex, opacity: 0.35 }));
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(0, 0.03, 0);
    splitL.add(pool);
    splitL.visible = false;
  }

  // right: a sleek team of specialist drones snapping together a clean minimal cube
  const splitR = new THREE.Group();
  splitR.position.set(SPLIT_R, G, 0);
  scene.add(splitR);
  const slR = { drones: [], cube: null };
  {
    const deck = box(9.5, 0.34, 1.9, std('#0b1224', { metal: 0.95, rough: 0.2 }));
    deck.position.set(0, -0.26, 0);
    splitR.add(deck);
    for (const z of [-1.04, 1.04]) {
      const rail = box(9.5, 0.1, 0.1, basic(CO.cyan));
      rail.position.set(0, -0.05, z);
      splitR.add(rail);
    }
    const cube = makeCube(1.06, { simple: true });
    cube.core.material = std('#dfe9ff', { metal: 0.95, rough: 0.12, env: 1.4 });
    cube.core.material.emissive = new THREE.Color('#3d6bff');
    cube.core.material.emissiveIntensity = 0.35;
    cube.edges.material.color.set('#eaf4ff');
    cube.halo.material.color.set(CO.cyan);
    cube.halo.material.opacity = 0.35;
    cube.g.position.set(0.4, 0.58, 0);
    splitR.add(cube.g);
    slR.cube = cube;

    for (let i = 0; i < 3; i++) {
      const d = new THREE.Group();
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.17, 20, 16), std('#0d2233', { emissive: CO.cyan, ei: 2.6, metal: 0.5, rough: 0.2 }));
      d.add(core);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.028, 10, 40), basic(CO.cyan));
      d.add(ring);
      const gs = glowSprite(CO.cyan, 0.6, 1.5);
      d.add(gs);
      splitR.add(d);
      slR.drones.push({ g: d, ring, phase: (i * Math.PI * 2) / 3, speed: 1.5 + i * 0.32 });
    }
    const l1 = new THREE.PointLight(CO.cyan, 100, 26, 1.7);
    l1.position.set(1.8, 2.6, 3.2);
    splitR.add(l1);
    const l2 = new THREE.PointLight(CO.gold, 55, 24, 1.8);
    l2.position.set(-2.6, 1.8, 2.6);
    splitR.add(l2);
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(13, 7), addBasic(CO.cyan, { map: glowTex, opacity: 0.3 }));
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(0, 0.03, 0);
    splitR.add(pool);
    splitR.visible = false;
  }

  /* ───────────────────────── flip: sign, reverse cubes, pain point, MVP shell ───────────────────────── */

  const flipSurf = surface(1280, 400, WUI.drawFlipSign);
  const flipSign = new THREE.Group();
  flipSign.position.set(-2.6, G + 4.4, -3.4);
  scene.add(flipSign);
  flipSign.add(planeWith(flipSurf, 8.6, 2.7));
  const flipGlow = glowSprite(CO.gold, 0.3, 12, 5.4);
  flipGlow.position.z = -0.5;
  flipSign.add(flipGlow);
  for (const x of [-3.6, 3.6]) {
    const leg = box(0.2, 4.1, 0.2, std('#101728', { metal: 0.8, rough: 0.4 }));
    leg.position.set(x, -1.95, -0.15);
    flipSign.add(leg);
  }
  flipSign.visible = false;
  let flipState = -1;
  function setFlipSign(state, flipK) {
    if (state !== flipState || flipK > 0) {
      flipState = state;
      WUI.drawFlipSign(flipSurf.ctx, flipSurf.width, flipSurf.height, { state, flip: flipK });
      flipSurf.texture.needsUpdate = true;
    }
  }

  const revCubes = [];
  for (let i = 0; i < 3; i++) {
    const c = makeCube(1.0, { simple: true });
    c.halo.material.opacity = 0.25;
    c.g.visible = false;
    scene.add(c.g);
    revCubes.push(c);
  }

  // the red glowing PAIN POINT block
  const painGrp = new THREE.Group();
  scene.add(painGrp);
  const painBlock = rbox(1.12, 1.12, 1.12, 0.1, std('#3a0810', { emissive: '#E8293E', ei: 1.1, metal: 0.45, rough: 0.3 }));
  painGrp.add(painBlock);
  painGrp.add(glowSprite(CO.red, 0.75, 3.4)).position.set(0, 0, 0);
  painGrp.visible = false;
  const painTagSurf = surface(900, 260, (ctx, w, h) => WUI.drawTag(ctx, w, h, { kicker: 'THE REAL INPUT', text: 'COLUMN F', sub: 'the cursed spreadsheet pain point', color: CO.red }));
  const painTag = planeWith(painTagSurf, 4.2, 1.22);
  painTag.renderOrder = 6;
  painTag.visible = false;
  scene.add(painTag);

  // minimal MVP shell: six glassy plates that snap around the pain block
  const mvpGrp = new THREE.Group();
  scene.add(mvpGrp);
  const shellMat = new THREE.MeshPhysicalMaterial({ color: '#dbe8ff', metalness: 0.35, roughness: 0.08, clearcoat: 1, transparent: true, opacity: 0.3, side: THREE.DoubleSide });
  const shellLine = basic('#eaf4ff');
  const shellPlates = [];
  const plateDefs = [
    [0, 1, 0, 1.62, 0.14, 1.62],
    [0, -1, 0, 1.62, 0.14, 1.62],
    [0, 0, 1, 1.62, 1.62, 0.14],
    [0, 0, -1, 1.62, 1.62, 0.14],
    [1, 0, 0, 0.14, 1.62, 1.62],
    [-1, 0, 0, 0.14, 1.62, 1.62],
  ];
  for (const [dx, dy, dz, w, h, d] of plateDefs) {
    const p = new THREE.Group();
    const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, 0.05), shellMat);
    p.add(m);
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w * 1.02, h * 1.02, d * 1.02)), new THREE.LineBasicMaterial({ color: '#eaf4ff', toneMapped: false }));
    p.add(e);
    p.userData = { dir: new THREE.Vector3(dx, dy, dz) };
    mvpGrp.add(p);
    shellPlates.push(p);
  }
  void shellLine;
  mvpGrp.visible = false;
  const mvpTagSurf = surface(860, 250, (ctx, w, h) => WUI.drawTag(ctx, w, h, { kicker: 'SHIPPED IN MINUTES', text: 'MVP', sub: 'the smallest thing that fixes it', color: CO.gold }));
  const mvpTag = planeWith(mvpTagSurf, 3.9, 1.13);
  mvpTag.renderOrder = 6;
  mvpTag.visible = false;
  scene.add(mvpTag);

  const paidTagSurf = surface(760, 300, (ctx, w, h) => WUI.drawTag(ctx, w, h, { kicker: 'STRIPE', text: 'PAID · $29/mo', sub: 'they grabbed the bucket', color: CO.mint }));
  const paidTag = planeWith(paidTagSurf, 3.4, 1.34);
  paidTag.renderOrder = 6;
  paidTag.visible = false;
  scene.add(paidTag);

  const buyersTagSurf = surface(760, 240, (ctx, w, h) => WUI.drawTag(ctx, w, h, { kicker: 'OTHER SIDE OF THE WALL', text: '0 buyers', sub: 'nobody is standing here', color: CO.red, alpha: 1 }));
  const buyersTag = planeWith(buyersTagSurf, 3.9, 1.24);
  buyersTag.renderOrder = 6;
  buyersTag.visible = false;
  scene.add(buyersTag);

  const tapeTagSurf = (kicker, text, color) => surface(760, 240, (ctx, w, h) => WUI.drawTag(ctx, w, h, { kicker, text, color }));
  const tapeTags = [
    { m: planeWith(tapeTagSurf('FOLLOW THE DUCT TAPE', 'PAYS TODAY', CO.mint), 3.7, 1.17), pos: [25, G + 2.0, -1.0] },
    { m: planeWith(tapeTagSurf('EVERY FRIDAY', '3 HRS LOST', CO.gold), 3.7, 1.17), pos: [35.4, G + 2.1, -3.4] },
  ];
  for (const tg of tapeTags) {
    tg.m.position.set(...tg.pos);
    tg.m.visible = false;
    scene.add(tg.m);
  }

  /* duct-tape trail through the city (city shot) */
  const tapeGrp = new THREE.Group();
  scene.add(tapeGrp);
  {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(9.2, G + 0.1, 4.3),
      new THREE.Vector3(14, G + 0.1, 4.0),
      new THREE.Vector3(19.5, G + 0.1, 1.4),
      new THREE.Vector3(25, G + 0.1, -1.0),
      new THREE.Vector3(31, G + 0.1, -2.8),
      new THREE.Vector3(36, G + 0.1, -3.4),
    ]);
    const geo = new THREE.TubeGeometry(curve, 140, 0.11, 8, false);
    const mat = new THREE.MeshBasicMaterial({ color: '#ffc55c', toneMapped: false });
    const tube = new THREE.Mesh(geo, mat);
    tapeGrp.add(tube);
    const glowMat = addBasic(CO.gold, { opacity: 0.45 });
    const glowGeo = new THREE.TubeGeometry(curve, 140, 0.22, 8, false);
    const glow = new THREE.Mesh(glowGeo, glowMat);
    tapeGrp.add(glow);
    tapeGrp.visible = false;
    tapeGrp.userData = { geo, glowGeo, curve };
  }

  /* street outside the wall: lamp, tumbleweed, empty sidewalk */
  const outsideGrp = new THREE.Group();
  scene.add(outsideGrp);
  let tumbleweed;
  {
    const pole = box(0.14, 4.4, 0.14, std('#101728', { metal: 0.7, rough: 0.5 }));
    pole.position.set(13.2, G + 2.2, -3.6);
    outsideGrp.add(pole);
    const armB = box(1.2, 0.1, 0.1, std('#101728', { metal: 0.7, rough: 0.5 }));
    armB.position.set(12.7, G + 4.35, -3.6);
    outsideGrp.add(armB);
    const lamp = glowSprite(CO.gold, 0.75, 2.6);
    lamp.position.set(12.2, G + 4.2, -3.6);
    outsideGrp.add(lamp);
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), addBasic('#FFB43C', { map: glowTex, opacity: 0.35 }));
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(13.5, G + 0.04, 0.5);
    outsideGrp.add(pool);
    tumbleweed = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5, 1), new THREE.MeshBasicMaterial({ color: '#7b86a0', wireframe: true, toneMapped: false }));
    tumbleweed.visible = false;
    scene.add(tumbleweed);
    outsideGrp.visible = false;
  }

  /* skyline cube that tips off the belt end (pullback shot) */
  const fallCube = makeCube(CUBE, { simple: false });
  fallCube.g.visible = false;
  scene.add(fallCube.g);

  /* mini cubes for the flood finale */
  const MINIS = 36;
  const minisGrp = new THREE.Group();
  scene.add(minisGrp);
  {
    const g = new RoundedBoxGeometry(0.9, 0.9, 0.9, 3, 0.09);
    const m = std('#d7e4ff', { metal: 0.85, rough: 0.22, env: 1.2, emissive: '#2f4bb8', ei: 0.5 });
    for (let i = 0; i < MINIS; i++) {
      const c = new THREE.Mesh(g, m);
      minisGrp.add(c);
      const halo = glowSprite(CO.cobaltHi, 0.3, 2.0);
      c.add(halo);
    }
    minisGrp.visible = false;
  }

  /* green payment pulses */
  const pulsePool = [];
  for (let i = 0; i < 14; i++) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.0, 48), addBasic(CO.mint, { opacity: 0, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = G + 0.07;
    ring.visible = false;
    scene.add(ring);
    pulsePool.push(ring);
  }
  function updatePulses(list, t) {
    let idx = 0;
    for (const p of pulsePool) p.visible = false;
    for (const p of list) {
      const dt = t - p.at;
      if (dt < 0 || dt > 1.7 || idx >= pulsePool.length) continue;
      const ring = pulsePool[idx++];
      const k = dt / 1.7;
      ring.visible = true;
      ring.position.set(p.x, G + 0.07, p.z);
      const s = 0.7 + ease.outCubic(k) * (p.size || 7);
      ring.scale.set(s, s, 1);
      ring.material.opacity = 0.85 * (1 - k) * (1 - k);
    }
  }

  /* ───────────────────────── camera helpers ───────────────────────── */

  function setCam(p, l, fov = 34) {
    camera.position.set(p[0], p[1], p[2]);
    camera.fov = fov;
    camera.updateProjectionMatrix();
    lookTarget.set(l[0], l[1], l[2]);
    camera.lookAt(lookTarget);
  }
  const _p = new THREE.Vector3();
  const _l = new THREE.Vector3();
  function camKeys(t, keys) {
    if (t <= keys[0][0]) {
      setCam(keys[0][1], keys[0][2], keys[0][3] || 34);
      return;
    }
    for (let i = 0; i < keys.length - 1; i++) {
      const a = keys[i];
      const b2 = keys[i + 1];
      if (t <= b2[0]) {
        const k = smooth(0, 1, (t - a[0]) / Math.max(1e-4, b2[0] - a[0]));
        _p.set(lerp(a[1][0], b2[1][0], k), lerp(a[1][1], b2[1][1], k), lerp(a[1][2], b2[1][2], k));
        _l.set(lerp(a[2][0], b2[2][0], k), lerp(a[2][1], b2[2][1], k), lerp(a[2][2], b2[2][2], k));
        setCam([_p.x, _p.y, _p.z], [_l.x, _l.y, _l.z], lerp(a[3] || 34, b2[3] || 34, k));
        return;
      }
    }
    const last = keys[keys.length - 1];
    setCam(last[1], last[2], last[3] || 34);
  }
  const lerpX = (t, pts) => {
    if (t <= pts[0][0]) return pts[0][1];
    for (let i = 0; i < pts.length - 1; i++) {
      if (t <= pts[i + 1][0]) {
        const k = (t - pts[i][0]) / Math.max(1e-4, pts[i + 1][0] - pts[i][0]);
        return lerp(pts[i][1], pts[i + 1][1], k);
      }
    }
    return pts[pts.length - 1][1];
  };
  const cueAt = (beat, k, i = 0) => beat.cues.filter((c) => c.k === k)[i]?.at ?? beat.t0;

  /* ───────────────────────── shot state ───────────────────────── */

  const defaultCam = [-8, 3, 12];
  function resetSet() {
    belt.visible = true;
    setBelt(0);
    hero.g.visible = false;
    setMods(hero, [], [], 0);
    for (const a of arms) {
      a.root.visible = false;
      a.strikes = [];
      placeArm(a, a.root.position.x, a.i % 2 === 0 ? 1 : -1);
    }
    counterGrp.visible = false;
    counterGlow.visible = true;
    wallGrp.visible = false;
    signGrp.visible = false;
    pileGrp.visible = false;
    setDome(0);
    setDoors([]);
    setPaths(0);
    leverGrp.visible = false;
    setLever(0);
    setSpots(0);
    confetti.visible = false;
    monitorGrp.visible = false;
    buttonGrp.visible = false;
    clicksGrp.visible = false;
    for (const r of btnRings) r.visible = false;
    splitL.visible = false;
    splitR.visible = false;
    shards.visible = false;
    lanesGrp.visible = false;
    flipSign.visible = false;
    for (const c of revCubes) c.g.visible = false;
    painGrp.visible = false;
    painTag.visible = false;
    mvpGrp.visible = false;
    mvpTag.visible = false;
    paidTag.visible = false;
    buyersTag.visible = false;
    tapeGrp.visible = false;
    for (const tg of tapeTags) tg.m.visible = false;
    outsideGrp.visible = false;
    tumbleweed.visible = false;
    fallCube.g.visible = false;
    minisGrp.visible = false;
    for (const c of promptChips) c.mesh.visible = false;
    for (const p of pulsePool) p.visible = false;
    sparks.set([]);
    rimGold.intensity = 110;
    rimBlue.intensity = 120;
    scene.fog = new THREE.Fog('#04060c', 30, 90);
    camera.aspect = baseAspect;
  }

  /* ───────────────────────── shots ───────────────────────── */

  function placeArm(a, x, side) {
    a.root.position.x = x;
    a.root.position.z = side * 2.15;
    a.root.rotation.y = side > 0 ? Math.PI : 0;
  }

  function shotHook(t, beat) {
    scene.fog = new THREE.Fog('#04060c', 9, 40);
    const speed = 1.5;
    const x0 = -12.3;
    const cx = (tt) => x0 + speed * tt;
    const stations = [-9.6, -7.2, -4.8, -2.4];
    const strikeTimes = [];
    arms.forEach((a, i) => {
      a.root.visible = true;
      placeArm(a, stations[i], -1);
      const ts = (stations[i] - x0) / speed;
      a.strikes = ts > 0.5 && ts < beat.t1 ? [ts, ts + 2.9] : [];
      if (ts > 0.5 && ts < beat.t1) strikeTimes.push(ts);
    });
    setBelt(beltScroll(t, 0, null, 1, speed));
    hero.g.visible = true;
    hero.g.position.set(cx(t), CUBE_Y, 0);
    setMods(hero, [0, 1, 2], [strikeTimes[0], strikeTimes[1], strikeTimes[2]], t);
    animateCube(hero, t);
    const em = [];
    arms.forEach((a, i) => {
      for (const ts of a.strikes) if (ts < beat.t1) em.push({ o: new THREE.Vector3(stations[i], 1.35, 0), at: ts, color: '#FFD27A' });
    });
    sparks.set(em);
    const wob = Math.sin(t * 2.3) * 0.03;
    camKeys(t, [
      [0, [cx(0) - 0.9, 1.68 + wob, 3.9], [cx(0) + 0.75, 0.98, 0]],
      [3.0, [cx(3) - 0.7, 1.45 + wob, 3.5], [cx(3) + 0.65, 0.94, 0]],
      [6.0, [cx(6) - 0.5, 1.34 + wob, 3.2], [cx(6) + 0.6, 0.94, 0]],
    ]);
  }

  function shotButton(t, beat) {
    scene.fog = new THREE.Fog('#04060c', 14, 64);
    const tRings = 8.94;
    const tSpark = 10.3;
    const tClicks = 11.06;
    const tIdea = 16.2;
    const tMoney = 18.5;
    buttonGrp.visible = true;
    const rk = span(t, tRings, tRings + 0.4);
    btnRings.slice(0, 2).forEach((ring, i) => {
      ring.visible = rk > 0;
      if (ring.visible) {
        ring.scale.setScalar(ease.outBack(rk));
        ring.rotation.z = t * (1.7 + i * 0.9) * (i ? -1 : 1);
        ring.rotation.x = Math.PI / 2 + Math.sin(t * (2.1 + i) * 0.7) * (i ? 0.55 : 0.35);
        ring.position.y = 1.5 + Math.sin(t * 1.9 + i) * 0.16;
      }
    });
    btnRings.slice(2).forEach((sp, i) => {
      sp.visible = t > tSpark;
      if (!sp.visible) return;
      const a = t * 2.1 + (i * Math.PI * 2) / 3;
      sp.position.set(Math.cos(a) * 1.3, 1.5 + Math.sin(a * 1.6) * 0.4, Math.sin(a) * 1.3);
      sp.rotation.y = t * 4;
      sp.scale.setScalar(ease.outBack(span(t, tSpark + i * 0.08, tSpark + 0.36 + i * 0.08)));
    });
    const beatPulse = pulse(span(t, tRings, tRings + 0.5)) + pulse(span(t, tSpark, tSpark + 0.5)) + 0.6 * pulse(span(t, tMoney, tMoney + 0.7));
    btnGlow.material.opacity = 0.3 + 0.14 * Math.sin(t * 2.4) + 0.3 * Math.min(1, beatPulse);
    btnGlow.scale.setScalar(4.2 + Math.sin(t * 2.4) * 0.25 + beatPulse * 0.9);
    btnDisc.rotation.y = t * 0.6;
    clicksGrp.visible = t >= tClicks;
    if (clicksGrp.visible) {
      const k = ease.outBack(span(t, tClicks, tClicks + 0.32));
      clicksGrp.scale.setScalar(k);
      clicksGrp.position.y = G + 3.35 + (1 - k) * -0.4 + Math.sin(t * 1.7) * 0.03;
      WUI.drawClicks(clicksSurf.ctx, clicksSurf.width, clicksSurf.height, { pulse: pulse(span(t, tClicks, tClicks + 0.5)) });
      clicksSurf.texture.needsUpdate = true;
    }
    // background factory keeps running
    setBelt(beltScroll(t, 6, null, 1, 1.35));
    const cx = (((t - 6) * 1.35) % 16.5) - 12.2;
    hero.g.visible = true;
    hero.g.position.set(cx, CUBE_Y, 0);
    setMods(hero, [0, 1, 2, 3, 4, 5], [5, 5, 5, 5, 5, 5], t);
    animateCube(hero, t);
    arms.forEach((a, i) => {
      a.root.visible = true;
      a.root.position.x = -9.8 + i * 3.75;
      autoStrikes(a, 6, beat.t1, 1.85, 0.6 + i * 0.46);
    });
    // counter
    counterGrp.visible = true;
    const cp = Math.max(
      pulse(span(t, tRings, tRings + 0.55)),
      pulse(span(t, tSpark, tSpark + 0.55)),
      pulse(span(t, tIdea - 0.05, tIdea + 0.7)),
      pulse(span(t, tMoney, tMoney + 0.8)),
    );
    setCounter({ mode: t < tIdea ? 'features' : 'idea', feat: t < tRings ? 41 : t < tSpark ? 44 : 47, pulse: cp, time: t });
    camKeys(t, [
      [6.0, [-9.7, G + 2.07, 6.4], [-9.5, G + 1.55, 3.2]],
      [8.9, [-9.2, G + 1.92, 5.5], [-9.55, G + 1.52, 3.2]],
      [13.3, [-9.4, G + 2.0, 5.7], [-9.55, G + 1.5, 3.2]],
      [15.9, [-8.4, G + 3.8, 10.8], [-8.4, G + 3.6, 0.4]],
      [20.9, [-7.2, G + 3.95, 11.8], [-7.6, G + 3.65, 0.3]],
    ]);
  }

  function shotFactory(t, beat) {
    scene.fog = new THREE.Fog('#04060c', 11, 54);
    const t0 = beat.t0;
    const t1 = beat.t1;
    const bolt = beat.mode === 'bolt';
    const cues = beat.cues.filter((c) => c.k === 'item' || c.k === 'clank' || c.at > t0 + 0.1);
    const itemCues = bolt ? [`${t0 + 2.5}`, `${t0 + 4.9}`].map((s) => ({ at: Number(s) })) : cues.map((c) => c);
    const stations = bolt ? [-9.8, -7.3, -4.6, -0.7] : [-9.8, -5.4, -1.0, 3.3];
    const keys = bolt
      ? [
          [t0, -10.9],
          [t0 + 2.5, stations[0]],
          [t0 + 3.6, stations[1]],
          [t0 + 4.9, stations[2]],
          [t0 + 6.4, stations[3]],
          [t1, 1.9],
        ]
      : [
          [t0, -11.0],
          [itemCues[0].at, stations[0]],
          [itemCues[1].at, stations[1]],
          [itemCues[2].at, stations[2]],
          [itemCues[3].at, stations[3]],
          [t1, 5.4],
        ];
    const cx = lerpX(t, keys);
    const speed = (keys[keys.length - 1][1] - keys[0][1]) / (t1 - t0);
    setBelt(beltScroll(t, t0, null, 1, speed));
    hero.g.visible = true;
    hero.g.position.set(cx, CUBE_Y + Math.sin(t * 4.1) * 0.015, 0);
    hero.g.rotation.y = Math.sin(t * 1.1) * 0.06;
    if (bolt) {
      setMods(hero, [0, 1, 2, 3], [-4, -4, -4, -4], t);
      setMods(hero, [0, 1, 2, 3, 4, 5, 6], [-4, -4, -4, -4, -4, itemCues[0].at, itemCues[1].at + 0.5], t);
    } else {
      setMods(hero, [0, 1, 2, 3], [itemCues[0].at, itemCues[1].at, itemCues[2].at, itemCues[3].at], t);
    }
    animateCube(hero, t);
    // arms
    const armStrikes = bolt ? [[t0 + 2.5], [t0 + 3.6], [t0 + 4.9], [t0 + 6.4]] : itemCues.map((c) => [c.at]);
    arms.forEach((a, i) => {
      a.root.visible = true;
      a.root.position.x = stations[i];
      a.strikes = armStrikes[i];
    });
    const em = [];
    arms.forEach((a, i) => {
      for (const ts of a.strikes) em.push({ o: new THREE.Vector3(stations[i], 1.34, 0), at: ts, color: i % 2 ? '#9fd8ff' : '#FFD27A' });
    });
    sparks.set(em);
    // prompt chips
    if (!bolt) {
      itemCues.forEach((c, i) => {
        const k = span(t, c.at - 0.05, c.at + 2.15);
        const cxx = lerpX(t, keys);
        showPromptChip(i, c.label || '', cxx + 0.2, 3.15, 0.4, k);
      });
    } else {
      itemCues.forEach((c, i) => {
        const k = span(t, c.at - 0.05, c.at + 2.4);
        showPromptChip(i, c.label || '', cx + 0.2, 3.2, 0.4, k);
      });
    }
    // counter
    counterGrp.visible = true;
    if (bolt) {
      const passed = (t > itemCues[0].at ? 1 : 0) + (t > itemCues[1].at ? 1 : 0);
      const cp = Math.max(pulse(span(t, itemCues[0].at, itemCues[0].at + 0.55)), pulse(span(t, itemCues[1].at, itemCues[1].at + 0.55)));
      setCounter({ mode: 'features', feat: [47, 58, 71][passed], pulse: cp, time: t });
    } else {
      const passed = itemCues.reduce((n, c) => n + (t > c.at ? 1 : 0), 0);
      const cp = itemCues.reduce((m, c) => Math.max(m, pulse(span(t, c.at, c.at + 0.55))), 0);
      setCounter({ mode: 'features', feat: [12, 24, 35, 47][passed], pulse: cp, time: t });
    }
    // camera tracks the cube down the line
    if (bolt) {
      camKeys(t, [
        [t0, [-7.7, 2.25, 7.1], [-9.7, 1.0, 0]],
        [t0 + 2.5, [-6.6, 2.0, 6.4], [-7.6, 1.0, 0]],
        [t0 + 4.9, [-2.4, 1.9, 5.9], [-3.4, 1.0, 0]],
        [t1, [0.9, 2.15, 6.5], [1.1, 1.05, 0]],
      ]);
    } else {
      camKeys(t, [
        [t0, [-6.4, 2.35, 7.5], [-8.4, 1.05, 0]],
        [t0 + 3.4, [-5.2, 2.05, 6.7], [-5.5, 1.05, 0]],
        [t0 + 7.4, [-2.7, 2.1, 6.9], [-1.6, 1.05, 0]],
        [t0 + 10.4, [0.8, 2.25, 7.3], [2.7, 1.1, 0]],
        [t1, [2.7, 2.85, 8.6], [4.2, 1.15, 0]],
      ]);
    }
  }

  function shotPullback(t, beat) {
    scene.fog = new THREE.Fog('#04060c', 34, 96);
    const t0 = 58.4;
    const tClank = 66.1;
    const tImpact = 66.9;
    const tSign = 68.0;
    // warm "tropical island" rim early in the shot
    const warm = 1 - span(t, 60.0, 62.6);
    rimGold.intensity = 110 + 240 * warm;
    setBelt(beltScroll(t, t0, null, 1, 0.82));
    const keys = [
      [t0, -0.6],
      [tClank, 5.62],
    ];
    const cx = lerpX(t, keys);
    hero.g.visible = true;
    setMods(hero, [0, 1, 2, 3, 4, 5], [t0 - 5, t0 - 5, t0 - 5, t0 - 5, t0 - 5, t0 - 5], t);
    animateCube(hero, t);
    if (t < tClank) {
      hero.g.position.set(cx, CUBE_Y, 0);
      hero.g.rotation.set(0, 0, 0);
    } else {
      const dt = t - tClank;
      const g = 4.0;
      const yFall = CUBE_Y - g * dt * dt;
      const landY = G + CUBE / 2;
      if (yFall > landY) {
        hero.g.position.set(cx + 0.75 * Math.min(dt, 0.4), yFall, 0.15 + 0.5 * dt);
        hero.g.rotation.set(dt * 0.6, 0, -dt * 3.4);
      } else {
        const bounce = Math.max(0, Math.exp(-(t - tImpact) * 6) * Math.sin((t - tImpact) * 16)) * 0.1;
        hero.g.position.set(6.15, landY + bounce, 0.55);
        hero.g.rotation.set(0.2, 0.5, -1.35);
      }
    }
    arms.forEach((a, i) => {
      a.root.visible = true;
      a.root.position.x = -9.8 + i * 3.75;
      autoStrikes(a, t0, tClank, 1.3, 0.4 + i * 0.32);
    });
    wallGrp.visible = true;
    pileGrp.visible = true;
    signGrp.visible = true;
    const sg = ease.outCubic(span(t, tSign, tSign + 0.45));
    const flick = t > tSign && t < tSign + 0.55 ? 0.45 + 0.55 * Math.abs(Math.sin((t - tSign) * 26)) : 1;
    setSign(sg, flick);
    const em = [];
    for (const ts of [tImpact - 0.02, tImpact + 0.18]) em.push({ o: new THREE.Vector3(6.1, G + 0.2, 0.6), at: ts, color: '#c9d4ff', speed: 1.4 });
    sparks.set(em);
    camKeys(t, [
      [t0, [-1.7, 1.3, 4.4], [-0.7, 0.88, 0]],
      [60.8, [-3.0, 1.95, 7.1], [0.6, 0.92, 0]],
      [64.0, [-6.0, 3.9, 12.4], [1.8, 1.9, 0]],
      [tImpact, [-7.0, 4.65, 14.4], [2.6, 2.65, 0]],
      [beat.t1, [-6.6, 4.8, 14.9], [2.8, 2.75, 0]],
    ]);
  }

  function shotWall(t, beat) {
    scene.fog = new THREE.Fog('#04060c', 40, 130);
    wallGrp.visible = true;
    pileGrp.visible = true;
    signGrp.visible = true;
    outsideGrp.visible = true;
    setSign(1, 1);
    setBelt(beltScroll(t, 66.1, null, 1, 0));
    // resting hero cube in the pile
    hero.g.visible = true;
    hero.g.position.set(6.15, G + CUBE / 2, 0.55);
    hero.g.rotation.set(0.2, 0.5, -1.35);
    setMods(hero, [0, 1, 2, 3, 4, 5], [-5, -5, -5, -5, -5, -5], t);
    animateCube(hero, t);
    // the empty street beyond the wall
    const tk = span(t, 77.6, 83.8);
    if (tk > 0 && tk < 1) {
      tumbleweed.visible = true;
      const z = lerp(-11, 10, ease.inOutCubic(tk));
      tumbleweed.position.set(13.6, G + 0.52 + Math.abs(Math.sin(tk * 13)) * 0.28, z);
      tumbleweed.rotation.set(tk * 22, 0, tk * 16);
    }
    const bk = span(t, 80.4, 80.9) * (1 - span(t, 82.6, 83.4));
    buyersTag.visible = bk > 0.01;
    if (buyersTag.visible) {
      buyersTag.position.set(12.4, G + 2.6, 2.2);
      buyersTag.scale.setScalar(ease.outBack(bk));
      buyersTag.material.opacity = Math.min(1, bk * 1.6) * (1 - span(t, 82.6, 83.4));
    }
    camKeys(t, [
      [beat.t0, [-4.6, 4.35, 14.2], [5.6, 3.55, 0]],
      [74.4, [-2.8, 4.6, 13.8], [6.0, 3.65, 0]],
      [75.9, [-2.4, 4.7, 13.6], [6.2, 3.7, 0]],
      [77.4, [-0.4, 8.6, 12.6], [8.2, 2.9, 0.1]],
      [78.9, [2.2, 9.6, 11.0], [11.6, 1.45, 0.3]],
      [beat.t1, [4.6, 8.3, 10.0], [12.6, 1.35, 0.4]],
    ]);
  }

  function runFactoryAmbient(t, beat, warm = 0.5) {
    setBelt(beltScroll(t, 0, null, 1, 1.25));
    const cyc = 16.5;
    const cx = (((t * 1.25) % cyc) + cyc) % cyc - 12.4;
    hero.g.visible = true;
    hero.g.position.set(cx, CUBE_Y, 0);
    hero.g.rotation.set(0, 0, 0);
    setMods(hero, [0, 1, 2, 3, 4], [beat.t0 - 9, beat.t0 - 9, beat.t0 - 9, beat.t0 - 9, beat.t0 - 9], t);
    animateCube(hero, t);
    arms.forEach((a, i) => {
      a.root.visible = true;
      a.root.position.x = -9.8 + i * 3.75;
      autoStrikes(a, beat.t0, beat.t1, 1.7, 0.45 + i * 0.4);
    });
    const em = [];
    arms.forEach((a, i) => {
      for (const ts of a.strikes) if (ts > beat.t0 - 0.2 && ts < beat.t1) em.push({ o: new THREE.Vector3(a.root.position.x, 1.34, 0), at: ts, color: '#FFD27A' });
    });
    sparks.set(em);
    setDome(1, warm);
  }

  function shotDome(t, beat) {
    scene.fog = null;
    const safe = beat.mode === 'safe';
    runFactoryAmbient(t, beat, safe ? 0.95 : 0.5);
    counterGrp.visible = true;
    setCounter({ mode: 'features', feat: 47, pulse: 0, time: t });
    if (safe) {
      camKeys(t, [
        [beat.t0, [-8.6, 2.9, 10.6], [-5.6, 1.35, 0]],
        [beat.t1, [-6.0, 2.35, 8.6], [-4.8, 1.25, 0]],
      ]);
    } else {
      const ang = -0.5 + 0.11 * (t - beat.t0);
      const R = 41;
      setCam([DOME_C.x + Math.sin(ang) * R, G + 12.5, Math.cos(ang) * R], [DOME_C.x, 1.9, 0], 46);
    }
  }

  function shotLaunch(t, beat) {
    scene.fog = new THREE.Fog('#04060c', 34, 96);
    const tLever = cueAt(beat, 'lever');
    const tConf = cueAt(beat, 'confetti');
    const tHype = 278.2;
    wallGrp.visible = true;
    pileGrp.visible = true;
    signGrp.visible = true;
    setSign(0.55, 1);
    leverGrp.visible = true;
    const pull = ease.outBack(span(t, tLever, tLever + 0.26), 1.3);
    setLever(liftBack(pull));
    const spotK = ease.outCubic(span(t, tLever + 0.12, tLever + 0.55));
    setSpots(spotK, t);
    updateConfetti(t, tConf);
    setBelt(beltScroll(t, 0, null, 1, 0));
    monitorGrp.visible = true;
    setMonitor(t, beat);
    const shake = t > tLever && t < tLever + 0.4 ? Math.sin(t * 60) * 0.04 : 0;
    camKeys(t, [
      [beat.t0, [-14.6, 2.35 + shake, 8.6], [-10.7, 1.45, 2.4]],
      [271.6, [-12.9, 2.0 + shake, 7.0], [-10.9, 1.38, 2.9]],
      [tLever + 0.3, [-13.2, 2.05 + shake, 6.5], [-11.0, 1.3, 3.0]],
      [tLever + 1.4, [-11.8, 3.0, 9.2], [-8.6, 1.7, 1.8]],
      [tHype - 0.4, [-9.0, 4.7, 12.6], [-3.0, 2.4, 0]],
      [281.0, [-5.0, 3.7, 7.0], [6.5, 3.0, 0]],
      [beat.t1, [-3.5, 3.25, 4.3], [6.6, 3.02, 0.1]],
    ]);
  }
  const liftBack = (k) => Math.max(0, k);

  function shotMonitor(t, beat) {
    scene.fog = new THREE.Fog('#04060c', 8, 42);
    wallGrp.visible = true;
    signGrp.visible = true;
    setSign(0.6, 1);
    setBelt(beltScroll(t, 0, null, 1, 0));
    monitorGrp.visible = true;
    setMonitor(t, beat);
    // the dead confetti still on the floor
    updateConfetti(t, 274.1);
    setSpots(0);
    const buzz = pulse(span(t, 311.9, 313.3));
    if (beat.mode === 'silence') {
      camKeys(t, [
        [beat.t0, [-4.9, 2.95, 3.8], [6.5, 3.06, 0]],
        [297.0, [-3.6, 2.92, 2.55], [6.5, 3.05, 0]],
        [beat.t1, [-2.7, 2.88, 1.9], [6.5, 3.02, 0]],
      ]);
    } else {
      camKeys(t, [
        [beat.t0, [-2.35, 2.88, 1.75], [6.5, 3.02, 0]],
        [318.6, [-0.7, 2.96, 0.55], [6.6, 3.02, 0.75]],
        [beat.t1, [-0.25, 2.96, 0.3], [6.6, 3.02, 0.95]],
      ]);
    }
    if (buzz > 0.05) {
      const sh = Math.sin(t * 52) * 0.016 * buzz;
      camera.position.y += sh;
    }
  }

  function shotSplit(t, beat) {
    scene.fog = null;
    splitL.visible = true;
    splitR.visible = true;
    // left: chaotic manual bolt-turning
    const strikeTimes = [410.9, 412.2, 413.5, 414.9, 416.3, 417.7, 419.1, 420.5, 421.8];
    const em = strikeTimes.map((ts) => ({ o: new THREE.Vector3(SPLIT_L + 0.9, G + 1.3, 0.3), at: ts, color: '#FFB26A', speed: 1.5 }));
    sparks.set(em);
    let hit = 0;
    for (const ts of strikeTimes) hit = Math.max(hit, pulse(span(t, ts - 0.22, ts + 0.34)));
    slL.wrench.rotation.x = -0.5 + Math.sin(t * 11) * 0.5 * (0.35 + hit * 0.9);
    slL.wrench.rotation.z = 0.25 + Math.sin(t * 7.3) * 0.2 * hit;
    slL.torso.rotation.z = Math.sin(t * 6.4) * 0.07 + hit * 0.06 * Math.sin(t * 30);
    slL.torso.position.y = 1.72 + Math.abs(Math.sin(t * 6.4)) * 0.035;
    slL.lamp.material.opacity = 0.35 + 0.65 * Math.abs(Math.sin(t * 4.2));
    slL.cube.g.rotation.z = -0.08 + Math.sin(t * 17) * 0.02 * hit;
    slL.debris.forEach((d, i) => {
      const a = t * (1.3 + i * 0.43) + i * 2.1;
      d.position.set(1.1 + Math.cos(a) * (1.4 + i * 0.16), 1.35 + Math.sin(a * 1.9 + i) * 0.85, Math.sin(a * 1.3) * 0.9);
      d.rotation.set(a * 2, a, a * 1.3);
    });
    animateCube(slL.cube, t);
    // right: clean, fast, specialist drones
    slR.cube.g.position.y = 0.58 + Math.sin(t * 2.2) * 0.03;
    slR.cube.g.rotation.y = Math.sin(t * 0.9) * 0.14;
    slR.drones.forEach((d, i) => {
      const a = t * d.speed + d.phase;
      const dart = pulse(span(t, 411.2 + i * 1.15, 411.2 + i * 1.15 + 0.9));
      const rad = lerp(1.75, 0.82, dart);
      d.g.position.set(0.4 + Math.cos(a) * rad, 0.98 + Math.sin(a * 1.7) * 0.34, Math.sin(a) * rad);
      d.ring.rotation.x = t * 2.4 + i;
      d.ring.rotation.y = t * 1.8;
    });
    animateCube(slR.cube, t);
    void beat;

    // two viewports, one set, two scenes side by side
    const sz = renderer.getSize(new THREE.Vector2());
    const half = Math.floor(sz.x / 2);
    renderer.setScissorTest(true);
    renderer.setViewport(0, 0, half, sz.y);
    renderer.setScissor(0, 0, half, sz.y);
    camera.aspect = half / sz.y;
    camera.updateProjectionMatrix();
    const drift = Math.sin(t * 0.6) * 0.18;
    setCam([SPLIT_L + 2.3 + drift, 2.25, 8.4], [SPLIT_L - 0.45, 1.25, 0], 36);
    renderer.render(scene, camera);
    renderer.setViewport(half, 0, sz.x - half, sz.y);
    renderer.setScissor(half, 0, sz.x - half, sz.y);
    setCam([SPLIT_R - 1.5 - drift, 2.0, 6.8], [SPLIT_R + 0.1, 1.05, 0], 36);
    renderer.render(scene, camera);
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, sz.x, sz.y);
    camera.aspect = sz.x / sz.y;
    camera.updateProjectionMatrix();
  }

  function shotFlip(t, beat) {
    scene.fog = null;
    const tLever = cueAt(beat, 'lever');
    const tShatter = tLever + 0.1;
    const tFlip = 516.45;
    const shardK = span(t, tShatter, tShatter + 0.02);
    if (t < tShatter) setDome(1, 0.4);
    setDoors(t >= tShatter ? [0] : [], { brightness: 1, paidK: 0.9, openK: 1 });
    setPaths(t >= tShatter ? ease.outCubic(span(t, tShatter, tShatter + 1.8)) : 0, 'out0');
    updateShards(t, tShatter);
    void shardK;
    wallGrp.visible = false;
    pileGrp.visible = false;
    signGrp.visible = false;
    leverGrp.visible = true;
    setLever(liftBack(ease.outBack(span(t, tLever, tLever + 0.26), 1.3)));
    setSpots(ease.outCubic(span(t, tLever + 0.1, tLever + 0.5)) * (0.55 + 0.45 * (1 - span(t, tLever + 0.6, tLever + 3.2))), t);
    // belt flips direction with the lever
    setBelt(beltScroll(t, beat.t0, tLever, 1, 1.6));
    arms.forEach((a, i) => {
      a.root.visible = true;
      a.root.position.x = -9.8 + i * 3.75;
      autoStrikes(a, beat.t0, beat.t1, 1.5, 0.3 + i * 0.35);
    });
    // the cube that was on the line gets thrown backwards
    if (t < tLever) {
      hero.g.visible = true;
      hero.g.position.set(2.6, CUBE_Y, 0);
      setMods(hero, [0, 1, 2, 3, 4, 5], [-9, -9, -9, -9, -9, -9], t);
      animateCube(hero, t);
    } else {
      const dt = t - tLever;
      hero.g.visible = dt < 3.4;
      if (hero.g.visible) {
        hero.g.position.set(2.6 - dt * 6.2, CUBE_Y + Math.max(0, 1.5 * dt - 1.6 * dt * dt), Math.sin(dt * 2.4) * 0.8);
        hero.g.rotation.set(dt * 2.4, dt * 1.3, -dt * 5);
      }
      // two more tumble back along the line
      revCubes.forEach((c, i) => {
        const d2 = Math.max(0, t - tFlip - i * 0.22);
        c.g.visible = d2 > 0 && d2 < 3.0;
        if (!c.g.visible) return;
        const x = 3.9 - i * 1.6 - d2 * 4.6;
        c.g.position.set(x, CUBE_Y + Math.abs(Math.sin(d2 * 5 + i)) * 0.35 + 0.2 * i, 0.1 * (i - 1));
        c.g.rotation.set(d2 * 3.2 + i, d2 * 2.1, d2 * 4 + i);
      });
    }
    // split-flap board
    flipSign.visible = true;
    const fk = span(t, tFlip - 0.08, tFlip + 0.58);
    const state = fk < 0.5 ? 0 : 1;
    setFlipSign(state, fk > 0 && fk < 1 ? fk : 0);
    flipGlow.material.opacity = 0.28 + 0.25 * pulse(span(t, tFlip - 0.1, tFlip + 1.0));
    counterGrp.visible = false;
    // sparks from the lever slam
    sparks.set([{ o: new THREE.Vector3(-11.3, G + 1.6, 3.6), at: tLever, color: '#FFB26A', speed: 1.6 }]);
    camKeys(t, [
      [beat.t0, [-3.8, 9.6, 40.0], [-1.7, 2.4, 0], 46],
      [517.4, [-3.0, 7.6, 26.5], [-1.8, 2.1, 0], 42],
      [520.6, [-2.0, 5.0, 18.8], [-2.0, 1.8, 0], 36],
      [beat.t1, [-1.4, 3.9, 14.4], [-1.9, 1.6, 0], 34],
    ]);
  }

  function shotCity(t, beat) {
    scene.fog = null;
    setDome(1, 0.45);
    setDoors([0], { brightness: 0.9, paidK: 0.7, openK: 1 });
    setPaths(0.35, 'out0');
    outsideGrp.visible = true;
    // duct tape trail revealed left → right
    tapeGrp.visible = true;
    const reveal = ease.outCubic(span(t, 575.0, 578.6));
    const dr = Math.max(0, Math.floor(reveal * 140) * 8 * 6);
    tapeGrp.userData.geo.setDrawRange(0, dr);
    tapeGrp.userData.glowGeo.setDrawRange(0, dr);
    // tags + payment spots
    tapeTags.forEach((tg, i) => {
      const at = i === 0 ? 579.8 : 581.6;
      const k = span(t, at, at + 0.36);
      tg.m.visible = k > 0;
      if (tg.m.visible) {
        tg.m.scale.setScalar(ease.outBack(k));
        tg.m.quaternion.copy(camera.quaternion);
        tg.m.lookAt(camera.position);
        tg.m.position.y = tg.pos[1] + Math.sin(t * 1.6 + i) * 0.08;
      }
    });
    updatePulses(
      [
        { at: 579.8, x: 25, z: -1.0, size: 6 },
        { at: 581.6, x: 35.4, z: -3.4, size: 7 },
      ],
      t,
    );
    sparks.set([
      { o: new THREE.Vector3(25, G + 0.6, -1.0), at: 579.8, color: '#2EE6A6', speed: 1.2 },
      { o: new THREE.Vector3(35.4, G + 0.6, -3.4), at: 581.6, color: '#FFD27A', speed: 1.2 },
    ]);
    camKeys(t, [
      [beat.t0, [1.5, 11.5, 27.0], [16.5, 0.2, -0.6]],
      [578.6, [5.5, 9.4, 23.6], [19.5, 0.4, -1.6]],
      [beat.t1, [11.0, 7.6, 20.8], [24.0, 0.6, -2.2]],
    ]);
  }

  function painShellShow(t, tSnap) {
    // plates slide in on three beats: 0/1 at tSnap, 2/3 at +1.6, 4/5 at +3.4
    const groups = [
      [0, 1, tSnap],
      [2, 3, tSnap + 1.6],
      [4, 5, tSnap + 3.4],
    ];
    let any = false;
    for (const [a, b2, at] of groups) {
      const k = span(t, at, at + 0.34);
      if (k > 0) any = true;
      for (const idx of [a, b2]) {
        const p = shellPlates[idx];
        const kk = ease.outBack(k);
        p.visible = k > 0;
        const d = p.userData.dir;
        const off = (1 - Math.min(1, kk)) * 2.3;
        p.position.set(d.x * off, d.y * off, d.z * off);
        p.scale.setScalar(0.7 + 0.3 * Math.min(1, kk));
      }
    }
    mvpGrp.visible = any;
    return any;
  }

  function shotReverse(t, beat) {
    scene.fog = new THREE.Fog('#04060c', 34, 120);
    const tOn = 608.2;
    const tSnap = 612.6;
    const tGo = 616.0;
    setDoors([0], { brightness: 1, paidK: 0.85, openK: 1 });
    setPaths(t < tSnap ? 0.6 : 1, 'all');
    leverGrp.visible = true;
    setLever(liftBack(ease.outBack(span(t, tOn - 0.1, tOn + 0.18), 1.3)));
    setSpots(0.4 + 0.2 * span(t, tOn, tOn + 1.2), t);
    setBelt(beltScroll(t, tOn, null, 1, 1.1));
    // pain block path: city → belt → assembly → door → out
    const px = lerpX(t, [
      [beat.t0, -27.5],
      [607.5, -13.6],
      [608.4, -12.8],
      [tSnap, -3.2],
      [tGo, -2.4],
      [620.0, 6.6],
      [beat.t1, 13.6],
    ]);
    const onBelt = t > 608.0;
    const hop = pulse(span(t, 607.4, 608.5));
    const py = lerp(G + 0.9, CUBE_Y, ease.inOutCubic(span(t, 607.4, 608.35))) + hop * 0.35;
    const bob = onBelt ? 0 : Math.sin(t * 2.6) * 0.12;
    painGrp.visible = t < 621.5;
    painGrp.position.set(px, py + bob, 0);
    if (painGrp.visible) {
      painGrp.scale.setScalar(t > 606.4 && t < 606.9 ? 1 + 0.2 * pulse(span(t, 606.4, 606.9)) : 1);
      painBlock.rotation.y = t * 0.6;
      painBlock.material.emissiveIntensity = 1.0 + 0.35 * Math.sin(t * 4.5);
    }
    painTag.visible = t > 604.9 && t < 610.4;
    if (painTag.visible) {
      painTag.position.set(px, py + 1.9 + Math.sin(t * 2.2) * 0.06, 0.3);
      painTag.quaternion.copy(camera.quaternion);
      const k = ease.outBack(span(t, 604.9, 605.3));
      painTag.scale.setScalar(k);
      painTag.material.opacity = 1 - span(t, 609.6, 610.4);
    }
    // MVP shell snaps on in three steps
    const shell = painShellShow(t, tSnap);
    mvpGrp.position.set(px, py + hop * 0.2, 0);
    mvpTag.visible = t > 616.3 && t < 622.6;
    if (mvpTag.visible) {
      mvpTag.position.set(px, py + 2.05 + Math.sin(t * 2.2) * 0.06, 0.3);
      mvpTag.quaternion.copy(camera.quaternion);
      mvpTag.scale.setScalar(ease.outBack(span(t, 616.3, 616.7)));
      mvpTag.material.opacity = 1 - span(t, 621.6, 622.6);
    }
    // sparks on each snap
    sparks.set([
      { o: new THREE.Vector3(lerpX(tSnap, [[0, -3.2], [1, -3.2]]), CUBE_Y + 0.5, 0), at: tSnap, color: '#FFD27A', speed: 1.2 },
      { o: new THREE.Vector3(-2.8, CUBE_Y + 0.4, 0), at: tSnap + 1.6, color: '#9fd8ff', speed: 1.2 },
      { o: new THREE.Vector3(-2.6, CUBE_Y + 0.4, 0), at: tSnap + 3.4, color: '#FFD27A', speed: 1.2 },
    ]);
    void shell;
    // door flare when the cube reaches it
    doors[0].dLight.intensity = 120 + 90 * pulse(span(t, 619.0, 621.2));
    updatePulses([{ at: 620.0, x: 7.8, z: 0, size: 6.5 }], t);
    // cube fades into the city street
    const fade = 1 - span(t, 621.4, 623.2);
    if (fade < 1) {
      painGrp.visible = false;
      mvpGrp.visible = false;
      mvpGrp.traverse((n) => n.material && (n.material.transparent = true));
    }
    void fade;
    camKeys(t, [
      [beat.t0, [-18.5, 4.8, 11.6], [-12.6, 1.25, 0]],
      [607.8, [-15.6, 3.5, 9.5], [-11.2, 1.05, 0]],
      [609.4, [-11.6, 2.9, 8.6], [-8.6, 1.05, 0]],
      [tSnap, [-5.6, 2.25, 7.0], [-3.0, 0.98, 0]],
      [tGo + 0.1, [-0.9, 1.85, 5.6], [-1.4, 0.95, 0]],
      [620.0, [2.5, 1.95, 5.9], [5.8, 1.25, 0]],
      [beat.t1, [4.6, 2.5, 6.8], [8.0, 1.45, 0]],
    ]);
  }

  function shotPaid(t, beat) {
    scene.fog = new THREE.Fog('#04060c', 22, 90);
    const tReach = 645.0;
    const tPay = 655.5;
    setDoors([0], { brightness: 1, paidK: 0.6 + 0.4 * ease.outCubic(span(t, tReach, tReach + 0.5)) + 0.5 * pulse(span(t, tPay, tPay + 1.1)), openK: 1 });
    setPaths(1, 'all');
    setSpots(0.35, t);
    setBelt(beltScroll(t, 645.0, null, 1, 0.9));
    const px = lerpX(t, [
      [beat.t0, 0.6],
      [tReach, 5.7],
      [tReach + 1.5, 7.05],
      [tPay, 7.35],
      [beat.t1, 9.4],
    ]);
    const pulsePay = pulse(span(t, tPay, tPay + 1.3));
    const fade = 1 - span(t, 658.8, 660.6);
    painGrp.visible = fade > 0.02;
    painGrp.position.set(px, CUBE_Y + Math.sin(t * 3.2) * 0.02 + pulsePay * 0.14, 0);
    painBlock.rotation.y = t * 0.5;
    painGrp.scale.setScalar(1.0);
    painGrp.traverse((n) => {
      if (n.material && n.material.opacity !== undefined) {
        n.material.transparent = true;
        n.material.opacity = Math.min(n.material.userData?.baseOpacity ?? 1, 1) * fade;
      }
    });
    painShellShow(t, 600);
    mvpGrp.position.set(px, CUBE_Y + pulsePay * 0.14, 0);
    mvpGrp.traverse((n) => {
      if (n.material && n.material.transparent) {
        if (n.material.userData.base === undefined) n.material.userData.base = n.material.opacity;
        n.material.opacity = n.material.userData.base * (0.4 + 0.6 * fade);
      }
    });
    // the PAID · $29/mo tag pops above the door
    paidTag.visible = t > 649.4;
    if (paidTag.visible) {
      const k = ease.outBack(span(t, 649.4, 649.9));
      paidTag.position.set(8.4, 6.35 + Math.sin(t * 1.8) * 0.07, 1.2);
      paidTag.quaternion.copy(camera.quaternion);
      paidTag.scale.setScalar(k * (1 + pulsePay * 0.14));
    }
    updatePulses(
      [
        { at: 645.0, x: 7.4, z: 0, size: 6 },
        { at: 649.4, x: 7.8, z: 0, size: 7.5 },
        { at: tPay, x: 7.9, z: 0, size: 9.5 },
        { at: tPay + 0.35, x: 10.5, z: 0.4, size: 7 },
      ],
      t,
    );
    sparks.set([
      { o: new THREE.Vector3(7.5, CUBE_Y + 0.5, 0.1), at: tReach, color: '#FFD27A', speed: 1.3 },
      { o: new THREE.Vector3(7.8, CUBE_Y + 0.6, 0.1), at: 648.9, color: '#FFD27A', speed: 1.3 },
      { o: new THREE.Vector3(7.8, CUBE_Y + 0.6, 0.1), at: 653.0, color: '#9fd8ff', speed: 1.3 },
      { o: new THREE.Vector3(8.0, CUBE_Y + 0.8, 0.1), at: tPay, color: '#2EE6A6', speed: 1.8 },
    ]);
    camKeys(t, [
      [beat.t0, [-1.0, 1.45, 5.9], [2.8, 1.05, 0]],
      [tReach, [1.0, 1.5, 6.2], [6.0, 1.6, 0]],
      [649.6, [0.4, 2.2, 8.0], [7.1, 2.55, 0]],
      [tPay + 0.3, [-0.6, 2.65, 9.0], [7.3, 3.0, 0]],
      [beat.t1, [-1.8, 3.0, 9.8], [7.6, 3.15, 0]],
    ]);
  }

  function shotFlood(t, beat) {
    scene.fog = null;
    setDoors([0, 1, 2], { brightness: 1, paidK: 1, openK: 1 });
    setPaths(1, 'out');
    lanesGrp.visible = true;
    belt.visible = true;
    setBelt(beltScroll(t, beat.t0, null, 1, 1.9));
    minisGrp.visible = true;
    const cubes = minisGrp.children;
    for (let i = 0; i < MINIS; i++) {
      const lane = i % 3;
      const j = Math.floor(i / 3);
      const z = LANE_Z[lane];
      const period = 31;
      const raw = ((j * (period / 12) + (t - beat.t0) * 2.35 + lane * 1.7) % period + period) % period;
      const x = -24 + raw;
      const c = cubes[i];
      c.position.set(x, CUBE_Y + Math.sin(t * 3 + i) * 0.03, z);
      c.rotation.y = Math.sin(t * 0.8 + i * 0.7) * 0.16;
      const k = smooth(-13.9, -12.6, x) * (1 - smooth(7.6, 9.6, x));
      c.scale.setScalar(Math.max(0.001, k));
      c.visible = k > 0.02;
    }
    // green money pulses lighting up the dark city
    const pairs = cueAt(beat, 'pulse', 0);
    const pays = beat.cues.filter((c) => c.k === 'paya' || c.k === 'pulse' || c.k === 'chime').map((c) => c.at);
    const plist = [];
    pays.forEach((at, i) => {
      const lane = i % 3;
      plist.push({ at, x: 7.9, z: LANE_Z[lane], size: 8 });
      plist.push({ at: at + 0.25, x: 15 + (i % 3) * 6, z: (i % 2 ? 1 : -1) * (7.5 + (i % 2) * 2), size: 9 });
      plist.push({ at: at + 0.5, x: 25 + (i % 2) * 7, z: (i % 2 ? -1 : 1) * 4.5, size: 10 });
    });
    void pairs;
    updatePulses(plist, t);
    sparks.set([]);
    counterGrp.visible = false;
    camKeys(t, [
      [beat.t0, [14.5, 7.8, 21.5], [2.0, 1.5, 0]],
      [689.4, [-5.5, 14.5, 34.0], [0.2, 1.2, 0]],
      [beat.t1, [-27.0, 25.0, 47.0], [0, 0.4, 0]],
    ]);
  }

  /* ───────────────────────── frame dispatcher ───────────────────────── */

  let baseAspect = 16 / 9;

  function render(t, beat) {
    resetSet();
    updateOrbs(t);
    switch (beat.shot) {
      case 'hook':
        shotHook(t, beat);
        break;
      case 'button':
        shotButton(t, beat);
        break;
      case 'factory':
        shotFactory(t, beat);
        break;
      case 'pullback':
        shotPullback(t, beat);
        break;
      case 'wall':
        shotWall(t, beat);
        break;
      case 'dome':
        shotDome(t, beat);
        break;
      case 'launch':
        shotLaunch(t, beat);
        break;
      case 'monitor':
        shotMonitor(t, beat);
        break;
      case 'split':
        shotSplit(t, beat);
        break;
      case 'flip':
        shotFlip(t, beat);
        break;
      case 'city':
        shotCity(t, beat);
        break;
      case 'reverse':
        shotReverse(t, beat);
        break;
      case 'paid':
        shotPaid(t, beat);
        break;
      case 'flood':
        shotFlood(t, beat);
        break;
      default:
        setCam(defaultCam, [0, 0, 0]);
    }
    sparks.update(t);
    if (beat.shot !== 'split') renderer.render(scene, camera);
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
