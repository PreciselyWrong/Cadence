# TODO

Décisions, références et pièges du fork : [docs/fork/DECISIONS.md](docs/fork/DECISIONS.md).

## État actuel
Branche: `main` poussé en 2026.12.29 (Android 1.51.1), pas encore publié : la prod reste en 2026.12.21 | Arbre: `AGENTS.md` modifié, non commité, sans rapport
Tests: reprise de l'amont v2.2.0 verte sur SQLite et PostgreSQL 16, frontend, typage et lint (2026-12-29)
Bloqueur: GitHub refuse de lancer Actions sur le dépôt (« Actions has been disabled for this repository »), donc pas d'image Docker
Prochaine action: réactiver Actions sur GitHub, lancer le workflow « Custom Docker image » sur `main`, puis `scripts/publish-prod.sh` ; ensuite essayer « Se désabonner » sur une vraie newsletter, puis trancher les reprises de l'amont laissées de côté

## Now


## Next

- [x] Mails un par un : écran « N mails à archiver » retiré, web et Android #web #android
- [x] Web : cocher un événement du calendrier le masque dans Cadence, « Annuler » et « Réafficher » dans Réglages › Agendas #web
- [x] Mails : « Se désabonner » sur la carte d'une newsletter, web et Android (`docs/43-mail-triage.md`, « Unsubscribe ») #web #android
- [x] Mettre en prod `feat/moins-de-bruit` (web et Android) : Cadence 2026.12.21
- [ ] Après la mise en prod : essayer « Se désabonner » sur une vraie newsletter (capgw doit être déployé, dépôt Hermes-securite) #humain
- [ ] Android : la coche d'un événement du calendrier reste sur le téléphone ; la synchroniser avec le masquage du web (`hidden_calendar_events`) #android
- [ ] AGENTS.md : la règle ⛔ sur `TUDUDI_*` cite encore `env-compat.js`, retiré ; à corriger quand les modifs non commitées d'AGENTS.md seront tranchées #doc
- [ ] Fixture partagée web/Android pour les statistiques alcool (`fixtures/habits/`), aujourd'hui testées sur les mêmes cas des deux côtés sans fichier commun #test
- [x] Changelog de la prochaine mise en prod : les variables `TUDUDI_*` ne sont plus lues (compose Unraid vérifié le 2026-12-09 : aucune `TUDUDI_*`) #infra
- [x] Android : publier les statistiques alcool pondérées (`cd3dd9cb0`) : Android 1.50.2 sur NicoApps le 2026-12-09 (tag `android-v1.50.2`) #android
- [ ] Web : brancher `watchDataChanges` sur Notes et les vues enregistrées ; Aujourd'hui, Plan, Inbox et projets se rafraîchissent déjà en direct #web
- [ ] Wiki : capture « propositions » (la proposition de semaine ne s'affiche qu'avec un agent IA, absent du compte de démo) #doc
- [ ] Installer le client Linux RPM et configurer le raccourci KDE #humain
- [ ] Configurer Hermès capture et le classement IA en prod (`docs/41-auto-classify.md`) #humain #infra
- [ ] Ouvrir les issues amont et envoyer les PR préparées (`docs/fork/upstream-prs/`) #humain
- [ ] Redéployer l'outil Gmail (`--archive-token-file`) et configurer l'agent Hermes mail #infra
  Agent : Unraid par ssh.
- [ ] Sauvegarde du compte (`backend/services/userDataTransfer.js`) : habitudes, pages et sections de projet, sessions de concentration absentes de l'export JSON (la copie SQLite les contient) #web
- [ ] Amont (`chrisvel/tududi`) : relire les tris du job hebdomadaire T3 Code (lundi 9 h, branche `chore/upstream-*`, procédure dans `docs/fork/FORK.md`) ; dernier commit revu : `d69dc95bd` (v2.2.0, 2026-12-29), fusionné #infra

- [ ] « Docker upgrade test » (job GitHub planifié) échoue depuis le 2026-11-30 : 12 contrôles, dont la connexion après mise à niveau d'une ancienne base SQLite #test

## Ideas

- Parité amont web seulement : quitter un partage, choisir le repreneur des tâches
- Limite de projets actifs (compteur seulement)

## Done
- [x] Web : statistiques alcool pondérées par les verres (verres par semaine, journées 1-2 / 3-4 / 5+, comparaison, calendrier en intensité), parité avec Android (`AlcoholStats.tsx`, `frontend/utils/alcoholStats.ts`) #web
- [x] Retirer `backend/config/env-compat.js` (les `TUDUDI_*` ne sont plus lus)
- [x] Annuler la série « Weekly Planning » (doublon de « Revue hebdo »)
- [x] Ouvrir la tâche au clic depuis le widget Android #bug
- [x] Signer l'add-on Firefox Cadence en non listé (`web-ext sign --channel=unlisted`) #humain #infra
- [x] Découper une tâche en petites étapes minutées par l'IA (web et Android)

- [x] Un lien seul dans l'ajout rapide Android
- [x] Aujourd'hui sur Android : glisser-déposer pour ranger
- [x] Android : planifier sans toucher l'échéance
- [x] Frise du jour déplaçable sur Android
- [x] Icône de la source sur les tâches (web et Android)
- [x] Mode hors ligne web/Tauri fusionné dans `main`
- [x] Plugins (web et Android)
- [x] Notifications Tauri lisibles sur Fedora
- [x] Rien n'apparaît au survol ; le détail s'ouvre au clic
- [x] Clic sur un bloc ou un événement du calendrier : ouvre la tâche ou l'événement
- [x] Détail de tâche dans un panneau sous la page, pas à droite
- [x] Épinglés en tuiles (icône + nom) au-dessus du mini-calendrier
- [x] Bouton « Calendrier » visible quand le calendrier est caché
- [x] Calendrier sur 1, 3 ou 7 jours, flèches ‹ › pour changer de jour
- [x] Mode sombre retravaillé (anthracite bleuté, blocs nets)
- [x] Réordonner la liste du jour décale aussi les créneaux du calendrier (Sunsama)
- [x] « 7 prochains jours » renommé « Planifier » : mode Jours (tableau, calendrier à droite)
- [x] Planifier, mode Horizons : Cette semaine, Ce mois-ci, Mois prochain, Un jour (façon Akiflow)
- [x] Glisser vers un mois garde le mois sans date précise (`tasks.month_of`)
- [x] Horizon déduit de la date prévue (69744d66)
- [x] Tâches d'un mois remontées dans « à planifier » au début du mois (69744d66) ; Android : même règle dans `TaskViews.unsorted`
- [x] Tâches venues d'un TODO.md : se comportent comme de vraies tâches, sur le web et sur Android
- [x] Popup de tâche : boutons vers son projet et ses étiquettes ; clic dehors ferme
- [x] Bloc du calendrier ouvert surligné ; glisser ou étirer un bloc n'ouvre pas la tâche
- [x] Page « Planifier » (ex-7 prochains jours) : colonne Inbox à gauche, puis jours (tableau), Inbox retirée de la barre latérale
- [x] Android : Planifier (Inbox, Échues, 14 jours, Horizons), « Masquer les terminées » (Aujourd'hui, Planifier) et `tasks.month_of` (Room v18, synchro)
- [x] Style des apps de référence repris sur tout le desktop, pas seulement Aujourd'hui
- [x] Android : reprendre les décisions du style bureau
- [x] Android : horizon « Semaine prochaine » et envoi vers un horizon depuis Jours
- [x] Planifier après la revue UX : 14 jours, En retard, calendrier borné, clavier, ajout rapide, filtres, un « + » par colonne
- [x] Notifications Plasma riches : Terminé, +10 min, Ouvrir ; anneau couleur du projet
- [x] Cloche de notifications masquée dans l'app desktop (côté web)
- [x] Liens externes ouverts dans Firefox depuis l'app desktop + marqueur `CadenceDesktop/` (1a085cc6)
- [x] Inbox de Planifier : « + » crée une tâche ; tâches à classer listées dans la colonne (984ea756)
- [x] Markdown complet, barre de mise en forme (tableaux), liens `[[…]]`, mentions `@` et rétroliens dans notes et descriptions
- [x] Faire relire les traductions des 25 autres langues (relecture IA des 24 langues hors en/fr du web)
- [x] Cases `- [ ]` écrites dans une note : deviennent des tâches liées à la note
- [x] Notes et descriptions éditées en plan (outliner) : puces, Tab avec enfants, repli, zoom, puce -> tâche liée (web)
- [x] Android : notes et descriptions en plan (outliner), repli, zoom, puce -> tâche liée, case qui suit la tâche
- [x] Android : Inbox de Planifier à reprendre avec Planifier
- [x] Note de l'ajout rapide Android : fiche d'ajout retirée avant l'ouverture de l'éditeur
- [x] Note de l'ajout rapide Android : clavier placé dans le contenu quand la note a déjà un titre
- [x] Android : Markdown des notes et descriptions, puces, mentions `@` et rétroliens
- [x] Android : création d'une cible inconnue depuis sa puce, choix `@` des personnes, barre de mise en forme complète
- [x] Statistiques d'habitudes : moteur commun (motifs par jour, mois, 12 mois)
- [x] Statistiques d'habitudes : section « Patterns » web (26 langues, 375 px et bureau)
- [x] Statistiques d'habitudes : panneau « Régularité » Android
- [x] Plan web : « En retard » dans la colonne de gauche, au-dessus de la Boîte de réception
- [x] Plan web : voir les tâches que je repousse sans cesse
- [x] Cartes « Mail » dans « À trier » (serveur, web et Android)
- [x] Refonte Inbox + Liens (web et Android)
- [x] Web : reprendre la passe de soustraction Android
- [x] Sécurité : chiffrer `users.telegram_bot_token` avec `secretCipher`
- [x] PostgreSQL : `npm run db:migrate` après `db-prepare.js`
- [x] Parité web -> Android
- [x] Archiver `docs/fork/CADENCE-PARITY.md`
- [x] Liens : n'extraire que les liens qui portent une vraie action
- [x] Autofocus sur textarea en saisie de note + fermeture du modal lors de l'ajout
- [x] Ouvrir la tâche à froid depuis le calendrier

## Dropped

- V/E/M/D (abandonné : le planificateur Hermès arbitre ; archivé dans la note « Archive V/E/M/D » et `~/Documents/cadence-archives/`)
- Bilan du soir sur Android (remplacé par les agents Hermes dans la Boîte des agents, `docs/39-daily-brief.md`)
- Résumé matinal (remplacé par les agents Hermes dans la Boîte des agents, `docs/39-daily-brief.md`)
- Résumé du jour, retours sur le téléphone (remplacé par les agents Hermes dans la Boîte des agents, `docs/39-daily-brief.md`)
