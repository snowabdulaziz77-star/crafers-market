import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

const sceneRoot = document.querySelector("#scene");
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x171d29);
scene.fog = new THREE.Fog(0x171d29, 19, 48);

const camera = new THREE.PerspectiveCamera(68, innerWidth / innerHeight, 0.1, 100);
camera.position.set(0, 1.65, 8);

const renderer = new THREE.WebGLRenderer({antialias:true, powerPreference:"high-performance"});
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.8));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
sceneRoot.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xc8d8ff, 0x34303a, 2.0));
const keyLight = new THREE.DirectionalLight(0xffe5bd, 3.0);
keyLight.position.set(-7, 12, 8);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048,2048);
scene.add(keyLight);
for (const [x,z] of [[-7,-5],[0,-7],[7,-5],[-7,5],[7,5]]) {
  const light = new THREE.PointLight(0xffd99a, 75, 15, 2);
  light.position.set(x,5.2,z);
  scene.add(light);
}

const mats = {
  floor:new THREE.MeshStandardMaterial({color:0xb5b7ba,roughness:.34,metalness:.06}),
  wall:new THREE.MeshStandardMaterial({color:0x252c3b,roughness:.9}),
  dark:new THREE.MeshStandardMaterial({color:0x141a25,roughness:.7}),
  metal:new THREE.MeshStandardMaterial({color:0x9da6b3,metalness:.72,roughness:.32}),
  shelf:new THREE.MeshStandardMaterial({color:0x343e50,metalness:.25,roughness:.55}),
  gold:new THREE.MeshStandardMaterial({color:0xd5a64f,metalness:.35,roughness:.35}),
  white:new THREE.MeshStandardMaterial({color:0xe9e5dc,roughness:.65})
};

function box(parent, w,h,d, material,x,y,z, cast=true) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);
  mesh.position.set(x,y,z); mesh.castShadow=cast; mesh.receiveShadow=true; parent.add(mesh); return mesh;
}

// Store shell and polished floor.
const floorCanvas=document.createElement("canvas");floorCanvas.width=512;floorCanvas.height=512;
const floorCtx=floorCanvas.getContext("2d");floorCtx.fillStyle="#aaaeb3";floorCtx.fillRect(0,0,512,512);
for(let y=0;y<512;y+=64)for(let x=0;x<512;x+=64){
 floorCtx.fillStyle=((x+y)/64)%2===0?"#b8bbc0":"#aeb2b8";floorCtx.fillRect(x+1,y+1,62,62);
 floorCtx.strokeStyle="rgba(55,62,72,.22)";floorCtx.lineWidth=1;floorCtx.strokeRect(x+.5,y+.5,63,63);
}
const floorTexture=new THREE.CanvasTexture(floorCanvas);floorTexture.colorSpace=THREE.SRGBColorSpace;
floorTexture.wrapS=floorTexture.wrapT=THREE.RepeatWrapping;floorTexture.repeat.set(5,5);
mats.floor.map=floorTexture;mats.floor.needsUpdate=true;
box(scene,34,.35,34,mats.floor,0,-.2,0,false);
box(scene,34,7,.35,mats.wall,0,3.25,-16.9,false);
box(scene,.35,7,34,mats.wall,-17,3.25,0,false);
box(scene,.35,7,34,mats.wall,17,3.25,0,false);
box(scene,34,.22,.35,mats.dark,0,6.7,-16.8,false);
for(let i=-15;i<=15;i+=3) {
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(.025,.006,30),new THREE.MeshBasicMaterial({color:0xb3bac6,transparent:true,opacity:.15}));
  stripe.position.set(i,-.015,0); scene.add(stripe);
}

// Ceiling beams and luminous panels.
for(let z=-14;z<=12;z+=7) {
  box(scene,33,.18,.22,mats.dark,0,6.1,z,false);
  for(let x=-10;x<=10;x+=10) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(3.8,.08,1.5),new THREE.MeshBasicMaterial({color:0xffedcf}));
    panel.position.set(x,6.35,z); scene.add(panel);
    const glow = new THREE.PointLight(0xffe3b5,30,9,2); glow.position.set(x,5.8,z); scene.add(glow);
  }
}

// Ceiling slab and architectural finish details.
box(scene,34,.22,34,mats.dark,0,7.02,0,false);
const trimMat=new THREE.MeshStandardMaterial({color:0x777f8b,metalness:.55,roughness:.38});
for(const z of [-15.9,15.9])box(scene,33,.16,.12,trimMat,0,.18,z,false);
for(const x of [-15.9,15.9])box(scene,.12,.16,31.8,trimMat,x,.18,0,false);
for(let x=-15;x<=15;x+=3)box(scene,.045,4.8,.055,trimMat,x,3.15,-16.68,false);
for(let z=-14;z<=14;z+=3.5){
 box(scene,.055,4.8,.045,trimMat,-16.78,3.15,z,false);
 box(scene,.055,4.8,.045,trimMat,16.78,3.15,z,false);
}
// Entrance portal at the front.
box(scene,7,4.5,.35,mats.dark,0,2.25,16.7,false);
box(scene,5.8,3.6,.18,new THREE.MeshStandardMaterial({color:0x243b4a,metalness:.2,roughness:.2,transparent:true,opacity:.48}),0,1.8,16.48,false);
box(scene,6.2,.12,.28,mats.gold,0,4.15,16.35,false);

// Product label texture: original demo graphics, not official CRAFERS packaging.
function packageMaterial(name, color, accent, subtitle) {
  const canvas=document.createElement("canvas"); canvas.width=256; canvas.height=384;
  const ctx=canvas.getContext("2d");
  ctx.fillStyle=color; ctx.fillRect(0,0,256,384);
  ctx.fillStyle=accent; ctx.fillRect(0,0,256,22); ctx.fillRect(0,352,256,32);
  ctx.fillStyle="rgba(255,255,255,.13)"; ctx.beginPath(); ctx.arc(128,190,86,0,Math.PI*2); ctx.fill();
  ctx.fillStyle="#fff8e8"; ctx.textAlign="center";
  ctx.font="bold 19px Arial"; ctx.fillText("3D CONCEPT",128,74);
  ctx.font="bold 29px Arial"; ctx.fillText(name,128,145);
  ctx.font="17px Arial"; ctx.fillText(subtitle,128,179);
  ctx.font="bold 11px Arial"; ctx.fillText("OFFICIAL PACKSHOT PENDING",128,330);
  const texture=new THREE.CanvasTexture(canvas); texture.colorSpace=THREE.SRGBColorSpace;
  const front=new THREE.MeshPhysicalMaterial({map:texture,roughness:.34,metalness:.02,clearcoat:.82,clearcoatRoughness:.2});
  const side=new THREE.MeshStandardMaterial({color:new THREE.Color(color),roughness:.48,metalness:.03});
  const sealedEdge=new THREE.MeshStandardMaterial({color:new THREE.Color(accent),roughness:.38,metalness:.08});
  return [side,side,sealedEdge,sealedEdge,front,side];
}
const products = [
  {name:"Motivis",detail:"Rasmiy SKU va qadoq rasmi kutilmoqda",price:null,color:"#572e2b",accent:"#d7b36d",subtitle:"PACKSHOT PENDING",x:-8.2,z:-8.2},
  {name:"Crafers cookies",detail:"Rasmiy SKU va qadoq rasmi kutilmoqda",price:null,color:"#8b623c",accent:"#e1c38a",subtitle:"PACKSHOT PENDING",x:-6.7,z:-8.2},
  {name:"Peppy",detail:"Rasmiy SKU va qadoq rasmi kutilmoqda",price:null,color:"#9b3e37",accent:"#e5bd69",subtitle:"PACKSHOT PENDING",x:-5.2,z:-8.2},
  {name:"Вафельный пломбир",detail:"Rasmiy SKU va qadoq rasmi kutilmoqda",price:null,color:"#72563e",accent:"#e9d2a1",subtitle:"PACKSHOT PENDING",x:-8.2,z:-7.2},
  {name:"Choco Break",detail:"Rasmiy SKU va qadoq rasmi kutilmoqda",price:null,color:"#384e70",accent:"#e7b95f",subtitle:"PACKSHOT PENDING",x:-6.7,z:-7.2},
  {name:"Dream wafers",detail:"Rasmiy SKU va qadoq rasmi kutilmoqda",price:null,color:"#574477",accent:"#e8c17a",subtitle:"PACKSHOT PENDING",x:-5.2,z:-7.2},
  {name:"Mimister",detail:"Rasmiy SKU va qadoq rasmi kutilmoqda",price:null,color:"#634039",accent:"#e6c17b",subtitle:"PACKSHOT PENDING",x:5.2,z:-8.2},
  {name:"L'amour",detail:"Rasmiy SKU va qadoq rasmi kutilmoqda",price:null,color:"#8c4054",accent:"#edc5b8",subtitle:"PACKSHOT PENDING",x:6.7,z:-8.2},
  {name:"Krokant",detail:"Rasmiy SKU va qadoq rasmi kutilmoqda",price:null,color:"#8b622b",accent:"#f4d18a",subtitle:"PACKSHOT PENDING",x:8.2,z:-8.2},
  {name:"Strike",detail:"Rasmiy SKU va qadoq rasmi kutilmoqda",price:null,color:"#3d5368",accent:"#f0c87a",subtitle:"PACKSHOT PENDING",x:5.2,z:-7.2},
  {name:"Toffee",detail:"Rasmiy SKU va qadoq rasmi kutilmoqda",price:null,color:"#80542b",accent:"#dcb77c",subtitle:"PACKSHOT PENDING",x:6.7,z:-7.2},
  {name:"Marmeliya",detail:"Rasmiy SKU va qadoq rasmi kutilmoqda",price:null,color:"#78436a",accent:"#eac779",subtitle:"PACKSHOT PENDING",x:8.2,z:-7.2}
];
const productMeshes=[];
const productGroup=new THREE.Group(); scene.add(productGroup);
// Low display gondolas place concept product mockups at believable shelf height.
for(const x of [-6.7,6.7]){
 box(scene,5.0,.16,2.45,mats.shelf,x,.72,-7.7);
 for(const dx of [-2.25,2.25]){
  box(scene,.12,.78,.12,mats.metal,x+dx,.35,-8.65);
  box(scene,.12,.78,.12,mats.metal,x+dx,.35,-6.75);
 }
 box(scene,5.05,.06,.07,mats.gold,x,.84,-8.91);
 box(scene,5.05,.06,.07,mats.gold,x,.84,-6.49);
}
products.forEach((p,i)=>{
  const group=new THREE.Group(); group.position.set(p.x,.67,p.z);
  const width=.62, height=.92, depth=.38;
  const body=new THREE.Mesh(new THREE.BoxGeometry(width,height,depth),packageMaterial(p.name,p.color,p.accent,p.subtitle));
  body.position.y=height/2+.13; body.castShadow=true; body.receiveShadow=true; group.add(body);
  const cap=box(group,width*.92,.08,depth*.94,new THREE.MeshPhysicalMaterial({color:p.accent,roughness:.32,clearcoat:.65}),0,height+.17,0);
  box(group,width*.82,.025,.018,new THREE.MeshStandardMaterial({color:0xf4e6c4,roughness:.4}),0,.22,depth/2+.012,false);
  box(group,width*.82,.025,.018,new THREE.MeshStandardMaterial({color:0xf4e6c4,roughness:.4}),0,height+.02,depth/2+.012,false);
  group.userData.productIndex=i; productGroup.add(group); productMeshes.push(group);
});

// Two long gondola shelves with visible merchandise on the side aisles.
function makeShelf(x,z,rotation=0) {
  const g=new THREE.Group(); g.position.set(x,0,z); g.rotation.y=rotation; scene.add(g);
  for(const side of [-.48,.48]) {
    for(const levelY of [.35,1.3,2.25]){
      box(g,2.82,.075,.96,mats.shelf,0,levelY,side);
      box(g,2.84,.09,.055,mats.metal,0,levelY+.07,side+(side>0?.47:-.47));
      box(g,2.82,.035,.045,mats.gold,0,levelY+.14,side+(side>0?.46:-.46));
    }
    box(g,.10,2.62,.12,mats.metal,-1.35,1.35,side);
    box(g,.10,2.62,.12,mats.metal,1.35,1.35,side);
    for(let x2=-1.12;x2<=1.12;x2+=.56) {
      for(let level=0;level<3;level++) {
        const colors=[0x6d5148,0x506b80,0xb18b51,0x657b66,0x705a78];
        const packMat=new THREE.MeshStandardMaterial({color:colors[(Math.round(x2*10)+level+20)%colors.length],roughness:.58});
        box(g,.31,.42,.26,packMat,x2,.62+level*.95,side+(side>0?-.08:.08));
      }
    }
  }
  box(g,2.9,.1,.18,mats.dark,0,2.72,0);
  box(g,.10,2.65,1.12,mats.metal,-1.42,1.35,0);
  box(g,.10,2.65,1.12,mats.metal,1.42,1.35,0);
  box(g,2.72,.07,.055,mats.gold,0,.28,.58);
  box(g,2.72,.07,.055,mats.gold,0,.28,-.58);
  return g;
}
makeShelf(-2.8,-2.2,0); makeShelf(2.8,-2.2,0);
makeShelf(-11,1.5,Math.PI/2); makeShelf(11,1.5,Math.PI/2);

/* Expanded retail environment: refrigerated wall bays, aisle endcaps and shelf labels. */
const fridgeBody=new THREE.MeshStandardMaterial({color:0x202a34,metalness:.48,roughness:.34});
const fridgeGlass=new THREE.MeshPhysicalMaterial({color:0x9fc7d5,metalness:.08,roughness:.12,transparent:true,opacity:.19,transmission:.18});
const fridgeLight=new THREE.MeshBasicMaterial({color:0xdaf4ff});
const fridgeGoods=[0x9a4d42,0x497c91,0x8c7448,0x60836a,0x7d648e,0xb18a62];
for(const side of [-1,1]){
  const x=side*15.55;
  for(let bay=0;bay<4;bay++){
    const z=-10.2+bay*2.35;
    box(scene,1.05,2.85,2.15,fridgeBody,x,1.48,z,false);
    box(scene,.035,2.55,1.95,fridgeGlass,x-side*.54,1.5,z,false);
    box(scene,.08,2.62,.055,trimMat,x-side*.60,1.5,z-1.03,false);
    box(scene,.08,2.62,.055,trimMat,x-side*.60,1.5,z+1.03,false);
    for(let level=0;level<4;level++){
      const y=.48+level*.61;
      box(scene,.78,.045,1.86,mats.metal,x-side*.18,y,z,false);
      for(let item=0;item<5;item++){
        const material=new THREE.MeshStandardMaterial({color:fridgeGoods[(item+level+bay)%fridgeGoods.length],roughness:.38,metalness:.04});
        const pack=box(scene,.22,.38,.25,material,x-side*.22,y+.22,z-.72+item*.36);
        pack.castShadow=false;
      }
    }
    box(scene,1.08,.18,2.18,fridgeLight,x-side*.04,2.94,z,false);
    box(scene,1.1,.055,2.2,mats.gold,x-side*.04,.12,z,false);
  }
}
// Shelf-edge price rails and small neutral label plates (no fabricated prices).
for(const shelfX of [-2.8,2.8]){
  for(const side of [-.48,.48]){
    for(const levelY of [.35,1.3,2.25]){
      box(scene,2.78,.075,.045,mats.white,shelfX,levelY+.10,-2.2+side+(side>0?.48:-.48),false);
    }
  }
}
// More convincing aisle endcaps and overhead aisle markers.
for(const [x,z,label] of [[-5.2,-2.2,"01"],[5.2,-2.2,"02"],[-5.2,4.7,"03"],[5.2,4.7,"04"]]){
  box(scene,.22,2.35,.22,mats.metal,x,1.18,z,false);
  box(scene,1.25,.12,1.05,mats.shelf,x,2.34,z,false);
  box(scene,1.18,.055,.98,mats.gold,x,2.43,z,false);
  const signCanvas=document.createElement("canvas");signCanvas.width=256;signCanvas.height=128;
  const signCtx=signCanvas.getContext("2d");
  signCtx.fillStyle="#172331";signCtx.fillRect(0,0,256,128);
  signCtx.fillStyle="#e6bd70";signCtx.fillRect(0,0,8,128);
  signCtx.fillStyle="#fff4dc";signCtx.font="bold 68px Arial";signCtx.fillText(label,28,88);
  const signTexture=new THREE.CanvasTexture(signCanvas);signTexture.colorSpace=THREE.SRGBColorSpace;
  const signMesh=new THREE.Mesh(new THREE.PlaneGeometry(.72,.36),new THREE.MeshBasicMaterial({map:signTexture}));
  signMesh.position.set(x,2.66,z+.54);scene.add(signMesh);
}

// Category headers above aisles.
function makeSign(text,x,z) {
 const c=document.createElement("canvas");c.width=512;c.height=128;const ctx=c.getContext("2d");
 ctx.fillStyle="#182130";ctx.fillRect(0,0,512,128);ctx.fillStyle="#d9ad61";ctx.fillRect(0,0,8,128);
 ctx.fillStyle="#fff4dc";ctx.font="bold 36px Arial";ctx.fillText(text,34,77);
 const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;
 const m=new THREE.Mesh(new THREE.PlaneGeometry(3.4,.85),new THREE.MeshBasicMaterial({map:tex}));
 m.position.set(x,3.35,z);scene.add(m);
}
makeSign("SHIRINLIKLAR",-8,-5.8);makeSign("CHOCO & WAFER",8,-5.8);makeSign("MARKET ZONE",0,5.5);

// Checkout counter and decor.
box(scene,4,.95,1.25,mats.dark,0,.48,11.5);
box(scene,4.1,.12,1.35,mats.gold,0,1.02,11.5);
// Conveyor belt, scanner glass, payment terminal and cashier display.
box(scene,2.25,.07,.72,new THREE.MeshStandardMaterial({color:0x252a32,metalness:.18,roughness:.42}),-.78,1.12,11.28);
for(const x of [-1.82,.26])box(scene,.07,.12,.78,mats.metal,x,1.16,11.28);
box(scene,.62,.055,.5,new THREE.MeshPhysicalMaterial({color:0x8bc4c7,transparent:true,opacity:.48,roughness:.12,metalness:.12}),.95,1.12,11.18);
box(scene,.58,.12,.42,mats.dark,1.48,1.12,10.98);
box(scene,.12,.52,.12,mats.metal,1.48,1.42,10.98);
box(scene,.58,.38,.08,mats.dark,1.48,1.7,10.98);
const checkoutScreen=new THREE.Mesh(new THREE.PlaneGeometry(.48,.27),new THREE.MeshBasicMaterial({color:0x8ed8bc}));
checkoutScreen.position.set(1.48,1.7,10.925);scene.add(checkoutScreen);
box(scene,.38,.08,.32,mats.dark,-1.85,1.12,11.95);
for(let i=-1;i<=1;i++) {
  const pot=new THREE.Mesh(new THREE.CylinderGeometry(.13,.16,.32,12),new THREE.MeshStandardMaterial({color:0x9b7654}));
  pot.position.set(i*5,.16,13.5);scene.add(pot);
  const plant=new THREE.Mesh(new THREE.SphereGeometry(.3,10,8),new THREE.MeshStandardMaterial({color:0x497b5c}));
  plant.position.set(i*5,.48,13.5);scene.add(plant);
}

// Player movement: pointer-lock mouse look + keyboard.
const player={position:new THREE.Vector3(0,1.65,12.8),yaw:0,pitch:0,started:false};
camera.position.copy(player.position);
const keys={};
const touchMode=window.matchMedia("(pointer: coarse)").matches;
let pointerLocked=false;
let touchLookPointer=null;
let touchMoved=false;
const welcome=document.querySelector("#welcome");
const hint=document.querySelector("#hud-hint");
const crosshair=document.querySelector("#crosshair");
const interaction=document.querySelector("#interaction");
const inspectPanel=document.querySelector("#product-inspect");
const toast=document.querySelector("#toast");
const cartPanel=document.querySelector("#cart-panel");
const cartItems=document.querySelector("#cart-items");
const cart=new Map();

const catalogPanel=document.querySelector("#catalog-panel");
const catalogGrid=document.querySelector("#catalog-grid");
const catalogFilters=document.querySelector("#catalog-filters");
const catalogSearch=document.querySelector("#catalog-search");
let catalogFamilies=[];
let activeCatalogCategory="all";
const categoryLabels={
  all:"Barchasi", chocolate:"Shokolad", cookies:"Pechenye", snacks:"Gazaklar",
  wafer:"Vafli", candy:"Konfetlar", caramel:"Karamel", jelly:"Jele", marshmallow:"Marshmellou"
};
function openCatalog(){
 cartPanel.classList.remove("open");cartPanel.setAttribute("aria-hidden","true");
 catalogPanel.classList.add("open");catalogPanel.setAttribute("aria-hidden","false");
 document.exitPointerLock?.();renderCatalog();
}
function closeCatalog(){
 catalogPanel.classList.remove("open");catalogPanel.setAttribute("aria-hidden","true");
 if(player.started&&!touchMode)renderer.domElement.requestPointerLock?.();
}
document.querySelector("#catalog-open").addEventListener("click",openCatalog);
document.querySelector("#catalog-close").addEventListener("click",closeCatalog);
catalogSearch.addEventListener("input",renderCatalog);
fetch("./data/catalog.json").then(r=>{if(!r.ok)throw new Error("catalog");return r.json()}).then(data=>{
 catalogFamilies=data.families||[];renderCatalog();
}).catch(()=>{
 catalogGrid.innerHTML='<div class="catalog-empty">Katalogni yuklab bo‘lmadi. Sahifani yangilang.</div>';
});
function renderCatalog(){
 if(!catalogGrid)return;
 const categories=["all",...new Set(catalogFamilies.map(f=>f.group))];
 catalogFilters.innerHTML="";
 categories.forEach(category=>{
  const button=document.createElement("button");button.className="catalog-filter"+(activeCatalogCategory===category?" active":"");
  button.textContent=categoryLabels[category]||category;
  button.addEventListener("click",()=>{activeCatalogCategory=category;renderCatalog()});
  catalogFilters.append(button);
 });
 const query=(catalogSearch.value||"").trim().toLocaleLowerCase("uz");
 const filtered=catalogFamilies.filter(f=>{
  const matchesCategory=activeCatalogCategory==="all"||f.group===activeCatalogCategory;
  const matchesQuery=!query||f.name.toLocaleLowerCase("uz").includes(query)||f.category.toLocaleLowerCase("uz").includes(query);
  return matchesCategory&&matchesQuery;
 });
 document.querySelector("#catalog-count").textContent=filtered.length+" ta brend";
 catalogGrid.innerHTML="";
 if(!filtered.length){catalogGrid.innerHTML='<div class="catalog-empty">Bu so‘rov bo‘yicha mahsulot topilmadi.</div>';return}
 filtered.forEach(f=>{
  const card=document.createElement("article");card.className="catalog-card";
  const mark=document.createElement("div");mark.className="catalog-monogram";mark.textContent=f.name.slice(0,2).toLocaleUpperCase("uz");
  const info=document.createElement("div");
  const title=document.createElement("h3");title.textContent=f.name;
  const category=document.createElement("p");category.textContent=f.category;
  const status=document.createElement("small");status.textContent="RASMIY SKU RASMI KUTILMOQDA";
  info.append(title,category,status);card.append(mark,info);catalogGrid.append(card);
 });
}

const raycaster=new THREE.Raycaster();
const center=new THREE.Vector2(0,0);
let focusedProduct=-1,toastTimer;

function startGame(){
 player.started=true;welcome.classList.add("hidden");hint.classList.add("visible");crosshair.classList.add("visible");
 if(!touchMode)renderer.domElement.requestPointerLock?.();
}
document.querySelector("#start-button").addEventListener("click",startGame);
renderer.domElement.addEventListener("click",()=>{if(!player.started||cartPanel.classList.contains("open")||catalogPanel.classList.contains("open"))return;if(touchMode){if(touchMoved){touchMoved=false;return;}updateFocus();openInspect();}else if(!pointerLocked)renderer.domElement.requestPointerLock?.()});
renderer.domElement.addEventListener("pointerdown",e=>{if(touchMode&&e.pointerType==="touch"){touchLookPointer={id:e.pointerId,x:e.clientX,y:e.clientY};touchMoved=false;}});
renderer.domElement.addEventListener("pointermove",e=>{
 if(!touchMode||!touchLookPointer||touchLookPointer.id!==e.pointerId)return;
 const dx=e.clientX-touchLookPointer.x,dy=e.clientY-touchLookPointer.y;
 if(Math.abs(dx)+Math.abs(dy)>3)touchMoved=true;
 player.yaw-=dx*.006;player.pitch=THREE.MathUtils.clamp(player.pitch-dy*.004,-1.1,1.1);
 touchLookPointer.x=e.clientX;touchLookPointer.y=e.clientY;
});
const releaseTouchLook=()=>{touchLookPointer=null;};
renderer.domElement.addEventListener("pointerup",releaseTouchLook);
renderer.domElement.addEventListener("pointercancel",releaseTouchLook);
document.addEventListener("pointerlockchange",()=>{pointerLocked=document.pointerLockElement===renderer.domElement});
document.addEventListener("mousemove",e=>{
 if(!pointerLocked||!player.started)return;
 player.yaw-=e.movementX*.0022;
 player.pitch-=e.movementY*.0018;
 player.pitch=THREE.MathUtils.clamp(player.pitch,-1.15,1.15);
});
document.addEventListener("keydown",e=>{
 keys[e.code]=true;
 if(e.code==="KeyE"&&player.started&&!cartPanel.classList.contains("open")&&!catalogPanel.classList.contains("open"))addFocusedProduct();
 if(e.code==="KeyF"&&player.started&&!cartPanel.classList.contains("open")&&!catalogPanel.classList.contains("open"))openInspect();
 if(e.code==="Escape"&&cartPanel.classList.contains("open"))closeCart();
 if(e.code==="Escape"&&catalogPanel.classList.contains("open"))closeCatalog();
});
document.addEventListener("keyup",e=>keys[e.code]=false);

function money(n){return new Intl.NumberFormat("uz-UZ").format(n)+" so‘m"}
function showToast(message){
 toast.textContent=message;toast.classList.add("show");clearTimeout(toastTimer);
 toastTimer=setTimeout(()=>toast.classList.remove("show"),1900);
}
function addFocusedProduct(){
 if(focusedProduct<0)return;
 const p=products[focusedProduct];cart.set(focusedProduct,(cart.get(focusedProduct)||0)+1);
 renderCart();showToast(p.name+" konsept savatiga qo‘shildi");
}
function openInspect(){
 if(focusedProduct<0)return;
 const p=products[focusedProduct];
 document.querySelector("#inspect-name").textContent=p.name;
 document.querySelector("#inspect-detail").textContent=p.detail;
 inspectPanel.classList.add("open");inspectPanel.setAttribute("aria-hidden","false");
 document.exitPointerLock?.();
}
function closeInspect(){
 inspectPanel.classList.remove("open");inspectPanel.setAttribute("aria-hidden","true");
 if(player.started&&!touchMode)renderer.domElement.requestPointerLock?.();
}
document.querySelector("#inspect-close").addEventListener("click",closeInspect);
document.querySelector("#inspect-add").addEventListener("click",()=>{if(focusedProduct>=0)addFocusedProduct();closeInspect()});

function renderCart(){
 const count=[...cart.values()].reduce((a,b)=>a+b,0);
 document.querySelector("#cart-count").textContent=count;
 const priced=[...cart.entries()].filter(([i])=>products[i].price!=null);
 const total=priced.reduce((sum,[i,q])=>sum+products[i].price*q,0);
 document.querySelector("#cart-total").textContent=priced.length===cart.size?money(total):"Narxlar tasdiqlanmagan";
 if(!count){cartItems.innerHTML='<div class="empty-cart">Hozircha savatingiz bo‘sh.<br><small>Do‘kondan mahsulot tanlang.</small></div>';return}
 cartItems.innerHTML="";
 for(const [i,q] of cart){
  const p=products[i],row=document.createElement("div");row.className="cart-row";
  const swatch=document.createElement("div");swatch.className="cart-swatch";swatch.style.background=p.color;
  const info=document.createElement("div");info.className="cart-product";
  const name=document.createElement("b");name.textContent=p.name;
  const price=document.createElement("small");price.textContent=p.price==null?"Narx tasdiqlanmagan":money(p.price);
  info.append(name,price);
  const controls=document.createElement("div");controls.className="qty-controls";
  const minus=document.createElement("button");minus.textContent="−";minus.setAttribute("aria-label","Kamaytirish");
  const qty=document.createElement("span");qty.textContent=q;
  const plus=document.createElement("button");plus.textContent="+";plus.setAttribute("aria-label","Ko‘paytirish");
  minus.onclick=()=>{const next=(cart.get(i)||0)-1;if(next<=0)cart.delete(i);else cart.set(i,next);renderCart()};
  plus.onclick=()=>{cart.set(i,(cart.get(i)||0)+1);renderCart()};
  controls.append(minus,qty,plus);row.append(swatch,info,controls);cartItems.append(row);
 }
}
function openCart(){catalogPanel.classList.remove("open");catalogPanel.setAttribute("aria-hidden","true");cartPanel.classList.add("open");cartPanel.setAttribute("aria-hidden","false");document.exitPointerLock?.()}
function closeCart(){cartPanel.classList.remove("open");cartPanel.setAttribute("aria-hidden","true");if(player.started)renderer.domElement.requestPointerLock?.()}
document.querySelector("#cart-open").addEventListener("click",openCart);
document.querySelector("#cart-close").addEventListener("click",closeCart);
document.querySelector("#checkout-button").addEventListener("click",()=>showToast("Demo: haqiqiy buyurtma hali ulanmagan."));
renderCart();

const clock=new THREE.Clock();
const direction=new THREE.Vector3();
const forward=new THREE.Vector3();
const right=new THREE.Vector3();
const bounds=15.4;
const collisionBoxes=[
 {minX:-4.55,maxX:-1.05,minZ:-3.35,maxZ:-1.05},
 {minX:1.05,maxX:4.55,minZ:-3.35,maxZ:-1.05},
 {minX:-12.0,maxX:-10.0,minZ:-.1,maxZ:3.1},
 {minX:10.0,maxX:12.0,minZ:-.1,maxZ:3.1},
 {minX:-9.25,maxX:-4.15,minZ:-9.05,maxZ:-6.35},
 {minX:4.15,maxX:9.25,minZ:-9.05,maxZ:-6.35},
 {minX:-2.25,maxX:2.25,minZ:10.75,maxZ:12.3}
];
const playerVelocity=new THREE.Vector3();
function isBlocked(x,z){
 const radius=.38;
 if(x<-16+radius||x>16-radius||z<-16+radius||z>16-radius)return true;
 return collisionBoxes.some(b=>x+radius>b.minX&&x-radius<b.maxX&&z+radius>b.minZ&&z-radius<b.maxZ);
}
function updatePlayer(dt){
 if(!player.started||(!pointerLocked&&!touchMode))return;
 const speed=(keys.ShiftLeft?5.5:3.7);
 forward.set(-Math.sin(player.yaw),0,-Math.cos(player.yaw));
 right.set(Math.cos(player.yaw),0,-Math.sin(player.yaw));
 direction.set(0,0,0);
 if(keys.KeyW||keys.ArrowUp)direction.add(forward);
 if(keys.KeyS||keys.ArrowDown)direction.sub(forward);
 if(keys.KeyD||keys.ArrowRight)direction.add(right);
 if(keys.KeyA||keys.ArrowLeft)direction.sub(right);
 if(direction.lengthSq()>0)direction.normalize().multiplyScalar(speed);
 playerVelocity.lerp(direction,.16);
 const nextX=player.position.x+playerVelocity.x*dt;
 const nextZ=player.position.z+playerVelocity.z*dt;
 if(!isBlocked(nextX,player.position.z))player.position.x=nextX;else playerVelocity.x=0;
 if(!isBlocked(player.position.x,nextZ))player.position.z=nextZ;else playerVelocity.z=0;
 camera.position.copy(player.position);
 camera.rotation.order="YXZ";camera.rotation.y=player.yaw;camera.rotation.x=player.pitch;
}

function updateFocus(){
 if(!player.started||(!pointerLocked&&!touchMode)){interaction.hidden=true;focusedProduct=-1;return}
 raycaster.setFromCamera(center,camera);
 const hits=raycaster.intersectObjects(productMeshes,true);
 let index=-1;
 if(hits.length){
  let obj=hits[0].object;
  while(obj&&obj.userData.productIndex===undefined)obj=obj.parent;
  if(obj&&obj.userData.productIndex!==undefined&&hits[0].distance<3.5)index=obj.userData.productIndex;
 }
 focusedProduct=index;
 if(index>=0){
  const p=products[index];interaction.hidden=false;
  document.querySelector("#interaction-name").textContent=p.name;
  document.querySelector("#interaction-price").textContent=p.price==null?"Narx kutilmoqda":money(p.price);
 }else interaction.hidden=true;
}

// Touch controls use the same movement state as the keyboard.
const touchKeys={forward:"KeyW",back:"KeyS",left:"KeyA",right:"KeyD"};
document.querySelectorAll("[data-move]").forEach(button=>{
 const code=touchKeys[button.dataset.move];
 const down=e=>{e.preventDefault();keys[code]=true};
 const up=e=>{e.preventDefault();keys[code]=false};
 button.addEventListener("pointerdown",down);
 ["pointerup","pointercancel","pointerleave"].forEach(type=>button.addEventListener(type,up));
});
function animate(){
 requestAnimationFrame(animate);
 const dt=Math.min(clock.getDelta(),.04);
 updatePlayer(dt);updateFocus();
 productMeshes.forEach((g,i)=>{g.position.y=.025*Math.sin(clock.elapsedTime*1.6+i*.7)});
 renderer.render(scene,camera);
}
animate();

addEventListener("resize",()=>{
 camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
 renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.8));
});
