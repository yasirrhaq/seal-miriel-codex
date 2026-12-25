# Seal Miriel Codex

Item, monster, map, NPC, skill, quest, crafting, set and pet reference for Seal Miriel.
One Laravel 13 app: a single Blade shell (`resources/views/app.blade.php`) plus a Vue 3 SPA
built by Vite. No database or API; all game data is static JSON in `public/data/`.

Pages: monsters (card grid), items, sets, compare, skills, maps, NPCs, NPC shops, quests,
crafting, refining, pets and an EXP calculator. Clicking any record opens it in a modal
(`?m=items-260`), so links stay shareable and Back closes it; old `/items/260` links redirect there.
Dark/light theme follows the OS until toggled. UI rules (chips, filter bars, layout, source labels) are in DESIGN.md.

## Data

`public/data/` is generated, not hand-edited:

    npm run data          # node scripts/build-data.mjs [codexDir] [mirielDir]

Defaults read the sibling folders `../seal-codex-data` (codex JSON + `assets/` images) and
`../seal-miriel` (Miriel archive). Merge rule: Miriel wins wherever it has a record (item names,
levels, prices, stats, descriptions, icons; Bale name/level/HP/drops); the codex fills the rest.
Monster drops from Miriel use its rarity tiers; codex-only monsters show the codex groups
(Materials / Consumables / Equipment).

Both `public/data/` and `public/build/` are committed, because shared hosting has no Node.

## Develop

    composer install && npm install
    cp .env.example .env && php artisan key:generate
    composer run dev      # or: php artisan serve + npm run dev
    php artisan test

## Deploy (Hostinger, Git deploy into public_html)

1. Locally: `npm run data && npm run build`, commit, push.
2. hPanel → Git: deploy this repo into an empty `public_html`.
   The root `.htaccess` sends every request into `public/`.
3. SSH, in `public_html` (first time only):

        composer install --no-dev --optimize-autoloader
        cp .env.example .env && php artisan key:generate

   Set `APP_ENV=production`, `APP_DEBUG=false`, `APP_URL=https://your-domain`.
4. `php artisan config:cache && php artisan route:cache && php artisan view:cache`
5. PHP 8.3 or newer (hPanel → PHP Configuration).

If your plan allows symlinks, the safer layout is the repo outside `public_html`
and `public_html` → `<repo>/public`.
