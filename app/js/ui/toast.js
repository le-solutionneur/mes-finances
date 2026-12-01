import { h } from './dom.js';

let current = null;

export function showToast(message, { actionLabel, onAction, duration = 5000 } = {}) {
  if (current) current.close();
  let timer = null;
  const el = h('div', { class: 'toast', role: 'status' },
    h('span', { class: 'toast-text' }, message),
    actionLabel && h('button', { class: 'toast-action', type: 'button', onClick: () => { close(); if (onAction) onAction(); } }, actionLabel));
  function close() {
    clearTimeout(timer);
    el.remove();
    if (current && current.el === el) current = null;
  }
  document.body.appendChild(el);
  requestAnimationFrame(() => el.classList.add('show'));
  timer = setTimeout(close, duration);
  current = { el, close };
  return current;
}
