# NounoursFitTrack — NFT

Application web progressive de suivi personnel, pensée pour Safari iPhone et GitHub Pages.

## Modules
- Accueil et indicateurs de suivi
- Activités : marche, course, vélo, durée, distance et pas (saisie manuelle)
- Entraînement : journal des séances et notes d'exercices
- Nutrition : repas, calories et macronutriments
- Hydratation et sommeil
- Progression : poids et mensurations
- Profil et personnalisation des modules
- Export et import JSON

## Développement local
Depuis la racine du dépôt :
`python -m http.server 8000`
Puis ouvrir `http://localhost:8000`.

## Déploiement
GitHub Pages doit servir la racine du dépôt en HTTPS. La PWA utilise `service-worker.js`.

## Données et compatibilité
Les données sont conservées sur l'appareil dans IndexedDB, base `forge-local-db`, magasin `state`, clé `main`. Le format historique est normalisé sans supprimer les champs connus. Une copie de secours est conservée dans localStorage sous `forge-fallback`.

Les données ne sont pas synchronisées entre appareils. Utiliser régulièrement Exporter mes données et conserver le fichier JSON hors de l'appareil.

## Limites
- Le suivi GPS automatique n'est pas encore implémenté ; les activités sont saisies manuellement.
- L'application ne lit pas directement Apple Health.
- Les données sont locales et ne constituent pas un dossier médical.
