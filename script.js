(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const STORAGE = { chats: "universal_ai_chats_v1", active: "universal_ai_active_v1", key: "universal_ai_openrouter_key_v1", model: "universal_ai_model_v1" };
  const DEFAULT_MODEL = "openai/gpt-4o-mini";
  let chats = loadJSON(STORAGE.chats, []);
  let activeId = localStorage.getItem(STORAGE.active);
  let busy = false;

  function loadJSON(key, fallback) {
    try { const value = JSON.parse(localStorage.getItem(key)); return Array.isArray(value) ? value : fallback; }
    catch { return fallback; }
  }
  function saveChats() {
    try {
      localStorage.setItem(STORAGE.chats, JSON.stringify(chats));
      if (activeId) localStorage.setItem(STORAGE.active, activeId);
    } catch (err) { console.error(err); alert("Browser storage is full. Delete some old chats."); }
  }
  function newId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function currentChat() { return chats.find(c => c.id === activeId); }
  function createChat() {
    const chat = { id: newId(), title: "New chat", updatedAt: Date.now(), messages: [] };
    chats.unshift(chat); activeId = chat.id; saveChats(); renderAll(); closeSidebarMobile();
  }
  function ensureChat() { if (!currentChat()) createChat(); return currentChat(); }
  function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, ch => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[ch]);
  }
  function formatText(value) {
    // Safe, lightweight formatting: escaped text plus fenced code and inline code.
    let safe = escapeHTML(value);
    const blocks = [];
    safe = safe.replace(/```([\s\S]*?)```/g, (_, code) => {
      const token = `%%CODE${blocks.length}%%`;
      blocks.push(`<pre><code>${code.replace(/^\w*\n/, "")}</code></pre>`);
      return token;
    });
    safe = safe.replace(/`([^`\n]+)`/g, "<code>$1</code>");
    safe = safe.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
    safe = safe.replace(/\n/g, "<br>");
    blocks.forEach((block, i) => { safe = safe.replace(`%%CODE${i}%%`, block); });
    return safe;
  }
  function renderHistory() {
    const list = $("historyList"); list.innerHTML = "";
    if (!chats.length) {
      list.innerHTML = '<p class="px-3 py-4 text-xs text-slate-600">Your conversations will appear here.</p>'; return;
    }
    [...chats].sort((a,b) => b.updatedAt - a.updatedAt).forEach(chat => {
      const row = document.createElement("div");
      row.className = "group flex items-center gap-1 rounded-xl " + (chat.id === activeId ? "bg-white/10" : "hover:bg-white/5");
      const open = document.createElement("button");
      open.className = "min-w-0 flex-1 text-left px-3 py-3 text-sm truncate text-slate-300";
      open.textContent = chat.title || "New chat";
      open.onclick = () => { activeId = chat.id; saveChats(); renderAll(); closeSidebarMobile(); };
      const del = document.createElement("button");
      del.className = "px-3 py-2 text-slate-600 hover:text-red-300 opacity-100 md:opacity-0 md:group-hover:opacity-100";
      del.textContent = "×"; del.title = "Delete chat";
      del.onclick = () => {
        if (!confirm("Delete this conversation?")) return;
        chats = chats.filter(c => c.id !== chat.id);
        if (activeId === chat.id) activeId = chats[0]?.id || null;
        saveChats(); renderAll();
      };
      row.append(open, del); list.append(row);
    });
  }
  function renderMessages() {
    const chat = currentChat(), messages = $("messages"), welcome = $("welcome");
    messages.innerHTML = "";
    if (!chat || !chat.messages.length) {
      messages.classList.add("hidden"); welcome.classList.remove("hidden"); return;
    }
    welcome.classList.add("hidden"); messages.classList.remove("hidden");
    chat.messages.forEach(msg => {
      const wrap = document.createElement("article");
      wrap.className = "flex gap-3 " + (msg.role === "user" ? "justify-end" : "justify-start");
      if (msg.role === "assistant") {
        const avatar = document.createElement("div");
        avatar.className = "shrink-0 w-8 h-8 rounded-xl bg-gradient-to-br from-cyan-400 to-blue-600 text-slate-950 text-xs font-black grid place-items-center";
        avatar.textContent = "AI"; wrap.append(avatar);
      }
      const bubble = document.createElement("div");
      bubble.className = msg.role === "user"
        ? "max-w-[85%] rounded-2xl rounded-tr-sm bg-[#252a35] px-4 py-3 text-sm leading-7"
        : "max-w-[90%] min-w-0 pt-1 text-sm leading-7 text-slate-200";
      bubble.innerHTML = `<div class="message-content">${formatText(msg.content || "")}</div>`;
      wrap.append(bubble); messages.append(wrap);
    });
    $("chatScroll").scrollTop = $("chatScroll").scrollHeight;
  }
  function renderAll() {
    renderHistory(); renderMessages();
    const model = localStorage.getItem(STORAGE.model) || DEFAULT_MODEL;
    $("modelLabel").textContent = model;
  }
  function showSettings() {
    $("apiKeyInput").value = localStorage.getItem(STORAGE.key) || "";
    $("modelInput").value = localStorage.getItem(STORAGE.model) || DEFAULT_MODEL;
    $("settingsStatus").textContent = "";
    $("settingsModal").classList.remove("hidden"); $("settingsModal").classList.add("flex");
  }
  function hideSettings() {
    $("settingsModal").classList.add("hidden"); $("settingsModal").classList.remove("flex");
  }
  function closeSidebarMobile() {
    $("sidebar").classList.add("-translate-x-full");
    $("sidebarBackdrop").classList.add("hidden");
  }
  function openSidebarMobile() {
    $("sidebar").classList.remove("-translate-x-full");
    $("sidebarBackdrop").classList.remove("hidden");
  }
  function setBusy(value) {
    busy = value; $("sendBtn").disabled = value; $("promptInput").disabled = value;
    $("sendBtn").textContent = value ? "…" : "↑";
  }
  function appendTyping() {
    const row = document.createElement("article"); row.id = "typingIndicator"; row.className = "flex gap-3";
    row.innerHTML = '<div class="w-8 h-8 shrink-0 rounded-xl bg-gradient-to-br from-cyan-400 to-blue-600 text-slate-950 text-xs font-black grid place-items-center">AI</div><div class="typing pt-2 text-slate-400">Thinking <span>•</span> <span>•</span> <span>•</span></div>';
    $("messages").append(row); $("chatScroll").scrollTop = $("chatScroll").scrollHeight;
  }
  async function sendMessage(raw) {
    const content = raw.trim(); if (!content || busy) return;
    const apiKey = localStorage.getItem(STORAGE.key);
    const model = (localStorage.getItem(STORAGE.model) || DEFAULT_MODEL).trim();
    if (!apiKey) { showSettings(); $("settingsStatus").textContent = "Add your OpenRouter API key to start chatting."; return; }
    const chat = ensureChat();
    chat.messages.push({ role: "user", content });
    if (chat.messages.filter(m => m.role === "user").length === 1) chat.title = content.slice(0, 42) + (content.length > 42 ? "…" : "");
    chat.updatedAt = Date.now(); saveChats(); renderAll(); setBusy(true); appendTyping();
    try {
      const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: { "Authorization": `Bearer ${apiKey}`, "Content-Type": "application/json", "HTTP-Referer": location.href, "X-Title": "Universal AI Chat" },
        body: JSON.stringify({ model, messages: chat.messages.map(m => ({ role: m.role, content: m.content })) })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const reason = data?.error?.message || data?.message || `Request failed (${response.status})`;
        throw new Error(reason);
      }
      const answer = data?.choices?.[0]?.message?.content;
      if (typeof answer !== "string" || !answer.trim()) throw new Error("The model returned an empty response.");
      chat.messages.push({ role: "assistant", content: answer });
    } catch (error) {
      chat.messages.push({ role: "assistant", content: `Error: ${error.message}\n\nCheck your API key, model ID, account credits, and internet connection. Your previous messages are still saved.` });
    } finally {
      chat.updatedAt = Date.now(); saveChats(); setBusy(false); renderAll();
    }
  }

  $("newChatBtn").onclick = createChat;
  $("settingsBtn").onclick = showSettings;
  $("headerSettings").onclick = showSettings;
  $("closeSettings").onclick = hideSettings;
  $("settingsModal").addEventListener("click", e => { if (e.target === $("settingsModal")) hideSettings(); });
  $("settingsForm").onsubmit = e => {
    e.preventDefault();
    const key = $("apiKeyInput").value.trim(), model = $("modelInput").value.trim();
    if (!model) { $("settingsStatus").textContent = "Enter a model ID."; return; }
    if (key) localStorage.setItem(STORAGE.key, key); else localStorage.removeItem(STORAGE.key);
    localStorage.setItem(STORAGE.model, model);
    $("settingsStatus").textContent = "Settings saved in this browser.";
    renderAll(); setTimeout(hideSettings, 650);
  };
  $("clearKeyBtn").onclick = () => {
    localStorage.removeItem(STORAGE.key); $("apiKeyInput").value = "";
    $("settingsStatus").textContent = "API key cleared.";
  };
  $("sendBtn").onclick = () => { const input = $("promptInput"); const value = input.value; input.value = ""; input.style.height = "auto"; sendMessage(value); };
  $("promptInput").addEventListener("keydown", e => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); $("sendBtn").click(); }
  });
  $("promptInput").addEventListener("input", e => { e.target.style.height = "auto"; e.target.style.height = Math.min(e.target.scrollHeight, 192) + "px"; });
  document.querySelectorAll(".suggestion").forEach(btn => btn.onclick = () => {
    const title = btn.querySelector(".font-medium").textContent;
    const prompts = {
      "Explain a concept": "Explain a difficult concept in simple terms, with an example.",
      "Write some code": "Help me write code. Ask for the requirements you need.",
      "Plan something": "Help me turn an idea into a clear step-by-step plan.",
      "Improve my writing": "Help me improve a piece of writing while preserving its meaning."
    };
    $("promptInput").value = prompts[title] || title; $("promptInput").focus();
  });
  $("openSidebar").onclick = openSidebarMobile;
  $("closeSidebar").onclick = closeSidebarMobile;
  $("sidebarBackdrop").onclick = closeSidebarMobile;

  if (!currentChat() && chats.length) activeId = chats[0].id;
  if (!currentChat() && !chats.length) createChat(); else renderAll();
})();
