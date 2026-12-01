// Daily reminder guide (spec §5.13, adapted: see the note below).
// On iPhone a home-screen web app keeps its own storage, separate from Safari: a Shortcuts
// « Open URL » action would open Safari on an empty copy. A daily reminder in the Reminders
// app is reliable; the ?saisie address stays useful on Android and computers.
import { h } from '../dom.js';
import { showToast } from '../toast.js';
import { pageHead } from '../common.js';

export function render() {
  const url = `${location.origin}${location.pathname}?saisie`;
  const step = (n, text) => h('li', { style: { marginBottom: '8px' } }, h('strong', {}, `${n}. `), text);
  return h('div', {},
    pageHead('Rappel quotidien', { back: '#/plus' }),
    h('section', { class: 'card stack' },
      h('h3', {}, 'Sur iPhone'),
      h('p', {}, 'Le plus fiable est un rappel répété chaque soir dans l\'app Rappels :'),
      h('ol', { style: { listStyle: 'none', padding: '0', margin: '0' } },
        step(1, 'Ouvrez l\'app Rappels et créez un rappel « Noter mes dépenses ».'),
        step(2, 'Touchez ⓘ, activez « Date » et « Heure », choisissez 20:00.'),
        step(3, 'Dans « Répéter », choisissez « Tous les jours ».'),
        step(4, 'Le soir, touchez la notification puis l\'icône Mes Finances : la saisie est à un geste (bouton +).')),
      h('p', { class: 'small muted' }, 'Un raccourci « Ouvrir l\'URL » ouvrirait Safari et non l\'application installée, '
        + 'qui garde ses données à part : utilisez plutôt l\'icône de l\'écran d\'accueil.')),
    h('section', { class: 'card stack' },
      h('h3', {}, 'Sur Android ou ordinateur'),
      h('p', { class: 'small muted' }, 'Cette adresse ouvre directement la saisie (raccourci, favori, rappel avec lien) :'),
      h('code', { style: { display: 'block', wordBreak: 'break-all', background: 'var(--surface-2)', padding: '10px', borderRadius: '10px' } }, url),
      h('button', {
        class: 'btn secondary block', type: 'button',
        onClick: async () => {
          try {
            await navigator.clipboard.writeText(url);
            showToast('Adresse copiée.');
          } catch {
            showToast('Copie impossible : sélectionnez l\'adresse à la main.');
          }
        },
      }, "Copier l'adresse")),
    h('p', { class: 'small muted', style: { textAlign: 'center' } }, 'L\'accueil affiche aussi la date de votre dernière saisie.'));
}
