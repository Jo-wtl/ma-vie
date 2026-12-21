# Lot 3 — Essai sur Ma Vie - TEST

La branche de développement pointe encore par défaut vers le projet principal. Pour tester la suppression, utiliser uniquement une copie locale dédiée à Ma Vie - TEST et des comptes fictifs. Aucun compte réel, aucune sauvegarde de production et aucune clé secrète dans cette copie.

## Prérequis

1. Vérifier le nom du projet dans Supabase. Dans le projet de test, vérifier les quatre tables, leurs politiques et leurs contraintes. Le précédent essai terminé par ROLLBACK ne crée pas de tables permanentes. Si les tables manquent, préparer le schéma de test avant de tester les cascades.
2. Dans Authentication, autoriser le retour exact vers http://127.0.0.1:8053/ pour le test et garder le lien Supabase par défaut dans le modèle Reset Password. Les inscriptions publiques restent fermées.
3. Déployer uniquement la fonction delete-account dans le projet de test. L’entrée est supabase/functions/delete-account/index.ts, avec handler.js dans le même dossier. Configurer MA_VIE_ORIGIN à http://127.0.0.1:8053 sans barre finale. Vérifier que les variables Supabase par défaut nécessaires sont disponibles dans la fonction. Ne jamais les copier dans la page.
4. Depuis la racine de la branche lot3-confidentialite, lance `python3 scripts/lot3-test.py`. Utilise uniquement la Project URL et la clé publiable de **Ma Vie - TEST**. Elles sont utilisées en mémoire. Le script refuse la production connue. Vérifie le nom du projet toi-même car le lanceur ne peut pas identifier les autres projets Supabase. Ouvre http://127.0.0.1:8053/#reglages et vérifie le bandeau jaune « Ma Vie · TEST ». Réserve ce port à ce projet.
5. Commence par tester les comptes sans suppression. Pour la dernière étape uniquement, après déploiement de la fonction sur TEST, arrête le serveur avec Ctrl+C et relance `python3 scripts/lot3-test.py --avec-suppression`. Recharge la page en ligne. L’option masque ou affiche le formulaire dans la copie locale. Les protections côté serveur restent indispensables.

## Critères d’acceptation

- Sur un profil vierge, Médicament est absent. Activer dans Réglages, cocher une prise fictive, passer hors ligne et recharger. Retirer son accord. La routine et les heures disparaissent des vues et des exports. Les anciennes prises restent stockées. Le choix est propre à ce profil et à ce navigateur. Sans accord, une journée contenant une prise est mise en attente en entier, y compris les autres mesures.
- Créer deux utilisateurs fictifs A et B et synchroniser des données distinctes. Vérifier les quatre tables et les filtres PostgREST avec et sans consentement. Une prise sur A ne doit jamais être visible sur B.
- Vérifier le lien de récupération reçu par e-mail dans le même navigateur, le refus d’un lien expiré, puis la reconnexion avec le nouveau mot de passe.
- Déconnecter A avec effacement, annuler puis confirmer. Vérifier la conservation de B, du mode local et des données cloud de A. Les fichiers exportés, les autres appareils et les rappels iOS sont indépendants.
- Sur A uniquement, vérifier que l’annulation et un mot de passe incorrect laissent les deux comptes intacts. Confirmer ensuite la suppression du seul compte fictif A. Vérifier sa disparition dans Auth et les quatre tables, et la conservation de B. Ne pas activer la suppression en production avant cette vérification.

## Limites avant ouverture

Le suivi est facultatif. Le retrait local n’efface pas les historiques ni les copies externes. Le choix est enregistré avec une date et un numéro de version dans le navigateur. Ce journal local modifiable ne constitue pas à lui seul un dispositif de preuve centralisé. Définir les durées, le traitement de l’historique, l’information sur les destinataires, les modalités d’exercice des droits, les sauvegardes et l’hébergement avec un conseil compétent. La fonction refuse les comptes avec second facteur actif tant qu’un parcours adapté manque.

[Supabase Auth](https://supabase.com/docs/guides/auth/managing-user-data) · [PKCE](https://supabase.com/docs/guides/auth/sessions/pkce-flow) · [CNIL](https://www.cnil.fr/fr/les-bases-legales/consentement)
