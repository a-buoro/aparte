# Aparté — enregistreur d’entretiens

Application mobile-first pour enregistrer un entretien et conserver chaque
tranche audio dans IndexedDB. Cette version couvre les jalons 1 et 2 :
authentification par mot de passe, préparation RGPD, enregistrement robuste,
pause/reprise, vumètre, wake lock, lecture finale et récupération locale après
rechargement.

Elle n’appelle encore aucune API externe. L’upload, la transcription, le résumé
Mistral AI et la publication Notion commencent aux jalons suivants.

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
```

Puis démarrer le serveur :

```bash
npm run dev -- --hostname 0.0.0.0 --port 43127
```

Ouvrir <http://localhost:43127>. `localhost` est accepté comme contexte
sécurisé pour le micro ; tout accès depuis un téléphone doit utiliser HTTPS.

## Vérifier le jalon 2

1. Se connecter, ouvrir « Nouvel entretien », remplir le contexte et cocher le
   consentement.
2. Autoriser le micro, parler et vérifier que le vumètre et le chrono réagissent.
3. Mettre en pause, reprendre, puis passer brièvement l’app en arrière-plan.
4. Revenir dans l’app, vérifier l’alerte, terminer et écouter l’audio.
5. Recharger l’accueil : l’entretien doit être proposé dans « Entretiens à
   reprendre ».
6. Ouvrir l’entretien, vérifier la lecture, puis tester la suppression manuelle.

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

Les données locales ne sont effacées qu’après une suppression manuelle dans
cette version. La future publication Notion les supprimera uniquement après son
succès.

