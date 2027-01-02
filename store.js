// CRAFERS do'koni: arxitektura, jihozlar va planogramma.
// Har bir javon bo'limi bitta brendga tegishli; javondagi har bir qadoq — haqiqiy, tanlanadigan SKU.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {packGeometry, packMaterial} from "./packaging.js";

export const ROOM = {minX: -11, maxX: 11, minZ: -12, maxZ: 12, height: 4.3};
export const SPAWN = {x: 0, z: 9.6, yaw: 0, pitch: -.03};

import {ZONES} from "./zones.js";
export {ZONES};

const SECTION = 2;                                        // bo'lim kengligi, m
const WALL_LEVELS = [.3, .71, 1.12, 1.53, 1.94];
const GONDOLA_LEVELS = [.24, .64, 1.04, 1.42];
const BULK_LEVELS = [.4, .84, 1.28, 1.72];

/* ---------- teksturalar (kanvasda, tashqi fayllarsiz) ---------- */

function canvasTexture(w, h, draw, {repeat = false, srgb = true} = {}) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
function rng(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }

const oakTexture = () => canvasTexture(512, 512, (g, w, h) => {
  const r = rng(7);
  g.fillStyle = "#c9a67c"; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) {
    const x = r() * w, a = r();
    g.strokeStyle = a > .5 ? `rgba(122,84,48,${.04 + r() * .09})` : `rgba(240,214,176,${.05 + r() * .1})`;
    g.lineWidth = .5 + r() * 1.8;
    g.beginPath(); g.moveTo(x, 0);
    g.bezierCurveTo(x + r() * 10 - 5, h * .3, x + r() * 10 - 5, h * .7, x, h);
    g.stroke();
  }
}, {repeat: true});

const stoneTexture = () => canvasTexture(1024, 1024, (g, w, h) => {
  const r = rng(19);
  g.fillStyle = "#cfccc8"; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 9000; i++) {
    const s = .6 + r() ** 4 * 6, tone = ["#aaa5a0", "#efedea", "#8f8a86", "#bdb3a6", "#85718f"][(r() * 5) | 0];
    g.globalAlpha = .28 + r() * .35; g.fillStyle = tone;
    g.beginPath(); g.ellipse(r() * w, r() * h, s, s * (.5 + r() * .5), r() * 3, 0, 7); g.fill();
  }
  g.globalAlpha = .5; g.strokeStyle = "#a79d92"; g.lineWidth = 2; g.strokeRect(0, 0, w, h);
}, {repeat: true});

/** Yumshoq soya dog'i: statik "ambient occlusion". */
const contactTexture = () => canvasTexture(64, 64, (g, w, h) => {
  const img = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const e = v => Math.min(1, Math.min(v, 1 - v) * 4), a = e((x + .5) / w) * e((y + .5) / h);
    img.data[(y * w + x) * 4 + 3] = 255 * a * a * (3 - 2 * a);
  }
  g.putImageData(img, 0, 0);
});

/** Javon orqa devori: tepada LED nuri, pastga qarab so'nadi. */
const shelfGlowTexture = () => canvasTexture(8, 128, (g, w, h) => {
  const l = g.createLinearGradient(0, 0, 0, h);
  l.addColorStop(0, "#8f8378"); l.addColorStop(.1, "#fffaf3"); l.addColorStop(.4, "#e9e1d8"); l.addColorStop(.85, "#a79b91"); l.addColorStop(1, "#6d625c");
  g.fillStyle = l; g.fillRect(0, 0, w, h);
});

const wallTexture = () => canvasTexture(8, 256, (g, w, h) => {
  const l = g.createLinearGradient(0, 0, 0, h);
  l.addColorStop(0, "#ffffff"); l.addColorStop(.4, "#f4f2ef"); l.addColorStop(1, "#dedad5");
  g.fillStyle = l; g.fillRect(0, 0, w, h);
});

const streetTexture = () => canvasTexture(512, 256, (g, w, h) => {
  const l = g.createLinearGradient(0, 0, 0, h);
  l.addColorStop(0, "#cfe3f3"); l.addColorStop(.55, "#f4f1ea"); l.addColorStop(.72, "#cfd3cd"); l.addColorStop(1, "#b9b6b0");
  g.fillStyle = l; g.fillRect(0, 0, w, h);
  const r = rng(5); g.filter = "blur(7px)";
  for (let i = 0; i < 16; i++) { g.fillStyle = `rgba(${150 + r() * 30},${168 + r() * 25},${140 + r() * 25},.6)`; g.beginPath(); g.ellipse(r() * w, h * .6, 18 + r() * 26, 22 + r() * 30, 0, 0, 7); g.fill(); }
});

/** Ko'p yozuvni bitta teksturaga yig'adi: butun do'kon yozuvlari 1–2 chizish chaqirig'i. */
class TextSheet {
  constructor(w, h, cw, ch) {
    Object.assign(this, {cw, ch, n: 0, cols: Math.floor(w / cw)});
    this.canvas = document.createElement("canvas"); this.canvas.width = w; this.canvas.height = h;
    this.g = this.canvas.getContext("2d"); this.cells = new Map(); this.geos = [];
  }
  cell(key, draw) {
    if (!this.cells.has(key)) {
      if (this.n >= this.cols * Math.floor(this.canvas.height / this.ch)) throw new Error("TextSheet to'ldi");
      const x = (this.n % this.cols) * this.cw, y = Math.floor(this.n / this.cols) * this.ch; this.n++;
      this.g.save(); this.g.beginPath(); this.g.rect(x, y, this.cw, this.ch); this.g.clip(); this.g.translate(x, y);
      draw(this.g, this.cw, this.ch); this.g.restore();
      this.cells.set(key, [x, y]);
    }
    return this.cells.get(key);
  }
  quad([x, y], w, h, matrix) {
    const geo = new THREE.PlaneGeometry(w, h), uv = geo.attributes.uv, {width: W, height: H} = this.canvas;
    for (let i = 0; i < 4; i++) uv.setXY(i, (x + uv.getX(i) * this.cw) / W, 1 - (y + (1 - uv.getY(i)) * this.ch) / H);
    this.geos.push(geo.applyMatrix4(matrix));
  }
  mesh(material) {
    const t = new THREE.CanvasTexture(this.canvas); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    material.map = t;
    return new THREE.Mesh(mergeGeometries(this.geos), material);
  }
}
function fitText(g, text, x, y, max, weight, size) {
  do g.font = `${weight} ${size}px Montserrat, Arial, sans-serif`; while (g.measureText(text).width > max && (size -= 2) > 10);
  g.fillText(text, x, y);
}

/* ---------- geometriyani material bo'yicha yig'ish ---------- */

class Batch {
  constructor() { this.map = new Map(); }
  add(material, geo, matrix, {cast = true} = {}) {
    geo = geo.index ? geo.toNonIndexed() : geo;
    for (const k of Object.keys(geo.attributes)) if (!["position", "normal", "uv"].includes(k)) geo.deleteAttribute(k);
    geo.applyMatrix4(matrix);
    const key = material.uuid + cast;
    if (!this.map.has(key)) this.map.set(key, {material, cast, geos: []});
    this.map.get(key).geos.push(geo);
  }
  flush(scene) {
    for (const {material, cast, geos} of this.map.values()) {
      const m = new THREE.Mesh(mergeGeometries(geos), material);
      m.castShadow = cast && !material.transparent && !material.isMeshBasicMaterial; m.receiveShadow = !material.isMeshBasicMaterial;
      m.matrixAutoUpdate = false; scene.add(m);
      geos.forEach(g => g.dispose());
    }
  }
}
/** Dunyo o'lchamidagi UV bilan quti: yog'och naqshi cho'zilmaydi. */
function boxGeo(w, h, d, scale = 1) {
  const geo = new THREE.BoxGeometry(w, h, d), uv = geo.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let i = 0; i < 24; i++) { const [a, b] = dims[i >> 2]; uv.setXY(i, uv.getX(i) * a * scale, uv.getY(i) * b * scale); }
  return geo;
}
const at = (x, y, z, ry = 0) => new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);

/** Polga xona o'lchamiga moslangan (box-projected) aks: har kadrda sahnani qayta chizmaydi. */
function projectReflections(material) {
  material.onBeforeCompile = s => {
    s.vertexShader = "varying vec3 vRoomPos;\n" + s.vertexShader.replace("#include <project_vertex>",
      "#include <project_vertex>\nvRoomPos = (modelMatrix * vec4(transformed, 1.)).xyz;");
    const chunk = THREE.ShaderChunk.envmap_physical_pars_fragment.replace(
      "reflectVec = inverseTransformDirection( reflectVec, viewMatrix );",
      `reflectVec = inverseTransformDirection( reflectVec, viewMatrix );
       vec3 rA = (vec3(${ROOM.maxX}., ${ROOM.height}, ${ROOM.maxZ}.) - vRoomPos) / reflectVec;
       vec3 rB = (vec3(${ROOM.minX}., 0., ${ROOM.minZ}.) - vRoomPos) / reflectVec;
       vec3 rM = max(rA, rB);
       reflectVec = normalize(vRoomPos + reflectVec * min(min(rM.x, rM.y), rM.z) - vec3(0., 1.7, 0.));`);
    s.fragmentShader = "varying vec3 vRoomPos;\n" + s.fragmentShader.replace("#include <envmap_physical_pars_fragment>", chunk);
  };
}

/* ---------- do'kon ---------- */

export function buildStore(scene, catalog, atlasTextures, logo) {
  const products = catalog.families.flatMap(f => f.products.map(p => ({...p, family: f.id, brand: f.name})));
  const byFamily = id => products.filter(p => p.family === id);
  const inZone = (id, zone) => byFamily(id).filter(p => p.zone === zone);

  const std = o => new THREE.MeshStandardMaterial(o), basic = o => new THREE.MeshBasicMaterial(o);
  const oakMap = oakTexture(), stone = stoneTexture();
  const mat = {
    floor: std({map: stone, roughness: .16, envMapIntensity: .9}),
    oak: std({map: oakMap, roughness: .58, envMapIntensity: .6}),
    shelf: std({color: 0xf7f2ea, roughness: .5, envMapIntensity: .6}),
    plum: std({color: 0x6b2c8c, roughness: .48, envMapIntensity: .7}),
    plumDeep: std({color: 0x45185f, roughness: .6, envMapIntensity: .6}),
    brass: std({color: 0xcfa25a, metalness: .9, roughness: .28}),
    steel: std({color: 0x54505a, metalness: .6, roughness: .4}),
    belt: std({color: 0x24232a, roughness: .92, metalness: .04}),
    bagPaper: std({color: 0xe8dfce, roughness: .88}),
    bagInside: std({color: 0x9b8d7b, roughness: .95}),
    bagRope: std({color: 0xc99a50, roughness: .72}),
    ceiling: std({color: 0xfbf8f3, roughness: .95}),
    wall: std({map: wallTexture(), roughness: .92}),
    back: std({map: shelfGlowTexture(), roughness: .8, emissive: 0xfff3e4, emissiveMap: shelfGlowTexture(), emissiveIntensity: .16}),
    led: basic({color: new THREE.Color(1.85, 1.79, 1.68)}),
    lamp: basic({color: new THREE.Color(2.4, 2.34, 2.24)}),
    street: basic({map: streetTexture()}),
    glass: new THREE.MeshStandardMaterial({color: 0xe8f4f6, roughness: .05, metalness: .1, transparent: true, opacity: .14, depthWrite: false}),
    shade: basic({map: contactTexture(), color: 0x1d0f22, transparent: true, opacity: .42, depthWrite: false}),
    leaf: std({color: 0x4e7a4b, roughness: .6, side: THREE.DoubleSide}),
    pot: std({color: 0xf0e9df, roughness: .7}),
    screen: basic({color: 0x7f45a3})
  };
  projectReflections(mat.floor);
  logo.colorSpace = THREE.SRGBColorSpace; logo.anisotropy = 8;
  const signMaterial = basic({map: logo, color: new THREE.Color(1.5, 1.46, 1.38), transparent: true, depthWrite: false});
  const W = ROOM.maxX - ROOM.minX, D = ROOM.maxZ - ROOM.minZ, H = ROOM.height;

  const batch = new Batch(), colliders = [], occluders = [];
  const M = new THREE.Matrix4();
  const box = (m, w, h, d, x, y, z, o = {}) => batch.add(m, boxGeo(w, h, d, o.scale ?? 1), M.copy(o.base ?? M.identity()).multiply(at(x, y, z, o.ry ?? 0)), o);
  const shade = (w, d, x, z, ry = 0) => batch.add(mat.shade, new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), at(x, .006, z, ry), {cast: false});
  const block = (minX, maxX, minZ, maxZ, h = 2.4) => {
    colliders.push({minX, maxX, minZ, maxZ});
    occluders.push(new THREE.Box3(new THREE.Vector3(minX, 0, minZ), new THREE.Vector3(maxX, h, maxZ)));
  };

  const headers = new TextSheet(2048, 2048, 1024, 128), tickets = new TextSheet(2048, 1024, 256, 64);
  const header = (text, light = false) => headers.cell(text + light, (g, w, h) => {
    g.fillStyle = light ? "#fbf8f3" : "#6b2c8c"; g.fillRect(0, 0, w, h);
    g.fillStyle = light ? "#5a2378" : "#fff"; g.textAlign = "center"; g.textBaseline = "middle"; fitText(g, text, w / 2, h / 2 + 4, w - 60, 600, 84);
  });
  const ticket = p => tickets.cell(p.id, (g, w, h) => {
    const r = 9, x = 2, y = 2, cw = w - 4, ch = h - 4;
    g.shadowColor = "rgba(35, 20, 45, .16)"; g.shadowBlur = 7; g.shadowOffsetY = 2;
    g.beginPath(); g.moveTo(x + r, y); g.lineTo(x + cw - r, y); g.quadraticCurveTo(x + cw, y, x + cw, y + r);
    g.lineTo(x + cw, y + ch - r); g.quadraticCurveTo(x + cw, y + ch, x + cw - r, y + ch);
    g.lineTo(x + r, y + ch); g.quadraticCurveTo(x, y + ch, x, y + ch - r);
    g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath();
    g.fillStyle = "#fffdf9"; g.fill(); g.shadowColor = "transparent"; g.shadowBlur = 0; g.shadowOffsetY = 0;
    g.strokeStyle = "#e9e1d8"; g.lineWidth = 1; g.stroke();
    g.fillStyle = p.color; g.fillRect(x + 1, y + 5, 6, ch - 10);
    g.fillStyle = "#3b1452"; g.textBaseline = "middle"; fitText(g, p.brand, 20, 22, w - 30, 700, 25);
    g.strokeStyle = "#eee7df"; g.lineWidth = 1; g.beginPath(); g.moveTo(20, 34); g.lineTo(w - 13, 34); g.stroke();
    g.fillStyle = "#786c7c"; fitText(g, p.weights.join(" / ") || " ", 20, 50, w - 30, 500, 17);
  });

  /* Qadoqlarni joylash */
  const placed = new Map(products.map(p => [p.id, []]));     // id → Matrix4[]
  const places = new Map();                                   // id → asosiy joyi (yurib borish uchun)
  const jitter = rng(31);
  function put(p, base, x, y, z, ry = 0, lean = 0, scale = 1) {
    const m = new THREE.Matrix4().copy(base).multiply(at(x, y, z, ry)).multiply(M.makeRotationX(lean)).scale(new THREE.Vector3(scale, scale, scale));
    placed.get(p.id).push(m);
    return m;
  }
  function remember(p, base, x, y, z) {
    const pos = new THREE.Vector3(x, y + p.display.size[1] / 2, z).applyMatrix4(base);
    const n = new THREE.Vector3(0, 0, 1).transformDirection(base);
    const cost = Math.abs(pos.y - 1.35);
    if (!places.has(p.id) || cost < places.get(p.id).cost) places.set(p.id, {pos, normal: n, cost});
  }
  /** Bitta javon qatoridagi bitta mahsulot bloki. */
  function facing(p, base, x0, width, y, depth, gap) {
    const [w, h, t] = p.display.size, step = w + .018, n = Math.max(1, Math.floor((width - .03) / step));
    const start = x0 + width / 2 - (n - 1) * step / 2;
    const stack = h < .13 ? Math.max(1, Math.min(4, Math.floor((gap - .07) / (h + .006)))) : 1;
    const rows = stack > 1 ? 1 : 2;
    for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) for (let s = 0; s < stack; s++) {
      const yaw = (jitter() - .5) * .07;
      const lean = stack > 1 ? 0 : -.025 + (jitter() - .5) * .025;
      put(p, base, start + i * step + (jitter() - .5) * .006, y + s * (h + .004), depth - t / 2 - .035 - r * (t + .045), yaw, lean);
    }
    remember(p, base, x0 + width / 2, y, depth - .1);
    tickets.quad(ticket(p), .23, .0575, M.copy(base).multiply(at(x0 + width / 2, y - .03, depth + .055)));
  }
  /** Bo'limni to'ldirish: ko'p SKU bo'lsa qatorlar ikkiga bo'linadi, tartib takrorlanadi. */
  function fill(items, base, levels, depth, top, width = SECTION - .08) {
    const per = items.length > levels.length || items.length === 4 || (items.length === 2 && levels.length > 4) ? 2 : 1;
    levels.forEach((y, l) => {
      const gap = (levels[l + 1] ?? top) - y;
      for (let k = 0; k < per; k++) {
        const p = items[(l * per + k + (items.length % per === 0 && items.length < levels.length * per && l % 2 && items.length <= 2 ? 1 : 0)) % items.length];
        facing(p, base, -width / 2 + k * width / per, width / per, y, depth, gap);
      }
    });
  }

  /** Tokchalar orasidagi orqa devor: har birida o'z yorug'lik gradienti. */
  const backs = (levels, top, width, z, base) => levels.forEach((y, i) => {
    const h = (levels[i + 1] ?? top) - y;
    batch.add(mat.back, new THREE.PlaneGeometry(width, h), new THREE.Matrix4().copy(base).multiply(at(0, y + h / 2, z)), {cast: false});
  });

  /* Devor javoni */
  function wallBay(x, z, ry, title, items) {
    const base = at(x, 0, z, ry), o = {base}, W = SECTION, D = .46;
    box(mat.plumDeep, W, .16, D - .06, 0, .08, D / 2 - .03, o);
    backs(WALL_LEVELS, 2.34, W - .06, .035, base);
    for (const s of [-1, 1]) box(mat.oak, .05, 2.5, D + .02, s * (W / 2 - .025), 1.25, D / 2, o);
    for (const s of [-1, 1]) box(mat.brass, .012, 2.18, .012, s * (W / 2 - .025), 1.25, D + .018, {...o, cast: false});
    WALL_LEVELS.forEach((y, i) => {
      box(mat.shelf, W - .1, .03, D - .02, 0, y - .015, D / 2 - .01, o);
      box(mat.shelf, W - .1, .05, .012, 0, y - .03, D, {...o, cast: false});
      box(mat.brass, W - .14, .012, .009, 0, y - .03, D + .008, {...o, cast: false});
      if (i) box(mat.led, W - .16, .008, .02, 0, y - .035, D - .05, {...o, cast: false});
    });
    box(mat.led, W - .16, .01, .03, 0, 2.33, D - .05, {...o, cast: false});
    box(mat.plum, W, .34, D + .06, 0, 2.52, D / 2 + .03, o);
    box(mat.brass, W, .018, .03, 0, 2.345, D + .05, {...o, cast: false});
    headers.quad(header(title), 1.84, .23, M.copy(base).multiply(at(0, 2.52, D + .072)));
    fill(items, base, WALL_LEVELS, D, 2.33);
  }

  /* Orol javon (ikki tomonlama, past — do'kon ichi ko'rinib turadi) */
  function gondola(x, z, sides, name) {
    const len = sides[0].length * SECTION, D = .44;
    sides.forEach((sections, s) => sections.forEach(([title, items], i) => {
      const ry = s ? -Math.PI / 2 : Math.PI / 2, zz = z + (i - (sections.length - 1) / 2) * SECTION;
      const base = at(x + (s ? -.03 : .03), 0, zz, ry), o = {base};
      box(mat.plumDeep, SECTION, .14, D - .05, 0, .07, D / 2, o);
      backs(GONDOLA_LEVELS, 1.76, SECTION - .04, .03, base);
      GONDOLA_LEVELS.forEach((y, l) => {
        box(mat.shelf, SECTION - .04, .03, D - .02, 0, y - .015, D / 2, o);
        box(mat.shelf, SECTION - .04, .05, .012, 0, y - .03, D, {...o, cast: false});
        box(mat.brass, SECTION - .1, .012, .009, 0, y - .03, D + .008, {...o, cast: false});
        if (l) box(mat.led, SECTION - .1, .008, .02, 0, y - .035, D - .05, {...o, cast: false});
      });
      box(mat.plum, SECTION, .2, .1, 0, 1.85, .05, o);
      headers.quad(header(title), 1.44, .18, M.copy(base).multiply(at(0, 1.85, .112)));
      fill(items, base, GONDOLA_LEVELS, D, 1.76);
    }));
    for (const e of [-1, 0, 1]) box(mat.oak, D * 2 + .12, e ? 1.95 : 1.74, .05, x, e ? .975 : .87, z + e * (len / 2), {});
    for (const e of [-1, 1]) {
      const m = at(x, 0, z + e * (len / 2 + .035), e > 0 ? 0 : Math.PI), o = {base: m};
      box(mat.plum, .8, 1.5, .02, 0, 1.05, 0, o); box(mat.brass, .8, .014, .03, 0, .31, 0, {...o, cast: false});
      const badge = new THREE.Mesh(new THREE.PlaneGeometry(.6, .168), signMaterial);
      badge.applyMatrix4(new THREE.Matrix4().copy(m).multiply(at(0, 1.45, .016))); scene.add(badge);
      // Osma yozuv: bo'lim nomi kirishdan ham o'qiladi
      if (e < 0) continue;
      box(mat.ceiling, 2.3, .36, .05, 0, 2.78, 0, {...o, cast: false}); box(mat.brass, 2.3, .016, .06, 0, 2.6, 0, {...o, cast: false});
      for (const s of [-1, 1]) box(mat.steel, .01, H - 2.96, .01, s * 1.05, (H + 2.96) / 2, 0, {...o, cast: false});
      headers.quad(header(name, true), 2.24, .28, M.copy(m).multiply(at(0, 2.785, .036)));
      headers.quad(header(name, true), 2.24, .28, M.copy(m).multiply(at(0, 2.785, -.036, Math.PI)));
    }
    shade(1.6, len + .8, x, z);
    block(x - .5, x + .5, z - len / 2 - .05, z + len / 2 + .05, 1.9);
    occluders.pop(); occluders.push(new THREE.Box3(new THREE.Vector3(x - .03, 0, z - len / 2), new THREE.Vector3(x + .03, 1.9, z + len / 2)));
  }

  /* Vaznli pechenye: yog'och qutilar */
  function bulkBay(x, z, ry, title, items) {
    const base = at(x, 0, z, ry), o = {base}, W = SECTION, D = .62;
    box(mat.oak, W, .3, D, 0, .15, D / 2, o);
    backs(BULK_LEVELS, 2.34, W - .06, .035, base);
    for (const s of [-1, 1]) box(mat.oak, .05, 2.5, D * .7, s * (W / 2 - .025), 1.25, D * .35, o);
    BULK_LEVELS.forEach((y, l) => {
      const d = D - l * .07, n = 2, cw = (W - .1) / n;
      for (let k = 0; k < n; k++) {
        const p = items[(l * n + k + (l > 2 ? 1 : 0)) % items.length], cx = -W / 2 + .05 + cw * (k + .5), [w, h] = p.display.size;
        box(mat.oak, cw - .03, .02, d - .05, cx, y - .01, d / 2, o);
        box(mat.oak, cw - .03, .13, .018, cx, y + .055, d, o);
        box(mat.brass, cw - .07, .01, .009, cx, y + .055, d + .009, {...o, cast: false});
        for (const s of [-1, 1]) box(mat.oak, .016, .13, d - .05, cx + s * (cw / 2 - .02), y + .055, d / 2, o);
        // Pechenyelar bir-birining ustiga chiqib turgan uyum
        const step = w * .8, cols = Math.floor((cw - .1 - w) / step) + 1;
        for (let r = 0; r < 3; r++) for (let i = 0; i < cols; i++)
          put(p, base, cx + (i - (cols - 1) / 2) * step + (jitter() - .5) * .03, y + .035 + r * .055, d - .09 - r * .1 - jitter() * .02, (jitter() - .5) * .35, -.3);
        remember(p, base, cx, y + .05, d - .1);
        tickets.quad(ticket(p), .26, .065, M.copy(base).multiply(at(cx, y + .055, d + .055)));
      }
      box(mat.led, W - .16, .01, .02, 0, y - .03, d - .06, {...o, cast: false});
    });
    box(mat.led, W - .16, .01, .03, 0, 2.33, .36, {...o, cast: false});
    box(mat.plum, W, .34, .52, 0, 2.52, .26, o);
    box(mat.brass, W, .018, .03, 0, 2.345, .51, {...o, cast: false});
    headers.quad(header(title), 1.84, .23, M.copy(base).multiply(at(0, 2.52, .532)));
  }

  /* Dumaloq ko'rgazma stoli */
  function island(x, z, tiers) {
    const cyl = (m, r, h, y, r2 = r) => batch.add(m, new THREE.CylinderGeometry(r2, r, h, 48), at(x, y, z));
    cyl(mat.plumDeep, .8, .1, .05); cyl(mat.plum, .92, .5, .35); cyl(mat.brass, .935, .016, .608);
    cyl(mat.oak, .95, .05, .64); cyl(mat.plum, .56, .26, .79); cyl(mat.brass, .575, .012, .926); cyl(mat.oak, .58, .04, .95);
    tiers.forEach((items, t) => {
      const R = t ? .46 : .8, y = t ? .97 : .665, big = Math.max(...items.map(p => p.display.size[0])) * 1.12;
      const n = Math.floor(2 * Math.PI * (R - .03) / big);
      for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2, p = items[i % items.length], b = at(x, 0, z, a);
        put(p, b, 0, y, R - p.display.size[2] / 2, 0, -.1, 1.06);
        if (!places.has(p.id) && Math.abs(a) < 1) remember(p, b, 0, y, R);
      }
    });
    shade(2.7, 2.7, x, z);
    block(x - .85, x + .85, z - .85, z + .85, .6);
  }

  /* ---------- xona ---------- */
  const floor = new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2);
  for (let i = 0; i < 4; i++) floor.attributes.uv.setXY(i, floor.attributes.uv.getX(i) * W / 2, floor.attributes.uv.getY(i) * D / 2);
  batch.add(mat.floor, floor, at(0, 0, 0), {cast: false});
  const wall = (w, x, z, ry) => batch.add(mat.wall, new THREE.PlaneGeometry(w, H), at(x, H / 2, z, ry), {cast: false});
  wall(D, ROOM.minX, 0, Math.PI / 2); wall(D, ROOM.maxX, 0, -Math.PI / 2); wall(W, 0, ROOM.minZ, 0);

  // CRAFERS imzo-detal: devor tagidagi nozik latun plintus.
  box(mat.brass, .055, .075, D - .12, ROOM.minX + .025, .055, 0, {cast: false});
  box(mat.brass, .055, .075, D - .12, ROOM.maxX - .025, .055, 0, {cast: false});
  box(mat.brass, W - .12, .075, .055, 0, .055, ROOM.minZ + .025, {cast: false});
  batch.add(mat.ceiling, new THREE.PlaneGeometry(W, D).rotateX(Math.PI / 2), at(0, H, 0), {cast: false});
  for (const s of [-1, 1]) {
    box(mat.oak, .03, .12, D, s * (W / 2 - .015), .06, 0, {cast: false});
    box(mat.ceiling, 1.5, .3, D, s * (W / 2 - .75), H - .15, 0, {cast: false});      // pastlatilgan shift
    box(mat.led, .05, .02, D - 1, s * (W / 2 - 1.53), H - .29, 0, {cast: false});
  }

  for (const x of [-2.6, 2.6]) box(mat.brass, .035, .004, D - 3, x, .003, -.5, {cast: false});
  for (const x of [-5.2, 5.2]) for (let z = -8; z <= 8; z += 4) {
    box(mat.brass, 1.3, .025, 2.3, x, H - .013, z, {cast: false});
    box(mat.led, 1.22, .02, 2.22, x, H - .022, z, {cast: false});
  }

  // Markaziy yo'lak ustidagi yog'och reykali shift va chiziqli chiroqlar
  for (let z = -9.6; z <= 9.6; z += .32) box(mat.oak, 5.2, .14, .05, 0, H - .32, z, {cast: false});
  for (const x of [-3.6, 3.6]) { box(mat.lamp, .14, .03, 19, x, H - .03, 0, {cast: false}); box(mat.steel, .2, .05, 19.1, x, H - .01, 0, {cast: false}); }
  for (const x of [-6.6, 6.6]) {
    box(mat.steel, .05, .05, 19, x, H - .22, 0, {cast: false});
    for (let z = -9; z <= 9; z += 1.8) {
      const aim = new THREE.Matrix4().makeTranslation(x, H - .36, z).multiply(new THREE.Matrix4().makeRotationZ(Math.sign(x) * .5));
      batch.add(mat.steel, new THREE.CylinderGeometry(.055, .055, .2, 14), aim, {cast: false});
      batch.add(mat.lamp, new THREE.CircleGeometry(.045, 14).rotateX(Math.PI / 2).translate(0, -.101, 0), aim, {cast: false});
    }
  }

  // Bosh devor: binafsha panel va yorituvchi logotip
  for (let i = 0; i < 44; i++) { const x = -10.75 + i * .5; if (Math.abs(x) > 4.05) box(mat.plum, .36, H - .1, .05, x, H / 2, ROOM.minZ + .03, {cast: false}); }
  box(mat.plum, 8.1, H - .1, .06, 0, H / 2, ROOM.minZ + .03, {cast: false});
  // Hajmli logotip: latun qatlamlar chuqurlik beradi, old yuzi yorug'.
  const edgeMat = basic({map: logo, color: 0xb98a45, alphaTest: .45}), faceMat = basic({map: logo, color: new THREE.Color(1.5, 1.46, 1.38), alphaTest: .45});
  function logo3d(w, x, y, z, ry = 0) {
    const geo = new THREE.PlaneGeometry(w, w * .28);
    for (let i = 0; i < 10; i++) batch.add(i < 9 ? edgeMat : faceMat, geo.clone(), at(x, y, z, ry).multiply(at(0, 0, i * .007)), {cast: false});
    geo.dispose();
  }
  logo3d(3.3, 0, 3.38, ROOM.minZ + .09);

  const bz = ROOM.minZ + .06, lx = ROOM.minX + .02, rx = ROOM.maxX - .02, L = Math.PI / 2, R = -Math.PI / 2;
  [["Motivis", byFamily("motivis")], ["L’amour", byFamily("lamour")], ["Mimister", byFamily("mimister")], ["Strike", inZone("strike", "bars")]]
    .forEach(([t, p], i) => wallBay(-3 + i * 2, bz, 0, t, p));
  block(-4, 4, ROOM.minZ, bz + .5); shade(8.8, 1.3, 0, bz + .45);

  [["Crafers cookies", byFamily("crafers-cookies")], ["Choco Break", byFamily("choco-break")], ["Florida", byFamily("florida")], ["Peppy · Meritta", [...byFamily("peppy"), ...byFamily("meritta")]]]
    .forEach(([t, p], i) => wallBay(lx, -8.5 + i * 2, L, t, p));
  block(ROOM.minX, lx + .5, -9.5, -1.5); shade(1.3, 8.8, lx + .45, -5.5);

  const sugar = byFamily("shakarli-pechenye"), drop = byFamily("otsadnoye-pechenye");
  [["Shakarli pechenye", sugar.slice(0, 6)], ["Otsadnoye pechenye", [sugar[6], ...drop]], ["9 qavatli vaflilar", byFamily("9-qavatli-vaflilar")]]
    .forEach(([t, p], i) => bulkBay(lx, .5 + i * 2, L, t, p));
  block(ROOM.minX, lx + .64, -.5, 5.5); shade(1.6, 6.8, lx + .5, 2.5);

  const carm = byFamily("carmelia");
  [["Krokant · Toffee", [...byFamily("krokant"), ...byFamily("toffee")]], ["Kartofan", byFamily("kartofan")], ["Pomadel · Melady", [...byFamily("pomadel"), ...byFamily("melady")]],
   ["Strike minis · Картоха", [...inZone("strike", "candy"), ...byFamily("kartoxa")]], ["Carmelia", carm.slice(0, 5)], ["Carmelia", carm.slice(5)]]
    .forEach(([t, p], i) => wallBay(rx, -8.5 + i * 2, R, t, p));
  block(rx - .5, ROOM.maxX, -9.5, 2.5); shade(1.3, 12.8, rx - .45, -3.5);

  const dream = ["Dream wafers", byFamily("dream-wafers")], plom = ["Вафельный пломбир", byFamily("vafelniy-plombir")];
  gondola(-4.1, -4.5, [[dream, plom], [plom, dream]], "Vafli");
  gondola(4.1, -4.5, [[["Marmeliya Zipp", byFamily("marmeliya-zipp")], ["Jolly Fun · Mello", [...byFamily("jolly-fun"), ...byFamily("mello")]]],
                      [["Jolly Bee", byFamily("jolly-bee")], ["Marmeliya", byFamily("marmeliya")]]], "Jele va marmelad");
  island(0, -3.4, [byFamily("lamour"), byFamily("motivis")]);
  island(0, 3.2, [[...byFamily("jolly-fun").slice(0, 3), ...byFamily("peppy")], byFamily("mello")]);

  /* Kassa — mavjud jihozlar yagona premium 3D uslubida. */
  const cx = 6.4, cz = 7;
  // Asosiy korpus: mustahkam sokol, chuqurlik berilgan old panel va yog'och lamellar.
  box(mat.plum, 3.2, .92, .7, cx, .52, cz);
  box(mat.plumDeep, 3.1, .1, .6, cx, .05, cz);
  box(mat.brass, 3.04, .075, .035, cx, .105, cz + .365, {cast: false});
  box(mat.lamp, 2.82, .018, .025, cx, .205, cz + .374, {cast: false});
  for (let i = 0; i < 20; i++) {
    const x = cx - 1.5 + i * .158;
    box(mat.oak, .09, .78, .03, x, .5, cz + .36);
    box(mat.brass, .006, .7, .006, x + .047, .5, cz + .379, {cast: false});
  }
  // Ishchi yuza: qalin tosh plita, old chetida silliq latun profil.
  box(mat.shelf, 3.34, .07, .84, cx, 1, cz);
  box(mat.brass, 3.28, .018, .025, cx, 1.026, cz + .407, {cast: false});
  box(mat.brass, 3.28, .018, .025, cx, 1.026, cz - .407, {cast: false});
  for (const xSide of [-1, 1]) box(mat.brass, .018, .018, .78, cx + xSide * 1.64, 1.026, cz, {cast: false});

  // POS monitor: mustahkam taglik, bo'yin, qalin korpus va ichki ekran ramkasi.
  const monX = cx + .9, monY = 1.36, monZ = cz - .1;
  box(mat.steel, .42, .025, .27, monX, 1.045, cz - .05);
  box(mat.brass, .34, .008, .2, monX, 1.061, cz - .05, {cast: false});
  box(mat.steel, .075, .2, .075, monX, 1.17, monZ);
  box(mat.brass, .09, .025, .09, monX, 1.255, monZ, {cast: false});
  box(mat.steel, .46, .33, .055, monX, monY, monZ, {ry: .2});
  box(mat.plumDeep, .425, .292, .012, monX, monY, monZ + .033, {ry: .2, cast: false});
  const monitorUI = canvasTexture(1024, 640, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, "#321044"); grad.addColorStop(1, "#71339a");
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    g.fillStyle = "#e8d6b7"; g.font = "700 76px Arial"; g.textAlign = "center";
    g.fillText("CRAFERS", w / 2, 128);
    g.fillStyle = "#d5a95f"; g.font = "600 32px Arial"; g.fillText("MARKET  •  KASSA", w / 2, 176);
    g.fillStyle = "rgba(255,255,255,.13)"; g.beginPath(); g.roundRect(90, 230, 844, 300, 22); g.fill();
    g.textAlign = "left"; g.fillStyle = "#fff8ee"; g.font = "600 34px Arial";
    g.fillText("XUSH KELIBSIZ", 140, 305); g.font = "28px Arial"; g.fillText("Mahsulotlarni skanerlang", 140, 365);
    g.fillStyle = "#d5a95f"; g.fillRect(140, 420, 744, 5);
    g.textAlign = "center"; g.font = "600 25px Arial"; g.fillText("XARIDINGIZ UCHUN RAHMAT", w / 2, 485);
  });
  monitorUI.anisotropy = 16;
  const monitorScreen = basic({map: monitorUI});
  batch.add(monitorScreen, new THREE.PlaneGeometry(.385, .24), at(monX, monY, monZ + .041, .2), {cast: false});

  const tilt = (x, y, z, rx) => new THREE.Matrix4().makeRotationX(rx).setPosition(x, y, z);
  // Skaner: gorizontal oyna va tik turgan o'qish ustuni, qizil lazer chizig'i bilan.
  const scanX = cx + .36, scanZ = cz + .2, laser = basic({color: new THREE.Color(2.4, .15, .12)});
  box(mat.steel, .28, .04, .26, scanX, 1.055, scanZ);
  box(mat.belt, .21, .006, .19, scanX, 1.078, scanZ, {cast: false});
  box(laser, .18, .003, .005, scanX, 1.083, scanZ, {cast: false});
  box(mat.steel, .28, .19, .055, scanX, 1.17, scanZ - .15);
  box(mat.belt, .22, .13, .008, scanX, 1.175, scanZ - .118, {cast: false});
  box(laser, .17, .004, .004, scanX, 1.175, scanZ - .112, {cast: false});
  // To'lov terminali: mijozga qaragan qiya korpus, ekran va tugmalar.
  const pin = tilt(cx + .36, 1.17, cz - .18, -.55);
  box(mat.steel, .09, .11, .07, cx + .36, 1.09, cz - .2);
  box(mat.plumDeep, .21, .34, .045, 0, 0, 0, {base: pin});
  const pinUI = canvasTexture(256, 160, (g, w, h) => {
    g.fillStyle = "#f4ecfa"; g.fillRect(0, 0, w, h); g.fillStyle = "#5a2378"; g.textAlign = "center";
    g.font = "700 38px Arial"; g.fillText("CRAFERS", w / 2, 62); g.font = "600 24px Arial"; g.fillText("Kartani tuting", w / 2, 112);
  });
  batch.add(basic({map: pinUI}), new THREE.PlaneGeometry(.17, .11), pin.clone().multiply(at(0, .085, .024)), {cast: false});
  for (let row = 0; row < 4; row++) for (let col = 0; col < 3; col++)
    box(row === 3 && col === 2 ? mat.brass : mat.shelf, .042, .025, .012, -.055 + col * .055, -.005 - row * .04, .027, {base: pin, cast: false});

  // Konveyer: alohida karkas, rezina lenta, ikki rels, roliklar va tayanch oyoqlar.
  const beltX = cx - .72, beltZ = cz - .04;
  box(mat.steel, 1.12, .085, .55, beltX, .985, beltZ);
  box(mat.belt, 1.045, .018, .455, beltX, 1.038, beltZ, {cast: false});
  for (const zSide of [-1, 1]) {
    box(mat.steel, 1.08, .055, .026, beltX, 1.075, beltZ + zSide * .247);
    box(mat.brass, 1.045, .009, .012, beltX, 1.105, beltZ + zSide * .247, {cast: false});
    for (const xSide of [-1, 1]) box(mat.brass, .018, .12, .018, beltX + xSide * .51, 1.0, beltZ + zSide * .247, {cast: false});
  }
  for (let i = 0; i < 17; i++) {
    box(mat.steel, .004, .002, .425, beltX - .49 + i * .061, 1.049, beltZ, {cast: false});
  }
  for (const xEnd of [-.525, .525]) {
    const roller = new THREE.CylinderGeometry(.025, .025, .43, 20);
    const rollerMatrix = new THREE.Matrix4().copy(at(beltX + xEnd, 1.04, beltZ)).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2));
    batch.add(mat.brass, roller, rollerMatrix, {cast: false});
    for (const zSide of [-1, 1]) {
      const cap = new THREE.CylinderGeometry(.034, .034, .012, 16);
      const capMatrix = new THREE.Matrix4().copy(at(beltX + xEnd, 1.04, beltZ + zSide * .225)).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2));
      batch.add(mat.steel, cap, capMatrix, {cast: false});
    }
  }
  // Konveyer karkasining to'rt oyoq tayanchi.
  for (const xSide of [-1, 1]) for (const zSide of [-1, 1]) {
    box(mat.steel, .035, .13, .035, beltX + xSide * .49, .91, beltZ + zSide * .22);
    box(mat.brass, .055, .012, .055, beltX + xSide * .49, .84, beltZ + zSide * .22, {cast: false});
  }
  // CRAFERS medium ivory paketi: kassaning chap-old burchagida, monitor va konveyerdan alohida.
  const bagX = cx - 1.43, bagZ = cz + .285;
  const bagW = .29, bagH = .38, bagD = .22, bagBase = 1.055, bagTop = bagBase + bagH;
  const bagFront = bagZ + bagD / 2, bagBack = bagZ - bagD / 2;
  // Qalin taglik va to'rtta alohida devor — paket ichi ochiq qoladi.
  box(mat.bagPaper, bagW, .014, bagD, bagX, bagBase + .007, bagZ);
  box(mat.bagPaper, bagW, bagH, .012, bagX, bagBase + bagH / 2, bagFront);
  box(mat.bagPaper, bagW, bagH, .012, bagX, bagBase + bagH / 2, bagBack);
  box(mat.bagPaper, .012, bagH, bagD - .02, bagX - bagW / 2, bagBase + bagH / 2, bagZ);
  box(mat.bagPaper, .012, bagH, bagD - .02, bagX + bagW / 2, bagBase + bagH / 2, bagZ);
  box(mat.bagInside, bagW - .035, .006, bagD - .035, bagX, bagTop - .014, bagZ, {cast: false});
  // Buklangan yuqori qirralar.
  for (const zSide of [-1, 1]) box(mat.shelf, bagW - .012, .009, .009, bagX, bagTop - .012, bagZ + zSide * (bagD / 2 - .008), {cast: false});
  for (const xSide of [-1, 1]) box(mat.shelf, .009, .009, bagD - .025, bagX + xSide * (bagW / 2 - .008), bagTop - .012, bagZ, {cast: false});
  // Chap yon panel — namunadagi binafsha rangli buklama.
  box(mat.plum, .009, bagH - .025, bagD - .028, bagX - bagW / 2 - .006, bagBase + bagH / 2, bagZ, {cast: false});
  // Old tomondagi ixcham binafsha asos va egri oltin tasma.
  box(mat.plum, bagW - .012, .055, .008, bagX, bagBase + .033, bagFront + .008, {cast: false});
  const wave = new THREE.CatmullRomCurve3([
    new THREE.Vector3(bagX - bagW * .48, bagBase + .082, bagFront + .014),
    new THREE.Vector3(bagX - bagW * .22, bagBase + .095, bagFront + .014),
    new THREE.Vector3(bagX + bagW * .08, bagBase + .072, bagFront + .014),
    new THREE.Vector3(bagX + bagW * .3, bagBase + .086, bagFront + .014),
    new THREE.Vector3(bagX + bagW * .48, bagBase + .112, bagFront + .014)
  ]);
  batch.add(mat.brass, new THREE.TubeGeometry(wave, 32, .0035, 6, false), new THREE.Matrix4(), {cast: false});
  // Yuqori aniqlikdagi alohida tipografika: savatcha belgisi, CRAFERS va MARKET.
  const bagBrand = canvasTexture(1024, 512, (g) => {
    const w = 2048, h = 1024; g.scale(.5, .5);
    g.clearRect(0, 0, w, h);
    g.save(); g.textAlign = "center"; g.textBaseline = "middle";
    g.shadowColor = "rgba(48, 20, 70, .22)"; g.shadowBlur = 10; g.shadowOffsetY = 5;
    g.strokeStyle = "#6b2c8c"; g.lineWidth = 24; g.lineCap = "round"; g.lineJoin = "round";
    g.beginPath(); g.moveTo(165, 120); g.lineTo(230, 120); g.lineTo(278, 250); g.lineTo(505, 250); g.lineTo(558, 160); g.lineTo(260, 160); g.stroke();
    g.beginPath(); g.arc(320, 298, 22, 0, Math.PI * 2); g.arc(478, 298, 22, 0, Math.PI * 2); g.fillStyle = "#d2a45d"; g.fill();
    g.shadowBlur = 0; g.shadowOffsetY = 0;
    g.fillStyle = "#542070"; g.font = "700 210px Georgia"; g.fillText("CRAFERS", 1280, 225);
    g.fillStyle = "#bd8d42"; g.font = "600 112px Arial"; g.fillText("M A R K E T", 1280, 425);
    g.restore();
  });
  bagBrand.anisotropy = 16;
  bagBrand.minFilter = THREE.LinearMipmapLinearFilter;
  bagBrand.magFilter = THREE.LinearFilter;
  const bagLogoMat = basic({map: bagBrand, transparent: true, depthWrite: false, side: THREE.DoubleSide});
  const bagLogoGeo = new THREE.PlaneGeometry(.255, .128);
  const bagDepthMat = basic({map: bagBrand, color: 0xb98a45, alphaTest: .35});
  for (let i = 0; i < 4; i++) batch.add(bagDepthMat, bagLogoGeo.clone(), at(bagX + .0012, bagBase + .234, bagFront + .0065 + i * .001), {cast: false});
  batch.add(bagLogoMat, bagLogoGeo, at(bagX, bagBase + .235, bagFront + .0105), {cast: false});
  for (const s of [-1, 1]) box(mat.bagInside, .002, bagH - .03, .004, bagX + s * (bagW / 2 + (s < 0 ? .012 : .0065)), bagBase + bagH / 2, bagZ, {cast: false});
  // Nozik oltin kontur — logotipni tartibli ajratadi, katta panel bilan to'smaydi.
  for (const y of [bagBase + .304, bagBase + .166]) {
    box(mat.brass, .27, .003, .004, bagX, y, bagFront + .012, {cast: false});
  }
  for (const xSide of [-1, 1]) box(mat.brass, .003, .138, .004, bagX + xSide * .135, bagBase + .235, bagFront + .012, {cast: false});
  // Ikki dona ixcham, o'ralgan oltin arqon tutqich.
  for (const zSide of [-1, 1]) {
    const z = bagZ + zSide * .055;
    const points = [
      new THREE.Vector3(bagX - .078, bagTop - .008, z),
      new THREE.Vector3(bagX - .084, bagTop + .075, z),
      new THREE.Vector3(bagX - .045, bagTop + .125, z),
      new THREE.Vector3(bagX + .045, bagTop + .125, z),
      new THREE.Vector3(bagX + .084, bagTop + .075, z),
      new THREE.Vector3(bagX + .078, bagTop - .008, z)
    ];
    const ropeCurve = new THREE.CatmullRomCurve3(points);
    batch.add(mat.bagRope, new THREE.TubeGeometry(ropeCurve, 28, .007, 8, false), new THREE.Matrix4(), {cast: false});
    const frames = ropeCurve.computeFrenetFrames(28, false);
    for (let strand = 0; strand < 3; strand++) {
      const strandPoints = [];
      for (let j = 0; j <= 28; j++) {
        const t = j / 28, angle = t * Math.PI * 2 * 4 + strand * Math.PI * 2 / 3;
        const center = ropeCurve.getPointAt(t);
        center.addScaledVector(frames.normals[j], Math.cos(angle) * .0052);
        center.addScaledVector(frames.binormals[j], Math.sin(angle) * .0052);
        strandPoints.push(center);
      }
      batch.add(strand % 2 ? mat.brass : mat.bagRope, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(strandPoints), 48, .0017, 4, false), new THREE.Matrix4(), {cast: false});
    }
    for (const xEnd of [-1, 1]) {
      const ring = new THREE.TorusGeometry(.012, .0028, 6, 14);
      batch.add(mat.brass, ring, at(bagX + xEnd * .078, bagTop - .004, z), {cast: false});
    }
  }
  box(mat.oak, 3.6, 2.5, .06, cx, 1.25, cz - 1.9); box(mat.brass, 3.6, .02, .07, cx, 2.51, cz - 1.9);
  const sign2 = new THREE.Mesh(new THREE.PlaneGeometry(1.7, .476), basic({map: logo, color: 0x5a2378, transparent: true, depthWrite: false}));
  sign2.position.set(cx, 1.85, cz - 1.865); scene.add(sign2);
  const sign3 = sign2.clone(); sign3.rotation.y = Math.PI; sign3.position.z = cz - 1.935; scene.add(sign3);
  block(cx - 1.68, cx + 1.68, cz - .44, cz + .44, 1.05); block(cx - 1.8, cx + 1.8, cz - 1.95, cz - 1.85, 2.5);
  shade(4.2, 1.7, cx, cz); shade(4.2, .8, cx, cz - 1.9);
  for (const dx of [-1, 0, 1]) pendant(cx + dx, cz, 2.5);
  for (const z of [-3.4, 3.2]) pendant(0, z, 3.35, 1.7);

  function pendant(x, z, y, s = 1) {
    batch.add(mat.brass, new THREE.CylinderGeometry(.008, .008, H - .3 - y, 6), at(x, (H - .3 + y) / 2, z), {cast: false});
    batch.add(mat.plum, new THREE.CylinderGeometry(.05 * s, .2 * s, .2 * s, 32, 1, true), at(x, y, z), {cast: false});
    batch.add(mat.brass, new THREE.TorusGeometry(.2 * s, .007, 8, 40).rotateX(Math.PI / 2), at(x, y - .1 * s, z), {cast: false});
    batch.add(mat.lamp, new THREE.SphereGeometry(.075 * s, 18, 12), at(x, y - .05 * s, z), {cast: false});
  }

  /* Kirish: vitrina, eshik, savatlar, o'simliklar */
  // Ikki tabaqali shisha eshik: ramka va uzun latun tutqichlar.
  for (const s of [-1, 1]) {
    for (const x of [.035, 1.3]) box(mat.steel, .055, 2.55, .05, s * x, 1.3, ROOM.maxZ - .1, {cast: false});
    for (const y of [.09, 2.56]) box(mat.steel, 1.32, .09, .05, s * .667, y, ROOM.maxZ - .1, {cast: false});
    batch.add(mat.brass, new THREE.CylinderGeometry(.022, .022, .8, 16), at(s * .17, 1.15, ROOM.maxZ - .18), {cast: false});
    for (const y of [.82, 1.48]) box(mat.brass, .025, .025, .08, s * .17, y, ROOM.maxZ - .14, {cast: false});
  }
  box(mat.plumDeep, 3.2, .62, .06, 0, 3.25, ROOM.maxZ - .14, {cast: false});
  logo3d(2, 0, 3.25, ROOM.maxZ - .18, Math.PI);
  // Xarid aravachalari: sim to'rli savat, tutqich va g'ildiraklar.
  function trolley(x, z) {
    for (let i = 0; i <= 6; i++) for (const s of [-1, 1]) {
      box(mat.brass, .012, .34, .012, x + s * .24, .74, z - .33 + i * .11, {cast: false});
      box(mat.brass, .012, .34, .012, x - .24 + i * .08, .74, z + s * .33, {cast: false});
    }
    for (const y of [.57, .74, .92]) for (const s of [-1, 1]) {
      box(mat.steel, .018, .018, .68, x + s * .24, y, z); box(mat.steel, .5, .018, .018, x, y, z + s * .33);
    }
    for (let i = 0; i <= 6; i++) box(mat.steel, .012, .012, .66, x - .24 + i * .08, .57, z, {cast: false});
    box(mat.plum, .56, .045, .045, x, 1.04, z + .42);
    for (const s of [-1, 1]) {
      box(mat.steel, .018, .018, .14, x + s * .24, 1.0, z + .38);
      for (const t of [-1, 1]) {
        box(mat.steel, .022, .48, .022, x + s * .21, .33, z + t * .28);
        batch.add(mat.belt, new THREE.CylinderGeometry(.07, .07, .045, 18).rotateZ(Math.PI / 2), at(x + s * .21, .07, z + t * .28));
      }
    }
    block(x - .3, x + .3, z - .38, z + .46, 1); shade(.8, 1, x, z);
  }
  for (const x of [-4.6, -5.4, -6.2]) trolley(x, 10.5);
  batch.add(mat.street, new THREE.PlaneGeometry(W + 6, H + 1.5), at(0, H / 2, ROOM.maxZ + 1.6, Math.PI), {cast: false});
  for (let x = -11; x <= 11; x += 2.2) box(mat.steel, .07, H, .1, x, H / 2, ROOM.maxZ, {cast: false});
  for (const y of [.05, 2.6, H - .05]) box(mat.steel, W, .08, .1, 0, y, ROOM.maxZ, {cast: false});
  batch.add(mat.glass, new THREE.PlaneGeometry(W, H), at(0, H / 2, ROOM.maxZ - .02, Math.PI), {cast: false});

  // CRAFERS kirish portali: markaziy eshikni binafsha ramka va latun kontur bilan ajratish.
  for (const x of [-1.42, 1.42]) {
    box(mat.plum, .16, 2.72, .16, x, 1.36, ROOM.maxZ - .13, {cast: false});
    box(mat.brass, .025, 2.58, .018, x + (x < 0 ? .09 : -.09), 1.34, ROOM.maxZ - .22, {cast: false});
    box(mat.brass, .19, .025, .19, x, 2.73, ROOM.maxZ - .13, {cast: false});
  }
  box(mat.plumDeep, 2.98, .16, .16, 0, 2.72, ROOM.maxZ - .13, {cast: false});
  box(mat.brass, 2.82, .018, .018, 0, 2.63, ROOM.maxZ - .225, {cast: false});
  box(mat.plumDeep, 3.4, .012, 1.5, 0, .006, ROOM.maxZ - 1.1, {cast: false});
  for (let i = 0; i < 6; i++) {
    const y = .12 + i * .085;
    for (const s of [-1, 1]) { box(mat.plum, .46, .07, .012, -3.4, y, 10.6 + s * .15); box(mat.plum, .012, .07, .3, -3.4 + s * .23, y, 10.6); }
  }
  block(-3.65, -3.15, 10.4, 10.8, .7); shade(.8, .6, -3.4, 10.6);
  const leaves = rng(77);
  for (const [x, z] of [[-10.2, 7], [-10.2, 10.8], [10.2, 10.8], [10.2, 3.6], [-5.2, -11.3], [5.2, -11.3]]) {
    batch.add(mat.pot, new THREE.CylinderGeometry(.27, .2, .5, 28), at(x, .25, z));
    for (let i = 0; i < 34; i++) {
      const len = .55 + leaves() * .75, g = new THREE.PlaneGeometry(.1, len, 2, 5).translate(0, len / 2, 0), p = g.attributes.position;
      for (let k = 0; k < p.count; k++) {
        const v = p.getY(k) / len, wd = Math.max(0, Math.sin(Math.min(1, Math.max(0, v)) * Math.PI)) ** .7;
        p.setX(k, p.getX(k) * (wd + .06)); p.setZ(k, v * v * len * .55 + Math.abs(p.getX(k)) * .3);
      }
      g.rotateX(.1 + leaves() * .35).rotateY(leaves() * 6.28).computeVertexNormals();
      batch.add(mat.leaf, g, at(x, .46, z));
    }
    block(x - .28, x + .28, z - .28, z + .28, .5); shade(1, 1, x, z);
  }

  batch.flush(scene);
  const headerMesh = headers.mesh(std({roughness: .48, envMapIntensity: .7}));
  const ticketMesh = tickets.mesh(std({roughness: .7}));
  for (const m of [headerMesh, ticketMesh]) { m.receiveShadow = true; m.matrixAutoUpdate = false; scene.add(m); }

  /* Qadoqlar: SKU boshiga bitta InstancedMesh */
  const packMaterials = atlasTextures.map(packMaterial), stock = [];
  for (const p of products) {
    const list = placed.get(p.id);
    if (!list.length) continue;
    const mesh = new THREE.InstancedMesh(packGeometry(p.display, catalog), packMaterials[p.display.atlas], list.length);
    list.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.computeBoundingSphere(); mesh.matrixAutoUpdate = false;
    mesh.userData.product = p;
    scene.add(mesh); stock.push(mesh);
  }

  /* Yorug'lik: bitta soyali asosiy manba + shift bo'ylab yumshoq, soyasiz LED yoritish. */
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd9d6d6, .82));
  const key = new THREE.DirectionalLight(0xfffaf3, 1.65);
  key.position.set(3.5, 15, 7); key.target.position.set(0, 0, -.5);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, {left: -13, right: 13, top: 14, bottom: -14, near: 1, far: 26});
  key.shadow.bias = -.0008; key.shadow.normalBias = .045; key.shadow.radius = 5;
  scene.add(key, key.target);

  // Shiftdagi mavjud chiziqli chiroqlarga mos 6 ta real yorug'lik manbai.
  // Qo'shimcha soyalar yo'q: GPU xarajati va soya artefaktlari cheklanadi.
  const light = matchMedia("(pointer: coarse)").matches;
  for (const x of [-3.6, 3.6]) for (const z of light ? [-5, 5] : [-7, 0, 7]) {
    const fill = new THREE.PointLight(0xffead5, light ? 19 : 13, light ? 11 : 9.5, 2);
    fill.position.set(x, H - .42, z);
    scene.add(fill);
  }

  return {products, stock, colliders, occluders, places, packMaterials, facings: stock.reduce((n, m) => n + m.count, 0)};
}

/** Tayyor do'kondan muhit xaritasi: aks va yorug'lik haqiqiy interyerdan olinadi. */
export function bakeEnvironment(renderer, scene) {
  const target = new THREE.WebGLCubeRenderTarget(256, {type: THREE.HalfFloatType});
  const cube = new THREE.CubeCamera(.1, 60, target), pmrem = new THREE.PMREMGenerator(renderer);
  cube.position.set(0, 1.7, 0);
  cube.update(renderer, scene);
  const env = pmrem.fromCubemap(target.texture);
  scene.environment?.dispose?.();
  scene.environment = env.texture;
  target.dispose(); pmrem.dispose();
}
