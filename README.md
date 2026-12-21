<p align="center">
  <img src="./icon-192.png" width="88" alt="Icône Ma Vie">
</p>

<h1 align="center">Ma Vie</h1>
<p align="center"><strong>Moins de charge mentale. Plus de temps pour vivre.</strong></p>
<p align="center">Une application personnelle, minimaliste et local-first pour simplifier les routines et les repas du quotidien.</p>

<p align="center"><a href="https://jo-wtl.github.io/ma-vie/">Ouvrir Ma Vie</a> · <a href="https://github.com/Jo-wtl/ma-vie/pulls">Développement</a></p>

## Vision produit

Ma Vie privilégie les interactions rapides, une interface apaisante et la maîtrise des données. Sa direction artistique **Liquid Graphite** associe des surfaces sombres, des effets de verre, des accents aqua, une typographie système et des icônes de style Lucide.

## Fonctionnalités disponibles — V3.0.1

| Espace | Fonctionnalités |
| --- | --- |
| Aujourd’hui | Routines, stock de portions et compteur hebdomadaire des repas plaisir |
| À table | Catalogue de recettes, filtres, favoris, portions ajustables, menus et liste de courses |
| Cuisine | Étapes guidées, minuteur et reprise locale d’une recette |
| Progression | Courbe d’hydratation, répartition des repas et de l’énergie, calendrier |
| Réglages | Prénom, préférences, connexion, synchronisation, historique CSV et export JSON |

### Suivre les repas et l’hydratation

- Dans **J’ai cuisiné**, choisir le nombre de portions réellement préparées. Le chiffre 4 est un repère. Vérifier le total avant de valider. En fin de recette, ajuster la quantité et l’ajouter une seule fois depuis cet écran.
- **J’ai mangé** retire une portion. Le stock se reporte d’une semaine à l’autre. Pour corriger une saisie du jour, ouvrir **J’ai cuisiné** et choisir l’action sous le formulaire.
- Le compteur des repas plaisir repart le lundi. Le repère de 1 à 2 reste indicatif. Le graphique compare les portions consommées et les repas plaisir enregistrés.
- La courbe relie les jours consécutifs avec une quantité d’eau positive. Les jours sans saisie restent vides et ne comptent pas dans la moyenne.
- L’import accepte les anciens CSV à huit colonnes. Une ancienne journée de cuisine ne crée aucune portion. Un ancien repas au restaurant compte pour un repas plaisir. Les nouveaux exports ajoutent les quantités préparées, consommées et les repas plaisir.
- Après une utilisation hors ligne, laisser la synchronisation se terminer avant de modifier le stock sur un autre appareil. Deux appareils hors ligne peuvent décompter la même portion.

## Stockage et synchronisation

Ma Vie fonctionne sans compte. Après une première ouverture en ligne, le navigateur peut charger l’application et les recettes depuis son cache. Les modifications restent sur cet appareil jusqu’à leur envoi.

- **Mode local** — l’historique existant reste accessible après déconnexion. Il ne rejoint aucun compte automatiquement.
- **Compte Supabase** — utiliser les identifiants d’un utilisateur de l’application. Chaque compte possède son propre espace local. Cocher « Rester connecté » uniquement sur un appareil personnel.
- **Mode manuel** — récupérer la copie distante avant de modifier des données sur un nouvel appareil. Les boutons de sauvegarde et de récupération restent disponibles.
- **Mode automatique** — activer l’option pour chaque compte dans chaque navigateur. L’application synchronise les changements après une saisie, à l’ouverture, au retour au premier plan et à la reconnexion. Si elle est fermée, la reprise attend sa réouverture. Les changements sur un autre appareil ne sont pas diffusés en temps réel.
- **Suivi** — le nuage sur Aujourd’hui indique la dernière synchronisation de ce profil sur cet appareil et ouvre les réglages. En cas de conflit, exporter avant de choisir la version d’une journée ou d’un bloc entier.

### Restaurer un historique CSV

1. Dans le profil de destination, récupérer les données du cloud si le compte a déjà servi. Exporter une sauvegarde et vérifier les dates existantes.
2. Dans Réglages → Mes données, coller le texte du CSV séparé par des points-virgules, puis toucher Importer. **Les dates identiques sont remplacées.** Les journées absentes du fichier restent inchangées.
3. Vérifier le nombre de jours et ouvrir Progression. Sauvegarder manuellement ou activer la synchronisation automatique, puis vérifier la récupération sur un autre navigateur.

Le CSV couvre les journées. Le fichier JSON contient aussi les réglages, les repas et la session de cuisine du profil actif. Le champ d’import accepte uniquement le CSV.

## Architecture

```mermaid
flowchart TD
    A["Ma Vie — PWA"] --> B["HTML · CSS · JavaScript"]
    B <--> C["LocalStorage"]
    D["Ma Vie Food — tâche planifiée"] --> E["GitHub · recettes.json"]
    E --> F["GitHub Pages"]
    F --> A
    B <-->|Compte facultatif| G["API Supabase"]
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
| Supabase / PostgreSQL | Authentification et stockage distant |
| Web Push | Notifications distantes envisagées, inactives en V3.0 |

## Ma Vie Food

Le catalogue public `recettes.json` est indépendant des profils. Le scénario hebdomadaire prévu le dimanche à 9 h (heure de Paris) prépare sept recettes. Vérifier la publication dans GitHub avant de considérer une édition comme disponible. Conserver des identifiants stables pour les plats inchangés. Sans licence de réutilisation explicite et lien vers la licence, omettre les champs d’image. Une illustration de remplacement est prévue.

Les messages dans l’application signalent les nouveautés du catalogue et les actions sur les favoris. Les notifications système ne sont pas activées.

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
cloud.js               Authentification et synchronisation Supabase
tests/                 Tests Node.js avec données fictives
sw.js                  Service Worker
manifest.webmanifest   Configuration PWA
apple-touch-icon.png   Icône iOS
icon-192.png           Icône PWA
icon-512.png           Icône PWA
docs/                  Guides de test et de reprise sur Mac
README.md              Présentation et installation
```

## Vérification et maintenance

Avec Node.js récent, lancer `node --test tests/*.cjs` depuis la racine. Les tests simulent Supabase. Vérifier également sur appareil la reprise hors ligne, l’isolation des comptes et la restauration. Le [guide Mac](docs/REPRISE-MAC.md) décrit les essais de la [PR V3.0](https://github.com/Jo-wtl/ma-vie/pull/10).

Le code publié provient de `main`. Pour une modification du cache, mettre à jour la version dans `sw.js` et vérifier la liste des ressources. La [V3.1](https://github.com/Jo-wtl/ma-vie/pull/11) concerne le prototype de notifications.

## Confidentialité et sécurité

Le dépôt est public. Garder les exports, les données personnelles, les mots de passe et les clés secrètes hors du dépôt et des tickets. Le client utilise une clé publiable. Dans Supabase, maintenir la sécurité par ligne (RLS) sur `daily_logs`, `user_settings`, `meal_state` et `cooking_sessions`. Vérifier que les lectures et écritures sont réservées au propriétaire identifié par `auth.uid()`.

La déconnexion conserve les copies locales sur l’appareil. Les profils sont séparés dans le navigateur, sans chiffrement local par l’application. Éviter les appareils partagés. Conserver les sauvegardes dans un emplacement privé avant de supprimer l’application ou d’effacer les données du navigateur.

Ma Vie est un outil d’organisation personnelle. Les rappels ne garantissent pas la réalisation d’une action ni la réception d’une notification.
