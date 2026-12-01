# Mes Finances

Application personnelle de suivi financier : dépenses, entrées, soldes par compte (espèces, Mobile Money, banque), budgets mensuels, opérations récurrentes, objectifs d'épargne, prêts et emprunts, statistiques, sauvegarde et export Excel.

- Fonctionne **sans connexion** une fois installée.
- Les données restent **uniquement sur l'appareil** (rien n'est envoyé nulle part).
- Aucune bibliothèque externe : HTML, CSS et JavaScript simples.

## Utiliser l'application sur le PC (test local)

```powershell
python tools/serve.py
```

Puis ouvrir <http://localhost:8765/app/> dans Edge ou Chrome.

## Lancer les tests

```powershell
python tools/run_tests.py
```

Les tests tournent dans Microsoft Edge sans interface. Résultat attendu : `PASS … FAIL 0`.
Pour vérifier l'export Excel dans le vrai Excel : `python tools/check_xlsx.py` (ou `python tools/check_xlsx.py chemin\fichier.xlsx`).

## Mettre l'application en ligne (pour l'installer sur l'iPhone)

L'iPhone n'installe une application web que depuis une adresse **HTTPS**. Le plus simple et gratuit : **GitHub Pages**.

1. Créer un compte GitHub, puis un dépôt (par exemple `mes-finances`).
2. Y publier le **contenu du dossier `app/`** (c'est lui l'application ; le dépôt ne contient que du code, jamais tes données).
3. Dans le dépôt : *Settings → Pages* → source « Deploy from a branch », branche `main`, dossier racine.
4. L'adresse sera du type `https://<ton-compte>.github.io/mes-finances/`.

## Installer sur l'iPhone

1. Ouvrir l'adresse dans **Safari**.
2. Bouton **Partager** → **Sur l'écran d'accueil** → Ajouter.
3. Ouvrir l'application depuis son icône (et non depuis Safari : l'application installée garde ses propres données).

## Rappel du soir

Dans l'app **Rappels** de l'iPhone : créer « Noter mes dépenses », heure 20:00, répéter « Tous les jours ». Le détail est dans l'application : *Plus → Rappel quotidien*.

## Sauvegarder et passer du téléphone au PC

- *Plus → Sauvegarde & export → Sauvegarder maintenant* : sur iPhone, choisir **Enregistrer dans Fichiers** (iCloud Drive).
- Sur l'autre appareil : *Restaurer une sauvegarde* (ou, au premier lancement, « J'ai une sauvegarde à restaurer »).
- Le téléphone reste la référence : restaurer remplace toutes les données de l'appareil.
- L'accueil rappelle de sauvegarder quand la dernière sauvegarde a plus de 7 jours.

## Publier une nouvelle version

1. Augmenter le numéro dans `app/js/version.js` (`APP_VERSION`) **et** dans `app/sw.js` (`VERSION`) — les tests vérifient qu'ils sont identiques et que chaque fichier de `app/` est bien listé dans `sw.js`.
2. Lancer les tests, puis republier le dossier `app/`.
3. Sur l'iPhone, l'application affiche « Mise à jour disponible — Recharger ».

## Organisation du code

| Dossier | Rôle |
|---|---|
| `app/js/logic/` | Calculs purs (montants, dates, soldes, budgets, récurrentes, objectifs, prêts, statistiques) |
| `app/js/data/` | Stockage IndexedDB et `Store` (validation, écriture, notifications) |
| `app/js/io/` | Sauvegarde JSON, export Excel (.xlsx écrit sans bibliothèque) |
| `app/js/ui/` | Écrans, feuille de saisie, pavé numérique, graphiques SVG |
| `tests/` | Tests automatiques (exécutés dans le navigateur) |
| `tools/` | Serveur local, lanceur de tests, icônes, contrôle Excel |
| `docs/` | Conception et plan de développement |

Sur `localhost`, le mode hors ligne (service worker) est désactivé pour que chaque modification soit visible ; `?sw=1` l'active, `?sw=0` le retire.
