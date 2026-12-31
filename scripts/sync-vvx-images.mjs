import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const ORIGIN = "https://blox-fruits.vaultedvaluesx.com";
const LIST_URL = ORIGIN + "/value-list";
const IMAGE_DIR = "assets/images/items";
const MANIFEST_FILE = "data/images.json";
const USER_AGENT = "Mozilla/5.0 (compatible; StrawHatMonkeysImageSync/1.0; +https://github.com/hyisx98754-beep/Straw-Hat-Monkeys-BloxFruitTrades)";

function decode(value = "") {
  return String(value)
    .replace(/&amp;/gi, "&")
    .replace(/&#x2F;/gi, "/")
    .replace(/&#47;/gi, "/")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
}

function stripTags(value = "") {
  return decode(String(value).replace(/<[^>]*>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeName(value = "") {
  return stripTags(value).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function safeFile(value = "") {
  return String(value).toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "") || "item";
}

function getAttribute(tag, name) {
  const re = new RegExp("\\b" + name + "\\s*=\\s*(['\"])(.*?)\\1", "i");
  const match = tag.match(re);
  return match ? decode(match[2]) : "";
}

async function fetchText(url) {
  let lastError;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const response = await fetch(url, {
        headers: {
          "user-agent": USER_AGENT,
          "accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          "accept-language": "en-US,en;q=0.9"
        },
        signal: AbortSignal.timeout(25000)
      });
      if (!response.ok) throw new Error("HTTP " + response.status + " for " + url);
      return await response.text();
    } catch (error) {
      lastError = error;
      await new Promise(resolve => setTimeout(resolve, attempt * 1200));
    }
  }
  throw lastError;
}

function extractItemLinks(html) {
  const found = new Map();
  for (const match of html.matchAll(/<a\b[^>]*>[\s\S]*?<\/a>/gi)) {
    const tag = match[0];
    const openTag = tag.slice(0, tag.indexOf(">") + 1);
    const rawHref = getAttribute(openTag, "href");
    if (!rawHref) continue;

    try {
      const url = new URL(rawHref, ORIGIN);
      if (url.hostname !== "blox-fruits.vaultedvaluesx.com") continue;
      const parts = url.pathname.split("/").filter(Boolean);
      const at = parts.indexOf("items");
      if (at < 0 || !parts[at + 1]) continue;

      const slug = decodeURIComponent(parts[at + 1]);
      const rawLabel = stripTags(tag.slice(tag.indexOf(">") + 1, tag.lastIndexOf("</a>")));
      const label = rawLabel
        .replace(/\s*(Limited|Gamepass|Mythical|Legendary|Rare|Uncommon|Common)\s*$/i, "")
        .trim();
      const validLabel = label && label.length <= 90 &&
        !/^(image|limited|mythical|legendary|rare|uncommon|common|gamepass)$/i.test(label)
        ? label : null;

      const old = found.get(slug);
      found.set(slug, {
        slug,
        url: url.href,
        label: validLabel || old?.label || null
      });
    } catch {}
  }
  return [...found.values()];
}

function extractImageUrl(html, itemName) {
  const candidates = [];
  const name = normalizeName(itemName);

  function add(raw, score = 0, label = "") {
    if (!raw) return;
    let value = decode(raw).trim().replace(/\\u002f/gi, "/").replace(/\\\//g, "/");
    value = value.replace(/^["']|["']$/g, "");
    if (value.startsWith("//")) value = "https:" + value;
    try {
      const url = new URL(value, ORIGIN);
      if (url.protocol !== "https:") return;
      const vvxCdn = url.hostname === "cdn.vaultedvaluesx.com" && /\/items\//i.test(url.pathname);
      const vvxLegacy = url.hostname === "static.wixstatic.com" && /\/media\//i.test(url.pathname);
      if (!vvxCdn && !vvxLegacy) return;
      if (!/\.(webp|png|jpe?g|avif)(?:$|\?)/i.test(url.href)) return;
      const labelMatch = label && name && normalizeName(label).includes(name);
      candidates.push({
        url: url.href,
        score: (vvxCdn ? 10000 : 1000) + (labelMatch ? 500 : 0) + (url.pathname.endsWith(".webp") ? 100 : 0) + score
      });
    } catch {}
  }

  for (const tagMatch of html.matchAll(/<meta\b[^>]*>/gi)) {
    const tag = tagMatch[0];
    const key = (getAttribute(tag, "property") || getAttribute(tag, "name")).toLowerCase();
    if (key === "og:image" || key === "twitter:image") add(getAttribute(tag, "content"), 50);
  }

  for (const tagMatch of html.matchAll(/<(?:img|source|a)\b[^>]*>/gi)) {
    const tag = tagMatch[0];
    const label = getAttribute(tag, "alt") || getAttribute(tag, "title") || "";
    const labelScore = /artwork|item image/i.test(label) ? 200 : 0;
    for (const attr of ["href", "src", "data-src", "data-lazy-src", "data-original", "data-image", "srcset", "data-srcset"]) {
      const value = getAttribute(tag, attr);
      if (!value) continue;
      if (attr.includes("srcset")) {
        for (const part of value.split(",")) add(part.trim().split(/\s+/)[0], labelScore, label);
      } else {
        add(value, labelScore, label);
      }
    }
  }

  const decodedHtml = html.replace(/\\u002f/gi, "/").replace(/\\\//g, "/");
  for (const match of decodedHtml.matchAll(/https:\/\/(?:cdn\.vaultedvaluesx\.com\/items\/|static\.wixstatic\.com\/media\/)[^"'<>\\\s)]+/gi)) {
    add(match[0], 0);
  }

  candidates.sort((a, b) => b.score - a.score);
  return candidates[0]?.url || null;
}

function extensionFor(url) {
  const pathName = new URL(url).pathname;
  const match = pathName.match(/\.(webp|png|jpe?g|avif)(?:$|\/)/i);
  return match ? "." + match[1].toLowerCase().replace("jpeg", "jpg") : ".webp";
}

async function mapLimit(items, limit, fn) {
  let index = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (index < items.length) {
      const current = items[index++];
      await fn(current);
    }
  });
  await Promise.all(workers);
}

async function main() {
  console.log("Downloading current VVX Blox Fruits list...");
  const listHtml = await fetchText(LIST_URL);
  const itemLinks = extractItemLinks(listHtml);
  console.log("Found " + itemLinks.length + " item pages.");

  if (itemLinks.length < 40) {
    throw new Error("The source returned only " + itemLinks.length + " item links. Keeping the existing image manifest untouched.");
  }

  let previous = { items: {} };
  try {
    previous = JSON.parse(await readFile(MANIFEST_FILE, "utf8"));
  } catch {}
  const imageMap = { ...(previous.items || {}) };
  await mkdir(IMAGE_DIR, { recursive: true });

  let refreshed = 0;
  let missing = 0;
  const failures = [];

  await mapLimit(itemLinks, 6, async item => {
    try {
      const html = await fetchText(item.url);
      const heading = html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
      const title = heading ? stripTags(heading[1]) : item.slug.replace(/-/g, " ");
      const imageUrl = extractImageUrl(html, title);
      if (!imageUrl) {
        missing++;
        return;
      }

      const response = await fetch(imageUrl, {
        headers: { "user-agent": USER_AGENT },
        signal: AbortSignal.timeout(25000)
      });
      if (!response.ok) throw new Error("Image HTTP " + response.status);
      const contentType = (response.headers.get("content-type") || "").toLowerCase();
      if (!contentType.startsWith("image/")) throw new Error("Unexpected image type: " + contentType);

      const ext = extensionFor(imageUrl);
      const filename = safeFile(item.slug) + ext;
      const relativePath = IMAGE_DIR + "/" + filename;
      const bytes = Buffer.from(await response.arrayBuffer());
      if (!bytes.length) throw new Error("Empty image response");
      await writeFile(relativePath, bytes);
      imageMap[normalizeName(title)] = relativePath;
      if (item.label) imageMap[normalizeName(item.label)] = relativePath;
      refreshed++;
    } catch (error) {
      failures.push(item.slug + ": " + error.message);
    }
  });

  if (refreshed === 0 && Object.keys(imageMap).length === 0) {
    throw new Error("No official item artworks could be downloaded. Existing catalog images were not replaced.");
  }

  const staticAliases = {
    "dragon east": "east dragon",
    "dragon west": "west dragon",
    "daydream portal": "day dream portal",
    "eclipse dragon": "eclipse",
    "ember dragon west": "ember west dragon",
    "empyrean kitsune": "galaxy empyrean kitsune",
    "frostbound dragon north": "frostbound dragon",
    "glacier eagle": "eagle glacier",
    "hellfire gas": "hellfire",
    "matrix eagle": "eagle matrix",
    "parrot eagle": "parrot",
    "rabid dog blade": "rabid dogblade",
    "requiem eagle": "eagle requiem",
    "vibes frame break": "vibe frame break",
    "werewolf tiger": "werewolf"
  };
  for (const [alias, canonical] of Object.entries(staticAliases)) {
    if (imageMap[canonical]) imageMap[alias] = imageMap[canonical];
  }

  const manifest = {
    source: "Vaulted Values X",
    sourceUrl: LIST_URL,
    updatedAt: new Date().toISOString(),
    discoveredItems: itemLinks.length,
    images: refreshed,
    items: imageMap
  };
  await writeFile(MANIFEST_FILE, JSON.stringify(manifest, null, 2) + "\n");
  console.log("Images downloaded: " + refreshed + "; no image found: " + missing + "; failures: " + failures.length);
  for (const failure of failures.slice(0, 20)) console.log("WARN " + failure);
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
