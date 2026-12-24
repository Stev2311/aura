# Éclaireur, installation sur OVH

« Éclaireur » est un nom provisoire. Il se change dans `src/lib/config.ts`, avec les tarifs et les quotas.

## Installer ou mettre à jour

Double-cliquez sur `Installer.cmd`, à côté de `eclaireur.tar.gz`. Le mot de passe du VPS est demandé la première fois seulement. À la fin, le navigateur s'ouvre sur la création du compte administrateur.

Le script crée une clé d'accès au serveur sur ce PC, dans `.ssh\\eclaireur_vps`. Ne la partagez pas.

Tant qu'il n'y a pas de nom de domaine, le site s'ouvre à l'adresse donnée par OVH. Quand vous en aurez un, faites-le pointer vers 51.91.159.221 (enregistrement A), puis lancez sur le serveur `sudo ./installer.sh monsite.fr`. Reliez ensuite de nouveau Google et Stripe dans la page Réglages.

Google, l'e-mail d'envoi, Stripe et la rédaction assistée se règlent dans la page Réglages du site, sans toucher au serveur.

## Avant le 1er janvier 2027

L'Insee remplace tous les codes d'activité ce jour-là. L'installation prépare la correspondance. Si elle a échoué, lancez avant cette date : `sudo ./outils naf`

## Commandes utiles

| Commande | Effet |
|---|---|
| `sudo ./outils sources 16` | Vérifie les deux sources officielles sur un département |
| `sudo ./outils comptes` | Liste les derniers comptes |
| `sudo ./outils offre client@exemple.fr solo` | Ouvre ou renouvelle un mois après un paiement |
| `sudo ./outils admin encore` | Donne un nouveau lien administrateur |
| `sudo ./outils passe client@exemple.fr` | Donne un mot de passe provisoire |
| `sudo ./outils sauvegarde` | Sauvegarde la base. Fait aussi tout seul chaque nuit, 14 jours gardés |
| `sudo docker compose logs -f app` | Affiche ce que fait l'application |

Les sauvegardes restent sur le serveur. Gardez aussi la sauvegarde automatique du VPS proposée par OVH.

## Essayer sur un ordinateur

Avec Node.js 22 : `npm install`, puis `npm run essai` (Mac ou Linux), et ouvrez http://localhost:3000. Les entreprises sont inventées.
Sous Windows PowerShell : `$env:DEMO=1; npx next dev`

## Avant d'ouvrir au public

- Compléter et faire relire les mentions légales, les données personnelles et les conditions : les parties entre crochets sont à remplir.
- Vérifier que le nom est libre.
- Essayer un paiement complet avec une clé Stripe de test avant de mettre la vraie clé.
