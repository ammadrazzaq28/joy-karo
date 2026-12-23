/* Stands in for Shopify in this preview: page switching, cart, search and saved items. */
{
  window.JoyKaro = { moneyFormat: 'Rs. {{amount}}', cartAdd: 'cart/add', cartChange: 'cart/change', cartUrl: '#cart', root: '/' };
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const main = $('main');
  const tpl = (k) => $(`template[data-route="${k}"]`);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const money = (n) => 'Rs. ' + n.toLocaleString('en-US');
  history.replaceState = () => {};

  const variants = new Map();
  const cards = new Map();
  $$('template[data-route^="products-"]').forEach((t) => {
    const handle = t.dataset.route.slice(9);
    const list = JSON.parse($('[data-variants]', t.content).textContent);
    list.forEach((v) => variants.set(v.id, { id: v.id, handle, title: $('h1', t.content).textContent, option: list.length > 1 ? v.options[0] : '', price: Number(v.price.replace(/\D/g, '')) }));
  });
  $$('.card', tpl('collections-all').content).forEach((c) => cards.set($('[data-save]', c).dataset.save, c));

  let cart = [];
  try { cart = (JSON.parse(localStorage.getItem('joykaro:preview-cart')) || []).filter((l) => variants.has(l.id)); } catch { /* start empty */ }
  const keep = () => { try { localStorage.setItem('joykaro:preview-cart', JSON.stringify(cart)); } catch { /* not saved */ } };
  const count = () => cart.reduce((a, l) => a + l.qty, 0);
  const cartHtml = () => {
    if (!cart.length) return tpl('cart').innerHTML;
    const page = tpl('cart-line').content.cloneNode(true);
    const ul = $('.lines', page); const row = $('li', ul); row.remove();
    let total = 0;
    cart.forEach((l) => {
      const v = variants.get(l.id); const li = row.cloneNode(true); total += v.price * l.qty;
      $('img', li).src = `products/${v.handle}.jpg`;
      $$('a:not([data-remove])', li).forEach((a) => a.setAttribute('href', '#products-' + v.handle));
      $('.lines__info', li).innerHTML = `<a href="#products-${v.handle}">${esc(v.title)}</a>${v.option ? `<small>${esc(v.option)}</small>` : ''}<span>${money(v.price)}</span>`;
      const input = $('input', li); input.setAttribute('value', l.qty); input.dataset.line = l.id; input.setAttribute('aria-label', 'Quantity of ' + v.title);
      const bin = $('[data-remove]', li); bin.dataset.remove = l.id; bin.setAttribute('aria-label', 'Remove ' + v.title);
      ul.append(li);
    });
    $('h1', page).textContent = `Your Cart (${count()})`;
    $$('.summary dl > div', page).forEach((d) => { if (/Subtotal|Total/.test(d.textContent)) $('dd', d).textContent = money(total); });
    const box = document.createElement('div'); box.append(page); return box.innerHTML;
  };

  const reply = (data) => Promise.resolve(new Response(typeof data === 'string' ? data : JSON.stringify(data), { headers: { 'Content-Type': 'application/json' } }));
  window.fetch = (url, opt = {}) => {
    const u = String(url);
    if (u.startsWith('cart/add')) {
      const b = opt.body;
      const item = b instanceof FormData ? { id: Number(b.get('id')), quantity: Number(b.get('quantity')) || 1 } : JSON.parse(b).items[0];
      const line = cart.find((l) => l.id === item.id);
      if (line) line.qty += item.quantity; else cart.push({ id: item.id, qty: item.quantity });
      keep(); return reply({});
    }
    if (u.startsWith('cart/change')) {
      const { id, quantity } = JSON.parse(opt.body);
      cart.forEach((l) => { if (l.id === Number(id)) l.qty = quantity; });
      cart = cart.filter((l) => l.qty > 0); keep(); return reply({});
    }
    if (u.startsWith('/search/suggest')) {
      const plain = (x) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
      const words = plain(new URLSearchParams(u.split('?')[1]).get('q')).split(' ');
      const products = [...cards].filter(([, c]) => words.every((w) => plain($('.card__title', c).textContent).includes(w))).slice(0, 4)
        .map(([h, c]) => ({ title: $('.card__title', c).textContent, url: '#products-' + h, image: `products/${h}.jpg`, price: $('.card__price', c).textContent.replace(/\D/g, '') }));
      return reply({ resources: { results: { products } } });
    }
    if (u.includes('sections=')) return reply({ main: cartHtml() });
    return reply({ item_count: count() });
  };

  let toastTimer;
  const notice = (text) => { const t = $('[data-toast]'); t.textContent = text; t.classList.add('is-on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('is-on'), 5000); };
  const fillGrid = (grid, list) => { grid.replaceChildren(...list.map((c) => c.cloneNode(true))); };
  const search = (q) => {
    const hits = [...cards.values()].filter((c) => $('.card__title', c).textContent.toLowerCase().includes(q.toLowerCase()));
    const root = $('section', main); $('input[type=search]', root).value = q;
    const p = document.createElement('p'); p.className = 'lead'; p.textContent = `${hits.length} ${hits.length === 1 ? 'result' : 'results'} for "${q}"`;
    const g = document.createElement('div'); g.className = 'grid'; fillGrid(g, hits);
    $$('.lead,.grid', root).forEach((e) => e.remove()); root.append(p, g);
  };

  let pick = ''; let query = ''; let shown = '';
  const route = (first) => {
    const key = location.hash.slice(1) || 'home';
    const name = tpl(key) && key !== 'cart-line' ? key : '404';
    if (name === shown && name !== 'search') return;
    shown = name;
    $$('dialog[open]').forEach((d) => d.close());
    main.innerHTML = name === 'cart' ? cartHtml() : tpl(name).innerHTML;
    if (name === 'search' && query) search(query);
    if (name === 'pages-saved') {
      let saved = []; try { saved = JSON.parse(localStorage.getItem('joykaro:saved')) || []; } catch { /* none */ }
      const list = saved.map((h) => cards.get(h)).filter(Boolean);
      fillGrid($('[data-saved-grid]', main), list); $('[data-saved-empty]', main).hidden = list.length > 0;
    }
    if (name === 'pages-track-order' && pick) {
      $$('[data-order]', main).forEach((o) => { o.hidden = o.dataset.order !== pick; });
      $('[data-track-select]', main).value = pick;
    }
    pick = '';
    const top = { collections: 'collections', 'collections-all': 'collections-all', 'collections-new-arrivals': 'collections-new-arrivals', 'pages-about': 'pages-about', 'pages-custom': 'pages-custom', 'pages-create-custom': 'pages-custom' }[name];
    $$('.nav a').forEach((a) => { if (top && a.getAttribute('href') === '#' + top) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    $$('[data-cart-count]').forEach((e) => { e.textContent = count(); e.hidden = !count(); });
    if (!first) { main.dispatchEvent(new CustomEvent('shopify:section:load', { bubbles: true })); window.scrollTo({ top: 0, behavior: 'instant' }); }
  };
  addEventListener('hashchange', () => route());
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]'); if (!a || a.matches('[data-remove]')) return;
    const id = a.getAttribute('href').slice(1);
    if (a.dataset.pick) pick = a.dataset.pick;
    if (!id) { e.preventDefault(); notice('This opens on Shopify once the store is live.'); return; }
    if (tpl(id)) return;
    const target = document.getElementById(id);
    if (target) { e.preventDefault(); if (target.matches('details')) target.open = true; target.scrollIntoView({ behavior: 'smooth' }); }
  });
  document.addEventListener('submit', (e) => {
    const f = e.target;
    if (f.matches('[role=search]')) { e.preventDefault(); query = new FormData(f).get('q').trim(); $$('dialog[open]').forEach((d) => d.close()); if (location.hash === '#search') route(); else location.hash = 'search'; return; }
    if (f.closest('[data-product]')) return;
    e.preventDefault();
    if (f.closest('[data-club]')) { f.closest('[data-club]').dispatchEvent(new Event('joyclub:joined')); f.reset(); notice('This is a preview, so nothing was sent.'); return; }
    notice(f.matches('.cart') ? 'Checkout opens on Shopify once the store is live.' : 'This is a preview, so nothing was sent.');
  });
  document.addEventListener('change', (e) => {
    if (!e.target.matches('[data-sort]')) return;
    e.stopImmediatePropagation();
    const g = $('[data-grid]', main); if (!g) return;
    const price = (c) => Number($('.card__price', c).textContent.replace(/\D/g, ''));
    const order = [...cards.keys()]; const h = (c) => order.indexOf($('[data-save]', c).dataset.save);
    g.append(...$$('.card', g).sort(e.target.value === 'price-ascending' ? (a, b) => price(a) - price(b) : (a, b) => h(a) - h(b)));
  });
  route(true);
}
