# Prospecte Pouya

Prototype de tableau de bord pour la prospection et le suivi des commissaires aux comptes titulaires.

## Interface actuelle

L’application Next.js est à la racine du dépôt (`app/`). Elle propose :

- un tableau de suivi des entreprises, CAC titulaires, dates de nomination et échéances estimées ;
- les filtres par département : 34, 11, 30, 66, 48 et 12 ;
- une recherche et un export CSV des lignes filtrées ;
- des états « à vérifier » et une indication de source.

Les lignes et indicateurs actuellement affichés sont **fictifs et explicitement présentés comme une démonstration**. Aucune donnée d’entreprise réelle n’est encore connectée. Les échéances réelles devront être confirmées à partir des actes et d’autres sources fiables.

## Démarrer en local

```bash
npm install
npm run dev
```

Ouvrir ensuite http://localhost:3000.

## Périmètre

- Entreprises actives des départements 34, 11, 30, 66, 48 et 12.
- CAC titulaire actuel, avec date de nomination et source vérifiable.
- Échéance de mandat uniquement lorsqu’elle peut être établie.
- Export des résultats.

## Sources et identifiants

Ne jamais committer de clés API, mots de passe ou jetons. Les accès externes doivent rester côté serveur dans des variables d’environnement. Voir [docs/data-sources.md](docs/data-sources.md).

La variable `PAPPERS_API_KEY` est configurée dans Vercel pour Production, mais l’interface de démonstration ne l’utilise pas encore.
