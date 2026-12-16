// Three low-poly objects in the poster palette. Illustrations, not product photographs.
import * as THREE from './vendor/three.module.min.js';

const PAL = { paper: 0xefe6d3, ink: 0x14110f, red: 0xa8281c, mustard: 0xc98a17, teal: 0x0d4f4a, bone: 0xf2e9d6 };
const mat = (color, flat = true) => new THREE.MeshStandardMaterial({ color, flatShading: flat, roughness: 0.92, metalness: 0 });

function extrude(points, depth, bevel = 0.035) {
  const shape = new THREE.Shape();
  points.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, steps: 1, curveSegments: 1 });
  geo.center();
  return geo;
}

function sneaker() {
  const g = new THREE.Group();

  // sole: a thick slab whose toe lifts off the ground
  const soleShape = new THREE.Shape();
  soleShape.moveTo(-1.26, 0.06);
  soleShape.quadraticCurveTo(-1.32, 0.24, -1.10, 0.30);
  soleShape.lineTo(0.92, 0.30);
  soleShape.quadraticCurveTo(1.28, 0.30, 1.34, 0.17);
  soleShape.quadraticCurveTo(1.31, 0.03, 1.08, 0.03);
  soleShape.lineTo(-1.22, 0.03);
  soleShape.closePath();
  const soleGeo = new THREE.ExtrudeGeometry(soleShape, { depth: 0.92, bevelEnabled: true, bevelSize: 0.045, bevelThickness: 0.045, bevelSegments: 1, steps: 1, curveSegments: 4 });
  soleGeo.center();
  const sole = new THREE.Mesh(soleGeo, mat(PAL.ink));
  sole.position.y = -0.42;
  g.add(sole);

  // upper: heel counter rising at the back, instep falling to the toe
  const upperShape = new THREE.Shape();
  upperShape.moveTo(-1.08, 0.28);
  upperShape.lineTo(-1.10, 0.66);
  upperShape.quadraticCurveTo(-0.96, 0.78, -0.72, 0.76);
  upperShape.lineTo(-0.22, 0.72);
  upperShape.quadraticCurveTo(0.18, 0.62, 0.62, 0.48);
  upperShape.quadraticCurveTo(1.02, 0.40, 1.22, 0.31);
  upperShape.lineTo(1.16, 0.26);
  upperShape.lineTo(-1.08, 0.26);
  upperShape.closePath();
  const upperGeo = new THREE.ExtrudeGeometry(upperShape, { depth: 0.84, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 1, steps: 1, curveSegments: 4 });
  upperGeo.center();
  const upper = new THREE.Mesh(upperGeo, mat(PAL.red));
  upper.position.set(0.0, 0.10, 0);
  g.add(upper);

  // heel counter panel
  const heel = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.40, 0.80), mat(PAL.mustard));
  heel.position.set(-0.94, 0.20, 0);
  heel.rotation.z = 0.08;
  g.add(heel);

  // toe cap, narrower than the body so the shoe tapers
  const toe = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.20, 0.72), mat(PAL.bone));
  toe.position.set(0.86, -0.02, 0);
  toe.rotation.z = -0.10;
  g.add(toe);

  // tongue
  const tongue = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.07, 0.44), mat(PAL.bone));
  tongue.position.set(-0.16, 0.44, 0);
  tongue.rotation.z = 0.30;
  g.add(tongue);

  // collar around the ankle opening
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.055, 4, 12, Math.PI), mat(PAL.bone));
  collar.position.set(-0.62, 0.44, 0);
  collar.rotation.set(Math.PI / 2, 0, -0.15);
  g.add(collar);

  // laces: geometry across the instep, not a texture
  for (let i = 0; i < 3; i++) {
    const lace = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.62, 6), mat(PAL.bone));
    lace.rotation.set(Math.PI / 2, 0, 0);
    lace.position.set(-0.30 + i * 0.24, 0.50 - i * 0.06, 0);
    g.add(lace);
  }
  return g;
}

function headphones() {
  const g = new THREE.Group();
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.095, 5, 18, Math.PI), mat(PAL.ink));
  band.rotation.z = 0;
  band.position.y = 0.02;
  g.add(band);
  for (const sx of [-1, 1]) {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.26, 10), mat(PAL.teal));
    cup.rotation.x = Math.PI / 2;
    cup.position.set(sx * 0.86, -0.06, 0);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.1, 10), mat(PAL.mustard));
    pad.rotation.x = Math.PI / 2;
    pad.position.set(sx * 0.86, -0.06, sx * 0.17);
    g.add(cup, pad);
  }
  return g;
}

function tee() {
  const g = new THREE.Group();
  const body = extrude([
    [-0.50, 0.95], [-1.16, 0.72], [-0.96, 0.34], [-0.62, 0.46], [-0.62, -0.95],
    [0.62, -0.95], [0.62, 0.46], [0.96, 0.34], [1.16, 0.72], [0.50, 0.95],
    [0.22, 0.78], [0.00, 0.70], [-0.22, 0.78],
  ], 0.20);
  g.add(new THREE.Mesh(body, mat(PAL.mustard)));
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.045, 4, 10, Math.PI), mat(PAL.ink));
  collar.position.set(0, 0.80, 0.11);
  collar.rotation.x = -0.5;
  g.add(collar);
  return g;
}

export function mount(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  camera.position.set(0, 0.15, 7.2);

  const world = new THREE.Group();
  scene.add(world);

  const objects = [sneaker(), headphones(), tee()];
  const base = [-0.55, -0.30, -0.45];
  objects.forEach((o, i) => {
    o.position.x = (i - 1) * 2.95;
    o.rotation.y = base[i];
    o.rotation.x = 0.10;
    o.scale.setScalar(1.12);
    world.add(o);
  });

  scene.add(new THREE.AmbientLight(0xffffff, 1.15));
  const key = new THREE.DirectionalLight(0xfff4e0, 2.1);
  key.position.set(-3, 5, 6);
  const fill = new THREE.DirectionalLight(0x9fd8d2, 0.9);
  fill.position.set(5, -2, 3);
  const rim = new THREE.DirectionalLight(0xffd9a0, 0.7);
  rim.position.set(0, 2, -6);
  scene.add(key, fill, rim);

  const qs = new URLSearchParams(location.search);
  const startY = qs.has('ry') ? parseFloat(qs.get('ry')) : 0;
  const startX = qs.has('rx') ? parseFloat(qs.get('rx')) : 0.10;
  let vx = 0, vy = 0, targetX = startX, targetY = startY, dragging = false, lastX = 0, lastY = 0, idle = 0.0016;
  const box = new THREE.Box3().setFromObject(world);
  const bounds = box.getSize(new THREE.Vector3());
  const setSize = () => {
    const r = canvas.getBoundingClientRect();
    const w = Math.max(1, r.width), h = Math.max(1, r.height);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const tanHalf = Math.tan((camera.fov * Math.PI) / 360);
    const zH = bounds.y / 2 / tanHalf;
    const zW = bounds.x / 2 / tanHalf / camera.aspect;
    camera.position.z = Math.max(zH, zW) * 1.0 + bounds.z;
    camera.position.y = 0.1;
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
  };
  setSize();
  window.addEventListener('resize', setSize);

  const down = (e) => { dragging = true; lastX = e.clientX; lastY = e.clientY; canvas.setPointerCapture?.(e.pointerId); canvas.classList.add('grabbing'); };
  const move = (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX, dy = e.clientY - lastY;
    lastX = e.clientX; lastY = e.clientY;
    vx = dx * 0.011; vy = dy * 0.007;
    targetY += vx; targetX = Math.max(-0.55, Math.min(0.55, targetX + vy));
  };
  const up = () => { dragging = false; canvas.classList.remove('grabbing'); };
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('pointerleave', up);

  let raf = 0;
  const tick = () => {
    raf = requestAnimationFrame(tick);
    if (!dragging) {
      targetY += vx + idle;
      targetX += vy;
      vx *= 0.94; vy *= 0.9;
      targetX *= 0.985;
    }
    // each object turns in place: a shared turntable would swing the row into itself
    for (let i = 0; i < objects.length; i++) {
      const o = objects[i];
      const wantY = base[i] + targetY;
      o.rotation.y += (wantY - o.rotation.y) * 0.12;
      o.rotation.x += (targetX - o.rotation.x) * 0.12;
    }
    renderer.render(scene, camera);
  };
  tick();
  return { stop() { cancelAnimationFrame(raf); renderer.dispose(); } };
}

export function supported() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch (e) { return false; }
}
