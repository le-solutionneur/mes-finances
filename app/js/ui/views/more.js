import { h } from '../dom.js';
import { pageHead } from '../common.js';

const ENTRIES = [
  { hash: '#/plus/budgets', emoji: '🎯', title: 'Budgets', sub: 'Plafonds mensuels par catégorie' },
  { hash: '#/plus/objectifs', emoji: '🐷', title: 'Objectifs d\'épargne', sub: 'Mettre de côté pour un projet' },
  { hash: '#/plus/prets', emoji: '🤝', title: 'Prêts & emprunts', sub: 'Argent prêté ou emprunté' },
  { hash: '#/plus/recurrentes', emoji: '🔁', title: 'Opérations récurrentes', sub: 'Loyer, salaire, abonnements…' },
  { hash: '#/plus/comptes', emoji: '👛', title: 'Comptes', sub: 'Espèces, Mobile Money, banque, corrections' },
  { hash: '#/plus/categories', emoji: '🏷️', title: 'Catégories', sub: 'Dépenses et entrées' },
  { hash: '#/plus/sauvegarde', emoji: '💾', title: 'Sauvegarde & export', sub: 'Sauvegarder, restaurer, exporter vers Excel' },
  { hash: '#/plus/rappel', emoji: '⏰', title: 'Rappel quotidien', sub: 'Ne plus oublier de noter' },
  { hash: '#/plus/reglages', emoji: '⚙️', title: 'Réglages', sub: 'Thème, version, effacement' },
];

export function render() {
  return h('div', {},
    pageHead('Plus'),
    h('nav', { class: 'card tight menu' }, ENTRIES.map((e) => h('a', { class: 'item', href: e.hash, style: { color: 'inherit', textDecoration: 'none' } },
      h('span', { class: 'emoji', 'aria-hidden': 'true' }, e.emoji),
      h('span', { class: 'main' }, h('div', { class: 'title' }, e.title), h('div', { class: 'sub' }, e.sub)),
      h('span', { class: 'chev', 'aria-hidden': 'true' }, '›')))));
}
