// Savat holati: SKU + og'irlik bo'yicha bitta qator. Interfeysdan mustaqil.
const KEY = "crafers-market:cart:v1";
export const MAX_QTY = 99;
const lineId = (id, weight) => `${id}|${weight ?? ""}`;

export class Cart extends EventTarget {
  #lines = new Map();

  constructor(products, storage = safeStorage()) {
    super();
    this.products = products;
    this.storage = storage;
    try {
      for (const {id, weight, qty} of JSON.parse(storage?.getItem(KEY) || "[]")) {
        const p = products.get(id), n = Math.floor(Number(qty));
        // Katalogdan olib tashlangan SKU yoki o'zgargan og'irlik savatda qolmasin.
        if (p && n > 0 && (p.weights.length ? p.weights.includes(weight) : weight == null))
          this.#lines.set(lineId(id, weight), {id, weight: weight ?? null, qty: Math.min(n, MAX_QTY)});
      }
    } catch { /* buzilgan yozuv — bo'sh savatdan boshlaymiz */ }
  }

  get lines() { return [...this.#lines.values()].map(l => ({...l, product: this.products.get(l.id)})); }
  get count() { return this.lines.reduce((n, l) => n + l.qty, 0); }

  /** Narxi noma'lum mahsulot bo'lsa `known:false` — soxta jami ko'rsatilmaydi. */
  get total() {
    const lines = this.lines;
    return {
      known: lines.length > 0 && lines.every(l => l.product.price != null),
      sum: lines.reduce((s, l) => s + (l.product.price ?? 0) * l.qty, 0)
    };
  }

  quantity(id, weight = null) { return this.#lines.get(lineId(id, weight))?.qty ?? 0; }
  add(id, weight = null, qty = 1) { this.set(id, weight, this.quantity(id, weight) + qty); }

  set(id, weight, qty) {
    if (!this.products.has(id)) return;
    const n = Math.min(MAX_QTY, Math.max(0, Math.floor(qty) || 0)), key = lineId(id, weight);
    if (n) this.#lines.set(key, {id, weight: weight ?? null, qty: n}); else this.#lines.delete(key);
    this.#changed();
  }

  clear() { this.#lines.clear(); this.#changed(); }

  #changed() {
    try { this.storage?.setItem(KEY, JSON.stringify([...this.#lines.values()])); } catch { /* xotira yopiq */ }
    this.dispatchEvent(new Event("change"));
  }
}

function safeStorage() { try { return window.localStorage; } catch { return null; } }

/** Menejerga yuboriladigan matn. Narx yoki jami o'ylab topilmaydi. */
export function requestText(lines, {name = "", phone = ""} = {}) {
  const rows = lines.map((l, i) =>
    `${i + 1}. ${l.product.brand} — ${l.product.name}${l.weight ? `, ${l.weight}` : ""} × ${l.qty}` +
    (l.product.article ? ` (artikul ${l.product.article})` : ""));
  const text = ["Assalomu alaykum! Quyidagi mahsulotlar narxi va mavjudligini bilmoqchiman:", "", ...rows];
  if (name || phone) text.push("");
  if (name) text.push(`Ism: ${name}`);
  if (phone) text.push(`Telefon: ${phone}`);
  return text.join("\n");
}
