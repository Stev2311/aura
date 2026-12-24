# Règles du projet

Next.js, TypeScript strict, SQLite, Docker, hébergé sur un VPS OVH. Ni Supabase, ni Vercel. Connexion Google (jose), e-mails (nodemailer), Stripe. Les clés se règlent dans la page Réglages, jamais dans le code. Interface en français, vouvoiement, phrases courtes, pas de tiret long.

Ne jamais casser :
- Aucun numéro de téléphone, aucun e-mail nominatif, aucun nom de personne, ni affiché ni enregistré.
- Sociétés seulement. L'exclusion est à un seul endroit : `convertir` dans `src/lib/sources/recherche.ts`. Les entreprises opposées à la prospection (`opposition_diffusion_commerciale`) sont écartées, et un champ absent vaut opposition.
- Sources officielles ouvertes seulement. Pas de collecte sur LinkedIn, Google Maps, Pappers ou Societe.com.
- Le quota se décompte dans la transaction de `src/lib/fiches.ts`, nulle part ailleurs.
- Le nom d'une entreprise ne part jamais vers le navigateur avant le déblocage.
- Ne rien inventer. Ne jamais écrire qu'une entreprise n'a pas de site.
- Source et date sur chaque fiche. Le retrait par SIREN est immédiat et définitif.

Avant de livrer : `npm run typecheck && npm test && npm run build`.
À partir du 1er janvier 2027, les codes d'activité passent à la NAF 2025. Voir `src/lib/naf.ts` et `./outils naf`.
