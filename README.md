# Restaurant CMS

CMS multi-restaurants construit sur [Payload 3](https://payloadcms.com) (Next.js + React + PostgreSQL).
Un super-admin crée des restaurants ; chaque restaurant gère sa carte, ses actus, ses pages et ses
réservations depuis l'admin, et obtient un site public multilingue sous `/<restaurant>/<langue>`.

Projet portfolio : 3 restaurants fictifs, déployé sur un petit VPS (1 Go de RAM).

## Fonctionnalités

- **Multi-restaurants** : données isolées par restaurant, statut actif/suspendu.
- **4 rôles** : super-admin (plateforme), propriétaire, éditeur, personnel de salle.
- **Carte** : plusieurs cartes avec jours/horaires de service, formules (menu du jour…), prix multiples
  (verre/bouteille), suppléments, 14 allergènes réglementaires UE, régimes (végé, vegan…).
- **Réservations** : mode « demande à valider » ou « confirmation automatique » (capacité en couverts par
  créneau), au choix de chaque restaurant. Emails de confirmation, lien d'annulation signé, rappel la
  veille, anonymisation RGPD au bout de 12 mois, flux iCal pour Google Agenda/Outlook.
- **Site public** : accueil, carte, réservation, actus & événements, infos pratiques (horaires, plan
  OpenStreetMap, galerie), pages libres. 5 langues (FR, EN, ES, DE, IT), chaque restaurant choisit les
  siennes. Thème personnalisable (logo, couleur, police). SEO : métadonnées, sitemap, schema.org.
- **Anti-spam** : Cloudflare Turnstile + honeypot + limite de requêtes par IP (stockée en base).

Ajouts de la v2 :

- **En salle** : écran « Service du jour » pensé pour le téléphone (`/admin/service`) avec les statuts
  Arrivé / Absent, plat épuisé en un geste (personnel de salle compris), statistiques pour les
  propriétaires (`/admin/stats`).
- **Clients** : modifier sa réservation depuis le lien de l'email ; liste d'attente en mode automatique
  (la place libérée est gardée 30 min pour une personne à la fois) ; QR code de table et carte imprimable.
- **Site** : 5 thèmes (carte imprimée, minimal, street food, gastronomique sombre, brasserie rétro),
  aperçu en direct des actus et pages dans l'admin, actus paginées, services qui finissent après minuit.
- **Production** : accessibilité (axe) et Lighthouse en CI, déploiement automatique en SSH avec retour
  arrière si la nouvelle version ne répond pas, surveillance de `/api/health`.

## Design du site public

Direction « carte imprimée » (style éditorial, choisi avec le skill UI/UX Pro Max) : papier crème, encre
chaude, filets fins, rubriques numérotées automatiquement (« N° 01 »), pointillés entre plat et prix, lettrines.

- **Mobile d'abord** : chaque style de base vise ~375 px, `sm:` / `lg:` enrichissent. Barre « Réserver »
  fixée sous le pouce (zones sûres iOS/Android respectées), menu plein écran en `<dialog>` natif,
  cibles tactiles ≥ 44 px, texte ≥ 16 px, aucun défilement horizontal (vérifié par les tests e2e).
- **Thème par restaurant** : couleur de marque (le texte posé dessus passe en noir ou blanc selon le
  contraste, et une variante foncée garantit 4,5:1 quand la couleur sert de texte), police des titres
  parmi Playfair Display, Fraunces, Cormorant, DM Serif Display, Bricolage Grotesque ; texte en Karla.
- **Utile** : badge « Ouvert / Fermé · ouvre à 19:00 » calculé depuis les horaires, raccourcis Appeler /
  Itinéraire, créneaux groupés par service, erreurs de formulaire au champ près + récapitulatif focalisé.
- **Mode sombre** : suit le réglage du système (mêmes tons chauds, contrastes revérifiés) ; la couleur
  de marque est éclaircie automatiquement pour rester lisible sur fond sombre.
- **Sobriété** : animations d'apparition en CSS pur (scroll-driven), désactivées si l'utilisateur
  préfère réduire les animations ; icônes SVG Lucide ; images pré-générées en webp (pas de traitement à
  la volée sur le VPS).

Tokens et composants : `src/app/(frontend)/styles.css`. Polices : `src/lib/fonts.ts`.

## Démarrage rapide (développement)

Prérequis : Node 24 (`nvm use`), Docker Desktop.

```bash
nvm install && nvm use          # Node 24 (lit .nvmrc)
corepack enable                 # active pnpm
pnpm install
cp .env.example .env            # puis remplir PAYLOAD_SECRET et SEED_PASSWORD
docker compose -f docker/docker-compose.dev.yml up -d   # Postgres + Mailpit
pnpm seed                       # 3 restaurants de démo
pnpm dev
```

- Sites publics : <http://localhost:3000> (liste des restaurants)
- Admin : <http://localhost:3000/admin>
- Emails envoyés (Mailpit) : <http://localhost:8026>

### Comptes de démo

Mot de passe : la valeur de `SEED_PASSWORD` dans `.env`.

| Compte | Rôle |
|---|---|
| `admin@demo.test` | super-admin (voit tout) |
| `owner@le-petit-bistrot.test` | propriétaire du bistrot |
| `editor@le-petit-bistrot.test` | éditeur du bistrot |
| `staff@le-petit-bistrot.test` | personnel de salle du bistrot |

Mêmes comptes pour `pizzeria-nonna` et `sakura-ramen`. Le bistrot est en mode « demande à valider »,
la pizzeria et le ramen en confirmation automatique.

## Commandes

| Commande | Rôle |
|---|---|
| `pnpm dev` | serveur de développement |
| `pnpm seed` | remplit une base vide avec les données de démo |
| `pnpm lint` / `pnpm typecheck` | qualité du code |
| `pnpm test:unit` | tests sans base de données (créneaux, jetons, iCal…) |
| `pnpm test:int` | tests avec Postgres (droits d'accès, réservations, jobs) |
| `pnpm test:e2e` | parcours complet dans un navigateur (nécessite `pnpm seed`) |
| `pnpm generate:types` | régénère `src/payload-types.ts` après un changement de schéma |
| `pnpm payload migrate:create <nom>` | crée une migration pour la production |

## Organisation du code

```
src/
  payload.config.ts      configuration Payload : collections, langues, plugins, emails, jobs
  access/roles.ts        toutes les règles d'accès (qui peut lire/écrire quoi)
  collections/           un fichier par type de contenu (Tenants = restaurants, Users, Dishes…)
  reservations/          logique de réservation : créneaux, capacité, jeton d'annulation, iCal
  jobs/                  tâches planifiées : rappels, anonymisation RGPD
  email/                 contenu des emails
  i18n/                  textes du site public dans les 5 langues
  lib/                   chargement des données du site, formatage, anti-spam
  components/            composants React du site public
  app/(frontend)/        site public (Next.js App Router)
  app/(payload)/         admin et API REST (générés par Payload, ne pas modifier)
  seed/                  données de démo
  migrations/            migrations SQL de production
tests/unit  tests/int  tests/e2e
docker/                  compose dev/prod, Dockerfile, Nginx, sauvegardes
```

## Comprendre Payload en 5 minutes

- **Collection** = une table + un écran d'admin + une API REST. On la décrit avec une liste de
  **champs** (`fields`) ; Payload génère la base, les formulaires et les types TypeScript.
- **Access control** = des fonctions `read/create/update/delete` sur chaque collection. Elles renvoient
  `true`/`false`, ou une **requête** (`{ tenant: { in: [1, 2] } }`) qui filtre les documents visibles.
  C'est le cœur de la sécurité du projet : voir `src/access/roles.ts`.
- **Hooks** = du code qui s'exécute avant/après une opération (`beforeChange`, `afterChange`…).
  Ex. : `Reservations.ts` calcule l'heure UTC et envoie les emails quand le statut change.
- **Local API** = `payload.find(...)` directement en TypeScript côté serveur, sans HTTP. Le site public
  l'utilise. ⚠️ Par défaut elle **ignore** les règles d'accès : le site passe donc toujours
  `overrideAccess: false` (voir `src/lib/site.ts`).
- **Localisation** = un champ `localized: true` stocke une valeur par langue ; on choisit la langue avec
  le paramètre `locale` des requêtes.

### Comment marche le multi-restaurants

Le plugin officiel `@payloadcms/plugin-multi-tenant` ajoute un champ `tenant` (restaurant) à chaque
contenu, un tableau `tenants` (restaurant + rôle) sur chaque utilisateur, et un sélecteur de restaurant
dans l'admin. Il limite automatiquement chaque utilisateur aux restaurants dont il est membre.

Par-dessus, `src/access/roles.ts` gère les **rôles** (un même compte peut être éditeur dans un resto et
personnel dans un autre), et `src/collections/Users.ts` empêche toute **élévation de privilèges** :
un propriétaire ne gère que les comptes de ses restaurants et ne peut rattacher personne (ni lui-même)
à un restaurant qu'il ne possède pas.

### Qui peut faire quoi

| | Super-admin | Propriétaire | Éditeur | Personnel |
|---|:-:|:-:|:-:|:-:|
| Créer / suspendre un restaurant | ✅ | | | |
| Réglages du restaurant, comptes de l'équipe | ✅ | ✅ | | |
| Carte, formules, actus, pages, images | ✅ | ✅ | ✅ | |
| Voir / confirmer / saisir des réservations | ✅ | ✅ | ✅ | ✅ |
| Supprimer une réservation | ✅ | ✅ | | |

Le menu latéral et le tableau de bord de l'admin n'affichent que les sections utiles à chaque rôle
(`hiddenBelow` dans `src/access/roles.ts`) : le personnel de salle ne voit que les réservations, l'éditeur
le contenu et les réservations, le propriétaire en plus les réglages et son équipe. C'est un filtre
d'affichage ; la sécurité reste assurée par les règles d'accès (une URL tapée à la main renvoie 404).

## Ajouter un champ ou une collection

1. Modifier ou créer le fichier dans `src/collections/` (et l'ajouter à `payload.config.ts` si nouveau ;
   s'il appartient à un restaurant, l'ajouter aussi à `TENANT_SCOPED` dans `Tenants.ts` et lui donner
   les règles de `editorContentAccess`).
2. `pnpm generate:types` (types TypeScript) et `pnpm generate:importmap` si un plugin ajoute des composants.
3. En dev, la base se met à jour toute seule. Pour la prod : `pnpm payload migrate:create <nom>` puis
   committer le fichier généré dans `src/migrations/`.
4. Ajouter un test si la règle d'accès change (`tests/int/access.int.spec.ts`).

## Réservations : comment ça marche

- Les **créneaux** d'un jour = les services du jour (ex. midi 12:00 → dernière réservation 13:45),
  découpés selon la durée de créneau, moins les fermetures exceptionnelles, le délai minimum et la
  fenêtre maximale. Code : `src/reservations/slots.ts` (testé, changements d'heure compris).
- En **mode automatique**, la capacité est vérifiée dans une transaction Postgres avec un verrou
  (`pg_advisory_xact_lock`) : deux clients ne peuvent pas prendre la dernière place en même temps.
- Le **lien d'annulation** contient un HMAC de l'identifiant de la réservation, signé avec
  `PAYLOAD_SECRET` : impossible à deviner, rien de secret n'est stocké. La page affiche une
  confirmation et l'annulation se fait par un bouton (POST), pour que les antivirus qui ouvrent les liens
  des emails n'annulent rien.
- **Jobs** (file intégrée à Payload, dans le même processus) : rappels toutes les 15 min pour les
  réservations confirmées qui ont lieu ~24 h plus tard ; anonymisation chaque nuit des réservations de
  plus d'un an (on garde date et couverts pour les statistiques).
- **iCal** : le propriétaire trouve le jeton dans Réglages → Réservations. Lien d'abonnement :
  `https://<domaine>/api/reservations/ical?token=<jeton>`. Vider le champ et enregistrer révoque le lien.

## Sécurité (résumé)

- Tout est refusé par défaut. Chaque collection déclare ses règles ; les réservations et les comptes ne
  sont jamais lisibles publiquement.
- Le site public lit les données avec les droits d'un visiteur anonyme (`overrideAccess: false`).
- Formulaire de réservation : Server Action (protection CSRF de Next.js), validation stricte côté serveur,
  Turnstile, honeypot, 5 essais / 10 min par IP.
- Admin : 5 essais de connexion puis blocage 10 min, cookies `Secure`/`SameSite=Lax`, CORS/CSRF limités
  au domaine, GraphQL désactivé, jobs réservés au super-admin.
- Uploads : images uniquement (pas de SVG), 5 Mo max.
- En-têtes : HSTS, CSP stricte sur le site public, `nosniff`, `X-Frame-Options`, `Referrer-Policy`.
- Échappement : emails HTML échappés, JSON-LD protégé, rich text rendu sans HTML brut.

## Déploiement

Voir [docs/deploy.md](docs/deploy.md) : GitHub Actions construit l'image Docker puis lance
`docker/deploy.sh` sur le VPS en SSH, avec une clé qui ne peut rien faire d'autre. Le VPS ne fait que
télécharger l'image et la lancer derrière Nginx, et revient à la précédente si elle ne répond pas.

## Limites connues

Les raccourcis assumés sont marqués `shortcut:` dans le code :

- Les statistiques sont calculées en JavaScript : passer à un `GROUP BY` SQL si un restaurant dépasse
  quelques dizaines de milliers de réservations par période.
- La surveillance tourne toutes les heures (quota de minutes GitHub d'un dépôt privé).
- La limite de requêtes n'est pas atomique : deux requêtes simultanées peuvent prendre la dernière place,
  sans conséquence contre le spam.
