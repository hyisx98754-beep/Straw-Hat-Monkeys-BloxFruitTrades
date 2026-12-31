/**
 * Straw Hat Monkeys — Gameful source snapshot worker.
 * Requires a KV namespace binding named GAMEFUL_CACHE.
 * Cron trigger: every minute.
 */
const SOURCE = "https://bloxfruitsvalues.com/value-list";
const KEY = "bloxfruits-value-list-html";
export default {
  async scheduled(controller, env, ctx) {
    ctx.waitUntil(refresh(env));
  },
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/health") return json({ ok: true, service: "straw-hat-gameful-sync" });
    if (url.pathname !== "/source") return new Response("Not found", { status: 404 });
    const cached = await env.GAMEFUL_CACHE.get(KEY);
    if (!cached) return json({ ok: false, error: "No snapshot yet. Wait for the first scheduled refresh." }, 503);
    return new Response(cached, { headers: {
      "content-type": "text/html; charset=utf-8",
      "access-control-allow-origin": "*",
      "cache-control": "no-store",
      "x-source": "Gameful Blox Fruits Values"
    }});
  }
};
async function refresh(env) {
  const response = await fetch(SOURCE, { headers: { "user-agent": "StrawHatMonkeys/1.0 (community value sync)" } });
  if (!response.ok) throw new Error("Gameful returned " + response.status);
  const html = await response.text();
  await env.GAMEFUL_CACHE.put(KEY, html, { expirationTtl: 180 });
}
function json(value, status = 200) {
  return new Response(JSON.stringify(value), { status, headers: {
    "content-type": "application/json",
    "access-control-allow-origin": "*"
  }});
}
