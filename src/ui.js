import {
  CLINIC, TREATMENTS, PRODUCTS, CATEGORIES, CAT_LABEL, PHOTOS,
  monthNameJakarta, waLink, waTreatment, waProduct, waGeneral,
} from './content.js';
import { enhanceSelect } from './select.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function jakartaNow() {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false,
  }).formatToParts(new Date());
  const get = (t) => Number(parts.find((p) => p.type === t)?.value);
  return { y: get('year'), m: get('month'), d: get('day'), h: get('hour') % 24, min: get('minute') };
}

function initDates() {
  const month = monthNameJakarta();
  const cap = month.charAt(0).toUpperCase() + month.slice(1);
  const { y, m, d } = jakartaNow();
  $$('[data-month]').forEach((el) => (el.textContent = cap));
  $$('[data-year]').forEach((el) => (el.textContent = String(y)));
  const date = $('#r-date');
  if (date) date.min = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function initOpenStatus() {
  const render = () => {
    const { h } = jakartaNow();
    const open = h >= CLINIC.hours.open && h < CLINIC.hours.close;
    $$('[data-open-status]').forEach((el) => {
      el.classList.toggle('is-open', open);
      el.classList.toggle('is-closed', !open);
      $('[data-open-text]', el).textContent = open
        ? 'Sedang buka, tutup pukul 18.00 WIB'
        : 'Sedang tutup, buka lagi pukul 09.00 WIB';
    });
  };
  render();
  setInterval(render, 60_000);
}

function initWaLinks() {
  const map = {
    general: waGeneral,
    more: () => waLink(`Halo ${CLINIC.name}, saya ingin tahu tentang Filler & Botox atau Body Treatment.`),
    doctor: () => waLink(`Halo ${CLINIC.name}, saya ingin tahu jadwal dokter untuk konsultasi kulit.`),
    route: () => waLink(`Halo ${CLINIC.name}, boleh minta petunjuk rute ke klinik di Palm Paradise Kalideres?`),
  };
  $$('[data-wa]').forEach((a) => {
    const fn = map[a.dataset.wa];
    if (fn) a.href = fn();
  });
  const maps = $('[data-maps]');
  if (maps) maps.href = CLINIC.mapsUrl;
}

function treatmentRow(t) {
  const price = t.promoPrice
    ? `<span class="price">${esc(t.promoPrice)}</span>`
    : `<span class="price price--ask">Tanya admin</span>`;
  return `
  <article class="t-row" data-cat="${t.cat}" data-photo="${t.photo}">
    <span class="t-row__cat">${esc(CAT_LABEL[t.cat])}</span>
    <div class="t-row__text">
      <h4>${esc(t.name)}</h4>
      <p>${esc(t.desc)}</p>
    </div>
    <span class="t-row__price"><span class="t-row__label">Promo ${esc(monthNameJakarta())}</span>${price}</span>
    <a class="btn btn--gold btn--sm" href="${waTreatment(t.name)}" target="_blank" rel="noopener" aria-label="Reservasi ${esc(t.name)} via WhatsApp">Reservasi</a>
  </article>`;
}

// Desktop only: a small photo of the treatment's category trails the cursor across the list.
function initRowPreview(grid) {
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
  // created on first hover, so the page never carries an empty <img>
  let preview = null;
  const ensure = () => {
    if (preview) return preview;
    preview = document.createElement('img');
    preview.className = 't-preview';
    preview.alt = '';
    preview.setAttribute('aria-hidden', 'true');
    preview.decoding = 'async';
    preview.width = 320;
    preview.height = 200;
    document.body.appendChild(preview);
    return preview;
  };
  let shown = false;
  const hide = () => {
    if (!shown) return;
    shown = false;
    preview.classList.remove('is-on');
  };
  grid.addEventListener('pointermove', (e) => {
    if (!fine.matches || document.documentElement.classList.contains('motion-paused')) return hide();
    const row = e.target.closest('.t-row');
    if (!row || e.target.closest('a')) return hide();
    const photo = PHOTOS[row.dataset.photo];
    ensure();
    if (photo && preview.dataset.src !== photo.src) {
      preview.src = photo.src;
      preview.dataset.src = photo.src;
    }
    preview.style.transform = `translate3d(${e.clientX + 28}px, ${e.clientY - 100}px, 0)`;
    if (!shown) {
      shown = true;
      preview.classList.add('is-on');
    }
  });
  grid.addEventListener('pointerleave', hide);
  window.addEventListener('scroll', hide, { passive: true });
}

function productCard(p) {
  const wide = p.w > p.h * 0.9;
  const price = p.price ? `<span class="price">${esc(p.price)}</span>` : `<span class="price price--ask">Tanya harga</span>`;
  return `
  <article class="p-card" data-cat="produk">
    <div class="p-card__stage" data-tilt>
      <img class="${wide ? 'is-wide' : ''}" src="/assets/products/${p.img}" width="${p.w}" height="${p.h}" loading="lazy" decoding="async" alt="Lenos ${esc(p.name)}" />
      <span class="p-card__sheen" aria-hidden="true"></span>
    </div>
    <div class="p-card__body">
      <h4>${esc(p.name)}</h4>
      <p>${esc(p.note)}</p>
      <div class="p-card__foot">
        ${price}
        <a class="btn btn--gold btn--sm" href="${waProduct(p.name, p.price)}" target="_blank" rel="noopener" aria-label="Pesan ${esc(p.name)} via WhatsApp">Pesan via WhatsApp</a>
      </div>
    </div>
  </article>`;
}

function initCatalog() {
  const grid = $('[data-catalog]');
  const filters = $('[data-filters]');
  const empty = $('[data-catalog-empty]');
  const count = $('[data-catalog-count]');
  if (!grid || !filters) return;

  const counts = { all: TREATMENTS.length + PRODUCTS.length, produk: PRODUCTS.length };
  TREATMENTS.forEach((t) => (counts[t.cat] = (counts[t.cat] || 0) + 1));
  filters.innerHTML = CATEGORIES.map(
    (c) => `<button type="button" data-filter="${c.id}" aria-pressed="${c.id === 'all'}">${esc(c.label)} <small>${counts[c.id] || 0}</small></button>`,
  ).join('');

  const render = (cat) => {
    const ts = cat === 'all' ? TREATMENTS : TREATMENTS.filter((t) => t.cat === cat);
    const ps = cat === 'all' || cat === 'produk' ? PRODUCTS : [];
    let html = '';
    if (ts.length) {
      html += `<div class="catalog__group"><h3>Treatment klinik <small>${ts.length} pilihan</small></h3><div class="grid-t">${ts.map(treatmentRow).join('')}</div></div>`;
    }
    if (ps.length) {
      html += `<div class="catalog__group"><h3>Lenos Skincare <small>${ps.length} produk</small></h3><div class="grid-p">${ps.map(productCard).join('')}</div></div>`;
    }
    grid.innerHTML = html;
    const total = ts.length + ps.length;
    empty.hidden = total > 0;
    const label = CATEGORIES.find((c) => c.id === cat)?.label || '';
    count.textContent = total ? `Menampilkan ${total} item${cat === 'all' ? '' : ` untuk ${label}`}.` : '';
    initTilt(grid);
  };

  filters.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-filter]');
    if (!btn) return;
    $$('[data-filter]', filters).forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
    render(btn.dataset.filter);
  });
  render('all');
  initRowPreview(grid);
}

// Products tip toward the cursor so the cutouts read as objects, not flat stickers.
function initTilt(root) {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  $$('[data-tilt]', root).forEach((el) => {
    const img = $('img', el);
    el.addEventListener('pointermove', (e) => {
      if (document.documentElement.classList.contains('motion-paused')) return;
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      const y = (e.clientY - r.top) / r.height;
      img.style.setProperty('--ry', `${(x - 0.5) * 18}deg`);
      img.style.setProperty('--rx', `${(0.5 - y) * 10}deg`);
      el.style.setProperty('--mx', `${x * 100}%`);
      el.style.setProperty('--my', `${y * 100}%`);
    });
    el.addEventListener('pointerleave', () => {
      img.style.setProperty('--ry', '0deg');
      img.style.setProperty('--rx', '0deg');
    });
  });
}

function initReserve() {
  const form = $('[data-reserve]');
  if (!form) return;
  const select = $('[data-reserve-items]', form);
  const groups = [
    ['Facial', TREATMENTS.filter((t) => t.cat === 'facial')],
    ['Laser', TREATMENTS.filter((t) => t.cat === 'laser')],
    ['Peeling', TREATMENTS.filter((t) => t.cat === 'peeling')],
    ['Skin Booster', TREATMENTS.filter((t) => t.cat === 'booster')],
  ];
  select.insertAdjacentHTML(
    'beforeend',
    groups.map(([g, items]) => `<optgroup label="${g}">${items.map((t) => `<option>${esc(t.name)}</option>`).join('')}</optgroup>`).join('') +
      `<optgroup label="Konsultasi"><option>Konsultasi dokter</option><option>Filler &amp; Botox</option><option>Body Treatment</option></optgroup>` +
      `<optgroup label="Produk Lenos Skincare">${PRODUCTS.map((p) => `<option>${esc(p.name)}</option>`).join('')}</optgroup>`,
  );
  const done = $('[data-reserve-done]', form);
  const fields = [
    { el: $('#r-name', form), err: $('#r-name-err', form) },
    { el: $('#r-item', form), err: $('#r-item-err', form) },
  ];
  fields.forEach(({ el, err }) => {
    el.setAttribute('aria-describedby', err.id);
    el.addEventListener('input', () => {
      if (el.value.trim()) { el.removeAttribute('aria-invalid'); err.hidden = true; }
    });
  });
  // Dropdown kustom dipasang SETELAH <optgroup> dimasukkan; <select> asli tetap dipakai FormData & validasi.
  enhanceSelect(select, { theme: 'clinic' });
  enhanceSelect($('#r-time', form), { theme: 'clinic' });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    let firstBad = null;
    fields.forEach(({ el, err }) => {
      const bad = !el.value.trim();
      err.hidden = !bad;
      if (bad) { el.setAttribute('aria-invalid', 'true'); firstBad ||= el; } else el.removeAttribute('aria-invalid');
    });
    if (firstBad) { done.hidden = true; firstBad.focus(); return; }

    const data = new FormData(form);
    const dateVal = data.get('date');
    let dateText = 'fleksibel';
    if (dateVal) {
      const [yy, mm, dd] = String(dateVal).split('-').map(Number);
      dateText = new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(yy, mm - 1, dd));
    }
    const msg =
      `Halo ${CLINIC.name}, saya ${String(data.get('name')).trim()}.\n` +
      `Saya ingin reservasi: ${data.get('item')}\n` +
      `Tanggal: ${dateText}\n` +
      `Jam: ${data.get('time') || 'fleksibel'}\n` +
      `Mohon info harga promo dan ketersediaan jadwal.`;
    const url = waLink(msg);
    const win = window.open(url, '_blank', 'noopener');
    done.hidden = false;
    done.innerHTML = `<p>${win ? 'WhatsApp sudah dibuka di tab baru.' : 'Browser menahan tab baru.'} Pesan yang dikirim:</p>
      <blockquote>${esc(msg)} (web)</blockquote>
      <a href="${url}" target="_blank" rel="noopener">Buka WhatsApp secara manual</a>`;
  });
}

function initMenu() {
  const btn = $('[data-menu-toggle]');
  const sheet = $('#mobile-menu');
  if (!btn || !sheet) return;
  const set = (open) => {
    btn.setAttribute('aria-expanded', String(open));
    $('.sr-only', btn).textContent = open ? 'Tutup menu' : 'Buka menu';
    sheet.hidden = !open;
  };
  btn.addEventListener('click', () => set(sheet.hidden));
  sheet.addEventListener('click', (e) => { if (e.target.closest('a')) set(false); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !sheet.hidden) { set(false); btn.focus(); }
  });
  document.addEventListener('pointerdown', (e) => {
    if (!sheet.hidden && !e.target.closest('[data-nav]')) set(false);
  });
}

export function initUI() {
  initDates();
  initOpenStatus();
  initWaLinks();
  initCatalog();
  initReserve();
  initMenu();
}
