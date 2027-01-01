// Do'kon xaritasi (bosilgan joyga yurish) va bo'limlar bo'ylab avtomatik sayohat.
export function createGuide({room, zones, colliders, me, walkTo, goZone, nearest, busy}) {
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

  setInterval(() => {
    if (document.hidden) return;
    draw();
    if (step < 0) return;
    if (document.body.dataset.panel) return end();
    if (!busy() && (rest += 150) > 3500) next();
  }, 150);
  label();
}
