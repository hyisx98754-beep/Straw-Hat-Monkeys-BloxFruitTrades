# Straw Hat Monkeys BloxFruitTrades

Fan-made Blox Fruits trading companion.

## Value source
The site is configured to read its synchronized snapshot from **Vaulted Values X**:
https://blox-fruits.vaultedvaluesx.com/value-list

## Data flow
1. The Cloudflare Worker downloads the source HTML and stores it in the `CATALOG_KV` namespace.
2. The Worker exposes the saved HTML at `/api/source` and synchronization metadata at `/api/meta`.
3. GitHub Pages loads the snapshot and extracts item names, normal/permanent values, demand, categories and available card images in the browser.
4. The trade analyzer uses the parsed values; unknown values are not guessed.

The browser calls:
`https://bloxfruitstrades-sync.hyisx98754.workers.dev/api/source`

## Automatic refresh
Cloudflare Cron Trigger: `* * * * *` (once per minute). The timestamp displayed by the site comes from the Worker's saved metadata.

## Deployment notes
The GitHub Pages site and the Cloudflare Worker are deployed separately. Commits to this repository update the website; changes to the Worker must also be deployed in the Cloudflare dashboard unless the Worker is explicitly connected to this repository.

If the source changes its HTML structure, the browser parser may need an update. The site refuses to replace the visible catalog with a very small/incomplete parse.

## Disclaimer
Independent fan project. Not affiliated with Roblox, Gamer Robot Inc., or Vaulted Values X.

## Registration and account identity

When the registration form is implemented:
- Ask for a public username separately from the user's email address.
- The email is used internally by Firebase Authentication and must be a real, valid email address the user can access.
- Do **not** require the email to end in `@gmail.com`: Firebase Email/Password Authentication accepts valid email addresses from other providers too.
- Never display the user's email as their public username.
- A user may browse without Roblox verification, but chat and trade actions require a Roblox account linked and verified to that signed-in account.
