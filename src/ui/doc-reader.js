// Полноэкранный просмотр документов в духе Paper Lily (дневник, газетная вырезка, проявленное фото, протокол).
// Листание страниц кнопками или стрелками + Z, закрытие по Z на последней кнопке или Esc.
import { esc } from '../engine/util.js';
import { sfx } from '../engine/audio.js';
import { $, D } from '../core/state.js';

let DOC = null; // { id, def, page, resolve }

export function openDocState(id, resolve) {
  const def = D.docs?.[id] || { kind: 'note', title: id, pages: ['Текст не найден.'] };
  DOC = { id, def, page: 0, resolve };
  renderDoc();
}

export function clearDocResolve() {
  if (!DOC) return null;
  const r = DOC.resolve;
  DOC = null;
  return r;
}

export function onDocClick(a) {
  if (!DOC) return false;
  if (a === 'doc-prev' && DOC.page > 0) { DOC.page--; sfx('journal'); renderDoc(); return true; }
  if (a === 'doc-next' && DOC.page < DOC.def.pages.length - 1) { DOC.page++; sfx('journal'); renderDoc(); return true; }
  return false;
}

export function renderDoc() {
  if (!DOC) return;
  const el = $('#panel');
  const { def, page } = DOC;
  const pages = def.pages || [''];
  const total = pages.length;
  const kind = def.kind || 'note';
  el.innerHTML = `<div class="card doc-sheet doc-${esc(kind)}">
    <div class="doc-head"><span class="kicker">${esc(def.kicker || 'Документ')}</span>${total > 1 ? `<small>${page + 1} / ${total}</small>` : ''}</div>
    <h2>${esc(def.title || '')}</h2>
    ${def.sub ? `<p class="sub">${esc(def.sub)}</p>` : ''}
    <div class="doc-body">${esc(pages[page] || '').replace(/\n/g, '<br>')}</div>
    <div class="doc-nav">
      ${page > 0 ? '<button data-a="doc-prev" class="ghost small">← Назад</button>' : ''}
      ${page < total - 1 ? '<button data-a="doc-next" class="small">Дальше →</button>' : '<button data-a="close" class="small">Убрать в дневник</button>'}
      ${page < total - 1 ? '<button data-a="close" class="ghost small">Закрыть</button>' : ''}
    </div>
  </div>`;
  el.querySelector('.doc-nav button')?.focus({ preventScroll: true });
}
