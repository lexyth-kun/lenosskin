// Single source for clinic data shown on the page and in the WhatsApp messages.
// Address, hours, product names, prices and actives come from lenosskin.com (read 15 Des 2026).
// Treatment promo prices are not published, so `promoPrice` stays null until the clinic sends them;
// the card then shows "tanya admin" instead of an invented number.

export const CLINIC = {
  name: 'Lenos Skin Clinic',
  waNumber: '6281977722033',
  waDisplay: '+62 819 7772 2033',
  address: 'Ruko CBD Extention Palm Paradise, Blok C1 No. 5, Pegadungan, Kalideres, Jakarta Barat 11830',
  addressShort: 'Kalideres, Jakarta Barat',
  hours: { open: 9, close: 18, label: 'Buka setiap hari, 09.00–18.00 WIB' },
  mapsUrl:
    'https://www.google.com/maps/search/?api=1&query=' +
    encodeURIComponent('Lenos Skin, Ruko CBD Extention Palm Paradise Blok C1 No. 5, Pegadungan, Kalideres, Jakarta Barat'),
  instagram: 'https://www.instagram.com/lenos.skin_id/',
  tiktok: 'https://www.tiktok.com/@lenosaesthetic',
  shopee: 'https://shopee.co.id/shop/1088266683',
  website: 'https://lenosskin.com/',
};

export const PHOTOS = {
  facial: { src: '/assets/photos/facial-treatment-800.webp', w: 800, h: 450 },
  aesthetic: { src: '/assets/photos/aesthetic-treatment-1200.webp', w: 1200, h: 675 },
  analyzer: { src: '/assets/photos/skin-analyzer-760.webp', w: 760, h: 428 },
};

// `photo` is the category picture shown in the desktop hover preview of the treatment list.
export const TREATMENTS = [
  { id: 'deep-cleansing', cat: 'facial', name: 'Deep Cleansing & Facial', desc: 'Membersihkan pori dan sel kulit mati. Cocok sebagai perawatan rutin.', photo: 'facial', promoPrice: null },
  { id: 'nutritional-boost', cat: 'facial', name: 'Nutritional Boost', desc: 'Nutrisi untuk kulit yang terasa kering, kusam, dan lelah.', photo: 'facial', promoPrice: null },
  { id: 'skin-rejuvenation', cat: 'facial', name: 'Skin Rejuvenation', desc: 'Perawatan untuk tekstur dan kekenyalan kulit wajah.', photo: 'facial', promoPrice: null },
  { id: 'pigmentation-therapy', cat: 'laser', name: 'Pigmentation Therapy', desc: 'Laser untuk flek dan noda gelap. Jumlah sesi ditentukan dokter.', photo: 'analyzer', promoPrice: null },
  { id: 'skin-resurfacing', cat: 'laser', name: 'Skin Resurfacing', desc: 'Untuk tekstur kasar dan bekas jerawat yang tidak rata.', photo: 'analyzer', promoPrice: null },
  { id: 'brightening-laser', cat: 'laser', name: 'Brightening Laser', desc: 'Untuk kulit kusam dan warna kulit yang belang.', photo: 'analyzer', promoPrice: null },
  { id: 'chemical-peeling', cat: 'peeling', name: 'Chemical Peeling', desc: 'Pengelupasan terkontrol. Jenis dan kadar peeling dipilih dokter setelah konsultasi.', photo: 'facial', promoPrice: null },
  { id: 'deep-hydration', cat: 'booster', name: 'Deep Hydration', desc: 'Skin booster untuk hidrasi di lapisan kulit yang lebih dalam.', photo: 'aesthetic', promoPrice: null },
  { id: 'texture-improvement', cat: 'booster', name: 'Texture Improvement', desc: 'Membantu memperhalus tekstur dan pori yang tampak besar.', photo: 'aesthetic', promoPrice: null },
  { id: 'luminous-skin', cat: 'booster', name: 'Luminous Skin', desc: 'Untuk kulit yang ingin tampak lebih segar dan berkilau sehat.', photo: 'aesthetic', promoPrice: null },
];

// Prices: lenosskin.com/shop. Products without a listed price show "Tanya harga".
export const PRODUCTS = [
  { id: '01', name: 'Brightening Gel Cleanser', note: '100 ml · Galactomyces, Licorice, Aloe vera', price: 'Rp185.000', img: 'lenos-01-brightening-gel-cleanser.webp', w: 198, h: 640 },
  { id: '02', name: 'Power Acne Cleanser', note: 'Tea tree oil dan salicylic acid untuk kulit berjerawat', price: 'Rp185.000', img: 'lenos-02-acne-cleanser.webp', w: 246, h: 640 },
  { id: '03', name: 'Moist Glo Anti Aging', note: '10 g · krim pelembap', price: null, img: 'lenos-03-moist-glo-anti-aging.webp', w: 560, h: 530 },
  { id: '04', name: 'Power Cream', note: 'Krim wajah Lenos Skincare', price: null, img: 'lenos-04-power-cream.webp', w: 560, h: 542 },
  { id: '05', name: 'Radiance Glow Serum', note: 'Licorice, Nano Peptide, Arbutin, Vitamin C', price: 'Rp280.000', img: 'lenos-05-radiance-glow-serum.webp', w: 244, h: 640 },
  { id: '06', name: 'Power Glow Daily Sunscreen SPF 50', note: 'UVA, UVB, dan blue light · efek tone up', price: 'Rp210.000', img: 'lenos-06-power-glow-sunscreen-spf50.webp', w: 344, h: 640 },
  { id: '07', name: 'Brightening Moist Toner', note: 'Toner pencerah dan pelembap', price: 'Rp185.000', img: 'lenos-07-brightening-moist-toner.webp', w: 186, h: 640 },
  { id: '08', name: 'Revive Serum Exosome', note: '5 ml · untuk garis halus dan kulit kusam', price: 'Rp158.000', img: 'lenos-08-revive-serum.webp', w: 140, h: 640 },
];

export const CATEGORIES = [
  { id: 'all', label: 'Semua' },
  { id: 'facial', label: 'Facial' },
  { id: 'laser', label: 'Laser' },
  { id: 'peeling', label: 'Peeling' },
  { id: 'booster', label: 'Skin Booster' },
  { id: 'produk', label: 'Produk Lenos' },
];

export const CAT_LABEL = { facial: 'Facial', laser: 'Laser', peeling: 'Peeling', booster: 'Skin Booster' };

export function monthNameJakarta(date = new Date()) {
  try {
    return new Intl.DateTimeFormat('id-ID', { month: 'long', timeZone: 'Asia/Jakarta' }).format(date);
  } catch {
    return 'bulan ini';
  }
}

// "(web)" tags the source so the admin can count messages coming from this page (saran laporan 5.2.1).
export function waLink(text) {
  return `https://wa.me/${CLINIC.waNumber}?text=${encodeURIComponent(text + ' (web)')}`;
}

export function waTreatment(name) {
  return waLink(`Halo ${CLINIC.name}, saya ingin reservasi ${name}. Boleh info harga promo ${monthNameJakarta()} dan jadwal yang tersedia?`);
}

export function waProduct(name, price) {
  const p = price ? ` (${price})` : '';
  return waLink(`Halo ${CLINIC.name}, saya ingin pesan ${name}${p}. Apakah stoknya tersedia?`);
}

export function waGeneral() {
  return waLink(`Halo ${CLINIC.name}, saya ingin reservasi konsultasi dan tahu promo treatment bulan ${monthNameJakarta()}.`);
}
