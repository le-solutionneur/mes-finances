import { h } from './dom.js';

// Bottom sheet with a backdrop. Content lives outside the routed view, so re-renders never close it.
export function openSheet({ title, content, onClose }) {
  let closed = false;
  const body = h('div', { class: 'sheet-body' }, content);
  const panel = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
    h('div', { class: 'sheet-grip', 'aria-hidden': 'true' }),
    h('div', { class: 'sheet-head' },
      h('h2', {}, title),
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Fermer', onClick: () => close() }, '✕')),
    body);
  const backdrop = h('div', { class: 'sheet-backdrop', onClick: (e) => { if (e.target === backdrop) close(); } }, panel);
  const onKey = (e) => { if (e.key === 'Escape') close(); };

  function close() {
    if (closed) return;
    closed = true;
    document.removeEventListener('keydown', onKey);
    backdrop.remove();
    if (!document.querySelector('.sheet-backdrop')) document.body.classList.remove('no-scroll');
    if (onClose) onClose();
  }

  document.addEventListener('keydown', onKey);
  document.body.appendChild(backdrop);
  document.body.classList.add('no-scroll');
  requestAnimationFrame(() => backdrop.classList.add('open'));
  return {
    close,
    panel,
    setContent(el) {
      body.replaceChildren(el);
    },
  };
}

export function confirmSheet({ title, message, confirmLabel = 'Confirmer', danger = false }) {
  return new Promise((resolve) => {
    let answered = false;
    const answer = (value) => {
      answered = true;
      sheet.close();
      resolve(value);
    };
    const sheet = openSheet({
      title,
      content: h('div', { class: 'stack' },
        h('p', { class: 'confirm-text' }, message),
        h('div', { class: 'row-buttons' },
          h('button', { class: 'btn secondary', type: 'button', onClick: () => answer(false) }, 'Annuler'),
          h('button', { class: `btn ${danger ? 'danger' : 'primary'}`, type: 'button', onClick: () => answer(true) }, confirmLabel))),
      onClose: () => { if (!answered) resolve(false); },
    });
  });
}
