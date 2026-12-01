# Mes Finances

Application personnelle de suivi financier :
- dépenses, entrées et soldes par compte (espèces, Mobile Money, banque) ;
- budgets, opérations récurrentes, objectifs d'épargne, prêts et emprunts ;
- statistiques, conseils, sauvegarde et export Excel.

Elle fonctionne **hors connexion** une fois installée, et les données restent **uniquement sur l'appareil**.

## Pile technique

- **Base :** React + TypeScript, compilés avec **Vite**.
- **Navigation :** **TanStack Router**, avec une route par fichier dans `src/routes`, en mode « hash » pour fonctionner sur n'importe quel hébergement statique.
- **Cache :** **TanStack Query**, seul cache de l'application. Une requête contient toutes les données ; les commandes la mettent à jour après l'écriture en base.
- **Stockage :** **IndexedDB**, même base que la version 1 : les données et sauvegardes v1 restent compatibles. Chaque commande s'écrit en une seule transaction, tout ou rien.
- **Hors ligne :** **vite-plugin-pwa**, qui génère le service worker et le manifeste, avec un message « Mise à jour disponible ».
- **Styles :** **Tailwind CSS v4**, avec des couleurs en variables CSS pour les thèmes clair et sombre.
- **Tests :** **Vitest** (+ jsdom, fake-indexeddb).

## Organisation

```
src/
  routes/                 écrans : composition uniquement
  modules/<module>/
    lib/                  règles métier pures + commandes (testées)
    hooks/                branchement TanStack Query, état des formulaires
    components/           composants du module (aucun calcul métier)
  shared/
    lib/                  montants, dates, types, IndexedDB, commandes
    hooks/                useFinanceData, useCommand, useAction
    components/ui|layout|form
```

Les modules sont accounts, transactions, categories, budgets, recurring, goals, debts, stats, advice, backup, settings et onboarding.

Une **commande** est une fonction pure `(données, env, entrée) → changement`. Le hook `useCommand` l'applique à IndexedDB, puis met le cache à jour. Les commandes s'exécutent l'une après l'autre, et un double appui est ignoré.

## Commandes

Node.js est installé en version portable dans `%LOCALAPPDATA%\Programs\nodejs` (dans le PATH utilisateur).

```powershell
npm run dev
```

```powershell
npm test
```

```powershell
npm run build
```

```powershell
npm run preview
```

- `npm run dev` : développement, sur <http://localhost:5173>.
- `npm test` : tests.
- `npm run build` : compilation dans `dist/` (à publier), puis vérification des types.
- `npm run preview` : aperçu de la version compilée, hors ligne compris.

Pour vérifier l'export dans le vrai Excel : générer l'échantillon avec `XLSX_OUT` (voir `tools/check_xlsx.py`), puis lancer `python tools/check_xlsx.py tests-out/sample.xlsx`.

## Mise en ligne et installation sur iPhone

1. Lancer `npm run build`, puis publier **le contenu de `dist/`** sur un hébergement HTTPS gratuit (GitHub Pages, Netlify, Cloudflare Pages). Seul le code est publié, jamais les données.
2. Sur l'iPhone, ouvrir l'adresse dans **Safari**, puis Partager → **Sur l'écran d'accueil**.
3. Ouvrir l'application depuis son icône. L'application installée garde ses propres données, séparées de Safari.

## Rappel du soir

Dans l'app **Rappels** de l'iPhone, créer « Noter mes dépenses » à 20:00, avec la répétition « Tous les jours ». Le détail est dans *Plus → Rappel quotidien*.

## Sauvegarde et passage téléphone ↔ PC

- *Plus → Sauvegarde & export → Sauvegarder maintenant*. Sur iPhone, choisir « Enregistrer dans Fichiers ».
- Sur l'autre appareil, choisir « Restaurer » (ou, au premier lancement, « J'ai une sauvegarde à restaurer »).
- Le téléphone reste la référence.
- Les sauvegardes de la version 1 se restaurent dans la version 2.
