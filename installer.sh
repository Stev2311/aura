#!/usr/bin/env bash
# Installe ou met à jour l'application sur un VPS Debian ou Ubuntu. Peut être relancé sans risque.
set -euo pipefail
cd "$(dirname "$0")"
[ "$(id -u)" -eq 0 ] || exec sudo --preserve-env=HOTE_VPS "$0" "$@"
# Nom de domaine choisi : sudo ./installer.sh monsite.fr (retenu pour les fois suivantes)
[ -n "${1:-}" ] && { [[ "$1" =~ ^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$ ]] || { echo "Cette adresse n'est pas valide."; exit 1; }; echo "$1" > .domaine; }
ADRESSE_VOULUE=$(cat .domaine 2>/dev/null || true)

# Ne jamais prendre la place d'un autre site
if ! docker compose ps --status running --services 2>/dev/null | grep -qx caddy; then
  occupe=$(ss -Hltnp '( sport = :80 or sport = :443 )' || true)
  if [ -n "$occupe" ]; then
    echo; echo "ARRET : un autre programme utilise deja les ports web de ce serveur."
    echo "$occupe" | grep -o 'users:(("[^"]*"' | sort -u || true
    echo "Rien n'a ete change. Copiez ces lignes a Claude, il adaptera l'installation."
    exit 3
  fi
fi

if ! docker compose version >/dev/null 2>&1; then
  export DEBIAN_FRONTEND=noninteractive
  apt-get update -q
  if command -v docker >/dev/null; then
    apt-get install -yq docker-compose-plugin || apt-get install -yq docker-compose
  else
    echo "Installation de Docker, depuis son depot officiel"
    . /etc/os-release
    apt-get install -yq ca-certificates curl
    install -m 0755 -d /etc/apt/keyrings
    curl -fsSL "https://download.docker.com/linux/$ID/gpg" -o /etc/apt/keyrings/docker.asc
    echo "deb [signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/$ID $VERSION_CODENAME stable" > /etc/apt/sources.list.d/docker.list
    apt-get update -q
    apt-get install -yq docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
  fi
fi

# L'adresse choisie si elle mène à ce serveur, sinon celle donnée par OVH
mes_ip=$(hostname -I)
principal="${HOTE_VPS:-$(hostname -f)}"; domaines="$principal"
ip=""; [ -n "$ADRESSE_VOULUE" ] && ip=$(getent ahostsv4 "$ADRESSE_VOULUE" | awk 'NR==1{print $1}' || true)
if [ -n "$ip" ] && grep -qw -- "$ip" <<<"$mes_ip"; then principal="$ADRESSE_VOULUE"; domaines="$ADRESSE_VOULUE, $domaines"; fi
printf 'DOMAINE="%s"\nSITE=https://%s\n' "$domaines" "$principal" > .env
chmod 600 .env

echo "Construction du site, deux a cinq minutes"
docker compose up -d --build --remove-orphans
echo "0 3 * * * root cd $(pwd) && ./outils sauvegarde >/dev/null 2>&1" > /etc/cron.d/eclaireur
chmod 644 /etc/cron.d/eclaireur

echo "Creation du certificat https"
pret=0
for _ in $(seq 1 40); do curl -fsS -m 5 "https://$principal/sante" >/dev/null 2>&1 && { pret=1; break; }; sleep 3; done
[ $pret = 1 ] && echo "Le site repond : https://$principal" || { echo "Le site ne repond pas encore en https. Dernieres lignes :"; docker compose logs --tail 15 caddy app; }

echo "Verification des sources officielles"
./outils sources || echo "Une source ne repond pas pour l'instant. A relancer plus tard : sudo ./outils sources"
./outils naf >/dev/null || echo "Table des nouveaux codes a refaire avant le 1er janvier : sudo ./outils naf"

lien=$(./outils admin)
[ "$lien" = "DEJA" ] && lien="https://$principal"
echo "$lien" > .lien; chmod 600 .lien; [ -n "${SUDO_USER:-}" ] && chown "$SUDO_USER" .lien
echo; echo "Termine. Votre lien : https://$principal"
