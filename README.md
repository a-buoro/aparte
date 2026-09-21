# Aparté — entretiens, transcription, résumé, Notion

Application mobile-first pour enregistrer un entretien en tête-à-tête, le
transcrire avec deux locuteurs, en produire un résumé structuré, puis créer
une sous-page Notion. L’audio est d’abord conservé dans IndexedDB. Il n’est
envoyé qu’après validation, directement du navigateur vers Vercel Blob, sans
traverser une fonction Next.js.

## Lancer en local

Prérequis : Node.js 20.9 ou plus récent.

```bash
npm install
cp .env.example .env.local
```

Renseigner les variables décrites ci-dessous, puis :

```bash
npm run dev -- --hostname 0.0.0.0 --port 43127
```

Ouvrir <http://localhost:43127>. `localhost` est un contexte sécurisé pour le
micro. Depuis un téléphone, l’adresse doit être en HTTPS.

## Variables d’environnement

| Variable | Rôle |
| --- | --- |
| `APP_PASSWORD` | Mot de passe unique de l’application |
| `SESSION_SECRET` | Signature du cookie de session, au moins 32 caractères aléatoires |
| `ASSEMBLYAI_API_KEY` | Transcription et diarisation |
| `MISTRAL_API_KEY` | Résumé structuré |
| `MISTRAL_MODEL` | Facultatif, défaut `mistral-large-latest` |
| `NOTION_TOKEN` | Jeton de l’intégration interne Notion |
| `BLOB_READ_WRITE_TOKEN` | Jeton du store Blob, requis pour l’envoi depuis le navigateur |
| `BLOB_STORE_ID` | Identifiant du store, posé par Vercel quand le store est relié au projet |
| `CRON_SECRET` | Secret du nettoyage quotidien, au moins 16 caractères aléatoires |

À copier dans Preview et Production. Un projet Vercel de test, distinct de la
production, est préférable.

## Informer la personne interviewée

Avant l’enregistrement, une case est obligatoire :

> J'ai informé l'interviewé que l'entretien est enregistré, transcrit et résumé par des outils automatisés, et il/elle a donné son accord.

L’écran précise aussi les prestataires : Vercel (audio temporaire), AssemblyAI
(transcription), Mistral AI (résumé) et Notion (résultat). L’audio est supprimé
des serveurs après transcription. Certains de ces prestataires sont hors de
l’Union européenne.

## Notion

1. Créer une intégration **interne** sur [Notion](https://www.notion.so/my-integrations).
2. Lui donner les capacités **Read content** et **Insert content**.
3. Copier le jeton interne dans `NOTION_TOKEN`.
4. Ouvrir la page parente dans Notion, menu `…`, **Connexions** / **Ajouter des connexions**, et partager cette page avec l’intégration.

Sans ce partage, la recherche ne voit pas la page et la création de sous-page
échoue. La publication reprend au dernier lot confirmé, sans créer de doublon.

## AssemblyAI

Le serveur envoie l’URL Blob à AssemblyAI avec deux locuteurs attendus et une
détection français / anglais. Dès que la transcription est copiée dans
IndexedDB, l’application demande sa suppression chez AssemblyAI.

## Mistral AI

Le résumé passe par l’API Mistral, modèle `MISTRAL_MODEL` ou
`mistral-large-latest`. La route `/api/summaries` fixe `maxDuration = 300`,
compatible avec le plan Vercel Hobby et Fluid Compute. En cas de délai ou
d’erreur, seul le résumé est relancé : l’audio local n’est pas réenregistré.

## Vercel Blob public — compromis assumé

Le store est **public**. Une URL Blob n’est pas une autorisation : toute
personne qui l’obtient peut télécharger l’audio tant qu’il existe.

Parades retenues :

- nom de fichier sans donnée personnelle, avec suffixe aléatoire ;
- l’URL n’est jamais écrite dans les journaux, pas plus que l’audio, la
  transcription ou le résumé ;
- suppression dès que la transcription est récupérée ;
- Cron quotidien qui efface les audios orphelins de plus de 24 heures.

## Nettoyage

- Après transcription : Blob et transcript AssemblyAI.
- Après succès Notion : audio, transcription et résumé retirés d’IndexedDB. Un
  reçu local garde seulement le lien de la page.
- Suppression manuelle : efface les données locales et tente la suppression
  distante si elle est encore en attente.
- Chaque jour en production : `/api/cron/cleanup-blobs` liste les objets
  `interviews/` et supprime ceux dont `uploadedAt` a plus de 24 heures. Les
  envois encore en cours sont conservés.

## Cron Vercel (Hobby)

Le fichier `vercel.json` déclare un seul passage par jour, à 4 h UTC :

```json
{ "path": "/api/cron/cleanup-blobs", "schedule": "0 4 * * *" }
```

Sur le plan Hobby, une expression plus fréquente est refusée au déploiement.
Vercel peut déclencher ce Cron n’importe quand entre 4:00 et 4:59 UTC. Les
Crons ne s’exécutent que sur le déploiement de **production**.

`CRON_SECRET` doit être une chaîne aléatoire d’au moins 16 caractères. Quand
cette variable existe, Vercel appelle la route avec
`Authorization: Bearer <CRON_SECRET>`. Sans secret, ou avec un jeton incorrect,
la route ne supprime rien. Documentation :
[Cron Jobs](https://vercel.com/docs/cron-jobs),
[limites Hobby](https://vercel.com/docs/cron-jobs/usage-and-pricing),
[sécuriser un Cron](https://vercel.com/docs/cron-jobs/manage-cron-jobs).

## Déployer sur Vercel Hobby

1. Importer le projet et choisir le plan Hobby.
2. Créer un store **Blob public** et le relier au projet. Vercel ajoute
   `BLOB_READ_WRITE_TOKEN` et `BLOB_STORE_ID`.
3. Ajouter les autres variables en Production, et en Preview si besoin.
4. Générer `CRON_SECRET` (16 caractères ou plus) et l’enregistrer avant le
   déploiement de production.
5. Déployer. La route de résumé garde `maxDuration = 300`. Le Cron apparaît
   dans les paramètres du projet après le déploiement de production.
6. Ouvrir l’URL HTTPS, se connecter, puis faire un essai court avant un
   entretien long.

L’audio ne passe jamais dans le corps d’une fonction : le navigateur l’envoie
à Blob, et le serveur ne reçoit que l’URL.

## iPhone 13 Pro / iOS 27

1. Ouvrir l’URL de production dans **Safari**, se connecter, enregistrer un
   entretien court, puis vérifier pause, reprise et lecture.
2. Dans Safari : Partager, puis **Sur l’écran d’accueil**. L’application
   s’installe en PWA (`Aparté`, affichage `standalone`), sans service worker.
3. Relancer le parcours depuis l’icône de l’écran d’accueil.
4. Pour un enregistrement de 70 à 90 minutes, garder l’écran allumé et
   l’application au premier plan. iOS peut couper le micro en arrière-plan ;
   l’application prévient, sans le promettre, et conserve les tranches déjà
   reçues.

## Qualité

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

En cas d’échec d’une étape, le message indique laquelle relancer. L’audio
déjà enregistré reste sur l’appareil.
