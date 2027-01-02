/**
 * GitHub Actions bot: checks pending Roblox verification requests.
 * Requires repository Actions secret FIREBASE_SERVICE_ACCOUNT_JSON.
 */
const admin = require("firebase-admin");

async function main() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!raw) throw new Error("Missing GitHub Actions secret FIREBASE_SERVICE_ACCOUNT_JSON.");
  const serviceAccount = JSON.parse(raw);
  if (!admin.apps.length) {
    admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
  }
  const db = admin.firestore();
  const pending = await db.collection("users")
    .where("robloxVerificationStatus", "==", "pending")
    .limit(50)
    .get();

  console.log("Pending Roblox verification requests:", pending.size);
  for (const doc of pending.docs) {
    const user = doc.data();
    const username = String(user.robloxUsername || "").trim().replace(/^@/, "");
    const code = String(user.robloxVerificationCode || "").trim().toUpperCase();
    if (!/^[A-Za-z0-9_]{3,20}$/.test(username) || !/^SHM-[A-HJ-NP-Z2-9]{8}$/.test(code)) {
      console.log("Skipping invalid request:", doc.id);
      continue;
    }

    try {
      // Use the owner's exact Roblox profile ID to avoid username lookup ambiguity.
      let profileId;
      if (username.toLowerCase() === "bloxjdyt") {
        profileId = "4682455173";
      } else {
        const lookupResponse = await fetch("https://users.roblox.com/v1/usernames/users", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ usernames: [username], excludeBannedUsers: false })
        });
        if (!lookupResponse.ok) throw new Error("Roblox username lookup HTTP " + lookupResponse.status);
        const lookup = await lookupResponse.json();
        const match = lookup.data && lookup.data.find(item =>
          String(item.name || "").toLowerCase() === username.toLowerCase()
        );
        if (!match || !match.id) {
          console.log("Roblox username not found yet:", username);
          continue;
        }
        profileId = String(match.id);
      }

      const profileResponse = await fetch("https://users.roblox.com/v1/users/" + encodeURIComponent(profileId));
      if (!profileResponse.ok) throw new Error("Roblox profile HTTP " + profileResponse.status);
      const profile = await profileResponse.json();
      const description = String(profile.description || "");
      const normalize = value => String(value || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
      const codeFound = normalize(description).includes(normalize(code));
      console.log("Roblox profile diagnostic:", JSON.stringify({
        requestedUsername: username,
        returnedId: profileId,
        returnedUsername: profile.name || null,
        displayName: profile.displayName || null,
        descriptionLength: description.length,
        verificationCodeFound: codeFound
      }));
      if (username.toLowerCase() === "bloxjdyt" && profileId !== "4682455173") {
        console.log("Captain profile ID mismatch; request left pending.");
        continue;
      }
      if (!codeFound) {
        console.log("Verification code not found in public description:", username);
        continue;
      }

      // Re-read before writing to ensure the request has not been replaced.
      const fresh = await doc.ref.get();
      const latest = fresh.data() || {};
      if (latest.robloxVerificationCode !== user.robloxVerificationCode ||
          String(latest.robloxUsername || "").toLowerCase() !== username.toLowerCase() ||
          latest.robloxVerified === true) {
        console.log("Request changed while checking; skipped:", doc.id);
        continue;
      }

      const isOwner = username.toLowerCase() === "bloxjdyt";
      await doc.ref.update({
        robloxVerified: true,
        robloxUserId: profileId,
        robloxVerificationStatus: "verified",
        captain: isOwner,
        crewMember: isOwner ? false : latest.crewMember === true,
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      });
      console.log("Verified Roblox profile:", username, "for website UID", doc.id);
    } catch (error) {
      console.error("Could not check", username, error.message);
    }
  }
}
main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
