/* Joy Karo chat assistant: keyword replies in English and Roman Urdu. */
(() => {
  const root = document.querySelector('[data-bot]');
  if (!root || root.dataset.ready) return;
  root.dataset.ready = '1';
  const $ = (s) => root.querySelector(s);
  const cfg = JSON.parse($('[data-bot-config]').textContent);
  const panel = $('[data-bot-panel]'); const log = $('[data-bot-log]'); const quick = $('[data-bot-quick]'); const input = $('[data-bot-input]'); const toggle = $('[data-bot-toggle]');
  const KEY = 'joykaro:chat';
  let state = { lang: 'en', waiting: '', items: [] };
  try { state = { ...state, ...JSON.parse(sessionStorage.getItem(KEY)) }; } catch { /* fresh chat */ }
  const keep = () => { try { sessionStorage.setItem(KEY, JSON.stringify({ ...state, items: state.items.slice(-40) })); } catch { /* not saved */ } };
  const say = (en, ur) => (state.lang === 'ur' ? ur : en);

  const draw = (m) => {
    const el = document.createElement('div');
    el.className = 'msg' + (m.me ? ' msg--me' : '') + (m.products ? ' msg--items' : '');
    if (m.products) m.products.forEach((p) => {
      const a = document.createElement('a'); a.href = p.url;
      const img = document.createElement('img'); img.src = p.image; img.alt = '';
      const box = document.createElement('span'); const small = document.createElement('small');
      box.textContent = p.title; small.textContent = p.price; box.append(small); a.append(img, box); el.append(a);
    });
    else el.textContent = m.text;
    if (m.link) { const a = document.createElement('a'); a.href = m.link.url; a.textContent = m.link.text; if (/^https/.test(a.getAttribute('href'))) { a.target = '_blank'; a.rel = 'noopener'; } el.append(document.createElement('br'), a); }
    log.append(el); log.scrollTop = log.scrollHeight;
  };
  const add = (m) => { state.items.push(m); keep(); draw(m); };

  const chips = () => {
    const list = [['products', say('See products', 'Products dekhein')], ['track', say('Track my order', 'Order track karein')], ['custom', say('Custom order', 'Custom order')], ['delivery', say('Delivery', 'Delivery')], ['payment', say('Payment', 'Payment')], ['human', say('Talk to a person', 'Kisi se baat karein')], ['lang', say('Roman Urdu', 'English')]];
    quick.replaceChildren(...list.map(([id, text]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.addEventListener('click', () => { add({ me: true, text }); answer(id); }); return b; }));
  };

  const find = async (q) => {
    const res = await fetch(`${cfg.suggest}.json?q=${encodeURIComponent(q)}&resources[type]=product&resources[limit]=4`);
    const list = (await res.json()).resources.results.products;
    return list.map((p) => ({ title: p.title, url: p.url, image: p.image || p.featured_image?.url || '', price: 'Rs. ' + Number(p.price).toLocaleString('en-US') }));
  };
  const SAMPLE = { 10456: ['In production. Your Ninja Pen Holder is being crafted.', 'Production mein hai. Aap ka Ninja Pen Holder ban raha hai.'], 10421: ['Delivered. Your Cloud Keychain has arrived.', 'Deliver ho chuka hai. Aap ka Cloud Keychain pohanch gaya.'] };
  const contact = () => (cfg.whatsapp ? { url: `https://wa.me/${cfg.whatsapp}`, text: say('Open WhatsApp', 'WhatsApp kholein') } : { url: cfg.links.contact, text: say('Contact us', 'Contact karein') });

  const replies = {
    hello: () => [{ text: say('Hi! I am the Joy Karo assistant. I can show you products and prices, or help with orders and delivery.', 'Assalam o alaikum! Main Joy Karo ka assistant hoon. Products, prices, order aur delivery mein madad kar sakta hoon.') }],
    thanks: () => [{ text: say('Happy to help!', 'Khushi hui madad kar ke!') }],
    lang: () => { state.lang = state.lang === 'ur' ? 'en' : 'ur'; chips(); return [{ text: say('Sure, English it is. What can I help you with?', 'Theek hai, ab Roman Urdu mein baat karte hain. Kya madad chahiye?') }]; },
    products: () => { state.waiting = 'product'; return [{ text: say('What are you looking for? Try lamp, planter, pen holder or keychain.', 'Kya dhoond rahe hain? Jaise lamp, planter, pen holder ya keychain likhein.'), link: { url: cfg.links.shop, text: say('See all products', 'Sab products dekhein') } }]; },
    track: () => {
      if (!cfg.demo) return [{ text: say('You can see your order status here.', 'Aap apne order ka status yahan dekh sakte hain.'), link: { url: cfg.links.track, text: say('Track your order', 'Order track karein') } }];
      state.waiting = 'order'; return [{ text: say('Please send your order number. For this demo try JK-10456 or JK-10421.', 'Apna order number bhejein. Demo ke liye JK-10456 ya JK-10421 likhein.') }];
    },
    order: (text) => {
      const no = (text.match(/\d{4,}/) || [])[0]; const hit = SAMPLE[no];
      if (!hit) { state.waiting = 'order'; return [{ text: say('I could not find that number. This demo knows JK-10456 and JK-10421.', 'Ye number nahi mila. Demo mein sirf JK-10456 aur JK-10421 hain.') }]; }
      return [{ text: `#JK-${no}\n${say(...hit)}`, link: { url: cfg.links.track, text: say('See all steps', 'Tamam steps dekhein') } }];
    },
    custom: () => [{ text: say('We can make your own idea. Tell us the idea, finish and colour, and we send a design and final price before making it.', 'Hum aap ka apna idea bana sakte hain. Idea, finish aur color bata dein. Banane se pehle design aur final price bhejte hain.'), link: { url: cfg.links.custom, text: say('Start a custom order', 'Custom order shuru karein') } }],
    delivery: () => [{ text: say(cfg.delivery.en, cfg.delivery.ur) }],
    payment: () => [{ text: say(cfg.payment.en, cfg.payment.ur) }],
    refund: () => [{ text: say('Send us your order number and a photo, and our team will help you from there.', 'Apna order number aur photo bhej dein, team aap ki madad karegi.'), link: contact() }],
    human: () => [{ text: say('Our team can take it from here.', 'Ab hamari team aap ki madad karegi.'), link: contact() }],
  };
  const RULES = [
    ['human', /\b(human|person|agent|someone|baat karni|baat karein|call|insaan|banda|contact)\b/], ['refund', /\b(refund|return|wapis|wapas|broken|damaged?|toot|kharab|exchange)\b/],
    ['track', /\b(track|tracking|status|where is my|mera order|order kahan|kab (aaye|aye|mile|pohanch))/], ['custom', /\b(custom|customi[sz]e|personali[sz]ed?|apna design|own design|naam likh|mera idea)/],
    ['delivery', /\b(deliver|delivery|shipping|ship|kitne din|charges)\b/], ['payment', /\b(payment|pay|cod|cash|card|easypaisa|jazzcash|bank)\b/],
    ['products', /^(products?|catalog(ue)?|shop|items?|kya kya hai|kya hai|cheezein)\W*$/], ['thanks', /\b(thanks?|thank you|shukriya|jazak)/],
  ];
  const URDU = /\b(hai|hain|kya|mera|meri|kab|kahan|kitn[aei]|chahiye|karna|karo|krna|mujhe|mjhe|aap|ap ka|bata|dikhao|dikha|nahi|kaise|wala|salam|shukriya|bhai|ka|ki|ko|assalam|asalam|aoa)\b/;
  const FILLER = /\b(hi|hello|hey|show|me|the|a|an|do|you|have|any|i|want|need|price|of|for|how|much|is|are|what|kya|hai|hain|mujhe|mjhe|chahiye|dikhao|dikha|do|dein|kitne|kitna|ka|ki|ke|ko|price|rate|bhai|please|plz|wala|wali|aap|pas|koi|ek|batao|bata|under|some|your|buy|lena)\b/g;

  let busy = Promise.resolve();
  const answer = (id, text = '') => {
    busy = busy.then(async () => {
      const wait = document.createElement('div'); wait.className = 'msg msg--wait'; wait.textContent = '•••'; log.append(wait); log.scrollTop = log.scrollHeight;
      let out;
      try {
        await new Promise((r) => setTimeout(r, 550));
        if (id === 'find') {
          const q = text.toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, ' ').replace(FILLER, ' ').replace(/\s+/g, ' ').trim();
          let hits = q ? await find(q) : [];
          if (!hits.length && q.length > 4 && q.endsWith('s')) hits = await find(q.slice(0, -1));
          if (hits.length) out = [{ text: say('Here is what I found:', 'Ye mila hai:') }, { products: hits }];
          else if (!q) out = replies.products();
          else out = [{ text: say('I am not sure about that one. Pick a topic below, or talk to our team.', 'Ye mujhe samajh nahi aaya. Neeche se topic chun lein ya hamari team se baat karein.'), link: contact() }];
        } else { state.waiting = ''; out = replies[id](text); }
      } catch { out = [{ text: say('Something went wrong on my side. Please try again.', 'Kuch masla ho gaya. Dobara koshish karein.') }]; }
      wait.remove(); out.forEach(add); keep();
    });
  };
  const read = (text) => {
    const t = text.toLowerCase(); const was = state.waiting; state.waiting = '';
    const lang = URDU.test(t) ? 'ur' : /\b(the|what|how|where|is|my|do|you|please|want|need|show)\b/.test(t) ? 'en' : state.lang;
    if (lang !== state.lang) { state.lang = lang; chips(); }
    if (cfg.demo && (/\bjk-?\s?\d+/.test(t) || (was === 'order' && /\d/.test(t)))) return answer('order', t);
    const rule = RULES.find(([, re]) => re.test(t));
    if (rule) return answer(rule[0], t);
    if (/^\W*(hi+|hello|hey|salam|assalam|aoa|asalam)[\w\s]{0,18}\W*$/.test(t)) return answer('hello');
    return answer('find', t);
  };
  const open = (on) => {
    panel.hidden = !on; toggle.setAttribute('aria-expanded', on);
    if (on) { if (!state.items.length) replies.hello().forEach(add); log.scrollTop = log.scrollHeight; if (matchMedia('(min-width: 900px)').matches) input.focus(); } else toggle.focus();
  };
  toggle.addEventListener('click', () => open(panel.hidden));
  $('[data-bot-close]').addEventListener('click', () => open(false));
  root.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden) open(false); });
  $('[data-bot-form]').addEventListener('submit', (e) => { e.preventDefault(); e.stopPropagation(); const text = input.value.trim(); if (!text) return; input.value = ''; add({ me: true, text }); read(text); });
  log.addEventListener('click', (e) => { if (e.target.closest('a[href]') && matchMedia('(max-width: 899px)').matches) open(false); });
  state.items.forEach(draw); chips();
})();
