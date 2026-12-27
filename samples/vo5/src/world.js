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
  // hangs high and behind the line: a scoreboard over the shot, never in the
  // belt's line of sight
  const counterGrp = new THREE.Group();
  counterGrp.position.set(-3.4, 5.9, -4.6);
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
    outsideGrp.visible = false;
  }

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

  /* ───────────────────────── safe-frame camera fit ─────────────────────────
     Every shot names what the viewer has to see at time t as weighted groups
     of world boxes — [x0, x1, y0, y1, z0, z1]. frameFit() then dollies the
     camera back along its own view axis (never sideways, never closer, never
     re-aimed) exactly far enough for every corner to sit inside the safe
     rect, clear of the frame edges and the player chrome. Blending group
     weights over ~0.6 s keeps the move smooth when the subject changes. */

  const SAFE_X = 0.88; // NDC half-width kept clear of the frame edge
  const SAFE_Y = 0.7; // NDC half-height kept clear (top labels + bottom player bar)
  const _fwd = new THREE.Vector3();
  const _rgt = new THREE.Vector3();
  const _upv = new THREE.Vector3();
  const _rel = new THREE.Vector3();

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
        for (let i = 0; i < 8; i++) {
          _rel.set((i & 1 ? bx[1] : bx[0]) - cx, (i & 2 ? bx[3] : bx[2]) - cy, (i & 4 ? bx[5] : bx[4]) - cz);
          const depth = _rel.dot(_fwd);
          const need = Math.max(Math.abs(_rel.dot(_rgt)) / (tanX * SAFE_X), Math.abs(_rel.dot(_upv)) / (tanY * SAFE_Y));
          if (need - depth > back) back = need - depth;
        }
      }
      // the farthest any requested group needs; the weight ramps it in smoothly
      const needBack = w * Math.min(40, Math.max(0, back));
      if (needBack > acc) acc = needBack;
      wsum += w;
    }
    if (wsum > 0 && acc > 0.001) camera.position.addScaledVector(_fwd, -acc);
  }

  // the boxes the shots keep in frame
  const cubeBox = (x, half = 0.95, top = 2.25) => [x - half, x + half, -0.1, top, -half, half];
  const chipBox = (x) => [x - 2.0, x + 2.4, 2.6, 3.75, 0.4, 0.6];
  const counterBox = [-6.6, -0.2, 5.05, 6.75, -4.6, -4.6];
  const doorBox = (z = 0) => [DOOR_X - 0.6, DOOR_X + 0.6, G, G + 7.25, z - 2.6, z + 2.6];
  const monitorBox = [6.2, 6.5, 0.25, 5.75, -4.75, 4.75];
  const signBox = [WALL_X - 0.8, WALL_X - 0.7, 5.76, 7.34, -2.7, 2.7];
  const leverBox = [-12.7, -10.1, G, 2.1, 2.5, 4.5];
  const flipBox = [-6.9, 1.7, G, 4.45, -3.4, -3.4];
  const paidTagBox = [6.7, 10.1, 5.68, 7.02, 1.2, 1.2];
  const tagBoxAt = (x, y, w, h, z) => [x - w / 2, x + w / 2, y - h / 2, y + h / 2, z, z];

  // points that hug the dome's silhouette (top + three latitude rings)
  const domeFit = [G + DOME_R].flatMap((top) => [
    [DOME_C.x, top, 0],
    ...[0.08, 0.5, 1].flatMap((lat) => {
      const y = G + Math.sin((lat * Math.PI) / 2) * DOME_R;
      const r = Math.cos((lat * Math.PI) / 2) * DOME_R;
      return Array.from({ length: 8 }, (_, i) => [DOME_C.x + Math.cos((i * Math.PI) / 4) * r, y, Math.sin((i * Math.PI) / 4) * r]);
    }),
  ]).map((p) => [p[0], p[0], p[1], p[1], p[2], p[2]]);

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
    tapeGrp.visible = false;
    for (const tg of tapeTags) tg.m.visible = false;
    outsideGrp.visible = false;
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

  function shotFactory(t, beat) {
    scene.fog = new THREE.Fog('#04060c', 11, 54);
    const t0 = beat.t0;
    const t1 = beat.t1;
    const items = beat.cues.filter((c) => c.k === 'item');
    const stations = [-9.8, -7.3, -4.6, -0.7];
    const keys = [
      [t0, -10.9],
      [items[0].at, stations[0]],
      [items[0].at + 1.1, stations[1]],
      [items[1].at, stations[2]],
      [items[1].at + 1.5, stations[3]],
      [t1, 1.9],
    ];
    const cx = lerpX(t, keys);
    const speed = (keys[keys.length - 1][1] - keys[0][1]) / (t1 - t0);
    setBelt(beltScroll(t, t0, null, 1, speed));
    hero.g.visible = true;
    hero.g.position.set(cx, CUBE_Y + Math.sin(t * 4.1) * 0.015, 0);
    hero.g.rotation.y = Math.sin(t * 1.1) * 0.06;
    setMods(hero, [0, 1, 2, 3, 4, 5, 6], [-4, -4, -4, -4, -4, items[0].at, items[1].at + 0.5], t);
    animateCube(hero, t);
    const armStrikes = [[items[0].at], [items[0].at + 1.1], [items[1].at], [items[1].at + 1.5]];
    arms.forEach((a, i) => {
      a.root.visible = true;
      placeArm(a, stations[i], i % 2 === 0 ? 1 : -1);
      a.strikes = armStrikes[i];
    });
    const em = [];
    arms.forEach((a, i) => {
      for (const ts of a.strikes) em.push({ o: new THREE.Vector3(stations[i], 1.34, 0), at: ts, color: i % 2 ? '#9fd8ff' : '#FFD27A' });
    });
    sparks.set(em);
    items.forEach((c, i) => {
      const k = span(t, c.at - 0.05, c.at + 2.4);
      showPromptChip(i, c.label || '', cx + 0.2, 3.2, 0.4, k);
    });
    // the camera rides just ahead of the cube, looking back at it and its prompt
    camKeys(t, [
      [t0, [-8.4, 2.95, 8.6], [-10.7, 1.9, 0], 34],
      [items[0].at, [-7.2, 2.8, 8.2], [-9.5, 1.85, 0], 34],
      [items[1].at, [-2.2, 2.8, 8.2], [-4.4, 1.85, 0], 34],
      [t1, [4.2, 2.95, 8.6], [1.8, 1.95, 0], 34],
    ]);
    frameFit([[1, [cubeBox(cx), chipBox(cx)]]]);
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
        [beat.t0, [-8.4, 3.3, 11.8], [-4.6, 2.6, -0.8], 34],
        [beat.t1, [-6.0, 3.0, 9.8], [-4.0, 2.45, -0.8], 34],
      ]);
      const cx = (((t * 1.25) % 16.5) + 16.5) % 16.5 - 12.4;
      frameFit([[1, [cubeBox(cx), counterBox]]]);
    } else {
      const ang = -0.5 + 0.11 * (t - beat.t0);
      const R = 52;
      setCam([DOME_C.x + Math.sin(ang) * R, G + 13.5, Math.cos(ang) * R], [DOME_C.x, 5.6, 0], 42);
      frameFit([[1, domeFit]]);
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
      [beat.t0, [-15.6, 2.5, 8.6], [-10.2, 0.9, 2.4], 36],
      [271.6, [-14.4, 2.15, 7.2], [-10.6, 0.85, 2.9], 36],
      [tLever + 0.3, [-14.0, 2.1 + shake, 6.9], [-10.7, 0.8 + shake, 3.0], 36],
      [tLever + 1.5, [-11.4, 3.6, 10.8], [-4.4, 1.5, 0.6], 36],
      [tHype - 0.5, [-6.4, 4.4, 12.0], [4.6, 2.8, 0.0], 34],
      [tHype + 1.8, [-3.0, 3.55, 6.2], [6.35, 3.7, 0.0], 34],
      [beat.t1, [-1.2, 3.5, 4.6], [6.35, 3.75, 0.0], 34],
    ]);
    // lever → the whole line under spotlights → the monitor and its sign
    const kLever = 1 - span(t, tLever + 0.9, tLever + 1.5);
    const kLine = span(t, tLever + 0.9, tLever + 1.5) * (1 - span(t, tHype - 0.9, tHype - 0.3));
    const kBoard = span(t, tHype - 0.9, tHype - 0.3);
    frameFit([
      [kLever, [leverBox]],
      [kLine, [[-11.6, 4.6, G, 5.4, -1.8, 1.8], signBox]],
      [kBoard, [monitorBox, signBox]],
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
        [beat.t0, [-5.8, 3.5, 5.4], [6.5, 3.6, 0], 34],
        [297.0, [-4.4, 3.5, 3.7], [6.5, 3.6, 0], 34],
        [beat.t1, [-3.2, 3.45, 2.7], [6.5, 3.6, 0], 34],
      ]);
    } else {
      camKeys(t, [
        [beat.t0, [-3.2, 3.45, 2.7], [6.5, 3.6, 0], 34],
        [318.6, [-1.2, 3.5, 1.2], [6.5, 3.6, 0.6], 34],
        [beat.t1, [-0.5, 3.5, 0.7], [6.5, 3.6, 0.9], 34],
      ]);
    }
    frameFit([[1, [monitorBox, signBox]]]);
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
    // each viewport gets its own safe-frame fit around its own subject
    setCam([SPLIT_L + 4.2 + drift, 2.5, 9.8], [SPLIT_L - 0.4, 0.55, 0], 36);
    frameFit([
      [
        1,
        [
          [SPLIT_L - 3.5, SPLIT_L - 1.4, G, G + 3.2, -0.7, 1.2], // the builder
          [SPLIT_L + 0.1, SPLIT_L + 2.1, G, G + 2.2, -1.1, 1.1], // the overgrown cube
        ],
      ],
    ]);
    renderer.render(scene, camera);
    renderer.setViewport(half, 0, sz.x - half, sz.y);
    renderer.setScissor(half, 0, sz.x - half, sz.y);
    setCam([SPLIT_R - 2.4 - drift, 2.3, 7.4], [SPLIT_R + 0.4, 0.45, 0], 36);
    frameFit([[1, [[SPLIT_R - 1.6, SPLIT_R + 2.4, G, G + 2.6, -1.9, 1.9]]]]);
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
      [beat.t0, [-3.8, 9.6, 40.0], [-1.7, 2.6, 0], 46],
      [517.4, [-2.6, 7.2, 25.0], [-1.6, 2.5, 0], 42],
      [520.6, [-0.8, 4.6, 17.0], [0.6, 2.7, 0], 36],
      [beat.t1, [0.8, 3.9, 13.0], [1.6, 2.8, 0], 34],
    ]);
    // lever → the flip board → the storefront door takes over
    frameFit([
      [1 - span(t, 517.2, 519.0), [leverBox]],
      [1 - span(t, 519.6, 521.2), [flipBox]],
      [1, [doorBox()]],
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
      [beat.t0, [2.0, 10.6, 25.0], [12.8, 1.1, 0.8], 34],
      [577.6, [7.0, 8.6, 21.0], [19.0, 0.7, -0.8], 34],
      [580.2, [15.0, 6.2, 15.0], [26.5, 0.7, -1.6], 34],
      [beat.t1, [24.5, 4.4, 10.0], [34.8, 0.9, -3.0], 34],
    ]);
    // storefront + trail → first tag → second tag, each followed right along the tape
    frameFit([
      [1 - span(t, 577.6, 579.4), [doorBox(), [9.2, 19, G, G + 0.8, -2, 4.6]]],
      [span(t, 579.2, 580.2) * (1 - span(t, 581.2, 582.0)), [tagBoxAt(25, G + 2.0, 3.7, 1.17, -1.0), [22.4, 27.6, G, G + 3.2, -4, 2]]],
      [span(t, 581.0, 582.2), [tagBoxAt(35.4, G + 2.1, 3.7, 1.17, -3.4), [32.8, 38, G, G + 3.4, -6.4, -0.6]]],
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
      [beat.t0, [-29.6, 4.8, 12.8], [-22.0, 1.6, 0], 34],
      [606.0, [-23.8, 4.1, 10.8], [-17.6, 1.45, 0], 34],
      [607.8, [-15.8, 3.6, 9.6], [-11.4, 1.35, 0], 34],
      [609.4, [-11.8, 3.0, 8.8], [-8.8, 1.35, 0], 34],
      [tSnap, [-5.8, 2.6, 7.4], [-3.2, 1.6, 0], 34],
      [tGo + 0.1, [-1.2, 2.3, 6.2], [-1.6, 1.65, 0], 34],
      [620.0, [2.2, 2.6, 6.6], [5.8, 2.2, 0], 34],
      [beat.t1, [4.2, 3.0, 7.6], [7.6, 2.4, 0], 34],
    ]);
    // lever → the pain block and its tag (with headroom for the MVP tag) → the door
    const cubeW = smooth(0.4, 3.0, px - camera.position.x) * (1 - span(t, 621.0, 622.4));
    frameFit([
      [span(t, 606.6, 607.6) * (1 - span(t, tOn - 0.3, tOn + 0.7)), [leverBox]],
      [cubeW, [[px - 2.1, px + 2.1, py - 0.95, py + 3.3, -0.95, 0.95]]],
      [span(t, 618.2, 619.6), [doorBox()]],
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
      [beat.t0, [-1.0, 1.45, 5.9], [2.8, 1.05, 0], 34],
      [tReach, [1.0, 1.5, 6.2], [6.0, 1.9, 0], 34],
      [649.6, [0.4, 2.4, 8.0], [7.1, 2.8, 0], 34],
      [tPay + 0.3, [-0.6, 2.9, 9.2], [7.3, 3.3, 0], 34],
      [beat.t1, [-1.8, 3.2, 10.0], [7.6, 3.5, 0], 34],
    ]);
    // the cube rolls in, the door opens around it, then the PAID tag joins the frame
    frameFit([
      [1 - span(t, 658.0, 659.6), [[px - 1.15, px + 1.15, CUBE_Y - 0.95, CUBE_Y + 1.05, -1.05, 1.05]]],
      [1, [doorBox()]],
      [span(t, 649.0, 650.0), [paidTagBox]],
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
      [beat.t0, [14.5, 7.8, 21.5], [2.0, 1.5, 0], 34],
      [689.4, [-5.5, 14.5, 34.0], [0.2, 1.2, 0], 34],
      [beat.t1, [-27.0, 25.0, 47.0], [0, 0.4, 0], 34],
    ]);
    // three lanes, three storefronts — kept whole for the whole pull-back
    frameFit([[1, [[-13.1, 9.6, G, 6.4, -7.8, 7.8]]]]);
  }

  /* ───────────────────────── frame dispatcher ───────────────────────── */

  let baseAspect = 16 / 9;

  function render(t, beat) {
    resetSet();
    updateOrbs(t);
    switch (beat.shot) {
      case 'factory':
        shotFactory(t, beat);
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
