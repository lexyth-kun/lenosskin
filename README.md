# lenosskin.biz.id — Lenos Skin Clinic & Skincare

Microsite 3D interaktif **Lenos Skin Clinic** (Kalideres, Jakarta Barat) untuk katalog treatment (facial, laser, peeling, skin booster), rangkaian **Lenos Skincare**, dan reservasi via WhatsApp.

## Stack
Vite 8 · three.js (WebGL) · GSAP ScrollTrigger · Lenis · font self-host (Cormorant Garamond + Plus Jakarta Sans via `@fontsource-variable`).

## Perintah
```bash
npm install
npm run dev       # http://localhost:4181
npm run build     # -> dist/ statis
npm run preview   # pratinjau dist di port 4181
```

## Deploy Cloudflare Pages
- **Production branch:** `main`
- **Build command:** `npm run build`
- **Build output directory:** `dist`
- **Node version:** `22` (otomatis dibaca dari `.node-version`)
- **Domain:** `lenosskin.biz.id`

`public/_headers` (aturan cache aset `/static/` immutable & header keamanan), `public/robots.txt`, `public/sitemap.xml`, `public/og-image.jpg`, `public/preview.png`, dan `404.html` ikut tersalin otomatis ke `dist/` saat build.

## Struktur
- `src/stage/` — panggung WebGL 3D (botol serum, pedestal, kamera scroll)
- `src/story.js` — koreografi scroll GSAP ScrollTrigger
- `src/content.js` — data layanan klinik, promo, dan produk Lenos Skincare
- `src/ui.js` — interaksi katalog, filter, dan CTA reservasi WhatsApp
- `src/modelLoader.js` — loader model `.glb` opsional
