# Mes Finances — Document de conception

*Date : 1er décembre 2026 · Statut : à valider · Nom de travail : « Mes Finances » (modifiable)*

---

## 1. Intention

**Pour qui.** Une seule personne, pour ses finances personnelles, au quotidien. Usage principal sur iPhone, usage secondaire sur un PC Windows.

**Pourquoi.** Aujourd'hui les dépenses et les entrées sont notées « à gauche et à droite » : sur des supports dispersés, parfois oubliées, et la saisie est assez pénible pour être remise à plus tard. Ce qui manque, c'est la **fluidité** : un seul endroit, et un geste de saisie assez rapide pour devenir un réflexe.

**Ce que la personne veut en retirer.** L'état de ses dépenses, de ses entrées d'argent et de son solde, plus tout ce qui aide à piloter : comptes séparés, budgets, opérations récurrentes, épargne, prêts et emprunts, graphiques, sauvegarde et export Excel.

**À quoi on reconnaît la réussite.**
- Noter une dépense prend **moins de 5 secondes** depuis l'écran d'accueil du téléphone.
- Le solde affiché pour chaque compte (espèces, Mobile Money, banque) **correspond à la réalité**.
- À tout moment du mois, on sait combien on a dépensé, par poste, et ce qu'il reste.
- Au bout de quelques semaines, l'application a remplacé les notes éparpillées.

## 2. Objectifs, non-objectifs, anti-objectifs

**Objectifs (version 1, tout compris)**
1. Saisie ultra-rapide des dépenses, entrées et transferts.
2. Plusieurs comptes avec leur propre solde ; transferts entre comptes, avec frais éventuels.
3. Catégories personnalisables.
4. Budgets mensuels par catégorie, avec alertes.
5. Opérations récurrentes proposées à leur date, confirmées d'un geste.
6. Objectifs d'épargne.
7. Suivi de l'argent prêté et emprunté.
8. Statistiques et graphiques (mois en cours et évolution sur 12 mois).
9. Sauvegarde, restauration et export Excel.
10. Rappel quotidien de saisie.

**Non-objectifs (volontairement exclus)**
- Synchronisation automatique entre téléphone et PC, comptes utilisateurs, serveur.
- Plusieurs utilisateurs ou partage.
- Plusieurs devises (tout est en FCFA).
- Import automatique de relevés bancaires ou de SMS Mobile Money ; connexion aux banques.
- Publication sur l'App Store ; notifications push.
- Sous-catégories ; report du reste de budget d'un mois sur l'autre.
- Code PIN dans l'application (le téléphone est déjà verrouillé).

**Anti-objectifs (ce qui serait un échec même si « ça marche »)**
- Une saisie qui demande plus de quelques gestes ou qui fait réfléchir : retour aux bouts de papier.
- Un solde qui dérive de la réalité sans moyen simple de le corriger.
- Une perte de données.
- Une application qui a besoin du réseau pour fonctionner.
- Un écran d'accueil surchargé : les fonctions avancées ne doivent jamais gêner la saisie.

## 3. Contraintes

- **iPhone, sans Mac** → application web installable (« Ajouter à l'écran d'accueil »), pas d'application native.
- **PC Windows sans Node.js** → aucun outil de compilation : HTML, CSS et JavaScript natifs (modules ES), **aucune dépendance externe**, aucune bibliothèque téléchargée. Python 3.12 et Pillow sont disponibles pour les outils annexes (icônes, serveur local de test).
- **Hors connexion complet** après la première ouverture (service worker).
- **Données uniquement sur l'appareil** (IndexedDB). Rien n'est envoyé nulle part.
- **Hébergement statique en HTTPS** obligatoire pour installer l'application sur iPhone (ex. GitHub Pages, gratuit). Seuls les fichiers de l'application y sont publiés, jamais les données.
- **iOS** : une application web sans serveur ne peut pas programmer de notification locale → le rappel passe par l'app Raccourcis de l'iPhone.
- **Monnaie** : FCFA, montants entiers sans décimales, affichés « 12 500 FCFA ».

## 4. Approches envisagées

| Approche | Avantages | Inconvénients | Décision |
|---|---|---|---|
| **A. Application web installable, données locales** | Gratuite, aucun serveur, instantanée, hors ligne, données privées | Le PC a sa propre copie (passage par fichier de sauvegarde) ; rappel via Raccourcis iPhone | **Retenue par l'utilisateur** |
| B. A + base de données en ligne | Synchronisation téléphone/PC, sauvegarde en ligne, notifications possibles | Compte et mot de passe, données chez un tiers, sécurité et maintenance | Écartée pour la v1 ; peut s'ajouter plus tard sur A |
| C. Application iPhone native | Notifications natives | Exige un Mac et un compte développeur Apple (99 $/an) | Écartée |

Pourquoi A : c'est ce qui sert le mieux la fluidité (pas de connexion, ouverture immédiate, marche sans réseau) et les finances ne quittent pas le téléphone. Le modèle de données est conçu pour qu'une synchronisation (B) puisse être ajoutée plus tard sans tout refaire (identifiants uniques, dates de modification).

## 5. Fonctionnalités

### 5.1 Premier lancement
Un court parcours d'accueil (sautable) : créer ses comptes (nom, type, **solde actuel**), choisir ou garder les catégories par défaut. Le solde saisi devient le solde initial du compte à sa **date de début** (aujourd'hui par défaut, modifiable). Comme ce solde inclut déjà tout ce qui s'est passé avant, une opération datée d'avant la date de début du compte est refusée avec un message clair (sinon elle serait comptée deux fois). Ensuite, l'application ouvre directement l'écran d'accueil.

### 5.2 Saisie rapide (le cœur)
- Bouton **« + »** toujours visible au centre de la barre du bas.
- Il ouvre une feuille de saisie avec :
  - le **type** : Dépense (par défaut) / Entrée / Transfert ;
  - le **montant** via un **pavé numérique intégré** grand format (0–9, « 000 », effacer), sans clavier système ; affichage formaté en direct « 12 500 » ;
  - la **catégorie** : grille d'icônes, les **8 plus utilisées** des 90 derniers jours en premier, « Toutes » pour le reste ;
  - le **compte** : le dernier utilisé est présélectionné, modifiable d'un geste ;
  - la **date** : « Aujourd'hui » par défaut, puces « Hier » et « Autre date » ;
  - une **note** facultative sur une ligne.
- **Valider** enregistre, ferme la feuille et affiche « Enregistré — Annuler » pendant 5 secondes.
- Parcours type : **+ → montant → catégorie → Valider**. Toucher une catégorie peut valider directement si le montant est déjà saisi (au choix du développeur, à tester).
- L'adresse `…/?saisie` ouvre directement la feuille de saisie (utilisée par le rappel).

### 5.3 Comptes, transferts et correction de solde
- **Types** : Espèces, Mobile Money, Banque, Autre. Nom libre (« Orange Money », « MTN MoMo », « Compte salaire »…). Ordre et couleur personnalisables.
- **Transfert** : d'un compte A vers un compte B (retrait, dépôt, rechargement), avec des **frais facultatifs**. Les frais sont enregistrés comme une dépense distincte, catégorie « Frais », **prélevée sur le compte de départ** et liée au transfert. Exemple : retrait de 50 000 sur Mobile Money avec 1 000 de frais → Mobile Money −51 000, Espèces +50 000, dépense « Frais » 1 000. Modifier ou supprimer le transfert agit aussi sur ses frais.
- **Corriger le solde** : on saisit le solde réel constaté ; l'application crée une opération d'**ajustement** pour l'écart. C'est le filet de sécurité contre les oublis. Les ajustements apparaissent dans la liste mais sont exclus des totaux de dépenses et d'entrées.
- **Archiver** un compte n'est possible que si son solde est à zéro ; un compte archivé disparaît des écrans mais garde son historique.

### 5.4 Catégories
- Deux familles : dépenses et entrées. Chaque catégorie a un nom, un emoji, une couleur. Modifiables, réordonnables, archivables (jamais supprimées si elles ont servi).
- **Par défaut — dépenses** : Alimentation 🛒, Transport & carburant ⛽, Logement 🏠, Eau & électricité 💡, Téléphone & internet 📱, Santé 💊, Éducation 🎓, Famille 👨‍👩‍👧, Restaurants & sorties 🍽️, Habillement 👕, Dons & cotisations 🤝, Frais 🏦 (catégorie système, utilisée pour les frais de transfert), Divers 📦.
- **Par défaut — entrées** : Salaire 💼, Primes & indemnités 🎁, Ventes 🏷️, Remboursements ↩️, Autres entrées ➕.

### 5.5 Accueil
Dans l'ordre, du plus utile au moins utile :
1. **Solde total** de tous les comptes actifs, avec en dessous « dont mis de côté » (objectifs) et « disponible ».
2. **Soldes par compte** (cartes défilantes).
3. **Ce mois-ci** : entrées, dépenses, différence.
4. **À confirmer** : opérations récurrentes arrivées à échéance (affiché seulement s'il y en a).
5. **Alertes** : budgets à 80 % ou plus, prêts ou emprunts à échéance dépassée (affiché seulement s'il y en a).
6. Mention discrète « Dernière saisie : aujourd'hui / il y a 3 jours ».
7. Bandeau « Pensez à sauvegarder » si la dernière sauvegarde date de plus de 7 jours.

### 5.6 Opérations
- Liste groupée par jour, avec le total de chaque jour ; navigation par mois (‹ décembre 2026 ›).
- Filtres : compte, catégorie, type ; recherche dans les notes.
- Toucher une opération l'ouvre pour la **modifier** ; **supprimer** avec confirmation.

### 5.7 Budgets mensuels
- Un montant mensuel facultatif par catégorie de dépense.
- Pour chaque catégorie budgétée : barre dépensé/budget, reste, couleur (vert < 80 %, orange 80–100 %, rouge > 100 %), et repère du **rythme** (part du mois écoulée) pour voir si l'on dépense trop vite.
- Total des budgets et total dépensé ; navigation par mois.
- Modifier un budget s'applique au mois en cours et aux suivants ; les mois passés gardent le budget qu'ils avaient.

### 5.8 Opérations récurrentes
- Modèle : type (dépense, entrée, transfert), montant, compte(s), catégorie, note.
- Fréquences : **mensuelle** (jour N ; si le mois a moins de N jours, le dernier jour), **hebdomadaire** (jour de la semaine), **annuelle** (jour et mois). Date de début, date de fin facultative, actif/en pause.
- À chaque ouverture, les échéances passées et non traitées apparaissent dans « À confirmer » : **Confirmer** (montant modifiable avant, ex. facture d'électricité variable) ou **Ignorer**. Si plusieurs échéances ont été manquées, chacune est listée. **Rien n'est enregistré sans confirmation.**

### 5.9 Objectifs d'épargne
- Un objectif : nom, emoji, montant cible, échéance facultative.
- On y **met de côté** ou on en **retire** des montants (date, note).
- Ce sont des **enveloppes** : l'argent reste physiquement sur les comptes, les soldes des comptes ne bougent pas. L'accueil affiche « dont mis de côté » et « disponible = solde total − mis de côté ».
- Affichage : progression (%), reste à épargner, **montant mensuel nécessaire** pour tenir l'échéance.
- Un objectif atteint est signalé ; « Clôturer » libère l'enveloppe et l'archive.

### 5.10 Prêts et emprunts
- Une fiche : sens (**J'ai prêté** / **J'ai emprunté**), personne, montant, date, échéance facultative, note, compte concerné.
- La création **fait bouger le compte** (sortie si prêt, entrée si emprunt). Case « Ne pas toucher aux comptes » pour enregistrer une dette qui existait avant l'application.
- **Remboursements partiels** (montant, date, compte) : mouvement inverse sur le compte. Reste dû calculé ; la fiche passe à « Soldé » à zéro.
- Ces mouvements sont **exclus** des totaux de dépenses et d'entrées (prêter n'est pas dépenser).
- Vue de synthèse : « On me doit X » / « Je dois Y » ; échéances dépassées signalées sur l'accueil.

### 5.11 Statistiques et graphiques
- **Répartition des dépenses** du mois par catégorie (barres horizontales triées, montant et %), avec la comparaison avec la moyenne des 3 mois précédents (flèche ↑ ↓).
- **Entrées et dépenses sur 12 mois** (barres groupées) et différence mensuelle.
- **Évolution du solde total** sur 12 mois (courbe).
- Graphiques dessinés en SVG par l'application (aucune bibliothèque). Les valeurs sont lisibles en touchant une barre ou un point.

### 5.12 Sauvegarde, restauration, export Excel
- **Sauvegarder** : fichier JSON complet et versionné, nommé `mes-finances-sauvegarde-AAAA-MM-JJ.json`. Sur iPhone, via la feuille de partage (« Enregistrer dans Fichiers », iCloud Drive) ; sur PC, téléchargement.
- **Restaurer** : choisir un fichier → aperçu (date, nombre d'opérations, comptes) → confirmation → remplace toutes les données. Un fichier invalide est refusé **sans rien modifier**.
- **Exporter vers Excel** (.xlsx) : feuilles Opérations (Date, Type, Montant, Compte, Vers compte, Catégorie, Note), Comptes (soldes), Budgets (mois choisi), Objectifs, Prêts & emprunts. Montants en vrais nombres, dates en vraies dates Excel. Période : tout, une année ou un mois.
- Passer du téléphone au PC (ou l'inverse) = sauvegarder sur l'un, restaurer sur l'autre. **Le téléphone est la référence.**
- L'application demande au navigateur un stockage persistant pour limiter le risque d'effacement automatique.

### 5.13 Rappel quotidien
- Un écran « Configurer le rappel » donne le pas-à-pas pour l'app **Raccourcis** de l'iPhone : Automatisation → Heure de la journée (20 h par défaut) → Ouvrir l'URL `…/?saisie` → Exécuter immédiatement.
- Dans l'application : la mention « Dernière saisie » sur l'accueil.

### 5.14 Réglages
Comptes, catégories, récurrentes, budgets, objectifs, prêts (accès de gestion), sauvegarde et export, thème (automatique/clair/sombre), configuration du rappel, version de l'application, « Effacer toutes les données » (double confirmation).

## 6. Écrans et navigation

Barre du bas, toujours visible : **Accueil · Opérations · [ + ] · Statistiques · Plus**.
« Plus » regroupe Budgets, Objectifs, Prêts & emprunts, Récurrentes, Comptes, Catégories, Sauvegarde, Réglages. Les cartes de l'accueil mènent aussi directement à Budgets, Objectifs et Prêts.

Croquis de l'accueil et de la saisie :

```
┌─────────────────────────────┐   ┌─────────────────────────────┐
│ Solde total                 │   │  Dépense | Entrée | Transfert│
│ 487 500 FCFA                │   │                             │
│ dont mis de côté 150 000    │   │          12 500 FCFA        │
│ disponible       337 500    │   │                             │
│                             │   │ 🛒 ⛽ 🍽️ 📱 💡 🏠 💊 ⋯     │
│ [Espèces 32 000][MoMo 85 500│   │ Compte : Espèces ▾          │
│ ][Banque 370 000]           │   │ [Aujourd'hui] [Hier] [Autre]│
│                             │   │ Note…                       │
│ Décembre : +450 000 −212 300│   │  1   2   3                  │
│                             │   │  4   5   6                  │
│ À confirmer : Loyer 75 000 ✓│   │  7   8   9                  │
│ ⚠ Carburant 86 % du budget  │   │ 000  0   ⌫                  │
│ Dernière saisie : aujourd'hui│  │        [ Valider ]          │
├─────────────────────────────┤   └─────────────────────────────┘
│ Accueil Opér. (+) Stats Plus│
└─────────────────────────────┘
```

Règles d'ergonomie : zones tactiles d'au moins 44 px, texte d'au moins 16 px dans les champs (évite le zoom iPhone), respect des zones sûres de l'iPhone (encoche, barre d'accueil), mode sombre automatique, contrastes lisibles en plein soleil.

## 7. Modèle de données

Base IndexedDB `mes-finances`. Chaque enregistrement a un identifiant unique (UUID), `createdAt` et `updatedAt`. Montants : **entiers positifs en FCFA** ; le sens est porté par le type ou par `direction`. Dates des opérations : chaînes locales `AAAA-MM-JJ`.

| Magasin | Champs principaux |
|---|---|
| `meta` | `schemaVersion`, `lastBackupAt`, réglages (thème, onboarding terminé…) |
| `accounts` | `name`, `type` (cash/mobile/bank/other), `initialBalance`, `startDate`, `color`, `order`, `archived` |
| `categories` | `name`, `kind` (expense/income), `emoji`, `color`, `order`, `archived`, `system` (ex. `fees`) |
| `transactions` | `type` (expense/income/transfer/adjustment/debt), `date`, `amount`, `accountId`, `toAccountId` (transfert), `categoryId` (dépense/entrée), `direction` (in/out, pour adjustment et debt), `note`, `linkedId` (frais ↔ transfert), `debtId`, `recurringId` |
| `budgets` | `categoryId`, `month` (AAAA-MM, mois d'effet), `amount` (0 = plus de budget) |
| `recurring` | `type`, `amount`, `accountId`, `toAccountId`, `categoryId`, `note`, `freq` (monthly/weekly/yearly), `day`, `weekday`, `month`, `startDate`, `endDate`, `lastHandledDate`, `active` |
| `goals` | `name`, `emoji`, `target`, `deadline`, `archived`, `achievedAt` |
| `goalMoves` | `goalId`, `amount`, `direction` (in/out), `date`, `note` |
| `debts` | `direction` (lent/borrowed), `person`, `amount`, `date`, `dueDate`, `note`, `accountId`, `affectsAccounts`, `closedAt` |

Les mouvements de compte d'un prêt/emprunt (création et remboursements) sont des `transactions` de type `debt` reliées par `debtId`. Les migrations de schéma sont numérotées et appliquées au démarrage.

## 8. Règles de calcul

- **Solde d'un compte** = `initialBalance` + entrées − sorties, où :
  - entrées : `income` ; `transfer` vers ce compte ; `adjustment` in ; `debt` in ;
  - sorties : `expense` (frais compris) ; `transfer` depuis ce compte ; `adjustment` out ; `debt` out.
- **Solde total** = somme des soldes des comptes non archivés.
- **Mis de côté** = Σ(`goalMoves` in) − Σ(`goalMoves` out) des objectifs non archivés. **Disponible** = solde total − mis de côté.
- **Dépenses d'une période** = Σ `expense` datées dans la période. **Entrées** = Σ `income`. Les transferts, ajustements, dettes et objectifs sont exclus.
- **Budget du mois M** pour une catégorie = l'enregistrement `budgets` le plus récent dont `month` ≤ M. Alerte à partir de 80 %.
- **Rythme** = jour du mois / nombre de jours du mois.
- **Reste dû** d'un prêt/emprunt = `amount` − Σ remboursements.
- **Mensualité nécessaire** d'un objectif = arrondi supérieur de (cible − mis de côté) / nombre de mois restants jusqu'à l'échéance (mois en cours inclus).
- **Échéances récurrentes** : toutes les dates de la règle comprises entre le lendemain de `lastHandledDate` (ou `startDate`) et aujourd'hui, bornées par `endDate`. Confirmer ou ignorer une échéance fait avancer `lastHandledDate`.
- Les mois sont des mois civils ; la semaine commence le lundi.

## 9. Architecture technique

```
MesFinances/
├── app/                      ← ce qui est publié
│   ├── index.html
│   ├── manifest.webmanifest
│   ├── sw.js                 ← service worker (cache de l'application, hors ligne)
│   ├── icons/                ← PNG 180/192/512 + maskable (générés par Python)
│   ├── css/app.css
│   └── js/
│       ├── app.js            ← démarrage, routeur (#/accueil, #/operations…)
│       ├── db.js             ← accès IndexedDB, migrations
│       ├── store.js          ← données en mémoire + écriture immédiate en base
│       ├── logic/            ← calculs purs, sans DOM : money, dates, balances,
│       │                        budgets, recurring, goals, debts, stats
│       ├── io/               ← backup (JSON), xlsx (écriture XML + ZIP + CRC32)
│       └── ui/               ← écrans, feuille de saisie, pavé, graphiques SVG, toasts
├── tests/                    ← tests des calculs, exécutés dans le navigateur
├── tools/                    ← scripts Python : icônes, serveur local
└── docs/                     ← ce document, le plan
```

- **Données en mémoire** : tout est chargé au démarrage (quelques milliers d'opérations par an, négligeable) ; chaque modification est écrite immédiatement dans IndexedDB ; les soldes et totaux sont recalculés à la volée.
- **Calculs isolés** dans `logic/` : fonctions pures, testables sans interface.
- **Service worker** : mise en cache de l'application au premier chargement ; nouvelle version détectée → message « Mise à jour disponible — Recharger ».
- **Export Excel** écrit à la main (format .xlsx = XML compressé dans un ZIP) puisqu'aucune bibliothèque n'est utilisée.
- **Aucun appel réseau** en dehors du chargement des fichiers de l'application.

## 10. Qualité et vérification

- **Tests automatiques** des calculs (`tests/`, lancés dans le navigateur faute de Node.js), au minimum : soldes avec tous les types d'opérations ; frontières de mois ; budgets par mois d'effet ; récurrentes (31 du mois en février, hebdomadaire, annuelle, rattrapage de plusieurs échéances, date de fin) ; mensualité d'objectif ; remboursements partiels ; sauvegarde → restauration à l'identique ; fichier invalide refusé sans modification.
- **Export Excel** vérifié en l'ouvrant réellement dans Excel sur le PC.
- **Parcours vérifiés** dans le navigateur au format téléphone : premier lancement, saisie en 3 gestes, transfert avec frais, correction de solde, confirmation d'une récurrente, fonctionnement hors ligne, sauvegarde/restauration.
- Vérification finale sur l'iPhone par l'utilisateur après mise en ligne (installation, saisie, hors ligne, rappel).

## 11. Mise en ligne

- Hébergement statique gratuit en HTTPS, de préférence **GitHub Pages** (nécessite un compte GitHub de l'utilisateur ; le dépôt est public, il ne contient que le code, aucune donnée). Alternative : Netlify ou Cloudflare Pages. Choix à faire au moment de la mise en ligne.
- Installation sur iPhone : ouvrir l'adresse dans Safari → Partager → « Sur l'écran d'accueil ».
- Un `README` explique l'installation, la sauvegarde et la mise à jour.

## 12. Décisions prises par le concepteur (à vérifier)

Ces choix n'ont pas été discutés ; ils sont proposés et peuvent être corrigés :

1. **Objectifs d'épargne = enveloppes** : mettre de côté ne change pas les soldes des comptes ; l'accueil montre « disponible ».
2. **Prêts et emprunts font bouger les comptes**, mais ne comptent ni comme dépense ni comme entrée.
3. **Récurrentes jamais enregistrées sans confirmation**, montant modifiable au moment de confirmer.
4. **Frais de transfert** (ex. retrait Mobile Money) enregistrés comme une dépense « Frais ».
5. **Correction de solde** par opération d'ajustement, exclue des statistiques.
6. **Rappel** via l'app Raccourcis de l'iPhone, 20 h par défaut.
7. **Catégories par défaut** listées en 5.4.
8. **Pas de code PIN**, pas de report de budget, pas de sous-catégories.
9. **Le téléphone est la référence** ; le PC sert surtout à consulter ou exporter, via une restauration de sauvegarde.
10. **Appareil** : iPhone (déduit d'échanges précédents) ; l'application fonctionne aussi sur Android sans changement.
11. **Frais de transfert prélevés sur le compte de départ** ; modifier ou supprimer un transfert agit aussi sur ses frais.
12. **Pas d'opération antérieure à la date de début d'un compte** (le solde initial l'inclut déjà).

## 13. Laissé au développeur

Le style visuel précis (couleurs, typographie, animations), les textes des écrans vides, l'emplacement exact des réglages dans « Plus », la validation directe au toucher d'une catégorie (à tester), le découpage fin des modules, et le rendu détaillé des graphiques — dans le respect des anti-objectifs et des règles d'ergonomie ci-dessus.
