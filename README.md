# Prospecte Pouya

Application de prospection et de suivi des commissaires aux comptes (CAC) titulaires.

## Périmètre de départ

- Sociétés actives dans les départements 34, 11, 30, 66, 48 et 12.
- CAC titulaire actuel uniquement.
- Date de nomination, avec indication de la source et du niveau de vérification.
- Suivi des échéances lorsque les éléments disponibles permettent de les établir.
- Export des résultats en CSV et Excel.

Les données réelles et la connexion à l'INPI/RNE ne sont pas encore configurées. Les dates et résultats devront être vérifiés à partir de sources officielles. Aucune donnée fictive n'est présentée comme réelle.

## Structure

- `apps/dashboard/` : interface web et tableaux de bord.
- `src/collectors/inpi/` : collecte des données INPI/RNE.
- `src/storage/` : persistance et modèles de données.
- `src/exports/` : export CSV et Excel.
- `docs/` : décisions et documentation du projet.
- `data/exports/` : exports générés localement (ignorés par Git).

## Démarrage

Le choix de la pile technique et les commandes de démarrage seront ajoutés avec le premier prototype.

## Identifiants et configuration

Ne jamais committer de clés API, mots de passe, jetons ou fichiers contenant des identifiants. Les accès INPI/RNE, s'ils sont nécessaires, seront configurés localement via des variables d'environnement après vérification des modalités officielles. Voir [docs/data-sources.md](docs/data-sources.md).
