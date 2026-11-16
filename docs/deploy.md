# Déploiement sur le VPS

Principe : **GitHub Actions construit l'image Docker** (un build Next.js demande bien plus de 1 Go de RAM)
et la publie sur GitHub Container Registry (GHCR). Le VPS ne fait que télécharger l'image et la lancer,
avec Postgres, derrière Nginx.

```
Internet ──HTTPS──> Nginx (hôte) ──127.0.0.1:3000──> app (Docker) ──réseau Docker──> postgres (Docker)
```

## 1. Préparer le VPS (une seule fois)

```bash
# Docker + plugin compose : https://docs.docker.com/engine/install/
sudo apt install nginx certbot python3-certbot-nginx

# 2 Go de swap : sur 1 Go de RAM, évite que le noyau tue Postgres ou Node lors d'un pic
sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile
sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

Pare-feu : n'ouvrir que 22, 80 et 443 (`sudo ufw allow OpenSSH && sudo ufw allow 'Nginx Full' && sudo ufw enable`).
Ni Postgres ni le port 3000 ne sont exposés : le compose les lie au réseau Docker et à `127.0.0.1`.

## 2. Publier l'image

Pousser le dépôt sur GitHub : à chaque push sur `main`, le workflow `CI` lance les tests puis publie
`ghcr.io/<ton-compte>/restaurant-cms:latest`.

L'image est privée par défaut. Pour que le VPS puisse la télécharger, au choix :

- la rendre publique (GitHub → Packages → restaurant-cms → Package settings → Change visibility) ;
- ou se connecter sur le VPS avec un token GitHub **à droits minimaux** (`read:packages` seulement) :
  `echo <token> | docker login ghcr.io -u <ton-compte> --password-stdin`.

## 3. Installer l'application

```bash
sudo mkdir -p /opt/restaurant-cms && sudo chown $USER /opt/restaurant-cms
cd /opt/restaurant-cms
# les 3 fichiers du dossier docker/ du dépôt (si le dépôt est privé : scp depuis ton PC)
for f in docker-compose.yml backup.sh nginx.conf.example; do
  curl -fsSLO https://raw.githubusercontent.com/<ton-compte>/<repo>/main/docker/$f
done
chmod +x backup.sh
touch .env && chmod 600 .env && nano .env
```

Contenu de `/opt/restaurant-cms/.env` :

```bash
GHCR_OWNER=<ton-compte-github-en-minuscules>
SERVER_URL=https://resto.example.com
POSTGRES_PASSWORD=<openssl rand -base64 32>
PAYLOAD_SECRET=<openssl rand -base64 48>

# Emails : Brevo (gratuit jusqu'à 300 emails/jour, hébergé en UE) ou tout autre SMTP
SMTP_HOST=smtp-relay.brevo.com
SMTP_PORT=587
SMTP_USER=<login SMTP>
SMTP_PASS=<clé SMTP>
SMTP_FROM=reservations@example.com
SMTP_FROM_NAME="Restaurant CMS"

# Cloudflare Turnstile (gratuit) : https://dash.cloudflare.com → Turnstile → Add site
NEXT_PUBLIC_TURNSTILE_SITE_KEY=<site key>
TURNSTILE_SECRET_KEY=<secret key>

# Premier démarrage uniquement : remplit la base vide avec les 3 restaurants de démo
SEED_ON_INIT=true
SEED_PASSWORD=<mot de passe des comptes de démo, 10+ caractères>
```

> ⚠️ Sans `TURNSTILE_SECRET_KEY`, le formulaire de réservation refuse tout en production (il échoue
> en mode fermé).

Démarrer :

```bash
docker compose pull
docker compose up -d
docker compose logs -f app     # les migrations s'appliquent, puis le seed, puis "Ready"
```

Une fois le seed fait, retirer `SEED_ON_INIT=true` du `.env` (il ne refait rien si des données
existent, mais autant ne pas le laisser), puis `docker compose up -d`.

## 4. Nginx + HTTPS

```bash
sudo cp /opt/restaurant-cms/nginx.conf.example /etc/nginx/sites-available/restaurant-cms
sudo nano /etc/nginx/sites-available/restaurant-cms                     # remplacer resto.example.com
sudo ln -s /etc/nginx/sites-available/restaurant-cms /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d resto.example.com     # HTTPS + renouvellement automatique
```

La config écrase `X-Real-IP` et `X-Forwarded-For` avec l'IP réelle du client : l'application s'en sert
pour limiter les réservations par IP.

## 5. Sauvegardes

```bash
crontab -e
# chaque nuit à 3h15
15 3 * * * /opt/restaurant-cms/backup.sh >> /opt/restaurant-cms/backup.log 2>&1
```

`backup.sh` sauvegarde la base (`pg_dump`) et les images dans `/opt/restaurant-cms/backups`, et garde
7 jours. Copier régulièrement ce dossier **hors du VPS** (ton PC, un stockage externe) : une sauvegarde
sur le même disque ne protège pas d'une perte du serveur.

### Restaurer (à tester au moins une fois)

```bash
cd /opt/restaurant-cms
docker compose stop app
docker compose exec -T postgres pg_restore -U restaurant -d restaurant --clean --if-exists < backups/db-AAAAMMJJ-HHMMSS.dump
docker run --rm -v restaurant-cms_media:/media -v $PWD/backups:/backup alpine:3 \
  sh -c 'rm -rf /media/* && tar xzf /backup/media-AAAAMMJJ-HHMMSS.tar.gz -C /media'
docker compose start app
```

## 6. Mettre à jour

Après un push sur `main` (CI verte) :

```bash
cd /opt/restaurant-cms && docker compose pull && docker compose up -d && docker image prune -f
```

Les nouvelles migrations s'appliquent automatiquement au démarrage. Pour revenir en arrière, mettre
`APP_TAG=<sha du commit précédent>` dans `.env` puis `docker compose up -d`. Attention : une migration
déjà appliquée n'est pas annulée, d'où l'intérêt de la sauvegarde.

## 7. Vérifications

```bash
docker stats --no-stream                  # app < 600 Mo, postgres < 256 Mo
curl -sI https://resto.example.com/le-petit-bistrot/fr | grep -iE 'strict-transport|content-security|x-frame'
curl -s https://resto.example.com/sitemap.xml | head
```
