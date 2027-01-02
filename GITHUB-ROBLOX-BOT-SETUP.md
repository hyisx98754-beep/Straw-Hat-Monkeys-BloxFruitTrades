# GitHub-only Roblox verification bot

This project uses **GitHub Actions** as the bot. No Cloudflare Worker is needed.

## One-time setup (required)

1. Open the repository on GitHub.
2. Go to **Settings → Secrets and variables → Actions**.
3. Click **New repository secret**.
4. Name it exactly: `FIREBASE_SERVICE_ACCOUNT_JSON`.
5. Paste the complete Firebase service-account JSON for project `straw-hat-monkeys` into the secret value and save. Use a current, private key. Never put it in a source file, commit, issue, or chat.
6. Open **Actions** in the repository and enable workflows if GitHub asks.

The service account must have permission to read and update Firestore in this Firebase project. GitHub Actions uses it only as a secret; it is not exposed to the website.

## How it works

- A user places their unique `SHM-XXXXXXXX` code in the public Roblox profile description/About.
- They submit their exact Roblox username on the website.
- GitHub Actions runs every 5 minutes and checks pending requests against Roblox's public user lookup and profile endpoints.
- When the code is found, the bot marks that user's Firestore profile as verified and saves the Roblox user ID.
- The website's existing Firestore security rules continue to prevent users from verifying themselves.

You can run it immediately from **Actions → Roblox automatic verification → Run workflow**.

## Notes

- This is automatic polling, not instant verification; allow up to about 5 minutes.
- Roblox must return the public profile description. If the endpoint is unavailable or the code is not visible, the bot safely leaves the request pending.
- The bot never requests a Roblox password or `.ROBLOSECURITY` cookie.
- GitHub's scheduled workflows can be delayed during high load.
