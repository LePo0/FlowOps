# Script de la vidéo courte

Durée visée : **1 min 30**. Public : recruteurs et développeurs qui découvrent le projet depuis le portfolio ou le README. Une seule histoire : un workflow échoue, on comprend pourquoi, on le corrige.

## Script

| Temps       | À l'écran                                                                                                                                                                                  | Voix                                                                                                                                                             |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0:00 – 0:08 | Exemple 3 déjà ouvert. Cliquer sur **Exécuter** : « GET même catégorie » passe au rouge, « Titres » est ignoré.                                                                            | Quand un enchaînement d'appels d'API échoue, le plus long, c'est de comprendre où, et pourquoi.                                                                  |
| 0:08 – 0:16 | Plan large sur les quatre nœuds et leurs statuts.                                                                                                                                          | J'ai créé FlowOps pour ça : un éditeur visuel de workflows d'API, pensé pour le débogage.                                                                        |
| 0:16 – 0:30 | **Ouvrir…** → Exemple 2. **Exécuter** : tout passe au vert. Cliquer sur **Nom en français** : `"Bulbizarre"`. Survoler l'URL de **GET chaîne d'évolution**.                                | Chaque nœud reçoit les données des précédents. Ici, on interroge PokéAPI, on extrait le nom français, et l'adresse du second appel vient de la première réponse. |
| 0:30 – 0:42 | **Ouvrir…** → Exemple 3. **Exécuter**. Cliquer sur le lien **GET même catégorie** dans l'en-tête : message d'erreur et **Détails** dans le panneau.                                        | Revenons à l'erreur. Un clic, et je vois le message exact : la référence « categorie » est vide. Et la requête telle qu'elle était préparée.                     |
| 0:42 – 0:56 | Cliquer sur **GET produit**, défiler jusqu'à `"category"`. Revenir sur **GET même catégorie**, remplacer `categorie` par `category`, **Exécuter** : tout est vert. Cliquer sur **Titres**. | Dans la réponse de l'API, le champ s'appelle « category », en anglais. Je corrige, je relance : ça passe.                                                        |
| 0:56 – 1:08 | **Historique**. Choisir l'exécution en échec, tout en bas, puis **Relancer** : une troisième ligne apparaît en haut.                                                                       | L'historique garde une copie de chaque version exécutée. Je peux donc rejouer l'ancienne à l'identique, même après ma correction.                                |
| 1:08 – 1:18 | **Fermer**. Dans **GET produit**, coller `http://169.254.169.254/`, **Exécuter**, ouvrir l'erreur : « Adresse non autorisée ».                                                             | Et comme le serveur appelle des adresses choisies par l'utilisateur, il refuse celles qui visent un réseau interne.                                              |
| 1:18 – 1:30 | Carton final : nom, adresse de la démo, lien GitHub, « React · TypeScript · PostgreSQL · Cloudflare Workers ».                                                                             | Le projet est testé de bout en bout et déployé automatiquement. La démo est en ligne, sans inscription. À vous d'essayer.                                        |

### Carton final

> **FlowOps**
> flowops.vincent-angoulvant.fr
> github.com/LePo0/FlowOps
> React · TypeScript · PostgreSQL · Cloudflare Workers

## Avant de filmer

1. Ouvrir une **fenêtre de navigation privée** : session de démo neuve, historique vide, aucun compte ni favori visible.
2. Régler la fenêtre en 16:9, enregistrer en **1920 × 1080**, zoom du navigateur à 110 ou 125 % pour que le panneau de droite reste lisible sur téléphone.
3. Choisir le thème du système (clair ou sombre) et le garder pour toute la vidéo.
4. Copier d'avance dans un bloc-notes `http://169.254.169.254/`.
5. Faire une répétition complète, puis recommencer dans une **nouvelle** fenêtre privée.

## Pendant le tournage

- **Filmer d'abord, enregistrer la voix ensuite** : les gestes peuvent alors être coupés ou accélérés pour suivre le texte.
- Filmer chaque ligne du tableau séparément, avec une seconde d'arrêt avant et après chaque clic.
- Le premier plan et le quatrième montrent la même erreur. Dans l'historique, il y aura donc une ligne d'échec de plus si tout est filmé dans la même session : pour n'en avoir que deux avant la relance, filmer le premier plan dans une autre fenêtre privée.
- Ne pas dépasser **10 exécutions par minute** : c'est la limite d'une session de démo.
- À l'ouverture d'un autre workflow, une confirmation s'affiche s'il reste des modifications non enregistrées.

## Montage

- **Sous-titres indispensables** : beaucoup de vidéos sont regardées sans le son.
- Zoomer sur le panneau de droite pour trois moments : le message d'erreur, le champ `category`, « Adresse non autorisée ».
- Pas de musique, ou très basse.
- Image d'aperçu : l'Exemple 3 en échec, le nœud rouge bien visible.

## Version muette de 20 secondes

Pour un GIF dans le README ou un message LinkedIn. Uniquement l'histoire de l'erreur, avec un texte court à l'écran :

| Temps     | À l'écran                                        | Texte affiché                 |
| --------- | ------------------------------------------------ | ----------------------------- |
| 0 – 5 s   | Exemple 3, **Exécuter**, nœud rouge              | Un workflow d'API échoue      |
| 5 – 10 s  | Message d'erreur dans le panneau                 | On voit où, et pourquoi       |
| 10 – 16 s | Correction de l'URL, **Exécuter**, tout est vert | On corrige, on relance        |
| 16 – 20 s | Carton final                                     | flowops.vincent-angoulvant.fr |
