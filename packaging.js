// CRAFERS qadoqlari: rasmiy packshot + relyef to'ri = hajmli 3D qadoq.
// Origin — pastki markaz, old tomoni +Z. O'lchamlar (metr) ko'rgazma uchun taxminiy.
import * as THREE from "three";

const clamp01 = v => Math.min(1, Math.max(0, v));

/** Katalogdagi `display` ma'lumotidan qadoq geometriyasini yasaydi. */
export function packGeometry(display, {reliefSegments: n, atlasSize}, {back = false} = {}) {
  const [w, h, depth] = display.size, row = n + 1;
  const [ax, ay, aw, ah] = display.rect;
  const pos = new Float32Array(row * row * 3), uv = new Float32Array(row * row * 2), index = [];
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const k = j * row + i, u = i / n, v = j / n;
    const lift = parseInt(display.relief.substr(k * 2, 2), 16) / 255;
    pos[k * 3] = (u - .5) * w;
    pos[k * 3 + 1] = (1 - v) * h;
    pos[k * 3 + 2] = (back ? -1 : 1) * lift * depth / 2;
    uv[k * 2] = (ax + clamp01(u) * aw) / atlasSize;
    uv[k * 2 + 1] = 1 - (ay + clamp01(v) * ah) / atlasSize;
  }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const a = j * row + i, b = a + 1, c = a + row, d = c + 1;
    if (back) index.push(a, b, c, b, d, c); else index.push(a, c, b, b, c, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/** Yaqindan ko'rish uchun aniq relyef: qadoq siluetidan chetgacha masofa hisoblanadi. */
function silhouetteRelief(display, image, n) {
  const c = document.createElement("canvas"), size = n + 1, [x, y, w, h] = display.rect;
  c.width = c.height = size;
  const g = c.getContext("2d", {willReadFrequently: true});
  g.drawImage(image, x, y, w, h, 0, 0, size, size);
  const a = g.getImageData(0, 0, size, size).data, sx = display.size[0] / n, sy = display.size[1] / n;
  const inside = (i, j) => i > 0 && j > 0 && i < n && j < n && a[(j * size + i) * 4 + 3] > 150;
  const edge = [];
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) if (!inside(i, j)) edge.push([i * sx, j * sy]);
  const reach = Math.min(...display.size.slice(0, 2)) * (display.size[2] < .025 ? .07 : .36);
  let out = "";
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    let d = Infinity;
    if (inside(i, j)) for (const [ex, ey] of edge) d = Math.min(d, Math.hypot(ex - i * sx, ey - j * sy)); else d = 0;
    const t = clamp01(d / reach);
    out += Math.round(Math.sqrt(1 - (1 - t) ** 2) * 255).toString(16).padStart(2, "0");
  }
  return out;
}

/** Atlas sahifasi uchun bitta umumiy material: barcha qadoqlar shuni ishlatadi. */
export function packMaterial(map) {
  return new THREE.MeshStandardMaterial({
    map, roughness: .39, metalness: 0, envMapIntensity: .92,
    alphaTest: .5, alphaToCoverage: true
  });
}

/** Qadoqning tekis orqa tomoni: siluet atlasdan, rang qadoqning chetidan. Ikki tomonlama — yon tirqishlarni ham yopadi. */
function backMaterial(map, color) {
  const material = new THREE.MeshStandardMaterial({map, roughness: .44, alphaTest: .5, envMapIntensity: .7, side: THREE.DoubleSide});
  const tint = new THREE.Color(color);
  material.onBeforeCompile = shader => {
    shader.uniforms.backTint = {value: tint};
    shader.fragmentShader = "uniform vec3 backTint;\n" + shader.fragmentShader.replace(
      "#include <map_fragment>",
      "diffuseColor = vec4(backTint, texture2D(map, vMapUv).a);"
    );
  };
  material.customProgramCacheKey = () => "pack-back";
  return material;
}

/** Qo'lga olib ko'rish uchun old va orqa tomoni bor to'liq qadoq. Markazi — origin. */
export function createPack(product, catalog, materials) {
  const group = new THREE.Group(), map = materials[product.display.atlas].map, fine = {...catalog, reliefSegments: 44};
  const d = {...product.display, relief: silhouetteRelief(product.display, map.image, 44)};
  const front = new THREE.Mesh(packGeometry(d, fine), materials[d.atlas]);
  const back = new THREE.Mesh(packGeometry({...d, relief: "00".repeat(d.relief.length / 2)}, fine, {back: true}), backMaterial(map, product.color));
  front.position.y = back.position.y = -d.size[1] / 2;
  group.add(front, back);
  group.userData.dispose = () => { front.geometry.dispose(); back.geometry.dispose(); back.material.dispose(); };
  return group;
}
