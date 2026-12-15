# V3.1 — Notifications

Prototype client seulement, aucune notification automatique active. Les préférences sont locales. Le bouton de test demande la permission et affiche une notification via le service worker. Tester sur une PWA installée sur iOS 16.4+ ; le test local ne valide pas Web Push distant.

## Suite après validation V3.0
- Créer un registre privé des abonnements Web Push par utilisateur et appareil, avec RLS ; gérer désabonnement et expiration.
- Générer une paire VAPID, conserver la clé privée uniquement côté serveur dans Supabase Edge Function Secrets. Seule la clé publique peut être intégrée au client.
- Implémenter abonnement PushManager et envoi de test authentifié, avec validation stricte des destinations et limitation de débit.
- Prévoir une planification Europe/Paris tenant compte des changements d’heure ; au maximum un rappel quotidien, sur préférence explicite. Une validation hors ligne peut ne pas être connue du serveur ; ne jamais déduire une prise réelle de l’absence de donnée.
- Notifications génériques sans données personnelles sur écran verrouillé. Conserver le rappel système indépendant ; livraison Web Push non garantie.
- Pour les recettes : déclencher seulement après vérification de la publication du catalogue ; dédupliquer par version et appareil, aucun envoi si publication échoue. Ne pas exposer de clé privilégiée au dépôt ni à la tâche éditoriale.
- Tester permission refusée, hors ligne, désactivation, appareil expiré, isolation des comptes, doublons, ouverture du bon onglet et absence de notifications inutiles.

Ne pas fusionner avant validation de la V3.0 et de ces tests. Aucun secret créé, aucun abonnement enregistré, aucun envoi distant effectué.
