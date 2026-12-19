// 3D version of the "journey" diagram. Progressive enhancement: the original SVG stays
// in the page and is only hidden once the 3D scene has rendered successfully.
//
// Time runs left to right (Point A -> Point B). A marker travels the journey and, at
// choice points, jumps from one path to another. A "NOW" plane sweeps along the time axis.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js';

const host = document.querySelector('.path-card .paths');
if (host) {
  try { init(host); } catch (err) {
    console.warn('3D journey unavailable, keeping the 2D diagram.', err);
    host.querySelectorAll('.paths3d, .j3-controls, .j3-phase').forEach((el) => el.remove());
  }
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

  const BLUE = 0x007fff, LIGHT = 0x66b5ff, RED = 0xff2400, AXIS = 0x3d8bff;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  // Four routes from A to B, spread through height and depth. The x axis is time.
  const defs = [
    { color: RED,   r: 0.085, pts: [[-5,0,0],[-3.6,.3,.4],[-2,1.5,.9],[0,2.0,1.1],[2.2,1.3,.8],[3.8,.35,.3],[5,0,0]] },
    { color: BLUE,  r: 0.06,  pts: [[-5,0,0],[-3.5,.15,.2],[-1.8,.95,.3],[0,.85,.35],[2,.45,.2],[3.7,.1,.1],[5,0,0]] },
    { color: LIGHT, r: 0.06,  pts: [[-5,0,0],[-3.5,-.1,-.2],[-1.8,-.65,-.7],[0,-.55,-.9],[2,-.25,-.5],[3.7,-.05,-.2],[5,0,0]] },
    { color: LIGHT, r: 0.06,  pts: [[-5,0,0],[-3.5,-.3,-.5],[-1.9,-1.7,-1.4],[0,-2.0,-1.6],[2.2,-1.1,-1.0],[3.8,-.25,-.4],[5,0,0]] }
  ];
  const curves = defs.map((d) => {
    const curve = new THREE.CatmullRomCurve3(d.pts.map((p) => V(p[0], p[1], p[2])), false, 'catmullrom', 0.5);
    const mat = new THREE.MeshStandardMaterial({ color: d.color, roughness: 0.35, metalness: 0.05, emissive: d.color, emissiveIntensity: 0.25 });
    world.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 180, d.r, 16, false), mat));
    return curve;
  });

  // Ground grid, drop lines and the time axis give depth and a sense of "when"
  const GROUND = -2.3, AXZ = 2.2, TOP = 2.6;
  const grid = new THREE.GridHelper(11, 11, BLUE, BLUE);
  grid.position.y = GROUND;
  grid.scale.z = 0.4;
  grid.material.transparent = true;
  grid.material.opacity = 0.12;
  world.add(grid);
  [-5, 5].forEach((x) => {
    const g = new THREE.BufferGeometry().setFromPoints([V(x, 0, 0), V(x, GROUND, 0)]);
    world.add(new THREE.Line(g, new THREE.LineBasicMaterial({ color: BLUE, transparent: true, opacity: 0.3 })));
  });

  const axisMat = new THREE.MeshBasicMaterial({ color: AXIS });
  const axis = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 10.2, 8), axisMat);
  axis.rotation.z = Math.PI / 2;
  axis.position.set(0.1, GROUND, AXZ);
  const axisHead = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.34, 14), axisMat);
  axisHead.rotation.z = -Math.PI / 2;
  axisHead.position.set(5.37, GROUND, AXZ);
  const tickPts = [];
  [-5, -2.5, 0, 2.5, 5].forEach((x) => tickPts.push(V(x, GROUND, AXZ - 0.14), V(x, GROUND, AXZ + 0.14)));
  const ticks = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(tickPts), new THREE.LineBasicMaterial({ color: AXIS }));
  world.add(axis, axisHead, ticks);

  // The "now" slice sweeps along the time axis
  const nowGeo = new THREE.PlaneGeometry(AXZ * 2, TOP - GROUND);
  const nowPlane = new THREE.Mesh(nowGeo, new THREE.MeshBasicMaterial({ color: BLUE, transparent: true, opacity: 0.07, side: THREE.DoubleSide, depthWrite: false }));
  nowPlane.rotation.y = Math.PI / 2;
  nowPlane.position.set(-5, (TOP + GROUND) / 2, 0);
  nowPlane.add(new THREE.LineSegments(new THREE.EdgesGeometry(nowGeo), new THREE.LineBasicMaterial({ color: BLUE, transparent: true, opacity: 0.5 })));
  world.add(nowPlane);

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

  // ---------- the journey: follow a path, then jump to another at a choice ----------
  function jumpCurve(a, b, lift, out) {
    const c = a.clone().lerp(b, 0.5);
    c.y += lift; c.z += out;
    return new THREE.QuadraticBezierCurve3(a.clone(), c, b.clone());
  }
  const j1 = jumpCurve(m1.position, m2.position, 0.2, 0.9);
  const leaveB = curves[2].getPointAt(0.62);
  const j2 = jumpCurve(leaveB, m3.position, 0.55, 0.8);

  // Dense polyline of the journey; x (= time) only ever moves forward
  const J = [];
  let acc = 0;
  const addPt = (p) => {
    if (J.length) {
      const d = p.distanceTo(J[J.length - 1].p);
      if (d < 1e-3) return;
      acc += d;
    }
    J.push({ p: p.clone(), len: acc });
  };
  const sampleRoute = (c, u0, u1, n) => { for (let i = 0; i <= n; i++) addPt(c.getPointAt(u0 + (u1 - u0) * i / n)); };
  const sampleJump = (c, n) => { for (let i = 1; i <= n; i++) addPt(c.getPoint(i / n)); };
  sampleRoute(curves[0], 0, 0.3, 60);    const lA = acc;   // red path
  sampleJump(j1, 50);                    const lJ1 = acc;  // choice: jump down
  sampleRoute(curves[2], 0.52, 0.62, 20); const lB = acc;  // light-blue path
  sampleJump(j2, 50);                    const lJ2 = acc;  // choice: jump up
  sampleRoute(curves[1], 0.72, 1, 70);   const total = acc; // blue path to the prize

  // The path actually taken, drawn on top and revealed as time passes
  const TUBE_SEGS = 480, RADIAL = 12;
  const trailCurve = new THREE.CatmullRomCurve3(J.map((j) => j.p), false, 'centripetal');
  const trail = new THREE.Mesh(
    new THREE.TubeGeometry(trailCurve, TUBE_SEGS, 0.105, RADIAL, false),
    new THREE.MeshStandardMaterial({ color: RED, roughness: 0.3, metalness: 0.05, emissive: RED, emissiveIntensity: 0.35 })
  );
  world.add(trail);

  // The possible jumps are always shown faintly, with arrowheads that light up once taken
  const dimMat = new THREE.MeshStandardMaterial({ color: RED, emissive: RED, emissiveIntensity: 0.3, transparent: true, opacity: 0.4 });
  function addJump(curve) {
    world.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.03, 8, false), dimMat));
    const mat = dimMat.clone();
    const tip = curve.getPointAt(0.93);
    const dir = curve.getTangentAt(0.93).normalize();
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.34, 16), mat);
    head.position.copy(tip).addScaledVector(dir, -0.17);
    head.quaternion.setFromUnitVectors(V(0, 1, 0), dir);
    world.add(head);
    return mat;
  }
  const arrow1 = addJump(j1), arrow2 = addJump(j2);

  // "You" travelling through time
  const traveler = new THREE.Mesh(new THREE.SphereGeometry(0.12, 20, 14), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  traveler.add(new THREE.Mesh(new THREE.SphereGeometry(0.22, 20, 14), new THREE.MeshBasicMaterial({ color: RED, transparent: true, opacity: 0.35 })));
  world.add(traveler);

  // ---------- HTML labels ----------
  function el(cls, html, text) {
    const d = document.createElement('div');
    d.className = 'j3-tag ' + cls;
    d.setAttribute('aria-hidden', 'true');
    d.innerHTML = html;
    d.querySelector('span').textContent = text;
    stage.appendChild(d);
    return d;
  }
  const tag = (text, dir, len) => {
    const d = el('j3-' + dir, '<div><span></span><i></i></div>', text);
    d.style.setProperty('--len', (len || 26) + 'px');
    return d;
  };
  const endLabel = (text, side) => el('j3-end j3-end-' + side, '<div><span></span></div>', text);
  const note = (text, cls) => el('j3-note ' + cls, '<div><span></span></div>', text);
  const anchor = (x, y, z) => { const o = new THREE.Object3D(); o.position.set(x, y, z); world.add(o); return o; };

  const nowAnchor = anchor(-5, GROUND, AXZ);
  const labels = [
    { el: endLabel('POINT A', 'a'), obj: pointA, dy: -26 },
    { el: endLabel('POINT B · YOUR PRIZE', 'b'), obj: pointB, dy: -66 },
    { el: tag('You might be here', 'up', 26), obj: m1, dy: -16 },
    { el: tag('You might be here', 'down', 24), obj: m2, dy: 16 },
    { el: tag('You might be here', 'down', 70), obj: m3, dy: 16 },
    { el: note('your choice', 'j3-choice'), obj: anchor(...j1.getPoint(0.5).toArray()), dx: 38, dy: -4 },
    { el: note('your choice', 'j3-choice'), obj: anchor(...j2.getPoint(0.5).toArray()), dx: 0, dy: -20 },
    { el: note('NOW', 'j3-now'), obj: nowAnchor, dy: 0 },
    { el: note('START', 'j3-below'), obj: anchor(-5, GROUND, AXZ), dy: 9 },
    { el: note('GOAL', 'j3-below'), obj: anchor(5, GROUND, AXZ), dy: 9 },
    { el: note('TIME  →', 'j3-below j3-timelabel'), obj: anchor(0, GROUND, AXZ), dy: 9 }
  ];

  const hint = document.createElement('div');
  hint.className = 'j3-hint';
  hint.textContent = 'Drag to rotate';
  stage.appendChild(hint);

  // ---------- time controls ----------
  const ICON_PLAY = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor"/></svg>';
  const ICON_PAUSE = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z" fill="currentColor"/></svg>';
  const controls = document.createElement('div');
  controls.className = 'j3-controls';
  controls.innerHTML =
    '<button type="button" class="j3-play"></button>' +
    '<span class="j3-ends">Start</span>' +
    '<input type="range" class="j3-range" min="0" max="1000" step="1" value="0" aria-label="Time along the journey, from Point A to Point B">' +
    '<span class="j3-ends">Goal</span>';
  const phase = document.createElement('div');
  phase.className = 'j3-phase';
  host.appendChild(controls);
  host.appendChild(phase);
  const playBtn = controls.querySelector('.j3-play');
  const range = controls.querySelector('.j3-range');

  const DURATION = 14;   // seconds from Point A to Point B
  const HOLD_END = 1.8;  // pause at the prize before looping
  const HOLD_START = 0.7;
  let playing = !reduceMotion;
  let tau = 0, hold = 0, lastPhase = '';

  function syncPlay() {
    playBtn.innerHTML = playing ? ICON_PAUSE : ICON_PLAY;
    playBtn.setAttribute('aria-label', playing ? 'Pause' : 'Play');
  }

  // time (0..1, linear in x) -> distance along the journey polyline
  function lenAtTime(p) {
    const x = -5 + 10 * p;
    if (x <= J[0].p.x) return 0;
    for (let i = 1; i < J.length; i++) {
      if (J[i].p.x >= x) {
        const a = J[i - 1], b = J[i];
        return a.len + (b.len - a.len) * ((x - a.p.x) / Math.max(1e-6, b.p.x - a.p.x));
      }
    }
    return total;
  }

  function setTime(p) {
    tau = clamp(p, 0, 1);
    const L = lenAtTime(tau);
    const frac = L / total;
    trail.geometry.setDrawRange(0, Math.floor(frac * TUBE_SEGS) * RADIAL * 6);
    traveler.position.copy(trailCurve.getPointAt(frac));
    nowPlane.position.x = traveler.position.x;
    nowAnchor.position.x = traveler.position.x;
    arrow1.opacity = L >= lJ1 - 1e-3 ? 1 : 0.4;
    arrow2.opacity = L >= lJ2 - 1e-3 ? 1 : 0.4;
    range.value = String(Math.round(tau * 1000));

    let text;
    if (tau <= 0.001) text = 'At Point A. Press play, or drag the time slider.';
    else if (L < lA) text = 'Heading out on the red path.';
    else if (L < lJ1) text = 'A choice: you switch to a different path.';
    else if (L < lB) text = 'Now on the light-blue path.';
    else if (L < lJ2) text = 'Another choice: you switch again.';
    else if (tau < 0.999) text = 'On the blue path, heading for the prize.';
    else text = 'Prize reached. Different choices could have led here too.';
    if (text !== lastPhase) { phase.textContent = text; lastPhase = text; }
  }

  playBtn.addEventListener('click', () => {
    if (playing) playing = false;
    else { if (tau >= 1) setTime(0); hold = 0; playing = true; }
    syncPlay();
  });
  range.addEventListener('input', () => {
    playing = false; syncPlay();
    setTime(Number(range.value) / 1000);
  });

  function advance(dt) {
    if (!playing) return;
    if (hold < 0) { hold += dt; return; }
    if (tau >= 1) {
      hold += dt;
      if (hold >= HOLD_END) { hold = -HOLD_START; setTime(0); }
      return;
    }
    setTime(tau + dt / DURATION);
  }

  // ---------- sizing ----------
  let w = 0, h = 0;
  function resize() {
    w = stage.clientWidth; h = stage.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const dist = Math.max(9.8, 13.6 / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect));
    camera.position.set(0, dist * 0.26, dist);
    camera.lookAt(0, -0.45, 0);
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
      const x = (v.x * 0.5 + 0.5) * w + (l.dx || 0);
      const y = (-v.y * 0.5 + 0.5) * h + (l.dy || 0);
      l.el.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
    });
  }
  let last = null;
  function draw(now) {
    const dt = last === null ? 0 : Math.min(0.1, (now - last) / 1000);
    last = now;
    advance(dt);
    const t = now / 1000;
    yaw += (targetYaw - yaw) * 0.12;
    pitch += (targetPitch - pitch) * 0.12;
    world.rotation.y = yaw + (reduceMotion ? 0 : Math.sin(t * 0.45) * 0.14);
    world.rotation.x = pitch;
    world.updateMatrixWorld(true);
    billboards.forEach((b) => b.lookAt(camera.position));
    renderer.render(scene, camera);
    placeLabels();
  }

  let visible = true, running = false;
  function loop(now) {
    if (!visible) { running = false; last = null; return; }
    draw(now);
    requestAnimationFrame(loop);
  }
  function start() { if (!running) { running = true; requestAnimationFrame(loop); } }

  // First render, then hide the 2D fallback
  syncPlay();
  setTime(reduceMotion ? 1 : 0);
  if (!reduceMotion) hold = -HOLD_START;
  resize();
  draw(performance.now());
  stage.setAttribute('role', 'img');
  stage.setAttribute('aria-label', 'Interactive 3D diagram. Time runs from left to right, from Point A to Point B, your prize. Several paths connect them, and at choice points you can jump from one path to another. Use the time slider to move through the journey.');
  const card = host.closest('.path-card');
  if (card) { card.removeAttribute('role'); card.removeAttribute('aria-label'); }
  host.classList.add('is-3d');
  resize();

  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(stage);
  else window.addEventListener('resize', resize);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((entries) => { visible = entries[0].isIntersecting; if (visible) start(); }).observe(stage);
  }
  start();
}
