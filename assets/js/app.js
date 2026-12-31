(() => {
  "use strict";
  const API = "https://bloxfruitstrades-sync.hyisx98754.workers.dev";
  const $ = s => document.querySelector(s);
  const state = { category:"All", query:"", form:"regular", mine:[], theirs:[] };
  let items = [];
  const fmt = n => n == null ? "Not listed" : n >= 1e9 ? (n/1e9).toFixed(2)+"B" : n >= 1e6 ? (n/1e6).toFixed(2)+"M" : n >= 1e3 ? (n/1e3).toFixed(1)+"K" : String(n);
  const esc = s => String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  function numberValue(s) {
    if (!s || /^(O\/C|N\/A)$/i.test(s.trim())) return null;
    const m=s.replace(/,/g,"").match(/([\d.]+)\s*([KMB])?/i);
    if(!m)return null;
    return Number(m[1])*({K:1e3,M:1e6,B:1e9}[String(m[2]||"").toUpperCase()]||1);
  }
  function parseSource(html) {
    const doc=new DOMParser().parseFromString(html,"text/html");
    const found=new Map();
    const anchors=[...doc.querySelectorAll("a")];
    for(const a of anchors) {
      const name=(a.textContent||"").replace(/\s+/g," ").trim();
      if(!name || name.length>65 || /^(image|limited|mythical|legendary|rare|uncommon|common|gamepass)$/i.test(name)) continue;
      let node=a, candidate=null;
      for(let depth=0;node && depth<8;depth++,node=node.parentElement) {
        const t=(node.textContent||"").replace(/\s+/g," ");
        if(t.length>650) break;
        if(/Normal\s*[·•]?\s*Value/i.test(t) && (/Demand/i.test(t)||/O\/C|N\/A/i.test(t))) { candidate={node,text:t}; break; }
      }
      if(!candidate) continue;
      const t=candidate.text;
      const normal=t.match(/Normal\s*[·•]?\s*Value\s*([\d,.]+\s*[KMB]?|O\/C|N\/A)(?:\s*[–-]\s*([\d,.]+\s*[KMB]?))?/i);
      if(!normal) continue;
      const perm=t.match(/Permanent\s*[·•]?\s*Value\s*([\d,.]+\s*[KMB]?|O\/C|N\/A)/i);
      const demand=t.match(/Demand\s*(\d+)\s*\/\s*10/i);
      const categoryText=t.match(/\b(Limited|Mythical|Legendary|Rare|Uncommon|Common|Gamepass)\b/i);
      const image=candidate.node.querySelector("img");
      const record={
        name,
        category:categoryText ? categoryText[1] : "Other",
        regular:numberValue(normal[1]),
        regularMax:normal[2] ? numberValue(normal[2]) : null,
        permanent:perm ? numberValue(perm[1]) : null,
        demand:demand ? Number(demand[1]) : null,
        image:image ? (image.currentSrc||image.src||image.getAttribute("src")) : null
      };
      if(!found.has(name) || (record.regular!==null && found.get(name).regular===null)) found.set(name,record);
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
    else if(a>b)r.textContent="WIN for you · +"+fmt(a-b);
    else if(a<b)r.textContent="LOSS for you · −"+fmt(b-a);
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
    if(status)status.textContent="CONNECTING";
    try {
      const [sourceRes,metaRes]=await Promise.all([
        fetch(API+"/api/source",{cache:"no-store"}),
        fetch(API+"/api/meta",{cache:"no-store"})
      ]);
      if(!sourceRes.ok)throw new Error("Worker source HTTP "+sourceRes.status);
      const html=await sourceRes.text();
      const parsed=parseSource(html);
      if(parsed.length<20)throw new Error("Only "+parsed.length+" items parsed; refusing to replace catalogue with incomplete data.");
      items=parsed.map(x=>({...x,category:x.category==="Gamepass"?"Gamepasses":x.category==="Limited"?"Skins":["Mythical","Legendary","Rare","Uncommon","Common"].includes(x.category)?"Fruits":x.category}));
      const meta=metaRes.ok?await metaRes.json():null;
      if(status)status.textContent="LIVE · "+items.length+" ITEMS";
      if(last)last.textContent=meta?.meta?.updatedAt?new Date(meta.meta.updatedAt).toLocaleString():"Source downloaded";
      const stat=document.querySelector(".stats .stat strong");
      if(stat)stat.textContent=items.length;
      renderCatalog();renderCalc();
    } catch(err) {
      if(status)status.textContent="SYNC ERROR";
      if(last)last.textContent=err.message;
      items=[];
      renderCatalog();renderCalc();
      console.error("BloxFruitTrades sync:",err);
    }
  }
  renderCatalog();renderCalc();load();
})();
