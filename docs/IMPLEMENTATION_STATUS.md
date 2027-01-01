# CRAFERS MARKET: joriy holat

Oxirgi yangilanish: 2027-01-01.

## Fayllar

| Fayl | Vazifasi |
| --- | --- |
| `index.html`, `style.css` | Sahifa tuzilishi va ko'rinishi |
| `game.js` | Sahna, yurish, mahsulotni tanlash va qo'lga olish |
| `store.js` | Do'kon interyeri, javonlar, planogramma, yorug'lik |
| `packaging.js` | Rasmiy packshotdan hajmli qadoq yasash |
| `nav.js` | To'qnashuv va yo'l topish |
| `cart.js` | Savat holati, saqlash, so'rov matni |
| `ui.js` | Katalog, mahsulot oynasi, savat |
| `data/catalog.json` | 26 brend, 101 SKU (schemaVersion 3) |
| `assets/products/` | Har bir SKU'ning old rasmi (WebP, shaffof fon) |
| `assets/atlas/` | 3D uchun yig'ilgan teksturalar |

## Ishlaydi

- Javondagi har bir qadoq haqiqiy SKU: bosiladi, aylantiriladi, savatga qo'shiladi.
- WASD, polni bosib yurish, bo'lim tugmalari, mobil joystik, `V` bilan erkin nazar.
- Katalogdagi "Javonda ko'rish" foydalanuvchini mahsulot oldiga olib boradi.
- Savat SKU va og'irlik bo'yicha yuritiladi, brauzerda saqlanadi.
- Narx so'rovi matni: xat ilovasida ochish, nusxalash, qo'ng'iroq.
- WebGL ishlamasa katalog va savat baribir ishlaydi.

## Ma'lumot manbasi

Nom, og'irlik, yaroqlilik muddati, artikul va rasmlar crafers.uz/uz/products sahifasidan olingan.
Narx, shtrix-kod va qoldiq saytda yo'q, shuning uchun `null`. Narx kiritish uchun `data/catalog.json` ichida
SKU'ning `price` maydoniga so'mdagi sonni yozing: savat jami summani o'zi hisoblaydi.
Barcha SKU narxi ma'lum bo'lmaguncha jami o'rnida "Narxi so'rov bo'yicha" turadi.

`dataNote` maydoni sayt matni va qadoqdagi yozuv mos kelmagan SKU'larni belgilaydi. Ularni kompaniya tasdiqlashi kerak.

`display.size` (metr) ko'rgazma uchun taxminiy o'lcham, o'lchangan ma'lumot emas.

## Kompaniyadan kerak

- Tasdiqlangan narxlar va qoldiq manbasi.
- Qadoqlarning orqa va yon rasmlari, yuqori aniqlikdagi old rasmlar.
- Buyurtma API'si, to'lov va yetkazib berish qoidalari (`docs/COMMERCE_API_CONTRACT.md`).
- Agar muayyan filial aynan takrorlanishi kerak bo'lsa: o'sha filial fotosuratlari va rejasi.
