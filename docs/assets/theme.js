(() => {
  const J = window.JoyKaro || {};
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const money = (cents) => {
    const amount = Number(cents) / 100;
    const text = amount.toLocaleString('en-US', { minimumFractionDigits: Number.isInteger(amount) ? 0 : 2, maximumFractionDigits: 2 });
    const box = document.createElement('div');
    box.innerHTML = (J.moneyFormat || 'Rs. {{amount}}').replace(/\{\{\s*\w+\s*\}\}/, text);
    return box.textContent;
  };
  let toastTimer;
  const toast = (text, link) => {
    const el = $('[data-toast]');
    if (!el) return;
    el.textContent = text;
    if (link) { const a = document.createElement('a'); a.href = link.url; a.textContent = link.text; el.append(a); }
    el.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('is-on'), 4500);
  };
  const setCount = (n) => $$('[data-cart-count]').forEach((el) => { el.textContent = n; el.hidden = !n; });
  const post = async (url, body) => {
    const json = !(body instanceof FormData);
    const res = await fetch(url + '.js', { method: 'POST', headers: { Accept: 'application/json', ...(json && { 'Content-Type': 'application/json' }) }, body: json ? JSON.stringify(body) : body });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(typeof data.description === 'string' ? data.description : data.message || 'Something went wrong. Please try again.');
    return data;
  };
  const refreshCount = async () => { const c = await (await fetch(J.cartUrl + '.js')).json(); setCount(c.item_count); };
  const showError = (root, text) => { const e = $('[data-error]', root); if (e) { e.textContent = text; e.hidden = !text; } else if (text) toast(text); };

  /* saved items */
  const KEY = 'joykaro:saved';
  const getSaved = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
  const putSaved = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* storage blocked */ } };
  const paintSaved = () => { const s = getSaved(); $$('[data-save]').forEach((b) => b.setAttribute('aria-pressed', s.includes(b.dataset.save))); };
  const savedPage = async () => {
    const grid = $('[data-saved-grid]');
    if (!grid) return;
    const cards = await Promise.all(getSaved().map(async (h) => {
      try { const r = await fetch(`${J.root.replace(/\/$/, '')}/products/${encodeURIComponent(h)}?view=card`); return r.ok ? await r.text() : ''; } catch { return ''; }
    }));
    grid.innerHTML = cards.join('');
    $('[data-saved-empty]').hidden = cards.some(Boolean);
    paintSaved();
  };

  /* clicks */
  document.addEventListener('click', async (ev) => {
    const at = (s) => ev.target.closest(s);
    let el;
    if ((el = at('[data-open]'))) document.getElementById(el.dataset.open)?.showModal();
    else if (at('[data-close]')) at('dialog').close();
    else if (ev.target.matches('dialog')) {
      const r = ev.target.getBoundingClientRect();
      if (ev.clientX > r.right || ev.clientY > r.bottom || ev.clientX < r.left || ev.clientY < r.top) ev.target.close();
    } else if ((el = at('[data-save]'))) {
      const s = getSaved(); const h = el.dataset.save; const has = s.includes(h);
      putSaved(has ? s.filter((x) => x !== h) : [...s, h]);
      paintSaved(); toast(has ? 'Removed from saved items' : 'Saved for later');
    } else if ((el = at('[data-quick-add]'))) {
      el.disabled = true;
      try { await post(J.cartAdd, { items: [{ id: Number(el.dataset.quickAdd), quantity: 1 }] }); await refreshCount(); toast('Added to cart', { text: 'View cart', url: J.cartUrl }); }
      catch (e) { toast(e.message); }
      el.disabled = false;
    } else if ((el = at('[data-step]'))) {
      const input = $('input', el.closest('[data-qty]'));
      input.value = Math.max(1, (parseInt(input.value, 10) || 1) + Number(el.dataset.step));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    } else if ((el = at('[data-remove]'))) { ev.preventDefault(); changeLine(el.dataset.remove, 0); }
    else if ((el = at('[data-thumb]'))) showMedia(el.closest('[data-product]'), el.dataset.thumb);
    else if ((el = at('[data-density]'))) {
      $('[data-grid]')?.setAttribute('data-cols', el.dataset.density);
      $$('[data-density]').forEach((b) => b.setAttribute('aria-pressed', b === el));
    }
    $$('.more[open]').forEach((d) => { if (!d.contains(ev.target)) d.open = false; });
  });

  /* cart */
  let cartQueue = Promise.resolve();
  const changeLine = (id, quantity) => {
    cartQueue = cartQueue.then(async () => {
      const root = $('[data-cart]'); if (!root) return;
      $('.cart', root)?.classList.add('is-busy');
      const section = root.dataset.section;
      let error = '';
      try { await post(J.cartChange, { id, quantity }); } catch (e) { error = e.message; }
      try {
        const data = await (await fetch(`${J.cartUrl}?sections=${encodeURIComponent(section)}`)).json();
        const fresh = $('[data-cart]', new DOMParser().parseFromString(data[section], 'text/html'));
        root.replaceWith(fresh);
        await refreshCount();
        if (error) showError(fresh, error);
      } catch { location.reload(); }
    });
    return cartQueue;
  };

  /* product */
  const showMedia = (root, id) => {
    if (!root || !$(`[data-media="${id}"]`, root)) return;
    $$('[data-media]', root).forEach((m) => { m.hidden = m.dataset.media !== String(id); });
    $$('[data-thumb]', root).forEach((t) => t.toggleAttribute('aria-current', t.dataset.thumb === String(id)));
    const on = $(`[data-thumb="${id}"]`, root); if (on) on.setAttribute('aria-current', 'true');
  };
  const initProduct = (root) => {
    const variants = JSON.parse($('[data-variants]', root).textContent);
    const form = $('form', root);
    const chosen = () => $$('[data-option]', root).map((f) => $('input:checked', f)?.value);
    const sync = () => {
      const pick = chosen();
      const v = variants.find((x) => x.options.every((o, i) => o === pick[i]));
      $$('[data-option]', root).forEach((f, i) => {
        $('[data-option-label]', f).textContent = pick[i] || '';
        $$('input', f).forEach((input) => { const test = [...pick]; test[i] = input.value; input.parentElement.classList.toggle('is-out', !variants.some((x) => x.available && x.options.every((o, n) => o === test[n]))); });
      });
      const add = $('[data-add]', root);
      add.disabled = !v?.available;
      $('[data-add-label]', root).textContent = !v ? 'Unavailable' : v.available ? 'Add to Cart' : 'Sold Out';
      if (!v) return;
      $('[name=id]', form).value = v.id;
      $('[data-price]', root).textContent = v.price.replace(/<[^>]+>/g, '');
      const c = $('[data-compare]', root); c.hidden = !v.compare; if (v.compare) c.textContent = v.compare.replace(/<[^>]+>/g, '');
      if (v.media) showMedia(root, v.media);
    };
    if ($('[data-option]', root)) {
      sync();
      root.addEventListener('change', (e) => { if (!e.target.closest('[data-option]')) return; sync(); const u = new URL(location.href); u.searchParams.set('variant', $('[name=id]', form).value); history.replaceState({}, '', u); });
    }
    form.addEventListener('submit', async (e) => {
      if (e.submitter && e.submitter.name !== 'add') return;
      e.preventDefault(); showError(root, '');
      const add = $('[data-add]', root); add.disabled = true;
      try { await post(J.cartAdd, new FormData(form)); await refreshCount(); toast('Added to cart', { text: 'View cart', url: J.cartUrl }); }
      catch (err) { showError(root, err.message); }
      add.disabled = false;
    });
  };

  /* custom order wizard */
  const initWizard = (root) => {
    const form = $('form', root); const panels = $$('[data-step-panel]', root);
    if (!panels.length) return;
    const dots = $$('.stepper li', root); const title = $('[data-wiz-title]', root); const base = title.textContent; let step = 0;
    const val = (k) => { const el = $(`[data-sum=${k}]`, form); if (el.type === 'radio') return $(`[data-sum=${k}]:checked`, form)?.value || ''; return el.tagName === 'SELECT' ? el.selectedOptions[0].textContent : el.value; };
    const customText = $('[data-custom-text]', form);
    const review = () => {
      const qty = Math.max(1, parseInt($('.qty input', form).value, 10) || 1);
      const put = (k, v) => { $(`[data-out=${k}]`, form).textContent = v; };
      put('type', val('type')); put('idea', val('idea')); put('material', val('material')); put('qty', qty);
      put('color', val('color') === 'Custom' && customText.value ? customText.value : val('color'));
      const each = Number($('[data-sum=type]', form).selectedOptions[0].dataset.price || 0);
      $('[data-estimate-row]', form).hidden = !each;
      const text = each ? money(each * qty) : ''; put('price', text);
      const hidden = $('[data-estimate-input]', form); if (hidden) hidden.value = text || 'To be quoted';
    };
    const go = (n) => {
      step = n; panels.forEach((p, i) => { p.hidden = i !== n; });
      dots.forEach((d, i) => { d.classList.toggle('is-done', i < n); d.toggleAttribute('aria-current', i === n); if (i === n) d.setAttribute('aria-current', 'step'); $('b', d).textContent = i < n ? '✓' : i + 1; });
      title.textContent = n === 2 ? 'Review Your Custom Order' : base;
      if (n === 2) review();
      title.tabIndex = -1; title.focus({ preventScroll: true }); title.style.outline = 'none';
      root.scrollIntoView({ block: 'start' });
    };
    const valid = () => $$('input,select,textarea', panels[step]).every((i) => i.disabled || i.reportValidity());
    form.addEventListener('click', (e) => { if (e.target.closest('[data-next]') && valid()) go(step + 1); if (e.target.closest('[data-prev]')) go(step - 1); });
    form.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('input') && step < 2) { e.preventDefault(); if (valid()) go(step + 1); } });
    form.addEventListener('change', (e) => { if (e.target.matches('[data-sum=color]')) { const on = !!$('[data-custom-color]:checked', form); customText.hidden = !on; customText.disabled = !on; customText.required = on; if (on) customText.focus(); } });
    const file = $('[data-file]', form);
    if (file) {
      const drop = $('[data-drop]', form); const err = $('[data-file-error]', form); const preview = $('[data-preview]', form); const stock = preview.src;
      const check = () => {
        const f = file.files[0]; err.hidden = true; preview.src = stock;
        if (f && (f.size > 10485760 || !/\.(png|jpe?g|pdf)$/i.test(f.name))) { err.textContent = f.size > 10485760 ? 'That file is larger than 10MB. Please choose a smaller one.' : 'Please choose a PNG, JPG or PDF file.'; err.hidden = false; file.value = ''; }
        const ok = file.files[0]; $('[data-file-name]', form).textContent = ok ? ok.name : 'Drag & drop or browse';
        if (ok && ok.type.startsWith('image/')) preview.src = URL.createObjectURL(ok);
      };
      file.addEventListener('change', check);
      ['dragover', 'dragleave', 'drop'].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.toggle('is-over', t === 'dragover'); if (t === 'drop' && e.dataTransfer.files.length) { file.files = e.dataTransfer.files; check(); } }));
    }
    if (form.dataset.mode === 'cart') form.addEventListener('submit', async (e) => {
      e.preventDefault(); showError(panels[2], ''); const b = $('[type=submit]', form); b.disabled = true;
      const data = new FormData(form); if (file && !file.files.length) data.delete(file.name);
      try { await post(J.cartAdd, data); location.href = J.cartUrl; } catch (err) { showError(panels[2], err.message); b.disabled = false; }
    });
  };

  /* hero slider and header */
  const initSlider = (root) => {
    const track = $('[data-slides]', root); const dots = $$('[data-dot]', root);
    dots.forEach((d, i) => d.addEventListener('click', () => track.scrollTo({ left: i * track.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })));
    track.addEventListener('scroll', () => { const at = Math.round(track.scrollLeft / track.clientWidth); dots.forEach((d, i) => { if (i === at) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current'); }); }, { passive: true });
  };
  /* Joy Club: animate while on screen, celebrate a signup */
  const initClub = (root) => {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const cloud = $('.club__cloud', root); const done = $('.ok', root); let party = false;
    const celebrate = () => {
      if (calm) return;
      root.classList.remove('is-happy'); void root.offsetWidth; root.classList.add('is-happy');
      setTimeout(() => root.classList.remove('is-happy'), 1700);
      const colours = ['#FF7A00', '#FFB066', '#A8B69E', '#C6BEE6', '#1F1F1F'];
      const box = root.getBoundingClientRect(); const from = (done || $('.club__form', root)).getBoundingClientRect();
      for (let i = 0; i < 36; i++) {
        const b = document.createElement('i'); b.className = 'club__bit';
        b.style.cssText = `left:${from.left - box.left + from.width / 2}px;top:${from.top - box.top + from.height / 2}px;background:${colours[i % 5]};--x:${(Math.random() - 0.5) * 560}px;--y:${(Math.random() - 0.6) * 240}px;--r:${Math.random() * 720}deg`;
        root.append(b); setTimeout(() => b.remove(), 1400);
      }
    };
    root.addEventListener('joyclub:joined', celebrate);
    if (calm) return;
    root.classList.add('is-ready');
    new IntersectionObserver(([e]) => { root.classList.toggle('is-in', e.isIntersecting); if (e.isIntersecting && done && !party) { party = true; setTimeout(celebrate, 700); } }, { threshold: 0.3 }).observe(root);
    const look = (x, y) => { cloud.style.setProperty('--lx', `${x}px`); cloud.style.setProperty('--ly', `${y}px`); };
    root.addEventListener('pointermove', (e) => { const r = cloud.getBoundingClientRect(); const dx = e.clientX - (r.left + r.width / 2); const dy = e.clientY - (r.top + r.height / 2); const d = Math.hypot(dx, dy) || 1; const n = Math.min(1, d / 120); look(dx / d * 7 * n, dy / d * 5 * n); });
    root.addEventListener('pointerleave', () => look(0, 0));
    root.addEventListener('focusin', () => look(7, 1)); root.addEventListener('focusout', () => look(0, 0));
  };
  const stick = () => $('.section-header')?.classList.toggle('is-stuck', scrollY > 24);
  addEventListener('scroll', stick, { passive: true }); stick();

  /* page helpers */
  document.addEventListener('change', (e) => {
    if (e.target.matches('[data-line]')) changeLine(e.target.dataset.line, Math.max(0, parseInt(e.target.value, 10) || 0));
    if (e.target.matches('[data-sort]')) { const u = new URL(location.href); u.searchParams.set('sort_by', e.target.value); u.searchParams.delete('page'); location.href = u; }
    if (e.target.matches('[data-track-select]')) showOrder(e.target.value);
  });
  const showOrder = (name) => {
    const all = $$('[data-order]'); if (!all.some((o) => o.dataset.order === name)) return;
    all.forEach((o) => { o.hidden = o.dataset.order !== name; });
    const s = $('[data-track-select]'); if (s) s.value = name;
  };
  document.addEventListener('input', (e) => {
    if (!e.target.matches('[data-faq-search]')) return;
    const words = e.target.value.toLowerCase().split(/\s+/).filter(Boolean); let hits = 0;
    $$('[data-faq]').forEach((d) => { const ok = words.every((w) => d.textContent.toLowerCase().includes(w)); d.hidden = !ok; hits += ok; });
    $('[data-faq-none]').hidden = hits > 0;
  });
  const openHash = () => { const d = location.hash && document.getElementById(location.hash.slice(1)); if (d && d.matches('details')) d.open = true; };
  addEventListener('hashchange', openHash);
  $$('[data-product]').forEach(initProduct); $$('[data-wizard]').forEach(initWizard); $$('[data-slider]').forEach(initSlider); $$('[data-club]').forEach(initClub);
  document.addEventListener('shopify:section:load', (e) => { $$('[data-product]', e.target).forEach(initProduct); $$('[data-wizard]', e.target).forEach(initWizard); $$('[data-slider]', e.target).forEach(initSlider); $$('[data-club]', e.target).forEach(initClub); paintSaved(); });
  if ($('[data-track]')) showOrder(new URLSearchParams(location.search).get('order'));
  paintSaved(); savedPage(); openHash();
})();
