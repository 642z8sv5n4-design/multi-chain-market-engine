# Multi-Chain Market Engine

Interface web de simulation et d'analyse multi-chaînes. Version initiale : **0.1.0**.

## Fonctionnalités actuelles
- Tableau de bord responsive (ordinateur et mobile).
- Jeu de données fictives clairement identifié.
- Paramètres d'un scénario : spread, taille d'ordre, inventaire maximum et durée.
- Démarrage / pause d'une simulation de démonstration.
- État des plateformes et journal de session.
- Aucun portefeuille, aucune clé privée et aucune transaction réelle.

## Architecture prévue
- `src/domain` : modèles métier, interfaces et calculs purs.
- `src/adapters` : adaptateurs de lecture de données par chaîne et plateforme.
- `src/engine` : moteur de simulation, stratégies et gestion du risque.
- `src/providers` : fournisseurs de données de marché.
- `src/components` : composants d'interface réutilisables.

## Démarrer en local
```bash
npm install
npm run dev
```

## Construire
```bash
npm run build
```

## Périmètre et sécurité
Ce projet est un laboratoire d'analyse et de simulation. Il ne doit pas créer de volume fictif destiné à tromper des participants au marché, ni exécuter des transactions circulaires ou auto-négociées. Les futures intégrations commenceront en lecture seule et devront distinguer les volumes observés des résultats simulés.
