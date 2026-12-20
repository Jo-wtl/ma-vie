# Ma Vie V3.0 — Tests sur Mac

Branche de développement `feature/v30-cloud-sync` (PR #10). La bêta inclut les corrections de confidentialité et le catalogue de la V2.9.2.

## Lancer depuis la copie Git existante du projet
Dans Terminal, depuis le dossier du dépôt, exécuter :

```sh
git fetch origin
git worktree add --detach ../ma-vie-v30-test origin/feature/v30-cloud-sync
cd ../ma-vie-v30-test && python3 -m http.server 8030 --bind 127.0.0.1
```

Ouvrir http://127.0.0.1:8030/ dans Safari. Ce port sépare le test du stockage de la V2.9.2 sur le port 8000. Pour arrêter le serveur, utiliser Ctrl+C. Pour le relancer, répéter uniquement la commande Python depuis le dossier de test.

## Premier essai local
- Dans un profil de test vide, ajouter un verre fictif. Dans Réglages > Synchronisation privée, exporter la sauvegarde complète sans se connecter. Vérifier la présence de la journée dans le JSON. Garder les exports privés.
- Tester le mode hors ligne après un premier chargement. Vérifier les recettes et le formulaire. Ne jamais déposer d’export ou d’identifiants dans le dépôt.

## Avant la mise en production
- Utiliser deux comptes fictifs et deux profils de navigateur vierges et distincts. La déconnexion conserve les données locales. Ne pas utiliser un profil partagé pour plusieurs personnes.
- Vérifier le schéma, les permissions et l’isolation des quatre tables dans Supabase. Tester les refus de lecture et d’écriture intercomptes indépendamment des filtres de l’interface.
- Vérifier sauvegarde, récupération sur profil vierge, conflits et reprise après erreur réseau. Tester sur Safari et iPhone.
- Ne pas migrer de données réelles avant validation de ces contrôles.

## Mettre à jour un dossier de test déjà créé

Arrêter le serveur avec Ctrl+C dans son terminal. Si le dossier de test est dans le dossier personnel, exécuter les commandes suivantes.

```sh
cd ~/ma-vie-v30-test &&
git fetch origin &&
git switch --detach origin/feature/v30-cloud-sync &&
python3 -m http.server 8030 --bind 127.0.0.1
```

La première commande ouvre le dossier, la deuxième récupère les mises à jour GitHub, la troisième sélectionne la révision de test et la dernière sert les fichiers uniquement sur le Mac. Les doubles esperluettes arrêtent la suite en cas d’erreur.

## Profils et synchronisation

1. Dans les réglages, exporter l’historique local avant connexion. Cet historique reste séparé des profils connectés. Se déconnecter pour le retrouver.
2. Se connecter avec le premier compte fictif. La session temporaire est liée à l’onglet. Réserver « Rester connecté » à un navigateur personnel hors navigation privée. La déconnexion conserve les données des profils sur le disque. La séparation locale par compte ne chiffre pas ces données.
3. Récupérer les données du cloud avant toute modification. Vérifier la journée de test. Activer ensuite la synchronisation automatique, facultative pour chaque compte sur ce navigateur. Modifier le prénom et enregistrer un verre de test. Vérifier le résultat dans un autre profil de navigateur connecté au même compte.
4. Après chargement, couper le réseau, ajouter un verre, puis rétablir la connexion avec l’application ouverte. Vérifier la reprise dans les réglages. Si l’application est fermée, la reprise attend sa réouverture avec le même compte.
5. Modifier la même journée sur deux appareils hors ligne. Reconnecter successivement les appareils. En cas de conflit, exporter avant de choisir. Le choix porte sur la journée entière ou sur le bloc concerné (réglages, menus et favoris, cuisine).
6. Vérifier que le second compte fictif ne voit aucun élément du premier, y compris après déconnexion et reconnexion sur le même navigateur.

Les quatre tables doivent avoir user_id, data et updated_at (horodatage renseigné à la création et renouvelé à chaque modification). Vérifier que la clé unique de daily_logs associe user_id et log_date et que les autres tables ont une ligne unique par user_id. Vérifier les droits SELECT, INSERT et UPDATE avec les politiques de sécurité par ligne. Aucune migration SQL automatique. Une session de cuisine terminée est marquée comme fermée. Les suppressions directes dans la base ne sont pas répliquées automatiquement.
