# Mes Finances — Conseiller intégré (conception courte)

*1er décembre 2026 · Statut : à valider · Complète `2026-12-01-mes-finances-design.md`*

## Intention

L'utilisateur veut que l'application l'aide et lui donne de bons conseils. Il a écarté l'assistant IA en ligne (compte développeur, clé, envoi de données) au profit d'un **conseiller intégré** :
- calculé sur le téléphone, à partir de ses propres données ;
- fonctionnant sans réseau ;
- sans que rien ne quitte l'appareil.

**Objectifs**
- Des repères concrets et chiffrés, au bon moment, sur l'Accueil.
- Le tutoiement dans **toute** l'application.

**Non-objectifs**
- Pas de conversation libre ni d'IA.
- Pas de bouton pour masquer un conseil (version suivante si besoin).

**Anti-objectifs**
- Des conseils faux ou anxiogènes sur peu de données. Un conseil ne s'affiche que s'il repose sur assez d'historique.
- Une recommandation personnalisée de placement (quel produit, combien, où). Je ne suis pas conseiller financier agréé, et l'application ne doit pas jouer ce rôle.

## Approches

| Approche | Pour | Contre | Décision |
|---|---|---|---|
| **Règles calculées sur l'appareil** (module de calcul pur, testé) | Privé, hors ligne, gratuit, chiffres exacts, testable | Conseils à formulation fixe | **Retenue** |
| Assistant IA en ligne (Claude) | Dialogue libre | Clé API payante, données envoyées, réseau | Écartée par l'utilisateur |
| Bilan à copier vers l'app Claude | Aucun coût | Pas intégré | Écartée |

## Où les conseils apparaissent

- **Accueil :** une carte « Conseils » sous « Ce mois-ci », avec les **3 plus importants** (alerte, puis attention, puis information, puis bonne nouvelle) et un lien « Voir tous les conseils ».
- **Écran « Conseils »** (lien depuis l'Accueil et depuis Plus) :
  - la liste complète, chaque conseil avec son explication ;
  - puis la rubrique **« Avant de placer »**.

## Les conseils (seuils = choix du concepteur)

| # | Conseil | Quand il s'affiche | Niveau |
|---|---|---|---|
| 1 | **Projection de fin de mois** : « À ce rythme, tu dépenseras environ X ce mois-ci, plus que tes entrées habituelles (Y). » | À partir du 5 du mois, si la projection dépasse les entrées du mois ou leur moyenne sur 3 mois | attention |
| 2 | **Catégorie qui dérape** : « Alimentation : 51 000 déjà, contre 35 000 d'habitude à cette date. » | Plus de 30 % et d'au moins 5 000 FCFA au-dessus de la moyenne sur 3 mois ramenée au jour du mois ; 2 catégories au maximum | attention |
| 3 | **Budget consommé trop vite** | Entre 50 et 80 % du budget, et plus de 15 points au-dessus de la part du mois écoulée (au-delà de 80 %, les alertes existantes prennent le relais) | information |
| 4 | **Bilan du mois précédent** : « Bravo, tu as gardé 18 % de tes entrées en novembre » ou « En novembre, tu as dépensé X de plus que tes entrées » | Les 10 premiers jours du mois, s'il y a eu des entrées le mois précédent | bonne nouvelle / attention |
| 5 | **Objectif d'épargne** : « Fête : il reste X à mettre de côté ce mois-ci pour tenir l'échéance » ; « Fête : échéance dépassée » | Objectif avec échéance, montant du mois pas encore atteint | information / attention |
| 6 | **Prêts** : « Paul te doit X depuis le … : pense à le relancer » ; « Remboursement de X à Awa prévu le … » | Prêt accordé en retard ; emprunt à rembourser dans les 7 jours | attention / information |
| 7 | **Matelas de sécurité** : « Ton disponible couvre X mois de dépenses ; un repère courant est 3 mois » | Au moins un mois complet de dépenses connu | attention si moins d'1 mois, information si moins de 3 mois, bonne nouvelle au-delà |
| 8 | **Frais de transfert** : « X de frais ce mois-ci : regrouper tes retraits peut les réduire » | Frais du mois ≥ 2 000 FCFA | information |
| 9 | **Oubli de saisie** : « Rien noté depuis N jours : des dépenses à ajouter ? » | Aucune saisie depuis 2 jours ou plus | information |

« Disponible » = solde total − montants mis de côté (comme sur l'Accueil). Les moyennes sur 3 mois ne comptent que les mois réellement suivis.

## Rubrique « Avant de placer »

Des repères **généraux**, ce n'est pas un conseil en placement :
- **Le chiffre :** « Au-delà d'un matelas de 3 mois de dépenses, X FCFA de ton disponible ne sont réservés à rien. » Si X ≤ 0, la phrase dit plutôt de constituer d'abord ce matelas.
- **Une liste de contrôle calculée :**
  - matelas de 3 mois atteint ;
  - aucun emprunt en cours ;
  - aucun prêt accordé en retard.
- **Des principes rappelés :**
  - ne placer que de l'argent dont tu n'auras pas besoin avant longtemps ;
  - plus un rendement promis est élevé, plus le risque l'est ;
  - te méfier de tout rendement « garanti » élevé et des intermédiaires non agréés ;
  - comparer les frais ;
  - ne pas tout mettre au même endroit.
- **Une mention fixe :** « Avant de choisir un produit, demande l'avis d'un conseiller agréé (banque, société de bourse agréée). »

Aucun nom de produit, aucune répartition, aucun montant à placer n'est recommandé.

## Tutoiement

Tous les textes de l'application passent au « tu » : écrans, messages d'erreur, rappels. Les tests qui vérifient des messages exacts sont mis à jour en conséquence.

## Construction (laissé au développeur, dans ce cadre)

- **Un module de calcul pur**, `app/js/logic/advice.js`, testé règle par règle : `adviceList(state, today) → { id, level, emoji, title, text, href? }[]`, trié par niveau puis par priorité.
- **Les vues :** carte Accueil, écran `#/plus/conseils`, entrée dans Plus.
- **La rubrique « Avant de placer » :** `beforeInvesting(state, today)` dans le même module.
