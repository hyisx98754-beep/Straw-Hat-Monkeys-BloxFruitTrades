const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type"
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {...cors, "Content-Type":"application/json"}
  });
}

export default {
  async fetch(request) {
    if (request.method === "OPTIONS") return new Response(null, {status:204, headers:cors});
    const url = new URL(request.url);
    if (url.pathname === "/health") return json({ok:true, service:"Roblox profile verifier"});
    if (url.pathname !== "/verify" || request.method !== "POST") return json({error:"Not found"},404);
    try {
      const body = await request.json();
      const username = String(body.username || "").trim().replace(/^@/,"");
      const code = String(body.code || "").trim().toUpperCase();
      if (!/^[a-zA-Z0-9_]{3,20}$/.test(username) || !/^SHM-[A-Z0-9]{8}$/.test(code)) {
        return json({error:"Invalid username or code."},400);
      }
      const lookupResponse = await fetch("https://users.roblox.com/v1/usernames/users", {
        method:"POST",
        headers:{"Content-Type":"application/json","Accept":"application/json"},
        body:JSON.stringify({usernames:[username],excludeBannedUsers:false})
      });
      if (!lookupResponse.ok) return json({error:"Roblox lookup failed. Try again."},502);
      const lookup = await lookupResponse.json();
      const user = (lookup.data || []).find(x =>
        String(x.name || "").toLowerCase() === username.toLowerCase() ||
        String(x.requestedUsername || "").toLowerCase() === username.toLowerCase()
      );
      if (!user || !user.id) return json({error:"Roblox username not found."},404);
      const profileResponse = await fetch("https://users.roblox.com/v1/users/" + encodeURIComponent(user.id));
      if (!profileResponse.ok) return json({error:"Could not read the public Roblox profile."},502);
      const profile = await profileResponse.json();
      const description = String(profile.description || "");
      const escaped = code.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
      const match = new RegExp("(^|[^A-Z0-9])" + escaped + "($|[^A-Z0-9])","i").test(description);
      return json({
        verified:match,
        username:profile.name,
        displayName:profile.displayName,
        userId:String(profile.id),
        descriptionContainsCode:match,
        message:match ? "Verification code found in the Roblox profile description." : "Code not found in the Roblox profile description yet."
      });
    } catch (error) {
      return json({error:error.message || "Verification error."},500);
    }
  }
};