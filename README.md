# NounoursFitTrack — NFT

Application web progressive de suivi fitness et bien-être, conçue pour Safari iPhone et l’installation sur l’écran d’accueil.

## Fonctionnalités

- **Accueil** : indicateurs du jour, raccourcis et bilans hebdomadaire et mensuel.
- **Activités** : marche, course, vélo ou activité libre, avec durée, distance et pas saisis manuellement.
- **Entraînement** : journal des séances, programmes prédéfinis, exercices détaillés (séries, répétitions, charge) et records de charge par exercice.
- **Nutrition** : aliments prédéfinis, quantités, calories et macronutriments calculés.
- **Hydratation et sommeil** : suivi daté.
- **Progression** : historique du poids, mensurations et photos compressées.
- **Profil** : objectifs et estimation calorique indicative à partir des données du profil.
- **Données** : modification et suppression des entrées, import/export JSON.

## Installation et utilisation

Ouvrir la version publiée en HTTPS avec Safari sur iPhone, puis utiliser **Partager → Sur l’écran d’accueil** pour l’installer comme PWA. Sur ordinateur, le dépôt peut être lancé localement avec `python -m http.server 8000`.

## Stockage et confidentialité

Les données sont enregistrées localement sur l’appareil (localStorage et IndexedDB). Elles ne sont pas synchronisées entre appareils et ne sont pas envoyées à un serveur applicatif. Exporter régulièrement une sauvegarde JSON et la conserver séparément. La suppression des données du navigateur ou de l’application peut entraîner leur perte.

## Limites connues

- Pas de synchronisation cloud ni de compte utilisateur.
- Pas de lecture Apple Health et pas de GPS automatique.
- Les activités et pas sont saisis manuellement.
- Les records affichés correspondent à la charge maximale saisie, pas à un 1RM estimé.
- L’estimation calorique est indicative et ne constitue pas un avis médical.

## Vérifications avant publication

Les contrôles automatisés vérifient la syntaxe JavaScript et la validité du manifeste. Un test réel sur Safari iPhone (navigation, formulaires, photos, import/export, stockage après fermeture et mode hors ligne) reste nécessaire avant validation finale.
