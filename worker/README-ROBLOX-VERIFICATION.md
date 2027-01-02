# Automatic Roblox verification (Cloudflare Worker)

This Worker checks the public Roblox profile description for the unique `SHM-XXXXXXXX` code, then securely updates the signed-in user's Firestore profile. It never asks for a Roblox password or cookie.

## 1. Create the Worker

In Cloudflare Dashboard → Workers & Pages → Create → Worker, create a Worker named for example `shm-roblox-verification`. Paste the complete contents of `roblox-verification.js` into its editor and deploy.

## 2. Add Worker variables/secrets

Worker → Settings → Variables and Secrets:

- **Secret** `FIREBASE_SERVICE_ACCOUNT_JSON`: paste the complete NEW Firebase service-account JSON directly into Cloudflare's secret field. Do not commit it to GitHub, put it in browser code, or send it in chat. The service account must belong to Firebase project `straw-hat-monkeys` and have permission to read/update Firestore (Firebase Admin SDK service account / Cloud Datastore access).
- **Variable** `FIREBASE_WEB_API_KEY`: `AIzaSyBa3pvtiPIsWOu3g615E5G2BmbrmlnRz7s`

Save and redeploy.

## 3. Connect the website

Copy the Worker URL (for example `https://shm-roblox-verification.YOUR-SUBDOMAIN.workers.dev`). In `assets/js/community.js`, replace the placeholder in `ROBLOX_VERIFY_ENDPOINT` with that URL plus `/verify`, then commit.

## 4. Firestore security

Keep the existing Firestore rules strict. Users must NOT be allowed to set `robloxVerified` themselves. This Worker authenticates the Firebase ID token, checks the saved one-time code against Roblox's public profile description, and uses its server credential to write the verified result.

## 5. Test

1. Sign in to the website.
2. Open Roblox verification and copy the generated code.
3. Put the code in the public About/description of the matching Roblox account and save it.
4. Enter the exact Roblox username and submit.
5. The site should show **ROBLOX VERIFIED** and unlock chat/trades.

If Roblox's public profile endpoint is unavailable or the description is not public, verification fails safely; it does not auto-approve.

**Security:** Never use a `.ROBLOSECURITY` cookie. Never commit a service-account private key. If an old key was exposed, revoke it in Google Cloud IAM.
