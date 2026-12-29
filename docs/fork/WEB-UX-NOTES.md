# Notes UX web → Android

Journal des décisions et corrections d'interface faites sur le web, pour que l'agent Android les reprenne. Une entrée par changement : ce qui n'allait pas, ce qui a été décidé, ce que l'app doit reprendre. Le comportement compte, pas le code React. Les jetons visuels (couleurs, rayons, typo) restent dans `DESIGN-TOKENS.md`.

## Cap

Interface directe, très claire, sans encombrement. Références de comportement : Things 3, TickTick, Todoist (jamais leur code, leurs ressources ni leurs textes).

- Une information n'apparaît qu'une fois par écran ; pas de métadonnée répétée sur chaque ligne si l'en-tête la porte déjà.
- Aucun bouton sans effet visible : un contrôle qui ne fait rien est retiré, pas laissé.
- Le contenu suit la largeur disponible ; jamais de défilement horizontal involontaire.

## Journal

### 2026-12-09 : statistiques alcool pondérées par les verres sur le web

- **Décision** : la page d'une habitude alcool montre « Statistiques alcool » au-dessus de la saisie des verres, reprise de la feuille Android : choix 30 jours / 90 jours (par défaut) / 1 an / Tout, jours avec alcool sur jours suivis, verres par semaine (à partir de 7 jours suivis), verres notés, moyenne par jour bu, maximum en un jour, ligne de comparaison avec la même durée juste avant, journées 1-2 / 3-4 / 5+ / à préciser, et calendrier hebdomadaire teinté (rose, rouge, rouge cerclé). Calcul dans `frontend/utils/alcoholStats.ts`, jumeau de `AlcoholStats.kt`. **Android** : rien à reprendre, c'est la parité.

### 2026-11-26 : « Découper en étapes » dans la fiche de tâche

- **Problème** : une grosse tâche reste sans premier geste à faire ; ajouter à la main cinq sous-tâches minutées est long.
- **Décision** : sous les sous-tâches de la fiche, un lien discret « Découper en étapes » (étincelle), seulement pour une tâche de premier niveau (ni sous-tâche, ni tâche d'un fichier `TODO.md`). Il ouvre une feuille (bas d'écran sur téléphone, centrée au-dessus) qui appelle l'IA (`POST /api/task/:uid/breakdown`, rien n'est écrit) : état « L'IA découpe la tâche… », puis la liste éditable. Chaque étape a un nom, des minutes (5 à 720, vide permis), monter, descendre, retirer ; « Ajouter une étape » ajoute une ligne à 5 min (50 au plus) et Entrée dans le dernier nom en ajoute une aussi. Un nom vide est une ligne ignorée ; une durée hors bornes ou un nom de plus de 200 caractères bloque le bouton et affiche une ligne d'erreur. En pied : « Total : 1h 20m » (étapes nommées avec une durée) et « Ajouter N étapes » qui crée les sous-tâches d'un coup (`/breakdown/apply`) puis recharge la liste ; échec : la feuille reste ouverte avec une alerte. Échap ferme la feuille seule, pas la fiche.
- **Sans IA** (désactivée, non configurée, en panne, ou réponse vide, ou requête en échec) : la feuille demande « Première étape de 2 min ? » avec une seule ligne vide à taper (5 min par défaut, la plus petite durée stockée), une ligne de raison discrète (« IA désactivée. », « IA non configurée. » avec lien vers Profil › Assistant IA, « IA indisponible. », « L'IA n'a proposé aucune étape. ») et « Ajouter une étape ».
- **Réglages** : carte « Découper en étapes » en bas de Profil › Assistant IA, enregistrée à part (activé, modèle, étapes au plus, durées minimale et maximale d'une étape, caractères de la note, jetons de réponse), avec la valeur par défaut du serveur sous chaque champ.
- **Android à reprendre** : le même parcours dans la fiche de tâche (action sous les sous-tâches, feuille avec chargement, liste éditable, total, un seul appel d'ajout) et la même invite sans IA ; pas d'entrée dans le menu de tâche (le lien de la fiche suffit) ; réglages dans l'écran de l'Assistant IA.

### 2026-11-22 : Week-end à la demande, jours choisis et image partagée

- **Problème** : la fiche Week-end n'arrivait que le jeudi pour samedi-dimanche, sans entrée sur le web, 2 à 4 idées par demi-journée, et rien pour la montrer à la famille.
- **Décision** : bouton « Week-end » dans l'en-tête de Revue (`?weekend=1`, la feuille s'ouvre sur toute page) ; dans la feuille, « Autres jours » (icône agenda) montre les 14 prochains jours, 4 au plus, samedi et dimanche teintés, le prochain week-end présélectionné, puis « Préparer » ; la demande s'affiche « En préparation pour mer. 25, sam. 28 » au-dessus du dernier week-end, qui reste décidable ; au moins 5 idées par jour libre ; « Partager » (icône partage) crée une image PNG (dégradé selon la météo dominante, une carte par jour, nom de la demi-journée une seule fois, pastille « À l'agenda » sur les choix, idées ignorées absentes), envoyée par la feuille de partage du système, sinon copiée ou téléchargée.
- **Android** : livré dans la même étape (1.46.0) : mêmes règles et mêmes cas (`fixtures/weekend/request-and-share.json`), image dessinée par `WeekendShareImage.kt` et partagée par `FileProvider`.

### 2026-11-20 : résumé utile et mail complet dans « Trier mes mails »

- **Décision** : le résumé accepte 500 caractères et garde ses sauts de ligne, en visant 2 à 3 lignes qui disent qui écrit, le sujet, l'action et son échéance. Le mail complet (`excerpt`, 20 000 caractères maximum) reste replié sur 5 lignes ; « Lire le mail » le déplie entièrement, « Réduire » le replie. Le serveur retire le HTML et décode ses entités ; le rendu reste du texte simple.
- **Android** : le résumé du paquet garde déjà ses sauts de ligne ; la limite du parseur du mail passe à 20 000 caractères. La ligne compacte du choix d'archivage reste sur une ligne.

### 2026-11-19 : un seul menu de tâche, sélection multiple, ajout rapide lu (web)

- **Problème** : trois menus clic droit différents (listes en densité minimale seulement, Aujourd'hui, Planifier), aucun complet ; « Supprimer » absent d'Aujourd'hui et de Planifier, enterré sous la liste des projets ailleurs ; rien sur les cartes des jours de Planifier ni en densité dense ; pas de sélection multiple dans les listes ; « Ajouter une tâche » ne lisait ni date ni priorité. Audit : `docs/fork/QOL-AUDIT-WEB.md`.
- **Décision** : un seul menu de tâche partout (clic droit, appui long, bouton « ⋯ », touche Menu), court grâce aux sous-menus : actions de la page en tête, puis Ouvrir, Terminer, Date ▸, Priorité ▸, Déplacer vers un projet ▸, Épingler, Dupliquer, Transformer en projet, Copier le lien, Copier le titre, et Supprimer en dernier, en rouge, avec « Annuler » au lieu d'une confirmation. Ctrl/Cmd+clic et Maj+clic choisissent plusieurs tâches ; une barre en bas fait Terminer, Date, Priorité, Projet, Supprimer pour toutes, avec une seule annulation. La ligne d'ajout lit `demain !1 #Projet`. Dans la fiche, J et K passent à la tâche suivante ou précédente. Règles : `docs/00-tasks-behavior.md` › Minimal Row Gestures.
- **Android à reprendre** : le même menu sur l'appui long de chaque ligne et carte (mêmes entrées, même ordre, Supprimer avec annulation) et la lecture de l'ajout rapide ; la sélection multiple reste à décider sur téléphone. Voir `TODO.md` › Now.

### 2026-11-19 : Aujourd'hui : feuille « Replanifier », pli « Demain » et ligne du temps (web)

- **Problème** : la page Aujourd'hui web affichait encore « Tout faire aujourd'hui » sur les tâches en retard sans choix fin ni étalement, n'avait pas le pli « Demain · N » avant « Suggestions · N », et séparait simplement les tâches à heure des tâches sans heure sans axe temporel ni créneau libre exploitable sur place.
- **Décision** : alignement sur Android 1.37.0 : (1) bouton « Replanifier » dans l'en-tête « En retard · N » ouvrant une feuille dédiée (`OverdueReplanSheet.tsx`, règle `overdueReplan.ts`) avec Aujourd'hui, Demain, Fait, « Plus… » (5 jours suivants avec charge, horizons, date libre, Abandonner ; Fait / Passer cette fois pour les récurrentes ; pas d'abandon sur `TODO.md`), « Tout à demain » et « Étaler sur 7 jours » via `spreadOverdue.ts`, avec annulation sur place et toast « Annuler » ; (2) pli « Demain · N » avant « Suggestions · N » (`todayLater.ts`), alimenté par `fetchDay(tomorrow)` sans doublon ; (3) liste en ligne du temps (`todayTimeline.ts`) : « À caser » (tâches dont l'heure est passée sans être faites en tête, puis sans heure) et « Ma journée » (trait maintenant, passé atténué, prochaine chose mise en avant, « en même temps » en cas de chevauchement avec un événement, créneau libre avec « Caser les N ici ») et « N à faire » sous la date.
- **Android** : déjà livré en 1.37.0 (`OverdueReplan.kt`, `PlanBoard.todayLater`, `TodayTimeline.kt`).

### 2026-11-13 — Feuille de route trimestrielle (web, reprise de l'amont v2.1.0)

- **Ajout** : page `/roadmap` (entrée « Roadmap » de la barre latérale, réglable dans Profil › Barre latérale) et onglet Chronologie d'une zone : zones, projets et tâches sur un trimestre, objectifs en losange à leur date cible, barres de résumé du premier début au dernier terme.
- **Android** : à reprendre, voir `TODO.md` › Now. Textes seulement en anglais pour l'instant.

### 2026-11-13 — Propositions : « Planifier ma semaine » et « Préparer ma revue » (web)

- **Problème** : le bouton ouvrait un chat avec l'agent ; l'attente était incertaine et l'agent se voyait.
- **Décision** : le bouton lance la demande en fond et affiche son état (« En préparation… », puis « Ta semaine est prête »). La fenêtre est native : une phrase de synthèse, les questions en puces, les changements par jour avec une case chacun (cochée par défaut), puis « Appliquer (N) », « Répondre », « Plus tard », « Ignorer ». Rien ne change avant « Appliquer ». La revue rapide s'ouvre avec le choix de l'agent présélectionné et sa raison ; une touche valide.
- **Android à reprendre** : vérifier que la feuille Android a les mêmes libellés, le même ordre des groupes (jours, « Cette semaine », « Plus tard », « À abandonner ») et la même touche Entrée (applique) que le web.

### 2026-11-13 — Chronologie de projet : liens et décalage en cascade (web)

- **Problème** : la Chronologie (Gantt) dessinait les liens « bloque » sans permettre d'en créer, ignorait les tâches planifiées à la semaine ou au mois, et déplacer une tâche ne déplaçait pas celles qui l'attendent.
- **Décision** : glisser le point au bout d'une barre sur une autre tâche crée le lien (la première bloque la seconde) ; cliquer une flèche propose « Retirer le lien ». Une tâche à la semaine ou au mois sans dates est une barre hachurée sur toute la période, déplacée par semaines ou mois entiers. Le serveur pousse plus tard toute tâche bloquée qui ne suit plus son bloqueur (au jour, à la semaine ou au mois, `docs/00-tasks-behavior.md`), jamais plus tôt ; un toast nomme les tâches décalées, sur toutes les pages. Terminer une tâche bloquée reste possible après confirmation.
- **Android à reprendre** : le décalage arrive déjà par la synchro. L'app n'a ni les liens entre tâches ni la Chronologie : `TODO.md` › Now.

### 2026-11-13 — Aujourd'hui : la grille suit les heures visibles (web)

- **Problème** : le calendrier d'Aujourd'hui ne dessinait que la journée de travail (`day_hours`, 08:00-18:00 par défaut) : impossible de voir ou de déposer une tâche avant ou après, et le réglage « Heures visibles » du calendrier ne s'appliquait pas ici.
- **Décision** : la grille couvre les heures visibles du calendrier (`ui_settings.calendar.visibleHours`, journée entière par défaut), élargie autour des tâches planifiées et des événements. Les heures de travail restent utilisées pour la capacité, « Tout placer » et les créneaux libres ; sur la grille, le temps hors de la journée de travail est légèrement grisé, et la grille s'ouvre au début de la journée de travail quand rien n'est planifié. Même règle pour les vues sur 3 et 7 jours. Pas de barres « N plus tôt / N plus tard » sur Aujourd'hui : la grille s'élargit à la place.
- **Android à reprendre** : l'application ne lit pas `ui_settings.calendar.visibleHours`. Sa grille horaire (`app/.../agenda/AgendaTimeViews.kt`) dessine toujours 0-24 h et démarre à 08:00 ou une heure avant maintenant. Aujourd'hui (`tasks/ui/TodayTab.kt`) n'a pas de grille horaire. À faire : lire le réglage dans l'Agenda et griser les heures hors journée de travail (`planning` de l'app), comme le web.

### 2026-11-13 — Notes : /notes ouvre toujours la vue d'ensemble (web)

- **Problème** : sur grand écran, `/notes` ouvrait tout de suite la note la plus récente ; l'utilisateur veut arriver sur la liste de ses notes, pas dans une note. Une adresse de note introuvable tombait aussi sur la première note.
- **Décision** : `/notes` sans note ouvre toujours la vue d'ensemble (liste ou galerie, tous écrans) ; `/notes/<uid>` d'une note introuvable aussi. Une note ne s'ouvre que sur un clic, depuis la barre latérale, un lien ou la vue d'ensemble. « Toutes les notes » du ⋮ mène à `/notes`. Code mort retiré (sélection automatique, indicateur de visite, état `overview` de la navigation).
- **Android** : rien à changer. L'onglet Notes (`ui/NoteViews.kt`, `NotesTab`) affiche déjà la vue d'ensemble et n'ouvre une note qu'au toucher (`TasksScreen.kt`).

### 2026-11-12 — Vocabulaire unique (web)

- **Problème** : un même concept avait plusieurs noms selon l'écran : « domaine » à côté de la page « Zones », priorités « Faible / Élevée » ici et « Basse / Haute » là, textes d'aide de recherche différents d'une liste à l'autre (« Rechercher des tâches... », « Rechercher une tâche… »), « Créer la tâche » sur les cartes Mail contre « Créer une tâche » ailleurs.
- **Décision** : un terme par concept, dans les 26 langues. Zones : « zone(s) », jamais « domaine(s) ». Priorités : `priority.*` seul, « Basse / Moyenne / Haute », rien d'affiché quand la priorité est vide. Recherche : « Rechercher… » partout. Verbe de décision : « Créer une tâche » (cartes Mail, revue, liens). Pluriels par `count` (fini « 1 tâches »).
- **À reprendre sur Android** (vérifié dans `android/**/res/values/strings*.xml`, le français y est la langue par défaut) : priorités déjà « Basse / Moyenne / Haute » et recherche déjà « Rechercher… ». À changer : `tasks_lists_area` « Domaine » → « Zone » ; `tasks_projects_no_area` « Sans domaine » → « Sans zone » (et `TaskOverviewsTest`) ; `areas_filter_label` « Filtrer par domaine » → « Filtrer par zone » ; `areas_suggest` « Proposer 5 domaines » → « Suggérer 5 zones » ; `auto_classify_area` « Domaine : %1$s » → « Zone : %1$s » ; les deux « Domaine » de `tasks/model/SyncConflicts.kt` → « Zone » ; `triage_mail_create_task` « Créer la tâche » → « Créer une tâche ».

### 2026-11-12 — Plugins (web et Android)

- **Problème** : un plugin du serveur (`docs/46-plugins.md`) se gérait seulement depuis Profil › Plugins du web, et sa page n'existait pas sur le téléphone.
- **Décision** : Android a la même gestion dans Réglages › Plugins (administrateur seulement : rubrique masquée quand `GET /api/plugins` répond 403) : ajout par adresse Git, Tout recharger, et par plugin état, version, description, permissions, événements, dernière erreur, interrupteur, réglages générés (secret masqué, « Enregistré », « Effacer »), Vérifier les mises à jour, Mettre à jour, Recharger, Supprimer avec confirmation ; erreurs du serveur affichées telles quelles. Les entrées de menu vont dans le sélecteur de listes sous « Plugins » (dernière réponse gardée hors ligne) ; un toucher ouvre la page dans une WebView plein écran, jeton ajouté aux GET de même origine ; le SDK de la page (`/api/plugins/sdk.js`) lit le jeton par `window.CadenceBridge` (rendu seulement à une page du serveur) et l'ajoute à toutes ses requêtes, écritures comprises, et `cadence.open` ouvre dans l'app une tâche, une note, un projet, ou dehors une adresse http(s).

### 2026-11-12 — Notes et descriptions en plan (outliner) (web)

- **Problème** : une note ou une description se rédigeait comme un document ; réorganiser des idées imbriquées demandait de couper-coller des lignes et de compter les espaces ; impossible de replier une branche ou de se concentrer sur une seule ; une case écrite dans une note ne devenait jamais une vraie tâche.
- **Décision** : plan par défaut partout, sans réglage par note (`docs/45-outliner.md`). Chaque ligne nouvelle est une puce ; Entrée coupe la puce, Tab / Maj+Tab déplacent la puce avec ses enfants (sortie façon Workflowy : juste après le parent), Retour arrière en début de puce vide la supprime, Alt+↑/↓ échange avec la sœur, Ctrl+↑/↓ replie (chevron à gauche, « … »), clic sur le point ou Ctrl+. zoome (fil d'Ariane « Tout › … »), Ctrl+Entrée case, Maj+Entrée ligne de suite. Même chevron et même zoom en lecture. Repli mémorisé par lecteur sur l'appareil. Clic droit sur le point : Zoomer, Replier, Créer une tâche ; Ctrl+Maj+T fait de la puce une tâche du projet de la note et remplace son texte par `[[task:Nom]]` ; la case d'une puce liée suit l'état de la tâche et la termine au clic. Stockage inchangé : listes Markdown `- `, retrait de 2 espaces.
- **À reprendre sur Android** : éditeur des notes et descriptions en plan avec les mêmes règles de texte (couper, retrait avec enfants, sortie après le parent, fusion, échange, case), repli (mémorisé sur l'appareil) et zoom, appui long sur la puce : Zoomer / Replier / Créer une tâche (même nom sans Markdown, projet de la note, texte remplacé par `[[task:Nom]]`), case liée qui suit `done` de `POST /api/content-links/resolve`.

### 2026-11-12 — Cartes Mail dans « À trier » (web)

- **Problème** : les mails qui demandent une action n'arrivaient que par le bot texte, où il est pénible de décider.
- **Décision** : une carte par fil dans « À trier » : objet en titre, expéditeur et date, résumé, début du brouillon préparé ; gestes Tâche (nom et échéance préremplis, modifiables, 2 touchers), Répondre (ouvre le fil ou le brouillon dans Gmail), Plus tard (revient demain à 8 h), Ignorer ; case « Archiver dans Gmail » seulement si la passerelle est réglée. Bouton principal : Répondre si l'agent suggère une réponse, sinon Tâche. Tout texte venu du mail est rendu en texte brut, jamais en Markdown ni en lien.
- **À reprendre sur Android** : même carte et mêmes gestes dans `ui/triage/` ; fait le 2026-11-12 (1.17.0, `ui/triage/MailCards.kt`).

### 2026-11-12 — Style d'Aujourd'hui sur tout le bureau, passe de soustraction (web)

- **Problème** : seules Aujourd'hui et Planifier suivaient la refonte ; les autres pages gardaient un fond gris, un titre maigre (`text-2xl font-light`), des contrôles refaits à la main, des lignes à liseré coloré et des compteurs « 0 tasks · 0 notes · 0 projects ».
- **Socle** : surface neutre unique derrière toutes les pages (`bg-surface`, plus de gris autour du contenu) ; en-tête commun `Shared/ui/PageHeader.tsx` (titre 800, une seule rangée d'actions à droite qui passe à la ligne sans chevaucher, ligne de résumé facultative, filtres dessous) ; ligne commune `Shared/ui/ListRow.tsx` (deux niveaux comme une ligne de tâche : titre, puis le contexte en gris ; clic = ouvrir ; ⋯ au survol ou au focus, au clic droit, toujours visible au toucher, et chaque action existe aussi sur la page de l'élément) ; champ de filtre `Shared/ui/SearchField.tsx`.
- **Étiquettes** : lignes simples ; la couleur de l'étiquette est le seul signal (point de 6 px, ou son icône teintée) ; usages sans les zéros (« 5 tâches · 2 notes », rien si inutilisée) ; tri par utilité : épinglées, puis les plus utilisées (sous-arbre compris), puis le nom ; plus de groupes par lettre.
- **Projets** : liste par défaut (la galerie reste au choix) ; une ligne = icône du projet dans sa couleur (seule couleur), nom, puis domaine · statut seulement s'il dit autre chose qu'« actif » (ni « Non commencé » ni « En cours ») · échéance · prochaine action ; nombre de tâches ouvertes à droite s'il est non nul ; plus de tableau, de barre d'avancement, d'avatars ni de pastille de statut colorée (aussi retirée des cartes) ; statut, partage, modèle et suppression dans le ⋯ ; tri par défaut : dernière activité ; filtres sous le titre.
- **Zones** : mêmes lignes (point de la couleur de la zone, nom, puis « 3 projets · 2 objectifs · 12 tâches » sans les zéros, accordés au pluriel : clés `counts.*`) ; tri et « Suggérer 5 domaines » dans l'en-tête ; description de la zone seulement sur sa page.
- **Inbox** : en-tête commun (« À trier (n) » en bouton discret, plus d'aplat ambre ; « Trier ») ; champ de saisie sur une surface neutre bordée d'un filet, sans ombre ; « Tâches à classer » en lignes comme une tâche (titre, lieu en gris, « Quand ? » en boutons neutres), cinq d'abord puis « Tout afficher » ; « Récemment capturé · n » en en-tête de section comme Aujourd'hui. Deux gestes par idée : clic = ouvrir le tri (Tâche · Liens · Note · Projet en boutons neutres, plus de texte coloré par choix), touche Suppr = supprimer ; la croix qui n'apparaissait qu'au survol est retirée (Supprimer reste dans le panneau).
- **Une seule fiche de tâche** : sur toutes les pages (Inbox, projets, étiquettes, revue, recherche…), une tâche s'ouvre dans la même fiche flottante qu'Aujourd'hui et Planifier (large, sur le bas de la page, « Agrandir » la met en pleine page) ; un clic dehors, Échap ou un second clic sur la même ligne la ferme ; plus de panneau étroit à droite ni de colonne réservée. Tout ce qui ouvrait une tâche par son identifiant (notifications, liens, recherche, Tâches à classer) passe par cette fiche ; le dialogue ne reste que pour une occurrence isolée d'une série et sur les pages tâche et habitude. Bouton de ligne « Ouvrir le détail ».
- **Liens** : la vue liste devient une vraie liste (plus une grille de cartes) : vignette 40 px (case neutre sans image), titre, une ligne de description, puis domaine · statistiques GitHub · date de revue · projet · étiquettes en gris ; la note seulement une fois écrite (« Ajouter une note » passe dans le ⋯) ; recherche, filtres et « Archivés » sous le titre, en champs pleins sans bordure. La galerie reste au choix. Le ⋯ commun (`OverflowMenu`) prend l'apparence du menu du design system (bouton nu, menu sur la surface).
- **Personnes** : en-tête commun, filtres Tous / Membres / Contacts en sélecteur segmenté (`Shared/ui/Segmented.tsx`, le même que Jours | Horizons de Planifier ; nombre seulement s'il est non nul) ; une ligne = point de couleur, nom, puis rôle · e-mail · archivé en gris ; plus de groupes par lettre ni de liseré.
- **Habitudes** : en-tête commun, « N sur M faites » en ligne de résumé, Habitudes / Archivées en sélecteur segmenté, titres de groupe en en-tête de section discret ; cartes inchangées (déjà neutres, couleur au prorata).
- **À trier** : en-tête commun (« N à voir » en résumé) ; la carte sur une surface basse bordée d'un filet ; boutons du design system (principal plein, autres neutres).
- **Revue** : en-tête commun ; « Revue rapide » devient le bouton principal de l'en-tête (la carte d'invitation disparaît, son texte passe en info-bulle) ; les étapes en sélecteur segmenté sous le titre, nombre seulement s'il est non nul.
- **Notes (vue d'ensemble)** : en-tête commun ; la vue liste devient une liste de lignes (`Shared/NoteRow.tsx` : point de couleur de la note ou icône, titre, puis la première ligne écrite sans Markdown · projet) au lieu d'une grille de cartes de 280 px ; la galerie reste au choix. L'éditeur et l'en-tête de la note ne changent pas ici (refonte de l'éditeur en cours ailleurs).
- **Calendrier** : en-tête commun (« Calendrier » + mois en sous-titre), vues en sélecteur segmenté, impression, options, ‹ Aujourd'hui › en boutons du design system ; la grille et les blocs ne changent pas encore (blocs pastel façon Aujourd'hui à reprendre).
- **Réglages (Profil)** : en-tête commun ; plus de cartes ombrées autour de la navigation et du formulaire (surface unique) ; navigation à gauche en lignes neutres, la rubrique ouverte en surface haute au lieu du bleu.
- **Page projet et page étiquette** : titre 800 comme les autres pages ; plus de carte teintée de la couleur derrière l'en-tête (la couleur reste sur l'icône) ; boutons d'action du design system ; la jauge d'avancement (barre + grand pourcentage) devient une ligne de texte « N tâches sur M terminées · X % du temps écoulé » sur le projet et disparaît sur l'étiquette (une étiquette n'est pas un objectif). Notes du projet en lignes (`NoteRow`, ⋯ Modifier / Supprimer) ; la carte de note (`NoteCard`, liseré bleu) est retirée.
- **Lignes de tâches (toutes les listes)** : un seul signal de couleur : une priorité haute est la case rouge ; le drapeau de priorité reste comme raccourci mais en gris.
- **Fiche de tâche terminée par sa case** : la case ronde des lignes est à gauche du titre dans la fiche (et le dialogue) ; le gros bouton « Terminer » du pied disparaît ; le pied garde « Demain » (bouton neutre) et l'état d'enregistrement.
- **Page zone et page tâche** : titre 800 ; zone : plus de carte teintée ni de ligne de comptes en double (les nombres sont sur les onglets Projets / Objectifs / Tâches, en sélecteur segmenté, sans zéro) ; projets de la zone en lignes ; avancement en une ligne de texte seulement une fois une tâche terminée.
- **Tableau (Kanban) d'un projet** : colonnes sur surface basse sans bordure, cartes comme celles de Planifier (surface, filet, titre moyen) ; une carte ouvre la fiche flottante comme une ligne.
- **À reprendre sur Android** : Étiquettes triées pareil (épinglées, puis usage décroissant) ; page projet : avancement en une ligne de texte, sans barre ; Liens : « Ajouter une note » dans le ⋯ plutôt qu'une ligne vide par lien ; Inbox : « Tâches à classer » limitée à cinq lignes puis « Tout afficher » ; Projets : statut seulement hors « actif », tâches ouvertes à droite, tri par dernière activité par défaut ; le reste (lignes simples, pas de « 0 », pas de barre) est déjà fait par la passe du 2026-11-02.

### 2026-11-12 — Notes et descriptions : barre de mise en forme en bas, mentions @ (web)

- **Problème** : la mise en forme ne passait que par une barre flottante sur sélection (notes) ou la syntaxe tapée à la main ; la description d'une tâche était un simple champ texte, sans `[[`, sans tableau ; aucune façon de citer une personne.
- **Décision** : la description d'une tâche s'édite dans l'éditeur des notes ; une barre fixe en bas de l'éditeur remplace la barre flottante : gras, italique, barré, titre (cycle), listes à puces / numérotée / à cases, citation, code, lien, `[[ ]]`, `@`, tableau (grille lignes × colonnes, puis ajouter / supprimer ligne et colonne quand le curseur y est). `@` ouvre la liste des personnes, le choix s'enregistre `@[Nom](person:uid)` et se lit en puce vers la fiche ; la fiche d'une personne liste les notes et tâches qui la mentionnent. Doc : `docs/44-notes-links.md`.
- **À reprendre sur Android** : même barre sous l'éditeur des notes et descriptions (mêmes transformations de texte), même choix `@` et même jeton, section Rétroliens de la fiche personne.

### 2026-11-12 — Notes et descriptions : Markdown complet, liens et rétroliens (web)

- **Problème** : `[[Titre]]` vers une note introuvable n'affichait qu'une puce morte ; aucune façon de lier une tâche ou une personne ; les liens web s'ouvraient dans l'onglet de l'app ; les rétroliens existaient dans l'API (notes seules) sans être affichés.
- **Décision** : un seul rendu Markdown (GFM complet) pour notes et descriptions ; `[[Titre]]` (note), `[[task:Nom]]` (tâche), `@[Nom](person:uid)` (personne) en puces ; cible inconnue = puce estompée « + » qui crée l'élément ; lien web = nouvel onglet ; lien vers une page de l'app = reste dans l'app. Section « Rétroliens » en bas de la note, du panneau de tâche et de la fiche personne, cachée s'il n'y en a pas (titre, extrait ; clic = ouvrir). Doc : `docs/44-notes-links.md`.
- **À reprendre sur Android** : même syntaxe et mêmes puces dans le rendu des notes et descriptions, même création d'une cible inconnue, section Rétroliens depuis `GET /api/note|task|people/:uid/backlinks`.

### 2026-11-12 — Horizons déduits de la date ; « Tâches à classer » sans les tâches prévues

- **Problème** : une tâche prévue un jour ou à échéance dans le mois n'apparaissait dans aucun horizon tant qu'on ne l'y glissait pas ; une tâche de « Ce mois-ci » ne revenait jamais se faire planifier ; une tâche prévue aujourd'hui restait dans « Tâches à classer ».
- **Décision** : sans engagement qui tient (`week_of` de cette semaine, `month_of` de ce mois ou du suivant), une tâche prend l'horizon de sa première ligne de plan à partir du début de la semaine, sinon de son échéance à partir d'aujourd'hui (hors récurrentes) ; rien n'est écrit. Une tâche prévue un jour de cette semaine reste sous « Prévues un jour » de Cette semaine. Règle : `docs/03-upcoming-view.md`. « Tâches à classer » : une ligne de plan aujourd'hui ou plus tard est un quand décidé ; une ligne passée non ; dès le 1er de son mois, une tâche de `month_of` revient à planifier (`docs/41-auto-classify.md`).
- **À reprendre sur Android** : `TaskViews.unsorted` doit exclure les tâches prévues aujourd'hui ou plus tard et ramener celles de `month_of` dès le 1er du mois (avec `month_of` dans Room) ; mêmes horizons déduits quand Planifier sera repris.

### 2026-11-12 — Un lien seul dans la saisie : la fiche du partage (web)

- **Problème** : sur le web, une adresse collée seule (ou partagée vers la PWA) n'avait que Boîte de réception / Tâche / Note / Projet : « Tâche » prenait l'adresse brute pour nom, « Liens » n'existait pas (il fallait passer par l'Inbox puis ouvrir l'idée), « Projet » n'a pas de sens pour une adresse. Une tâche née d'un lien proposait encore « + Ajouter aux liens » sous sa description, comme si le lien n'existait pas.
- **Décision** : quand le texte n'est qu'une adresse (au plus des `#étiquettes` et un `+projet`, une ligne, sans fichier), « Ajouter à » propose **Boîte de réception · Tâche · Liens · Note** ; Boîte de réception reste le choix par défaut (Entrée = l'idée attend dans l'Inbox). Aperçu de la page sous le texte, étiquettes et projet comme d'habitude. **Tâche** : nom = titre de la page (aperçu déjà lu, sinon 3 s d'attente au plus), sinon le domaine ; note = l'adresse. **Liens** : le lien est gardé tout de suite (titre, étiquettes, projet, sans source ni idée), ligne « « titre » enregistré dans les liens. » avec Annuler (supprime le lien). Dès qu'un mot s'ajoute à l'adresse, les quatre choix habituels reviennent et un choix Liens retombe sur Boîte de réception. Sous la description d'une tâche ou d'une note, une adresse déjà dans les liens s'affiche « ✓ Dans les liens · domaine » d'emblée.
- **À reprendre sur Android** :
  1. Ajout rapide (`QuickAddSheet`, « + » des widgets) : pour un texte qui n'est qu'une adresse (même règle : `#`, `+` permis, une ligne, sans pièce jointe), proposer les choix de la fiche de partage (Inbox par défaut, Tâche, Liens, Note ; pas de Projet). Tâche : même règle de nom (`IdeaTasks`), adresse en note. Liens : `POST /api/links` en appel différé avec titre, étiquettes et projet, sans `source_type` ; Annuler supprime le lien. Vérif : coller `https://exemple.org/page #lecture`, choisir Liens : le lien apparaît dans Liens avec l'étiquette, rien dans l'Inbox ; ajouter un mot : le choix Liens disparaît.
  2. `AddToLinksRow` (`ui/AddToLinks.kt`) : afficher « Dans les liens · domaine » pour une adresse déjà dans la table Room `links` (comparaison : hôte en minuscules, chemin sans `/` final, sans fragment), pas seulement après un toucher. Vérif : « Créer une tâche » depuis un lien, ouvrir la tâche : la ligne dit « Dans les liens ».
  3. Retirer les chaînes mortes des anciennes décisions (`links_action_to_evaluate`, `links_action_tested`, …, `strings_links.xml`) si plus rien ne les lit.
  4. Revérifier sur le téléphone l'étape 5 de la revue du 2026-11-07 (décision écrite tout de suite, annulation réelle ; livrée en 1.13.0) : tuer l'app pendant le toast d'annulation, la décision reste.

### 2026-11-12 — Web hors ligne : pastille d'état (web, client Linux)

- **Problème** : sans serveur, le web montrait des pages vides ou des erreurs, et une modification faite hors ligne ne s'affichait pas ; dans le client Linux, rien ne disait que le serveur était injoignable.
- **Décision** : le web marche hors ligne (`docs/fork/WEB-OFFLINE.md`) ; une modification s'affiche tout de suite ; une petite pastille en bas à droite n'apparaît que s'il y a quelque chose à savoir : « Hors ligne », « Hors ligne · N en attente », « Envoi des modifications (N) », « Non enregistrées : N » (liste et raison, « OK »), « Conflits : N » (ouvre Profil › Synchronisation). Rien quand tout est envoyé.
- **À reprendre sur Android** : l'app est déjà hors ligne ; vérifier qu'elle dit aussi, sans bandeau permanent, quand des modifications attendent ou ont été refusées.

### 2026-11-12 — Aujourd'hui refait, barre latérale bleu nuit (web)

- **Problème** : la colonne de gauche ne montrait que les candidates (« Nothing here » avec 8 tâches prévues), cinq représentations du plan, deux navigations de date, un glisser dans le calendrier qui réécrivait l'échéance, des actions qui surgissaient au survol.
- **Décision** : une liste du jour (prévues + dues ce jour, une fois chacune), lignes à deux niveaux (heure, titre, puces projet / étiquettes / durée → fin / échéance), calendrier 1, 3 ou 7 jours à droite ; glisser = créneau, jamais l'échéance ; réordonner les tâches à heure réordonne la journée ; clic = détail sous la page ; menu au clic droit ; rien au survol. Barre latérale bleu nuit (anthracite en sombre), épinglés en tuiles, mini-mois. Doc : `docs/20-daily-plan.md`, `docs/fork/TODAY-REDESIGN.md`.
- **À reprendre sur Android** : mêmes membres du jour (`GET /api/daily-plan/day`), écriture du plan par `PATCH` d'opérations, reporter = déplacer la ligne du plan, durée par ligne de plan, réordonner = recaler les créneaux, couleurs de blocs par projet ; le reste (mise en page) adapté au tactile.

### 2026-11-07 — Inbox : un seul panneau de tri ; Liens : la bibliothèque (web)

- **Problème** : un lien partagé partait tout seul dans Liens ; dans l'Inbox, sa carte proposait cinq décisions de lien (Garder, À tester, Projet, Plus tard, Jeter) à côté du « Enregistrer comme » habituel, plus un mode « Trier les liens » à part : impossible d'y mettre une étiquette, un projet ou d'en faire une tâche simplement.
- **Décision (Inbox)** : un lien partagé est une idée avec un aperçu. Ligne fermée : l'aperçu (titre, une ligne de description, domaine, vignette) remplace l'adresse brute ; le texte reste seulement s'il dit plus que l'adresse. Ouverte, la même carte pour toute idée : le texte modifiable, l'aperçu s'il y a une adresse (lu par `GET /api/url/title`, aucun lien n'existe encore), une ligne étiquettes (champ avec les étiquettes fréquentes en puces, un clic chacune) et projet (liste « Projet »), puis « Enregistrer comme : Tâche · Liens · Note » et « Supprimer » à droite. « Liens » n'existe qu'avec une adresse ; « Projet » seulement sans adresse. L'idée quitte l'Inbox dès la décision prise (toast ; « Supprimer » garde son annulation).
- **Règle de la tâche** : nom = titre de la page s'il est connu, sinon le texte sans l'adresse, sinon le domaine (sans `www.`) ; note = l'adresse, puis le reste du texte s'il n'a pas servi de nom. Étiquettes et projet choisis s'ajoutent à ceux écrits dans le texte (`#`, `+`) ; le projet choisi l'emporte.
- **Liens** : `POST /api/links` (titre de la page, texte sans l'adresse en note, étiquettes, projet, source = l'idée), puis `process { link_uid }`. Le projet du Focus n'est pas appliqué à un lien.
- **Tri au clavier** : mêmes décisions : T tâche, L liens (avec adresse, suggérée pour une adresse seule), N note, P projet (sans adresse), S « Plus tard » (passe l'idée pour ce tri seulement), Suppr. Le mode « Trier les liens » disparaît.
- **Page Liens** : liste par défaut (galerie toujours au choix) ; filtres : recherche, étiquette, projet, bouton « Archivés » (montre seulement l'archive). Carte : titre (ouvre la page), description, domaine, note, étiquettes, projet, ⋯ = Modifier, Créer une tâche (même règle de nom, note = adresse + note du lien, le lien ne change pas), Archiver ou Désarchiver, Supprimer (confirmation). Plus de liste de statuts, de badge de type ni d'extrait de README.
- **À reprendre sur Android** : le même panneau (aperçu, étiquettes, projet, Tâche / Liens / Note / Supprimer), la même règle de nom, Projet absent pour une adresse, la page Liens à quatre filtres et le menu ⋯ à quatre entrées.

### 2026-11-07 — Liens : seulement ceux qui portent une action (web et Android)

- **Problème** : la bibliothèque de liens se remplissait de chaque adresse écrite dans une tâche ou une note (serveur maison, boîte mail, recherche, fil LinkedIn, run de CI) : du bruit.
- **Décision** : seule l'Inbox crée des liens, jamais pour une adresse de contexte. Sous la description d'une tâche (panneau) et sous l'éditeur d'une note, une ligne discrète « + Ajouter aux liens · domaine » par adresse (trois au plus sur Android, cinq sur le web) ; touchée, elle devient « ✓ Dans les liens · domaine ». Rien ne s'affiche sans adresse ni en lecture seule. Les anciens liens jamais touchés venus des tâches et des notes sont supprimés une fois.
- **Android** : fait dans la même étape (`ui/AddToLinks.kt`, sous les aperçus de lien de la fiche de tâche et de la note).

### 2026-11-06 — Bannière de projet (web et Android)

- **Problème** : l'image d'un projet n'apparaissait qu'en vignette de 56 px dans l'en-tête, et elle remplaçait l'icône et la couleur partout : une fois l'image posée, la liste des projets perdait ses repères. Android ne la recevait pas.
- **Décision** : la photo devient une bannière pleine largeur en haut de la page projet (112 px sur téléphone, 176 px sur grand écran), sans texte par-dessus ; le carré de l'en-tête et les lignes de la liste gardent toujours l'icône colorée. Le carré ouvre toujours le choix de l'image. Sans image, rien ne change.
- **Android** : fait dans la même étape (`ui/ProjectBanner.kt`) : bannière de 140 dp entre les actions et le titre, en lecture seule ; rien ne s'affiche si l'image ne se charge pas. La clé d'API n'accompagne que les chemins du serveur (`model/ProjectImage.kt`).

### 2026-11-05 — Régularité d'une habitude : carte annuelle, jours de la semaine, mois

- **Problème** : la page d'une habitude ne montrait que des chiffres sur 30 jours ; impossible de voir quels jours ou quels mois l'habitude tient.
- **Décision** : section « Patterns » sous Statistiques (habitudes et activités libres, pas les limites ni l'abstinence) : carte des 365 jours (colonnes = semaines, lundi en haut, défilement horizontal calé sur aujourd'hui), taux sur 12 mois, barres par jour de la semaine et par mois. Les chiffres viennent du moteur commun (`computePatterns` / `HabitPatterns`, cas dorés `fixtures/habits/patterns.json`) ; aujourd'hui ne compte qu'une fois réussi. Logique : `frontend/components/Habits/HabitPatterns.tsx`.
- **Android** : livré dans la même étape, panneau « Régularité » de la fiche Statistiques du Bilan (le calendrier de 365 jours y existait déjà) ; à vérifier sur le téléphone.

### 2026-11-04 — Bilan du soir (web)

- **Problème** : après la journée, le résumé du matin ne répond plus à la question utile : qu'est-ce qui est fait, qu'est-ce qui reste ce soir, qu'est-ce qui glisse, et que vaut demain.
- **Décision** : à partir de `evening.switchTime` (heure du profil, 18:00 par défaut ; réglage `Profil › Résumé › Bilan du soir`, désactivable), `/insights/daily-brief` et la carte d'Aujourd'hui montrent le bilan. Lien discret « Voir le résumé du matin » (et « Voir le bilan du soir » pour revenir). Ordre : verdict et trois compteurs (faites, ce soir, glissées) ; « Ce soir » (ce qui reste de la liste du matin) ; « Fait aujourd'hui » ; « Glisse » (dues ou prévues aujourd'hui, non retenues pour ce soir, avec la raison) ; « Demain » (une journée de la frise).
- **Ligne de tâche** : le cercle de fin change l'état tout de suite (la ligne reste à sa place, barrée ou non, avec le toast d'annulation). Les lignes « Ce soir » et « Glisse » ont « Reporter à demain » : la tâche rejoint le plan de demain, sans changer sa date ; le toast « Annuler » la retire de ce plan, sauf si elle y était déjà (rien n'est ajouté, pas d'annulation).
- **États** : chargement = squelette ; erreur = une phrase ; listes vides = une phrase (« Plus rien à faire ce soir. », « Rien ne glisse. »).
- **Réglages** : bloc « Bilan du soir » sous « Génération » (case et heure de passage, pas de 5 minutes).
- **À reprendre sur Android** : le même découpage (verdict, trois compteurs, quatre sections dans cet ordre), l'heure de passage lue dans le fuseau du profil, le lien entre les deux vues, « Reporter à demain » avec son annulation par retrait du plan de demain, et le réglage. Contrat : `docs/39-daily-brief.md`, section « Evening review ».

### 2026-11-04 — Résumé du jour (web)

- **Problème** : l'ancien Daily Brief était un bloc IA unique (focus, actions, pièges) sans heure, sans charge et sans moyen de dire « non » ; sa carte d'aujourd'hui n'existait pas.
- **Décision** : `/insights/daily-brief` affiche le résumé dans l'ordre des sections des réglages (`sections`), sans tout remonter : verdict et deux compteurs en tête ; une frise de trois jours (axe 8 h à 22 h) avec travail en gris, soir en encadré (remplissage = déjà prévu), réunions en barres sombres, conflit en rouge, texte seulement sous la frise (« 40 / 90 min », « 15 min de trop » en gras quand c'est dépassé) ; puis Ce soir, À déplacer, À anticiper, Réponses attendues, Inbox, Réglé. Une ligne de tâche garde le cercle de fin (annulable par toast), montre l'état actuel de la tâche et ouvre son panneau au clic.
- **Déplacer** : la pastille de date accepte la proposition (la date de la tâche change, annulable) ; « Pas cette date » la refuse pour ce jour. Rien ne bouge sans ce geste.
- **Questions** : Oui / Non / Préciser (texte) écrivent un contexte lié ; « Utile » / « Bruit » sont des boutons texte discrets, pas des icônes.
- **Pas de bouton sans effet** : pas d'action « Brouillon » ni « Créer une tâche » pour les mails tant que la phase de rédaction n'existe pas ; « Source non lue » s'affiche à la place quand la source mail n'est pas lue.
- **États** : vide = une phrase et « Générer maintenant » ; échec = message court et « Régénérer » (le résumé précédent reste visible) ; chargement = squelette.
- **Aujourd'hui** : une carte compacte (date, verdict, deux compteurs, « Voir le résumé ») quand Aujourd'hui affiche le résumé (réglage `today_settings.showDailyBrief`, posé dans Profil › Résumé).
- **Réglages** : Profil › Résumé (état des sources et fuseau en tête, puis génération, sections, calendriers, soir et charge, arbitrage, alertes, rédaction, conservation, voix, options) ; Profil › Agents (adresse, clé masquée au dernier 4 caractères, délai, profils, règles de tri, « Tester la connexion »).
- **Contexte** : le panneau d'une tâche liste ses contextes liés (modifier, supprimer) ; rien quand il n'y en a aucun.
- **À reprendre sur Android** : la frise (mêmes bandes, mêmes libellés de charge, conflit rouge), l'ordre et le masquage des sections selon les réglages, la pastille de date qui déplace la tâche et « Pas cette date », les questions Oui / Non / Préciser, « Utile » / « Bruit », les trois états vide / échec / chargement, le bloc « Contexte » du panneau de tâche, et les réglages Résumé et Agents (même découpage de sections). Pas de « Écouter » tant que l'audio n'est pas prêt (phase 4).

### 2026-11-01 — Passe d'épure : liste des tâches

- **Problème** : l'en-tête de « Toutes les tâches » (et des listes Demain, À venir…) gardait un bouton « i » bleu qui dépliait une phrase d'explication.
- **Décision** : bouton et bandeau retirés ; l'en-tête garde recherche et tri.
- **Android** : repris dans la même étape : les sous-titres d'explication « Résultats clés et liste d'envies » (Objectifs) et « Les plus récentes d'abord » (Terminées) disparaissent ; « 7 prochains jours » (À venir) reste, il dit la période montrée.

### 2026-11-01 — Passe d'épure : Boîte et panneau de tâche

- **Problème** : la Boîte avait un bouton « i » qui ouvrait un bandeau répétant l'aide déjà affichée sous le champ, une grande icône décorative dans la carte de capture et deux lignes d'aide permanentes (« Entrée enregistre… », « #étiquette +projet… ») ; le panneau d'une tâche simple montrait une puce « Étiquettes » vide, un titre « Sous-tâches » au-dessus du seul champ d'ajout et un titre « Commentaires » avec une zone de saisie et un bouton « Commenter » ouverts en permanence.
- **Décision** : plus de bouton « i » ni de bandeau, plus d'icône décorative ; les deux lignes d'aide apparaissent dès qu'on écrit. Panneau : la puce Étiquettes rejoint « Plus » tant qu'il n'y en a pas (date et projet restent) ; pas de titre « Sous-tâches » sans sous-tâche ; sans commentaire, un seul bouton discret « Commenter » ouvre la zone de saisie, et le titre « Commentaires » n'apparaît qu'avec un commentaire.
- **Android** : repris dans la même étape : la fiche n'a plus sa liste de 7 lignes toujours remplies de « Aucune » ; une valeur déjà lue sur un badge du haut n'est plus répétée en ligne, Dates et Projet restent même vides, les autres champs vides attendent « Plus de champs » (`DetailFieldRules`) ; pas de titre « Sous-tâches » sans sous-tâche. L'Inbox Android n'a déjà qu'un champ « Capturer une idée… » sans aide permanente ; Android n'écrit pas de commentaires.

### 2026-11-01 — Passe d'épure : page projet

- **Problème** (projet de 2 tâches, rien de rempli) : « Démarré le 29 oct. », une barre « 0 tâches sur 2 terminées 0 % », un bouton « Partager » à côté de « Terminer », un panneau « Infos du projet » de 7 lignes toutes vides (« Définir un domaine », « Aucune date de début »…), deux panneaux « Aucune note pour l'instant » et « Aucun fichier pour l'instant… », et « Terminé (0) ».
- **Décision** : une date de début passée ne s'affiche plus (« Commence le » reste pour une date à venir) ; la barre d'avancement attend une première tâche faite (ou des dates de début et d'échéance) ; « Partager » rejoint « Épingler » dans « … » ; le panneau d'infos ne montre que les champs remplis, « Ajouter un détail » dévoile les autres ; Notes et Pièces jointes vides n'ont plus que leur titre et « + » ; une section « Terminé (0) » ne s'affiche pas (toutes les listes).
- **Android** : rien à reprendre : l'en-tête de projet n'a ni date de début, ni barre, ni partage, ni panneau d'infos, et la section des terminées n'apparaît déjà que non vide. Le statut reste visible des deux côtés (c'est son seul accès).

### 2026-11-01 — Passe d'épure : navigation

- **Problème** : la barre latérale affichait sept compteurs permanents (Aujourd'hui, Demain, 7 prochains jours, Boîte, Projets 6, Zones 1, Étiquettes 9) ; la barre du haut gardait le mot « Focus » même sans focus et une touche « C » collée au bouton Capturer.
- **Décision** : par défaut, seuls Aujourd'hui et la Boîte gardent un compte (ce qui attend une action) ; Demain, 7 prochains jours et les en-têtes de section n'en ont plus (Profil › Barre latérale pour les rallumer ; un choix déjà enregistré est gardé). « Focus » sans portée est une icône (le mot reste pour les lecteurs d'écran, il apparaît dès qu'une portée est choisie) ; le raccourci de Capturer reste dans l'info-bulle.
- **Android** : repris dans la même étape : l'onglet « À venir » et l'onglet « Notes » perdent leur compteur (seul « Aujourd'hui » garde le sien), les sous-titres « N étiquettes » et « N notes » sont retirés. Le sous-titre des Projets (« N actifs · N dans le stash ») reste, comme sur le web.

### 2026-11-01 — Passe d'épure : Aujourd'hui

- **Problème** : un jour vide s'ouvrait sur la jauge « 0 min planifiées sur 7 h libres » et sur le grand guide « Démarrer la journée, étape 1 sur 3 » (même avec « Rien ne reste d'hier ») ; chaque ligne répétait « Échéance aujourd'hui » sous la page Aujourd'hui et « 30 min », la durée par défaut, sur toutes les tâches ; le « + » d'ajout au plan restait visible sur chaque ligne.
- **Décision** : la jauge n'apparaît qu'une fois une tâche planifiée ; le guide ne s'ouvre plus de lui-même (« … › Démarrer la journée ») ; une ligne due aujourd'hui n'a plus de sous-ligne, une durée ne s'affiche que si la tâche en porte une (estimation, début→fin ou choix fait sur la ligne) ; à la souris, le « + » apparaît au survol ou au focus clavier (toujours visible au toucher).
- **Android** : repris dans la même étape : jauge de charge seulement si une tâche est planifiée, plus de compteur de retard dans le résumé de la carte du matin (« N à replanifier »), plus de compteur dans les en-têtes « Aujourd'hui » et « Demain » (le compte est déjà sur l'onglet). La carte du matin reste une ligne refermable : pas de grand guide à retirer côté Android.

### 2026-11-01 — Page Objectifs : un seul écran, comme Android

- **Problème** : `/goals` séparait Objectifs et Liste d'envies en onglets ; un objectif n'était qu'une ligne (titre, « pourquoi ») sans avancement à 375 px, sans résultats clés ni prochain pas ; tri, filtre par domaine et glisser-déposer chargeaient l'écran ; « Créer une tâche » d'une envie était caché dans un menu « … » ; une envie réalisée restait dans son groupe sans le dire sur téléphone.
- **Décision** : même écran qu'Android. Recherche (titre ou note, sans accents), objectifs actifs en cartes (%, horizon et échéance, barre, « Prochain pas » avec sa case, sinon « Ajouter un prochain pas », résultats clés « titre … 3/10 »), « En pause, atteints ou abandonnés » replié, puis la liste d'envies Avoir / Être / Faire repliable (ligne : case « Réalisée » avec Annuler, titre vers sa page, prochain pas, bouton « Créer une tâche » toujours visible), un champ « Ajouter une envie… » au bas du groupe ouvert, « Réalisées » à part. Le tri, le filtre par domaine et l'ordre personnalisé quittent cette page (l'API `/api/goals/order` reste). L'API ajoute `next_task` à chaque but de `GET /api/goals`.
- **Android** : repris dans la même étape (onglet Objectifs des Tâches et écran du Bilan).

### 2026-11-01 — Revue : « Revue rapide », une chose à la fois

- **Problème** (vu avec 133 idées dans « Plus tard », 4 repoussées, 2 projets stagnants) : six onglets à compteurs (« Plus tard 133 » se lisait comme une dette), rien ne disait par où commencer, chaque ligne de « Plus tard » portait quatre puces (des centaines de décisions à l'écran), le nom du projet répété sous chaque ligne d'un groupe déjà nommé, l'onglet restait vide pendant le chargement, pas de clavier ; le stock « Plus tard » n'était jamais relu sauf tri volontaire.
- **Décision** : en tête de `/review`, une carte « Revue rapide — environ 5 minutes, une chose à la fois » et « Commencer ». File de 10 éléments au plus : Inbox, repoussées, projets stagnants, revues arrivées, anciennes, puis les idées de « Plus tard » regardées il y a le plus longtemps, avec au moins 3 places pour elles. Un élément à la fois, ses choix habituels numérotés, « Passer » (n'écrit rien, revient une autre fois), « 3 sur 10 » et une barre fine, jamais la taille du stock ; fin : « C'est tout pour cette fois. », « Encore un tour » sans ce qui a été passé. Dans la session, « Garder de côté » est à un geste pour une idée de « Plus tard » (elle repart au bout de la file). Clavier : 1–9 choisit, S ou → passe, O ouvre, Échap arrête (aussi dans « Trier un par un »). En-tête calme comme Android (« 5 choses à regarder, à votre rythme » / « Tout est à jour »), sans « décidées cette semaine » ; l'onglet « Plus tard » ne compte que les revues arrivées ; « Chargement… » pendant la lecture ; plus de projet répété dans un groupe.
- **Android** : repris dans la même étape (carte « Revue rapide » au-dessus des onglets, écran plein une chose à la fois, même file et mêmes tests, onglet « Plus tard » compté de la même façon). Pas de clavier sur le téléphone.

### 2026-11-01 — Profil › MCP : « Autoriser un nouveau connecteur »

- **Problème** : claude.ai pouvait enregistrer un connecteur à tout moment, sans geste de l'utilisateur dans Cadence.
- **Décision** : quand le serveur a une URL MCP publique, Profil › MCP montre une carte « Connecter claude.ai » avec l'URL à ajouter et un bouton « Autoriser un nouveau connecteur » ; il ouvre une fenêtre de 10 minutes et la carte dit jusqu'à quelle heure Cadence attend. Refus expliqués sur place : double authentification à activer d'abord, ou compte non autorisé. Carte absente sans URL publique.
- **À reprendre sur Android** : rien ; l'app n'a pas de réglages MCP ni de clés d'API, et l'appairage se fait depuis le web sur Tailscale.

### 2026-11-01 — Boîte : « Trier les liens » sur le web

- **Problème** : sur le web, un lien de la boîte se décidait carte par carte, sans mode pour les parcourir l'un après l'autre.
- **Décision** : à partir de deux liens dans la boîte, « Trier les liens (n) » ouvre un lien à la fois, pleine largeur, avec les quatre décisions (Garder, Tester, Plus tard, Jeter) et « Passer » (le lien repart au bout de la file). Un lien décidé quitte la boîte et la file ; « Retour à la boîte » sort du mode.
- **À reprendre sur Android** : rien de nouveau ; le mode existe déjà (« Trier les liens »). Vérifier que le web et Android partagent les quatre décisions et l'ordre de « Passer ».

### 2026-11-01 — Recherche : liens ; `[[titre]]` entre notes

- **Problème** : la recherche globale ne cherchait pas les liens (filtre « Liens » absent, un clic sur un lien ne faisait rien) ; un `[[titre]]` affichait « Note not found » sur les pages qui ne chargeaient pas la liste des notes.
- **Décision** : la recherche couvre les liens sans filtre et propose le filtre « Liens » ; un clic ouvre l'adresse du lien dans un nouvel onglet. Un `[[titre]]` ouvre la note de même titre, sans tenir compte de la casse ni des espaces autour ; la liste des notes se charge au besoin. Un titre inconnu reste « Note not found ».
- **À reprendre sur Android** : la recherche des liens et le filtre « Liens » existent ; vérifier qu'un `[[titre]]` ouvre la note de même titre sans casse.

### 2026-11-01 — Revue : puces au lieu du menu « Décider », Annuler, Trier un par un

- **Problème** : chaque ligne de `/review` ouvrait un menu « Décider » ; une décision était définitive ; « Plus tard » ne se parcourait qu'en liste.
- **Décision** : les choix d'une ligne sont des puces à un geste (trois au plus, puis « Plus… ») ; rouge retiré, « Abandonner » est une puce neutre. Une décision enregistrée affiche « Décision enregistrée » avec **Annuler**, qui remet la ligne et rétablit les champs modifiés (En vue, Cette semaine, Plus tard, date de revue, statut). Pas d'annulation pour « Faire aujourd'hui » ni « Passer en session courte » : elles touchent le plan de la journée. « Trier un par un » sur « Plus tard » montre une tâche à la fois avec les mêmes choix et « Passer » (la tâche passée repart au bout).
- **À reprendre sur Android** : Android a déjà le balayage, l'annulation et « Trier un par un » ; vérifier que les mêmes décisions sont annulables et que « Plus… » reprend les choix masqués.

### 2026-11-01 — Aujourd'hui : en-tête réduit, description sous le titre

- **Problème** : l'en-tête d'Aujourd'hui gardait quatre boutons en permanence (Tout placer, Clore la journée, IA, Calendrier) ; « Tout placer » apparaissait même sans tâche à placer.
- **Décision** : « Tout placer » seulement s'il reste une tâche non placée ; « Clore la journée » le soir (à partir de 18 h) ou dès qu'une tâche est faite (ou quand le bilan est ouvert) ; « Rédiger avec l'IA » passe dans « … » (même choix « Compléter / Recommencer »). « Calendrier » reste visible.
- **Décision** : option « Afficher la description sous le titre » (désactivée par défaut, par appareil) dans Apparence ; deux lignes de la note en texte brut sous le titre de chaque ligne de tâche.
- **À reprendre sur Android** : mêmes règles d'en-tête (Tout placer conditionnel ; Clore la journée le soir ou si une tâche est faite ; IA dans « … »). La description sous le titre existe déjà côté Android (`RowDisplayStore`).

### 2026-11-01 — Cartes de projet : statut par défaut et avancement

- **Problème** : chaque carte de projet affichait « En cours » et une barre `0/1` ou `0/0`, du bruit sur un état attendu.
- **Décision** : le statut par défaut (« En cours ») n'a plus d'étiquette, seule l'icône reste cliquable (« Changer le statut »). L'avancement n'apparaît qu'à partir de deux tâches, en ligne discrète (texte gris, barre fine et grise).
- **À reprendre sur Android** : même règle sur la carte projet (statut par défaut sans étiquette ; avancement seulement si au moins deux tâches, style discret).

### 2026-11-01 — Revue : « Plus tard » groupé, liens en carte

- **Problème** : `/review` montrait l'URL brute d'une tâche ou d'une idée qui n'est qu'un lien, et « Plus tard » était une liste plate de 50 lignes.
- **Décision** : une ligne dont le titre (ou l'idée) est une adresse montre la carte de son lien enregistré (titre, description, domaine, type, étoiles), sans la note. « Plus tard » charge 200 lignes, groupées par projet, puis domaine, puis « Sans projet », triées par dernière activité, groupes pliables avec leur nombre (au-delà de 20, seul le premier est ouvert), filtre en tête. « Faire aujourd'hui » (la ressort de Plus tard) et « Terminer » rejoignent les choix de Plus tard.
- **Android** : repris dans la même étape, avec en plus le balayage, les choix d'un toucher et « Trier un par un ».

### 2026-11-01 — Liste d'envies : « Créer une tâche »

- **Problème** : une envie (Avoir / Être / Faire) restait un rêve sans prochain pas ; aucun geste ne la reliait à une tâche, et rien ne disait si un pas existait déjà.
- **Décision** : le menu « … » d'une envie (onglet Liste d'envies de la page Objectifs) porte « Créer une tâche » : la capture s'ouvre sur Tâche, préremplie du nom, avec la ligne « Prochain pas pour … » ; la tâche enregistrée est liée à l'envie (`goal_id`), projet au choix par `+projet`. L'envie reste et affiche « Tâches liées : N » à toutes les largeurs. L'édition d'une envie passe par sa page (bouton Modifier, `GoalModal`).
- **Android** : repris dans la même étape (fiche d'une envie, « Créer une tâche », compte des tâches liées).

### 2026-11-01 — Suggestions en direct et saisie en série

- **Problème** : taper `#` ou `+` seul n'ouvrait rien (il fallait déjà une lettre), `!` et `~` ne proposaient rien, les étiquettes imbriquées (`perso/sport`) n'étaient ni proposées ni relues par le serveur, et chaque tâche ajoutée repartait sans le projet de la précédente.
- **Décision** : `#`, `+`, `~` et `!` en début de mot ouvrent leur liste tout de suite, sous le curseur : étiquettes (plus utilisées d'abord, chemin complet, point de couleur, « Créer #nom » en dernier), projets ouverts, domaines, priorités `!1` Haute / `!2` Moyenne / `!3` Basse. Flèches, Entrée ou Tab choisissent, Échap ferme ; `!` ne présélectionne rien (Entrée continue d'enregistrer). Aucun appel réseau : les listes viennent du store. La phrase de date reconnue est surlignée dans le champ. Après un enregistrement la boîte reste ouverte et le projet reste en pastille retirable, avec le compteur « Ajoutées à Projet : 3 » et « Annuler » ; étiquettes, priorité et date ne suivent pas ; fin de série à la réouverture, au retrait de la pastille ou après 2 minutes sans activité.
- **Android** : même grammaire (`#` `+` `^` `!`), liste compacte sous le champ au-dessus du clavier, date surlignée, saisie en série avec « Terminé ». Écarts : pas de `~` (une tâche Android n'a pas de domaine propre) ni de « Créer #nom » (l'app ne crée pas d'étiquette).

### 2026-10-31 — Vue « À venir » (7 prochains jours)

- **Problème** : contenu centré dans une largeur maximale, ce qui laissait une bande vide à côté de la barre latérale ; colonnes de jours sur une seule ligne qui débordaient à droite.
- **Décision** : la vue occupe toute la largeur ; les jours forment une grille qui passe à la ligne (1 colonne étroit, 2 moyen, 4 large). Commit `2b15bb93`.
- **Android** : la liste des prochains jours ne défile jamais horizontalement ; sur tablette ou en paysage, les jours passent sur plusieurs colonnes au lieu de s'étirer.

### 2026-10-31 — « Aujourd'hui » sans « Show more »

- **Problème** : la liste « To do today » n'affichait que 5 tâches, le reste derrière « Show 5 more ».
- **Décision** : tout ce qui est prévu aujourd'hui s'affiche d'un coup (marqué #today, en retard, dû aujourd'hui, en cours, suggestions) ; le nombre de suggestions suit le réglage Planning, sans pagination.
- **Android** : l'écran Aujourd'hui ne tronque jamais la liste du jour derrière un bouton « voir plus ».

### 2026-10-31 — Menu « … » du rail invisible

- **Problème** : le bouton « … » du rail ouvrait son menu (vues masquées, réglage de la barre), mais le menu était rogné par le rail et caché sous le panneau : rien ne semblait se passer.
- **Décision** : un menu déroulant s'affiche toujours au-dessus de la page, à côté de son bouton, jamais dans un conteneur qui défile ou masque son contenu.
- **Android** : un menu ou une feuille ouverts depuis la navigation passent au premier plan ; tout bouton doit produire un effet visible.

### 2026-10-31 — Tags imbriqués (namespaces façon Logseq)

- **Demande** : des tags imbriqués comme les namespaces Logseq, à profondeur libre.
- **Décisions** (contrat serveur dans `docs/09-tags-system.md`) :
  - le nom d'un tag est son chemin complet : `perso/sport/course` ; deux `sport` peuvent coexister sous des parents différents ;
  - saisir `perso/sport` n'importe où (tâche, note, projet, panneau de tag) crée les ancêtres manquants ;
  - renommer un tag renomme tout son sous-arbre ; un conflit de nom refuse l'opération (409) ;
  - un tag ne peut pas aller sous lui-même ni sous un de ses descendants ;
  - filtrer par un tag parent inclut tous ses descendants, à toute profondeur ;
  - supprimer un parent remonte ses enfants d'un niveau ;
  - affichage : dans un arbre (barre latérale, page Tags), le nom court sous son parent, le chemin complet en infobulle ; ailleurs (puces de tâche, sélecteurs), le chemin complet ;
  - le panneau d'un tag édite le nom court et le parent (liste de tous les tags sauf lui et ses descendants, par chemin complet) et enregistre le chemin.
- **Android** :
  - afficher les tags en arbre dans les écrans de navigation et de filtre, avec le nom court sous le parent ; puces avec le chemin complet ;
  - accepter `/` dans la saisie d'un tag ; le serveur crée les ancêtres à la synchro ;
  - la migration serveur a renommé les tags imbriqués existants (`sport` → `perso/sport`) sans entrée de journal : la version qui adopte les namespaces doit retélécharger le snapshot des tags (`GET /api/v1/sync/snapshot?entity=tag`) une fois.

### 2026-10-31 — Icônes des projets et des tags

- **Demande** : projets et tags portent une petite icône, visible partout où ils apparaissent.
- **Décisions** :
  - jeu d'icônes partagé, mêmes identifiants que `android/app/src/main/java/ch/nicolab/cadence/ui/icon/HabitIconRegistry.kt` (60 icônes Material, mêmes libellés FR/EN et mots-clés) ; le web en garde une copie générée (`frontend/constants/entityIcons.ts`, régénérée par `scripts/gen-entity-icons.py`) ;
  - le serveur stocke seulement l'identifiant (`icon`, kebab-case, 40 caractères max, sinon 400 ou `invalid_icon` en synchro) ; un identifiant inconnu s'affiche avec l'icône par défaut ;
  - aucune icône imposée : sans choix, le projet garde son dossier et le tag rien de plus (barre latérale épurée) ;
  - choix dans le panneau du projet et du tag : grille avec recherche (libellé ou mot-clé, accents ignorés) et « Aucune icône » ;
  - affichée dans la barre latérale (projets, tags), l'en-tête et la carte du projet, la puce projet du panneau de tâche, les lignes de tâche (projet et tags, modes Minimal et Dense) et la page Tags.
- **Android** : lire et écrire le champ `icon` des projets et des tags (il arrive déjà par la synchro, ignoré pour l'instant) ; l'afficher avec `HabitIconRegistry` aux mêmes endroits ; ajouter une icône au registre l'ajoute aux deux clients (relancer le script web).

### 2026-10-31 — Sous-projets lisibles

- **Problème** : sur un sous-projet, rien n'indiquait son parent (fil d'Ariane « Projects › Cuisine ») ; sur le parent, les sous-projets n'étaient qu'une petite puce peu visible.
- **Décisions** :
  - fil d'Ariane complet : Projects (ou la zone du projet racine) › chaque parent, racine d'abord › le sous-projet ; chaque parent est un lien ;
  - sur le parent, une liste « Sous-projets » au-dessus des tâches : une ligne par sous-projet direct, avec son icône, son nom, le nombre de tâches ouvertes et un chevron, comme un dossier ;
  - les tâches des sous-projets restent dans leur projet, pas fusionnées dans le parent.
- **Android** : l'écran d'un projet affiche ses sous-projets en lignes (icône, nom, tâches ouvertes) au-dessus des tâches ; l'en-tête d'un sous-projet montre le chemin des parents, chacun cliquable.

### 2026-10-31 — Glisser-déposer vers la barre latérale

- **Problème** : seule une ligne de tâche d'une liste Minimale triable pouvait être lâchée, et seulement sur un projet ; À venir, les cartes du jour, les notes et les projets ne se glissaient nulle part, et le mode Dense n'acceptait rien.
- **Décisions** (règles complètes dans `docs/32-sidebar.md`, « Drop on the sidebar ») :
  - cibles : projet (section Projets et projets d'un dossier de zone), tag, zone, Aujourd'hui et Demain (listes intelligentes en Minimal, lien Aujourd'hui en Dense) ;
  - effets : tâche ou note sur un projet → déplacée dedans ; tâche ou note sur un tag → reçoit le tag (chemin complet), ses autres tags restent ; tâche sur une zone → prend la zone ; projet sur une zone → rangé dans la zone ; tâche sur Aujourd'hui / Demain → échéance ce jour-là ;
  - refus : une note n'a pas de zone ni d'échéance ; une tâche récurrente ne va pas sur Aujourd'hui / Demain (une date d'une série passe par le déplacement d'occurrence) ; un sous-projet ne change pas de zone (il suit son parent) ; une tâche issue d'un `TODO.md` ne se glisse pas ; une cible qui refuse ne s'allume pas ;
  - doublon : déjà dans ce projet ou cette zone, tag déjà présent, déjà dû ce jour-là → rien n'est enregistré ;
  - sources : lignes de tâche de toutes les listes (Tâches, À venir, pages projet, zone, tag, Aujourd'hui, cartes candidates du jour), cartes de note (page Notes, page projet) et notes de la barre, projets de la barre et cartes de la page Projets ; le tri par glisser existant reste, le dépôt sur la barre l'emporte ;
  - retour : la cible sous le pointeur s'entoure d'un anneau bleu ; la ligne garde sa place et affiche le changement sans rechargement ; un échec affiche un toast d'erreur ; pas de toast de succès ni d'annulation (aucun motif d'annulation pour un déplacement n'existe encore) ; le clic qui termine le glisser n'ouvre pas la cible ;
  - densités : identique en Minimal et en Dense ; le glisser au clavier réordonne toujours, sans jamais viser la barre.
- **Android** : reprendre le geste par appui long puis glisser vers les cibles du tiroir ou de la navigation (projets, tags, zones, Aujourd'hui / Demain) quand l'écran les montre pendant le glisser (tiroir ouvert, tablette, paysage) ; mêmes effets, mêmes refus, rien d'enregistré en cas de doublon, cible surlignée pendant le survol, la ligne reste à sa place.

### 2026-10-31 — Ton sans culpabilité, revue et récurrence

- **Problème** : « 3 jours de retard », « reportée N fois » et « cette tâche n'a pas été complétée » culpabilisent ; une tâche sans date apparaissait « En retard » parce que son projet l'était.
- **Décisions** (règles dans `docs/34-review.md` et `docs/02-today-page-sections.md`) :
  - plus aucun compteur de jours de retard : les cartes en retard du planificateur et l'en-tête de projet disent « Échéance 20 sept. » (`dailyPlan.dueSince`, `project.dueOn`) ; l'alerte du panneau de tâche dit seulement que la tâche était dans le plan d'hier et propose de la replanifier ou de la découper ;
  - « Déplacée N fois » (`review.movedCount`, `postponements.summary`) dans la revue et dans l'historique du panneau seulement, jamais sur une ligne de tâche normale ;
  - une tâche sans échéance n'est jamais « En retard » à cause de son projet (elle reste dans les listes et suggestions ordinaires) ; une échéance de projet « aujourd'hui » classe toujours ses tâches sans date dans « Aujourd'hui » ;
  - reporter une occurrence récurrente (`move-occurrence`) et une échéance reçue depuis un appareil par la synchro (source `device`) comptent comme des reports volontaires dans la revue ;
  - la rangée de décision (En vue / Cette semaine / Plus tard) et la ligne d'historique des reports sont aussi sur la page complète d'une tâche (`/task/:uid`), donc en Dense.
- **Android** : retirer tout libellé « en retard de N jours » (afficher la date d'échéance), employer « déplacée N fois » dans l'historique des reports, ne jamais marquer en retard une tâche sans échéance ; reprendre la rangée de décision dans le détail de tâche.

### 2026-11-01 — Prochaine action, revue du vendredi, cinq domaines, objectifs

- **Problème** : un projet ne disait jamais « quoi faire ensuite » (Aujourd'hui en proposait plusieurs), la revue hebdomadaire reposait sur la mémoire, une zone vide demandait de tout inventer, et les objectifs ne se mesuraient pas (pas de résultats clés, pas de liste d'envies sans date).
- **Décisions** (règles dans `docs/06-projects.md`, `docs/34-review.md`, `docs/07-areas.md`, `docs/12-goals-system.md`) :
  - prochaine action d'un projet (`next_task_uid`) : choisie dans le menu d'une ligne de tâche de la page projet (case « Action suivante »), affichée en ligne discrète sur l'en-tête et les cartes de projet (sinon l'en-tête retombe sur la suggestion automatique), seule suggérée par Aujourd'hui pour ce projet, effacée seule quand la tâche est terminée, supprimée ou déplacée ;
  - revue du vendredi : un lien discret « Planifier une revue hebdo le vendredi » dans la revue tant qu'aucune tâche hebdomadaire ne renvoie vers `/review` ; il crée une tâche récurrente du vendredi sans rappel ni notification, puis disparaît ;
  - « Suggérer 5 domaines » (Business et Argent, Tech et Systèmes, Perso, Famille et Social, Logistique) : bouton de l'état vide des zones, lien discret en tête de liste ensuite ; ignore les noms déjà présents, jamais automatique ;
  - résultats clés : un objectif liste ses résultats clés (un niveau) avec une progression « N sur M faits » (tâches et projets liés terminés) ; champ « Ajouter un résultat clé » discret, seulement sur un objectif ; les sélecteurs d'objectif affichent « Objectif › Résultat clé » ; la liste des objectifs et la barre latérale n'affichent que les objectifs ;
  - horizons « Mois » et « Trimestre » en plus de Saison et Année ;
  - liste d'envies : onglet « Liste d'envies » de la page Objectifs, groupes Avoir / Être / Faire avec « + Ajouter » par groupe, ni date ni horizon, jamais dans Aujourd'hui ni dans la barre latérale.
- **Android** : lire `projects.next_task_uid` et `goals` par la synchro (entité `goal`, champs `title`, `why`, `horizon`, `target_date`, `status`, `color`, `bucket`, références `area_uid` et `parent_goal_uid` ; `goal_uid` sur tâches et projets ; schéma 3). À faire : action « Action suivante » dans le menu d'une tâche de projet (écrit `next_task_uid`, à effacer si la tâche est close) et ligne « Action suivante » sur l'en-tête et la carte du projet ; lien « Planifier une revue hebdo le vendredi » dans la revue (`POST /api/review/weekly-routine`, même règle d'existence) ; « Suggérer 5 domaines » sur l'écran des zones (noms localisés, sans doublon) ; écran Objectifs avec résultats clés sous l'objectif (progression calculée localement) et onglet Liste d'envies (Avoir / Être / Faire) ; horizons Mois et Trimestre. Entrée à inscrire dans `TODO.md` (`Now`) par l'agent Android.

### 2026-11-01 — Notifications : une seule voix, heures calmes, rappel

- **Problème** : « en retard » revenait par notification et par Telegram ; la même alerte sonnait partout ; aucun rappel réglable côté web ; rien pour la nuit.
- **Décisions** (règles dans `docs/36-notifications.md`) :
  - plus aucune notification ni message Telegram « en retard » (les clés `overdueTasks` et `overdueProjects` restent stockées mais leurs lignes sont masquées) ; « bientôt dû » part une fois par échéance et se met à jour sur place ; les résumés disent « Encore ouvert » avec la date ;
  - réglages : colonne **Ordinateur** par type (désactivée par défaut pour les rappels de tâche, car le téléphone sonne ; activée pour « bientôt dû » et « tâche active »), ligne « Rappels de tâche », plus de colonne e-mail ni de ligne « Rappels d'habitudes » ;
  - **Heures calmes** (`quiet_hours` sur le profil, `{enabled, start, end}`, fuseau du profil) : le fil in-app reçoit tout de suite, push, Telegram, Apprise et ordinateur attendent la fin de la plage ;
  - champ **Rappel** : puce « Rappel » du panneau de tâche derrière « Plus » (visible dès qu'un rappel existe), carte « Rappel » sur la page de tâche ; une tâche récurrente décale son rappel avec l'échéance.
- **Android** : lire `quiet_hours` (profil) pour ne pas sonner dans la plage ; garder les rappels de tâche locaux (le téléphone en est propriétaire) ; recevoir `reminder_at` et `reminder_sent_at` par la synchro ; retirer toute alerte « en retard » et dire « Encore ouvert » avec la date.


### 2026-11-01 — Revue UX web : simplicité, débordements, français

- **Problème** (revue complète à 375 et 1440 px, clair et sombre) : sur téléphone, chaque carte d'Aujourd'hui affichait ses durées (15 min, 30 min, 1 h, 2 h) et « Demain / Semaine prochaine / Abandonner », soit des dizaines de boutons ; le panneau d'une tâche simple montrait 12 puces vides et une grande zone d'envoi de fichiers ; le mois du calendrier s'écrasait sur une ligne sous la liste du jour ; la page projet débordait à droite ; la semaine s'ouvrait sur minuit ; la Boîte de réception cachait ses éléments ; les cartes de projet disaient « Pas de date d'échéance » et « En retard de N jours » ; une priorité haute venue de l'API n'apparaissait pas dans le panneau ; textes anglais en français (Apprise, notifications, pièces jointes, tri des zones et objectifs, libellés d'accessibilité) et « Tâches échues » pour des tâches bientôt dues.
- **Décisions** :
  - une tâche simple reste simple : le panneau montre échéance, projet et étiquettes, plus tout champ déjà rempli (zone, priorité, statut autre que « non commencé », récurrence, estimation, report, rappel, assignation) ; le reste attend derrière « Plus » ; la priorité 0 (valeur par défaut) compte comme aucune priorité ;
  - pièces jointes : la zone d'envoi n'apparaît qu'une fois un fichier joint ou après « Joindre des fichiers » ; le panneau ne répète plus « Sous-tâches » sous son titre de section ;
  - Aujourd'hui sur écran tactile : durées et actions de report s'ouvrent carte par carte avec un chevron ; sur ordinateur, survol ou focus clavier comme avant ; cibles tactiles de 44 px (ajout au plan, chevron, cloche des notifications) ;
  - calendrier mois sur téléphone : la grille garde sa hauteur, la liste du jour défile dessous ; semaine et 3 jours s'ouvrent sur l'heure du premier élément horaire de la période, sinon 7 h ;
  - page projet : les onglets de vue défilent dans leur rangée, les actions ne poussent plus la page ; le bouton Aperçus IA n'apparaît que si l'assistant IA est activé ; Projets : les outils passent sous le titre sur téléphone ;
  - cartes et liste de projets : rien quand il n'y a pas d'échéance ; une échéance passée s'affiche « Échéance 20 sept. », sans rouge ni compte de jours ;
  - Boîte de réception : la liste « Récemment capturé » est ouverte par défaut (le choix replié reste mémorisé) ;
  - lignes de tâche Minimal : les puces de droite se tassent sur une ligne étroite (rognées à gauche, l'heure reste lisible), jamais de défilement horizontal ;
  - textes : 129 chaînes manquantes ajoutées dans les 26 langues (les textes des pièces jointes passent sous `attachments.*`, car `task.attachments` est déjà un libellé) ; « Tâches bientôt dues », « Projets bientôt dus », « Ouvrir la boîte de réception » ; interrupteurs de notifications annoncés « Canal · Type » (rôle switch).
- **Android à reprendre** :
  - détail de tâche : mêmes champs toujours visibles (échéance, projet, étiquettes) et mêmes règles « rempli = visible, sinon derrière Plus » ; priorité 0 = aucune ;
  - pas de zone de pièces jointes vide : une action « Joindre des fichiers » suffit ;
  - Aujourd'hui : les durées et le report d'une carte s'ouvrent sur demande (chevron ou appui long), jamais sur toutes les cartes ;
  - agenda semaine : ouvrir sur le premier élément horaire de la semaine, sinon 7 h ;
  - cartes de projet : aucune mention d'échéance absente, échéance passée en date neutre ;
  - Boîte : la liste des éléments capturés est visible à l'ouverture ;
  - libellés : « Tâches bientôt dues » pour les notifications d'échéance proche.


### 2026-11-01 — Restes du web : recherche d'objectifs, calendrier des habitudes, réglages

- **Problème** : Ctrl+K ne trouvait pas les objectifs ; « Afficher les habitudes » du calendrier ne faisait plus rien depuis le retrait de l'ancien module ; la carte Apprise imbriquait un `<form>` dans celui du profil (avertissement React) ; le tableau Réglages › Notifications débordait à 375 px avec des interrupteurs de 20 px ; 150 textes utilisés dans le code n'existaient dans aucun fichier de langue (l'anglais par défaut s'affichait partout, y compris en français).
- **Décisions** :
  - Ctrl+K : les objectifs apparaissent sous « Objectifs » (titre ou « pourquoi » ; les siens seulement) et ouvrent la page de l'objectif ; l'API de recherche prend `filters=Goal`, absent par défaut ;
  - calendrier : chaque habitude due s'affiche en puce « journée entière » à sa couleur, ou en bloc de 30 minutes à l'heure de son premier rappel actif ce jour-là ; « ✓ » devant le nom quand le jour est fait ; jours en pause omis ; une habitude « N fois par semaine » ou un suivi libre n'apparaît que les jours où elle a été faite ; un clic ouvre l'habitude ; lecture seule ;
  - Apprise : plus de `<form>` (Entrée dans un champ enregistre, le bouton Enregistrer aussi), comme Webhooks ;
  - Réglages › Notifications sur téléphone : une carte par type, une ligne par canal avec son libellé et l'interrupteur (zone d'appui 44 px) ; le tableau reste à partir de `md` ; les boutons « Tester » font 44 px de haut sur téléphone ;
  - capture : `POST /api/inbox` accepte `Idempotency-Key`, une capture rejouée ne crée pas de doublon.
- **Android à reprendre** :
  - calendrier ou agenda : afficher les jours dus des habitudes avec la même règle (pas de pause, pas de jour « N fois par semaine » non fait, heure du premier rappel du jour) ;
  - recherche : inclure les objectifs ;
  - capture hors ligne : envoyer un `Idempotency-Key` stable par élément en file pour `POST /api/inbox` ;
  - réglages de notifications : une ligne par canal avec cible tactile d'au moins 44 dp.

### 2026-11-01 — Tâche récurrente : modifier celle-ci ou la série

- **Problème** : seul le déplacement d'une date demandait jusqu'où aller ; renommer, changer l'heure, la durée, la note, la priorité, le projet, les tags ou le rappel d'une tâche récurrente modifiait toute la série sans prévenir, et supprimer supprimait toute la série.
- **Décision** : toute modification d'une tâche récurrente demande une fois par enregistrement (sortie du champ, choix dans un menu, glisser ou étirer dans le calendrier, jamais à chaque frappe) « Modifier cette tâche ou la série ? » : Seulement celle-ci (le jour devient une tâche à part, la série saute ce jour), Celle-ci et les suivantes (la série s'arrête la veille, une nouvelle série repart de ce jour avec le changement), Toutes. Annuler n'enregistre rien. Changer la règle de répétition, cocher ou décocher, épingler ou mettre dans Aujourd'hui ne demande rien. Supprimer demande « Supprimer cette tâche ou la série ? » à la place de la confirmation habituelle (celle-ci = sauter l'occurrence). Une occurrence future ouverte depuis le calendrier s'ouvre sur son propre jour, et son bloc se redimensionne comme celui de l'occurrence courante. Après « Seulement celle-ci », le panneau affiche la tâche détachée.
- **Android** : même question, mêmes trois choix, au même moment (à l'enregistrement d'une feuille ou d'un champ, au glisser dans l'agenda), sur toutes les surfaces d'édition et à la suppression ; contrat (endpoint `edit-occurrence` / `delete-occurrence` ou ops de synchro hors ligne) dans `docs/01-recurring-tasks-behavior.md`, section « API and offline clients ».

### 2026-11-01 — Ressenti : réponse immédiate, calme, mêmes mots qu'Android

- **Problème** (QA adversariale, 375 et 1440 px, clair et sombre, données extrêmes) : cocher une tâche d'Aujourd'hui, décider dans la revue ou cocher une habitude attendait le serveur avant de bouger (et la ligne d'Aujourd'hui disparaissait d'un coup, sans se replier) ; un double clic créait deux habitudes ou deux éléments de la boîte ; la jauge du jour passait au rouge, les échéances passées d'Aujourd'hui portaient un point rouge, l'aperçu IA d'un projet disait « En retard de N j » ; le toast de réussite était vert vif, son bouton « Undo » en anglais, sans libellé pour fermer ; des étiquettes longues écrasaient le nom des tâches d'Aujourd'hui ; les menus « … » des objectifs, étiquettes, zones, vues et les « + » de la barre latérale n'apparaissaient qu'au survol (invisibles au doigt et au clavier) ; mots différents d'Android (« En sommeil », « Action suivante », « Liste de souhaits », « Écarter »).
- **Décisions** :
  - optimiste partout où l'on décide : la ligne cochée d'Aujourd'hui se replie avec la coche (comme les autres listes) puis quitte la liste sans attendre le serveur ; la ligne décidée dans la revue part tout de suite ; la carte d'habitude montre l'entrée tout de suite ; un échec remet la ligne ou la carte à sa place et le dit ;
  - un panneau latéral (habitude, projet, objectif, zone, étiquette…) et la capture n'enregistrent qu'une fois tant qu'un enregistrement est en cours ;
  - plus de rouge pour un jour trop rempli ni pour une échéance passée : ambre pour la jauge, point gris, et « Échéance 5 mars » au lieu d'un compte de jours ;
  - toast de réussite neutre (sombre en clair, clair en sombre), trois lignes au plus, annoncé aux lecteurs d'écran, « Annuler » et « Fermer » traduits ; l'erreur garde le rouge ;
  - actions de ligne : visibles en permanence sur écran tactile, au survol ou au focus clavier ailleurs ; chaque bouton icône a un nom ;
  - termes FR : revue « Plus tard » (onglet), « Mettre de côté », « Laisser de côté », « Créer une tâche », « Supprimer », « Garder tel quel », « Retirer de la vue » ; « Prochaine action » ; « Liste d'envies ».
- **Android à reprendre** : vérifier que cocher une tâche, décider dans la revue et cocher une habitude changent l'écran avant la réponse du serveur (rien n'attend le réseau, un échec revient en arrière avec un message) ; jauge du jour trop rempli en ambre, jamais en rouge ; aucune action de ligne cachée derrière un appui long sans alternative visible.

### 2026-11-01 — Étiquettes colorées

- **Problème** : presque toutes les étiquettes (importées de TickTick) n'avaient pas de couleur et s'affichaient en gris partout.
- **Décision** : une étiquette a toujours une couleur. Ordre : la sienne, sinon celle du plus proche ancêtre qui en a une (`perso` pour `perso/sport`), sinon une teinte de la palette tirée du premier segment de son nom (hachage `h*31+c`, hors gris), donc stable. Palette, hachage et cas dans `fixtures/tags/colors.json`, rejoués par `frontend/utils/__tests__/tagColor.test.ts` et `TagColorsTest` (Android). Rendu calme : pastille teintée à 12 % (texte mélangé au noir/blanc pour garder AA) pour les puces (lignes de tâche, calendrier, fiche mobile), point coloré dans l'arbre de la barre latérale, bord/teinte pour la ligne et l'en-tête de page d'étiquette, point dans la saisie d'étiquettes. Sélecteur du panneau d'étiquette : chaque teinte en trois nuances (clair, moyen, foncé), saisie hex libre, « Automatique ».
- **Android à reprendre / repris** : même palette et même hachage (`TagColors`), même ordre ; choix de couleur dans le crayon de l'étiquette (op `color` de l'étiquette, comme l'icône) ; badges de la fiche et des notes, puces de saisie rapide, arbre de l'onglet Étiquettes et widget « Aujourd'hui » (point coloré devant `#nom`, clair/sombre). Le widget Tâches n'affiche pas d'étiquettes.

### 2026-11-01 — Liens : un endroit pour tous les liens

- **Problème** : beaucoup de liens capturés (dépôts, articles, outils) ; l'Inbox ne montrait que l'image et le texte, sans dire ce qu'est la page ni pourquoi on l'a gardée, et rien ne les réunissait.
- **Décisions** :
  - chaque lien d'une idée, d'une tâche ou d'une note devient un lien enregistré (`docs/37-links.md`) ; le serveur lit la page en arrière-plan (titre, description, image, site, type), et pour un dépôt GitHub les étoiles, le langage, la dernière mise à jour et le début du README ; la capture n'attend jamais ;
  - le texte tapé à côté du lien à la capture devient sa note ; dans l'Inbox, la carte du lien montre titre, une ligne de description, domaine, type, et la note dessous (clic pour écrire, Entrée enregistre) ; le texte de l'idée n'est plus répété quand il est devenu la note ;
  - page « Liens » (`/links`, barre latérale dense après l'Inbox, rail minimal dans « Plus », Ctrl+K) : recherche, filtres type, statut (par défaut : sauf jetés), étiquette, site, tri par date ; cartes en grille 1/2/3 colonnes (titre, deux lignes de description, domaine, badge de type, chiffres GitHub, début du README, note, étiquettes) ; actions Tester, Garder, Plus tard, Jeter (un second clic revient à Nouveau), étiquettes, ouvrir, aller à la source ;
  - aucune IA dans la chaîne ; un assistant pourra proposer étiquettes et notes par MCP (`list_links untagged`, `update_link`).
- **Android à reprendre / repris** : écran Liens depuis l'en-tête de l'Inbox (recherche, puces de type et « Jetés », mêmes cartes, note dans une petite fenêtre, statut en puces), lecture hors ligne (Room `links`, v9) et écritures de note et statut par la file d'envoi ; idées de l'Inbox avec le résumé du lien et sa note. Reste : étiquettes d'un lien et « aller à la source » (web seulement, inscrit dans `TODO.md`).

### 2026-11-01 — Trier un lien de l'Inbox sur le web

- **Problème** : une idée qui contient un lien offrait Aujourd'hui / Planifier / Projet, mais aucune décision « à voir un jour » ; sur Android, « Plus tard » gardait sa date seulement sur le téléphone, le web ne pouvait pas l'afficher.
- **Décision** : la carte d'un lien dans l'Inbox porte quatre boutons Garder, Tester, Plus tard, Jeter (mêmes statuts, même marquage « traité »). Tester demande le projet (ou aucun) puis crée « Tester : titre », l'adresse et la note en note de tâche. Plus tard pose la date de revue (`review_at`, +30 jours) côté serveur ; la page Liens l'affiche (« À revoir le … »). Pas d'annulation : il n'existe pas de retour d'une idée traitée. Le mode « Trier les liens » (un lien à la fois) reste à faire (TODO).
- **Android** : la date de revue est désormais le champ synchronisé `review_at`, plus une valeur locale.

### 2026-11-01 — Lieu d'un événement : carte ou copie

- **Problème** : le lieu d'un événement de l'agenda ne servait à rien d'un geste : une adresse n'ouvrait ni carte ni copie, un lien de réunion restait du texte.
- **Décision** : dans la fiche d'un événement (web : modale Google), le lieu est un lien et un bouton copier. Une adresse ouvre `https://www.google.com/maps/search/?api=1&query=…` dans un nouvel onglet ; un lien web (`http(s)://`, seul dans le champ) s'ouvre tel quel. Le bouton copie l'adresse et confirme par une notification. Pure logique dans `frontend/components/Calendar/eventLocation.ts`.
- **Android** : fiche d'événement, ligne « Lieu » touchable avec une épingle. Adresse : menu « Ouvrir dans Maps » (intention `geo:0,0?q=…`, repli sur la recherche Maps dans le navigateur) et « Copier l'adresse » (presse-papiers et confirmation). Lien web : navigateur direct. Pure logique dans `android/calendar/.../EventLocation.kt`. Reste : rien d'essayé sur le téléphone.

### 2026-11-01 — UI épurée : rail, encombrement, débordements

Revue écran par écran (Aujourd'hui, Boîte, Tâches, Projets, page projet, Agenda, Habitudes, Revue, Liens, Notes, Réglages) à 375, 768, 1280 et 1920 px, données longues. Le menu « … » du rail et ses icônes fonctionnaient tous ; les problèmes étaient ailleurs.

- **Bouton + flottant sur ordinateur** — Problème : la règle qui masque la barre et le bouton + du téléphone à partir de 768 px était écrasée (ordre CSS) ; un bouton + flottait en bas à droite sur tablette et ordinateur, deux boutons d'ajout entre 768 et 1023 px. Décision : barre et bouton + seulement sur téléphone. À reprendre sur Android : rien (déjà le cas).
- **Barre latérale** — Problème : chaque section (favoris, projets, zones, étiquettes…) défilait dans une boîte de 168 px, d'où une deuxième barre de défilement et une ligne coupée ; « Personnaliser la barre latérale » apparaissait deux fois. Décision : un seul défilement, celui du panneau ; les sections se replient par leur titre ; « Personnaliser » seulement dans le menu « … » du rail, qui se ferme avec Échap. À reprendre sur Android : tiroir en une seule liste défilante, sections repliables, aucune liste imbriquée qui défile.
- **Aujourd'hui** — Problème : le menu « … » s'ouvrait vers la gauche et sortait de l'écran à 375 px ; la citation du jour s'affichait par défaut ; à 768 px le calendrier du jour n'avait que 221 px et défilait de côté. Décision : le menu s'ouvre vers la droite et ne dépasse jamais l'écran ; citation désactivée par défaut (toujours dans « … ») ; si les deux colonnes ne tiennent pas (280 + 360 px), le calendrier passe sous la liste. À reprendre sur Android : pas de citation par défaut ; menus jamais rognés.
- **Boîte de réception** — Problème : « 3 éléments affichés sur 3 » répétait le compteur de l'en-tête. Décision : la ligne n'apparaît que s'il reste des éléments à charger. À reprendre sur Android : pas de compteur redondant en bas de liste.
- **Échéance passée** — Problème : date rouge sur les lignes de tâche, puce rouge dans le panneau, carte rouge avec « (il y a N jours) », triangle et badge « En retard » sur la page de tâche. Décision : une date passée s'affiche comme une autre date (aujourd'hui reste bleu) ; la page de tâche montre seulement la date. À reprendre sur Android : aucune couleur d'alerte ni « il y a N jours » pour une échéance passée, nulle part.
- **Page projet** — Problème : en Minimal, un bouton « + Ajouter » au-dessus de la ligne « + Ajouter une tâche » ; une carte « Personnes · 1 membre · vous, Propriétaire » sur chaque projet non partagé. Décision : le bouton n'apparaît que sur Tableau, Calendrier et Chronologie (et en Dense) ; la carte Personnes seulement si le projet est partagé avec quelqu'un (le partage part du bouton Partager de l'en-tête). À reprendre sur Android : un seul moyen d'ajouter par liste ; pas de section membres pour un projet personnel.
- **Habitudes** — Problème : onglet « Archivées 0 ». Décision : un compteur à zéro n'est pas affiché. À reprendre sur Android : pas de badge « 0 ».
- **Noms longs** — Problème : sur un sous-projet, le fil d'Ariane gardait le nom complet du parent et élargissait la page à 670 px sur un écran de 375 px ; un nom de tâche sans espace élargissait la page Insights. Décision : chaque élément du fil d'Ariane se tronque (nom complet en infobulle) ; les noms longs passent à la ligne. À reprendre sur Android : fil d'Ariane d'un sous-projet tronqué, jamais de défilement horizontal.
- **Vérification** : aucun débordement horizontal de la page à 375, 768, 1280 et 1920 px sur 21 écrans (seule la rangée d'onglets de la Revue défile dans sa propre bande, voulu).

### 2026-11-01 — Rejoindre une réunion depuis l'événement

- **Problème** : un événement dont le lieu ou la description contient un lien Meet, Zoom, Teams ou Webex obligeait à copier le lien ou à le chercher dans le texte.
- **Décision** : la fiche d'événement (modale Google) affiche un bouton « Rejoindre » sous le lieu dès qu'un lien de réunion est trouvé dans le lieu, puis dans la description. Détection pure dans `frontend/components/Calendar/eventLocation.ts` (`findMeetingLink`) : hôtes `meet.google.com`, `zoom.us`, `teams.microsoft.com`, `teams.live.com`, `webex.com`.
- **Android** : à reprendre. Même détection (le lieu puis la description), bouton « Rejoindre » dans la fiche d'événement qui ouvre le lien dans le navigateur ou l'application de réunion. Reste : rien d'essayé sur le téléphone.

### 2026-11-01 — Annuler une saisie d'habitude

- **Problème** : une saisie d'habitude (un tap, une valeur rapide ou un montant) était enregistrée sans retour ; une erreur de tap ne se rattrapait qu'en ouvrant l'entrée et en la supprimant.
- **Décision** : après chaque saisie réussie, un toast « {{nom}} noté » avec « Annuler » (6 s) supprime cette entrée (`deleteRow`, rechargement de la page). Le toast n'apparaît qu'une fois l'entrée enregistrée : un échec garde l'erreur habituelle. Un échec d'annulation affiche un toast d'erreur.
- **Android** : à reprendre. Après une saisie, un snackbar « Annuler » qui supprime la dernière entrée, comme les autres annulations de l'application. Reste : rien d'essayé sur le téléphone.

### 2026-11-01 — Passer une habitude aujourd'hui

- **Problème** : pour sauter un jour, il fallait ouvrir « Pause », choisir la date et le motif ; le seul geste était une pause de plusieurs jours.
- **Décision** : la page d'une habitude a « Passer aujourd'hui » (hors habitudes archivées). Il crée une pause d'un jour, motif Repos (`REST`), du jour à demain, comme sur Android : la série ne se casse pas. Le même bouton devient « Annuler le saut » tant que la pause du jour existe, et la supprime. Sans toast : l'état du bouton suit la pause.
- **Android** : à reprendre : rien, déjà le cas (`skipToday`, `cancelSkip`, motif Repos).

### 2026-11-01 — Supprimer avec annulation

- **Problème** : supprimer une tâche, une note ou une idée de la boîte demandait une fenêtre de confirmation avant chaque suppression, et rien ne se rattrapait ensuite.
- **Décision** : l'élément disparaît aussitôt, un toast « Annuler » dure 5 s (6 s à l'écran) ; sans annulation, la suppression part à la fin de ce délai, ou tout de suite si la page est quittée (requête `keepalive`). Une tâche récurrente garde son choix de portée. Une date ou un projet changé dans le menu clic droit propose aussi « Annuler » (voir l'entrée suivante). Mécanisme dans `frontend/utils/deferredDelete.ts`.
- **Android** : à reprendre. Même règle pour tâches, notes et idées : retrait immédiat, annulation pendant le délai, suppression ensuite. Reste : les suppressions de l'application ne sont pas encore toutes passées par ce délai.

### 2026-11-01 — Annuler une date ou un projet changé

- **Problème** : dans le menu clic droit d'une tâche, changer la date ou le projet était définitif : une erreur de clic se réparait à la main.
- **Décision** : après un changement enregistré, un toast « Annuler » (« Date modifiée » ou « Projet modifié ») remet l'ancienne valeur, heure comprise. Rien n'est proposé si l'enregistrement échoue, ni pour une tâche récurrente (son choix de portée décide déjà, et une portée annulée n'enregistre rien).
- **Android** : à reprendre. Le même « Annuler » après un changement de date ou de projet depuis le menu d'une ligne. Reste : rien d'essayé sur le téléphone.

### 2026-11-01 — Dupliquer une tâche

- **Problème** : pour refaire une tâche semblable, il fallait la recréer à la main : nom, note, projet, zone, étiquettes, priorité et dates.
- **Décision** : « Dupliquer » dans le menu clic droit et dans le menu d'actions de la page tâche. La copie reprend le nom, la note, le projet, la zone, les étiquettes, la priorité et les dates de début et d'échéance, et reste une tâche ouverte. Les sous-tâches, la récurrence, le statut et la tâche parente ne sont pas copiés. La copie s'ouvre (panneau latéral dans le menu, sa page dans la page tâche). Pas proposé pour une tâche de TODO.md. Le service `duplicateTask` (`frontend/utils/tasksService.ts`) passe par `POST /task` : aucun changement serveur.
- **Android** : à reprendre. Même copie depuis le menu d'une tâche, avec les mêmes champs exclus. Reste : rien d'essayé sur le téléphone.

### 2026-11-01 — Téléphones et e-mails cliquables

- **Problème** : un numéro ou une adresse écrit dans une note, une tâche ou la description d'un événement ne se touchait pas pour appeler ou écrire.
- **Décision** : dans le rendu markdown (notes, notes de tâche, aperçu de la description d'un événement Google), un numéro suisse ou français (`079 123 45 67`, `+41 79 123 45 67`) devient un lien `tel:`, une adresse un lien `mailto:`. Les dates, heures et années ne deviennent jamais des numéros. La description d'un événement Google affiche son rendu sous le champ quand il n'est pas vide. Logique dans `frontend/utils/contactLinks.ts`.
- **Android** : à reprendre. Mêmes règles de détection dans le rendu des notes, des tâches et des descriptions d'événement. Reste : rien d'essayé sur le téléphone.

### 2026-11-01 — Une case vide du calendrier crée une tâche

- **Problème** : cliquer une heure vide de la semaine ou du jour ouvrait un événement Google, ou ne faisait rien sans agenda Google accessible en écriture.
- **Décision** : une heure vide ouvre un petit choix : un champ « Nom de la tâche » et le bouton « Ajouter une tâche à 14:00 » (la tâche tombe ce jour-là, à cette heure, statut à faire). « Nouvel événement Google » reste en second choix, seulement si un agenda Google est accessible en écriture. Logique : `frontend/components/Calendar/slotTask.ts` et `SlotChoiceDialog.tsx`.
- **Android** : à reprendre. Même choix sur une heure vide de l'agenda. Reste : rien d'essayé sur le téléphone.

### 2026-11-01 — Ordonner et copier les habitudes

- **Problème** : l'ordre des habitudes d'un moment de la journée ne se changeait pas, et refaire une habitude semblable demandait de tout ressaisir.
- **Décision** : le menu « ⋯ » de chaque carte propose « Monter », « Descendre » (dans son groupe, selon l'ordre affiché) et « Dupliquer ». La copie garde le groupe, la cible, les montants rapides, les rappels et le type de l'habitude, démarre aujourd'hui sans historique, et se place à la fin du groupe. L'ordre s'écrit par `sort_order` via `PATCH /api/cadence/habits/:uid` ; le groupe est renuméroté 0..n pour qu'une égalité ne masque pas un échange. Logique : `frontend/utils/habitOrder.ts`, `duplicateHabit` dans `frontend/utils/cadenceHabitSave.ts`.
- **Android** : à reprendre. Même menu sur les lignes d'habitude, même écriture de `sort_order`. Reste : rien d'essayé sur le téléphone.

### 2026-11-01 — Un événement d'agenda ICS s'ouvre en fiche

- **Problème** : cliquer un événement d'un agenda ICS ne faisait rien : son lieu, sa description et sa fin étaient perdus à l'import.
- **Décision** : la fiche en lecture seule affiche l'heure (ou « Toute la journée »), l'agenda, le lieu (lien vers Maps, copie, « Rejoindre » pour un lien de réunion) et la description telle quelle. Le serveur garde lieu et description pour la page Calendrier seulement ; la vue du jour (Aujourd'hui, brouillon IA) n'en reçoit pas. Logique : `frontend/components/Calendar/FeedEventPopover.tsx`, `backend/modules/calendar-feeds/icsEvents.js`.
- **Android** : à reprendre. Même fiche en lecture seule pour les événements d'agenda ICS. Reste : rien d'essayé sur le téléphone.

### 2026-11-01 — Recherche : texte trouvé en couleur, liens inclus

- **Problème** : dans Ctrl+K, rien ne montrait pourquoi une ligne correspondait, et les liens n'étaient pas cherchés.
- **Décision** : chaque mot tapé est mis en gras et en bleu dans le titre des résultats, sans tenir compte de la casse. Les liens entrent dans la recherche, sous « Liens » ; un lien s'ouvre à son adresse dans un nouvel onglet. Logique : `frontend/utils/highlightMatches.ts`, `frontend/components/CommandPalette/CommandPalette.tsx`.
- **Android** : à reprendre. Même mise en évidence dans la recherche, et les liens dans la recherche globale. Reste : rien d'essayé sur le téléphone.

### 2026-11-01 — Webhooks : note créée, lien enregistré

- **Problème** : un assistant qui classe les nouveaux éléments (Hermès, profil `capture`) n'apprenait que les nouvelles tâches.
- **Décision** : deux cases de plus dans le groupe « Changes » de la carte Webhooks (Profil → Notifications) : « Note created » et « Link saved » (`note.created`, `link.created`). Logique : `backend/modules/webhooks/captureEvents.js`, `frontend/utils/webhooksService.ts`.
- **Android** : rien à reprendre. Les webhooks se règlent sur le web seulement.

### 2026-11-01 — En-tête de Projets : un tri et des réglages en moins

- **Problème** : l'en-tête des Projets comptait sept contrôles (recherche, cartes/liste, tri, réglages, « … », nouveau) ; le tri et les réglages (projets « someday » et terminés) servaient rarement.
- **Décision** : restent visibles la recherche, le choix cartes/liste, « … » et « Nouveau projet ». Le tri (cinq choix, coché) et les deux interrupteurs de réglages passent dans le menu « … », après lesquels viennent Historique, Depuis un modèle et Importer. Le menu se ferme au choix, interrupteurs compris. Le point bleu du réglage modifié disparaît avec le bouton réglages ; l'état reste visible dans le menu (coche).
- **Android à reprendre** : tri et deux réglages (projets someday et terminés) dans le menu de la barre d'outils, pas en boutons à part ; coche sur le choix actif.

### 2026-11-01 — Projet TODO.md d'un dépôt git : état de synchro

- **Problème** : un projet lu depuis un dépôt Gitea/GitHub peut ne pas être à jour, ou une modification faite dans Cadence peut ne pas avoir atteint le dépôt ; rien ne le montrait.
- **Décision** : sous le titre d'un projet `git:<slug>`, une ligne discrète « Synchronisé avec <dépôt> · il y a 3 minutes ». Si une modification n'a pas pu être poussée : « Conflit : « Fix bug » a changé dans le dépôt, rien n'a été écrit. » ou « N modification(s) en attente : le dépôt est injoignable. », en ambre, avec « Réessayer » et « Abandonner ». Visible du seul compte propriétaire des projets TODO.md. Logique : `frontend/components/Project/TodoMdRepoSync.tsx`, `GET /api/todo-md/status` (`repos`), `POST /api/todo-md/repos/<slug>/retry|discard`.
- **Android à reprendre** : même ligne d'état sur l'en-tête d'un projet `git:` (lire `/api/todo-md/status`, pas par la synchro), mêmes boutons ; un ajout ou une case refusé(e) en `todo_md_conflict` / `todo_md_repo_unreachable` doit l'afficher au lieu d'un échec muet. Reste : rien d'essayé.

### 2026-11-01 — Page Synchronisation et conflits sur le web

- **Problème** : les conflits restaient dans `sync_conflicts` sans que le web ne les montre ; seul le téléphone listait les siens (Réglages › Synchronisation).
- **Décision** : Réglages › Synchronisation (groupe Intégrations). Une carte « Appareils » : chaque appareil qui a déjà synchronisé (clé API utilisée, non révoquée), « Synchronisé il y a 2 heures », puis la dernière modification connue du serveur ; une ligne « N modifications faites hors ligne dans ce navigateur attendent d'être envoyées » seulement s'il y en a. La carte « Conflits » n'apparaît que s'il y en a : « Tâche · « Appeler Paul » · Titre », « Écartée : … », « Gardée : … », puis « Garder cette valeur » / « Garder l'autre » ; pour une habitude, « Compris » seul. Seul le dernier conflit d'un champ est montré ; un conflit déjà réglé ailleurs (la ligne a pris la valeur) ou dont la ligne est supprimée disparaît. Logique : `frontend/components/Profile/tabs/SyncTab.tsx`, `GET /api/sync/status`, `POST /api/sync/conflicts/:id/resolve`.
- **Android à reprendre** : la liste du téléphone ne montre que les conflits perdus par le téléphone lui-même. Lire aussi `GET /sync/status` pour les conflits perdus par les autres appareils (mêmes deux boutons, réglés côté serveur), et afficher la liste des appareils avec leur dernière synchro. Reste : rien d'essayé sur le téléphone.

### 2026-11-01 — Mode Dense : mêmes règles d'épure

- **Problème** : le mode Dense n'avait pas été revu avec les règles du 2026-11-01. Revue (code, Dense) d'Aujourd'hui, Boîte, Tâches, Projets et page projet : les lignes de tâche Dense suivaient déjà la règle « date passée sans rouge », la Boîte et Projets n'ont rien de propre au Dense, et chaque liste n'a qu'un moyen d'ajouter (bouton « Ajouter » de la page projet en Dense, pas de ligne en plus). Restaient : l'échéance passée en rouge gras dans l'en-tête de la page projet ; « Épingler » en bouton visible à côté de « Terminer » et « Partager » ; dans « Parcourir » d'Aujourd'hui, une pastille « Boîte 0 » et des pastilles « Tout 0 ».
- **Décision** : l'échéance passée de l'en-tête de projet s'écrit « Échéance 20 sept. » dans la couleur du texte ; « Épingler / Épinglé » passe dans le menu « … » de l'en-tête à toutes les largeurs (restent visibles Terminer, Partager, « … ») ; dans « Parcourir », aucune pastille ne montre 0 (la pastille Boîte n'existe que si la boîte contient quelque chose, sauf si elle est le filtre choisi). Rien de propre au Dense n'est retiré (onglets, compteurs de commentaires, sous-tâches, ligne de détails). Logique : `frontend/components/Project/ProjectHero.tsx`, `frontend/components/DailyPlan/CandidateList.tsx`.
- **Android à reprendre** : en-tête d'un projet : échéance passée en date neutre, épingler dans le menu de la barre d'outils ; filtres d'Aujourd'hui : jamais de compteur 0, pas de filtre Boîte quand elle est vide.

### 2026-11-01 — Vue Arborescence d'un projet

- **Problème** : saisir ou réorganiser une liste de tâches et de sous-tâches demandait d'ouvrir chaque tâche ; aucune vue ne montrait le projet comme un plan qu'on tape d'un trait.
- **Décision** : onglet « Arborescence » sur la page projet (Minimal et Dense), entre Tâches et Tableau. Chaque tâche est une ligne modifiable avec sa case, ses sous-tâches en retrait d'un niveau. Entrée : nouvelle ligne au même niveau (sous-tâche du même parent pour une sous-tâche) ; taper puis Entrée crée et ouvre la suivante ; Échap ou Retour arrière sur une ligne vide l'abandonne. Tab : devient sous-tâche de la tâche au-dessus ; Maj+Tab : redevient tâche, juste après son ancien parent ; un seul niveau (une tâche qui a des sous-tâches ne se décale pas). Alt+↑/↓ : déplace parmi ses sœurs (ordre personnalisé du projet ; pour les sous-tâches, toute la liste du parent est réécrite telle que le serveur la tient). ↑/↓ passent d'une ligne à l'autre ; quitter une ligne enregistre son nom. Un seul ajout : « + Ajouter une tâche » en bas, le bouton « Ajouter » de l'en-tête est masqué sur cet onglet. Une ligne d'aide discrète sous la liste. Lecture seule : rien de modifiable ; projet TODO.md : nouvelles lignes et cases seulement. Choix mémorisé par projet en Minimal (`ui_settings.viewTypes`, `outline`). Logique : `frontend/components/Project/ProjectOutline.tsx`, API de tâches existante (`parent_task_id`, `subtasks`, `PUT /api/tasks/order`).
- **Android à reprendre** : vue « Arborescence » d'un projet : lignes modifiables en place, sous-tâches en retrait, ajout en chaîne par la touche Entrée du clavier, retrait / sortie d'un niveau (boutons → / ← de la barre au-dessus du clavier, faute de Tab), déplacement par glisser ou boutons ↑/↓ de la même barre, case pour terminer. Par la synchro : `parent_task_uid` pour le niveau, `order` pour l'ordre des sous-tâches ; l'ordre personnalisé des tâches du projet (`user_task_orders`) n'est pas synchronisé aujourd'hui, à prévoir ou à remplacer par `order`. Reste : rien d'essayé sur le téléphone.

### 2026-11-01 — Galerie pour les Liens et les Notes

- **Problème** : les Liens n'existaient qu'en cartes chargées (description, chiffres GitHub, note, boutons) et les notes en cartes de texte ; rien ne permettait de parcourir d'un coup d'œil par l'image.
- **Décision** : bascule « Liste / Galerie » dans l'en-tête de `/links` et de la vue d'ensemble des notes, mémorisée pour le compte (`ui_settings.viewTypes`, clés `links` et `notes`, valeur `gallery`). Galerie : grille de 2 colonnes sur téléphone à 4 sur grand écran ; chaque carte montre l'image (lien : image de la page, sinon l'initiale du site ; note : sa première image, sinon l'image d'un lien trouvé dans la note, sinon le début de son texte sans Markdown), le titre sur deux lignes, le site (liens) et trois étiquettes au plus. Pas de boutons sur les cartes : un lien s'ouvre dans un nouvel onglet, une note s'ouvre dans l'éditeur ; le tri et les actions restent dans la vue Liste. En Galerie, `/notes` arrive toujours sur la grille (la dernière note ne s'ouvre plus d'elle-même) ; « Toutes les notes » dans le menu ⋮ d'une note ramène à la vue d'ensemble. Logique : `frontend/components/Shared/GalleryCard.tsx`, `frontend/components/Note/NoteGallery.tsx`, `frontend/utils/galleryPreview.ts`, `frontend/components/Links/LinksPage.tsx`.
- **Android à reprendre** : la galerie des Liens existe déjà (mémorisée sur l'appareil, avec les quatre décisions) ; y ajouter les étiquettes sur les cartes et, si possible, lire le choix dans `ui_settings.viewTypes.links` pour qu'il suive le compte. Notes : même bascule Liste / Galerie dans l'onglet Notes, mêmes règles d'image (première image de la note, sinon image d'un lien de la note, sinon début du texte). Reste : rien d'essayé sur le téléphone.

### 2026-11-01 — Un seul ordre des tâches d'un projet

- **Problème** : l'Arborescence du web rangeait les tâches d'un projet par un ordre propre à chaque compte (`user_task_orders`), non synchronisé, et suivait le tri choisi pour la liste ; Android range par `order`. Les deux clients pouvaient montrer deux ordres.
- **Décision** : l'ordre d'un projet est le `order` de ses tâches de premier niveau (synchronisé). Le tri Personnalisé de la liste et l'Arborescence le lisent et l'écrivent ; l'Arborescence le montre toujours, quel que soit le tri de la liste, et un déplacement (Alt+↑/↓, Tab, Maj+Tab) ne change plus ce tri. Tâches jamais rangées en tête, la plus récente d'abord. Un membre en lecture seule ne peut plus ranger un projet partagé (403). Logique : `backend/modules/tasks/order/service.js`, `frontend/components/Project/ProjectDetails.tsx`, `android/tasks/.../model/Outline.kt`.
- **Android à reprendre** : fait dans la même étape (Arborescence : tâches jamais rangées en tête, comme le web). Reste : rien d'essayé sur le téléphone.

### 2026-11-01 — Rattacher un lien à un projet

- **Problème** : Android range un lien dans un projet (« Rattacher » de la galerie des découvertes) ; le web n'offrait que Garder, Tester, Plus tard et Jeter.
- **Décision** : « Rattacher » s'ajoute aux décisions de la carte de lien de l'Inbox (entre Tester et Plus tard) et aux boutons des cartes de `/links` (vue Liste). Il ouvre le choix d'un projet (obligatoire, « Choisir un projet » tant que rien n'est choisi), puis « Créer la tâche » crée dans ce projet une tâche au nom du lien (titre, sinon domaine, sinon adresse), avec l'adresse puis la note en note de tâche, et met le lien à « Gardé ». Dans l'Inbox, l'idée est marquée traitée. Le bouton n'existe pas sans projet. Logique : `frontend/utils/linkTriage.ts`, `frontend/components/Links/LinkProjectPicker.tsx`, `LinkTriageActions.tsx`, `LinkCard.tsx`.
- **Android à reprendre** : fait (galerie des découvertes, puis carte de lien de l'Inbox, 2026-11-01). Reste : rien d'essayé sur le téléphone.

### 2026-11-01 — Calendrier, étape 4 de la refonte : Agenda d'Aujourd'hui et dépôt au quart d'heure

TickTick 8.0.20 n'a pas pu être observé en direct (accès refusé) : écarts relevés dans le code de Cadence et par rapport au comportement connu de TickTick, à revérifier sur l'app.

- **Problème** : dans le panneau Agenda d'Aujourd'hui, les tâches du plan sans heure ne se réordonnaient pas et ne pouvaient pas changer de jour (seuls le bac « sans heure » de la vue Jour et la liste le permettaient) ; une tâche planifiée déplacée à un autre jour depuis la page Calendrier ou la fiche restait au plan de l'ancien jour ; un glisser sur la grille de la semaine ou du jour tombait toujours à l'heure pile.
- **Décision** :
  - Agenda d'Aujourd'hui : les lignes sans heure du plan se glissent l'une sur l'autre (même ordre que le bac de la vue Jour, les tâches à heure gardent leur place) ; une ligne du plan non faite montre « Demain » et « Semaine prochaine » au survol ou au focus (toujours sur écran tactile), avec la même règle et la même annulation que le bac. Le glisser au clavier part du libellé « À tout moment », pour qu'Entrée sur la ligne ouvre toujours la tâche.
  - Une tâche due au plus tard un jour planifié (ou sans date) dont l'échéance passe après ce jour quitte le plan de ce jour, sur tous les chemins (Calendrier, fiche, Android, MCP), pour aujourd'hui et les jours suivants seulement ; les plans passés, les tâches faites et les tâches récurrentes ne bougent pas. Logique : `backend/modules/daily-plan/leaveOnMove.js` (hook du modèle).
  - Semaine et jour du Calendrier : le haut du bloc se pose là où il est lâché, par pas de 15 minutes, en tenant compte de l'endroit où il a été saisi. Logique : `frontend/components/Calendar/dropTime.ts`.
  - Pas d'ordre propre aux tâches sans heure dans la rangée « journée entière » du calendrier : l'ordre d'un jour est celui du plan, un seul.
- **Android à reprendre** : rien pour le dépôt au quart d'heure (l'agenda Android cale déjà sur 15 minutes) ni pour le départ du plan (règle du serveur, la synchro l'applique). Aujourd'hui sur Android lit le plan sans le modifier : réordonner les tâches sans heure et « Demain / Semaine prochaine » sur une tâche du plan viendront avec l'écriture du plan depuis le téléphone. Reste : rien d'essayé sur le téléphone ; comparaison avec TickTick à refaire sur l'app.

### 2026-11-02 — Exceptions des temps de concentration

- **Problème** : les temps de concentration (« … › Temps de concentration ») revenaient chaque semaine sans exception : pendant les vacances ou un jour de congé, ils bloquaient quand même le placement automatique. Le brouillon IA ne les voyait pas du tout. Sur Android, les plages protégées étaient gardées sur le téléphone seul, sans lien avec celles du web.
- **Décision** : une section « Exceptions » sous les blocs, dans la même fenêtre : premier et dernier jour (inclus), motif facultatif, et les blocs libérés (« Tous les blocs » par défaut ; le choix bloc par bloc apparaît dès deux blocs enregistrés). Comme une pause d'habitude : une période, pas une règle. Une exception passée disparaît d'elle-même. Le serveur décide quels blocs tiennent un jour (`focus_blocks_of_day`, `backend/modules/daily-plan/slots.js` `focusBlocksOn`) ; le brouillon IA les traite comme des réunions. Logique : `frontend/components/DailyPlan/FocusBlocksDialog.tsx`.
- **Android à reprendre** : fait dans la même étape (Réglages › Planification : plages et exceptions lues du serveur, envoyées après chaque modification, gardées « à envoyer » hors ligne ; `planning/FocusRepository.kt`). Reste : rien d'essayé sur le téléphone.

### 2026-11-02 — Épinglés en tête de la barre latérale

- **Problème** : les éléments épinglés (projets, notes, étiquettes) étaient dans une section « Signets » repliée par défaut, sous les listes intelligentes, en lignes grises comme le reste ; épingler un projet passait par le menu « … » de sa page. On ne les voyait pas, on n'y pensait pas.
- **Décision** : comme les listes épinglées de TickTick, un bloc « Épinglés » ouvre la barre latérale, au-dessus d'Aujourd'hui : fond teinté, toujours ouvert (plus de flèche), lignes en 14 px moyen avec l'icône du projet dans sa couleur, la pastille de l'étiquette ou l'icône de note ; la croix au survol désépingle. Chaque ligne de projet et d'étiquette de la barre a un bouton punaise au survol (toujours visible au toucher) qui épingle sans ouvrir. Dans Profil › Barre latérale, « Épinglés » a son interrupteur en tête mais ne se déplace plus. Logique : `frontend/components/Sidebar/SidebarBookmarks.tsx`, `frontend/components/Sidebar/sidebarPins.tsx`.
- **Android à reprendre** : fait dans la même étape (« Épinglés » en tête du sélecteur de listes, ouvert par le titre de Tâches : projets et notes épinglés, appui = ouvrir, appui long = désépingler ; `ui/ListSwitcherSheet.kt`). Les étiquettes épinglées n'y sont pas : `pinned` des étiquettes n'est pas gardé dans Room (inscrit dans `TODO.md`). Reste : rien d'essayé sur le téléphone.

### 2026-11-03 — Bouton « Tester » pour Ordinateur

- **Problème** : la colonne Ordinateur de Profil › Notifications n'avait pas de bouton « Tester » ; impossible de savoir si le poste Linux recevait quelque chose sans attendre un vrai rappel.
- **Décision** : la ligne « Envoyer une notification de test » a maintenant un bouton par colonne, Ordinateur compris. Le message dit que le test arrive sur l'ordinateur dans la minute si l'app Cadence tourne (le client interroge le serveur, rien n'est poussé). Logique : `frontend/components/Profile/tabs/NotificationsTab.tsx`, `backend/modules/notifications/service.js`.
- **Android à reprendre** : rien ; l'écran des réglages de notifications d'Android n'a pas de colonne par canal serveur.

### 2026-11-05 — Bilan du soir : quatre gestes sur chaque ligne, « Pas utile »

- **Problème** : au bilan du soir, reporter à demain était le seul geste sur une tâche ce soir ou glissée ; changer l'échéance, la mettre de côté ou l'abandonner passait par la fiche. Le vote « Bruit » sur une alerte ne disait pas ce qu'il changeait.
- **Décision** :
  - Chaque ligne « Ce soir » et « Glisse » a une case et un bouton « … » qui ouvre : Demain, Choisir une date, Plus tard, Abandonner. Le geste se voit tout de suite sur la ligne (« Demain », « Échéance : ven. 6 », « Plus tard », « Abandonnée » avec le titre barré), avec une annulation de 6 secondes qui rétablit la tâche et la ligne. Services existants : report au plan du lendemain, `updateTask` (échéance, statut), `decideTask` (`later`).
  - Vote d'alerte : « Utile · Pas utile » ; après « Pas utile », la carte dit « Tu verras moins ce type d’alerte ». Les votes stockés restent `useful` / `noise`.
  - Écart : annuler « Plus tard » retire l'étiquette #someday seulement. Le serveur a aussi retiré la tâche de la vue, de la semaine et du plan du jour ; l'annulation ne les rétablit pas.
- **Android à reprendre** : le même menu sur le bilan du soir et le libellé « Pas utile » ; rien d'essayé sur le téléphone.

### 2026-11-06 — Résumé : Priorités du jour et surcharge en heures

- **Problème** : la section « Ce soir » ne contenait pas que des tâches du soir, et « 525 min de trop » comparait tâches et événements à la seule capacité du soir.
- **Décision** : le titre devient « Priorités du jour » (le bilan du soir garde « Ce soir », clé `dailyBrief.evening.tonightTitle`) ; le libellé dit « Surcharge : 9 h 15 de tâches pour 1 h 30 de libre ». Le critère « long terme » disparaît des réglages.
- **Android à reprendre** : rien, fait dans la même étape.

### 2026-11-06 — Choisir le TODO.md d'un projet, projets mixtes

- **Problème** : chaque dossier créait son propre projet, verrouillé en entier : impossible de suivre un fichier dans un projet existant, ni d'y garder du marketing à côté.
- **Décision** : « Fichier TODO.md » dans « Informations du projet » (liste des fichiers, « Aucun » pour détacher, celui d'un autre projet grisé). Le menu « Ajouter à » du champ d'ajout rapide part sur « Cadence seulement » ; Now, Next et Ideas écrivent dans le fichier. Le verrou et le badge sont par tâche. Un projet lié se renomme.
- **Android à reprendre** : fait dans la même étape, dans le menu du projet ; le champ d'ajout reste sans section (l'étiquette `code` décide).

### 2026-11-06 — Liens : galerie par thèmes, statuts, import

- **Problème** : les liens restaient noyés dans l'Inbox, et la liste passait avant les aperçus.
- **Décision** : la galerie est la vue par défaut, groupée par thème (premier segment de la première étiquette). Statuts lisibles : À lire, À évaluer, À tester, Gardé, Plus tard, Archivé. « Tâche » crée une tâche en un clic, qui garde l'adresse. « Importer des favoris » lit un export Firefox dans le navigateur.
- **Android à reprendre** : même galerie et mêmes statuts, livrés dans la même étape, avec « Liens » dans Listes. L'import reste sur le web : c'est un geste unique, depuis l'ordinateur où est le fichier.

### 2026-11-06 — Tâches à heure fixe : à l'heure, réglage partagé

- **Problème** : le client Linux prévenait 24 h avant une tâche à heure fixe (« due dans 23 heures »), sans rien dire au bon moment.
- **Décision** : une tâche à heure fixe sonne à son heure, moins l'avance choisie ; plus d'alerte « bientôt due » pour elle. Carte **Tâches à heure fixe** dans Profil › Notifications, enregistrée aussitôt (`/api/notifications/timed-tasks`).
- **Android à reprendre** : fait dans la même étape : Réglages › Notifications lit et écrit le même réglage.

### 2026-11-06 — Liens : gérer un lien, un seul menu de statut

- **Problème** : impossible de supprimer un lien, d'en corriger le titre ou l'adresse, ou de le ranger dans un projet ; la rangée Tester, Garder, Plus tard, Jeter, Attach mêlait statuts et actions sans le dire.
- **Décision** : un menu de statut et un menu ⋯ (Modifier, Créer une tâche, Supprimer), aussi en galerie ; une fiche pour le titre, l'adresse, le projet, la note et les étiquettes ; un vrai projet sur le lien, avec un filtre. « Attach » disparaît.
- **Android à reprendre** : livré dans la même étape (1.12.3).

### 2026-11-06 — Frise du jour : tâches à heure déplaçables, liste plus courte

- **Problème** : une tâche à heure hors du plan restait figée dans la frise, son titre s'affichait deux fois, les blocs proches se recouvraient, l'aide passait sur les heures, et les suggestions automatiques noyaient le jour.
- **Décision** : le bloc se déplace et change l'heure de la tâche ; ce qui se chevauche passe côte à côte ; l'aide au-dessus de la grille ; suggestions repliées derrière « Suggérées n », routines d'un autre jour exclues.
- **Android à reprendre** : rien : Aujourd'hui n'y a ni frise déplaçable ni suggestions dans la liste.

### 2026-11-06 — Police web : Inter

- **Problème** : la police du web (Plus Jakarta Sans) ne plaisait pas.
- **Décision** : Inter, hébergée dans `public/fonts/`, découpée par alphabet.
- **Android à reprendre** : non demandé, Android garde Plus Jakarta Sans. À changer si l'écart gêne.

### 2026-11-06 — Aujourd'hui : ton ordre

- **Problème** : la liste du jour suivait un classement calculé, sans moyen de la ranger soi-même.
- **Décision** : glisser une tâche sur une autre ligne la met à sa place (`tasks.today_order`, synchronisé) ; ce qui est rangé à la main passe d'abord, le reste suit l'heure puis le classement.
- **Android à reprendre** : même champ et même ordre, avec Monter et Descendre dans le menu ; le glisser-déposer reste à faire (`TODO.md` › Now).

### 2026-11-06 — Aujourd'hui sert à faire

- **Problème** : 17 lignes d'un coup : le jour mêlé à ce qui est prévu pour la semaine ou mis en vue.
- **Décision** : la liste montre le jour ; Demain, Cette semaine, En vue et Suggérées sont repliées dessous, fermées à chaque visite. « Placer tout » ne prend que le jour.
- **Android à reprendre** : livré dans la même étape (1.12.4), sous la liste Aujourd'hui.

### 2026-11-06 — Frise du jour : étirer et déplacer

- **Problème** : impossible de changer la durée d'une tâche à heure ou de déplacer un événement d'agenda depuis la frise.
- **Décision** : le bas de chaque bloc devient une poignée (curseur flèche haut-bas, quart d'heure) ; les événements d'un agenda Google en deux sens se déplacent et s'étirent ; les autres restent fixes et le disent au survol.
- **Android à reprendre** : pas de frise déplaçable sur Android (`TODO.md` › Now).

### 2026-11-07 — Jeton du bot Telegram masqué

- **Problème** : le jeton du bot Telegram s'affichait en clair dans Profil › Telegram et voyageait en entier dans chaque réponse du profil.
- **Décision** : une fois enregistré, le champ montre `••••••••` et les 4 derniers caractères avec un bouton Effacer, comme la clé de l'assistant IA ; un nouveau jeton se tape dans un champ masqué.
- **Android à reprendre** : rien, Android n'a pas de réglage Telegram.

### 2026-11-07 — Classement automatique : cartes, mention, réglages

- **Problème** : le classement des nouveaux éléments vivait dans Hermes et posait ses questions sur Telegram, hors de Cadence.
- **Décision** : une carte par élément dans « À trier », trois rangées affichées seulement en cas de doute (Projet : options, Domaine, Nouveau projet prérempli, Autre…, Aucun ; Tags à cocher et un nouveau tag décoché ; Priorité), les meilleures réponses précochées pour qu'« Appliquer » d'emblée vaille « Tout accepter » ; doublon de lien : quatre choix, rien jeté sans un toucher. Sur une tâche, une note ou un lien : « Classé automatiquement · Annuler » tant qu'il n'a pas été modifié. Profil › Classement : tous les réglages, un essai à blanc, les passes récentes avec annulation.
- **Android à reprendre** : livré dans la même étape (cartes, notifications à boutons, mention, Réglages › Classement).


### 2026-11-08 — Classement automatique : erreur d'API visible

- **Problème** : un appel à l'IA refusé (clé fausse, modèle inconnu) ne se voyait que dans les logs du serveur ; les éléments en échec restaient perdus.
- **Décision** : bandeau rouge en tête de Profil › Classement, avec la dernière erreur (statut : message, date) tant qu'aucun appel n'a réussi depuis, et « N éléments en échec · Réessayer » qui les remet en file.
- **Android à reprendre** : livré dans la même étape (Réglages › Classement).

### 2026-11-08 — Inbox : « Tâches à classer » et « Quand ? »

- **Problème** : une tâche rangée par le classement automatique (projet ou domaine) quittait l'Inbox sans date et n'était plus jamais revue ; le web n'avait d'ailleurs aucune section « Tâches à classer ».
- **Décision** : section « Tâches à classer » sous la saisie de l'Inbox web, même règle qu'Android (`GET /tasks?type=unsorted`) ; une tâche classée sans moment y reste avec « Quand ? » : Cette semaine, Une date, Plus tard, Sans date.
- **Android à reprendre** : livré dans la même étape.

### 2026-11-08 — Passe « rien ne se perd »

- **Problème** : des éléments sortaient sans bruit de tout ce que l'on regarde : cartes du classement cachées derrière Ma journée, liens « à revoir » jamais revus, « Supprimer » d'« À trier » immédiat, erreurs génériques, libellés ambigus (« Aucun » deux fois, « Jeter » qui archive).
- **Décision** : « À trier (n) » dans l'en-tête de l'Inbox ; carte « Lien à revoir » (Garder, Archiver, Dans 30 jours) ; suppression avec fenêtre d'annulation ; « Déjà traité ailleurs. » retire la carte ; « Ignorer » pour écarter une carte, « Archiver le nouveau » pour un doublon.
- **Android à reprendre** : livré dans la même étape (plus : notifications périmées retirées, texte de notification qui dit ce que « Tout accepter » pose, état vide de l'Inbox).

### 2026-11-12 — TODO.md : une tâche du fichier reste une vraie tâche

- **Problème** : une tâche venue d'un `TODO.md` était verrouillée entièrement (chips, date, priorité, épingle, menu, supprimer, sous-tâches, panneau désactivé à 60 % d'opacité) ; seule la case passait.
- **Décision** : le fichier garde le nom, la note, la case et le projet ; le reste est à Cadence (priorité, dates, étiquettes, domaine, objectif, estimation, épingle, « Aujourd'hui », responsable). Ligne : case ronde, titre et menu ouverts, épingle et options disponibles, pas de Supprimer. Panneau : titre et note en lecture seule avec le badge TODO.md et le bandeau, le reste s'édite ; la note et les sous-tâches restent verrouillées comme avant. Un enregistrement refusé (`todo_md_read_only`) affiche le bandeau TODO.md au lieu d'un échec générique.
- **Android à reprendre** : le serveur accepte désormais les champs Cadence d'une tâche du fichier (web, API, MCP, synchro) ; l'écran Android garde son verrou complet tant qu'il n'est pas repris (fiche, glissement, menu, case).

### 2026-11-12 — Planifier (ex-« 7 prochains jours ») : tableau à la Todoist

- **Problème** : « 7 prochains jours » était une liste plate, sans Inbox, sans calendrier, sans réglage ; impossible d'y planifier vraiment.
- **Décision** : page « Planifier » (`/upcoming`, l'ancienne liste reste à `?classic=1`). Colonne Inbox à gauche (glisser une idée sur un jour en fait une tâche prévue ce jour-là), une colonne par jour, cartes façon Todoist (case ronde à gauche colorée par la priorité, heure, durée, projet, étiquette), « + Ajouter une tâche » en bas de colonne. Calendrier à droite, largeur réglable, masquable, sur 1, 3 ou 7 jours et sur n'importe quel jour (cliquer l'en-tête d'un jour l'y amène) ; glisser une carte sur le calendrier pose un créneau ce jour-là, sans toucher l'échéance. Mode Horizons : Cette semaine (`week_of`), Ce mois-ci et Mois prochain (`month_of`), Un jour (`#someday`) ; glisser une carte d'un horizon à l'autre change ce champ. Menu « Affichage » : grouper (projet, priorité, étiquette), trier, masquer les terminées, colonne Inbox, calendrier ; mémorisé par appareil. Le détail d'une tâche s'ouvre en popup large comme sur Aujourd'hui. Aujourd'hui gagne aussi « Masquer les terminées » dans son menu « … ».
- **Android à reprendre** : `TODO.md` › Now (Planifier, Horizons et `month_of` dans Room, masquer les terminées).

### 2026-11-12 — Planifier : passe après la revue UX

- **Problème** : revue du 2026-11-12 (20 constats) : calendrier qui écrasait les jours, 1 ou 2 jours visibles, retards absents, pas de charge en heures, pas de clavier, sous-tâches en double, annulation qui effaçait les actions suivantes, en-têtes tronqués.
- **Décision** : 14 jours en colonnes fixes (264 px) qui défilent, une seule barre (Aujourd'hui, semaine ±, choix de date) ; calendrier borné 280–600 px, en tiroir sous 1180 px, qui suit le jour choisi ; bande « En retard » repliable avec « Tout replanifier aujourd'hui » (jamais d'échéance modifiée) ; Inbox en barre fine quand vide ; « + » dans chaque en-tête (jours, horizons, Inbox) ; en-tête de jour sur deux lignes (« Aujourd'hui », « jeu. 12 nov. ») avec la charge « 4 h 45 / 10 h », rouge au-delà ; terminées repliées en bas ; une sous-tâche datée n'apparaît qu'une fois (« ↳ parent ») ; ajout rapide qui lit « demain 14h #Travail 30min » ; filtres projet, étiquette, priorité ; clavier : flèches ou h/j/k/l, Maj+←/→ déplace d'un jour, t / Maj+T, M saisit la carte (indépendant de la disposition du clavier) ; écritures en file, annulation par opérations inverses, l'heure d'un créneau suit la tâche déplacée ; popup de tâche : « Planifiée jeu. 12 nov. · 10:00 ».
- **Android à reprendre** : `TODO.md` › Now (entrée Planifier).

### 2026-11-12 — Planifier : l'Inbox crée des tâches et liste les tâches à classer

- **Problème** : le « + » de la colonne Inbox créait une idée, pas une tâche ; les tâches sans moment (« Tâches à classer ») n'apparaissaient pas dans Planifier.
- **Décision** : le « + » crée une vraie tâche, lue comme l'ajout rapide d'un jour (`#projet`, étiquettes, priorité, durée ; jamais d'échéance). Une date (ou une heure, aujourd'hui) la planifie ce jour-là ; sans date elle reste dans « Tâches à classer » (`needs_when` posé si elle a un projet). La colonne liste d'abord ces tâches (`GET /tasks?type=unsorted`, cartes de tâche à case ronde, clic = fiche), puis les idées ; les deux se glissent sur un jour, le calendrier ou un horizon ; le compteur de la barre repliée et l'état vide comptent les deux. Une tâche planifiée sur un jour affiché quitte la colonne (le serveur la compte encore à classer : un jour du plan n'est pas un moment). Le champ reste ouvert après Entrée et garde le texte en cas d'échec.
- **Android à reprendre** : `TODO.md` › Retours en direct.

### 2026-11-12 — Icône de la source sur les tâches

- **Problème** : une tâche venue de Gmail, de Telegram ou de Claude ne le montrait nulle part ; le « TODO.md » était le seul badge d'origine.
- **Décision** : petite marque en lettre (« M » rouge pour Gmail, sans logo) avec le nom, sur la ligne de Aujourd'hui, la carte de Planifier, la ligne de tâche et la fiche. Avec un lien, un clic l'ouvre dans un nouvel onglet sans ouvrir la tâche. Une tâche web n'a pas de badge.
- **Android à reprendre** : `TODO.md` › Now (badge de source et champs `source` / `source_url` dans Room).

### 2026-11-12 — Une adresse devient une tâche (refonte des liens, étape 1)

- **Problème** : chaque lien utile finissait en tâche « À regarder : … » à la main ; le choix « Tâche ou Liens » à chaque partage nourrissait une bibliothèque que personne ne relisait (`docs/fork/PLAN-links.md`).
- **Décision** : dans le panneau de l'Inbox, une idée qui n'est qu'une adresse montre l'aperçu, « Déjà dans « … » » avec Ouvrir si l'adresse est déjà dans une tâche ouverte ou un projet, un champ « Nom de la tâche » prérempli par le verbe du genre de page (Essayer, Lire, Regarder) et le bouton « Tâche » (« Ajouter quand même ») qui la crée d'un clic dans « Tâches à classer » avec « Quand ? ». À côté : Projet… (menu des projets), Note, Inbox, Supprimer. « Liens » disparaît des décisions.
- **Android à reprendre** : fait dans la même étape (fiche de partage, Inbox).

### 2026-11-12 — Aperçu de chaque adresse (refonte des liens, étape 2)

- **Problème** : une adresse dans la note d'une tâche n'était qu'un lien bleu ; seul Android montrait ce qu'était la page.
- **Décision** : une carte par adresse (image, titre, description, site, et pour un dépôt GitHub « ★ étoiles · langage · dernière mise à jour ») sous la note du panneau de tâche, sous une note et sous la description d'un projet ; lue par le serveur et gardée par adresse.
- **Android à reprendre** : fait dans la même étape (statistiques GitHub, notes et projets).

### 2026-11-12 — Pages d'un projet (refonte des liens, étape 3)

- **Problème** : 0 lien rangé dans un projet ; les pages d'une recherche vivaient dans Bookmark Tagger, à côté des projets de Cadence.
- **Décision** : section « Pages » sous les tâches du projet (initiale du site, titre, site, note courte), « ⋯ » par page : Créer une tâche, Modifier, Retirer ; « ⋯ » du projet : Copier les pages en Markdown, Vérifier les pages (« Introuvable » sur la ligne, rien supprimé). Inbox › Projet… y ajoute la page.
- **Android à reprendre** : fait dans la même étape.

### 2026-11-12 — Transformer en projet, projets dormants (refonte des liens, étape 4)

- **Problème** : une tâche « Essayer : X » qui grandit (sous-tâches, liens) n'avait aucun passage vers un projet ; les projets délaissés restaient au milieu des autres.
- **Décision** : « Transformer en projet » dans le ⋯ d'une ligne de tâche et de la page de tâche (question, puis le projet s'ouvre) ; en bas de Projets, « Pas touché depuis 30 jours (N) » replié, avec « Garder » par ligne ; rien n'est archivé.
- **Android à reprendre** : fait dans la même étape.

### 2026-11-12 — Fin de la bibliothèque de liens (refonte des liens, étape 5)

- **Problème** : une bibliothèque à trier, étiqueter et revoir, que personne ne relisait ; cartes « Lien à revoir », thèmes par IA et résumés automatiques en plus.
- **Décision** : la page Liens, « Ajouter aux liens », les statuts, la revue, les thèmes et le résumé automatique disparaissent ; Tâches › filtre « Avec un lien » ; Projets › ⋯ › « Importer des favoris » (un dossier = les pages d'un projet, nouveau ou choisi) ; une recherche qui trouve une page ouvre son projet.
- **Android à reprendre** : fait dans la même étape (filtre « Avec un lien » dans le sélecteur de listes).

### 2026-11-12 — Cohérence du bureau après l'audit

- **Problème** : chaque page redessinait sa ligne de tâche, sa carte, son en-tête, son état vide et ses boutons. Une même tâche changeait d'aspect d'une page à l'autre : case carrée ou colorée, bord rouge pour toute priorité, échéance en bleu capitales, ⋯ visible au survol seulement, Markdown brut dans les notes.
- **Décision** :
  - une ligne de tâche (Aujourd'hui, listes, projets, étiquettes) et une carte (Planifier, tableaux de projet), partagées dans `frontend/components/Shared/task/` : case ronde, bord rouge pour la priorité haute seulement, échéance en pastille « Aujourd'hui / Demain / date » (ton d'alerte si elle est dépassée), note en Markdown compact sur la ligne, texte brut sur la carte ;
  - ⋯ visible sur la ligne sélectionnée ou au focus, clic droit pour le même menu, jamais au survol seul ;
  - « Agrandir » se remet à zéro à la fermeture et au changement de page ; le calendrier ouvre la fiche de tâche directement, avec des blocs en teintes pastel de la palette et la date du jour pour naviguer ;
  - une adresse seule dans l'Inbox est une ligne simple avec son icône de lien ;
  - les onglets d'un projet sont un contrôle segmenté avec compteurs ;
  - deux gabarits de page (`Shared/ui/PageShell`, plateau ou liste centrée), un `PageHeader` avec une action principale et ⋯ (étiquette, personne, domaine, objectif), un seul `EmptyState`, tailles de bouton sm / md / lg, icônes d'entité = icônes de la barre latérale ;
  - couleurs sémantiques (`primary`, `primary-container`) au lieu d'indigo en dur ;
  - calendrier d'Aujourd'hui en tiroir sous 1180 px, comme Planifier ;
  - barre du bas sur téléphone : libellés = titres des pages ;
  - « Demain » retiré de la barre latérale, Planifier le couvre.
- **Android à reprendre** : `TODO.md` › Now, ligne « reprendre les décisions du style bureau ».

### 2026-11-12 — Planifier : envoyer vers un horizon depuis Jours

- **Problème** : pour mettre une carte de la semaine prochaine ou du mois suivant, il fallait passer par Horizons ; la vue Jours ne le permettait pas.
- **Décision** : une bande fine sous les colonnes de jours (Semaine prochaine, Ce mois-ci, Mois prochain, Un jour, avec compteurs) reçoit les cartes déposées. La carte quitte son jour, la tâche prend l'horizon, son échéance ne bouge pas, une annulation rétablit les deux. Maj+W envoie la carte à Semaine prochaine, Maj+M à Ce mois-ci ; clic droit, mêmes cibles. Horizons gagne une colonne « Semaine prochaine » (`week_of = next_week`) ; cliquer une cible ouvre Horizons sur sa colonne.
- **Android à reprendre** : `TODO.md` › Now, horizon « Semaine prochaine » et envoi depuis Planifier.

### 2026-11-12 — Aujourd'hui : habitudes du jour

- **Problème** : les habitudes prévues du jour n'apparaissaient pas sur Aujourd'hui ; seule la page Habitudes les montrait. Android les a déjà dans Ma journée.
- **Décision** : une section « Habitudes · N » dans la liste du jour. Un toucher coche une habitude oui/non ou ajoute sa première valeur rapide (sinon une unité), avec annulation ; celles qui sont faites se replient et suivent « Masquer les terminées ». Une habitude avec un rappel ce jour-là est une fine marque sur le calendrier, à l'heure du rappel ; un clic ouvre l'habitude.
- **Android à reprendre** : rien de bloquant (Ma journée a les habitudes) ; vérifier que la frise de Ma journée montre aussi les rappels.

### 2026-11-12 — Réglages : panneau de la barre latérale, fond de page, client Linux

- **Problème** : dans Profil › Barre latérale, on choisissait les listes intelligentes et la barre d'icônes, mais pas les blocs du panneau ouvert (calendrier du mois, Projets, Zones, Étiquettes). La photo de fond rendait l'app illisible avec le nouveau style. Dans le client Linux, Notifications disait « ce navigateur ne prend pas en charge le push ». Le pied de la barre latérale s'arrêtait avant la barre d'icônes. Trois groupes du menu des réglages portaient le nom de leur premier onglet (Apparence › Apparence, Planification › Planification, Sécurité › Sécurité).
- **Décision** :
  - section « Panneau » : chaque bloc (Épinglés, Calendrier du mois, Listes intelligentes, Projets, Zones, Étiquettes) se masque et se déplace ; le compteur de Projets, Zones et Étiquettes est sur la même ligne (fin de « Pastilles de compteur ») ;
  - fond de page retiré (les fonds des notes restent) ;
  - dans le client Linux, une carte « Notifications de cette app » remplace celle du push du navigateur, avec son bouton Tester ;
  - pied de la barre latérale sous la barre d'icônes et le panneau ;
  - groupes renommés Interface, Organisation, Accès.
- **Android à reprendre** : rien (pas de panneau latéral ni de fond de page sur Android).

### 2026-11-12 — Réglages sans effet retirés

- **Problème** : Résumé › Options (bilan du soir, Telegram, Sonos, hebdo), la signature de Rédaction, le profil rédaction et les règles de tri de l'agent s'enregistraient mais rien ne les lisait.
- **Décision** : retirés du web, d'Android (1.19.0) et du schéma du serveur ; le serveur ignore ces clés si un ancien client les envoie encore.
- **Android à reprendre** : fait dans la même étape.

### 2026-11-12 — Barre latérale : replier les sous-projets

- **Demande** : dans Projets, replier les sous-projets dans leur projet principal.
- **Décision** : un chevron à gauche de chaque projet qui a des sous-projets les replie ou les déplie, à toute profondeur ; le choix est gardé sur l'appareil. Un sous-projet ouvert reste visible même si son parent est replié. Règle pure `foldProjectTree` (`frontend/utils/projectTree.ts`), état `hooks/useFoldedProjects.ts`.
- **Android à reprendre** : rien ; la liste des projets d'Android n'affiche pas d'arbre (les sous-projets sont dans la page du projet parent).

### 2026-11-12 — Bandeau des messages d'agents non lus

Une ligne discrète en haut de toutes les pages tant qu'un message d'agent (notification d'un plugin, `data.pluginId`) n'est pas lu : icône, titre en gras, début du message (masqué sur mobile), « +N » s'il y en a d'autres, **Ouvrir** (marque lu et ouvre `data.openPath`, la page du message dans le plugin) et **×** (marque lu). Rafraîchi par le flux live, au retour sur l'onglet et chaque minute. Code : `frontend/components/Notifications/AgentMessageBanner.tsx`, `frontend/utils/agentMessagesService.ts`. À reprendre sur Android : même bandeau en tête des écrans principaux.

### 2026-11-12 — Résumé du jour retiré, réglages d'« À trier »

- **Problème** : le résumé du matin et le bilan du soir passent aux agents Hermes (messages de la Boîte des agents) ; la page `/insights/daily-brief`, la carte d'Aujourd'hui, l'entrée « Résumé » du menu d'Aujourd'hui et Profil › Résumé n'avaient plus lieu d'être, mais ce dernier portait aussi les réglages d'« À trier ».
- **Décision** : tout le résumé quitte le web. Un onglet Profil › À trier (groupe Organisation) garde ce qui sert la file : calendriers lus et jours regardés, types d'alertes, reports avant une carte, jours de tâches terminées regardés, propositions de l'IA et leur limite par jour. Les questions d'agenda d'« À trier » et le panneau Contexte des tâches passent par `/triage/answers` et `/triage/contexts`.
- **Android à reprendre** : le résumé est déjà retiré (1.21.0) ; il reste un écran Réglages › À trier pour ces réglages (`TODO.md` › Now).

### 2026-11-13 — Boutons des plugins dans les en-têtes

- **Demande** : lancer depuis la page Plan (et plus tard d'autres pages) une action d'un agent, comme « Planifier ma semaine » avec Hermes.
- **Décision** : un plugin déclare des `actions` dans son manifeste ; Cadence dessine un bouton secondaire dans l'en-tête des pages choisies (Plan à gauche d'Affichage, Aujourd'hui, Inbox, page de projet, À trier). Un clic ouvre la page du plugin avec l'action et ce que la page montre (`docs/46-plugins.md`, « Page actions »). Rien n'apparaît sans plugin actif.
- **Android à reprendre** : fait dans la même étape (Planifier, Aujourd'hui, Inbox, projet, À trier).

### 2026-11-13 — Vrais favicons sur la pastille d'origine

- **Demande** : voir le vrai favicon (Gmail, le site d'un lien) sur la pastille d'origine d'une tâche, pas une lettre.
- **Décision** : avec une adresse d'origine, la pastille montre l'icône du site, lue par le serveur (`/api/links/favicon`, le site ne voit pas qui regarde) ; la lettre reste sans adresse ou si l'icône manque.
- **Android à reprendre** : fait dans la même étape (lignes de tâches et fiche, par Coil avec la clé).

### 2026-11-13 — Logo net et épinglés centrés dans la barre latérale

- **Demande** : le logo de la barre latérale était pixelisé (PNG de 1558 px réduit à 32 px), son texte manquait de finition, et les épinglés étaient calés à gauche.
- **Décision** : logo vectoriel tiré de la charte (`public/wordmark-dark.svg`, recadré depuis `docs/brand/wordmark-dark.svg`, Plus Jakarta Sans Bold en tracés) ; épinglés en tuiles d'un quart de largeur, centrés.
- **Android à reprendre** : rien, l'app n'a ni ce logo ni cette grille.

### 2026-11-13 — Liens visuels sur les lignes

- **Demande** : une tâche-lien n'était qu'un texte avec l'adresse brute dans les listes ; repères visuels voulus (favicon, image de la page), sans perdre l'épure.
- **Décision** : sous le titre, l'icône et le nom du site remplacent l'adresse (l'icône n'est pas répétée si la pastille d'origine la montre) ; l'image de la page au format 1,91:1 : petite en fin de ligne (listes, Aujourd'hui), en couverture en haut des cartes (Plan, colonne Inbox, tableau de projet) ; rien sans image. Pages de projet : icône du site à la place de l'initiale, image si la page en a une. Une vidéo YouTube prend l'image servie par YouTube.
- **Android à reprendre** : fait dans la même étape (`TaskRow`, donc toutes les listes, Aujourd'hui et Planifier ; pages de projet), sans couverture : la ligne Android garde la petite image en fin de ligne.

### 2026-11-13 — L'Inbox vit dans Plan

- **Problème** : la page Boîte de réception doublait la colonne Inbox de Plan ; la colonne renvoyait vers la page dès qu'on cliquait une idée.
- **Décision** : plus de page Inbox. Un clic sur une idée de la colonne ouvre son panneau de décision sur place (Tâche, Projet…, Note, Inbox, Supprimer) ; l'en-tête de la colonne porte « À trier (N) » et « Trier » (tri une à une, `/inbox?triage=1`). La colonne est toujours là (repliable), l'option « Colonne Inbox » d'Affichage disparaît. `/inbox` mène à Plan ; un partage du système ouvre la boîte de saisie préremplie. L'Inbox quitte la barre latérale, le lanceur, le rail et la barre du bas du téléphone.
- **Android à reprendre** : fait dans la même étape (onglet Boîte retiré, idées décidées depuis Planifier).

### 2026-11-13 — Fiche colorée, horizons dans la date, « À planifier »

- **Problème** : toutes les pastilles remplies de la fiche avaient la même couleur ; la date ne proposait pas les horizons ; une tâche dont la semaine ou le mois engagé était passé disparaissait de Plan.
- **Décision** : couleur par valeur (`frontend/components/Task/chipTones.ts`) : échéance dépassée `danger`, du jour `success`, horizon violet doux (PALETTE `purple`), « À replanifier » `danger` ; priorité haute `danger`, moyenne `warning`, basse bleu doux ; projet et étiquette leur couleur PALETTE ; autres : neutre rempli ; vide : gris discret. Ligne « Plus tard » dans le choix de date (horizon courant en `bg-primary`). Boîte « À planifier » sous l'Inbox de Plan, « À replanifier » encadré `danger` comme « En retard », absente quand tout est planifié.
- **Android à reprendre** : fait dans la même étape (1.25.0).


### 2026-11-13 — « Envoyer un retour » ouvre une issue GitHub

- **Problème** : le retour s'enregistrait dans la base du serveur (Admin › Retours, hérité de l'amont) ; sur une instance personnelle, il ne partait chez personne.
- **Décision** : le bouton du pied de la barre latérale ouvre une nouvelle issue sur le dépôt public de Cadence, déjà remplie (titre = première ligne, corps = message, page affichée et version) ; rien n'est envoyé avant que la personne la publie sur GitHub. Le client Linux l'ouvre dans le navigateur (`desktop/src-tauri/src/links.rs`). La page Admin › Retours reste pour les anciens retours.
- **Android à reprendre** : rien, Android n'a pas de bouton de retour.

### 2026-11-13 — « Trier mes mails » en paquet de cartes

- **Problème** : trier les mails de l'agent carte par carte dans « À trier », au milieu des autres propositions, demandait de lire chaque carte puis de chercher le bon bouton.
- **Décision** : un bouton « Trier mes mails (n) » en tête d'« À trier » ouvre un paquet plein écran, une carte à la fois ; le conseil de l'agent est le gros bouton et se fait en un geste (tâche créée, réponse ouverte dans Gmail, rendez-vous demandé à l'agent) ; Modifier la tâche, Répondre, Plus tard, Ignorer en secondaire, puis Ouvrir le mail, Discuter (plugin Hermes), Passer. La carte part avec une courte animation, « Annuler » rend la dernière décision ; fin = « Tout est trié ». Clavier : Entrée/→ conseil, ← plus tard, ↓ passer, Ctrl+Z annuler, Échap fermer (`frontend/components/Triage/MailDeck.tsx`, règles `mailDeck.ts`).
- **Android** : livré dans la même étape (`ui/triage/MailDeckScreen.kt`, règles `triage/MailDeck.kt`) : glisser à droite = conseil, à gauche = plus tard, annulation par la barre du bas.

### 2026-11-13 — « En retard » : Replanifier ▾ et « Proposer un plan »

- **Problème** : le bloc « En retard » de Plan n'avait qu'un bouton qui mettait toutes les tâches en retard à aujourd'hui ; avec 9 tâches en retard, personne n'en veut autant le même jour.
- **Décision** : le bouton devient un menu « Replanifier ▾ » : Aujourd'hui, Demain, Étaler sur 7 jours, Choisir une date… (jours passés grisés). Que des lignes de plan, jamais l'échéance ; une annulation reprend tout. « Étaler sur 7 jours » : priorité décroissante, puis échéance la plus ancienne, puis uid ; chaque tâche va au jour le moins chargé d'aujourd'hui à aujourd'hui + 6 (charge = minutes estimées des lignes du plan, 30 sans estimation), le plus tôt à égalité (`frontend/components/Upcoming/spreadOverdue.ts`, cas partagés `fixtures/plan/spread-overdue.json`). À côté, les boutons de plugin du nouveau lieu `overdue` : Hermes 2.4.0 y met « Proposer un plan », une conversation avec l'agent de planification qui propose une issue par tâche (aujourd'hui, un jour, un horizon, abandonner) avec sa raison et l'applique lui-même après accord explicite. L'en-tête du bloc passe à la ligne sur téléphone.
- **Android à reprendre** : session Android en cours (Échues de Planifier, `PlanBoard.spread`, mêmes fixtures).

### 2026-11-13 — « En retard » d'Aujourd'hui garde les échues planifiées plus tard

- **Problème** : « Étaler sur 7 jours » planifie les échues sur les jours à venir ; elles quittaient alors le retard d'Aujourd'hui, qui paraissait vide alors que 8 tâches étaient en retard.
- **Décision** : le repli « En retard · N » (fermé par défaut, absent sans retard) liste toutes les échues ; celles planifiées un autre jour portent « Prévue ven. 18 » à la place de « Aujourd'hui ». Le bandeau « En retard » de Plan ne change pas (elles y sont sur leur jour). Serveur : `overdue_planned` de `GET /api/daily-plan/day`.
- **Android** : livré dans la même étape (1.29.0) : même repli, nommé « Échues » (formulation neutre, `NoLatenessWordingTest`), au-dessus d'Aujourd'hui, `ServerPlan.apply` → `overduePlanned`, `plannedDays`.

### 2026-11-13 — Un panneau par icône du rail

- **Problème** : le panneau de la barre latérale montrait toujours la même liste (épinglés, mois, listes, projets, zones, étiquettes), quelle que soit l'icône ouverte dans le rail ; Notes et Objectifs n'avaient pas leur navigation à eux.
- **Décision** : comme la barre d'activité de VS Code, le panneau suit la section ouverte. Notes (`/notes`) : épinglés et arbre des notes avec recherche et « + » ; Objectifs (`/goals`) : la liste des objectifs ; Habitudes (`/habits`) : le lien vers les habitudes. Les autres entrées du rail gardent le panneau Tâches. Chaque panneau se règle dans Profil › Sidebar (blocs affichés, ordre), `sidebarMinimal.panels` (défauts = panneau Tâches actuel).
- **Logo** : dans l'en-tête du panneau, le logo et le mot Cadence sont centrés ; le bouton de repli reste à droite.
- **Android à reprendre** : Android n'a pas de barre latérale. L'équivalent serait la liste de l'onglet ouvert (Notes : arbre des dossiers, Objectifs : liste, Habitudes : liste) en tête de l'écran, réglable dans les réglages de l'écran d'accueil.

### 2026-11-13 — Feuille « Ta semaine » : une décision par ligne

- **Problème** : chaque ligne ne se cochait ou se décochait (accepter ou refuser) ; impossible de proposer autre chose que l'agent. Le titre était le résumé entier de l'agent, un paragraphe.
- **Décision** : en-tête calme : période en petite pastille, titre court (`headline`), sous-titre gris (`subtitle`). Chaque ligne porte à droite une puce de décision (celle de l'agent par défaut, « Lun. 16 ») ; un clic ouvre un menu compact : jours de la période en puces (« Auj. », « Sam. 14 »), « Cette semaine », « Plus tard », « Garder tel quel », « Abandonner », « Autre date… ». Une ligne changée teinte sa puce, dit « Modifié » et offre un retour à la suggestion. Les lignes se regroupent sous leur décision du moment, en glissant (aucun mouvement en mouvement réduit). Pied : « Ignorer » discret, « Répondre », « Appliquer (N) » (N = décisions autres que « Garder tel quel »). Clavier : flèches entre lignes, Entrée ouvre le menu, chiffres = jour. Nom de l'objectif (sinon du domaine) en petite étiquette, raison de l'agent en petit gris.
- **Android** : livré dans la même étape par un autre agent (section Clients › Android de `docs/47-proposals.md`) ; mêmes groupes et même corps d'`apply`. Écart à vérifier : ordre des groupes (web : jours, semaine, plus tard, abandon, tel quel).

### 2026-11-13 — Remarques par tâche dans « Ta semaine »

- **Décision** : une remarque d'une ligne (500 caractères) se rédige sous la ligne, depuis un bouton « Remarque ». La ligne est alors mise de côté (« À revoir », sans décision appliquée) et le pied devient « Envoyer » avec « N appliquées · M renvoyées » : l'agent reprend ces tâches. Vérif Android à faire (même geste, même libellé).

### 2026-11-13 — Menus de date et de puce de la fiche : tenir dans l'écran

- **Problème** : quand la puce de la fiche était basse, le menu de date (écrire une date, Aujourd'hui… Plus tard) ne montait pas et ses dernières lignes sortaient de l'écran. **Décision** : tous les menus de puce (`ChipPopover`) se placent à l'intérieur de la fenêtre, en bas ou en haut selon la place, défilent quand la place manque des deux côtés, et restent à 8 px du bord. Android : rien à reprendre (menus natifs).

### 2026-11-13 — Panneaux Objectifs et Habitudes de la barre latérale

- **Problème** : le panneau Habitudes ne montrait qu'un lien alors que des habitudes existaient ; le panneau Objectifs s'ouvrait replié ; tous deux paraissaient pauvres à côté du panneau Tâches.
- **Décision** : même facture que le panneau Tâches (lignes de 34 px, en-têtes de groupe en petites capitales avec leur nombre, survol, sélection, anneau de focus). Objectifs : groupes de la page (« Actif » ouvert par défaut, résultats clés en retrait sous leur objectif ; « En pause, atteints ou abandonnés » et les trois groupes de la liste de vie repliés), chaque ligne avec une fine barre de progression et la date cible à droite (couleur d'avertissement une fois passée). Habitudes : les habitudes du jour dans les groupes de la page (plage horaire après le nom), « N sur M faits pour l'instant » sous le titre, jauge à facettes à la couleur de l'habitude, quantité (« 1 / 3 »), série (flamme) ; une habitude oui/non a une case ronde qui note aujourd'hui (Annuler dans le toast). Le titre ouvre la page, « + » crée ; état vide avec « Nouvelle habitude » / « Nouvel objectif ». Une case cochée dans le panneau met aussi à jour la page des habitudes et celle de l'habitude.
- **Android à reprendre** : pas de barre latérale ; si l'onglet Habitudes ou Objectifs gagne une liste compacte, reprendre les mêmes groupes, l'ordre (Actifs ouverts, le reste replié) et la case qui note aujourd'hui pour une habitude oui/non.

### 2026-11-13 — Page « Carrière » (web)

- **Problème** : les relances, offres et tâches que l'agent prépare chaque matin n'avaient pas de page sur le web.
- **Décision** : une page `/career` (icône mallette sur le rail) : « Carrière » et « mis à jour à 9 h 15 », la phrase de l'agent, 3 ou 4 tuiles de chiffres, puis « Relances » (« Ouvrir le brouillon », « Créer la tâche », « Fait », « Plus tard »), « Offres à décider » en cartes (« Postuler » seul bouton plein, « Passer », « Plus tard », « Remarque » sur une ligne envoyée avec la décision) et « Tâches proposées » (« Ajouter », « Passer »). Chaque toucher applique sa décision tout de suite ; l'élément rejoint « Décidé (N) », replié, avec un libellé d'état et sans annulation. Vide : « Rien de neuf aujourd'hui ». La notification d'une proposition carrière ouvre la page.
- **Changement (même jour)** : un toucher ne décide plus rien ; il choisit (anneau, « choisi : Postuler ») et « Valider (N) » envoie tous les choix en un appel, « Effacer » les retire. Garder ce modèle côté Android : choix en attente, un seul envoi, « Décidé » après succès.
- **Android à reprendre** : l'écran Carrière de Bilan a déjà les mêmes sections ; vérifier les mêmes libellés d'état dans « Décidé », la remarque envoyée avec le choix validé de la carte, et « Postuler » comme seul bouton plein.

### 2026-11-13 — « Trier mes mails » v2 : une rangée de choix, le mail lisible

- **Problème** : le paquet ne proposait qu'un gros bouton de conseil et une rangée de boutons secondaires toujours identiques ; pour décider il fallait souvent ouvrir Gmail, et on ne pouvait ni demander un brouillon, ni archiver seul, ni répondre à l'agent.
- **Décision** : progression « 4 / 17 » avec une barre fine ; carte : expéditeur · date, objet, résumé, extrait du mail lisible sur la carte (replié sous « Lire le mail » s'il est long), « Ouvrir dans Gmail », puis le brouillon cité. Une seule rangée de 2 à 5 grands boutons dans l'ordre des `options` de l'agent (icônes : envoi, case, agenda, horloge, archive, croix ; chiffre 1–5 en coin), le conseil encadré et teinté, sans phrase « Conseil : … ». En dessous, discrets : « Répondre par un mot » (champ sur place, décision `note`, « Renvoyé au Trieur »), « Discuter », « Passer », « Annuler ». Erreur de la dernière action en tête de carte. Clavier : Entrée/→ conseil, 1–5 choisir, ← plus tard, ↓ passer, Ctrl/⌘+Z annuler (`frontend/components/Triage/MailDeck.tsx`, règles `deckButtons` dans `mailDeck.ts`, `docs/43-mail-triage.md`).
- **Android** : livré dans la même journée par une autre session (1.31.0, `docs/43-mail-triage.md` › Android deck v2) ; à comparer : sans `recommended`, le web n'encadre aucun bouton et Entrée ne fait rien.

### 2026-11-13 — Questions de la semaine : un choix se garde, « Envoyer » l'envoie

- **Problème** : cliquer un choix de question relançait toute la proposition par l'IA, avant même qu'on ait fini de décider.
- **Décision** : un choix ne fait que se sélectionner (changeable, un second clic le retire) ; le pied compte les réponses et « Envoyer » les porte avec les décisions et remarques (`answers` de `POST …/send`, `docs/47-proposals.md` › Send with answers). « Répondre » en texte libre reste la seule relance par l'IA.
- **Android** : déjà aligné (1.32.0) ; vérif sur le téléphone à faire.

### 2026-11-13 — Week-end (proposition d'agent, web)

- **Problème** : la météo du week-end et les sorties proposées par l'agent famille n'avaient pas de feuille sur le web ; une sortie ne pouvait pas être mise à l'agenda depuis Cadence.
- **Décision** : la notification (ou `?proposal=<uid>`) ouvre la feuille « Week-end » (`frontend/components/Weekend/WeekendSheet.tsx`, règles pures `weekendModel.ts`) : titre et phrase de l'agent, deux tuiles de jour (icône, `min° · max°`), un bloc par créneau dans l'ordre (« Samedi matin », météo à droite), trois puces « Mettre à l’agenda », « Autre idée », « Ignorer » plus « Remarque » ; la recommandation de l'agent est présélectionnée ; un créneau occupé n'a pas de puce ; « Plus beau ailleurs » seulement s'il y a des lieux. Les choix restent locaux jusqu'à « Valider », qui envoie un seul appel. Pied : compte des choix et « Valider ».
- **Icônes** : Heroicons n'a pas de pictogrammes pluie ou neige ; ils sont approchés (averse → nuage avec flèche, neige → étincelles, brouillard → lignes) et le mot de la météo reste affiché.
- **Android à reprendre** : même feuille, mêmes libellés d'état (« Ajout en cours », « Ajouté à l’agenda », « Pas ajouté »), même présélection, puce « Mettre à l’agenda » seule pleine quand elle est choisie.

### 2026-11-13 — Barre du bas et panneau de la barre latérale sur tablette et téléphone

- **Problème** : entre 640 et 767 px, la barre du bas (fixe, à 16 px du bord) passait sous le rail de la barre latérale ; et sous 1024 px, changer de page refermait le panneau ouvert (Notes, Objectifs, Habitudes).
- **Décision** : la barre commence après le rail (ou après le panneau ouvert, `cdm-bar--sidebar-open`) jusqu'à `md` ; la fermeture au changement de page ne vaut qu'en tiroir (sous 640 px, `isSidebarDrawer()` dans `frontend/utils/sidebarWidth.ts`), à partir de 640 px le panneau reste ouvert.
- **Android à reprendre** : rien (la barre Android ne partage pas l'écran avec un rail).

### 2026-11-13 — « Ta semaine » v2 : sections, bande des jours, choix de jour en ligne

- **Décision** : toutes les tâches des faits sont là, une sans changement sur « Garder tel quel ». Trois sections : Échues (retard « hier » ou « N j », en orange), Par jour, Plus loin. Sous le sous-titre, une bande des sept jours (charge, « Occupé » si un événement sur la journée, barre orange quand c'est plein). Le menu de la ligne devient un choix en ligne : le jour choisi montre ce qui y est prévu (tâches, agenda, heures de travail), puis les jours avec leur charge, puis les horizons.
- **Android à reprendre** : mêmes sections et même bande des jours ; le détail du jour vient de `days` (serveur, Ta semaine), absent sur un ancien serveur (charges seules).

### 2026-11-14 — Client Linux : plus de barre de titre système

- **Décision** : dans le client Linux (`CadenceDesktop/`), la barre du haut de Cadence sert de barre de titre : Réduire, Agrandir et Fermer à droite après l'avatar, glisser et double-clic sur ses vides et sur la rangée du logo (`Desktop/WindowControls.tsx`, `desktop/src-tauri/src/titlebar.rs`).
- **Android à reprendre** : rien, propre au bureau Linux.

## Tri des mails : tâche avec horizon, Supprimer (2026-11-15)

- **Problème** : le paquet ne laissait pas choisir un moment pour la tâche (seule l'échéance de l'agent) et ne permettait pas de supprimer un mail.
- **Décision** : l'agent peut préremplir un horizon (`suggestion.horizon`) à défaut de jour ; « Modifier la tâche » (toujours là) ouvre nom + date + cinq puces d'horizon (le jour efface l'horizon et inversement) ; « Supprimer » (décision `trash`, corbeille Gmail faite par Hermes) en bouton du paquet si l'agent l'offre, sinon discret à côté de « Passer », et sur la carte d'« À trier ». Détail : `docs/43-mail-triage.md`. Android : même jour (`MailTaskSheet`, `MailDecision.TRASH`).


## Fiche de tâche : Supprimer (2026-11-15)

- **Problème** : la fiche flottante (`TaskPane`), seule vue d'une tâche en mode épuré, n'offrait aucun moyen de supprimer la tâche.
- **Décision** : corbeille dans l'en-tête de la fiche, à côté de Fermer : la fiche se ferme, la ligne disparaît et le toast propose Annuler (6 s) ; une tâche récurrente demande la portée ; absente pour une tâche suivie par un `TODO.md`. Android : suppression déjà présente.

## Événements d'agenda : texte lisible, modifier et supprimer partout (2026-11-15)

- **Problème** : sur Aujourd'hui et Planifier, un clic sur un événement Google ouvrait une carte en lecture seule, description en HTML brut (`<p>…</p>`) ; seule la page Agenda permettait de le modifier.
- **Décision** : un seul composant `Calendar/CalendarEventDetail.tsx` pour les trois pages : éditeur (Enregistrer, Supprimer en deux clics) pour un agenda Google en deux sens, carte en lecture seule sinon ; la description s'affiche et s'édite en texte (`eventDescription.ts`), et n'est renvoyée à Google que si elle a changé. Android : description déjà en texte, modification par l'app Agenda du téléphone.

## Tri des mails : relever maintenant, archiver le bruit d'un coup (2026-11-15)

- **Problème** : les cartes Mail n'arrivaient qu'avec le job de 6 h 30 ; et le paquet faisait passer une à une les newsletters que l'agent conseillait déjà d'archiver.
- **Décision** : bouton « Relever les mails » (action `run` du plugin Hermes) dans l'en-tête d'« À trier » et en fin de paquet : le job tourne tout de suite, un message dit ce qui se passe ; à l'ouverture du paquet, dès deux mails conseillés « Archiver », un écran « N mails à archiver » avec une case cochée par mail, « Archiver les N » et « Les voir un par un ». « Relancer le Point emploi » dans l'en-tête de Carrière. Les boutons `run` sont désactivés pendant l'appel et jamais mis en file hors ligne.
- **Android** : même comportement dans la même étape (Triage, fin du paquet, Carrière).

## Paquet « Décider » et tri des mails v3 (2026-11-15)

- **Problème** : chaque job d'agent qui demandait un choix (abonnements, mises à jour, famille, finances, mémoire) parlait dans un message ou sur Telegram ; et le tri des mails demandait encore des gestes répétés pour les mêmes expéditeurs.
- **Décision** : un seul paquet « Décider (N) » dans « À trier », construit comme « Trier mes mails » (conseil encadré, bouton danger en rouge, raison en petit, « Répondre par un mot », « Plus tard », « Passer », « Annuler », touches 1–5, Entrée, flèches) ; « Toujours archiver cet expéditeur » sur les cartes Mail, règles dans Profil › À trier ; état « relevé à 9 h 12 » / « en cours… » à côté de « Relever les mails » ; les cartes d'« À trier » montrent les mêmes choix que le paquet ; le paquet Mail met les rendez-vous et les réponses en tête.
- **Android** : même comportement dans la même étape (1.40.0).

## Terminer une tâche ferme sa fiche (2026-11-19)

- **Problème** : cocher la case d'une tâche dans sa fiche (ou passer son statut à Terminée) laissait la fiche ouverte sur une tâche finie.
- **Décision** : la fiche flottante et le panneau de tâche se ferment dès que la complétion est enregistrée ; rouvrir une tâche terminée les laisse ouverts. Une tâche récurrente revient « non commencée » avec sa prochaine échéance : c'est le geste de terminer qui ferme, pas le statut renvoyé.
- **Android** : la fiche se fermait déjà à la case (`TaskDetailSheet.kt`).

## Plan : colonne Boîte de réception redimensionnable (2026-11-19)

- **Problème** : la colonne Boîte de réception / « À planifier » faisait 260 px fixes ; les titres longs s'y coupaient sur quatre lignes.
- **Décision** : poignée à droite de la colonne, comme celle du calendrier (glisser, flèches, Début / Fin, double clic pour revenir à 260 px), de 220 à 560 px sans retirer au tableau ses deux jours ni, s'il est à côté, le calendrier le plus étroit ; largeur gardée par navigateur.
- **Android** : sans objet, Planifier tient en une colonne.

## Plan : En retard en une ligne, Replanifier par urgence, jours vides discrets (2026-11-19)

- **Problème** : la bande « En retard » prenait un quart de l'écran avant la semaine ; « Replanifier ▾ » proposait d'abord de tout mettre aujourd'hui ; chaque jour vide affichait « Rien de prévu. » en gras et « 0  0 min / 10 h » ; des aides restaient affichées pour toujours.
- **Décision** : bande repliée en une ligne par défaut (« En retard (N) », une aide courte, les boutons) ; bouton partagé : « Replanifier » répartit (priorité haute aujourd'hui ou demain, moyenne sous 4 jours, le reste sous 7, jamais avant la date de début ou de report, jour le moins chargé), « ▾ » garde Aujourd'hui, Demain, Choisir une date ; le toast dit jusqu'à quel jour. Jour vide sans texte, en-tête sans zéro (nombre, charge et barre seulement s'il y a des cartes). Aides de la Boîte et des horizons en infobulles.
- **Android** : la règle de répartition est la même (`PlanBoard.spread`, cas partagés), donc « Étaler sur 7 jours » des Échues l'applique déjà ; le reste de l'écran non (décision du 2026-11-19, `docs/fork/DECISIONS.md`).

## Plan : colonne de gauche en une seule liste, en-tête plus clair (2026-11-19)

- **Problème** : la Boîte de réception défilait dans une petite zone et « À planifier » dans une autre en dessous ; « Aujourd'hui » paraissait désactivé ; l'icône seule du calendrier ne disait rien.
- **Décision** : la colonne de gauche défile d'un seul bloc, en-têtes collants (Boîte, puis « À planifier ») ; « Aujourd'hui » toujours actif (ramène la colonne du jour) ; « Calendrier » écrit à côté de l'icône, enfoncé quand il est ouvert.
- **Android** : sans objet pour la colonne (une seule liste déjà) ; l'en-tête de Planifier n'a pas ces boutons.

## Plan : sélection multiple, N, charge de la semaine, calendrier à côté à 1500 px (2026-11-19)

- **Problème** : on déplaçait les cartes une par une ; les raccourcis du tableau n'étaient connus que des lecteurs d'écran ; rien ne disait si la semaine était pleine ; à 1500 px, le calendrier passait en tiroir.
- **Décision** : Ctrl, Cmd ou Maj + clic sélectionne plusieurs cartes ; barre « Sélection : N » (Aujourd'hui, Demain, Semaine prochaine, Ce mois-ci, ✕) ; glisser une carte sélectionnée ou t, Maj+T, Maj+←/→, Maj+W, Maj+M déplacent toute la sélection, une seule annulation. N ouvre l'ajout dans la Boîte. Les touches du tableau sont dans l'aide `?` (« Sur la page Planifier »). La bande des horizons commence par « Cette semaine 6 h 30 / 35 h ». Le calendrier reste à côté tant que le tableau garde la Boîte, un jour et demi et le calendrier le plus étroit.
- **Android** : non, l'écran est trop petit pour s'en servir (décision du 2026-11-19, `docs/fork/DECISIONS.md`).

## « Planifier ma semaine » sur le tableau, plus de modale (2026-11-19)

- **Problème** : la proposition de semaine arrivait dans une modale étroite, pleine de texte, sans voir l'effet sur la semaine ni l'agenda ; on ne lui faisait pas confiance.
- **Décision** : la proposition s'affiche sur Planifier même. Bandeau violet « Proposition de l'IA » (titre, questions, effet, « Appliquer »). Carte violette là où l'IA envoie une tâche (d'où elle vient, durée, raison séparée par un trait), trace en pointillés là où elle est ; le survol encadre les deux sans changer de taille. Événements de l'agenda dans chaque jour, charge avant → après. À gauche : Cette semaine, Semaine prochaine, Ce mois-ci (puis ce qui bouge dans Le mois prochain et Plus tard). Clic sur une carte : Voir la tâche, Refuser, Faite, Abandonner, un jour, un horizon ; glisser aussi. Rien n'est écrit avant « Appliquer ». L'agent n'est jamais nommé : « IA ».
- **Suite (même jour)** : 3ᵉ onglet « Planifié par l'IA » à côté de Jours et Horizons, visible seulement quand une semaine est prête et qu'un agent écoute (plugin désactivé : rien de l'IA n'apparaît) ; halo doux autour de la paire survolée ; listes de gauche repliables ; menus qui restent dans l'écran ; le serveur déplace vraiment la ligne de plan (plus de tâche planifiée deux fois).
- **Android** : non, l'écran est trop petit pour s'en servir (décision du 2026-11-19, `docs/fork/DECISIONS.md`) ; la feuille actuelle reste, sans bouton quand aucun agent n'écoute (`TODO.md` › Now).

## Plan : « En retard » en haut de la colonne de gauche (2026-11-19)

- **Problème** : la bande « En retard » au-dessus des jours repoussait la semaine vers le bas.
- **Décision** : « En retard » est la première section de la colonne de gauche, au-dessus de la Boîte de réception : tout ce qui n'a pas de jour est à gauche, les jours gardent toute la hauteur. Cartes l'une sous l'autre, repliée en une ligne (« En retard (N) », « Replanifier ▾ »), l'aide est dans l'infobulle du bouton.
- **Android** : Échues est déjà une section de la liste de Planifier.

## Plan : une seule colonne de gauche, dans l'ordre du temps (2026-11-19)

- **Problème** : les horizons apparaissaient trois fois (bande du bas, « À planifier » à gauche, page Horizons) ; Cette semaine et Ce mois-ci en double ; la bande du bas ne faisait que recevoir des cartes et ouvrir Horizons.
- **Décision** : la colonne de gauche liste tout ce qui n'a pas de jour : En retard, À replanifier (s'il y en a), Boîte de réception, Cette semaine (avec la charge « 2 h / 40 h »), Semaine prochaine, Ce mois-ci, Le mois prochain, Un jour. Chaque section se replie (Un jour replié au départ), reçoit des cartes et en donne aux jours. Une tâche déjà sur un jour du tableau n'y est pas répétée. Plus de bande du bas ; la Boîte ne se réduit plus en barre dans Jours.
- **Android** : Planifier est déjà une liste à sections (Inbox, Échues, jours, horizons) ; rien à reprendre.

## Plan : tâches repoussées et calendrier fusionné (2026-11-19)

- **Problème** : rien ne montrait les tâches repoussées encore et encore ; l'agenda ne se voyait que dans le calendrier de droite.
- **Décision** : section « Repoussées » à gauche (3 reports ou plus en 30 jours, la règle de la revue), menu Voir / Aujourd'hui / Découper / Plus tard / Faite / Abandonner / Garder ; badge « ↻ 4× » sur leurs cartes. Bouton « Calendrier fusionné » : les événements dans chaque colonne de jour, calendrier de droite masqué.
- **Android** : non, l'écran est trop petit pour s'en servir (décision du 2026-11-19, `docs/fork/DECISIONS.md`), sauf le badge « ↻ N× » (`TODO.md` › Now).

## Plan : « → sam. » pour poser une tâche sur le premier jour libre (2026-11-19)

- **Problème** : planifier une tâche de la Boîte ou de « Cette semaine » demandait de chercher soi-même un jour qui avait encore la place.
- **Décision** : petit bouton « → sam. 21 » sur ces cartes : le premier jour, depuis aujourd'hui, dont le temps libre (heures du jour moins le plan ; aujourd'hui, ce qui reste) contient la durée de la tâche (30 min sans estimation). Un clic la pose ; annulable. Règle pure `firstFreeDay.ts`, sans IA.
- **Étendu** : aussi sur « Semaine prochaine » (premier jour libre à partir de son lundi) et « Ce mois-ci » ; pas sur « Mois prochain » ni « Un jour ».
- **Android** : non, l'écran est trop petit pour s'en servir (décision du 2026-11-19, `docs/fork/DECISIONS.md`).

## Fiche de tâche : « Discuter avec l'IA » (2026-11-19)

- **Problème** : parler d'une tâche à l'IA demandait d'ouvrir la page Agents et de recopier la tâche.
- **Décision** : icône de bulle dans l'en-tête de la fiche, seulement quand le plugin de l'IA tourne ; elle ouvre la conversation sur cette tâche (`?view=chat&about=<uid>`), la page du plugin lit la tâche et lance l'échange. Rouvrir la même tâche reprend la conversation.
- **Android** : à reprendre dans la fiche de tâche (`TODO.md` › Now).

## Plan : calendrier fusionné dans l'ordre de l'heure (2026-11-19)

- **Problème** : les événements s'empilaient en haut du jour, au-dessus de toutes les tâches ; une tâche à 13 h 45 paraissait après un événement de 15 h.
- **Décision** : journée entière d'abord, puis chaque événement avant la première tâche plus tardive (créneau, sinon heure d'échéance) ou sans heure (`dayAgenda.ts`). Tâches groupées ou triées autrement que par l'heure : événements en haut.
- **Android** : non, Plan du bureau web seul (décision du 2026-11-19).

## Fiche de tâche en colonne, du côté opposé au clic (2026-11-19)

- **Problème** : la fiche flottante du bas cachait la moitié de la page et parfois la tâche cliquée.
- **Décision** : à partir de 1280 px, un tiers de la fenêtre, du côté opposé au clic (`paneSideFor`, `TaskPane.tsx`) ; en dessous, la fiche du bas ; téléphone, plein écran.
- **Android** : sans objet (fiche plein écran).

## Aujourd'hui : les retards sont des lignes de tâche (2026-11-19)

- **Problème** : les tâches en retard d'Aujourd'hui étaient de simples lignes de texte, sans case ni glisser.
- **Décision** : mêmes lignes que la journée (case, glisser vers la liste ou le calendrier, menu avec « Aujourd'hui ») ; une tâche posée sur la journée quitte la liste des retards.
- **Android** : la feuille « Replanifier » des Échues couvre déjà ces actions.

## Liens des tâches : adresse en nom, site cliquable, lien dans la fiche (2026-11-19)

- **Problème** : une tâche dont le nom était une adresse s'affichait brute, sans icône ni image ; le site d'une tâche-lien et l'adresse dans la fiche n'étaient pas cliquables.
- **Décision** : adresse en nom = lien (titre de la page, sinon hôte et chemin) ; la ligne du site ouvre la page dans un nouvel onglet sans ouvrir la tâche ; « github.com ↗ » dans l'en-tête de la fiche.
- **Android** : à vérifier : `links/TaskLinks.kt` ne lit que la note (`TODO.md` › Now).

## Événements d'agenda : fiche en lecture, « Modifier » à la demande (2026-11-19)

- **Problème** : un clic sur un événement Google modifiable ouvrait tout de suite l'éditeur ; la fiche en lecture avait un style à part (gris et bleu codés en dur) ; les événements du calendrier fusionné du Plan ne s'ouvraient pas.
- **Décision** : un clic montre toujours la fiche en lecture (titre, jour et heure, agenda, lieu, description), aux couleurs de l'app, avec « Modifier » pour un agenda Google en écriture et « Ouvrir dans Google Agenda » ; les événements fusionnés du Plan l'ouvrent aussi.
- **Android** : sans objet (l'Agenda Android ouvre l'app d'agenda).

## Replanification des retards par l'IA : bouton et passage du matin (2026-11-19)

- **Problème** : replanifier les tâches en retard avec l'IA demandait de passer par « Planifier ma semaine » à la main, et rien ne préparait ce plan le matin avant l'ouverture de l'app.
- **Décision** : bouton « Replanifier avec l'IA » (`ProposalButton` `kind="week"`) à côté du bouton « Replanifier » de la bande « En retard » du Plan (masqué sans agent), qui lance une proposition de semaine et ouvre l'aperçu sur le Plan ; passage planifié du matin (`morning_replan` toutes les 15 min, défaut `06:30`, réglable dans Profil › Planification quand un agent écoute) qui lance au plus une proposition par jour quand des retards existent, avec notification « N retards replacés, à valider ».
- **Android** : hors périmètre de cette étape (la notification « N retards replacés, à valider » arrive déjà via `sources: ['desktop', 'mobile']`).

## Cloche : seulement ce qui attend encore (2026-11-19)

- **Problème** : la cloche et l'écran Notifications gardaient les notifications lues et celles déjà traitées sur l'autre client (« 3 mails à trier » après le tri).
- **Décision** : non lues seulement (`includeRead=false`) ; une lue quitte la liste ; le serveur passe en lues celles dont le travail est fait (`backend/modules/notifications/settle.js`) ; plus de fond « non lu », devenu sans objet.
- **Android** : livré dans 1.42.2.

### 2026-11-20 : échéance repoussée, la tâche quitte la journée

- **Problème** : une tâche repoussée au 18 décembre depuis la fiche restait sur la journée du jour.
- **Décision** : une tâche simple quitte les plans d'avant sa nouvelle échéance (serveur, tous les clients) ; pour une récurrente, la question « cette occurrence ou la série » propose « Retirer aussi de ma journée », cochée.
- **Android** : les tâches simples suivent déjà par le serveur ; la case des récurrentes est dans `TODO.md`.

### 2026-11-20 : alerte de synchronisation Google

- **Décision** : une synchro Google en échec pose une alerte rouge dans la cloche, une seule tant que ça échoue, retirée par le serveur dès que ça remarche ; le clic ouvre Profil › Calendriers sans la marquer lue.
- **Android** : rien à coder, l'alerte arrive par le flux (`sources` `mobile`), groupée sous « Agenda Google » ; la reconnexion reste sur le web.

### 2026-11-26 : historique d'une tâche

- **Décision** : bouton discret « Historique » en bas de la fiche, fermé par défaut ; chaque ligne dit quoi, l'heure exacte et qui (app, appareil, IA, suggestion IA acceptée), pour comprendre d'où vient une tâche inattendue.
- **Android** : fait (`ui/TaskHistorySection.kt`), lecture en ligne de `GET /api/task/:uid/timeline`.

### 2026-11-26 : fiche de tâche remise en ordre

- **Décision** : la fiche se lit de haut en bas comme une tâche se pense. Titre, chips, puis juste dessous « En vue / Cette semaine / Plus tard » et les reports (ils parlent du moment, comme la date) ; description ; sous-tâches avec « Découper en étapes » sur la ligne d'ajout ; pièces jointes et commentaires seulement s'il y en a ; en bas une seule barre discrète « Joindre · Commenter · Historique » au lieu de trois boutons empilés ; l'historique s'ouvre sous la barre. « Planifiée … » disparaît quand il répète l'échéance ; « Agrandir » devient une icône.
- **Android** : à reporter dans la fiche (`TaskDetailSheet`) : même ordre, mêmes regroupements.

### 2026-11-26 : tableau des sous-projets plus lisible

- **Décision** : dans le tableau d'un projet parent, le texte passe à 14 px (tâches) et 12 px (étiquettes), les colonnes à 320 px ; chaque colonne défile seule sous son en-tête, pour que la barre de défilement horizontale reste à l'écran. L'« État actuel » montre la prochaine action sur trois lignes, puis la branche seule et l'état de l'arbre avec une pastille (verte si propre, ambre sinon). Bouton « Actualiser les TODO.md » dans la barre du tableau : relit les fichiers de tous les sous-projets, puis recharge les colonnes.
- **Android** : fait (`SubProjectBoardView`, règles pures `SubProjectBoard.kt`) : vue « Tableau » d'un projet parent, colonnes par sous-projet en cours, « → prochaine action » sur deux lignes, pastille de santé et « Bloqué » / « Périmé · il y a N j » seulement s'il y a lieu, sections du fichier avec repli après 8 cartes, case ronde et fiche de tâche ; « Actualiser les TODO.md » dans le menu de la page, pour le propriétaire seulement. Branche et arbre ne sont pas montrés (ils restent dans l'infobulle sur le web).
- **Repris du marché** (Linear, GitHub Projects, guides de suivi multi-projets) : pastille de santé à côté du nom de chaque sous-projet (rouge bloqué, grise périmé, verte à jour), « Périmé · il y a … » quand l'État actuel n'a pas bougé depuis 14 jours (réglable dans Display, 0 pour couper) ; dans chaque colonne les tâches suivent les sections du fichier (Now, Next, Ideas, puis les autres), et une section se replie après 8 cartes (« Afficher les N autres »).
- **Non repris** : couloirs horizontaux et couvertures de cartes (trop chargés pour un tableau personnel) ; l'ordre des tâches dans une section suit l'ordre du fichier depuis le 2026-11-26 (`tasks.source_position`, relu à chaque import ; les tâches propres à Cadence viennent après). **Android** : repris, `tasks.sourcePosition` (Room v28) trie les cartes dans une section.

### 2026-11-26 : tableau des sous-projets allégé

- **Décision** : deux vues au lieu de quatre, « Tâches par projet » (une colonne par sous-projet en cours, colonnes sans tâche masquées) et « Projets » (les sous-projets en cartes par statut, sans limite WIP, « En pause » visible) ; les tableaux déjà enregistrés passent aux deux vues et gardent les vues créées à la main. Le type de vue et « 7 derniers jours » descendent dans Affichage ; un filtre 7 j actif reste visible dans la barre, un clic l'enlève.
- **Décision** : dans une colonne, l'État actuel se réduit à la prochaine action (deux lignes), avec « Bloqué » ou « Périmé » seulement s'il y a lieu ; branche, arbre et âge sont dans l'infobulle et le tiroir. La pastille de santé n'apparaît que pour un projet bloqué ou périmé. Les tâches ont le rond de coche de Cadence, tous les statuts sont traduits.
- **Décision** : la bannière du projet se retire sur l'onglet Tableau, les colonnes font 250 px (cinq visibles au lieu de quatre) et changer de vue garde la position de défilement.
- **Android** : repris dans le tableau des sous-projets (même état actuel court, même pastille de santé, mêmes sections) ; pas de colonnes sans tâche ni de couloirs.


### 2026-11-26 : projet et tags sur les tâches à choisir (Aujourd'hui)
- **Décision** : les lignes « Demain » et « Suggestions » de la page Aujourd'hui montrent le projet et les deux premiers tags en puces (même puce que les lignes de la journée), avant la date et « Ajouter » : on sait d'où vient la suggestion sans l'ouvrir.
- **Android** : déjà fait, « Demain » et « Suggérées » passent par `taskRows` sans ligne calme, qui montre projet et tags (`TodayTab.kt`).

### 2026-11-26 : « Aujourd'hui » reste dans la barre de la journée

- **Décision** : dans l'en-tête de la vue du jour, le bouton « Aujourd'hui » est toujours affiché à côté des flèches, grisé quand on est déjà sur aujourd'hui. Avant il n'apparaissait qu'ailleurs, et la barre sautait à chaque changement de jour.
- **Android** : à vérifier sur l'en-tête d'Aujourd'hui ; même règle si un retour à aujourd'hui y apparaît et disparaît.

### 2026-11-26 : tableau des sous-projets, cartes cliquables et défilement

- **Décision** : dans la vue « Projets », toute la carte ouvre le tiroir des tâches (plus seulement l'icône œil), le tiroir montre d'abord les tâches en cours, et le compteur est libellé (« 28 ouvertes »). Un chiffre nu ou une icône seule ne disent pas ce qu'ils ouvrent.
- **Décision** : le tableau prend la hauteur restante de la fenêtre, pour que sa barre de défilement horizontale soit toujours à l'écran.
- **Correctif** : le glisser des cartes renseigne `dataTransfer`, sans quoi Firefox ne démarre aucun glissement.
- **Android** : la vue « Projets » n'existe pas encore sur Android (entrée dans `TODO.md`) ; à sa création, carte entière cliquable et compteur libellé.


### 2026-11-26 : le tableau n'oublie plus les sous-projets prévus

- **Décision** : la vue « Tâches par projet » montre aussi les sous-projets « Prévu » et « Non commencé » (colonnes sans tâche toujours masquées). Avant, seul « En cours » y figurait et un sous-projet prévu avec des tâches ouvertes disparaissait sans un mot. Les vues par défaut sont nommées depuis les traductions, les vues créées gardent leur nom.
- **Android** : pas de tableau pour l'instant ; si une vue par sous-projet y est ajoutée, ne pas masquer en silence les projets prévus.

### 2026-11-26 : fiche, rail et barre latérale sous 1280 px

- **Décision** : fermer la fiche rend le focus à la ligne de la tâche qui l'a ouverte, même quand un clic souris ou j/k a laissé le focus sur la page (sinon on repart du haut de la tabulation). Le titre de la fiche passe à la ligne et la boîte grandit, Entrée valide toujours, Maj+Entrée n'ajoute pas de saut de ligne. Une ligne survolée reste sous la fiche.
- **Décision** : le rail d'icônes garde le même ordre sur toutes les pages (Aujourd'hui et Zones restent sur le rail même quand le panneau les liste, la page courante est seulement surlignée).
- **Décision** : sous 1280 px la barre latérale démarre en rail ; un choix explicite (ouvrir ou replier, sur une fenêtre d'au moins 640 px) l'emporte sur la largeur et est retenu (`localStorage` `sidebarOpen`). Sous 640 px, le tiroir qui se referme à la navigation n'est pas un choix.
- **Android** : rien à reprendre (pas de rail ni de fiche flottante) ; garder un ordre fixe pour la barre de navigation basse.

### 2026-11-26 : lots D et E de l'audit (Aujourd'hui, Planifier, calendrier, habitudes, feuille de route)

- **Décision** : Aujourd'hui n'annonce plus « Rien de prévu » ni « 0 à faire » avant la première réponse du serveur, et l'état vide ne renvoie aux suggestions que s'il y en a. **Android** : à vérifier (`TodayTab.kt`, texte vide pendant le chargement).
- **Décision** : une seule puce horaire par ligne d'Aujourd'hui : un créneau manqué dit « Manquée à 09:30 » (et remplace durée et échéance), l'échéance horaire n'apparaît que si elle diffère du début du créneau. **Android** : à vérifier sur les lignes de la journée.
- **Décision** : une carte de Planifier montre une seule puce, le projet, sinon la première étiquette. **Android** : pas de cartes en colonnes, rien à reprendre.
- **Décision** : dans la vue Mois, au-delà de trois entrées une case en montre deux et un « +N » cliquable qui liste les autres ; les tâches passent avant les habitudes. **Android** : à vérifier (`AgendaMonthAndList.kt`, vue mois).
- **Décision** : une habitude qui demande plusieurs séances par période se remplit des séances faites et dit « 2 sur 3 cette semaine » (et non une carte presque pleine marquée « À faire »). **Android** : le libellé « séances restantes » existe (`HabitsTodayScreen.kt`), le remplissage des cartes est à vérifier.
- **Décision** : sur la feuille de route, un libellé d'objectif retourné près du bord droit prend sa propre ligne s'il recouvre le précédent. **Android** : pas de feuille de route.

### 2026-12-29 : liens des notes ouverts d'un simple clic (amont #2135)

- **Décision** : un lien affiché par son seul texte (curseur ailleurs), adresse nue comprise, s'ouvre d'un simple clic ; curseur dedans, le clic place le curseur et Ctrl/Cmd+clic ouvre.
- **Android** : rien à reprendre, les liens y sont déjà ouverts au toucher en lecture.
