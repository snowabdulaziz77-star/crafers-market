// Do'kon xaritasi (bosilgan joyga yurish) va bo'limlar bo'ylab avtomatik sayohat.
export function createGuide({room, zones, colliders, me, walkTo, goZone, nearest, busy, finder}) {
  const box = document.createElement("div"); box.className = "guide";
  const map = document.createElement("canvas"), tour = document.createElement("button");
  const W = room.maxX - room.minX, D = room.maxZ - room.minZ, S = 10;
  map.width = W * S; map.height = D * S; map.setAttribute("role", "img");
  map.setAttribute("aria-label", "Do‘kon xaritasi. Borish uchun joyni bosing.");
  tour.type = "button"; tour.className = "btn light";
  box.append(map, tour); document.querySelector("#game-shell").append(box);

  const g = map.getContext("2d"), px = x => (x - room.minX) * S, pz = z => (z - room.minZ) * S;
  let step = -1, rest = 0;
  const label = () => tour.textContent = step < 0 ? "Sayohatni boshlash" : "Sayohatni to‘xtatish";
  const end = () => { step = -1; label(); };
  const next = () => { step++; rest = 0; if (step >= zones.length) return end(); label(); goZone(zones[step].id); };

  function draw() {
    g.clearRect(0, 0, map.width, map.height);
    g.fillStyle = "#c9a275";
    for (const c of colliders) g.fillRect(px(c.minX), pz(c.minZ), (c.maxX - c.minX) * S, (c.maxZ - c.minZ) * S);
    const r = finder.route();
    if (r) {
      const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
      g.strokeStyle = "#a52bd6"; g.lineWidth = 4; g.lineJoin = g.lineCap = "round";
      g.setLineDash([8, 8]); g.lineDashOffset = still ? 0 : -(performance.now() / 40) % 16;
      g.beginPath(); r.points.forEach((p, i) => g[i ? "lineTo" : "moveTo"](px(p.x), pz(p.z))); g.stroke(); g.setLineDash([]);
      g.fillStyle = "#a52bd6"; g.strokeStyle = "#fff"; g.lineWidth = 3;
      g.beginPath(); g.arc(px(r.spot.x), pz(r.spot.z), 8, 0, Math.PI * 2); g.fill(); g.stroke();
    }
    g.save(); g.translate(px(me.x), pz(me.z)); g.rotate(-me.yaw);
    g.fillStyle = "#5a2378"; g.beginPath(); g.moveTo(0, -11); g.lineTo(7, 8); g.lineTo(-7, 8); g.fill(); g.restore();
  }
  map.addEventListener("click", e => {
    const r = map.getBoundingClientRect();
    const p = nearest(room.minX + (e.clientX - r.left) / r.width * W, room.minZ + (e.clientY - r.top) / r.height * D);
    end(); if (p) walkTo(p.x, p.z);
  });
  tour.addEventListener("click", () => step < 0 ? next() : (end(), walkTo(me.x, me.z)));

  // Foydalanuvchi o'zi boshqarsa yoki oyna ochsa, sayohat to'xtaydi.
  addEventListener("keydown", e => { if (/^(Key[WASDQ]|Arrow)/.test(e.code)) end(); });
  addEventListener("pointerdown", e => { if (!box.contains(e.target)) end(); }, true);

  let last = performance.now();
  (function loop() {
    setTimeout(loop, finder.route() ? 70 : 150);
    const now = performance.now(), dt = Math.min(500, now - last); last = now;
    if (document.hidden) return;
    finder.tick(); draw();
    if (step < 0) return;
    if (document.body.dataset.panel) return end();
    if (!busy() && (rest += dt) > 3500) next();
  })();
  label();
  return {end};
}
