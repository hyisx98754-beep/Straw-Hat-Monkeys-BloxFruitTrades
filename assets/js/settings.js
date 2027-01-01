(() => {
  "use strict";
  const $ = (selector) => document.querySelector(selector);
  const gear = $("#settings-gear");
  const panel = $("#settings-panel");
  const layer = $("#site-dim-layer");
  const range = $("#brightness-range");
  const value = $("#brightness-value");
  const themeButton = $("#theme-toggle");
  const logoutButton = $("#settings-logout");
  const accountButton = $("#settings-account");
  if (!gear || !panel || !layer || !range) return;

  function setBrightness(level, save) {
    const valueNumber = Math.max(45, Math.min(100, Number(level) || 100));
    range.value = String(valueNumber);
    value.textContent = valueNumber + "%";
    layer.style.opacity = String((100 - valueNumber) / 100 * 0.62);
    if (save) {
      try { localStorage.setItem("shm-page-brightness", String(valueNumber)); } catch (_) {}
    }
  }
  function setTheme(theme, save) {
    const light = theme === "light";
    document.body.classList.toggle("light-mode", light);
    themeButton.textContent = light ? "Light" : "Dark";
    themeButton.setAttribute("aria-pressed", light ? "true" : "false");
    if (save) {
      try { localStorage.setItem("shm-theme", light ? "light" : "dark"); } catch (_) {}
    }
  }
  function openPanel() {
    panel.hidden = false;
    gear.setAttribute("aria-expanded","true");
  }
  function closePanel() {
    panel.hidden = true;
    gear.setAttribute("aria-expanded","false");
  }
  gear.addEventListener("click", () => panel.hidden ? openPanel() : closePanel());
  $("#settings-close").addEventListener("click", closePanel);
  range.addEventListener("input", () => setBrightness(range.value,true));
  themeButton.addEventListener("click", () => setTheme(document.body.classList.contains("light-mode") ? "dark" : "light",true));
  accountButton.addEventListener("click", () => {
    closePanel();
    window.dispatchEvent(new CustomEvent("shm:open-account"));
  });
  logoutButton.addEventListener("click", () => {
    closePanel();
    window.dispatchEvent(new CustomEvent("shm:logout"));
  });
  document.addEventListener("click", (event) => {
    if (!event.target.closest("#settings-dock")) closePanel();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closePanel();
  });
  window.addEventListener("shm:auth-state", (event) => {
    logoutButton.hidden = !(event.detail && event.detail.signedIn);
    accountButton.querySelector("strong").textContent =
      event.detail && event.detail.signedIn ? "My account · @" + event.detail.username : "Sign in / Link Roblox";
  });

  let savedBrightness = 100;
  let savedTheme = "dark";
  try {
    savedBrightness = Number(localStorage.getItem("shm-page-brightness") || 100);
    savedTheme = localStorage.getItem("shm-theme") || "dark";
  } catch (_) {}
  setBrightness(savedBrightness,false);
  setTheme(savedTheme,false);
  window.dispatchEvent(new Event("shm:request-auth-state"));
})();