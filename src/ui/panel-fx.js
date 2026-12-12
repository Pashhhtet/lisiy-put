// Анимации окон (сумка, дневник, меню, доска): класс .opening при появлении #panel,
// при скрытии — «призрак» с прежним содержимым, который плавно отдаляется и гаснет.
// Работает поверх любых мест, где пишут panel.hidden = true / innerHTML = ''.
export function initPanelFx(panel) {
  if (!panel || typeof MutationObserver === 'undefined') return;
  let wasHidden = panel.hidden;
  const game = panel.parentNode;
  // откуда «приближаться»: последняя точка нажатия (кнопка «Сумка» и т. п.), с клавиатуры — центр
  let tap = null;
  addEventListener('pointerdown', (e) => { tap = { x: e.clientX, y: e.clientY, t: performance.now() }; }, true);
  const setOrigin = () => {
    const r = game.getBoundingClientRect();
    if (tap && performance.now() - tap.t < 800) {
      game.style.setProperty('--zx', ((tap.x - r.left) / r.width * 100).toFixed(1) + '%');
      game.style.setProperty('--zy', ((tap.y - r.top) / r.height * 100).toFixed(1) + '%');
    } else { game.style.setProperty('--zx', '50%'); game.style.setProperty('--zy', '50%'); }
  };
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const copyCanvases = (from, to) => {
    const a = from.querySelectorAll('canvas'), b = to.querySelectorAll('canvas');
    a.forEach((c, i) => { try { b[i].getContext('2d').drawImage(c, 0, 0); } catch {} });
  };
  new MutationObserver((recs) => {
    const hiddenNow = panel.hidden;
    if (hiddenNow === wasHidden) return;
    wasHidden = hiddenNow;
    game.classList.toggle('menu-open', !hiddenNow && !document.getElementById('title')?.offsetParent);
    if (!hiddenNow) {
      setOrigin();
      panel.classList.remove('opening'); void panel.offsetWidth; panel.classList.add('opening');
      clearTimeout(panel._fxT); panel._fxT = setTimeout(() => panel.classList.remove('opening'), 360);
      return;
    }
    if (reduce) return;
    // содержимое на момент закрытия: либо ещё в панели, либо только что удалено
    let nodes = [...panel.childNodes];
    if (!nodes.length) for (const r of recs) if (r.type === 'childList' && r.target === panel && r.removedNodes.length) nodes = [...r.removedNodes];
    if (!nodes.length) return;
    const ghost = document.createElement('div');
    ghost.className = panel.className.replace('opening', '') + ' panel-ghost';
    ghost.removeAttribute('id');
    for (const n of nodes) { const c = n.cloneNode(true); if (n.nodeType === 1) copyCanvases(n, c); ghost.append(c); }
    panel.parentNode.append(ghost);
    setTimeout(() => ghost.remove(), 230);
  }).observe(panel, { attributes: true, attributeFilter: ['hidden'], childList: true });
}
