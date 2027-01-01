(() => {
  "use strict";
  const $ = (selector) => document.querySelector(selector);
  const gear = $("#settings-gear");
  const panel = $("#settings-panel");
  const layer = $("#site-dim-layer");
  const range = $("#brightness-range");
  const value = $("#brightness-value");
  const themeButton = $("#theme-toggle");
  const languageButton = $("#language-toggle");
  const logoutButton = $("#settings-logout");
  const accountButton = $("#settings-account");
  if (!gear || !panel || !layer || !range || !languageButton) return;

  const translations = {
    "Settings":"Configuración","Page brightness":"Brillo de la página","Adjust the website appearance":"Ajusta la apariencia del sitio",
    "Appearance":"Apariencia","Dark or light theme":"Tema oscuro o claro","Dark":"Oscuro","Light":"Claro",
    "Language":"Idioma","Choose website language":"Elige el idioma del sitio","My account":"Mi cuenta",
    "Profile and Roblox link":"Perfil y conexión con Roblox","Sign in / Link Roblox":"Iniciar sesión / Vincular Roblox",
    "Sign out":"Cerrar sesión","Close your current session":"Cierra tu sesión actual",
    "Settings are saved on this device.":"La configuración se guarda en este dispositivo.",
    "Overview":"Inicio","Catalog":"Catálogo","Market":"Mercado","Trade analyzer":"Calculadora de intercambios",
    "Chat":"Chat","Trades":"Intercambios","Link Roblox":"Vincular Roblox","THE TRADING INTELLIGENCE HUB":"EL CENTRO DE INTELIGENCIA DE INTERCAMBIOS",
    "Trade smarter.":"Intercambia con inteligencia.","Rule the seas.":"¡Domina los mares!",
    "Explore the Blox Fruits item universe, compare offers and make every trade count.":"Explora los objetos de Blox Fruits, compara ofertas y aprovecha cada intercambio.",
    "Explore the catalog ↗":"Explorar catálogo ↗","Open trade analyzer":"Abrir calculadora de intercambios",
    "Vaulted Values X items":"Objetos de Vaulted Values X","One source":"Una fuente","Trade analysis":"Análisis de intercambios",
    "THE ITEM DATABASE":"BASE DE DATOS DE OBJETOS","Trading catalog":"Catálogo de intercambios",
    "Browse fruits, permanent fruits, limited skins and gamepasses.":"Explora frutas, frutas permanentes, skins limitadas y pases de juego.",
    "Search any item...":"Buscar cualquier objeto...","All":"Todos","Fruits":"Frutas","Skins":"Skins",
    "Gamepasses":"Pases de juego","Show permanent values":"Mostrar valores permanentes",
    "LIVE INTELLIGENCE":"INTELIGENCIA EN VIVO","Market overview":"Resumen del mercado",
    "Vaulted Values X is the selected value source.":"Vaulted Values X es la fuente de valores seleccionada.",
    "Open value list ↗":"Abrir lista de valores ↗","Source status":"Estado de la fuente","Provider":"Proveedor",
    "Refresh target":"Frecuencia de actualización","Last browser check":"Última comprobación","Waiting":"Esperando",
    "Value rules":"Reglas de valores","MAKE THE RIGHT MOVE":"TOMA LA DECISIÓN CORRECTA","Add items to both sides and compare their listed values.":"Añade objetos a ambos lados y compara sus valores.",
    "Add to your offer":"Añadir a tu oferta","Add to their offer":"Añadir a su oferta",
    "COMMUNITY":"COMUNIDAD","Straw Hat Chat":"Chat de Straw Hat","Chat with Roblox-linked traders and crew members.":"Chatea con comerciantes vinculados a Roblox y miembros de la tripulación.",
    "Public chat":"Chat público","Messages from verified Roblox accounts.":"Mensajes de cuentas de Roblox verificadas.",
    "Link your Roblox account to participate.":"Vincula tu cuenta de Roblox para participar.",
    "You can browse the page without an account. Writing requires a verified Roblox profile.":"Puedes explorar la página sin cuenta. Para escribir necesitas un perfil de Roblox verificado.",
    "Link Roblox account":"Vincular cuenta de Roblox","Community rules":"Reglas de la comunidad",
    "Be respectful. Never share passwords, private information or account cookies.":"Sé respetuoso. Nunca compartas contraseñas, información privada ni cookies de tu cuenta.",
    "Trades are agreements between players. The website does not move items inside Roblox.":"Los intercambios son acuerdos entre jugadores. La web no mueve objetos dentro de Roblox.",
    "PLAYER MARKETPLACE":"MERCADO DE JUGADORES","Community trades":"Intercambios de la comunidad",
    "Publish an offer, negotiate and accept counteroffers.":"Publica una oferta, negocia y acepta contraofertas.",
    "＋ Publish trade":"＋ Publicar intercambio","Roblox verification is required to publish or negotiate.":"Se requiere verificar Roblox para publicar o negociar.",
    "Anyone can browse offers. Only verified Roblox accounts can trade.":"Cualquiera puede ver las ofertas. Solo las cuentas verificadas de Roblox pueden intercambiar.",
    "Open offers":"Ofertas abiertas","Offers published by the community.":"Ofertas publicadas por la comunidad.",
    "Loading offers…":"Cargando ofertas…","Your negotiations":"Tus negociaciones","Incoming offers and your replies.":"Ofertas recibidas y tus respuestas.",
    "Sign in to view negotiations.":"Inicia sesión para ver las negociaciones.",
    "Independent fan project · Not affiliated with Roblox or Gamer Robot Inc.":"Proyecto de fans independiente · No afiliado con Roblox ni Gamer Robot Inc."
  };
  const originals = new WeakMap();
  let currentLanguage = "en";
  let translating = false;

  function translateNode(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      if (!originals.has(node)) originals.set(node, node.nodeValue);
      const original = originals.get(node);
      const key = original.trim();
      if (!key) return;
      const translated = currentLanguage === "es" ? translations[key] : original.trim();
      if (translated !== undefined) {
        const leading = original.match(/^\s*/)?.[0] || "";
        const trailing = original.match(/\s*$/)?.[0] || "";
        node.nodeValue = leading + translated + trailing;
      }
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    if (node.matches("script,style")) return;
    ["placeholder","title","aria-label"].forEach((attr) => {
      if (!node.hasAttribute(attr)) return;
      const keyName = "attr:" + attr;
      let saved = node.dataset["i18n" + attr];
      if (!saved) {
        saved = node.getAttribute(attr);
        node.dataset["i18n" + attr] = saved;
      }
      const translated = currentLanguage === "es" ? translations[saved] : saved;
      if (translated !== undefined) node.setAttribute(attr, translated);
    });
    node.childNodes.forEach(translateNode);
  }
  function setLanguage(language, save) {
    currentLanguage = language === "es" ? "es" : "en";
    translating = true;
    translateNode(document.body);
    languageButton.textContent = currentLanguage === "es" ? "English" : "Español";
    document.documentElement.lang = currentLanguage;
    if (save) {
      try { localStorage.setItem("shm-language", currentLanguage); } catch (_) {}
    }
    translating = false;
  }
  const observer = new MutationObserver((mutations) => {
    if (translating) return;
    mutations.forEach((mutation) => mutation.addedNodes.forEach(translateNode));
  });
  observer.observe(document.body, {childList:true,subtree:true});

  function setBrightness(level, save) {
    const valueNumber = Math.max(45, Math.min(100, Number(level) || 100));
    range.value = String(valueNumber);
    value.textContent = valueNumber + "%";
    layer.style.opacity = String((100 - valueNumber) / 100 * 0.62);
    if (save) { try { localStorage.setItem("shm-page-brightness", String(valueNumber)); } catch (_) {} }
  }
  function setTheme(theme, save) {
    const light = theme === "light";
    document.body.classList.toggle("light-mode", light);
    themeButton.textContent = currentLanguage === "es" ? (light ? "Claro" : "Oscuro") : (light ? "Light" : "Dark");
    themeButton.setAttribute("aria-pressed", light ? "true" : "false");
    if (save) { try { localStorage.setItem("shm-theme", light ? "light" : "dark"); } catch (_) {} }
  }
  function openPanel() { panel.hidden = false; gear.setAttribute("aria-expanded","true"); }
  function closePanel() { panel.hidden = true; gear.setAttribute("aria-expanded","false"); }
  gear.addEventListener("click", () => panel.hidden ? openPanel() : closePanel());
  $("#settings-close").addEventListener("click", closePanel);
  range.addEventListener("input", () => setBrightness(range.value,true));
  themeButton.addEventListener("click", () => setTheme(document.body.classList.contains("light-mode") ? "dark" : "light",true));
  languageButton.addEventListener("click", () => {
    setLanguage(currentLanguage === "en" ? "es" : "en",true);
    setTheme(document.body.classList.contains("light-mode") ? "light" : "dark",false);
  });
  accountButton.addEventListener("click", () => { closePanel(); window.dispatchEvent(new CustomEvent("shm:open-account")); });
  logoutButton.addEventListener("click", () => { closePanel(); window.dispatchEvent(new CustomEvent("shm:logout")); });
  document.addEventListener("click", (event) => { if (!event.target.closest("#settings-dock")) closePanel(); });
  document.addEventListener("keydown", (event) => { if (event.key === "Escape") closePanel(); });
  window.addEventListener("shm:auth-state", (event) => {
    logoutButton.hidden = !(event.detail && event.detail.signedIn);
    const label = event.detail && event.detail.signedIn ? "My account · @" + event.detail.username : "Sign in / Link Roblox";
    accountButton.querySelector("strong").textContent = currentLanguage === "es"
      ? (event.detail && event.detail.signedIn ? "Mi cuenta · @" + event.detail.username : "Iniciar sesión / Vincular Roblox")
      : label;
  });

  let savedBrightness = 100, savedTheme = "dark", savedLanguage = "en";
  try {
    savedBrightness = Number(localStorage.getItem("shm-page-brightness") || 100);
    savedTheme = localStorage.getItem("shm-theme") || "dark";
    savedLanguage = localStorage.getItem("shm-language") || "en";
  } catch (_) {}
  setLanguage(savedLanguage,false);
  setBrightness(savedBrightness,false);
  setTheme(savedTheme,false);
  window.dispatchEvent(new Event("shm:request-auth-state"));
})();