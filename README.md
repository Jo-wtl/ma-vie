<p align="center">
  <img src="./icon-192.png" width="88" alt="Icône Ma Vie">
</p>

<h1 align="center">Ma Vie</h1>
<p align="center"><strong>Moins de charge mentale. Plus de temps pour vivre.</strong></p>
<p align="center">Une application personnelle, minimaliste et local-first pour simplifier les routines et les repas du quotidien.</p>

<p align="center"><a href="https://jo-wtl.github.io/ma-vie/">Ouvrir Ma Vie</a> · <a href="https://github.com/Jo-wtl/ma-vie/pulls">Développement</a></p>

## Vision produit

Ma Vie privilégie les interactions rapides, une interface apaisante et la maîtrise des données. Sa direction artistique **Liquid Graphite** associe des surfaces sombres, des effets de verre, des accents aqua, une typographie système et des icônes de style Lucide.

## Fonctionnalités disponibles — V2.9.1

| Espace | Fonctionnalités |
| --- | --- |
| Aujourd’hui | Routines personnalisables, saisie rapide et repères quotidiens |
| À table | Catalogue de recettes, filtres, favoris, portions ajustables, menus et liste de courses |
| Cuisine | Étapes guidées, minuteur et reprise locale d’une recette |
| Progression | Historique, calendrier et visualisations par période |
| Réglages | Préférences, export CSV et import de l’historique |

La PWA peut être installée sur l’écran d’accueil et conserve les données principalement dans le stockage local du navigateur. Les ressources déjà mises en cache peuvent rester disponibles hors ligne ; les images externes et les mises à jour nécessitent une connexion.

## Architecture

```mermaid
flowchart TD
    A["Ma Vie — PWA"] --> B["HTML · CSS · JavaScript"]
    B <--> C["LocalStorage"]
    D["Ma Vie Food — tâche planifiée"] --> E["GitHub · recettes.json"]
    E --> F["GitHub Pages"]
    F --> A
    B -. "V3.0 en développement" .-> G["API Supabase"]
    G --> H["Auth · PostgreSQL · RLS"]
    G -. "V3.1 prévue" .-> I["Web Push"]
    I -.-> A
```

| Technologie | Rôle |
| --- | --- |
| HTML / CSS / JavaScript | Structure, apparence et interactions |
| LocalStorage | Persistance des données sur l’appareil |
| Service Worker | Cache et disponibilité hors ligne |
| Web App Manifest | Installation de la PWA |
| Git / GitHub | Gestion de versions et collaboration |
| GitHub Pages | Hébergement du front-end |
| JSON | Catalogue de recettes structuré |
| Supabase / PostgreSQL | Authentification et stockage distant (bêta) |
| Web Push | Notifications distantes (à finaliser) |

## Ma Vie Food

Une automatisation ChatGPT est programmée chaque dimanche à 9 h (Europe/Paris) pour préparer sept recettes et mettre à jour uniquement `recettes.json` via le connecteur GitHub. Le front-end récupère le catalogue indépendamment des données personnelles.

Le workflow prévoit la lecture du fichier actuel, la génération, la validation de la structure et des identifiants, le commit et la vérification du résultat. Les images sont facultatives et doivent disposer de sources et droits de réutilisation vérifiables.

L’automatisation est configurée et active ; sa première exécution est prévue le 20 décembre 2026. Son fonctionnement réel de bout en bout reste à confirmer.

## Installation

### iPhone

1. Ouvrir [Ma Vie](https://jo-wtl.github.io/ma-vie/) dans Safari.
2. Choisir Partager, puis Sur l’écran d’accueil.
3. Lancer l’application depuis son icône.

### Développement local

Télécharger ou cloner la branche souhaitée, puis ouvrir un terminal dans le dossier contenant `index.html`. Avec Python 3 installé :

```sh
# macOS / Linux
python3 -m http.server 8000 --bind 127.0.0.1

# Windows
py -m http.server 8000 --bind 127.0.0.1
```

Ouvrir http://localhost:8000. Arrêter le serveur avec Ctrl+C. Le stockage de localhost est distinct de celui de GitHub Pages. Utiliser uniquement des données fictives pour les tests.

## Organisation du dépôt

```text
index.html             Interface, styles et logique applicative
recettes.json          Catalogue éditorial
sw.js                  Service Worker
manifest.webmanifest   Configuration PWA
apple-touch-icon.png   Icône iOS
icon-192.png           Icône PWA
icon-512.png           Icône PWA
README.md              Documentation
```

Les branches de développement ajoutent des modules séparés : `cloud.js`, `notifications.js` et leurs guides de test.

## Roadmap — Now / Next / Later

| Version | État | Périmètre |
| --- | --- | --- |
| V2.9.1 Liquid Graphite | Production | Expérience locale et cuisine guidée |
| V3.0 Cloud Sync | [PR #10 — brouillon](https://github.com/Jo-wtl/ma-vie/pull/10) | Authentification, sauvegarde manuelle, récupération, export complet |
| V3.1 Smart Notifications | [PR #11 — brouillon](https://github.com/Jo-wtl/ma-vie/pull/11) | Préférences, autorisation et prototype client de notifications |
| V3.2 Quality of Life | Envisagée | Accessibilité, performance, refactoring et tests |
| Friends & Family | Exploration | Comptes sur invitation et personnalisation, après validation de l’isolation |

### Critères avant publication

- V3.0 : tester la connexion réelle, l’isolation de comptes, les sauvegardes et restaurations fictives, les erreurs réseau et la migration. Finaliser la synchronisation des modifications et la séparation du stockage local par compte. La bêta actuelle refuse les conflits et ne réalise pas de synchronisation automatique.
- V3.1 : implémenter l’abonnement Web Push, le serveur d’envoi, la planification et le déclenchement après publication des recettes. Tester sur une PWA iOS installée. Les notifications automatiques ne sont pas actives.
- Préserver les données existantes et valider sur appareil réel avant toute fusion.

## Confidentialité et sécurité

Le dépôt est public : ne jamais y enregistrer de données personnelles, exports, mots de passe, jetons ou clés privées. Les données privées restent distinctes du catalogue éditorial. La V3.0 utilise une clé publique cliente et des politiques Row Level Security (RLS) ; leur validation en conditions réelles reste nécessaire. Le stockage local ne constitue pas un coffre-fort chiffré et les appareils partagés nécessitent des précautions supplémentaires.

Ma Vie est un outil d’organisation personnelle, pas un dispositif médical. Les rappels ne garantissent pas la réalisation d’une action ni la réception d’une notification.

## Maintenance

- `main` : version de production.
- `feature/v30-cloud-sync` : développement cloud.
- `feature/v31-notifications` : développement notifications, basé sur la V3.0.

Privilégier les pull requests, les tests et les petits changements vérifiables. Utiliser les Issues pour les bugs, les frictions UX et les améliorations. Éviter les informations privées dans les tickets publics.

L’amélioration continue repose sur l’usage réel du produit : utiliser, observer, prioriser, améliorer.

---

Documentation mise à jour le 15 décembre 2026.
