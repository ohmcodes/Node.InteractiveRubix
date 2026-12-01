// Three.js view of the cube. The view never owns cube logic: it shows a
// 54-color array and animates layer turns. After each animation the cubies
// snap back to the grid and are recolored from the new state, so floating
// point errors can never pile up (see docs/DEV_GUIDE.md "Rendering").
import * as THREE from 'three';
import { TrackballControls } from 'three/addons/controls/TrackballControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { FACELETS, getMove, AXES } from '../cube/cube.js';

const AXIS_VEC = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) };

function roundedSquare(size, radius) {
  const s = size / 2, r = radius, shape = new THREE.Shape();
  shape.moveTo(-s + r, -s); shape.lineTo(s - r, -s); shape.quadraticCurveTo(s, -s, s, -s + r);
  shape.lineTo(s, s - r); shape.quadraticCurveTo(s, s, s - r, s); shape.lineTo(-s + r, s);
  shape.quadraticCurveTo(-s, s, -s, s - r); shape.lineTo(-s, -s + r); shape.quadraticCurveTo(-s, -s, -s + r, -s);
  return new THREE.ShapeGeometry(shape, 4);
}

export class CubeView {
  /** @param {HTMLElement} host */
  constructor(host) {
    this.host = host;
    this.palette = {};
    this.labels = false;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    host.appendChild(this.renderer.domElement);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
    this.resetCamera();
    // Trackball, not orbit: orbit stops at the poles, so you could never turn
    // the white (bottom) face up to the top. Trackball turns freely any way.
    this.controls = new TrackballControls(this.camera, this.renderer.domElement);
    this.controls.noPan = true;
    this.controls.rotateSpeed = 3;
    this.controls.zoomSpeed = 1.2;
    this.controls.dynamicDampingFactor = 0.18;
    this.controls.keys = []; // A/S/D are cube hotkeys, not control modes
    this.controls.minDistance = 6; this.controls.maxDistance = 16;

    // Light rides with the camera, so whichever face you look at is lit
    // (a fixed light left the bottom face dark once you turned it toward you).
    this.scene.add(new THREE.AmbientLight(0xffffff, 0.9));
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x9a9aaa, 0.6));
    this.scene.add(this.camera);
    const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(2, 3, 1); this.camera.add(key);
    const fill = new THREE.DirectionalLight(0xffffff, 0.5); fill.position.set(-3, -2, 1); this.camera.add(fill);

    this.root = new THREE.Group(); this.scene.add(this.root);
    this.pivot = new THREE.Group(); this.scene.add(this.pivot);
    this.cubies = new Map(); // "x,y,z" -> mesh
    this.stickers = new Array(54);
    const body = new RoundedBoxGeometry(0.97, 0.97, 0.97, 3, 0.09);
    this.bodyMat = new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.55 });
    // "Recently moved" look: the pieces of the last turned layer get an
    // accent-tinted body (shows in the grooves) and an accent outline.
    this.recentOn = false; this.recent = [];
    this.recentBodyMat = new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.55, emissive: 0x000000 });
    this.recentLineMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95 });
    const outline = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.0, 1.0, 1.0));
    for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
      if (!x && !y && !z) continue;
      const m = new THREE.Mesh(body, this.bodyMat);
      const line = new THREE.LineSegments(outline, this.recentLineMat); line.visible = false; m.add(line); m.userData.outline = line;
      m.position.set(x, y, z); m.userData.grid = [x, y, z];
      this.root.add(m); this.cubies.set(`${x},${y},${z}`, m);
    }
    const sq = roundedSquare(0.84, 0.12);
    for (const f of FACELETS) {
      const mat = new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.35, metalness: 0.05 });
      const s = new THREE.Mesh(sq, mat);
      const n = new THREE.Vector3(...f.normal);
      s.position.copy(n.clone().multiplyScalar(0.487));
      s.lookAt(n.clone().multiplyScalar(2));
      s.userData.facelet = f.index;
      this.cubies.get(f.pos.join(',')).add(s);
      this.stickers[f.index] = s;
    }
    this.anim = null;
    this.resize();
    new ResizeObserver(() => this.resize()).observe(host);
    this.renderer.setAnimationLoop(() => this.tick());
  }

  resetCamera() {
    this.camera.position.set(5.2, 4.4, 7.2);
    this.camera.up.set(0, 1, 0);
    this.camera.lookAt(0, 0, 0);
    this.controls?.target.set(0, 0, 0);
    this.controls?.update();
  }

  resize() {
    const w = this.host.clientWidth || 1, h = this.host.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // keep the whole cube visible on tall, narrow screens
    this.camera.fov = w / h < 0.8 ? 32 / (w / h) * 0.8 : 32;
    this.camera.updateProjectionMatrix();
    this.controls?.handleResize();
  }

  /** @param {Record<string,string>} palette face letter -> css color */
  setPalette(palette) { this.palette = palette; if (this.colors) this.setColors(this.colors); }

  /** @param {string[]} colors 54 face letters ("X" = unpainted) */
  setColors(colors) {
    this.colors = colors.slice();
    colors.forEach((c, i) => this.stickers[i].material.color.set(this.palette[c] || this.palette.X || '#777'));
  }

  highlight(facelets) {
    const set = new Set(facelets || []);
    this.stickers.forEach((s, i) => s.material.emissive.set(set.has(i) ? 0x333333 : 0x000000));
  }

  /** Show the pieces a turn moved (on/off, and the accent color). */
  setRecentStyle(on, color) {
    this.recentOn = on;
    if (color) {
      this.recentLineMat.color.set(color);
      this.recentBodyMat.color.set(color).multiplyScalar(0.55);
      this.recentBodyMat.emissive.set(color).multiplyScalar(0.25);
    }
    if (!on) this.clearRecent();
  }

  clearRecent() {
    for (const c of this.recent) { c.material = this.bodyMat; c.userData.outline.visible = false; }
    this.recent = [];
  }

  markRecent(cubies) {
    this.clearRecent();
    if (!this.recentOn) return;
    this.recent = cubies;
    for (const c of cubies) { c.material = this.recentBodyMat; c.userData.outline.visible = true; }
  }

  /** Facelets on the layer(s) a move turns (for hints). */
  layerFacelets(moveName) {
    const m = getMove(moveName);
    const a = AXES.indexOf(m.axis);
    return FACELETS.filter((f) => m.layers.includes(f.pos[a])).map((f) => f.index);
  }

  /**
   * Animate a move, then recolor with `after`.
   * @returns {Promise<void>}
   */
  animateMove(moveName, after, duration = 250) {
    const m = getMove(moveName);
    const a = AXES.indexOf(m.axis);
    const angle = (m.q === 3 ? -1 : m.q) * Math.PI / 2;
    const layer = [...this.cubies.values()].filter((c) => m.layers.includes(c.userData.grid[a]));
    // Whole-cube turns (x y z) move every piece: nothing to point out.
    if (m.layers.length < 3) this.markRecent(layer); else this.clearRecent();
    if (duration <= 0) { this.setColors(after); return Promise.resolve(); }
    for (const c of layer) this.pivot.attach(c);
    return new Promise((resolve) => {
      this.anim = { axis: AXIS_VEC[m.axis], angle, start: performance.now(), duration: m.q === 2 ? duration * 1.4 : duration, after, resolve };
    });
  }

  /** Stop any running turn at once, without applying its colors. */
  cancelAnim() {
    if (!this.anim) return;
    const { resolve } = this.anim;
    this.anim = null;
    this.pivot.rotation.set(0, 0, 0);
    for (const c of [...this.pivot.children]) {
      this.root.attach(c);
      c.position.set(...c.userData.grid); c.rotation.set(0, 0, 0);
    }
    resolve();
  }

  finishAnim() {
    const { after, resolve } = this.anim;
    this.anim = null;
    this.pivot.rotation.set(0, 0, 0);
    for (const c of [...this.pivot.children]) {
      this.root.attach(c);
      c.position.set(...c.userData.grid); c.rotation.set(0, 0, 0);
    }
    this.setColors(after);
    resolve();
  }

  tick() {
    if (this.anim) {
      const t = Math.min(1, (performance.now() - this.anim.start) / this.anim.duration);
      const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      this.pivot.setRotationFromAxisAngle(this.anim.axis, this.anim.angle * e);
      if (t >= 1) this.finishAnim();
    }
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  /** Raycast a sticker under a client point. */
  pick(clientX, clientY) {
    const r = this.renderer.domElement.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1), this.camera);
    const hit = ray.intersectObjects(this.stickers, false)[0];
    return hit ? hit.object.userData.facelet : null;
  }

  /** Screen-space (px) projection of a world point. */
  project(v) {
    const r = this.renderer.domElement.getBoundingClientRect();
    const p = new THREE.Vector3(...v).project(this.camera);
    return [(p.x + 1) / 2 * r.width, (1 - p.y) / 2 * r.height];
  }
}

/**
 * Work out which move a drag on a sticker means.
 * @returns {string|null}
 */
export function moveFromDrag(view, facelet, dx, dy) {
  const f = FACELETS[facelet];
  const p = f.pos.map((v, i) => v + f.normal[i] * 0.5);
  const base = view.project(p);
  let best = null;
  for (const axis of AXES) {
    const ai = AXES.indexOf(axis);
    if (f.normal[ai] !== 0) continue; // can't turn around the sticker's own normal
    const av = AXIS_VEC[axis].toArray();
    const t = [av[1] * p[2] - av[2] * p[1], av[2] * p[0] - av[0] * p[2], av[0] * p[1] - av[1] * p[0]]; // a × p
    const q = view.project(p.map((v, i) => v + t[i] * 0.3));
    const sx = q[0] - base[0], sy = q[1] - base[1];
    const len = Math.hypot(sx, sy) || 1;
    const dot = (sx * dx + sy * dy) / len / (Math.hypot(dx, dy) || 1);
    if (!best || Math.abs(dot) > Math.abs(best.dot)) best = { axis, dot, layer: f.pos[ai] };
  }
  if (!best || Math.abs(best.dot) < 0.35) return null;
  const positive = best.dot > 0; // +90° about the axis
  const table = {
    x: { 1: ['R', -1], '-1': ['L', 1], 0: ['M', 1] },
    y: { 1: ['U', -1], '-1': ['D', 1], 0: ['E', 1] },
    z: { 1: ['F', -1], '-1': ['B', 1], 0: ['S', -1] },
  };
  const [name, sign] = table[best.axis][best.layer];
  return (positive ? 1 : -1) === sign ? name : name + "'";
}
