(() => {
  "use strict";
  const C=window.BF_CATALOG||{}, $=s=>document.querySelector(s);
  const state={category:"All",query:"",form:"regular",mine:[],theirs:[]};
  const items=[
    ...(C.fruits||[]).map(name=>({name,category:"Fruits",kind:"Fruit"})),
    ...(C.limited||[]).map(name=>({name,category:"Skins",kind:"Limited skin"})),
    ...(C.passes||[]).map(name=>({name,category:"Gamepasses",kind:"Gamepass"}))
  ];
  // Values copied from the visible Gameful value list; unknown values stay blank.
  const regularValues={
    "Dragon (West)":3780000000,"Dragon (East)":3240000000,"Kitsune":540000000,
    "Magnet":360000000,"Venom":120000000,"Control":90000000,"Tiger":80000000,
    "Yeti":70000000,"Gas":60000000,"Dough":30000000,"Lightning":20000000,
    "T-Rex":20000000,"Pain":10000000,"Gravity":10000000,"Mammoth":10000000,
    "Spirit":10000000,"Portal":10000000,"Buddha":10000000,"Shadow":6500000,
    "Blizzard":5000000,"Phoenix":2750000,"Sound":2500000,"Creation":2000000,"Spider":1500000
  };
  const permanentValues={"Dragon (West)":7470000000,"Dragon (East)":7470000000,"Venom":4470000000};
  const images={"Dragon (West)":"https://bloxfruitsvalues.com/media/bb/bbe7a328bff2ff55843ded780eb26b8a.webp?format=webp&v=unmarked-v1&w=512","Dragon (East)":"https://bloxfruitsvalues.com/media/c8/c8bf0f9c4b5577d113bbffe22dab99b3.webp?format=webp&v=unmarked-v1&w=512","Kitsune":"https://bloxfruitsvalues.com/media/47/474717ad37134c9724d1efd6db013685.webp?format=webp&v=unmarked-v1&w=512","Magnet":"https://bloxfruitsvalues.com/media/60/60bcd8a13e511041f478d0902fcd17f7.webp?format=webp&v=unmarked-v1&w=512","Venom":"https://bloxfruitsvalues.com/media/6e/6ed6335099dce2117a0afa51fd15cd9f.png?format=webp&v=unmarked-v1&w=512","Control":"https://bloxfruitsvalues.com/media/41/41ddcb1e5dba34a35a010c7d6cb45800.webp?format=webp&v=unmarked-v1&w=512","Tiger":"https://bloxfruitsvalues.com/media/ca/ca2622cf35c150c9ad0e4d745a179299.webp?format=webp&v=unmarked-v1&w=512","Yeti":"https://bloxfruitsvalues.com/media/d5/d58ffc4f27341d91ab164d0cfe155dcb.webp?format=webp&v=unmarked-v1&w=512"};
  const fmt=n=>n>=1e9?(n/1e9).toFixed(2)+"B":n>=1e6?(n/1e6).toFixed(2)+"M":n>=1e3?(n/1e3).toFixed(1)+"K":String(n);
  const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const getValue=(name,form="regular")=>(form==="permanent"?permanentValues[name]:regularValues[name])??null;const itemForm=x=>x.category==="Fruits"?state.form:"regular";
  function go(id){
    document.querySelectorAll(".page").forEach(p=>p.classList.toggle("hidden",p.id!==id));
    document.querySelectorAll("[data-page]").forEach(b=>b.classList.toggle("active",b.dataset.page===id));
    if(id==="catalog")renderCatalog();if(id==="analyzer")renderCalc();
  }
  document.querySelectorAll("[data-page]").forEach(b=>b.addEventListener("click",()=>go(b.dataset.page)));
  $("#explore")?.addEventListener("click",()=>go("catalog"));
  $("#menu")?.addEventListener("click",()=>{const n=$("#nav");n.style.display=n.style.display==="flex"?"none":"flex"});
  document.querySelectorAll("[data-filter]").forEach(b=>b.addEventListener("click",()=>{
    state.category=b.dataset.filter;
    document.querySelectorAll("[data-filter]").forEach(x=>x.classList.toggle("active",x===b));
    renderCatalog();
  }));
  $("#search")?.addEventListener("input",e=>{state.query=e.target.value.toLowerCase();renderCatalog()});
  $("#form-toggle")?.addEventListener("click",()=>{
    state.form=state.form==="regular"?"permanent":"regular";
    $("#form-toggle").textContent=state.form==="regular"?"Show permanent values":"Show regular values";
    renderCatalog();
  });
  function renderCatalog(){
    const visible=items.filter(x=>(state.category==="All"||x.category===state.category)&&x.name.toLowerCase().includes(state.query));
    $("#count").textContent=visible.length+" items";
    $("#items").innerHTML=visible.map((x,i)=>{
      const form=itemForm(x),value=getValue(x.name,form),src=images[x.name];
      const art=src?'<img loading="lazy" src="'+src+'" alt="'+esc(x.name)+'" onerror="this.parentElement.innerHTML=\'<span class=&quot;art-fallback&quot;>✦</span>\'">':'<span class="art-fallback">✦</span>';
      return '<article class="item" style="animation:enter .3s '+Math.min(i,10)*.02+'s both"><div class="item-top"><div class="item-icon art">'+art+'</div><span class="tag">'+esc(x.kind)+'</span></div><h3>'+esc(x.name)+'</h3><div class="item-foot"><span>'+(state.form==="regular"?"Regular":"Permanent")+'</span><span class="value">'+(value===null?"Not verified":fmt(value))+'</span></div><div class="item-actions"><button data-add="mine" data-name="'+esc(x.name)+'" data-form="'+form+'">+ My offer</button><button data-add="theirs" data-name="'+esc(x.name)+'" data-form="'+form+'">+ Their offer</button></div></article>';
    }).join("")||'<div class="empty">No items match your search.</div>';
    $("#items").querySelectorAll("[data-add]").forEach(b=>b.addEventListener("click",()=>{
      (b.dataset.add==="mine"?state.mine:state.theirs).push({name:b.dataset.name,form:b.dataset.form||"regular"});
      go("analyzer");
    }));
  }
  const total=arr=>arr.reduce((sum,item)=>sum+(getValue(item.name,item.form)||0),0);
  function side(key,arr){
    return '<div class="calc-side"><div class="calc-title"><h3>'+(key==="mine"?"Your offer":"Their offer")+'</h3><span class="value">'+fmt(total(arr))+'</span></div><div class="calc-list">'+(arr.map((item,i)=>{
      const v=getValue(item.name,item.form);
      return '<div class="calc-item"><span>'+esc(item.name)+' <small>('+item.form+')</small></span><b>'+(v===null?"Not verified":fmt(v))+'</b><button data-remove="'+key+'" data-index="'+i+'" aria-label="Remove">×</button></div>';
    }).join("")||'<p class="muted">Add items from the catalogue or search below.</p>')+'</div><small>'+arr.filter(x=>getValue(x.name,x.form)===null).length+' item(s) without a verified value.</small></div>';
  }
  function renderCalc(){
    const host=$("#calc-columns");if(!host)return;
    host.innerHTML=side("mine",state.mine)+side("theirs",state.theirs);
    host.querySelectorAll("[data-remove]").forEach(b=>b.addEventListener("click",()=>{
      (b.dataset.remove==="mine"?state.mine:state.theirs).splice(+b.dataset.index,1);renderCalc();
    }));
    const a=total(state.mine),b=total(state.theirs),unknown=[...state.mine,...state.theirs].some(x=>getValue(x.name,x.form)===null),r=$("#calc-result");
    if(!state.mine.length||!state.theirs.length)r.textContent="Add items to both sides to compare.";
    else if(unknown)r.textContent="Some items have no verified value. The comparison excludes those items.";
    else if(a>b)r.textContent="WIN for you · +"+fmt(a-b);
    else if(a<b)r.textContent="LOSS for you · −"+fmt(b-a);
    else r.textContent="FAIR TRADE · Equal value";
  }
  const search=$("#calc-search"),suggest=$("#calc-suggestions");
  search?.addEventListener("input",()=>{
    const q=search.value.toLowerCase();
    suggest.innerHTML=items.filter(x=>x.name.toLowerCase().includes(q)).slice(0,10).map(x=>'<button data-pick="'+esc(x.name)+'">'+esc(x.name)+' <span>'+(getValue(x.name,x.category==="Fruits"?state.form:"regular")===null?"Not verified":fmt(getValue(x.name,x.category==="Fruits"?state.form:"regular")))+'</span></button>').join("");
    suggest.querySelectorAll("[data-pick]").forEach(b=>b.addEventListener("click",()=>{
      ( ($("#add-side").value==="mine")?state.mine:state.theirs).push({name:b.dataset.pick,form:(items.find(x=>x.name===b.dataset.pick)?.category==="Fruits"?state.form:"regular")});
      search.value="";suggest.innerHTML="";renderCalc();
    }));
  });
  const sync=$("#sync-status");if(sync)sync.textContent="CATALOG READY";
  const last=$("#last-check");if(last)last.textContent="Sync service not deployed";
  renderCatalog();renderCalc();
})();