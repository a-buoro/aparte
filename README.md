# Aparté — enregistreur d’entretiens

Application mobile-first pour enregistrer un entretien et conserver chaque
tranche audio dans IndexedDB. Cette version couvre les jalons 1 à 5 :
authentification par mot de passe, préparation RGPD, enregistrement robuste,
pause/reprise, vumètre, wake lock, lecture finale et récupération locale après
rechargement, upload direct vers Vercel Blob et transcription AssemblyAI avec
deux locuteurs, résumé structuré Mistral AI, puis publication idempotente dans
une sous-page Notion.

## Lancer en local

Prérequis : Node.js 20.9 ou plus récent et un navigateur autorisant le micro.

```bash
npm install
cp .env.example .env.local
```

Renseigner au minimum :

```dotenv
APP_PASSWORD=un-mot-de-passe-solide
SESSION_SECRET=une-valeur-aleatoire-d-au-moins-32-caracteres
BLOB_READ_WRITE_TOKEN=vercel_blob_rw_...
ASSEMBLYAI_API_KEY=...
MISTRAL_API_KEY=...
MISTRAL_MODEL=mistral-large-latest
NOTION_TOKEN=...
```

Puis démarrer le serveur :

```bash
npm run dev -- --hostname 0.0.0.0 --port 43127
```

Ouvrir <http://localhost:43127>. `localhost` est accepté comme contexte
sécurisé pour le micro ; tout accès depuis un téléphone doit utiliser HTTPS.

## Vérifier le parcours

1. Se connecter, ouvrir « Nouvel entretien », remplir le contexte et cocher le
   consentement.
2. Autoriser le micro, parler et vérifier que le vumètre et le chrono réagissent.
3. Mettre en pause, reprendre, puis passer brièvement l’app en arrière-plan.
4. Revenir dans l’app, vérifier l’alerte, terminer et écouter l’audio.
5. Recharger l’accueil : l’entretien doit être proposé dans « Entretiens à
   reprendre ».
6. Ouvrir l’entretien, vérifier la lecture puis choisir « Envoyer et
   transcrire ».
7. Vérifier la progression réelle de l’upload, l’attente de transcription puis
   l’aperçu par locuteur.
8. Inverser « Interviewer » et « Interviewé », recharger la page et vérifier que
   l’aperçu et les rôles sont conservés.
9. Couper le réseau pendant un upload : « Réessayer l’envoi complet » doit
   repartir du Blob reconstruit depuis IndexedDB.
10. Choisir Auto, Français ou English, puis générer le résumé structuré.
11. Vérifier les questions horodatées, points clés et actions ; recharger la
    page et confirmer que le résumé est toujours présent.
12. En cas d’erreur ou de délai Mistral, relancer uniquement l’étape résumé.
13. Choisir la page Notion parente, publier, puis ouvrir le lien de succès.
14. Couper le réseau pendant la publication et réessayer : la même page doit
    être réutilisée à partir du dernier lot confirmé.

Pour la validation longue, enregistrer 70–90 minutes sur iPhone 13 Pro / iOS 27
dans Safari puis refaire le test dans la PWA installée sur l’écran d’accueil.
Garder l’écran allumé et l’app au premier plan : iOS ne garantit pas le maintien
du micro en arrière-plan.

## Qualité

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

Après copie de la transcription dans IndexedDB, l’application supprime le
transcript AssemblyAI puis le Blob distant. Le nettoyage automatique des
données locales après publication reste volontairement hors de ce jalon.

