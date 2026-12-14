# Déploiement de FlowOps

Production : **https://flowops.vincent-angoulvant.fr**, sans aucun service facturé.

```mermaid
flowchart LR
  V["Visiteur"] -->|flowops.vincent-angoulvant.fr| C["Cloudflare Workers flowops<br/>éditeur + API"]
  V -->|connexion| F["Firebase Auth<br/>plan Spark"]
  C -->|/__/auth/**| F
  C -->|DATABASE_URL, avec -pooler| N["Neon<br/>PostgreSQL"]
  G["GitHub Actions<br/>main, après la CI"] -->|jeton Cloudflare| C
  G -->|DATABASE_URL_DIRECT : migrations| N
```

## Déploiement automatique

[`.github/workflows/deploy.yml`](../.github/workflows/deploy.yml) se lance après chaque CI réussie sur `main` (ou à la main depuis l'onglet Actions) :

1. éditeur construit avec la configuration web Firebase (variables GitHub) ;
2. migrations Prisma appliquées à Neon (`prisma migrate deploy`, connexion directe) ;
3. éditeur et API publiés ensemble sur Cloudflare Workers, avec toute leur configuration ([`apps/api/wrangler.jsonc`](../apps/api/wrangler.jsonc)) ; `/health` doit répondre.

## Configuration GitHub (à faire une fois)

_Settings > Secrets and variables > Actions_ :

| Nom                     | Type     | Valeur                                                                                                      |
| ----------------------- | -------- | ----------------------------------------------------------------------------------------------------------- |
| `CLOUDFLARE_API_TOKEN`  | Secret   | Jeton Cloudflare, modèle « Edit Cloudflare Workers », limité au compte et à la zone `vincent-angoulvant.fr` |
| `DATABASE_URL`          | Secret   | Adresse Neon **avec** `-pooler`, lue par l'API                                                              |
| `DATABASE_URL_DIRECT`   | Secret   | La même **sans** `-pooler`, pour les migrations                                                             |
| `CLOUDFLARE_ACCOUNT_ID` | Variable | Identifiant du compte Cloudflare                                                                            |

Les adresses se lisent dans la console Neon (_Connect_). Le premier déploiement crée le Worker, l'enregistrement DNS `flowops` et son certificat : un ancien enregistrement CNAME `flowops` doit être supprimé avant, sinon Cloudflare refuse le domaine. Après un changement de mot de passe de la base, modifier les deux secrets et relancer le déploiement.

## API en local dans le runtime de Cloudflare

```bash
# apps/api/.dev.vars (ignoré par Git) : DATABASE_URL, et les variables à remplacer en local
npm run build -w web          # fichiers de l'éditeur, servis par le Worker
npm run dev:worker -w api
npm run build:worker -w api   # regroupe sans publier
```

Le développement courant reste sur Node (`npm run dev:api`).

## Coût : zéro, par construction

Ni Firebase (plan Spark) ni Cloudflare (Workers Free) ne facturent un dépassement : le service refuse les requêtes jusqu'à la remise à zéro, à minuit UTC.

| Quota gratuit Cloudflare    | Valeur           | Marge                                                                       |
| --------------------------- | ---------------- | --------------------------------------------------------------------------- |
| Requêtes                    | 100 000 par jour | Un appel de l'API = une requête ; les fichiers de l'éditeur ne comptent pas |
| Durée du Durable Object     | 13 000 Go-s/jour | 11 060 au plus, même actif 24 h sur 24 (128 Mo, une instance)               |
| Calcul par requête (objet)  | 30 s             | Quelques millisecondes mesurées en local                                    |
| Appels sortants par requête | 50               | Un par nœud HTTP ou redirection, deux par nouveau nom de domaine            |

Un workflow qui contacte beaucoup de services différents peut atteindre la dernière limite : ses nœuds HTTP échouent alors. Ne pas passer le compte Cloudflare en Workers Paid : les dépassements y sont facturés.

## Adresse du visiteur (`TRUST_PROXY_HOPS`)

Les limites des sessions de démo comptent les exécutions par adresse IP. [`worker.ts`](../apps/api/src/worker.ts) remplace `X-Forwarded-For` par `CF-Connecting-IP`, posé par Cloudflare : une adresse inventée par le client est perdue, et `TRUST_PROXY_HOPS=1` désigne la seule adresse restante. Le Worker n'a pas d'autre adresse publique (`workers_dev` et `preview_urls` désactivés).

## Connexion Firebase

Firebase Auth reste sur le projet `flowops-prod`. Son `authDomain` est le domaine du site : le Worker relaie donc `/__/auth/**` et `/__/firebase/**` vers `flowops-prod.firebaseapp.com` ([`firebase-auth-proxy.ts`](../apps/api/src/http/firebase-auth-proxy.ts)). Ne pas supprimer le projet Firebase ni ses domaines.

## Clé d'API web

La configuration web de Firebase n'est pas versionnée (aucun `.env` dans le dépôt). Le déploiement la lit dans les **variables** du dépôt GitHub (_Settings > Secrets and variables > Actions > Variables_) :

| Variable               | Valeur                                                    |
| ---------------------- | --------------------------------------------------------- |
| `FIREBASE_WEB_API_KEY` | Clé web de l'application FlowOps du projet `flowops-prod` |
| `FIREBASE_AUTH_DOMAIN` | `flowops.vincent-angoulvant.fr`                           |
| `FIREBASE_WEB_APP_ID`  | Identifiant de l'application web (`1:592511140226:web:…`) |

Valeurs dans la console Firebase (_Paramètres du projet > Général > Vos applications_). Après une modification, relancer le déploiement (_Actions > Déploiement > Run workflow_).

`FIREBASE_AUTH_DOMAIN` est le domaine du site, et non `flowops-prod.firebaseapp.com` : la fenêtre de connexion Google affiche alors ce domaine, et la connexion reste sur la même origine que l'éditeur (le Worker relaie `/__/auth/handler`). Le client OAuth « Web client (auto created by Google Service) » du projet l'autorise (console Google Cloud, _API et services > Identifiants_) : origine `https://flowops.vincent-angoulvant.fr`, redirection `https://flowops.vincent-angoulvant.fr/__/auth/handler`. Ce sont des variables et non des secrets : la clé web identifie le projet et se lit dans le JavaScript du site. Elle est restreinte depuis la console Google Cloud (_API et services > Identifiants_) :

- sites : `https://flowops.vincent-angoulvant.fr/*`, `https://flowops-prod.web.app/*`, `https://flowops-prod.firebaseapp.com/*` (page de connexion de Firebase) ;
- API : `identitytoolkit.googleapis.com` et `securetoken.googleapis.com` (connexion et renouvellement du jeton) seulement.

Vérifié : depuis le site, création d'une session de démo `200` ; depuis un autre site ou sans origine, `403`.

La première clé (créée automatiquement par Firebase) avait été commitée dans `apps/web/.env.production` : elle a été remplacée le 22 octobre (nouvelle clé rattachée à l'application web, puis ancienne supprimée). La valeur restée dans l'historique Git est invalide. Pour une prochaine rotation : créer la clé, la rattacher à l'application web (Firebase n'accepte qu'une clé sans restriction au moment du rattachement : restreindre juste après), changer `FIREBASE_WEB_API_KEY`, redéployer, puis supprimer l'ancienne. La restriction par site se contourne avec un script qui invente l'en-tête `Referer` : elle évite la réutilisation de la clé par un autre site, pas un abus délibéré, que bornent les limites de l'API.
