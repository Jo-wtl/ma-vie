# Ma Vie V3.0 — Reprise sur Mac

## État au 15 décembre 2026
- Supabase : quatre tables créées, RLS et permissions configurées. Lecture anonyme refusée en SQL ; isolation simulée validée sur daily_logs. Clé secrète précédemment partagée révoquée selon confirmation utilisateur.
- Branche `feature/v30-cloud-sync`, PR #10 en brouillon. Production V2.9.1 inchangée.
- Adresse du projet confirmée ; seule la clé publishable est utilisée.
- Sauvegarde CSV de l'historique déjà effectuée par l'utilisateur. Aucun transfert réel effectué.
- Test Windows interrompu : commande py indisponible sur le PC professionnel.

## Reprendre sur Mac personnel
1. Télécharger le ZIP de https://github.com/Jo-wtl/ma-vie/tree/feature/v30-cloud-sync via Code > Download ZIP. Décompresser.
2. Ouvrir Terminal (Spotlight : Cmd + Espace, saisir Terminal).
3. Saisir `cd ` (avec espace), glisser le dossier contenant index.html et cloud.js dans Terminal, puis Entrée.
4. Vérifier `python3 --version`. Si absent, ne pas installer à l'aveugle : choisir une installation appropriée sur le Mac personnel.
5. Lancer `python3 -m http.server 8000 --bind 127.0.0.1` et laisser Terminal ouvert.
6. Ouvrir http://localhost:8000 dans un profil de navigateur personnel. Le stockage de localhost est distinct de GitHub Pages.
7. Ouvrir Réglages > Synchronisation privée. Vérifier que le compte se connecte. Ne partager aucun mot de passe ni jeton.

## Tests restants avant publication
- Vérifier les accès réels via API, et l'isolation avec deux comptes de test distincts.
- Tester sauvegarde et récupération avec données fictives et un compte de test dédié, sans utiliser le véritable historique. Vérifier les quatre tables, les conflits, les erreurs réseau et la reprise.
- Vérifier export JSON et comportement hors ligne. Tester Safari/iPhone.
- La bêta actuelle ne fait que l'insertion et la récupération des entrées manquantes : elle refuse les différences. La mise à jour des entrées existantes et la propagation des suppressions restent à concevoir et tester. Les sessions sont temporaires en mémoire. Aucun transfert automatique.
- Ne pas fusionner la PR #10 avant validation. Ne jamais publier les identifiants, les données personnelles ou les exports dans ce dépôt public.
- Arrêter le serveur local avec Ctrl+C dans Terminal.
