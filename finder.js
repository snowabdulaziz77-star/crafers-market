// Mahsulot navigatsiyasi: manzil, belgi va holat kartasi. Yurishni game.js dagi walkTo bajaradi.
import * as THREE from "three";

export function createFinder({scene, products, places, nav, me, walkTo, face, halt, enter, wake, ui, calm}) {
  let t = null;
  const mark = new THREE.Group(), glow = new THREE.MeshBasicMaterial({color: 0xa52bd6, transparent: true, depthTest: false});
  mark.visible = false; scene.add(mark);
  const bar = () => { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), glow); m.renderOrder = 800; mark.add(m); return m; };
  const edges = [bar(), bar(), bar(), bar()];

  const card = document.createElement("section"); card.className = "finder"; card.hidden = true;
  card.innerHTML = `<div><b></b><span></span><small role="status"></small></div><button type="button" class="btn primary"></button><button type="button" class="btn light"></button>`;
  const [title, name, status] = card.firstElementChild.children, [main, close] = card.querySelectorAll("button");
  document.querySelector("#game-shell").append(card);
  const text = (node, s) => { if (node.textContent !== s) node.textContent = s; };
  const far = () => Math.hypot(t.spot.x - me.x, t.spot.z - me.z);

  function cancel() { t = null; mark.visible = false; card.hidden = true; document.body.classList.remove("finding"); wake(); }
  const go = () => { const keep = t; walkTo(keep.spot.x, keep.spot.z); t = keep; show(); };
  function show() { card.hidden = false; mark.visible = true; document.body.classList.add("finding"); tick(); }

  function start(id) {
    const place = places.get(id), p = products.get(id);
    const spot = place && nav.nearest(place.pos.x + place.normal.x * 1.25, place.pos.z + place.normal.z * 1.25);
    if (!spot) return ui.toast("Bu mahsulotning javondagi joyi topilmadi.");
    enter(); cancel();
    t = {id, place, spot, arrived: false};
    const [w, h] = p.display.size, W = Math.max(.5, w * 2.6), H = h + .14;
    [[0, H / 2, W, .018], [0, -H / 2, W, .018], [-W / 2, 0, .018, H], [W / 2, 0, .018, H]]
      .forEach(([x, y, sx, sy], i) => { edges[i].position.set(x, y, 0); edges[i].scale.set(sx, sy, .012); });
    mark.position.copy(place.pos).addScaledVector(place.normal, .1);
    mark.lookAt(mark.position.clone().add(place.normal));
    text(title, p.brand); text(name, p.name);
    go();
  }

  function tick() {
    if (!t) return;
    const d = far(), walking = walkTo.busy();
    if (!t.arrived && (d < .45 || (!walking && d < .9))) { t.arrived = true; t.pulse = performance.now() + 5000; halt(); face(t.place.pos); }
    text(status, t.arrived ? "Yetib keldingiz. Mahsulot binafsha ramka ichida." : walking ? `${Math.ceil(d)} m qoldi` : `To‘xtatildi, ${Math.ceil(d)} m qoldi`);
    text(main, t.arrived ? "Ko‘rish" : "Davom etish"); main.hidden = !t.arrived && walking;
    text(close, t.arrived ? "Yopish" : "Bekor qilish");
    if (!calm && (!t.arrived || performance.now() < t.pulse)) { glow.opacity = .65 + .35 * Math.sin(performance.now() / 220); wake(); }
    else if (glow.opacity !== 1) { glow.opacity = 1; wake(); }
  }

  /** Xarita uchun: manzil va joriy joydan yo'l. */
  function route() {
    if (!t) return null;
    if (t.arrived) return {spot: t.spot, points: []};
    const key = `${me.x.toFixed(1)},${me.z.toFixed(1)}`;
    if (t.key !== key) { t.key = key; t.points = nav.path(me, t.spot); }
    return {spot: t.spot, points: [me, ...t.points]};
  }

  main.addEventListener("click", () => t.arrived ? ui.openInspect(t.id) : go());
  close.addEventListener("click", () => { if (!t.arrived) halt(); cancel(); });
  return {start, cancel, tick, route};
}
