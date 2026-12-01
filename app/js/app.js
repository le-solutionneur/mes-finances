import { Store } from './data/store.js';
import { createIdbAdapter } from './data/db.js';
import { h } from './ui/dom.js';
import { showToast } from './ui/toast.js';
import { today } from './logic/dates.js';

const ROUTES = {
  '#/accueil': { view: 'home', tab: 'accueil' },
  '#/operations': { view: 'operations', tab: 'operations' },
  '#/stats': { view: 'stats', tab: 'stats' },
  '#/plus': { view: 'more', tab: 'plus' },
  '#/plus/comptes': { view: 'accounts', tab: 'plus' },
  '#/plus/categories': { view: 'categories', tab: 'plus' },
  '#/plus/budgets': { view: 'budgets', tab: 'plus' },
  '#/plus/recurrentes': { view: 'recurring', tab: 'plus' },
  '#/plus/objectifs': { view: 'goals', tab: 'plus' },
  '#/plus/prets': { view: 'debts', tab: 'plus' },
  '#/plus/sauvegarde': { view: 'backup', tab: 'plus' },
  '#/plus/reglages': { view: 'settings', tab: 'plus' },
  '#/plus/rappel': { view: 'reminder', tab: 'plus' },
};

const TABS = [
  { id: 'accueil', label: 'Accueil', icon: '🏠', hash: '#/accueil' },
  { id: 'operations', label: 'Opérations', icon: '📋', hash: '#/operations' },
  null,
  { id: 'stats', label: 'Statistiques', icon: '📊', hash: '#/stats' },
  { id: 'plus', label: 'Plus', icon: '☰', hash: '#/plus' },
];

const view = document.getElementById('view');
const tabbar = document.getElementById('tabbar');
const modules = new Map();
let store;
let lastHash = null;
let renderToken = 0;
let scheduled = false;

const ctx = {
  get store() {
    return store;
  },
  today,
  navigate(hash) {
    if (location.hash === hash) scheduleRender();
    else location.hash = hash;
  },
  refresh() {
    scheduleRender();
  },
  async openEntry(options = {}) {
    const mod = await import('./ui/views/entry.js').catch(() => null);
    if (mod) mod.openEntrySheet(ctx, options);
    else showToast('La saisie sera bientôt disponible.');
  },
};

function placeholder(name) {
  return {
    render: () => h('div', { class: 'empty' }, h('span', { class: 'big-emoji' }, '🚧'), `Écran « ${name} » en construction.`),
  };
}

function loadView(name) {
  if (!modules.has(name)) {
    modules.set(name, import(`./ui/views/${name}.js`).catch((e) => {
      console.warn(`Vue ${name} indisponible`, e);
      return placeholder(name);
    }));
  }
  return modules.get(name);
}

function currentHash() {
  return ROUTES[location.hash] ? location.hash : '#/accueil';
}

function renderTabbar(activeTab) {
  if (!tabbar.firstChild) {
    tabbar.appendChild(h('div', { class: 'tabs' }, TABS.map((t) => (t
      ? h('a', { class: 'tab', href: t.hash, dataset: { tab: t.id } }, h('span', { class: 'ti', 'aria-hidden': 'true' }, t.icon), t.label)
      : h('div', { class: 'tab-add' },
        h('button', { type: 'button', 'aria-label': 'Nouvelle opération', onClick: () => ctx.openEntry() }, '+'))))));
  }
  for (const a of tabbar.querySelectorAll('.tab')) {
    if (a.dataset.tab === activeTab) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
}

async function render() {
  const token = ++renderToken;
  const onboarding = store.state.meta.onboardingDone !== true;
  const hash = currentHash();
  const mod = await loadView(onboarding ? 'onboarding' : ROUTES[hash].view);
  if (token !== renderToken) return;
  const keepScroll = hash === lastHash && !onboarding;
  const y = window.scrollY;
  let el;
  try {
    el = mod.render(ctx);
  } catch (e) {
    console.error(e);
    el = h('div', { class: 'banner danger' }, `Erreur d'affichage : ${e.message}`);
  }
  view.replaceChildren(el);
  document.body.classList.toggle('no-tabbar', onboarding);
  renderTabbar(onboarding ? null : ROUTES[hash].tab);
  window.scrollTo(0, keepScroll ? y : 0);
  lastHash = hash;
}

function scheduleRender() {
  if (scheduled) return;
  scheduled = true;
  queueMicrotask(() => {
    scheduled = false;
    render();
  });
}

function applyTheme() {
  const theme = (store.state.meta.settings && store.state.meta.settings.theme) || 'auto';
  if (theme === 'auto') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
}

function renderFatal() {
  document.body.classList.add('no-tabbar');
  view.replaceChildren(h('div', { class: 'fatal' },
    h('div', { class: 'big-emoji', 'aria-hidden': 'true' }, '🔒'),
    h('h1', {}, 'Stockage indisponible'),
    h('p', {}, "Mes Finances n'arrive pas à accéder au stockage de l'appareil, où vos données sont gardées."),
    h('p', { class: 'muted' }, "Vérifiez que vous n'êtes pas en navigation privée et que le stockage des sites n'est pas bloqué "
      + "dans les réglages du navigateur, puis rouvrez l'application."),
    h('button', { class: 'btn primary', type: 'button', onClick: () => location.reload() }, 'Réessayer')));
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  const params = new URLSearchParams(location.search);
  const local = ['localhost', '127.0.0.1'].includes(location.hostname);
  let enabled = !local;
  try {
    if (params.get('sw') === '1') localStorage.setItem('mf-sw', '1');
    if (params.get('sw') === '0') localStorage.removeItem('mf-sw');
    enabled = enabled || localStorage.getItem('mf-sw') === '1';
  } catch {
    /* storage blocked: keep the default */
  }
  if (!enabled) {
    // During development the cache would hide edits: no service worker on localhost unless asked (?sw=1).
    navigator.serviceWorker.getRegistrations().then((rs) => rs.forEach((r) => r.unregister())).catch(() => {});
    return;
  }
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController) location.reload();
  });
  navigator.serviceWorker.register('./sw.js').then((reg) => {
    const offer = (worker) => showToast('Mise à jour disponible.', {
      actionLabel: 'Recharger', duration: 20000, onAction: () => worker.postMessage('skipWaiting'),
    });
    if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const worker = reg.installing;
      if (!worker) return;
      worker.addEventListener('statechange', () => {
        if (worker.state === 'installed' && navigator.serviceWorker.controller) offer(worker);
      });
    });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) reg.update().catch(() => {});
    });
  }).catch(() => {});
}

async function boot() {
  const params = new URLSearchParams(location.search);
  const adapter = params.has('simulate-storage-error')
    ? { open: () => Promise.reject(new Error('Stockage simulé indisponible')) }
    : createIdbAdapter();
  store = new Store(adapter);
  try {
    await store.load();
    await store.ensureDefaults();
  } catch (e) {
    console.error(e);
    renderFatal();
    return;
  }
  if (['localhost', '127.0.0.1'].includes(location.hostname)) window.__mf = { store, ctx };
  store.subscribe(() => {
    applyTheme();
    scheduleRender();
  });
  window.addEventListener('hashchange', scheduleRender);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) scheduleRender();
  });
  window.addEventListener('unhandledrejection', (e) => {
    showToast(`Erreur : ${(e.reason && e.reason.message) || e.reason}`);
  });
  applyTheme();
  await render();
  if (navigator.storage && navigator.storage.persist) {
    navigator.storage.persisted().then((p) => p || navigator.storage.persist()).catch(() => {});
  }
  registerServiceWorker();
  if (params.has('saisie')) {
    history.replaceState(null, '', location.pathname + location.hash);
    if (store.state.meta.onboardingDone) ctx.openEntry();
  }
}

boot();
