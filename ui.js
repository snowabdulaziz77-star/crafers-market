// Interfeys: kirish, katalog, mahsulot oynasi, savat va narx so'rovi.
import {requestText, MAX_QTY} from "./cart.js";

const $ = s => document.querySelector(s);
const PHONE = "+998712077207", EMAIL = "info@crafers.uz";

/** Matnni faqat textContent orqali qo'yadigan kichik yordamchi. */
function el(tag, props = {}, ...children) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null) continue;
    if (k === "class") n.className = v;
    else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
    else if (k in n && !k.startsWith("aria")) n[k] = v;
    else n.setAttribute(k, v);
  }
  n.append(...children.filter(c => c != null));
  return n;
}
const money = n => `${new Intl.NumberFormat("uz-UZ").format(n)} so‘m`;
const priceText = p => p.price == null ? "Narxi so‘rov bo‘yicha" : money(p.price);

export function createUI({products, cart, zones, onEnter, onZone, onShow, onInspect, onInspectEnd, onPanel}) {
  const body = document.body, all = [...products.values()];
  const panels = {catalog: $("#catalog-panel"), cart: $("#cart-panel"), inspect: $("#product-inspect")};
  let open = null, opener = null, has3d = true, current = null, weight = null, qty = 1, filter = "all", toastTimer;
  Object.values(panels).forEach(p => p.inert = true);

  function show(name) {
    if (open === name) return;
    if (open) hide(false);
    opener = document.activeElement;
    onPanel(); hint(null);
    open = name; panels[name].inert = false; panels[name].classList.add("open"); body.dataset.panel = name;
    panels[name].querySelector("[data-autofocus]")?.focus({preventScroll: true});
  }
  function hide(restore = true) {
    if (!open) return;
    const was = open; open = null;
    panels[was].inert = true; panels[was].classList.remove("open"); delete body.dataset.panel;
    if (was === "inspect") { current = null; onInspectEnd(); }
    if (was === "cart") step("list");
    if (restore) (opener?.isConnected && opener !== body ? opener : $("#scene canvas"))?.focus?.({preventScroll: true});
  }
  document.querySelectorAll("[data-close]").forEach(b => b.addEventListener("click", () => hide()));
  addEventListener("keydown", e => { if (e.key === "Escape" && open) hide(); });
  $("#scrim").addEventListener("click", () => hide());

  function toast(text) {
    const t = $("#toast"); t.textContent = text; t.classList.add("show");
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("show"), 2400);
  }
  const art = (p, cls) => el("img", {class: cls, src: p.image, alt: "", loading: "lazy", decoding: "async"});

  function stepper(value, onChange, label) {
    const out = el("output", {}, String(value));
    const set = n => { value = n; out.textContent = n; minus.disabled = n <= min; plus.disabled = n >= MAX_QTY; };
    const min = 1;
    const minus = el("button", {type: "button", "aria-label": `${label}: kamaytirish`, onclick: () => { set(value - 1); onChange(value); }}, "−");
    const plus = el("button", {type: "button", "aria-label": `${label}: ko‘paytirish`, onclick: () => { set(value + 1); onChange(value); }}, "+");
    set(value);
    return el("div", {class: "stepper"}, minus, out, plus);
  }

  /* ---------- hududlar ---------- */
  const dock = $("#zones");
  for (const z of zones) dock.append(el("button", {type: "button", onclick: () => onZone(z.id)}, z.label));

  /* ---------- mahsulot oynasi ---------- */
  function openInspect(id, source = null) {
    const p = products.get(id);
    if (!p) return;
    if (source !== "shelf" && open !== "inspect") hide(false);
    onPanelSafe();
    current = p; weight = p.weights[0] ?? null; qty = 1;
    onInspect(id, source);
    show("inspect"); renderInspect();
  }
  const onPanelSafe = () => hint(null);
  function renderInspect() {
    const p = current, inCart = () => cart.quantity(p.id, weight);
    const add = el("button", {type: "button", class: "btn primary wide", onclick: () => {
      cart.add(p.id, weight, qty); toast(`Savatga qo‘shildi: ${p.brand}, ${qty} ta`); hide();
    }}, "Savatga qo‘shish");
    const note = el("p", {class: "in-cart"});
    const refresh = () => { const n = inCart(); note.textContent = n ? `Savatda allaqachon ${n} ta bor` : ""; };
    const siblings = all.filter(s => s.family === p.family);
    const specs = [["Yaroqlilik muddati", p.shelfLifeMonths && `${p.shelfLifeMonths} oy`], ["Turkum", p.category], ["Artikul", p.article && `${p.brand} ${p.article}`]].filter(r => r[1]);
    $("#inspect-body").replaceChildren(
      has3d ? "" : art(p, "inspect-photo"),
      el("p", {class: "brand-name"}, p.brand), el("h2", {id: "inspect-name"}, p.name), el("p", {class: "price"}, priceText(p)),
      p.weights.length ? el("fieldset", {class: "weights"}, el("legend", {}, "Og‘irligi"), ...p.weights.map(w => el("label", {},
        el("input", {type: "radio", name: "weight", value: w, checked: w === weight, onchange: () => { weight = w; refresh(); }}), el("span", {}, w)))) : "",
      el("div", {class: "buy"}, stepper(qty, n => { qty = n; }, "Soni"), add), note,
      has3d ? el("button", {type: "button", class: "btn light wide", onclick: () => { hide(false); onShow(p.id); }}, "Mahsulotni topish") : "",
      el("dl", {class: "specs"}, ...specs.flatMap(([k, v]) => [el("dt", {}, k), el("dd", {}, v)])),
      siblings.length > 1 ? el("div", {class: "siblings"}, el("h3", {}, `${p.brand} turlari`), el("div", {class: "sibling-row"}, ...siblings.map(s =>
        el("button", {type: "button", title: s.name, "aria-label": s.name, "aria-current": s === p ? "true" : null, onclick: () => openInspect(s.id, "switch")}, art(s))))) : ""
    );
    refresh();
  }
  function quickAdd(id) {
    const p = products.get(id), w = p.weights[0] ?? null;
    cart.add(id, w); toast(`Savatga qo‘shildi: ${p.brand}${w ? `, ${w}` : ""}`);
  }

  /* ---------- katalog ---------- */
  const search = $("#catalog-search"), norm = s => s.toLocaleLowerCase("uz").replace(/[‘’ʻʼ'`]/g, "'");
  const cards = all.map(p => ({p, text: norm(`${p.brand} ${p.name} ${p.category} ${p.family}`), node: el("article", {class: "card"},
    el("button", {type: "button", class: "card-open", "aria-label": `${p.brand}: ${p.name}`, onclick: () => openInspect(p.id)},
      el("span", {class: "card-art"}, art(p)), el("b", {}, p.brand), el("span", {class: "card-name"}, p.name)),
    el("div", {class: "card-foot"}, el("small", {}, p.weights.join(" / ") || "Og‘irligi ko‘rsatilmagan"),
      el("button", {type: "button", class: "card-walk", "aria-label": `${p.brand}, ${p.name}: do‘konda ko‘rsatish`, onclick: () => { hide(false); onShow(p.id); }}, "Mahsulotni topish")))}));
  $("#catalog-grid").append(...cards.map(c => c.node));
  const chips = [{id: "all", label: "Barchasi"}, ...zones, {id: "bars", label: "Batonchiklar"}].map(z => ({z, node: el("button", {type: "button", onclick: () => { filter = z.id; renderCatalog(); }}, z.label)}));
  $("#catalog-filters").append(...chips.map(c => c.node));
  search.addEventListener("input", renderCatalog);
  function renderCatalog() {
    const q = norm(search.value.trim()); let n = 0;
    for (const c of cards) { const ok = (filter === "all" || c.p.zone === filter) && c.text.includes(q); c.node.hidden = !ok; n += ok; }
    for (const c of chips) c.node.setAttribute("aria-pressed", String(c.z.id === filter));
    $("#catalog-count").textContent = `${n} ta mahsulot`; $("#catalog-empty").hidden = n > 0;
  }
  renderCatalog();
  const openCatalog = () => { show("catalog"); };
  $("#catalog-open").addEventListener("click", openCatalog); $("#welcome-catalog").addEventListener("click", openCatalog);

  /* ---------- savat ---------- */
  const form = $("#request-form");
  function step(name) { $("#cart-list").hidden = name !== "list"; form.hidden = name !== "request"; $("#cart-title").textContent = name === "list" ? "Savat" : "Narx so‘rovi"; }
  const draft = () => requestText(cart.lines, {name: form.elements.name.value.trim(), phone: form.elements.phone.value.trim()});
  function renderDraft() {
    const text = draft(); $("#request-text").value = text;
    $("#request-mail").href = `mailto:${EMAIL}?subject=${encodeURIComponent("CRAFERS MARKET: narx so‘rovi")}&body=${encodeURIComponent(text.replace(/\n/g, "\r\n"))}`;
  }
  function renderCart() {
    const lines = cart.lines, count = cart.count, total = cart.total, badge = $("#cart-count");
    badge.textContent = count; badge.hidden = !count; $("#cart-open").setAttribute("aria-label", `Savat, ${count} ta mahsulot`);
    $("#cart-empty").hidden = lines.length > 0; $("#cart-foot").hidden = !lines.length;
    $("#cart-items").replaceChildren(...lines.map(l => el("li", {},
      el("button", {type: "button", class: "line-art", "aria-label": `${l.product.brand}: ko‘rish`, onclick: () => openInspect(l.id)}, art(l.product)),
      el("div", {class: "line-info"}, el("b", {}, l.product.brand), el("span", {}, l.product.name), el("small", {}, [l.weight, priceText(l.product)].filter(Boolean).join(", "))),
      el("div", {class: "line-actions"}, stepper(l.qty, n => cart.set(l.id, l.weight, n), l.product.brand),
        el("button", {type: "button", class: "remove", "aria-label": `${l.product.brand}, ${l.product.name}: olib tashlash`, onclick: () => cart.set(l.id, l.weight, 0)}, "Olib tashlash")))));
    $("#cart-kinds").textContent = `${lines.length} xil mahsulot, ${count} ta`;
    $("#cart-total").textContent = total.known ? money(total.sum) : "Narxi so‘rov bo‘yicha";
    if (!lines.length) step("list");
    if (!form.hidden) renderDraft();
  }
  cart.addEventListener("change", () => {
    // Qayta chizishda fokus yo'qolmasin.
    const label = panels.cart.contains(document.activeElement) ? document.activeElement.getAttribute("aria-label") : null;
    renderCart();
    if (label) ([...panels.cart.querySelectorAll("button")].find(b => b.getAttribute("aria-label") === label && !b.disabled) ?? panels.cart.querySelector("[data-autofocus]")).focus({preventScroll: true});
    const b = $("#cart-open"); b.classList.remove("bump"); void b.offsetWidth; b.classList.add("bump");
  });
  $("#cart-open").addEventListener("click", () => show("cart"));
  $("#checkout-button").addEventListener("click", () => { step("request"); renderDraft(); form.elements.name.focus({preventScroll: true}); });
  $("#request-back").addEventListener("click", () => step("list"));
  form.addEventListener("input", e => { if (e.target.id !== "request-text") renderDraft(); });
  form.addEventListener("submit", e => e.preventDefault());
  $("#request-copy").addEventListener("click", async () => {
    const area = $("#request-text");
    try { await navigator.clipboard.writeText(area.value); } catch { area.select(); if (!document.execCommand("copy")) { toast("Nusxalab bo‘lmadi. Matnni qo‘lda belgilang."); return; } }
    toast("Matn nusxalandi");
  });
  $("#request-mail").addEventListener("click", e => {
    const phone = form.elements.phone, digits = phone.value.replace(/\D/g, "").length;
    if (phone.value.trim() && (digits < 9 || digits > 15)) { e.preventDefault(); phone.focus(); toast("Telefon raqamini to‘liq kiriting, masalan +998 90 123 45 67"); }
  });
  $("#request-call").href = `tel:${PHONE}`;
  renderCart(); step("list");

  /* ---------- do'kon bilan aloqa ---------- */
  const tip = $("#hint");
  function hint(p, x = 0, y = 0) {
    tip.hidden = !p;
    if (!p) return;
    $("#hint-brand").textContent = p.brand; $("#hint-name").textContent = p.name;
    const w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.transform = `translate(${Math.round(Math.min(innerWidth - w - 12, Math.max(12, x + 20)))}px, ${Math.round(Math.min(innerHeight - h - 90, Math.max(80, y - h - 14)))}px)`;
  }
  const startButton = $("#start-button");
  startButton.addEventListener("click", () => onEnter());

  return {
    toast, hint, openInspect, quickAdd, openCart: () => show("cart"), closeInspect: () => { if (open === "inspect") hide(); }, busy: () => open !== null,
    progress: f => { $("#load-bar").style.transform = `scaleX(${f})`; },
    ready() { body.classList.add("ready"); startButton.disabled = false; $("#load-status").textContent = `${all.length} ta mahsulot javonlarda`; },
    no3d() { has3d = false; body.classList.add("ready", "no-3d"); startButton.hidden = true; $("#load-status").textContent = "Bu qurilmada 3D ochilmadi. Katalog va savat odatdagidek ishlaydi."; },
    entered() { body.classList.add("inside"); $("#welcome").inert = true; },
    walking: on => body.classList.toggle("walking", on),
    locked: on => body.classList.toggle("locked", on),
    joystick(onMove) {
      const pad = $("#joystick"), knob = pad.firstElementChild; let id = null;
      const set = (x, y) => { knob.style.transform = `translate(${x * 34}px, ${y * 34}px)`; onMove(x, y); };
      const track = e => { const r = pad.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / 40, y = (e.clientY - r.top - r.height / 2) / 40; const d = Math.hypot(x, y); if (d > 1) { x /= d; y /= d; } set(x, y); };
      pad.addEventListener("pointerdown", e => { id = e.pointerId; pad.setPointerCapture(id); track(e); });
      pad.addEventListener("pointermove", e => { if (e.pointerId === id) track(e); });
      for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) pad.addEventListener(t, e => { if (e.pointerId === id) { id = null; set(0, 0); } });
    }
  };
}
