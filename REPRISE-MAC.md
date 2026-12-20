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
- Sessions temporaires en mémoire. Aucun transfert automatique. Seuls les éléments manquants sont ajoutés. Les différences bloquent l’opération. Pas de propagation des suppressions ni de mise à jour des lignes existantes.
- Ne pas migrer de données réelles avant validation de ces contrôles.
