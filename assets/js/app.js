(() => {
  "use strict";
  const API = "https://bloxfruitstrades-sync.hyisx98754.workers.dev";
  const $ = s => document.querySelector(s);
  const state = { category:"All", query:"", form:"regular", mine:[], theirs:[] };
  let items = [];
  const normalizeName = name => String(name || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const knownCategories = new Map([
    ...(window.BF_CATALOG?.fruits || []).map(name => [normalizeName(name), "Fruits"]),
    ...(window.BF_CATALOG?.limited || []).map(name => [normalizeName(name), "Skins"]),
    ...(window.BF_CATALOG?.passes || []).map(name => [normalizeName(name), "Gamepasses"])
  ]);
  function fallbackCatalog() {
    const catalog = window.BF_CATALOG || {};
    return [
      ...(catalog.fruits || []).map(name => ({ name, category:"Fruits" })),
      ...(catalog.limited || []).map(name => ({ name, category:"Skins" })),
      ...(catalog.passes || []).map(name => ({ name, category:"Gamepasses" }))
    ].map(x => ({ ...x, regular:null, regularMax:null, permanent:null, demand:null, image:null }));
  }
  items = fallbackCatalog();
  const fmt = n => n == null ? "Not listed" : n >= 1e9 ? (n/1e9).toFixed(2)+"B" : n >= 1e6 ? (n/1e6).toFixed(2)+"M" : n >= 1e3 ? (n/1e3).toFixed(1)+"K" : String(n);
  const esc = s => String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  function numberValue(s) {
    if (!s || /^(O\/C|N\/A)$/i.test(s.trim())) return null;
    const m=s.replace(/,/g,"").match(/([\d.]+)\s*([KMB])?/i);
    if(!m)return null;
    return Number(m[1])*({K:1e3,M:1e6,B:1e9}[String(m[2]||"").toUpperCase()]||1);
  }
  function extractItemImage(anchor, card, sourceBase) {
    const candidates = [];
    const visited = new Set();
    const itemName = (anchor.textContent || "").replace(/\s+/g, " ").trim().toLowerCase();

    function add(value, priority = 0, depth = 0, label = "") {
      if (!value) return;
      const raw = String(value).trim().replace(/^["']|["']$/g, "");
      if (!raw || /^(data:|blob:|javascript:|about:)/i.test(raw)) return;
      try {
        const url = new URL(raw, sourceBase + "/value-list");
        if (!/^https?:$/.test(url.protocol)) return;

        const officialCdn = url.hostname === "cdn.vaultedvaluesx.com" && /\/items\//i.test(url.pathname);
        const legacyOfficial = url.hostname === "static.wixstatic.com" && /\/media\//i.test(url.pathname);
        if (!officialCdn && !legacyOfficial) return;

        const webp = /\.webp(?:$|\?)/i.test(url.href);
        const labelMatch = label && itemName && label.toLowerCase().includes(itemName);
        const score = (officialCdn ? 10000 : 1000) + (webp ? 100 : 0) +
          (labelMatch ? 500 : 0) + priority - depth * 40;
        candidates.push({ url: url.href, score });
      } catch (_) {}
    }

    function addSrcset(value, depth) {
      if (!value) return;
      for (const part of String(value).split(",")) {
        const pieces = part.trim().split(/\s+/);
        const descriptor = pieces[1] || "";
        const size = Number((descriptor.match(/^(\d+(?:\.\d+)?)(w|x)$/i) || [])[1] || 0);
        add(pieces[0], Math.min(size, 2000) / 10, depth);
      }
    }

    let node = anchor;
    for (let depth = 0; node && depth < 9; depth++, node = node.parentElement) {
      if (visited.has(node)) continue;
      visited.add(node);

      const text = (node.textContent || "").replace(/\s+/g, " ");
      if (depth > 2 && text.length > 900) break;

      const elements = [];
      if (node.matches?.('a[href],img,source,[style*="background"],[data-src],[data-image],[data-img],[data-background],[data-bg]')) {
        elements.push(node);
      }
      elements.push(...node.querySelectorAll(
        'a[href],img,source,[data-src],[data-lazy-src],[data-original],[data-image],[data-img],[data-url],[data-background],[data-bg],[style*="background"]'
      ));

      for (const el of elements) {
        const alt = el.getAttribute("alt") || el.getAttribute("title") || "";
        const priority = el.matches?.("img,source") ? 20 : 0;

        for (const attr of [
          "data-src","data-lazy-src","data-original","data-image","data-img",
          "data-url","data-background","data-bg","src"
        ]) {
          add(el.getAttribute(attr), priority + (attr === "src" ? 2 : 12), depth, alt);
        }

        addSrcset(el.getAttribute("data-srcset"), depth);
        addSrcset(el.getAttribute("srcset"), depth);

        const style = el.getAttribute("style") || "";
        for (const match of style.matchAll(/url\((['"]?)(.*?)\1\)/gi)) {
          add(match[2], priority + 8, depth, alt);
        }
      }

      if (depth >= 1 && /Normal\s*[·•]?\s*Value/i.test(text) &&
          (/Demand/i.test(text) || /O\/C|N\/A/i.test(text)) && text.length <= 900) {
        if (candidates.length) break;
      }
    }

    candidates.sort((a, b) => b.score - a.score);
    return candidates[0]?.url || null;
  }

  function parseSource(html) {
    const doc = new DOMParser().parseFromString(html, "text/html");
    const found = new Map();
    const sourceBase = "https://blox-fruits.vaultedvaluesx.com";
    const anchors = [...doc.querySelectorAll("a")];

    for (const a of anchors) {
      const rawName = (a.textContent || "").replace(/\s+/g, " ").trim();
      if (!rawName || rawName.length > 90) continue;

      // The source appends its category label directly to some item links:
      // e.g. "EclipseLimited" and "Fruit NotifierGamepass".
      const suffix = rawName.match(/\s*(Limited|Gamepass|Mythical|Legendary|Rare|Uncommon|Common)\s*$/i);
      const name = suffix ? rawName.slice(0, suffix.index).trim() : rawName;
      if (!name || /^(image|limited|mythical|legendary|rare|uncommon|common|gamepass)$/i.test(name)) continue;

      let node = a, candidate = null;
      for (let depth = 0; node && depth < 8; depth++, node = node.parentElement) {
        const t = (node.textContent || "").replace(/\s+/g, " ");
        if (t.length > 650) break;
        if (/Normal\s*[·•]?\s*Value/i.test(t) && (/Demand/i.test(t) || /O\/C|N\/A/i.test(t))) {
          candidate = { node, text: t };
          break;
        }
      }
      if (!candidate) continue;

      const t = candidate.text;
      const normal = t.match(/Normal\s*[·•]?\s*Value\s*([\d,.]+\s*[KMB]?|O\/C|N\/A)(?:\s*[–-]\s*([\d,.]+\s*[KMB]?))?/i);
      if (!normal) continue;
      const perm = t.match(/Permanent\s*[·•]?\s*Value\s*([\d,.]+\s*[KMB]?|O\/C|N\/A)/i);
      const demand = t.match(/Demand\s*(\d+)\s*\/\s*10/i);

      // Gamepass must be checked before "Mythical"/"Legendary":
      // those words are part of the names "Mythical Scrolls" and "Legendary Scrolls".
      const categoryText = suffix?.[1] ||
        ( /\bGamepass\b/i.test(t) ? "Gamepass" :
          /\bLimited\b/i.test(t) ? "Limited" :
          (t.match(/\b(Mythical|Legendary|Rare|Uncommon|Common)\b/i) || [])[1] || "Other" );

      const image = extractItemImage(a, candidate.node, sourceBase);

      const record = {
        name,
        category: categoryText,
        regular: numberValue(normal[1]),
        regularMax: normal[2] ? numberValue(normal[2]) : null,
        permanent: perm ? numberValue(perm[1]) : null,
        demand: demand ? Number(demand[1]) : null,
        image
      };
      if (!found.has(name) || (record.regular !== null && found.get(name).regular === null)) {
        found.set(name, record);
      }
    }
    return [...found.values()];
  }
  function go(id) {
    document.querySelectorAll(".page").forEach(p=>p.classList.toggle("hidden",p.id!==id));
    document.querySelectorAll("[data-page]").forEach(b=>b.classList.toggle("active",b.dataset.page===id));
    if(id==="catalog")renderCatalog();
    if(id==="analyzer")renderCalc();
  }
  document.querySelectorAll("[data-page]").forEach(b=>b.addEventListener("click",()=>go(b.dataset.page)));
  $("#explore")?.addEventListener("click",()=>go("catalog"));
  $("#menu")?.addEventListener("click",()=>{const n=$("#nav");n.style.display=n.style.display==="flex"?"none":"flex";});
  document.querySelectorAll("[data-filter]").forEach(b=>b.addEventListener("click",()=>{
    state.category=b.dataset.filter;
    document.querySelectorAll("[data-filter]").forEach(x=>x.classList.toggle("active",x===b));
    renderCatalog();
  }));
  $("#search")?.addEventListener("input",e=>{state.query=e.target.value.toLowerCase();renderCatalog();});
  $("#form-toggle")?.addEventListener("click",()=>{
    state.form=state.form==="regular"?"permanent":"regular";
    $("#form-toggle").textContent=state.form==="regular"?"Show permanent values":"Show regular values";
    renderCatalog();
  });
  function value(x,form){return form==="permanent"?x.permanent:x.regular;}
  function itemForm(x){return x.category==="Fruits" ? state.form : "regular";}
  function renderCatalog(){
    const visible=items.filter(x=>(state.category==="All"||x.category===state.category)&&x.name.toLowerCase().includes(state.query));
    $("#count").textContent=visible.length+" items";
    $("#items").innerHTML=visible.map((x,i)=>{
      const form=itemForm(x),v=value(x,form);
      const art=x.image?'<img loading="lazy" src="'+esc(x.image)+'" alt="'+esc(x.name)+'" onerror="this.parentElement.innerHTML=\'<span class=&quot;art-fallback&quot;>✦</span>\'">':'<span class="art-fallback">✦</span>';
      return '<article class="item" style="animation:enter .3s '+Math.min(i,10)*.02+'s both"><div class="item-top"><div class="item-icon art">'+art+'</div><span class="tag">'+esc(x.category)+'</span></div><h3>'+esc(x.name)+'</h3><div class="item-foot"><span>'+(form==="permanent"?"Permanent":"Normal")+(x.demand!==null?' · Demand '+x.demand+'/10':'')+'</span><span class="value">'+fmt(v)+'</span></div><div class="item-actions"><button data-add="mine" data-name="'+esc(x.name)+'" data-form="'+form+'">+ My offer</button><button data-add="theirs" data-name="'+esc(x.name)+'" data-form="'+form+'">+ Their offer</button></div></article>';
    }).join("")||'<div class="empty">No verified items match your search.</div>';
    $("#items").querySelectorAll("[data-add]").forEach(b=>b.addEventListener("click",()=>{
      (b.dataset.add==="mine"?state.mine:state.theirs).push({name:b.dataset.name,form:b.dataset.form});
      go("analyzer");
    }));
  }
  const getItem=name=>items.find(x=>x.name===name);
  const itemValue=i=>{const x=getItem(i.name);return x?value(x,i.form):null;};
  const total=arr=>arr.reduce((sum,i)=>sum+(itemValue(i)||0),0);
  function side(key,arr){
    return '<div class="calc-side"><div class="calc-title"><h3>'+(key==="mine"?"Your offer":"Their offer")+'</h3><span class="value">'+fmt(total(arr))+'</span></div><div class="calc-list">'+(arr.map((i,n)=>'<div class="calc-item"><span>'+esc(i.name)+' <small>('+i.form+')</small></span><b>'+fmt(itemValue(i))+'</b><button data-remove="'+key+'" data-index="'+n+'" aria-label="Remove">×</button></div>').join("")||'<p class="muted">Add items from the catalogue or search below.</p>')+'</div><small>'+arr.filter(i=>itemValue(i)===null).length+' item(s) without a numeric value.</small></div>';
  }
  function renderCalc(){
    const host=$("#calc-columns");if(!host)return;
    host.innerHTML=side("mine",state.mine)+side("theirs",state.theirs);
    host.querySelectorAll("[data-remove]").forEach(b=>b.addEventListener("click",()=>{
      (b.dataset.remove==="mine"?state.mine:state.theirs).splice(+b.dataset.index,1);renderCalc();
    }));
    const a=total(state.mine),b=total(state.theirs),unknown=[...state.mine,...state.theirs].some(i=>itemValue(i)===null),r=$("#calc-result");
    if(!state.mine.length||!state.theirs.length)r.textContent="Add items to both sides to compare.";
    else if(unknown)r.textContent="Some items have no numeric value. The comparison excludes those items.";
    // "Mine" is what you give; "Theirs" is what you receive.
    // Receiving more value is a WIN; giving more value is a LOSS.
    else if(a>b)r.textContent="LOSS for you · −"+fmt(a-b);
    else if(a<b)r.textContent="WIN for you · +"+fmt(b-a);
    else r.textContent="FAIR TRADE · Equal value";
  }
  const search=$("#calc-search"),suggest=$("#calc-suggestions");
  search?.addEventListener("input",()=>{
    const q=search.value.toLowerCase();
    suggest.innerHTML=items.filter(x=>x.name.toLowerCase().includes(q)).slice(0,12).map(x=>'<button data-pick="'+esc(x.name)+'">'+esc(x.name)+' <span>'+fmt(value(x,x.category==="Fruits"?state.form:"regular"))+'</span></button>').join("");
    suggest.querySelectorAll("[data-pick]").forEach(b=>b.addEventListener("click",()=>{
      const x=getItem(b.dataset.pick),form=x&&x.category==="Fruits"?state.form:"regular";
      ($("#add-side").value==="mine"?state.mine:state.theirs).push({name:b.dataset.pick,form});
      search.value="";suggest.innerHTML="";renderCalc();
    }));
  });
  async function load(){
    const status=$("#sync-status"),last=$("#last-check");
    let imageItems = {};
    if(status)status.textContent="CONNECTING";
    try {
      const imageRes = await fetch("data/images.json?reload="+Date.now(), { cache:"no-store" });
      if(imageRes.ok) {
        const imageManifest = await imageRes.json();
        imageItems = imageManifest.items || {};
      }
    } catch (imageError) {
      console.warn("BloxFruitTrades image manifest:", imageError);
    }
    try {
      const [sourceRes,metaRes]=await Promise.all([
        fetch(API+"/api/source",{cache:"no-store"}),
        fetch(API+"/api/meta",{cache:"no-store"})
      ]);
      if(!sourceRes.ok)throw new Error("Worker source HTTP "+sourceRes.status);
      const html=await sourceRes.text();
      const parsed=parseSource(html);
      if(parsed.length<20)throw new Error("Only "+parsed.length+" items parsed; refusing to replace catalogue with incomplete data.");
      items=parsed.map(x=>{
        const known = knownCategories.get(normalizeName(x.name));
        const parsedCategory = x.category==="Gamepass" ? "Gamepasses" :
          x.category==="Limited" ? "Skins" :
          ["Mythical","Legendary","Rare","Uncommon","Common"].includes(x.category) ? "Fruits" : "Other";
        return {
          ...x,
          category: known || parsedCategory,
          image: imageItems[normalizeName(x.name)] || x.image || null
        };
      });
      const meta=metaRes.ok?await metaRes.json():null;
      if(status)status.textContent="LIVE · "+items.length+" ITEMS";
      if(last)last.textContent=meta?.meta?.updatedAt?new Date(meta.meta.updatedAt).toLocaleString():"Source downloaded";
      const stat=document.querySelector(".stats .stat strong");
      if(stat)stat.textContent=items.length;
      renderCatalog();renderCalc();
    } catch(err) {
      if(status)status.textContent="SYNC ERROR";
      if(last)last.textContent=err.message;
      if(!items.length) items=fallbackCatalog();
      items = items.map(x => ({
        ...x,
        image: imageItems[normalizeName(x.name)] || x.image || null
      }));
      renderCatalog();renderCalc();
      console.error("BloxFruitTrades sync:",err);
    }
  }
  renderCatalog();renderCalc();load();
})();
