(() => {
  "use strict";

  const firebaseConfig = {
    apiKey: "AIzaSyBa3pvtiPIsWOu3g615E5G2BmbrmlnRz7s",
    authDomain: "straw-hat-monkeys.firebaseapp.com",
    projectId: "straw-hat-monkeys",
    storageBucket: "straw-hat-monkeys.firebasestorage.app",
    messagingSenderId: "383680467484",
    appId: "1:383680467484:web:b83bf102b5b065cafd45d9"
  };

  const CAPTAIN_UID = "SET_CAPTAIN_FIREBASE_UID_AFTER_OWNER_REGISTRATION";
  if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);
  const $ = (selector) => document.querySelector(selector);
  const authModal = $("#account-modal");
  const authContent = $("#account-modal-content");
  const actionModal = $("#action-modal");
  const actionContent = $("#action-modal-content");
  const auth = firebase.auth();
  const db = firebase.firestore();
  const serverTime = firebase.firestore.FieldValue.serverTimestamp;
  let currentUser = null;
  let profile = null;
  let chatUnsubscribe = null;
  let tradesUnsubscribe = null;
  let incomingUnsubscribe = null;
  let outgoingUnsubscribe = null;
  let currentTradeForOffer = null;
  let currentOfferForCounter = null;
  let currentChatMessages = [];
  let currentTrades = [];
  let incomingOffers = [];
  let outgoingOffers = [];

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (char) {
      return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char];
    });
  }
  function usernameSlug(value) {
    return String(value || "").trim().toLowerCase();
  }
  function validUsername(value) {
    return /^[a-zA-Z0-9_]{3,20}$/.test(String(value || "").trim());
  }
  function isVerified() {
    return !!(currentUser && profile && profile.robloxVerified === true);
  }
  function isCaptain() {
    return !!(currentUser && CAPTAIN_UID.indexOf("SET_") !== 0 && currentUser.uid === CAPTAIN_UID);
  }
  function avatarUrl(data) {
    if (data && data.robloxUserId) {
      return "https://www.roblox.com/headshot-thumbnail/image?userId=" +
        encodeURIComponent(data.robloxUserId) + "&width=150&height=150&format=png";
    }
    return "https://tr.rbxcdn.com/30DAY-AvatarHeadshot-Png/150/150/AvatarHeadshot/Webp/noFilter";
  }
  function avatarHtml(data, extraClass) {
    const gold = data && (data.captain === true || data.crewMember === true);
    return '<span class="avatar-frame ' + (gold ? "gold " : "") + (extraClass || "") +
      '"><img src="' + esc(avatarUrl(data)) + '" alt="" loading="lazy" onerror="this.style.opacity=.35"></span>';
  }
  function showModal() {
    authModal.classList.remove("hidden");
    authModal.setAttribute("aria-hidden", "false");
  }
  function hideModal() {
    authModal.classList.add("hidden");
    authModal.setAttribute("aria-hidden", "true");
  }
  function showAction(content) {
    actionContent.innerHTML = content;
    actionModal.classList.remove("hidden");
    actionModal.setAttribute("aria-hidden", "false");
  }
  function hideAction() {
    actionModal.classList.add("hidden");
    actionModal.setAttribute("aria-hidden", "true");
    currentTradeForOffer = null;
    currentOfferForCounter = null;
  }
  function openAccount() {
    if (currentUser && profile) renderAccount();
    else renderRegister();
    showModal();
  }
  function renderRegister(errorText) {
    authContent.innerHTML =
      '<div class="modal-kicker">Straw Hat Monkeys account</div>' +
      '<h2 id="account-modal-title">Link your Roblox account</h2>' +
      '<p class="modal-intro">Create your website username first. On the next step you will link your Roblox profile.</p>' +
      (errorText ? '<div class="modal-error">' + esc(errorText) + '</div>' : '') +
      '<form id="register-form" class="community-form">' +
        '<label>Website username<input id="register-username" minlength="3" maxlength="20" autocomplete="username" placeholder="YourUsername" required></label>' +
        '<label>Password<input id="register-password" type="password" autocomplete="new-password" placeholder="Choose a password" required></label>' +
        '<div class="modal-note">No real Gmail address is requested. The site creates an internal Firebase sign-in ID from your username ending in <b>@gmail.com</b>. This is not a mailbox. Firebase requires at least 6 characters for passwords, but no uppercase, number or symbol is required.</div>' +
        '<button class="primary" type="submit">Next</button>' +
      '</form><button id="show-login" class="text-action" type="button">I already have an account — sign in</button>';
    $("#register-form").addEventListener("submit", registerAccount);
    $("#show-login").addEventListener("click", function () { renderLogin(); });
  }
  function renderLogin(errorText) {
    authContent.innerHTML =
      '<div class="modal-kicker">Welcome back</div><h2 id="account-modal-title">Sign in</h2>' +
      '<p class="modal-intro">Use the website username and password you created here.</p>' +
      (errorText ? '<div class="modal-error">' + esc(errorText) + '</div>' : '') +
      '<form id="login-form" class="community-form">' +
      '<label>Website username<input id="login-username" autocomplete="username" required></label>' +
      '<label>Password<input id="login-password" type="password" autocomplete="current-password" required></label>' +
      '<button class="primary" type="submit">Sign in</button></form>' +
      '<button id="show-register" class="text-action" type="button">Create an account</button>';
    $("#login-form").addEventListener("submit", loginAccount);
    $("#show-register").addEventListener("click", function () { renderRegister(); });
  }
  function makeVerificationCode() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const bytes = new Uint8Array(8);
    crypto.getRandomValues(bytes);
    let code = "SHM-";
    for (let i = 0; i < bytes.length; i++) code += chars[bytes[i] % chars.length];
    return code;
  }
  async function renderRobloxStep() {
    if (!currentUser || !profile) {
      renderRegister();
      return;
    }
    let code = profile.robloxVerificationCode;
    if (!code) {
      code = makeVerificationCode();
      await db.collection("users").doc(currentUser.uid).update({
        robloxVerificationCode: code,
        robloxVerificationStatus: "not_started",
        updatedAt: serverTime()
      });
      profile.robloxVerificationCode = code;
      profile.robloxVerificationStatus = "not_started";
    }
    const status = profile.robloxVerified === true
      ? '<div class="modal-status success">Roblox account verified. Chat and trades are unlocked.</div>'
      : profile.robloxVerificationStatus === "pending"
        ? '<div class="modal-status pending">Your Roblox username and verification code were submitted. The captain must check the profile in Roblox before approving it.</div>'
        : '<div class="modal-status">Add the code below to your Roblox About/description, then submit your exact Roblox username for captain review.</div>';
    authContent.innerHTML =
      '<div class="modal-kicker">Step 2 of 2</div><h2 id="account-modal-title">Connect Roblox</h2>' +
      '<p class="modal-intro">Your Roblox password is never requested. This code is only a temporary proof that you control the profile.</p>' +
      '<div class="verify-code" id="verify-code">' + esc(code) + '</div>' +
      '<button class="secondary" id="copy-code" type="button" style="width:100%">Copy verification code</button>' +
      '<div class="modal-note" style="margin:12px 0">Open Roblox, edit your profile description/About, and temporarily paste this code there. Keep the description public while verification is checked.</div>' +
      '<form id="roblox-form" class="community-form">' +
      '<label>Roblox username<input id="roblox-username" maxlength="30" value="' + esc(profile.robloxUsername || "") + '" placeholder="Your exact Roblox username" required></label>' +
      '<button class="primary" type="submit">' + (profile.robloxVerificationStatus === "pending" ? "Update verification request" : "I added the code — submit") + '</button></form>' +
      status +
      '<a class="text-action" href="https://www.roblox.com/my/account#!/info" target="_blank" rel="noopener">Open Roblox profile settings ↗</a>' +
      (profile.robloxVerified ? '' : '<div class="modal-note">Roblox currently restricts public access to profile descriptions for visitors who are not signed in. Never share your Roblox password or .ROBLOSECURITY cookie. The captain must review the profile in Roblox before approval.</div>') +
      '<button id="account-back" class="text-action" type="button">Back to account</button>';
    $("#copy-code").addEventListener("click", function () {
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(code);
      $("#copy-code").textContent = "Copied";
    });
    $("#roblox-form").addEventListener("submit", submitRobloxRequest);
    $("#account-back").addEventListener("click", renderAccount);
  }
  // Set this to the deployed Cloudflare Worker URL (ending in /verify).
  const ROBLOX_VERIFY_ENDPOINT = "https://SET-YOUR-WORKER-URL.workers.dev/verify";

  async function submitRobloxRequest(event) {
    event.preventDefault();
    const robloxName = $("#roblox-username").value.trim().replace(/^@/, "");
    if (!robloxName || !currentUser) return;
    const button = $("#roblox-form button[type=submit]");
    button.disabled = true;
    button.textContent = "Checking Roblox profile…";
    try {
      await db.collection("users").doc(currentUser.uid).update({
        robloxUsername: robloxName,
        robloxVerificationStatus: "checking",
        updatedAt: serverTime()
      });
      profile.robloxUsername = robloxName;
      profile.robloxVerificationStatus = "checking";
      const idToken = await currentUser.getIdToken(true);
      const response = await fetch(ROBLOX_VERIFY_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": "Bearer " + idToken },
        body: JSON.stringify({ robloxUsername: robloxName, verificationCode: profile.robloxVerificationCode })
      });
      const result = await response.json().catch(function () { return {}; });
      if (!response.ok || !result.verified) {
        throw new Error(result.message || "Roblox profile could not be verified. Make sure the code is visible in your public About/description.");
      }
      profile.robloxVerified = true;
      profile.robloxUserId = String(result.robloxUserId);
      profile.robloxVerificationStatus = "verified";
      await loadCurrentProfile();
      await renderAccount();
      const note = document.createElement("div");
      note.className = "modal-status success";
      note.textContent = "Roblox profile verified automatically. Chat and trades are unlocked!";
      authContent.appendChild(note);
    } catch (error) {
      try {
        await db.collection("users").doc(currentUser.uid).update({
          robloxVerificationStatus: "pending",
          updatedAt: serverTime()
        });
        profile.robloxVerificationStatus = "pending";
      } catch (_) {}
      await renderRobloxStep();
      const note = document.createElement("div");
      note.className = "modal-error";
      note.textContent = error.message || "Automatic verification is not configured yet.";
      authContent.appendChild(note);
    }
  }
  async function registerAccount(event) {
    event.preventDefault();
    const username = $("#register-username").value.trim();
    const password = $("#register-password").value;
    if (!validUsername(username)) {
      renderRegister("Use 3–20 characters: letters, numbers or underscore.");
      return;
    }
    if (password.length < 6) {
      renderRegister("Firebase requires a password with at least 6 characters.");
      return;
    }
    const slug = usernameSlug(username);
    const email = slug + "@gmail.com";
    const button = $("#register-form button[type=submit]");
    button.disabled = true;
    button.textContent = "Creating account…";
    let credential = null;
    try {
      credential = await auth.createUserWithEmailAndPassword(email, password);
      await credential.user.updateProfile({ displayName: username });
      const userRef = db.collection("users").doc(credential.user.uid);
      const claimRef = db.collection("usernameClaims").doc(slug);
      await db.runTransaction(async function (transaction) {
        const existing = await transaction.get(claimRef);
        if (existing.exists) throw new Error("That website username is already taken.");
        transaction.set(claimRef, { uid: credential.user.uid, createdAt: serverTime() });
        transaction.set(userRef, {
          username: username,
          usernameLower: slug,
          robloxUsername: "",
          robloxUserId: null,
          robloxVerified: false,
          robloxVerificationStatus: "not_started",
          robloxVerificationCode: "",
          crewMember: false,
          captain: false,
          avatarUrl: "",
          createdAt: serverTime(),
          updatedAt: serverTime()
        });
      });
      profile = (await userRef.get()).data();
      currentUser = credential.user;
      updateAccountButton();
      await renderRobloxStep();
    } catch (error) {
      if (credential && credential.user) {
        try { await credential.user.delete(); } catch (_) {}
      }
      const message = error.code === "auth/operation-not-allowed"
        ? "Email/Password sign-in is not enabled yet in Firebase Authentication."
        : error.code === "auth/email-already-in-use"
          ? "That username is already registered. Choose another or sign in."
          : error.code === "auth/weak-password"
            ? "Use at least 6 characters. No uppercase, number or symbol is required."
            : error.message || "Could not create account.";
      renderRegister(message);
    }
  }
  async function loginAccount(event) {
    event.preventDefault();
    const username = $("#login-username").value.trim();
    const password = $("#login-password").value;
    if (!validUsername(username)) {
      renderLogin("Enter the website username you registered with.");
      return;
    }
    try {
      await auth.signInWithEmailAndPassword(usernameSlug(username) + "@gmail.com", password);
      await loadCurrentProfile();
      if (profile && profile.robloxVerified) renderAccount();
      else await renderRobloxStep();
    } catch (error) {
      renderLogin(error.code === "auth/user-not-found" || error.code === "auth/wrong-password" || error.code === "auth/invalid-credential"
        ? "Incorrect username or password."
        : error.message || "Could not sign in.");
    }
  }
  function renderAccount() {
    if (!currentUser || !profile) {
      renderRegister();
      return;
    }
    const verifiedText = profile.robloxVerified
      ? '<span class="role-chip">ROBLOX VERIFIED</span>'
      : '<span class="tag">ROBLOX NOT VERIFIED</span>';
    const crewText = profile.captain
      ? '<span class="role-chip">CAPTAIN</span>'
      : profile.crewMember ? '<span class="role-chip">STRAW HAT CREW</span>' : '';
    authContent.innerHTML =
      '<div class="modal-kicker">Your account</div><h2 id="account-modal-title">@' + esc(profile.username) + '</h2>' +
      '<div class="account-summary">' + avatarHtml(profile, "") + '<div><strong>' + esc(profile.username) + '</strong><small>' +
      esc(profile.robloxUsername ? "Roblox: @" + profile.robloxUsername : "Roblox not linked") + '</small><div style="margin-top:6px">' + verifiedText + ' ' + crewText + '</div></div></div>' +
      '<div class="modal-note">Firebase account ID (used for the one-time captain setup):<br><code style="overflow-wrap:anywhere">' + esc(currentUser.uid) + '</code><button id="copy-firebase-uid" class="text-action" type="button">Copy account ID</button></div>' +
      '<div class="modal-status ' + (profile.robloxVerified ? "success" : "pending") + '">' +
      (profile.robloxVerified ? "Your account can use chat and trades." : "Chat and trades stay locked until Roblox verification is confirmed.") + '</div>' +
      '<div class="community-form"><button id="continue-roblox" class="primary" type="button">Roblox verification</button>' +
      (isCaptain() ? '<div class="admin-section"><h3>Captain control panel</h3><p class="modal-intro">Only the captain can verify Roblox requests and add or remove crew members. There are no officer ranks.</p><div id="admin-pending">Loading requests…</div><div id="admin-crew"></div><label>Find website username<input id="admin-search-user" placeholder="Username"></label><button id="admin-search-button" class="secondary" type="button">Search user</button><div id="admin-search-result"></div></div>' : '') +
      '<button id="sign-out" class="secondary" type="button">Sign out</button></div>';
    $("#continue-roblox").addEventListener("click", renderRobloxStep);
    $("#copy-firebase-uid").addEventListener("click", function () {
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(currentUser.uid);
      $("#copy-firebase-uid").textContent = "Copied";
    });
    $("#sign-out").addEventListener("click", async function () { await auth.signOut(); hideModal(); });
    if (isCaptain()) loadCaptainPanel();
  }
  async function loadCaptainPanel() {
    const pendingHost = $("#admin-pending");
    const crewHost = $("#admin-crew");
    if (!pendingHost || !crewHost) return;
    try {
      const pending = await db.collection("users").where("robloxVerificationStatus", "==", "pending").limit(30).get();
      pendingHost.innerHTML = '<h4>Pending Roblox verification</h4>' +
        (pending.empty ? '<p class="modal-note">No pending requests.</p>' : pending.docs.map(function (doc) {
          const u = doc.data();
          return '<div class="admin-user"><span><b>@' + esc(u.username) + '</b><br><small>Roblox: @' + esc(u.robloxUsername || "not entered") + ' · code: ' + esc(u.robloxVerificationCode || "") + '</small></span><button data-admin-verify="' + doc.id + '">Approve after checking</button></div>';
        }).join(""));
      pendingHost.querySelectorAll("[data-admin-verify]").forEach(function (button) {
        button.addEventListener("click", function () { approveRoblox(button.dataset.adminVerify); });
      });
      const crew = await db.collection("users").where("crewMember", "==", true).limit(50).get();
      crewHost.innerHTML = '<h4>Straw Hat crew</h4>' +
        (crew.empty ? '<p class="modal-note">No crew members yet.</p>' : crew.docs.map(function (doc) {
          const u = doc.data();
          return '<div class="admin-user"><span>@' + esc(u.username) + '</span><button data-admin-remove="' + doc.id + '">Remove from crew</button></div>';
        }).join(""));
      crewHost.querySelectorAll("[data-admin-remove]").forEach(function (button) {
        button.addEventListener("click", function () { setCrewMember(button.dataset.adminRemove, false); });
      });
      $("#admin-search-button").addEventListener("click", searchMember);
    } catch (error) {
      pendingHost.textContent = "Captain tools are not configured yet: " + error.message;
    }
  }
  async function approveRoblox(uid) {
    if (!isCaptain()) return;
    if (!confirm("Approve this Roblox profile after checking that the code appears in its public description?")) return;
    const target = await db.collection("users").doc(uid).get();
    if (!target.exists) return;
    const data = target.data();
    const isOwner = String(data.robloxUsername || "").toLowerCase() === "bloxjdyt";
    await db.collection("users").doc(uid).update({
      robloxVerified: true,
      captain: isOwner,
      crewMember: isOwner ? false : data.crewMember === true,
      updatedAt: serverTime()
    });
    await loadCaptainPanel();
  }
  async function setCrewMember(uid, enabled) {
    if (!isCaptain()) return;
    await db.collection("users").doc(uid).update({ crewMember: enabled, updatedAt: serverTime() });
    await loadCaptainPanel();
  }
  async function searchMember() {
    if (!isCaptain()) return;
    const name = $("#admin-search-user").value.trim();
    const result = $("#admin-search-result");
    if (!name) return;
    const snap = await db.collection("users").where("usernameLower", "==", usernameSlug(name)).limit(1).get();
    if (snap.empty) {
      result.innerHTML = '<p class="modal-note">User not found.</p>';
      return;
    }
    const doc = snap.docs[0], data = doc.data();
    result.innerHTML = '<div class="admin-user"><span>@' + esc(data.username) + '<br><small>' +
      (data.crewMember ? "Current crew member" : "Not in crew") + '</small></span><button id="toggle-crew">' +
      (data.crewMember ? "Remove" : "Add to crew") + '</button></div>';
    $("#toggle-crew").addEventListener("click", function () { setCrewMember(doc.id, !data.crewMember); });
  }
  function gateAction() {
    if (!currentUser) {
      openAccount();
      return false;
    }
    if (!isVerified()) {
      renderRobloxStep();
      showModal();
      return false;
    }
    return true;
  }
  function renderChatGate() {
    const gate = $("#chat-gate");
    const input = $("#chat-input");
    const button = $("#chat-form button");
    if (!gate || !input || !button) return;
    const allowed = isVerified();
    gate.classList.toggle("hidden", allowed);
    input.disabled = false;
    input.readOnly = !allowed;
    button.disabled = false;
    input.placeholder = allowed ? "Write a message…" : "Click here to link Roblox before writing…";
    $("#chat-status").textContent = allowed ? "VERIFIED MEMBERS CAN CHAT" : "LINK ROBLOX TO WRITE";
  }
  function startChat() {
    if (chatUnsubscribe) chatUnsubscribe();
    renderChatGate();
    chatUnsubscribe = db.collection("messages").orderBy("createdAt", "desc").limit(80).onSnapshot(function (snapshot) {
      const messages = snapshot.docs.slice().reverse().map(function (doc) { return Object.assign({id:doc.id}, doc.data()); });
      currentChatMessages = messages;
      $("#chat-messages").innerHTML = messages.map(function (message) {
        const owner = {username:message.username,robloxUserId:message.robloxUserId,crewMember:message.crewMember,captain:message.captain};
        const time = message.createdAt && message.createdAt.toDate ? message.createdAt.toDate().toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"}) : "";
        return '<div class="chat-message">' + avatarHtml(owner, "") + '<div class="chat-bubble"><div class="chat-meta"><strong>' +
          esc(message.username) + '</strong>' + (message.captain ? '<span class="role-chip">CAPTAIN</span>' : message.crewMember ? '<span class="role-chip">STRAW HAT CREW</span>' : '') +
          '<time>' + esc(time) + '</time></div><p>' + esc(message.text) + '</p></div></div>';
      }).join("") || '<div class="empty">No messages yet. Start the conversation.</div>';
      $("#chat-messages").scrollTop = $("#chat-messages").scrollHeight;
    }, function (error) {
      $("#chat-messages").innerHTML = '<div class="empty">Chat could not load: ' + esc(error.message) + '</div>';
    });
  }
  async function sendMessage(event) {
    event.preventDefault();
    if (!gateAction()) return;
    const input = $("#chat-input");
    const text = input.value.trim();
    if (!text) return;
    if (text.length > 800) return;
    input.disabled = true;
    try {
      await db.collection("messages").add({
        uid: currentUser.uid,
        username: profile.username,
        robloxUserId: profile.robloxUserId || null,
        crewMember: profile.crewMember === true,
        captain: profile.captain === true,
        text: text,
        createdAt: serverTime()
      });
      input.value = "";
    } catch (error) {
      alert("Message not sent: " + error.message);
    } finally {
      renderChatGate();
    }
  }
  function renderTradesGate() {
    const gate = $("#trades-gate");
    if (gate) gate.classList.toggle("hidden", isVerified());
  }
  function startTrades() {
    if (tradesUnsubscribe) tradesUnsubscribe();
    renderTradesGate();
    tradesUnsubscribe = db.collection("trades").orderBy("createdAt", "desc").limit(60).onSnapshot(function (snapshot) {
      currentTrades = snapshot.docs.map(function (doc) { return Object.assign({id:doc.id}, doc.data()); });
      renderTradeList();
    }, function (error) {
      $("#trade-list").innerHTML = '<div class="empty">Offers could not load: ' + esc(error.message) + '</div>';
    });
    if (currentUser) startNegotiations();
    else $("#negotiation-list").innerHTML = '<div class="empty">Sign in and verify Roblox to view your negotiations.</div>';
  }
  function renderTradeList() {
    const host = $("#trade-list");
    if (!host) return;
    host.innerHTML = currentTrades.filter(function (trade) { return trade.status === "open"; }).map(function (trade) {
      const owner = {username:trade.creatorUsername,robloxUserId:trade.creatorRobloxUserId,crewMember:trade.creatorCrew,captain:trade.creatorCaptain};
      return '<article class="trade-card"><div class="trade-card-head"><div class="trade-owner">' + avatarHtml(owner, "") +
        '<div><strong>' + esc(trade.creatorUsername) + '</strong><div class="chat-meta">' +
        (trade.creatorCaptain ? '<span class="role-chip">CAPTAIN</span>' : trade.creatorCrew ? '<span class="role-chip">STRAW HAT CREW</span>' : '') +
        '<time>' + esc(trade.createdAt && trade.createdAt.toDate ? trade.createdAt.toDate().toLocaleString() : "Just posted") + '</time></div></div></div><span class="tag">OPEN</span></div>' +
        '<div class="trade-values"><div class="trade-value-box"><small>Offering</small><b>' + esc(trade.offering || "") + '</b></div><div class="trade-value-box"><small>Looking for</small><b>' + esc(trade.wanting || "") + '</b></div></div>' +
        (trade.notes ? '<p>' + esc(trade.notes) + '</p>' : '') +
        '<div class="trade-actions">' + (currentUser && trade.creatorUid === currentUser.uid
          ? '<button disabled>Your offer</button>'
          : '<button class="primary-action" data-make-offer="' + trade.id + '">Negotiate</button>') + '</div></article>';
    }).join("") || '<div class="empty">No offers yet. Be the first to publish one.</div>';
    host.querySelectorAll("[data-make-offer]").forEach(function (button) {
      button.addEventListener("click", function () {
        if (!gateAction()) return;
        const trade = currentTrades.find(function (item) { return item.id === button.dataset.makeOffer; });
        if (trade) openOfferForm(trade);
      });
    });
  }
  function openTradeForm() {
    if (!gateAction()) return;
    showAction(
      '<div class="modal-kicker">Marketplace</div><h2>Publish a trade</h2><p class="modal-intro">List what you are offering and what you want in return.</p>' +
      '<form id="publish-trade-form" class="community-form">' +
      '<label>What are you offering?<input id="trade-offering" maxlength="220" placeholder="Example: Buddha + Portal" required></label>' +
      '<label>What are you looking for?<input id="trade-wanting" maxlength="220" placeholder="Example: T-Rex or offers" required></label>' +
      '<label>Notes (optional)<textarea id="trade-notes" rows="3" maxlength="500" placeholder="Add details about your offer…"></textarea></label>' +
      '<button class="primary" type="submit">Publish offer</button></form>');
    $("#publish-trade-form").addEventListener("submit", publishTrade);
  }
  async function publishTrade(event) {
    event.preventDefault();
    if (!gateAction()) return;
    const offering = $("#trade-offering").value.trim();
    const wanting = $("#trade-wanting").value.trim();
    const notes = $("#trade-notes").value.trim();
    if (!offering || !wanting) return;
    try {
      await db.collection("trades").add({
        creatorUid: currentUser.uid,
        creatorUsername: profile.username,
        creatorRobloxUserId: profile.robloxUserId || null,
        creatorCrew: profile.crewMember === true,
        creatorCaptain: profile.captain === true,
        offering: offering,
        wanting: wanting,
        notes: notes,
        status: "open",
        createdAt: serverTime(),
        updatedAt: serverTime()
      });
      hideAction();
    } catch (error) {
      alert("Trade could not be published: " + error.message);
    }
  }
  function openOfferForm(trade) {
    currentTradeForOffer = trade;
    showAction(
      '<div class="modal-kicker">Negotiation</div><h2>Make an offer</h2><p class="modal-intro">Replying to @' + esc(trade.creatorUsername) +
      ': offering <b>' + esc(trade.offering) + '</b>, looking for <b>' + esc(trade.wanting) + '</b>.</p>' +
      '<form id="send-offer-form" class="community-form"><label>Your counteroffer<input id="offer-text" maxlength="220" placeholder="Example: Dough + adds" required></label>' +
      '<label>Message (optional)<textarea id="offer-message" rows="3" maxlength="400" placeholder="Add a message…"></textarea></label>' +
      '<button class="primary" type="submit">Send negotiation</button></form>');
    $("#send-offer-form").addEventListener("submit", sendOffer);
  }
  async function sendOffer(event) {
    event.preventDefault();
    if (!gateAction() || !currentTradeForOffer) return;
    const trade = currentTradeForOffer;
    const offerText = $("#offer-text").value.trim();
    const message = $("#offer-message").value.trim();
    if (!offerText || trade.creatorUid === currentUser.uid) return;
    try {
      await db.collection("tradeOffers").add({
        tradeId: trade.id,
        fromUid: currentUser.uid,
        fromUsername: profile.username,
        toUid: trade.creatorUid,
        toUsername: trade.creatorUsername,
        offerText: offerText,
        message: message,
        status: "pending",
        parentOfferId: null,
        createdAt: serverTime()
      });
      hideAction();
    } catch (error) {
      alert("Negotiation could not be sent: " + error.message);
    }
  }
  function startNegotiations() {
    if (incomingUnsubscribe) incomingUnsubscribe();
    if (outgoingUnsubscribe) outgoingUnsubscribe();
    if (!currentUser || !isVerified()) {
      $("#negotiation-list").innerHTML = '<div class="empty">Verify Roblox to use negotiations.</div>';
      return;
    }
    const incoming = db.collection("tradeOffers").where("toUid", "==", currentUser.uid).limit(60);
    const outgoing = db.collection("tradeOffers").where("fromUid", "==", currentUser.uid).limit(60);
    incomingUnsubscribe = incoming.onSnapshot(function (snapshot) {
      incomingOffers = snapshot.docs.map(function (doc) { return Object.assign({id:doc.id}, doc.data()); });
      renderNegotiations();
    }, function (error) { $("#negotiation-list").textContent = error.message; });
    outgoingUnsubscribe = outgoing.onSnapshot(function (snapshot) {
      outgoingOffers = snapshot.docs.map(function (doc) { return Object.assign({id:doc.id}, doc.data()); });
      renderNegotiations();
    }, function (error) { $("#negotiation-list").textContent = error.message; });
  }
  function renderNegotiations() {
    const host = $("#negotiation-list");
    if (!host) return;
    const all = incomingOffers.map(function (x) { return Object.assign({direction:"incoming"},x); })
      .concat(outgoingOffers.map(function (x) { return Object.assign({direction:"outgoing"},x); }))
      .sort(function (a,b) {
        const ta = a.createdAt && a.createdAt.toMillis ? a.createdAt.toMillis() : 0;
        const tb = b.createdAt && b.createdAt.toMillis ? b.createdAt.toMillis() : 0;
        return tb-ta;
      });
    host.innerHTML = all.map(function (offer) {
      const incoming = offer.direction === "incoming";
      return '<div class="negotiation-card"><div class="chat-meta"><b>' + (incoming ? "From @" + esc(offer.fromUsername) : "To @" + esc(offer.toUsername)) +
        '</b><span class="tag">' + esc(String(offer.status || "pending").toUpperCase()) + '</span></div><p><b>Offer:</b> ' + esc(offer.offerText) +
        (offer.message ? '<br>' + esc(offer.message) : '') + '</p>' +
        (incoming && offer.status === "pending" ? '<div class="negotiation-actions"><button data-offer-action="accepted" data-offer-id="' + offer.id + '">Accept</button><button data-offer-action="declined" data-offer-id="' + offer.id + '">Decline</button><button data-counter="' + offer.id + '">Counteroffer</button></div>' : '') +
        '</div>';
    }).join("") || '<div class="empty">No negotiations yet.</div>';
    host.querySelectorAll("[data-offer-action]").forEach(function (button) {
      button.addEventListener("click", function () { respondToOffer(button.dataset.offerId, button.dataset.offerAction); });
    });
    host.querySelectorAll("[data-counter]").forEach(function (button) {
      button.addEventListener("click", function () {
        currentOfferForCounter = incomingOffers.find(function (x) { return x.id === button.dataset.counter; });
        if (currentOfferForCounter) openCounterForm(currentOfferForCounter);
      });
    });
  }
  async function respondToOffer(offerId, status) {
    if (!gateAction()) return;
    const offerDoc = await db.collection("tradeOffers").doc(offerId).get();
    const offerData = offerDoc.data();
    await db.collection("tradeOffers").doc(offerId).update({ status: status, updatedAt: serverTime() });
    if (status === "accepted" && offerData && offerData.tradeId) {
      const tradeRef = db.collection("trades").doc(offerData.tradeId);
      const tradeDoc = await tradeRef.get();
      if (tradeDoc.exists && tradeDoc.data().creatorUid === currentUser.uid) {
        await tradeRef.update({status:"closed",updatedAt:serverTime()});
      }
    }
  }
  function openCounterForm(offer) {
    showAction(
      '<div class="modal-kicker">Negotiation</div><h2>Counteroffer</h2><p class="modal-intro">Replying to @' + esc(offer.fromUsername) + '.</p>' +
      '<form id="counter-form" class="community-form"><label>Your counteroffer<input id="counter-text" maxlength="220" placeholder="Enter your new offer" required></label>' +
      '<label>Message (optional)<textarea id="counter-message" rows="3" maxlength="400"></textarea></label><button class="primary" type="submit">Send counteroffer</button></form>');
    $("#counter-form").addEventListener("submit", sendCounterOffer);
  }
  async function sendCounterOffer(event) {
    event.preventDefault();
    if (!gateAction() || !currentOfferForCounter) return;
    const parent = currentOfferForCounter;
    const text = $("#counter-text").value.trim();
    const message = $("#counter-message").value.trim();
    if (!text) return;
    try {
      await db.collection("tradeOffers").add({
        tradeId: parent.tradeId,
        fromUid: currentUser.uid,
        fromUsername: profile.username,
        toUid: parent.fromUid,
        toUsername: parent.fromUsername,
        offerText: text,
        message: message,
        status: "pending",
        parentOfferId: parent.id,
        createdAt: serverTime()
      });
      await db.collection("tradeOffers").doc(parent.id).update({status:"countered",updatedAt:serverTime()});
      hideAction();
    } catch (error) {
      alert("Counteroffer could not be sent: " + error.message);
    }
  }
  async function loadCurrentProfile() {
    currentUser = auth.currentUser;
    if (!currentUser) {
      profile = null;
      updateAccountButton();
      renderChatGate();
      renderTradesGate();
      startChat();
      return;
    }
    const snap = await db.collection("users").doc(currentUser.uid).get();
    profile = snap.exists ? snap.data() : null;
    if (isCaptain() && profile && profile.captain !== true) {
      await db.collection("users").doc(currentUser.uid).update({
        captain: true,
        crewMember: false,
        updatedAt: serverTime()
      });
      profile.captain = true;
      profile.crewMember = false;
    }
    updateAccountButton();
    renderChatGate();
    renderTradesGate();
    startChat();
    startNegotiations();
  }
  function updateAccountButton() {
    const signedIn = !!currentUser;
    window.dispatchEvent(new CustomEvent("shm:auth-state", {
      detail: { signedIn: signedIn, username: profile && profile.username ? profile.username : "" }
    }));
    const button = $("#account-open");
    if (!button) return;
    button.textContent = currentUser && profile ? "@" + profile.username : "Link Roblox";
  }
  $("#account-open").addEventListener("click", openAccount);
  window.addEventListener("shm:request-auth-state", updateAccountButton);
  window.addEventListener("shm:open-account", openAccount);
  window.addEventListener("shm:logout", async function () {
    try {
      await auth.signOut();
      hideModal();
    } catch (error) {
      alert("Could not sign out: " + error.message);
    }
  });
  document.querySelectorAll("[data-link-account]").forEach(function (button) {
    button.addEventListener("click", openAccount);
  });
  document.querySelectorAll("[data-close-modal]").forEach(function (button) { button.addEventListener("click", hideModal); });
  document.querySelectorAll("[data-close-action]").forEach(function (button) { button.addEventListener("click", hideAction); });
  $("#chat-form").addEventListener("submit", sendMessage);
  $("#chat-input").addEventListener("focus", function () { if (!isVerified()) gateAction(); });
  $("#create-trade").addEventListener("click", openTradeForm);
  auth.onAuthStateChanged(async function (user) {
    currentUser = user;
    try {
      await loadCurrentProfile();
      if (user && profile && profile.robloxVerified !== true && authModal && !authModal.classList.contains("hidden")) {
        renderRobloxStep();
      }
    } catch (error) {
      console.error("Straw Hat Monkeys Firebase:", error);
      $("#chat-status").textContent = "FIREBASE PROFILE ERROR";
    }
  });
  startTrades();
  renderChatGate();
  renderTradesGate();
})();