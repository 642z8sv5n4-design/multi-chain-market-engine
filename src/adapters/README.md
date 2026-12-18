# Adaptateurs de marché

Les adaptateurs doivent commencer en lecture seule et implémenter `MarketDataProvider` depuis `src/domain/market.ts`.

Chaque donnée doit exposer son mode (`demo` ou `live-readonly`), la plateforme, le réseau et l'heure d'observation. Ne jamais présenter des données de démonstration comme des cotations en direct.

Aucun adaptateur d'exécution de transaction ni aucune gestion de clé privée ne fait partie du périmètre initial.