/**
 * Straw Hat Monkeys — automatic Roblox profile verification.
 * Deploy as a Cloudflare Worker. Required secret: FIREBASE_SERVICE_ACCOUNT_JSON.
 * Never put the service-account JSON in this repository or browser code.
 */
const ALLOWED_ORIGIN = "https://hyisx98754-beep.github.io";
const ROBLOX_USERS = "https://users.roblox.com";

function cors(origin) {
  const allowed = origin === ALLOWED_ORIGIN;
  return {
    "Access-Control-Allow-Origin": allowed ? origin : ALLOWED_ORIGIN,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Vary": "Origin"
  };
}
function json(data, status, origin) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: { ...cors(origin), "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
  });
}
function b64url(bytes) {
  let binary = "";
  new Uint8Array(bytes).forEach(b => binary += String.fromCharCode(b));
  return btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}
function pemToBytes(pem) {
  const clean = pem.replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g, "");
  const raw = atob(clean);
  return Uint8Array.from(raw, c => c.charCodeAt(0));
}
async function serviceAccessToken(sa) {
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(new TextEncoder().encode(JSON.stringify({ alg: "RS256", typ: "JWT" })));
  const claims = b64url(new TextEncoder().encode(JSON.stringify({
    iss: sa.client_email,
    scope: "https://www.googleapis.com/auth/datastore",
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600
  })));
  const unsigned = header + "." + claims;
  const key = await crypto.subtle.importKey(
    "pkcs8", pemToBytes(sa.private_key),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]
  );
  const signature = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(unsigned));
  const assertion = unsigned + "." + b64url(signature);
  const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion })
  });
  const tokenData = await tokenResponse.json();
  if (!tokenResponse.ok || !tokenData.access_token) throw new Error("Firebase server authentication failed.");
  return tokenData.access_token;
}
async function firebaseUidFromIdToken(idToken, apiKey) {
  const response = await fetch("https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=" + encodeURIComponent(apiKey), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ idToken })
  });
  const data = await response.json();
  if (!response.ok || !data.users || !data.users[0] || !data.users[0].localId) {
    throw new Error("Your website session is invalid. Sign in again.");
  }
  return data.users[0].localId;
}
async function readRobloxProfile(username) {
  const lookup = await fetch(ROBLOX_USERS + "/v1/usernames/users", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ usernames: [username], excludeBannedUsers: false })
  });
  const lookupData = await lookup.json();
  const found = lookupData.data && lookupData.data[0];
  if (!lookup.ok || !found || !found.id) throw new Error("Roblox username not found. Check the spelling.");
  const profileResponse = await fetch(ROBLOX_USERS + "/v1/users/" + encodeURIComponent(found.id));
  const profile = await profileResponse.json();
  if (!profileResponse.ok) throw new Error("Could not read the public Roblox profile. Try again later.");
  return { id: String(found.id), name: found.name, description: String(profile.description || "") };
}
async function updateVerifiedUser(sa, accessToken, uid, robloxUserId) {
  const url = "https://firestore.googleapis.com/v1/projects/" + encodeURIComponent(sa.project_id) +
    "/databases/(default)/documents/users/" + encodeURIComponent(uid) +
    "?updateMask.fieldPaths=robloxVerified&updateMask.fieldPaths=robloxUserId&updateMask.fieldPaths=robloxVerificationStatus&updateMask.fieldPaths=updatedAt";
  const response = await fetch(url, {
    method: "PATCH",
    headers: { "Authorization": "Bearer " + accessToken, "Content-Type": "application/json" },
    body: JSON.stringify({
      fields: {
        robloxVerified: { booleanValue: true },
        robloxUserId: { stringValue: robloxUserId },
        robloxVerificationStatus: { stringValue: "verified" },
        updatedAt: { timestampValue: new Date().toISOString() }
      }
    })
  });
  if (!response.ok) {
    const error = await response.text();
    throw new Error("Could not save verification in Firebase: " + error.slice(0, 250));
  }
}
export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
    if (request.method !== "POST") return json({ verified: false, message: "Use POST." }, 405, origin);
    if (origin !== ALLOWED_ORIGIN) return json({ verified: false, message: "Origin not allowed." }, 403, origin);
    try {
      const authHeader = request.headers.get("Authorization") || "";
      const idToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
      if (!idToken) return json({ verified: false, message: "Sign in to your website account first." }, 401, origin);
      const body = await request.json();
      const username = String(body.robloxUsername || "").trim().replace(/^@/, "");
      const code = String(body.verificationCode || "").trim().toUpperCase();
      if (!/^[A-Za-z0-9_]{3,20}$/.test(username) || !/^SHM-[A-HJ-NP-Z2-9]{8}$/.test(code)) {
        return json({ verified: false, message: "Invalid Roblox username or verification code." }, 400, origin);
      }
      const sa = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON || "{}");
      if (!sa.client_email || !sa.private_key || !sa.project_id) {
        return json({ verified: false, message: "Worker setup is incomplete: add FIREBASE_SERVICE_ACCOUNT_JSON as a secret." }, 503, origin);
      }
      const apiKey = env.FIREBASE_WEB_API_KEY;
      if (!apiKey) return json({ verified: false, message: "Worker setup is missing FIREBASE_WEB_API_KEY." }, 503, origin);
      const uid = await firebaseUidFromIdToken(idToken, apiKey);
      const accessToken = await serviceAccessToken(sa);
      const docUrl = "https://firestore.googleapis.com/v1/projects/" + encodeURIComponent(sa.project_id) +
        "/databases/(default)/documents/users/" + encodeURIComponent(uid);
      const docResponse = await fetch(docUrl, { headers: { "Authorization": "Bearer " + accessToken } });
      if (!docResponse.ok) throw new Error("Your website profile was not found in Firestore.");
      const doc = await docResponse.json();
      const fields = doc.fields || {};
      const storedCode = fields.robloxVerificationCode && fields.robloxVerificationCode.stringValue || "";
      const storedName = fields.robloxUsername && fields.robloxUsername.stringValue || "";
      if (storedCode.toUpperCase() !== code || storedName.toLowerCase() !== username.toLowerCase()) {
        return json({ verified: false, message: "The submitted username/code does not match your saved verification request. Reopen the Roblox step and submit again." }, 400, origin);
      }
      if (fields.robloxVerified && fields.robloxVerified.booleanValue === true) {
        return json({ verified: true, robloxUserId: fields.robloxUserId.stringValue || "" }, 200, origin);
      }
      const roblox = await readRobloxProfile(username);
      if (!roblox.description.toUpperCase().includes(code)) {
        return json({ verified: false, message: "Code not found in the public Roblox About/description. Add it, save your profile, then try again." }, 422, origin);
      }
      await updateVerifiedUser(sa, accessToken, uid, roblox.id);
      return json({ verified: true, robloxUserId: roblox.id, robloxUsername: roblox.name }, 200, origin);
    } catch (error) {
      return json({ verified: false, message: error.message || "Verification failed. Try again." }, 500, origin);
    }
  }
};
