# FlowOps

[![CI](https://github.com/LePo0/FlowOps/actions/workflows/ci.yml/badge.svg)](https://github.com/LePo0/FlowOps/actions/workflows/ci.yml)
[![Déploiement](https://github.com/LePo0/FlowOps/actions/workflows/deploy.yml/badge.svg)](https://github.com/LePo0/FlowOps/actions/workflows/deploy.yml)

Éditeur visuel de workflows d'API, avec moteur d'exécution, historique et débogage. On assemble des nœuds sur un canvas (requête HTTP, condition, transformation), on exécute, et on voit ce que chaque nœud a reçu, produit ou refusé.

**[Essayer la démo → flowops.vincent-angoulvant.fr](https://flowops.vincent-angoulvant.fr)** : sans inscription, trois workflows d'exemple sont prêts à exécuter. Par où commencer : [trois scénarios de deux minutes](docs/demo.md).

![Un workflow exécuté : chaque nœud affiche son statut, le panneau de droite la sortie du nœud sélectionné](docs/images/exemple_flow.png)

## Ce que montre le projet

- **Un moteur d'exécution** en TypeScript pur : validation du graphe, tri topologique, branches, références entre nœuds (`{{species.body.evolution_chain.url}}`), échéance globale. Près de 200 tests, sans réseau.
- **Le débogage au cœur de l'interface** : statut, entrée réellement envoyée, sortie et cause technique de chaque échec ; historique qui garde le graphe tel qu'il a tourné, et relance à l'identique.
- **La sécurité d'un service qui appelle des URL choisies par l'utilisateur** : politique réseau contre la SSRF, vérifiée sur l'adresse IP contactée et à chaque redirection, lecture des réponses bornée, scénarios d'attaque écrits avant le code ([détail](docs/security/http-node.md)).
- **Une démo publique sans compte**, mais sans compte partagé : chaque visiteur a sa session privée, avec des quotas, et peut la transformer en vrai compte ([détail](docs/security/demo-sessions.md)).
- **Une chaîne complète jusqu'à la production** : CI (lint, types, tests unitaires et d'intégration, tests de bout en bout Playwright, image Docker), déploiement automatique sur des offres gratuites, sans service facturé ([détail](deploy/README.md)).

Les choix et ce qui a été écarté : [docs/decisions.md](docs/decisions.md).

| Un nœud en échec : message, entrée utilisée, nœuds suivants ignorés             | L'historique : chaque exécution, nœud par nœud, et sa relance   |
| ------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| ![Exemple 3 : la requête échoue sur une référence vide](docs/images/erreur.png) | ![Fenêtre Historique d'un workflow](docs/images/historique.png) |

## Stack

| Partie     | Technologies                                                                            |
| ---------- | --------------------------------------------------------------------------------------- |
| Éditeur    | React, React Flow, Zustand, Vite                                                        |
| API        | Node.js 24, Express 5, Zod, Prisma 7, PostgreSQL                                        |
| Contrat    | Schémas Zod partagés entre l'éditeur et l'API (`packages/shared`)                       |
| Comptes    | Firebase Authentication (Google, email, sessions anonymes), jetons vérifiés avec `jose` |
| Tests      | Vitest, Supertest, Playwright avec l'émulateur Firebase                                 |
| Production | Cloudflare Workers (Durable Object), Neon, Firebase Auth, GitHub Actions, Docker        |

## Fonctionnalités

- **Session de démo** : sans compte, le visiteur arrive directement dans l'éditeur, avec trois workflows d'exemple enregistrés (historique et relance compris). Quotas réduits, session supprimée après 7 jours sans visite ; il peut la transformer en vrai compte sans perdre ses workflows.
- **Comptes** (Firebase Authentication) : connexion Google ou email/mot de passe, inscription avec vérification de l'adresse, mot de passe oublié. Chaque utilisateur ne voit que ses workflows et ses exécutions.
- **Canvas** (React Flow) : ajout, connexion et configuration des nœuds ; les connexions impossibles (cycle, arête vers le déclencheur…) sont refusées pendant le tracé.
- **Nœuds** :
  - **Requête HTTP** : méthode, URL, en-têtes, corps, délai ; valeurs issues des nœuds précédents avec `{{http1.body.results.0.url}}`.
  - **Condition** : comparaison stricte, deux sorties « vrai » et « faux ».
  - **Transformation** : filtre des éléments d'une liste, extraction d'un champ (`ability.name` → `["overgrow", …]`), champs à conserver.
- **Exécution** : statut de chaque nœud (réussi, échec, ignoré), sortie, entrée réellement utilisée et détail technique des erreurs.
- **Enregistrement** : nom du workflow, Ctrl+S, « Ouvrir… », « Nouveau » ; le dernier workflow ouvert est rouvert au rechargement de la page.

![Fenêtre « Ouvrir un workflow » avec les trois exemples d'une session de démo](docs/images/flow_enregistres.png)

## Développement local

Avec PostgreSQL démarré (service Windows, ou `docker compose up -d`), depuis la racine du projet :

```powershell
npm run dev:api    # API sur http://localhost:3000
npm run dev:web    # éditeur sur http://localhost:5173
```

Si l'API affiche « Base de données injoignable », PostgreSQL n'est pas démarré ou n'écoute pas sur le port de `DATABASE_URL`.

### Prérequis

- **Node.js 24** ou plus récent.
- **PostgreSQL 18** sur le port 5432 : installé sur le poste, ou lancé avec Docker (`docker compose up -d`).
- **Java 21** ou plus récent, uniquement pour les [tests de bout en bout](#tests-de-bout-en-bout) (émulateur Firebase).

### Première installation

1. Installer les dépendances (génère aussi le client Prisma) :

   ```powershell
   npm install
   ```

2. Préparer la base : `docker compose up -d` crée tout (rôle `flowops`, bases `flowops` et `flowops_test`). Avec un PostgreSQL installé sur le poste, créer le rôle et les bases à la main : [docs/architecture.md, section « Base locale »](docs/architecture.md#base-locale).

3. Créer `apps/api/.env` à partir de [`apps/api/.env.example`](apps/api/.env.example) et y mettre le mot de passe du rôle `flowops` et l'ID du projet Firebase de développement (`FIREBASE_PROJECT_ID`). Ce fichier est ignoré par Git.

4. Créer `apps/web/.env.local` avec la configuration web du projet Firebase : voir [Authentification](#authentification).

5. Appliquer les migrations :

   ```powershell
   npm run db:migrate -w api
   ```

6. Lancer l'API et l'éditeur comme dans [Développement local](#développement-local).

#### Authentification

FlowOps utilise deux projets Firebase : `flowops-dev-…` en local, `flowops-prod-…` pour la mise en ligne. Les comptes de test ne se mélangent jamais avec ceux de production.

Dans la [console Firebase](https://console.firebase.google.com/), pour chaque projet :

1. **Authentication > Sign-in method** : activer **Google** (avec une adresse email d'assistance), **Adresse e-mail/Mot de passe** et **Anonyme** (sessions de démo). Sans le fournisseur anonyme, l'éditeur affiche directement l'écran de connexion.
2. **Authentication > Paramètres > Domaines autorisés** : `localhost` pour le projet de développement, le domaine de l'éditeur pour la production.
3. **Paramètres du projet > Général > Vos applications** : ajouter une application web, puis recopier sa configuration dans `apps/web/.env.local` (ignoré par Git) :

   ```dotenv
   VITE_FIREBASE_API_KEY=AIza…
   VITE_FIREBASE_AUTH_DOMAIN=flowops-dev-xxxx.firebaseapp.com
   VITE_FIREBASE_PROJECT_ID=flowops-dev-xxxx
   VITE_FIREBASE_APP_ID=1:…:web:…
   ```

   Ces valeurs ne sont pas secrètes : elles sont servies au navigateur. L'API n'a besoin que de l'ID du projet (`FIREBASE_PROJECT_ID` dans `apps/api/.env`), pour n'accepter que les jetons émis pour celui-ci.

#### Appels vers un réseau interne

Par défaut, le nœud HTTP n'appelle que des adresses publiques : `localhost`, les réseaux privés et le serveur de métadonnées du cloud sont refusés (« Adresse non autorisée »). Pour une installation en entreprise, l'administrateur ouvre explicitement des réseaux ou des domaines dans `apps/api/.env` :

```dotenv
HTTP_ALLOWED_TARGETS=10.20.0.0/16,*.interne.entreprise.fr
HTTP_DENIED_TARGETS=10.20.99.0/24   # exclusions, prioritaires (ex. le réseau de la base de FlowOps)
```

La boucle locale et le serveur de métadonnées restent toujours interdits. Règles et scénarios vérifiés : [docs/security/http-node.md](docs/security/http-node.md).

#### Vérification de l'adresse email

Les comptes email/mot de passe doivent vérifier leur adresse avant d'accéder à l'éditeur (l'API répond `403` sinon). Les tests n'utilisent pas le vrai Firebase : aucune configuration n'est nécessaire pour `npm test`, ni pour les tests de bout en bout, ni en CI.

#### Tests de bout en bout

Playwright pilote l'éditeur dans Chromium, contre la vraie API, une base PostgreSQL et l'**émulateur Firebase Auth** (comptes en mémoire, liens de vérification lus sans boîte mail). Scénarios : session de démo (exemples, rechargement, passage à un vrai compte, retour à la démo), inscription et vérification de l'adresse, déconnexion et isolation des comptes, exécution nominale, cible refusée, réponse 404, modification d'un workflow puis relance depuis l'historique.

Une fois :

```powershell
npx playwright install chromium   # dans e2e/
```

Puis, avec la base locale démarrée :

```powershell
npm run e2e -w e2e
```

La commande lance elle-même l'émulateur, un service cible pour le nœud HTTP, l'API (port 3100) et l'éditeur (port 5174), sans gêner `dev:api` et `dev:web`. La base `flowops_e2e` est créée à côté de `flowops_test` (même serveur, même rôle, lu dans `TEST_DATABASE_URL`), migrée et vidée à chaque lancement.

- **Jetons de l'émulateur** : ils ne sont pas signés. L'API ne les accepte que si `FIREBASE_AUTH_EMULATOR_HOST` est défini, et refuse alors de démarrer en production ou avec un vrai projet : seul un projet `demo-*`, réservé à l'émulateur par Firebase, est permis.
- **Service cible** : la boucle locale est toujours refusée par le nœud HTTP. Le service écoute donc sur une adresse privée de la machine, ouverte pour l'API de test seule (`HTTP_ALLOWED_TARGETS`). Si la détection automatique choisit une mauvaise interface, la fixer avec `E2E_TARGET_HOST`. Au premier lancement, Windows peut demander d'autoriser Node.js sur le réseau privé.

#### Derrière un proxy d'entreprise

`npm run dev:api` démarre Node avec `--use-system-ca` : les requêtes du nœud HTTP passent par les certificats du système, dont celui du proxy. Pour installer ou mettre à jour Prisma derrière ce proxy :

```powershell
$env:NODE_OPTIONS="--use-system-ca"; npm install
```

## Commandes utiles

| Commande                        | Rôle                                                                                 |
| ------------------------------- | ------------------------------------------------------------------------------------ |
| `npm test`                      | Tests de tous les paquets (les tests d'intégration utilisent la base `flowops_test`) |
| `npm run e2e -w e2e`            | Tests de bout en bout (Playwright, émulateur Firebase) : voir ci-dessus              |
| `npm run typecheck`             | Vérification des types                                                               |
| `npm run lint`                  | ESLint                                                                               |
| `npm run format:check`          | Vérifie le formatage Prettier (`npm run format` pour corriger)                       |
| `npm run db:migrate -w api`     | Crée et applique une migration après une modification du schéma Prisma               |
| `npm run db:generate -w api`    | Régénère le client Prisma                                                            |
| `npm run build -w api`          | Build de production de l'API (`apps/api/dist`), lancé avec `npm run start -w api`    |
| `docker build -t flowops-api .` | Image Docker de l'API : voir ci-dessous                                              |

La CI GitHub Actions (`.github/workflows/ci.yml`) lance `lint`, `typecheck`, `test`, `format`, `e2e` et `docker` (image de l'API construite et démarrée) sur chaque pull request et sur `main`.

## Image Docker de l'API

Le [`Dockerfile`](Dockerfile) à la racine construit l'image de l'API, pour une installation en entreprise (la production tourne sur Cloudflare Workers : [`deploy/README.md`](deploy/README.md)) :

- esbuild regroupe l'API, `@flowops/shared` et le client Prisma généré dans un seul fichier, lancé par `node` (sans tsx) ;
- l'image ne contient que les dépendances de production (ni Prisma CLI, ni esbuild, ni outils de test) et tourne sans les droits root ;
- configuration par variables d'environnement, comme `apps/api/.env.example`, `PORT` compris (8080 par défaut).

```bash
docker build -t flowops-api .
docker run --rm -p 8080:8080 -e DATABASE_URL=… -e FIREBASE_PROJECT_ID=… flowops-api
```

Les migrations ne sont pas appliquées par l'image : elles le sont au déploiement (`prisma migrate deploy`). La CI construit l'image et la démarre contre une base jetable à chaque pull request.

## Structure

```
apps/
  api/        API Express : moteur d'exécution (src/engine), routes, Prisma (prisma/)
  web/        Éditeur React + React Flow + Zustand
packages/
  shared/     Contrat partagé : schémas Zod du workflow et des réponses de l'API
e2e/          Tests de bout en bout : Playwright, émulateur Firebase, service cible
scripts/      Création de la base de test dans le conteneur PostgreSQL
docs/         Architecture, décisions, sécurité, roadmap, captures (images/)
deploy/       Déploiement en production
```

## Documentation

- [Architecture](docs/architecture.md) : modules, moteur, API, éditeur, persistance, limites et sécurité.
- [Décisions](docs/decisions.md) : les choix structurants, leurs raisons et ce qui a été écarté.
- Sécurité : [nœud HTTP](docs/security/http-node.md) et [sessions de démo](docs/security/demo-sessions.md), scénarios et résultats vérifiés.
- [Roadmap](docs/roadmap.md) : ce qui est fait et la suite, dans l'ordre.
- [Scénarios de démo](docs/demo.md) : trois parcours guidés sur la démo en ligne (réussite, erreur à corriger, historique).
- [Déploiement](deploy/README.md) : production sur Google Cloud et Firebase, déploiement automatique, droits, secrets et coût.
- [Installation en entreprise](docs/enterprise-install.md) : image de l'API, éditeur, réseaux internes, Firebase de l'entreprise.
