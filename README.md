# NounoursFitTrack - NFT

Application personnelle NounoursFitTrack (NFT) de suivi fitness et de transformation physique, optimisée pour iPhone Safari et compatible GitHub Pages.

## Fonctionnalités incluses
- Dashboard et suivi du poids
- Mensurations corporelles
- Journal de musculation
- Activités marche/vélo et suivi GPS lorsque la page reste active
- Journal nutritionnel
- Hydratation et sommeil
- Photos de progression stockées localement
- Analyses NFT Coach locales
- Export/import JSON et export CSV
- PWA et service worker

## Lancer en local
Le GPS et le service worker nécessitent un contexte sécurisé (HTTPS ou localhost). Pour tester, lance un serveur local, par exemple :

```bash
python -m http.server 8000
```

Puis ouvre `http://localhost:8000`.

## Déployer sur GitHub Pages
1. Crée un dépôt GitHub nommé `forge` (ou le nom de ton choix).
2. Ajoute tous les fichiers et dossiers de ce projet à la racine.
3. Dans **Settings → Pages**, sélectionne **Deploy from a branch**.
4. Choisis la branche `main` et le dossier `/ (root)`.
5. Enregistre et attends la publication.
6. Ouvre l'URL GitHub Pages sur Safari iPhone, puis **Partager → Sur l'écran d'accueil**.

## Données et confidentialité
Les données sont stockées dans IndexedDB sur l'appareil. Les photos sont conservées sous forme de données locales. Elles ne sont pas synchronisées entre appareils. Exporte régulièrement une sauvegarde JSON.

Le graphique utilise Chart.js chargé depuis un CDN ; il nécessite une connexion lors du premier chargement si la bibliothèque n'est pas déjà en cache.

## Limites iPhone
- Safari peut suspendre le GPS lorsque l'application passe en arrière-plan ou que l'écran est verrouillé.
- Une page web ne peut pas lire directement les données Apple Health / HealthKit.
- Le mode NFT Coach actuel effectue des analyses locales simples ; un assistant IA génératif nécessite un backend sécurisé.
- Le service worker doit être servi en HTTPS pour fonctionner.

## Sécurité
Ne place jamais de clé API privée dans les fichiers JavaScript ou dans un dépôt public.
