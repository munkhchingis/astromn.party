# AstroMN

Website for the AstroMN astrophotography center: gallery, telescope shop, observing tips,
astronomy problems and news. Plain Node.js server with a single SQLite database, no build step.

## Folders
| Path | What it is |
|---|---|
| `server.mjs` | The web server: pages, API, uploads, admin, backups |
| `lib/` | Server helpers: live streams, news pictures |
| `public/` | Everything a browser may download: pages, scripts, styles, fonts, logo, intro video. Nothing else is served. |
| `catalog.json` | Starter shop products, used only when the database is new |
| `public/challenges.json` | Observing challenges: monthly ones (a `year` field limits one to that year, for planet events) and weekly ones picked by the Moon's phase. Edit the file to change them. |
| `problems.json` | Starter astronomy problems, added once on the first start that has this file (same titles skipped) |
| `.data/` | **The site's content** (database, passwords, backups). Not in git; never delete it. |
| `AstroMN.cmd`, `launcher.ps1` | Shop PC launcher window |
| `install-autostart.ps1` | Shop PC: start at sign-in, restart after crashes |
| `n8n/` | Optional n8n automation tool (installed separately) |
| `image/` | Product source photos, not used by the site |
| `BRAND.md` | Brand and design rules |

## Updating the shop PC
1. Copy the `.data` folder somewhere safe.
2. Copy any of your own files that are not in git (for example `chuluut/`) out of the project
   folder first: a pull deletes files that were removed from git.
3. `git pull`, then restart the site from `AstroMN.cmd`.

## Requirements
- **Node.js 22.13 or newer** (24 recommended). Older versions stop with a clear message.
- `npm install` once (installs `sharp` for image previews).

## Run
```
npm start            # http://127.0.0.1:4173
```
On the shop PC, `AstroMN.cmd` opens a small launcher window with Start, Stop, Open and Admin buttons.
To start automatically at sign-in and restart after crashes, run this once:
```
powershell -ExecutionPolicy Bypass -File .\install-autostart.ps1 -BackupDir 'E:\AstroMN-backups'
```
Also set **Power & sleep → Sleep: Never** on that PC, and make sure the tunnel or proxy that
publishes the site starts on boot too.

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | `4173` | Port to listen on |
| `ASTROMN_HOST` | `127.0.0.1` | Keep this when a tunnel or proxy publishes the site |
| `ASTROMN_DATA_DIR` | `./.data` | Database and password files |
| `ASTROMN_BACKUP_DIR` | `./.data/backups` | Daily backups. **Point this at another disk.** |
| `ASTROMN_BACKUP_KEEP` | `2` | Number of daily backups to keep |

## Data and backups
Everything is in `.data/astromn.sqlite`: photos and videos at **full original quality**, orders,
comments, news. Gallery and shop photos are shown to visitors as web-sized previews (1280px and
1600px). The stored originals are never changed.

The server writes one backup per day (`astromn-YYYY-MM-DD.sqlite`) without pausing the site.
A backup on the same disk only protects against mistakes, not against a dead drive, so set
`ASTROMN_BACKUP_DIR` to an external drive or a synced cloud folder. To restore, stop the server
and copy a backup over `.data/astromn.sqlite`.

The admin dashboard shows the current database size.

## Admin accounts
The passwords are stored as scrypt hashes in `.data/admin-password.json` (main admin),
`assistant1-password.json` and `assistant2-password.json`, each in the form
`{"salt":"<32 hex>","hash":"<64 hex>"}`. Five wrong passwords in a row lock that account for
1 minute, doubling up to 30 minutes. Restarting the server clears the lock.

Print the orders as JSON: `npm run orders`.

## Limits
- Visitor video sharing: 50 MB per file, 500 MB per visitor. Visitors are told apart by a cookie
  for now, so clearing cookies resets the allowance.
- Admin uploads: images up to 50 MB, videos up to 50 MB, audio up to 20 MB.
