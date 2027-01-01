// Yurish to'ri: to'qnashuv va A* yo'l topish (polni bosib yurish, mahsulotgacha borish).
const CELL = .25, RADIUS = .34;

export class NavGrid {
  constructor(bounds, colliders) {
    Object.assign(this, {bounds, colliders});
    this.cols = Math.ceil((bounds.maxX - bounds.minX) / CELL);
    this.rows = Math.ceil((bounds.maxZ - bounds.minZ) / CELL);
    this.blocked = new Uint8Array(this.cols * this.rows);
    for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) {
      const p = this.#point(c, r);
      if (this.hits(p.x, p.z)) this.blocked[r * this.cols + c] = 1;
    }
  }

  #point(c, r) { return {x: this.bounds.minX + (c + .5) * CELL, z: this.bounds.minZ + (r + .5) * CELL}; }
  #cell(x, z) {
    const clamp = (v, m) => Math.min(m - 1, Math.max(0, Math.floor(v)));
    return [clamp((x - this.bounds.minX) / CELL, this.cols), clamp((z - this.bounds.minZ) / CELL, this.rows)];
  }

  hits(x, z, r = RADIUS) {
    const b = this.bounds;
    if (x < b.minX + r || x > b.maxX - r || z < b.minZ + r || z > b.maxZ - r) return true;
    return this.colliders.some(o => x + r > o.minX && x - r < o.maxX && z + r > o.minZ && z - r < o.maxZ);
  }

  /** Nuqtaga eng yaqin bo'sh katak. */
  nearest(x, z) {
    const [c0, r0] = this.#cell(x, z);
    for (let d = 0; d < 14; d++) {
      let best = null, bd = Infinity;
      for (let r = r0 - d; r <= r0 + d; r++) for (let c = c0 - d; c <= c0 + d; c++) {
        if (Math.max(Math.abs(r - r0), Math.abs(c - c0)) !== d || r < 0 || c < 0 || r >= this.rows || c >= this.cols) continue;
        if (this.blocked[r * this.cols + c]) continue;
        const p = this.#point(c, r), q = (p.x - x) ** 2 + (p.z - z) ** 2;
        if (q < bd) { bd = q; best = {...p, i: r * this.cols + c}; }
      }
      if (best) return best;
    }
    return null;
  }

  clear(a, b) {
    const len = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(len / .12);
    for (let i = 1; i < n; i++) if (this.hits(a.x + (b.x - a.x) * i / n, a.z + (b.z - a.z) * i / n)) return false;
    return true;
  }

  path(from, to) {
    const s = this.nearest(from.x, from.z), e = this.nearest(to.x, to.z);
    if (!s || !e) return [];
    const {cols, rows} = this, N = cols * rows, g = new Float32Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1);
    const done = new Uint8Array(N), ec = e.i % cols, er = (e.i / cols) | 0;
    const heur = i => Math.hypot(i % cols - ec, ((i / cols) | 0) - er);
    const open = new Map([[s.i, heur(s.i)]]);
    g[s.i] = 0;
    while (open.size) {
      let cur = -1, best = Infinity;
      for (const [i, f] of open) if (f < best) { best = f; cur = i; }
      if (cur === e.i) break;
      open.delete(cur); done[cur] = 1;
      const c = cur % cols, r = (cur / cols) | 0;
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        const nc = c + dc, nr = r + dr;
        if ((!dc && !dr) || nc < 0 || nr < 0 || nc >= cols || nr >= rows) continue;
        const i = nr * cols + nc;
        if (done[i] || this.blocked[i] || (dc && dr && (this.blocked[r * cols + nc] || this.blocked[nr * cols + c]))) continue;
        const cost = g[cur] + (dc && dr ? 1.414 : 1);
        if (cost < g[i]) { g[i] = cost; prev[i] = cur; open.set(i, cost + heur(i)); }
      }
    }
    if (e.i !== s.i && prev[e.i] < 0) return [];
    const raw = [];
    for (let i = e.i; i >= 0; i = prev[i]) raw.unshift(this.#point(i % cols, (i / cols) | 0));
    // Zinapoya shaklidagi yo'lni to'g'ri chiziqlarga yig'amiz.
    const out = [];
    let a = {x: from.x, z: from.z}, k = 0;
    while (k < raw.length) {
      let j = raw.length - 1;
      while (j > k && !this.clear(a, raw[j])) j--;
      out.push(raw[j]); a = raw[j]; k = j + 1;
    }
    return out;
  }
}
