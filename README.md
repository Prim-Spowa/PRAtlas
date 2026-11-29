# 🗺️ PRAtlas

**Carte de risque d'une pull request fullstack Angular + Spring Boot, vue côté tests.**

Quand une PR modifie vingt fichiers, la vraie question du relecteur est : *quels changements sont couverts par des tests, lesquels ne le sont pas, et que dois-je relancer en premier ?* PRAtlas répond à cette question en lisant le diff de la PR, sans exécuter ton code.

## Ce que fait l'outil

1. **Lit le diff** de la pull request (via `git diff`, ou un fichier de diff fourni).
2. **Classe chaque fichier modifié** : composant, service, garde ou intercepteur Angular ; contrôleur, service, repository ou configuration de sécurité Spring ; fichier de configuration (`pom.xml`, `package.json`, `application.yml`…) ; documentation et styles (ignorés).
3. **Retrouve les tests liés** parmi les fichiers du dépôt :
   - **Jasmine** : `cart.component.ts` / `.html` / `.scss` → `cart.component.spec.ts`
   - **JUnit** : `src/main/java/.../OrderService.java` → `src/test/java/.../OrderServiceTest.java`, `OrderServiceTests.java`, `OrderServiceIT.java`
   - **Cypress** : rapprochement par nom fonctionnel (`OrderController`, `order.service.ts` → `cypress/e2e/order.cy.ts`). C'est une heuristique, donc indiquée « probable ».
4. **Note le risque** de chaque fichier (voir ci-dessous) et les classe du plus au moins risqué.
5. **Produit** une carte lisible : fichiers classés par risque, tests à relancer en priorité, tests manquants avec le nom du fichier à créer.
6. **Commente la PR** sur GitHub (un seul commentaire, mis à jour à chaque push).

## Exemple de sortie

```
PRAtlas : risque global élevé · 4 fichiers analysés sur 4
  🔴 3 · 🟠 1 · 🟢 0 · sans test : 2 · tests modifiés : 0

Carte de risque :
  🔴  12.8  back/src/main/java/com/x/SecurityConfig.java  (7 lignes, aucun test)
  🔴  12.5  back/src/main/java/com/x/UserService.java  (41 lignes, aucun test)
  🔴   8.2  front/src/app/pay.service.ts  (26 lignes, test existant, non modifié)
  🟠   5.6  front/src/app/cart.component.ts  (31 lignes, test existant, non modifié)

Tests à relancer en priorité :
  1. front/src/app/pay.service.spec.ts
  2. front/src/app/cart.component.spec.ts
  3. front/cypress/e2e/cart.cy.ts

Tests manquants :
  back/src/main/java/com/x/SecurityConfig.java
    → à créer : back/src/test/java/com/x/SecurityConfigTest.java
  back/src/main/java/com/x/UserService.java
    → à créer : back/src/test/java/com/x/UserServiceTest.java
```

## Comment le risque est calculé

```
score = poids du type de fichier × facteur de taille × facteur de couverture
```

| Élément | Valeurs |
|---|---|
| **Poids du type** | Sécurité / authentification Spring : 4 · contrôleur, service, repository Spring ; service, garde, intercepteur Angular : 3 · composant, routage, configuration, entité : 2 · template, pipe, module : 1,5 · modèle TypeScript : 0,5 · styles, docs, images : 0 (ignorés) |
| **Facteur de taille** | `1 + log10(1 + lignes modifiées) / 1,5` : un gros changement pèse plus, sans exploser |
| **Facteur de couverture** | aucun test : ×2 · test existant mais non modifié dans la PR : ×1,4 · test modifié dans la PR : ×0,6 |

Un fichier supprimé compte pour 40 % de son poids. Niveaux : 🔴 élevé à partir de **7**, 🟠 moyen à partir de **3,5**, 🟢 faible en dessous. Le risque global est le niveau le plus haut parmi les fichiers.

Ce score est un **guide de relecture**, pas une mesure de qualité : il ne sait pas si un test existant vérifie réellement le changement, seulement qu'il existe et qu'il porte le bon nom.

## Installation

```bash
git clone https://github.com/Prim-Spowa/PRAtlas.git
cd PRAtlas
npm install
npm run build
```

Il faut Node.js 20 ou plus et Git. La commande est ensuite `node dist/cli.js` (ou `pratlas` après un `npm link`).

## Utilisation

Depuis la racine de ton dépôt, sur la branche de la PR :

```bash
# Comparer à origin/main (défaut)
pratlas

# Comparer à une autre branche
pratlas --base origin/develop

# Rendu Markdown ou JSON
pratlas --format markdown
pratlas --format json --output pratlas.json

# Analyser un diff déjà enregistré (ou lu sur l'entrée standard)
git diff main...HEAD > pr.diff
pratlas --diff pr.diff
git diff main...HEAD | pratlas --diff -
```

| Option | Rôle |
|---|---|
| `--base <réf>` | Branche de comparaison (défaut `origin/main`). Le diff est calculé depuis le point de divergence (`base...HEAD`). |
| `--diff <fichier>` | Lit un diff unifié au lieu d'appeler `git` (`-` pour l'entrée standard). |
| `--repo <dossier>` | Racine du dépôt (défaut : dossier courant). |
| `--format <f>` | `text` (défaut), `markdown` ou `json`. |
| `--output <fichier>` | Écrit le rendu dans un fichier. |
| `--comment` | Publie ou met à jour le commentaire sur la PR GitHub. |
| `--pr <n>` | Numéro de PR (sinon lu dans l'événement GitHub Actions). |
| `--fail-on-high` | Code de sortie `1` si le risque global est élevé. |

Codes de sortie : `0` tout va bien, `1` risque élevé avec `--fail-on-high`, `2` erreur d'utilisation (base introuvable, jeton manquant…).

## GitHub Action

Exemple de workflow, à placer dans `.github/workflows/pratlas.yml` du dépôt à analyser :

```yaml
name: PRAtlas
on:
  pull_request:

permissions:
  contents: read
  pull-requests: write   # nécessaire pour poster le commentaire

jobs:
  pratlas:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0   # nécessaire pour calculer le diff avec la branche cible
      - uses: Prim-Spowa/PRAtlas@main
        with:
          comment: "true"
          fail-on-high: "false"
```

| Entrée | Rôle |
|---|---|
| `base` | Branche de comparaison (défaut : `origin/<branche cible de la PR>`). |
| `comment` | `"true"` pour commenter la PR (défaut). |
| `fail-on-high` | `"true"` pour faire échouer le job si le risque est élevé (défaut `"false"`). |
| `github-token` | Jeton utilisé pour commenter (défaut : `github.token`). |

Le commentaire est identifié par un marqueur invisible : à chaque nouveau push, PRAtlas **met à jour** son commentaire au lieu d'en ajouter un nouveau. La carte est aussi ajoutée au résumé du job. Sur une PR venant d'un fork, le jeton est en lecture seule et le commentaire ne peut pas être posté (le résumé du job reste disponible).

## Architecture

```
src/
├── diff.ts       lecture du diff unifié (fichiers, lignes ajoutées / supprimées, renommages)
├── classify.ts   type de chaque fichier (Angular, Spring, tests, config…) et poids de risque
├── mapping.ts    recherche des tests liés (Jasmine, JUnit, Cypress)
├── risk.ts       calcul du score, de la couverture et de la liste des tests à relancer
├── format.ts     rendu console et Markdown
├── git.ts        appels à git (diff, liste des fichiers)
├── github.ts     création / mise à jour du commentaire de PR
├── cli.ts        ligne de commande
└── *.test.ts     tests (node:test), dont des tests sur de vrais dépôts Git temporaires
```

Aucune dépendance d'exécution : TypeScript et `@types/node` ne servent qu'à la compilation.

## Développement

```bash
npm install
npm test        # compile puis lance les tests
```

## Limites connues

- Les conventions de nommage supposées sont les plus courantes (`*.spec.ts` à côté du source, `src/test/java` en miroir de `src/main/java`). Un projet qui range ses tests ailleurs verra ses tests signalés comme manquants.
- Le rapprochement Cypress se fait par le nom, sans exécuter l'application : il peut manquer un test pertinent ou en proposer un hors sujet, d'où la mention « probable ».
- PRAtlas ne mesure pas la couverture de code réelle (lignes exécutées). Il répond à « existe-t-il un test lié, et a-t-il été touché ? ».
- Le diff est lu depuis Git : il faut un historique suffisant (`fetch-depth: 0` en CI).

## Licence

MIT, voir [LICENSE](LICENSE).
