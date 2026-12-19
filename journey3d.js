// 3D version of the "journey" diagram. Progressive enhancement: the original SVG stays
// in the page and is only hidden once the 3D scene has rendered successfully.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js';

const host = document.querySelector('.path-card .paths');
if (host) {
  try { init(host); } catch (err) { console.warn('3D journey unavailable, keeping the 2D diagram.', err); }
}

function init(host) {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);

  const stage = document.createElement('div');
  stage.className = 'paths3d';
  stage.appendChild(renderer.domElement);
  host.appendChild(stage);

  // ---------- scene ----------
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
  const world = new THREE.Group();
  scene.add(world);

  scene.add(new THREE.AmbientLight(0xffffff, 1.1));
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(4, 8, 6);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0x9cc8ff, 0.8);
  fill.position.set(-6, 2, -4);
  scene.add(fill);

  const BLUE = 0x007fff, LIGHT = 0x66b5ff, RED = 0xff2400;

  // Four routes from A to B, spread through height and depth
  const defs = [
    { color: RED,   r: 0.085, pts: [[-5,0,0],[-3.6,.3,.4],[-2,1.5,.9],[0,2.0,1.1],[2.2,1.3,.8],[3.8,.35,.3],[5,0,0]] },
    { color: BLUE,  r: 0.06,  pts: [[-5,0,0],[-3.5,.15,.2],[-1.8,.95,.3],[0,.85,.35],[2,.45,.2],[3.7,.1,.1],[5,0,0]] },
    { color: LIGHT, r: 0.06,  pts: [[-5,0,0],[-3.5,-.1,-.2],[-1.8,-.65,-.7],[0,-.55,-.9],[2,-.25,-.5],[3.7,-.05,-.2],[5,0,0]] },
    { color: LIGHT, r: 0.06,  pts: [[-5,0,0],[-3.5,-.3,-.5],[-1.9,-1.7,-1.4],[0,-2.0,-1.6],[2.2,-1.1,-1.0],[3.8,-.25,-.4],[5,0,0]] }
  ];
  const curves = defs.map((d) => {
    const curve = new THREE.CatmullRomCurve3(d.pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])), false, 'catmullrom', 0.5);
    const mat = new THREE.MeshStandardMaterial({ color: d.color, roughness: 0.35, metalness: 0.05, emissive: d.color, emissiveIntensity: 0.25 });
    world.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 180, d.r, 16, false), mat));
    return curve;
  });

  // Ground grid and drop lines give a sense of depth
  const GROUND = -2.3;
  const grid = new THREE.GridHelper(11, 11, BLUE, BLUE);
  grid.position.y = GROUND;
  grid.material.transparent = true;
  grid.material.opacity = 0.12;
  world.add(grid);
  [-5, 5].forEach((x) => {
    const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x, 0, 0), new THREE.Vector3(x, GROUND, 0)]);
    world.add(new THREE.Line(g, new THREE.LineBasicMaterial({ color: BLUE, transparent: true, opacity: 0.3 })));
  });

  const solid = (color, emissive) => new THREE.MeshStandardMaterial({ color, roughness: 0.3, metalness: 0.05, emissive: emissive || color, emissiveIntensity: 0.3 });
  const pointA = new THREE.Mesh(new THREE.SphereGeometry(0.26, 32, 20), solid(BLUE));
  pointA.position.set(-5, 0, 0);
  const pointB = new THREE.Mesh(new THREE.SphereGeometry(0.34, 32, 20), solid(BLUE));
  pointB.position.set(5, 0, 0);
  world.add(pointA, pointB);

  // Rings that always face the camera
  const billboards = [];
  const ringMat = new THREE.MeshBasicMaterial({ color: BLUE });
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.028, 12, 64), new THREE.MeshBasicMaterial({ color: BLUE, transparent: true, opacity: 0.45 }));
  pointB.add(halo);
  billboards.push(halo);

  function marker(curveIndex, t) {
    const g = new THREE.Group();
    g.position.copy(curves[curveIndex].getPointAt(t));
    g.add(new THREE.Mesh(new THREE.SphereGeometry(0.16, 24, 16), solid(0xffffff)));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.042, 12, 40), ringMat);
    g.add(ring);
    billboards.push(ring);
    world.add(g);
    return g;
  }
  const m1 = marker(0, 0.3), m2 = marker(2, 0.52), m3 = marker(1, 0.72);

  // A small light that travels the highlighted route
  const traveler = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 14), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  const travelerGlow = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 14), new THREE.MeshBasicMaterial({ color: RED, transparent: true, opacity: 0.35 }));
  traveler.add(travelerGlow);
  traveler.visible = !reduceMotion;
  world.add(traveler);

  // ---------- HTML labels ----------
  function tag(text, dir, len) {
    const el = document.createElement('div');
    el.className = 'j3-tag j3-' + dir;
    el.style.setProperty('--len', (len || 26) + 'px');
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = '<div><span></span><i></i></div>';
    el.querySelector('span').textContent = text;
    stage.appendChild(el);
    return el;
  }
  function endLabel(text, side) {
    const el = document.createElement('div');
    el.className = 'j3-tag j3-end j3-end-' + side;
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = '<div><span></span></div>';
    el.querySelector('span').textContent = text;
    stage.appendChild(el);
    return el;
  }
  const labels = [
    { el: endLabel('POINT A', 'a'), obj: pointA, dy: -26 },
    { el: endLabel('POINT B · YOUR PRIZE', 'b'), obj: pointB, dy: -66 },
    { el: tag('You might be here', 'up', 26), obj: m1, dy: -16 },
    { el: tag('You might be here', 'down', 24), obj: m2, dy: 16 },
    { el: tag('You might be here', 'down', 92), obj: m3, dy: 16 }
  ];

  const hint = document.createElement('div');
  hint.className = 'j3-hint';
  hint.textContent = 'Drag to rotate';
  stage.appendChild(hint);

  // ---------- sizing ----------
  let w = 0, h = 0;
  function resize() {
    w = stage.clientWidth; h = stage.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const dist = Math.max(9.4, 12.3 / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect));
    camera.position.set(0, dist * 0.24, dist);
    camera.lookAt(0, -0.2, 0);
    camera.updateProjectionMatrix();
  }

  // ---------- interaction ----------
  let yaw = 0, pitch = 0, targetYaw = 0, targetPitch = 0, drag = null;
  stage.addEventListener('pointerdown', (e) => {
    drag = { x: e.clientX, y: e.clientY };
    try { stage.setPointerCapture(e.pointerId); } catch (_) {}
    hint.classList.add('gone');
  });
  stage.addEventListener('pointermove', (e) => {
    if (!drag) return;
    targetYaw = clamp(targetYaw + (e.clientX - drag.x) * 0.006, -1.1, 1.1);
    targetPitch = clamp(targetPitch + (e.clientY - drag.y) * 0.004, -0.4, 0.5);
    drag.x = e.clientX; drag.y = e.clientY;
  });
  const endDrag = () => { drag = null; };
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);
  stage.addEventListener('dblclick', () => { targetYaw = 0; targetPitch = 0; });

  // ---------- render loop ----------
  const v = new THREE.Vector3();
  function placeLabels() {
    labels.forEach((l) => {
      l.obj.getWorldPosition(v);
      v.project(camera);
      const x = (v.x * 0.5 + 0.5) * w;
      const y = (-v.y * 0.5 + 0.5) * h;
      l.el.style.transform = 'translate(' + x.toFixed(1) + 'px,' + (y + l.dy).toFixed(1) + 'px)';
    });
  }
  function draw(now) {
    const t = now / 1000;
    yaw += (targetYaw - yaw) * 0.12;
    pitch += (targetPitch - pitch) * 0.12;
    world.rotation.y = yaw + (reduceMotion ? 0 : Math.sin(t * 0.45) * 0.14);
    world.rotation.x = pitch;
    if (!reduceMotion) traveler.position.copy(curves[0].getPointAt((t / 7) % 1));
    world.updateMatrixWorld(true);
    billboards.forEach((b) => b.lookAt(camera.position));
    renderer.render(scene, camera);
    placeLabels();
  }

  let visible = true, running = false;
  function loop(now) {
    if (!visible) { running = false; return; }
    draw(now);
    requestAnimationFrame(loop);
  }
  function start() { if (!running) { running = true; requestAnimationFrame(loop); } }

  // First render, then hide the 2D fallback
  resize();
  draw(performance.now());
  host.classList.add('is-3d');
  resize();

  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(stage);
  else window.addEventListener('resize', resize);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((entries) => { visible = entries[0].isIntersecting; if (visible) start(); }).observe(stage);
  }
  start();
}
