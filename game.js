import {Cart} from "./cart.js";
import {createUI} from "./ui.js";
import {createGuide} from "./guide.js";
import {NavGrid} from "./nav.js";
import {ZONES} from "./zones.js";

// 3D modullar keyin yuklanadi: CDN ishlamasa ham katalog va savat ochiladi.
let THREE, buildStore, bakeEnvironment, SPAWN, ROOM, createPack, createFinder;
async function load3d() {
  const [t, s, p, f] = await Promise.all([import("three"), import("./store.js"), import("./packaging.js"), import("./finder.js")]);
  THREE = t; ({buildStore, bakeEnvironment, SPAWN, ROOM} = s); ({createPack} = p); ({createFinder} = f);
}

const HAND = 1.5, EYE = 1.6, REACH = 9, WALK = 2.6, RUN = 4.6;
const root = document.querySelector("#scene");
const coarse = matchMedia("(pointer: coarse)").matches;
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const ease = t => 1 - (1 - t) ** 3;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

/** Moslashuvchan aniqlik: kadr vaqtlari medianasi bo'yicha, tebranishga qarshi himoya bilan. */
function createQuality(min, max) {
  let ratio = max, samples = [], slow = 0, fast = 0, need = 2, trial = null, hold = 0, wait = 20, rose = false, skip = 0;
  const set = r => { ratio = Math.min(max, Math.max(min, r)); skip = 8; slow = fast = 0; };
  return ms => {
    if (skip) { skip--; return ratio; }                              // o'zgarishdan keyingi kadrlar hisobga olinmaydi
    if (samples.push(ms) < 40) return ratio;
    const mid = samples.sort((a, b) => a - b)[20]; samples = [];
    if (hold) hold--;
    if (trial) {
      const {from, was} = trial; trial = null;
      // Pasaytirish foyda bermadi (masalan, brauzer 30 kadr bilan cheklagan): aniqlik qaytariladi.
      if (mid > was * .92) { hold = wait; wait = Math.min(320, wait * 2); set(from); return ratio; }
    }
    slow = mid > 24 ? slow + 1 : 0; fast = mid < 19 ? fast + 1 : 0;
    if (slow >= 2 && !hold && ratio > min) {
      if (rose) need = Math.min(128, need * 4);                     // ko'tarib-tushirish takrorlanmasin
      rose = false; trial = {from: ratio, was: mid}; set(ratio * .85);
    } else if (fast >= need && ratio < max) { rose = true; set(ratio * 1.15); }
    return ratio;
  };
}

/* ---------- katalog va savat 3D'dan mustaqil ishlaydi ---------- */
const catalog = await fetch("./data/catalog.json").then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
  .catch(() => { document.body.classList.add("failed"); document.querySelector("#load-status").textContent = "Katalog yuklanmadi. Internetni tekshirib, sahifani yangilang."; return null; });

if (catalog) start();

async function start() {
  const products = new Map(catalog.families.flatMap(f => f.products.map(p => [p.id, {...p, family: f.id, brand: f.name, category: f.category}])));
  const cart = new Cart(products);
  let world = null;
  const ui = createUI({
    products, cart, zones: ZONES,
    onEnter: () => world?.enter(),
    onZone: id => world?.goZone(id),
    onShow: id => world?.goProduct(id),
    onInspect: (id, from3d) => world?.hold(id, from3d),
    onInspectEnd: () => world?.release(),
    onPanel: () => world?.stop()
  });

  let renderer;
  try {
    await load3d();
    renderer = new THREE.WebGLRenderer({antialias: true, powerPreference: "high-performance"});
  } catch {
    ui.no3d();
    return;
  }
  try {
    world = await createWorld(renderer, products, ui);
    window.__market = world.debug;
    ui.ready();
  } catch (error) {
    console.error("3D do'kon ishga tushmadi:", error);
    ui.no3d();
  }
}

async function createWorld(renderer, products, ui) {
  /* ---------- sahna ---------- */
  const maxRatio = Math.min(devicePixelRatio, coarse ? 1.5 : 2);
  let ratio = maxRatio;
  renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.NeutralToneMapping;            // qadoq ranglarini buzmaydigan tone mapping
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  root.append(renderer.domElement);
  const canvas = renderer.domElement;
  canvas.tabIndex = 0; canvas.setAttribute("aria-label", "3D do‘kon. Yurish: W A S D, burilish: strelkalar. Mahsulotlar ro‘yxati katalogda ham bor.");

  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xf1ebe2);
  const camera = new THREE.PerspectiveCamera(60, 1, .1, 60); camera.rotation.order = "YXZ"; scene.add(camera);

  let loaded = 0;
  const files = [...catalog.atlases, "assets/brand/crafers-logo-white.webp"], loader = new THREE.TextureLoader();
  const textures = await Promise.all(files.map(f => loader.loadAsync(f).then(t => { ui.progress(++loaded / (files.length + 1)); return t; })));
  const logo = textures.pop();
  for (const t of textures) { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); }
  await Promise.race([Promise.all([600, 700].map(w => document.fonts.load(`${w} 40px Montserrat`, "Crafers Картоха"))).catch(() => {}), new Promise(r => setTimeout(r, 2500))]);

  const store = buildStore(scene, catalog, textures, logo);
  // Ikki o'tish: birinchisi to'g'ridan-to'g'ri nurni, ikkinchisi devorlardan qaytgan nurni beradi.
  bakeEnvironment(renderer, scene); bakeEnvironment(renderer, scene);
  scene.environmentIntensity = .8;
  renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;
  const nav = new NavGrid(ROOM, store.colliders);

  /* ---------- holat ---------- */
  const me = {x: SPAWN.x, z: SPAWN.z, yaw: SPAWN.yaw, pitch: SPAWN.pitch, vx: 0, vz: 0};
  const keys = new Set(), stick = {x: 0, y: 0}, pointer = {x: 0, y: 0, inside: false};
  let finder = null, guide = null, active = false, path = [], look = null, onArrive = null, hovered = null, held = null, locked = false;
  let awakeUntil = 0, last = performance.now();
  const wake = (ms = 250) => { awakeUntil = Math.max(awakeUntil, performance.now() + ms); };

  // Sichqoncha ostidagi qadoq javondan biroz oldinga chiqadi.
  const lift = new THREE.Mesh(new THREE.BufferGeometry(), store.packMaterials[0]);
  lift.visible = false; lift.matrixAutoUpdate = false; scene.add(lift);
  const ring = new THREE.Mesh(new THREE.RingGeometry(.15, .19, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({color: 0x7f45a3, transparent: true, depthWrite: false}));
  ring.position.y = .012; ring.visible = false; scene.add(ring);
  let ringAge = 1;

  const veil = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.MeshBasicMaterial({color: 0x1d0a29, transparent: true, opacity: 0, depthTest: false, depthWrite: false}));
  veil.position.z = -1; veil.renderOrder = 900; veil.visible = false;
  veil.onAfterRender = r => r.clearDepth();                    // qo'ldagi qadoq doim javonlar oldida
  const hand = new THREE.Group(); camera.add(veil, hand);
  const handMaterials = store.packMaterials.map(m => { const c = m.clone(); c.transparent = true; c.alphaToCoverage = false; c.alphaTest = .3; c.envMapIntensity = .9; return c; });

  function resize() {
    camera.aspect = innerWidth / innerHeight; camera.fov = camera.aspect < .8 ? 74 : camera.aspect < 1.3 ? 66 : 58;
    camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight);
    if (held) placeHand(); wake();
  }
  addEventListener("resize", resize);

  /* ---------- nishonga olish ---------- */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), v = new THREE.Vector3(), floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  ray.far = REACH;
  function aim(px, py) {
    ndc.set(px / innerWidth * 2 - 1, 1 - py / innerHeight * 2); ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(store.stock, false)[0];
    let wall = Infinity;
    for (const b of store.occluders) if (ray.ray.intersectBox(b, v)) {
      // Qadoqning o'z jihozi uni to'sib qo'ymasin: quti ichida turgan nuqta hisobga olinmaydi.
      if (!hit || !b.clone().expandByScalar(.12).containsPoint(hit.point)) wall = Math.min(wall, v.distanceTo(ray.ray.origin));
    }
    if (hit && hit.distance < wall) return {product: hit.object.userData.product, mesh: hit.object, index: hit.instanceId, point: hit.point};
    const ground = ray.ray.intersectPlane(floor, v);
    if (ground && ground.distanceTo(ray.ray.origin) < Math.min(wall, 20) && ground.x > ROOM.minX && ground.x < ROOM.maxX && ground.z > ROOM.minZ && ground.z < ROOM.maxZ) return {ground: ground.clone()};
    return null;
  }
  function hover(t) {
    if (t?.mesh === hovered?.mesh && t?.index === hovered?.index) return;
    hovered = t?.product ? t : null;
    lift.visible = !!hovered;
    if (hovered) {
      lift.geometry = hovered.mesh.geometry; lift.material = hovered.mesh.material;
      hovered.mesh.getMatrixAt(hovered.index, lift.matrix); lift.matrix.multiply(new THREE.Matrix4().makeTranslation(0, .004, .045)).scale(new THREE.Vector3(1.05, 1.05, 1.05));
      lift.matrixWorldNeedsUpdate = true;
    }
    canvas.style.cursor = hovered ? "pointer" : "";
    ui.hint(hovered?.product ?? null, locked ? innerWidth / 2 : pointer.x, locked ? innerHeight / 2 : pointer.y);
    wake();
  }

  /* ---------- yurish ---------- */
  function stop() { path = []; look = null; onArrive = null; keys.clear(); stick.x = stick.y = 0; hover(null); if (locked) document.exitPointerLock(); wake(); }
  function walkTo(x, z, facing = null, done = null) {
    finder?.cancel();                      // yangi yurish buyrug'i eski manzilni almashtiradi
    path = nav.path(me, {x, z}); look = facing; onArrive = done;
    if (calm && path.length) { const e = path.at(-1); me.x = e.x; me.z = e.z; path = []; }
    ui.walking(true); wake(600);
  }
  const lookAt = (from, to) => ({yaw: Math.atan2(from.x - to.x, from.z - to.z), pitch: Math.atan2(to.y - EYE, Math.hypot(to.x - from.x, to.z - from.z))});

  function goZone(id) {
    if (!active) enter();
    const s = ZONES.find(z => z.id === id).spot;
    walkTo(s.x, s.z, {yaw: s.yaw, pitch: -.1});
  }
  const goProduct = id => { guide.end(); finder.start(id); };

  function move(dt) {
    const fwd = (keys.has("KeyW") || keys.has("ArrowUp") ? 1 : 0) - (keys.has("KeyS") || keys.has("ArrowDown") ? 1 : 0) - stick.y;
    const side = (keys.has("KeyD") ? 1 : 0) - (keys.has("KeyA") ? 1 : 0) + stick.x;
    const turn = (keys.has("ArrowLeft") || keys.has("KeyQ") ? 1 : 0) - (keys.has("ArrowRight") ? 1 : 0);
    if (turn) { me.yaw += turn * 1.9 * dt; look = null; }
    let tx = 0, tz = 0;
    const mag = Math.hypot(fwd, side);
    if (mag > .05) {
      path = []; look = null; onArrive = null;
      const sp = (keys.has("ShiftLeft") || keys.has("ShiftRight") ? RUN : WALK) * Math.min(1, mag) / mag, s = Math.sin(me.yaw), c = Math.cos(me.yaw);
      tx = (-s * fwd + c * side) * sp; tz = (-c * fwd - s * side) * sp;
    } else if (path.length) {
      let p = path[0];
      while (path.length > 1 && Math.hypot(p.x - me.x, p.z - me.z) < .3) { path.shift(); p = path[0]; }
      const dx = p.x - me.x, dz = p.z - me.z, d = Math.hypot(dx, dz);
      const rest = d + path.slice(1).reduce((n, q, i) => n + Math.hypot(q.x - path[i].x, q.z - path[i].z), 0);
      if (rest < .06) path = [];
      else { const sp = Math.min(4.2, .5 + rest * 2.2); tx = dx / d * sp; tz = dz / d * sp; if (look && rest > 1.6) turnTo(Math.atan2(-dx, -dz), -.04, dt, 3.2); }
      if (!look || rest <= 1.6) look && turnTo(look.yaw, look.pitch, dt, 4.5);
    } else if (look) {
      if (turnTo(look.yaw, look.pitch, dt, 6)) { look = null; const f = onArrive; onArrive = null; sync(); f?.(); }
    }
    const k = 1 - Math.exp(-(path.length ? 16 : 11) * dt);
    me.vx += (tx - me.vx) * k; me.vz += (tz - me.vz) * k;
    const nx = me.x + me.vx * dt, nz = me.z + me.vz * dt, r = path.length ? .3 : undefined;
    if (!nav.hits(nx, me.z, r)) me.x = nx; else me.vx = 0;
    if (!nav.hits(me.x, nz, r)) me.z = nz; else me.vz = 0;
    return mag > .05 || turn || path.length || look || Math.hypot(me.vx, me.vz) > .01;
  }
  function turnTo(yaw, pitch, dt, speed) {
    const k = 1 - Math.exp(-speed * dt), d = wrap(yaw - me.yaw);
    me.yaw += d * k; me.pitch += (pitch - me.pitch) * k;
    return Math.abs(d) < .012 && Math.abs(pitch - me.pitch) < .012;
  }
  function sync() { camera.position.set(me.x, EYE, me.z); camera.rotation.set(me.pitch, me.yaw, 0); camera.updateMatrixWorld(); }

  /* ---------- qo'lga olib ko'rish ---------- */
  function placeHand() {
    const narrow = innerWidth < 760, half = Math.tan(camera.fov * Math.PI / 360) * HAND;
    const room = narrow ? {x: 0, y: half * .4, w: half * camera.aspect * 1.25, h: half * .74} : {x: -210 / innerWidth * half * camera.aspect * 2 * .98, y: 0, w: half * camera.aspect * .95, h: half * 1.3};
    const [w, h] = held.product.display.size;
    held.to = {p: new THREE.Vector3(room.x, room.y, -HAND), q: new THREE.Quaternion(), s: Math.min(room.w / w, room.h / h)};
  }
  function hold(id, source) {
    const product = products.get(id), fresh = !held;
    if (held) { hand.remove(held.group); held.group.userData.dispose(); }
    const group = createPack(product, catalog, handMaterials);
    group.traverse(o => { o.renderOrder = 901; o.frustumCulled = false; if (o.isMesh) o.material.transparent = true; });
    held = {product, group, t: 0, yaw: 0, pitch: 0, ty: .32, tp: 0, out: false};
    placeHand();
    const from = fresh && source === "shelf" && hovered?.product.id === id ? hovered : null, m = new THREE.Matrix4();
    if (from) { from.mesh.getMatrixAt(from.index, m); m.multiply(new THREE.Matrix4().makeTranslation(0, product.display.size[1] / 2, 0)); m.premultiply(camera.matrixWorldInverse); }
    else m.compose(held.to.p.clone().add(new THREE.Vector3(0, -.05, -.1)), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1).multiplyScalar(held.to.s * .8));
    const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(); m.decompose(p, q, s);
    held.from = {p, q, s: s.x};
    hand.add(group); veil.visible = true; if (fresh) veil.material.opacity = 0;
    stop(); pose(0); wake(1500);
  }
  function release() { if (held && !held.out) { held.out = true; held.t = Math.min(held.t, 1); wake(600); } }
  const spin = new THREE.Quaternion(), euler = new THREE.Euler();
  function pose(dt) {
    held.t += dt / (held.out ? -.2 : calm ? .01 : .5);
    if (held.out && held.t <= 0) { hand.remove(held.group); held.group.userData.dispose(); held = null; veil.visible = false; return false; }
    const e = ease(Math.min(1, held.t)), k = 1 - Math.exp(-9 * dt);
    held.yaw += (held.ty - held.yaw) * k; held.pitch += (held.tp - held.pitch) * k;
    spin.setFromEuler(euler.set(held.pitch, held.yaw, 0, "XYZ"));
    held.group.position.lerpVectors(held.from.p, held.to.p, e);
    held.group.quaternion.slerpQuaternions(held.from.q, spin, e);
    held.group.scale.setScalar(THREE.MathUtils.lerp(held.from.s, held.to.s, e));
    veil.material.opacity = e * .62;
    return held.t < 1 || Math.abs(held.ty - held.yaw) + Math.abs(held.tp - held.pitch) > .002;
  }

  /* ---------- boshqaruv ---------- */
  let drag = null;
  canvas.addEventListener("pointerdown", e => {
    if (!active && !held) return;
    canvas.focus({preventScroll: true});
    if (drag || (e.button && e.pointerType === "mouse")) return;
    drag = {id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0}; canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", e => {
    if (locked) { me.yaw -= e.movementX * .0021; me.pitch = THREE.MathUtils.clamp(me.pitch - e.movementY * .0019, -1.1, 1); path = []; look = null; turnedAt = performance.now(); wake(); return; }
    pointer.x = e.clientX; pointer.y = e.clientY; pointer.inside = e.pointerType === "mouse";
    if (drag?.id === e.pointerId) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY;
      if (drag.moved > 6) {
        turnedAt = performance.now();
        // Orqa tomonning rasmiy rasmi yo'q, shuning uchun burilish chegaralangan.
        if (held) { held.ty = THREE.MathUtils.clamp(held.ty + dx * .009, -1.05, 1.05); held.tp = THREE.MathUtils.clamp(held.tp + dy * .006, -.7, .7); }
        else { const s = e.pointerType === "touch" ? .0052 : .0036; me.yaw += dx * s; me.pitch = THREE.MathUtils.clamp(me.pitch + dy * s * .8, -1.1, 1); look = null; onArrive = null; hover(null); }
      }
    }
    wake();
  });
  const drop = e => {
    if (drag?.id !== e.pointerId) return;
    wake();
    const click = drag.moved <= 6 && e.type === "pointerup"; drag = null;
    if (!click) return;
    if (held) { ui.closeInspect(); return; }
    choose(e.clientX, e.clientY, e.pointerType === "touch" ? 22 : 0);
  };
  canvas.addEventListener("pointerup", drop); canvas.addEventListener("pointercancel", drop);
  canvas.addEventListener("pointerleave", () => { pointer.inside = false; if (!locked) hover(null); });

  const register = new THREE.Box3(new THREE.Vector3(4.7, .9, 6.55), new THREE.Vector3(8.1, 1.65, 7.45));
  function choose(x, y, slop = 0) {
    if (locked) { x = innerWidth / 2; y = innerHeight / 2; }
    let t = aim(x, y);
    const desk = ray.ray.intersectBox(register, v);
    if (desk && desk.distanceTo(ray.ray.origin) < 5 && !t?.product) { ui.openCart(); return; }
    // Barmoq kichik qadoqqa aniq tegmasa, yonidagi eng yaqinini olamiz.
    if (slop && !t?.product) for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) { const near = aim(x + dx * slop, y + dy * slop); if (near?.product) { t = near; break; } }
    if (t?.product) { hover(t); ui.openInspect(t.product.id, "shelf"); }
    else if (t?.ground) {
      const p = nav.nearest(t.ground.x, t.ground.z);
      if (!p) return;
      ring.position.x = p.x; ring.position.z = p.z; ring.visible = true; ringAge = 0; walkTo(p.x, p.z);
    }
  }

  const typing = () => /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName);
  addEventListener("keydown", e => {
    if (!active || ui.busy() || typing() || e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^(Key[WASDQ]|Arrow|Shift)/.test(e.code)) { keys.add(e.code); if (e.code.startsWith("Arrow")) e.preventDefault(); wake(); }
    if (e.repeat) return;                                       // tugma bosib turilganda takror qo'shilmasin
    if (e.code === "KeyE" && hovered) ui.quickAdd(hovered.product.id);
    if (e.code === "KeyF" && hovered) ui.openInspect(hovered.product.id, "shelf");
    if (e.code === "KeyV" && !coarse) locked ? document.exitPointerLock() : canvas.requestPointerLock?.();
  });
  addEventListener("keyup", e => keys.delete(e.code));
  addEventListener("blur", () => { keys.clear(); drag = null; });
  document.addEventListener("pointerlockchange", () => { locked = document.pointerLockElement === canvas; ui.locked(locked); hover(null); wake(); });

  ui.joystick((x, y) => { stick.x = x; stick.y = y; wake(); });

  /* ---------- kadrlar ---------- */
  let frames = 0, drawn = 0, turnedAt = -1e9, shown = ratio, wasInMotion = false;
  const quality = createQuality(Math.min(maxRatio, coarse ? .85 : 1), maxRatio);
  const show = r => { if (Math.abs(r - shown) > .001) { shown = r; renderer.setPixelRatio(r); } };
  let wasMoving = false, again = false;
  function frame(now) {
    requestAnimationFrame(frame);
    const raw = now - last; last = now; frames++;
    if (document.hidden || (!again && now > awakeUntil)) return;             // hech narsa o'zgarmasa GPU dam oladi
    const dt = again ? Math.min(raw / 1000, .3) : .016;           // uyqudan keyingi birinchi kadr sakramasin
    let busy = false;
    if (active && !held) {
      // Katta kadr oralig'i mayda qadamlarga bo'linadi: past FPS'da ham tezlik va to'qnashuv bir xil.
      const steps = Math.ceil(dt / .034);
      for (let i = 0; i < steps; i++) busy = !!move(dt / steps);
      if (wasMoving && !path.length) { ui.walking(false); wasMoving = false; } else if (path.length) wasMoving = true;
    }
    sync();
    if (held) busy = pose(dt) || busy;
    else if (active && !drag && !path.length && !look && (locked || pointer.inside) && !ui.busy()) hover(aim(locked ? innerWidth / 2 : pointer.x, locked ? innerHeight / 2 : pointer.y));
    if (ring.visible) { ringAge += dt * 1.4; ring.scale.setScalar(1 + ringAge * .5); ring.material.opacity = Math.max(0, .9 - ringAge); ring.visible = ringAge < .9; busy = true; }
    again = busy;                                                // vaqtga emas, holatga bog'liq: sekin qurilmada ham to'xtamaydi
    // Harakatda moslashuvchan aniqlik, tinch kadr esa doim eng aniq holatda.
    const inMotion = busy || now - turnedAt < 150;
    if (inMotion && wasInMotion && raw < 1000) ratio = quality(raw);   // faqat ketma-ket harakat kadrlari o'lchanadi
    wasInMotion = inMotion;
    show(inMotion ? ratio : maxRatio);
    renderer.render(scene, camera); drawn++;
    if (inMotion) wake(200);                                          // to'xtagach aniq kadr chizilishi uchun
  }

  function enter() { if (active) return; active = true; ui.entered(); if (!calm) me.yaw = Math.PI; walkTo(0, 7.2, {yaw: 0, pitch: -.04}); canvas.focus({preventScroll: true}); }

  walkTo.busy = () => path.length > 0;
  finder = createFinder({scene, products, places: store.places, nav, me, walkTo, enter, wake, ui, calm,
    face: pos => { look = lookAt(me, pos); wake(600); }, halt: () => { path = []; look = null; onArrive = null; wake(); }});
  guide = createGuide({finder, room: ROOM, zones: ZONES, colliders: store.colliders, me, walkTo, goZone, nearest: (x, z) => nav.nearest(x, z), busy: () => path.length > 0 || !!look});

  resize(); sync();
  await renderer.compileAsync?.(scene, camera);
  renderer.render(scene, camera);
  requestAnimationFrame(frame); wake(1000);
  canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); ui.toast("3D sahna to‘xtadi. Sahifani yangilang — savatingiz saqlangan."); });

  return {enter, goZone, goProduct, hold, release, stop: () => { if (!held) stop(); },
    debug: {me, renderer, store, nav, scene, camera, aim, sync, wake, state: () => ({active, held: held?.product.id ?? null, hovered: hovered?.product.id ?? null, path: path.length, locked, frames, drawn, ratio, looking: !!look})}};
}
