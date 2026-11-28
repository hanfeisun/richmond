// 公共：长文目录、滚动高亮、回到顶部
(() => {
  const toc = document.querySelector('.toc');
  const heads = [...document.querySelectorAll('.prose > h2[id], .guide h2[id]')];
  const links = new Map();
  if (toc && heads.length) {
    toc.innerHTML = '<b>目录</b>' + heads.map((h) => `<a href="#${h.id}">${h.dataset.toc || h.childNodes[h.childNodes.length - 1].textContent.trim()}</a>`).join('');
    toc.querySelectorAll('a').forEach((a) => links.set(a.getAttribute('href').slice(1), a));
  }
  document.querySelectorAll('.subnav a[href^="#"]').forEach((a) => links.set(a.getAttribute('href').slice(1), a));
  const spy = [...links.keys()].map((id) => document.getElementById(id)).filter(Boolean)
    .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
  const btn = Object.assign(document.createElement('button'), { className: 'totop', innerHTML: '↑', title: '回到顶部' });
  btn.setAttribute('aria-label', '回到顶部');
  btn.onclick = () => scrollTo({ top: 0, behavior: 'smooth' });
  document.body.append(btn);
  let ticking = false;
  const onScroll = () => {
    ticking = false;
    btn.classList.toggle('show', scrollY > 900);
    if (!spy.length) return;
    let cur = spy[0];
    for (const el of spy) if (el.getBoundingClientRect().top < 140) cur = el;
    links.forEach((a, id) => a.classList.toggle('on', id === cur.id));
  };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  onScroll();
})();
