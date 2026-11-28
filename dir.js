// 吃 / 玩 两页共用的目录：搜索、分类、片区、价位、地图
(() => {
  const root = document.getElementById('dir');
  if (!root) return;
  const kind = root.dataset.kind; // food | fun
  const items = (kind === 'food' ? window.FOOD : window.FUN) || [];
  const GEO = window.GEO || {};
  const order = (root.dataset.order || '').split('|').filter(Boolean);
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const slug = (s) => 'x-' + String(s).toLowerCase().replace(/[^a-z0-9一-鿿]+/g, '-').replace(/^-|-$/g, '');
  const PALETTE = ['#cf4a2a', '#1d5c66', '#b3852a', '#7a4a8c', '#3b7d3f', '#c2577a', '#35639e', '#8a5a2b', '#4d8f93', '#a63d3d', '#6b7a2a', '#55617a'];

  items.forEach((x, i) => {
    x._id = slug(x.name_en || x.name_zh) + '-' + i;
    x._ll = (x.lat && x.lng) ? [x.lat, x.lng] : GEO[x.name_en] || null;
    x._text = [x.name_zh, x.name_en, x.category, x.sub, x.area, x.address, (x.dishes || []).join(' '), x.note, x.desc, x.tips].join(' ').toLowerCase();
  });
  const count = (key) => items.reduce((m, x) => (x[key] && m.set(x[key], (m.get(x[key]) || 0) + 1), m), new Map());
  const catCount = count('category');
  const cats = [...catCount.keys()].sort((a, b) => {
    const dots = order.indexOf('…');
    const rank = (c) => { const i = order.indexOf(c); return i < 0 ? 999 : dots >= 0 && i > dots ? 2000 + i : i; };
    return rank(a) - rank(b) || catCount.get(b) - catCount.get(a);
  });
  const color = new Map(cats.map((c, i) => [c, PALETTE[i % PALETTE.length]]));
  const areas = [...count('area')].sort((a, b) => b[1] - a[1]).filter(([, n]) => n >= 2).map(([a]) => a);
  const prices = kind === 'food' ? ['$', '$$', '$$$', '$$$$'] : [];
  const state = { q: '', cat: '', area: '', price: '', map: false };

  root.innerHTML = `
    <div class="filters">
      <div class="filters-row"><input class="search" type="search" placeholder="${kind === 'food' ? '搜店名、菜名、地址：小笼包 / 茶餐厅 / Alexandra …' : '搜地方、活动：堤坝 / 樱花 / 亲子 / Steveston …'}" aria-label="搜索"></div>
      <div class="filters-row" data-f="cat"><label>分类</label><button class="chip on" data-v="">全部<small>${items.length}</small></button>${cats.map((c) => `<button class="chip" data-v="${esc(c)}">${esc(c)}<small>${catCount.get(c)}</small></button>`).join('')}</div>
      ${areas.length ? `<div class="filters-row" data-f="area"><label>片区</label><button class="chip on" data-v="">不限</button>${areas.map((a) => `<button class="chip" data-v="${esc(a)}">${esc(a)}</button>`).join('')}</div>` : ''}
      ${prices.length ? `<div class="filters-row" data-f="price"><label>人均</label><button class="chip on" data-v="">不限</button>${prices.map((p) => `<button class="chip" data-v="${p}">${p}</button>`).join('')}<span class="muted" style="font-size:12.5px">$ 20 加元以内 · $$ 20–40 · $$$ 40–80 · $$$$ 80 以上</span></div>` : ''}
    </div>
    <div class="result-bar"><span class="n"></span><button class="btn ghost" data-act="map">在地图上看</button></div>
    <div class="map" hidden></div>
    <div class="list"></div>`;

  const list = root.querySelector('.list');
  const nEl = root.querySelector('.n');
  const mapEl = root.querySelector('.map');
  let map, layer;

  const gmaps = (x) => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent([x.name_en, x.address, 'Richmond BC'].filter(Boolean).join(' '));
  const foodCard = (x) => `
    <article class="card" id="${x._id}">
      <div class="card-h"><h4>${esc(x.name_zh || x.name_en)}${x.name_zh ? `<small>${esc(x.name_en)}</small>` : ''}</h4>${x.price ? `<span class="price">${esc(x.price)}</span>` : ''}</div>
      <div class="tags">${x.sub ? `<span class="tag sub">${esc(x.sub)}</span>` : ''}${(x.dishes || []).map((d) => `<span class="tag">${esc(d)}</span>`).join('')}</div>
      ${x.note ? `<p>${esc(x.note)}</p>` : ''}
      <div class="meta"><a href="${gmaps(x)}" target="_blank" rel="noopener">${esc(x.address || x.area || '')}</a>${x.status === 'uncertain' ? '<span class="warn">去前先确认</span>' : `<span>${esc(x.area || '')}</span>`}</div>
    </article>`;
  const funCard = (x) => `
    <article class="card spot" id="${x._id}">
      ${x._img ? `<div class="ph"><img loading="lazy" src="${x._img}" alt="${esc(x.name_zh || x.name_en)}"><a href="${x._page}" target="_blank" rel="noopener">${esc(x._credit)}</a></div>` : ''}
      <div class="bd">
        <div class="card-h"><h4>${esc(x.name_zh || x.name_en)}${x.name_zh ? `<small>${esc(x.name_en)}</small>` : ''}</h4></div>
        ${x.desc ? `<p>${esc(x.desc)}</p>` : ''}
        ${x.practical ? `<div class="practical">${esc(x.practical)}</div>` : ''}
        ${x.tips ? `<div class="tip">${esc(x.tips)}</div>` : ''}
        <div class="meta"><a href="${gmaps(x)}" target="_blank" rel="noopener">${esc(x.address || x.area || '')}</a>${x.url ? `<a href="${esc(x.url)}" target="_blank" rel="noopener">官网 ↗</a>` : ''}</div>
      </div>
    </article>`;
  const card = kind === 'food' ? foodCard : funCard;

  function filtered() {
    const words = state.q.toLowerCase().split(/\s+/).filter(Boolean);
    return items.filter((x) => (!state.cat || x.category === state.cat) && (!state.area || x.area === state.area)
      && (!state.price || x.price === state.price) && words.every((w) => x._text.includes(w)));
  }
  function render() {
    const rows = filtered();
    nEl.textContent = rows.length === items.length ? `共 ${items.length} 处` : `筛出 ${rows.length} / ${items.length} 处`;
    if (!rows.length) { list.innerHTML = '<div class="empty">没有符合的，换个词或者清掉筛选试试。</div>'; }
    else {
      list.innerHTML = cats.filter((c) => rows.some((x) => x.category === c)).map((c) => {
        const g = rows.filter((x) => x.category === c);
        return `<div class="group-h"><h3>${esc(c)}</h3><span>${g.length} 处</span></div><div class="cards">${g.map(card).join('')}</div>`;
      }).join('');
    }
    if (state.map) drawMap(rows);
  }
  function drawMap(rows) {
    if (!window.L) return;
    if (!map) {
      map = L.map(mapEl, { scrollWheelZoom: false }).setView([49.165, -123.14], 12);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(map);
      layer = L.layerGroup().addTo(map);
      map.on('click', () => map.scrollWheelZoom.enable());
    }
    layer.clearLayers();
    const pts = [];
    rows.forEach((x) => {
      if (!x._ll) return;
      pts.push(x._ll);
      L.circleMarker(x._ll, { radius: 7, weight: 1.5, color: '#fff', fillColor: color.get(x.category), fillOpacity: .92 })
        .bindPopup(`<b>${esc(x.name_zh || x.name_en)}</b><span>${esc(x.name_zh ? x.name_en : '')}</span><span>${esc(x.category)}${x.price ? ' · ' + esc(x.price) : ''}</span><a href="#${x._id}">看介绍 ↓</a>`)
        .addTo(layer);
    });
    if (pts.length) map.fitBounds(pts, { padding: [30, 30], maxZoom: 16 });
    setTimeout(() => map.invalidateSize(), 50);
  }

  root.querySelector('.search').addEventListener('input', (e) => { state.q = e.target.value; render(); });
  root.addEventListener('click', (e) => {
    const chip = e.target.closest('.chip');
    if (chip) {
      const row = chip.closest('[data-f]');
      row.querySelectorAll('.chip').forEach((c) => c.classList.toggle('on', c === chip));
      state[row.dataset.f] = chip.dataset.v;
      render();
      return;
    }
    const act = e.target.closest('[data-act="map"]');
    if (act) {
      state.map = !state.map;
      mapEl.hidden = !state.map;
      act.textContent = state.map ? '收起地图' : '在地图上看';
      if (state.map) drawMap(filtered());
    }
  });
  // 支持从别的页面带分类过来：eat.html?cat=早茶点心
  const want = new URLSearchParams(location.search).get('cat');
  if (want && catCount.has(want)) {
    state.cat = want;
    root.querySelectorAll('[data-f="cat"] .chip').forEach((c) => c.classList.toggle('on', c.dataset.v === want));
  }
  render();
})();
