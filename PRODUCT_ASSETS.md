# CRAFERS MARKET — mahsulot assetlari bo‘yicha qo‘llanma

## Hozirgi katalog holati
`data/catalog.json` CRAFERS rasmiy ochiq mahsulot sahifasida ko‘rsatilgan 26 ta mahsulot oilasini indekslaydi. Bu 120+ alohida SKU to‘liq ro‘yxati degani emas. Har bir o‘lcham, ta’m, qadoq varianti va shtrix-kod ichki master-katalog bilan tekshirilishi kerak.

## Mahsulot rasmlarini tayyorlash
Har bir SKU uchun imkon qadar quyidagilar kerak:
- qadoqning old tomondan to‘g‘ri olingan, tiniq rasmi;
- orqa tomoni (ma'lumot va barcode tekshiruvi uchun);
- yon tomoni (3D qadoq geometriyasi uchun);
- agar mavjud bo‘lsa, ishlab chiqaruvchi bergan original PNG/WebP yoki packshot.

Tavsiya etilgan format: WebP yoki PNG, uzun tomoni kamida 1600 px, qadoq chetlari kesilmagan, fon imkon qadar toza. Bir xil SKU rasmlarini bitta papkada saqlang:
`assets/products/<family-id>/<sku-id>/front.webp`
`assets/products/<family-id>/<sku-id>/back.webp`
`assets/products/<family-id>/<sku-id>/side.webp`

## Muhim aniqlik qoidalari
- AI chizgan qadoqni original mahsulot deb ko‘rsatmaymiz.
- Qadoqdagi yozuv, logotip, rang va gramajni taxmin qilib to‘ldirmaymiz.
- Narx, mavjudlik, SKU va barcode faqat tasdiqlangan ma'lumotdan olinadi.
- Rasmiy tasdiqlangan packshot bo‘lsa, aynan shu rasm 3D qadoqning teksturasi sifatida ishlatiladi.
- Olma kabi tabiiy mahsulotlar uchun qadoq teksturasi emas, alohida realistik 3D model va tabiiy material ishlatiladi.

## Keyingi ish
Kompaniyaning ichki mahsulot katalogi (Excel/PDF) va tasdiqlangan packshot rasmlarini shu papka tuzilmasiga moslab qo‘shish. Shundan keyin 120+ SKU ni to‘liq katalogga kiritib, do‘kon javonlariga joylashtirish.
