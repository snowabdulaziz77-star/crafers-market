// Procedural concept packaging. Origin is bottom centre, front faces +Z.
// Sizes are scene units (metres), enlarged for display: replace with measured SKU data.
import * as THREE from "three";

export const SIZES = {
  bar:      {width:.20, height:.42, depth:.06},
  pouch:    {width:.30, height:.40, depth:.16},
  carton:   {width:.27, height:.40, depth:.13},
  cylinder: {width:.22, height:.36, depth:.22} // width is the diameter
};
const cache = new Map();
const memo = (key, make) => cache.get(key) || cache.set(key, make()).get(key);

const solid = (color, roughness, metalness=0) => memo(`m${color}|${roughness}|${metalness}`,
  () => new THREE.MeshStandardMaterial({color, roughness, metalness, side:THREE.DoubleSide}));

function label(name, color, accent, aspect) {
  return memo(`l${name}|${color}|${accent}|${aspect.toFixed(2)}`, () => {
    const c = document.createElement("canvas"); c.height = 256; c.width = Math.round(256*aspect);
    const g = c.getContext("2d"), mid = c.width/2, max = Math.min(c.width*.9, 240);
    g.fillStyle = color; g.fillRect(0,0,c.width,256);
    g.fillStyle = accent; g.fillRect(0,46,c.width,8); g.fillRect(0,176,c.width,8);
    g.fillStyle = "#fff"; g.textAlign = "center";
    g.font = "bold 34px Arial"; g.fillText(name, mid, 128, max);
    g.font = "bold 22px Arial"; g.fillText("CONCEPT MODEL", mid, 222, max);
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
    return new THREE.MeshStandardMaterial({map, roughness:.42});
  });
}

// Box with rounded corners and bevelled edges, centred on the origin.
function rounded(w, h, d, r, b) {
  return memo(`r${w}|${h}|${d}|${r}`, () => {
    const x = w/2-b, y = h/2-b, s = new THREE.Shape();
    s.moveTo(-x+r,-y); s.lineTo(x-r,-y); s.quadraticCurveTo(x,-y,x,-y+r);
    s.lineTo(x,y-r); s.quadraticCurveTo(x,y,x-r,y);
    s.lineTo(-x+r,y); s.quadraticCurveTo(-x,y,-x,y-r);
    s.lineTo(-x,-y+r); s.quadraticCurveTo(-x,-y,-x+r,-y);
    const geo = new THREE.ExtrudeGeometry(s, {depth:d-2*b, bevelThickness:b, bevelSize:b, bevelSegments:2, curveSegments:4});
    return geo.translate(0,0,-(d-2*b)/2);
  });
}

// Flat crimped seal with a zigzag outer edge, pointing up.
function crimp(w, h) {
  return memo(`c${w}|${h}`, () => {
    const s = new THREE.Shape(), teeth = 10;
    s.moveTo(-w/2,0); s.lineTo(w/2,0);
    for (let i=0;i<=teeth*2;i++) s.lineTo(w/2-i*w/(teeth*2), i%2 ? h : h*.75);
    return new THREE.ShapeGeometry(s);
  });
}

function add(group, geometry, material, x=0, y=0, z=0) {
  const m = new THREE.Mesh(geometry, material); m.position.set(x,y,z); m.receiveShadow = true;
  group.add(m); return m;
}
const plane = (w,h) => memo(`p${w}|${h}`, () => new THREE.PlaneGeometry(w,h));

function seals(group, w, height, seal, material) {
  add(group, crimp(w,seal), material, 0, height-seal);
  add(group, crimp(w,seal), material, 0, seal).rotation.z = Math.PI;
}

const builders = {
  bar(g, {width:w,height:h,depth:d}, o) {
    const seal = h*.08, body = h-2*seal;
    add(g, rounded(w,body,d,.015,.008), solid(o.color,.35,.15), 0, h/2);
    add(g, plane(w*.86,body*.86), label(o.name,o.color,o.accent,w/body), 0, h/2, d/2+.001);
    seals(g, w, h, seal, solid(o.accent,.3,.6)); // folded foil ends
  },
  pouch(g, {width:w,height:h,depth:d}, o) {
    const seal = h*.07, body = h-2*seal;
    // Thickness swells in the middle and pinches to the seals.
    const puff = geo => {
      const p = geo.attributes.position;
      for (let i=0;i<p.count;i++) {
        const u = p.getX(i)/(w/2), v = p.getY(i)/(body/2);
        p.setZ(i, p.getZ(i) * (.04+.96*Math.sqrt(Math.max(0,1-v*v))) * (1-.45*u*u));
      }
      geo.computeVertexNormals(); return geo;
    };
    add(g, memo(`pb${w}|${h}|${d}`, () => puff(new THREE.BoxGeometry(w,body,d,10,14,2))), solid(o.color,.38,.1), 0, h/2);
    add(g, memo(`pl${w}|${h}|${d}`, () => puff(new THREE.PlaneGeometry(w*.92,body*.8,10,14).translate(0,0,d/2+.004))),
      label(o.name,o.color,o.accent,w/body), 0, h/2);
    seals(g, w, h, seal, solid(o.accent,.45,.2));
  },
  carton(g, {width:w,height:h,depth:d}, o) {
    add(g, rounded(w,h,d,.004,.004), solid(o.color,.75), 0, h/2);
    add(g, plane(w*.92,h*.92), label(o.name,o.color,o.accent,w/h), 0, h/2, d/2+.001);
    const fold = solid(o.accent,.7);
    add(g, plane(w*.94,.006), fold, 0, h*.965, d/2+.002);           // front flap fold
    add(g, plane(w*.94,.006), fold, 0, h+.001, 0).rotation.x = -Math.PI/2; // top flap seam
  },
  cylinder(g, {width:w,height:h}, o) {
    const r = w/2, lid = h*.09, body = h-lid;
    add(g, memo(`cb${w}|${h}`, () => new THREE.CylinderGeometry(r*.96,r*.96,body,28)), solid(o.color,.4,.25), 0, body/2);
    add(g, memo(`cl${w}|${h}`, () => new THREE.CylinderGeometry(r,r,lid,28)), solid(o.accent,.3,.5), 0, body+lid/2);
    add(g, memo(`cw${w}|${h}`, () => new THREE.CylinderGeometry(r*.97,r*.97,body*.8,28,1,true,Math.PI)),
      label(o.name,o.color,o.accent,Math.PI*w/(body*.8)), 0, body/2);
  }
};

export function createPackage(type, {name="", color="#5b4038", accent="#d7b36d", size}={}) {
  const group = new THREE.Group();
  builders[type](group, {...SIZES[type], ...size}, {name,color,accent});
  group.userData.packageType = type;
  return group;
}
