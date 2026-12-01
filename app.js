(() => {
  "use strict";
  const $ = s => document.querySelector(s);
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const safeUrl = u => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : null; } catch { return null; } };
  const host = u => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return ""; } };
  const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const EVID = { "Verified": "verified", "Live": "live", "Wayback": "wayback", "Claimed": "claimed", "Sources differ": "differs", "Couldn't verify": "couldnt", "Estimate": "estimate" };
  const KIND = { verified: "Verified", claimed: "Claimed", estimate: "Estimate" };
  const pill = label => `<span class="pill e-${EVID[label] || "couldnt"}"><i></i>${esc(label)}</span>`;
  const evOf = s => EVID[s.evidence] ? s.evidence : KIND[s.kind] || "Estimate";
  const SAMPLES = [[/postiz/i, "postiz"], [/cod[eé]dex/i, "codedex"], [/rezi/i, "rezi"]];
  const STEPS = ["Searching X…", "Reading the web…", "Checking numbers…"];
  const ICON_MIC = '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="5.5" y="2" width="5" height="8" rx="2.5" fill="currentColor"/><path d="M3.5 8a4.5 4.5 0 0 0 9 0M8 12.5V14" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>';

  const log = $("#log"), chatEl = $("#chat"), form = $("#form"), q = $("#q");
  const V = () => window.FTVoice || {};

  /* ---------- storage: [{id, t, title, msgs:[{role, text, voice?, bd?, sample?, error?, done?}]}] ---------- */
  const KEY = "ft-chats";
  let chats = [];
  try { chats = JSON.parse(localStorage.getItem(KEY) || "[]"); if (!Array.isArray(chats)) chats = []; } catch { chats = []; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(chats.slice(0, 50))); } catch { /* storage full or blocked */ } };
  let cur = null, busy = false;

  const ago = t => {
    const s = (Date.now() - t) / 1000;
    return s < 60 ? "just now" : s < 3600 ? `${Math.floor(s / 60)}m ago` : s < 86400 ? `${Math.floor(s / 3600)}h ago` : `${Math.floor(s / 86400)}d ago`;
  };

  function renderHistory() {
    $("#history").innerHTML = chats.length ? chats.map(c => `<div class="h-item${cur && c.id === cur.id ? " on" : ""}" data-open="${esc(c.id)}">
      <button type="button" class="h-open"><span class="h-title">${esc(c.title)}</span><span class="h-time">${esc(ago(c.t))}</span></button>
      <button type="button" class="h-del" data-del="${esc(c.id)}" aria-label="Delete chat">×</button></div>`).join("")
      : '<p class="h-none">Your chats show up here.</p>';
  }

  /* ---------- light markdown for API replies (escape first) ---------- */
  function inline(s) {
    return esc(s)
      .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
      .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, t, u) => { const x = safeUrl(u.replace(/&amp;/g, "&")); return x ? `<a href="${esc(x)}" target="_blank" rel="noopener">${t}</a>` : t; })
      .replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g, (m, p, u) => { const x = safeUrl(u.replace(/&amp;/g, "&")); return x ? `${p}<a href="${esc(x)}" target="_blank" rel="noopener">${esc(host(x))}</a>` : m; });
  }
  function md(text) {
    return String(text).trim().split(/\n{2,}/).map(block => {
      const lines = block.split("\n");
      if (lines.every(l => /^\s*([-*•]|\d+\.)\s+/.test(l))) {
        const ol = /^\s*\d+\./.test(lines[0]);
        return `<${ol ? "ol" : "ul"}>${lines.map(l => `<li>${inline(l.replace(/^\s*([-*•]|\d+\.)\s+/, ""))}</li>`).join("")}</${ol ? "ol" : "ul"}>`;
      }
      return `<p>${lines.map(inline).join("<br>")}</p>`;
    }).join("");
  }
  const plain = text => String(text).replace(/\*\*/g, "").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/^\s*[-*•]\s+/gm, "");

  /* ---------- reply built from a breakdown (samples / /api/breakdown fallback) ---------- */
  function bdParts(d) {
    const stats = (d.stats || []).slice(0, 3);
    const moves = (d.moves || []).slice(0, 5);
    const miss = (d.fact_check || []).find(f => String(f.status).toLowerCase() !== "verified");
    const tries = (d.copy_it || []).slice(0, 3);
    return { stats, moves, miss, tries };
  }
  function bdText(d) {
    const { stats, moves, miss, tries } = bdParts(d);
    return [d.one_liner,
      stats.length ? "Key numbers: " + stats.map(s => `${s.label}: ${s.value} (${evOf(s)})`).join("; ") + "." : "",
      moves.length ? "Here's what they did:\n" + moves.map(m => `- ${m.title}. ${m.detail}`).join("\n") : "",
      miss ? `Couldn't fully verify: ${miss.claim}. ${miss.finding}` : "",
      tries.length ? "Try this week:\n" + tries.map(t => "- " + t).join("\n") : ""].filter(Boolean).join("\n\n");
  }
  function bdHtml(d, m) {
    const { stats, moves, miss, tries } = bdParts(d);
    const done = m.done || [];
    return `<p>${esc(d.one_liner)}</p>
      ${stats.length ? `<p>${stats.map(s => `${esc(s.label)}: <b class="num">${esc(s.value)}</b> ${pill(evOf(s))}`).join("<span class=\"sep\">·</span>")}</p>` : ""}
      ${moves.length ? `<p>Here's what they did:</p><ul>${moves.map(x => `<li><b>${esc(x.title)}.</b> ${esc(x.detail)}</li>`).join("")}</ul>` : ""}
      ${miss ? `<p>${pill(String(miss.status).toLowerCase() === "differs" ? "Sources differ" : "Couldn't verify")} ${esc(miss.claim)}. ${esc(miss.finding)}</p>` : "<p>Everything we checked lines up with public numbers.</p>"}
      ${tries.length ? `<p>Try this week:</p><ul class="todo">${tries.map((t, i) => `<li><label><input type="checkbox" data-todo="${i}"${done.includes(i) ? " checked" : ""}><span>${esc(t)}</span></label></li>`).join("")}</ul>` : ""}`;
  }

  /* ---------- rich media: videos, link previews, social chips, LaunchVault lessons ---------- */
  const ytId = u => (/(?:youtube\.com\/(?:watch\?(?:[^#\s]*&)?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/.exec(u || "") || [])[1];
  const SOC = [
    [/(^|\.)(x|twitter)\.com$/, "X", '<path d="M3 3l10 10M13 3 3 13" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>'],
    [/linkedin\.com$/, "LinkedIn", '<rect x="2.5" y="2.5" width="11" height="11" rx="2" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M5.5 7v4M5.5 5v.01M8 11V7m0 1.8c0-1 .8-1.8 1.8-1.8s1.7.8 1.7 1.8V11" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" fill="none"/>'],
    [/instagram\.com$/, "Instagram", '<rect x="2.5" y="2.5" width="11" height="11" rx="3.2" fill="none" stroke="currentColor" stroke-width="1.4"/><circle cx="8" cy="8" r="2.6" fill="none" stroke="currentColor" stroke-width="1.4"/><circle cx="11.3" cy="4.7" r=".8" fill="currentColor"/>'],
    [/tiktok\.com$/, "TikTok", '<path d="M9.5 2.5v7.2a2.6 2.6 0 1 1-2.6-2.6M9.5 2.5c.3 1.7 1.5 2.8 3.2 3" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>'],
    [/(youtube\.com|youtu\.be)$/, "YouTube", '<rect x="1.8" y="3.5" width="12.4" height="9" rx="2.6" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M6.8 6v4l3.4-2z" fill="currentColor"/>'],
    [/github\.com$/, "GitHub", '<path d="M8 2a6 6 0 0 0-1.9 11.7c.3 0 .4-.1.4-.3v-1c-1.7.4-2-.8-2-.8-.3-.7-.7-.9-.7-.9-.5-.4 0-.4 0-.4.6 0 .9.6.9.6.5.9 1.4.7 1.8.5 0-.4.2-.7.4-.8-1.3-.2-2.7-.7-2.7-3 0-.6.2-1.2.6-1.6 0-.2-.3-.8.1-1.6 0 0 .5-.2 1.6.6a5.6 5.6 0 0 1 3 0c1.1-.8 1.6-.6 1.6-.6.3.8.1 1.4.1 1.6.4.4.6 1 .6 1.6 0 2.3-1.4 2.8-2.7 3 .2.2.4.6.4 1.1v1.7c0 .2.1.3.4.3A6 6 0 0 0 8 2z" fill="currentColor"/>'],
  ];
  const LINK_SVG = '<path d="M6.5 9.5l3-3M7 4.5l1-1a2.5 2.5 0 0 1 3.5 3.5l-1 1M9 11.5l-1 1A2.5 2.5 0 0 1 4.5 9l1-1" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>';
  const svg16 = p => `<svg viewBox="0 0 16 16" aria-hidden="true">${p}</svg>`;
  const handle = u => { try { const x = new URL(u), seg = x.pathname.split("/").filter(Boolean)[0]; return seg && !/^(watch|status|in|p|posts|shorts)$/.test(seg) ? "@" + seg.replace(/^@/, "") : host(u); } catch { return host(u); } };

  function mediaHtml(m) {
    const links = (Array.isArray(m.links) ? m.links : []).filter(l => l && safeUrl(l.url));
    const vids = [], cards = [], socials = [], seen = new Set();
    const addVid = (url, title) => { const id = ytId(url); if (id && !seen.has(id)) { seen.add(id); vids.push({ id, title }); return true; } return false; };
    (String(m.reply || "").match(/https?:\/\/[^\s)<\]]+/g) || []).forEach(u => addVid(u, ""));
    links.forEach(l => {
      if (l.kind === "video" && addVid(l.url, l.title)) return;
      if (l.kind !== "social") cards.push(l);
      else if (!socials.some(x => handle(x.url) === handle(l.url))) socials.push(l);
    });
    const vHtml = vids.length ? `<div class="vids${vids.length > 1 ? " multi" : ""}">${vids.slice(0, 4).map(v => `<button type="button" class="vid" data-yt="${esc(v.id)}" aria-label="Play ${esc(v.title || "video")}">
        <span class="vid-img"><img src="https://i.ytimg.com/vi/${esc(v.id)}/hqdefault.jpg" alt="" loading="lazy" referrerpolicy="no-referrer"><span class="play"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5.5 3.5v9l7-4.5z" fill="currentColor"/></svg></span></span>
        ${v.title ? `<span class="vid-t">${esc(v.title)}</span>` : ""}</button>`).join("")}</div>` : "";
    const cHtml = cards.slice(0, 4).map(l => { const u = safeUrl(l.url); return `<a class="lcard" href="${esc(u)}" target="_blank" rel="noopener" data-unfurl="${esc(u)}">
        <span class="lc-img"></span><span class="lc-txt"><b>${esc(l.title || host(u))}</b><span class="lc-d">${esc(l.note || "")}</span><span class="lc-h">${esc(host(u))}</span></span></a>`; }).join("");
    const sHtml = socials.length ? `<div class="socials">${socials.slice(0, 6).map(l => { const u = safeUrl(l.url), h = host(u), n = SOC.find(([re]) => re.test(h));
        return `<a class="soc" href="${esc(u)}" target="_blank" rel="noopener" title="${esc(n ? n[1] : h)}">${svg16(n ? n[2] : LINK_SVG)}${esc(handle(u))}</a>`; }).join("")}</div>` : "";
    const lessons = (Array.isArray(m.lessons) ? m.lessons : []).filter(l => l && safeUrl(l.url)).slice(0, 3);
    const lHtml = lessons.length ? `<div class="lv"><p class="lv-h"><span class="lv-mark">LV</span>From LaunchVault</p><div class="lv-row">${lessons.map(l => { const u = safeUrl(l.url);
        return `<a class="lv-card" href="${esc(u)}" target="_blank" rel="noopener"><b>${esc(l.title || "LaunchVault breakdown")}</b>${l.summary ? `<span>${esc(l.summary)}</span>` : ""}<em>${esc(host(u))}</em></a>`; }).join("")}</div></div>` : "";
    return vHtml + (cHtml ? `<div class="lcards">${cHtml}</div>` : "") + sHtml + lHtml;
  }

  // offline samples: media from the sample's own sources
  function sampleMedia(d, slug) {
    const srcs = (d.sources || []).filter(s => s && safeUrl(s.url) && !/web\.archive\.org|arctic-shift/.test(s.url));
    const social = /(^|\.)(x|twitter|github|linkedin|instagram|tiktok)\.com$/;
    const vids = srcs.filter(s => ytId(s.url)).slice(0, 2).map(s => ({ url: s.url, kind: "video", title: s.title }));
    const socs = srcs.filter(s => social.test(host(s.url))).slice(0, 4).map(s => ({ url: s.url, kind: "social", title: s.title }));
    const arts = srcs.filter(s => !ytId(s.url) && !social.test(host(s.url)) && !/trustmrr/.test(s.url)).slice(0, 2).map(s => ({ url: s.url, kind: "article", title: s.title }));
    return { links: [...vids, ...arts, ...socs], lessons: [{ title: `${d.company}: the full story`, url: `https://www.launchvault.ca/blog/${slug}/`, summary: d.one_liner }] };
  }

  const unfurled = new Map();
  async function unfurl(a) {
    const u = a.dataset.unfurl;
    try {
      if (!unfurled.has(u)) unfurled.set(u, fetch("/api/unfurl?url=" + encodeURIComponent(u)).then(r => r.ok ? r.json() : null).catch(() => null));
      const d = await unfurled.get(u);
      if (!d || !d.title) return a.remove(); // unproven link: hide it
      a.querySelector("b").textContent = String(d.title).slice(0, 140);
      a.classList.add("ok");
      if (d.description) a.querySelector(".lc-d").textContent = String(d.description).slice(0, 240);
      const img = safeUrl(d.image);
      if (img) a.querySelector(".lc-img").innerHTML = `<img src="${esc(img)}" alt="" loading="lazy" referrerpolicy="no-referrer">`;
    } catch { a.remove(); }
  }
  function readParts(m) {
    const p = m.reply ? plain(m.reply).split(/\n+/) : [m.bd.one_liner, ...(m.bd.moves || []).map(x => x.title + ". " + x.detail), ...(m.bd.copy_it || []).slice(0, 3)];
    return p.filter(Boolean);
  }
  const mountReads = () => log.querySelectorAll(".read:empty").forEach(el => {
    try { el.append(FTVoice.readBack(readParts(cur.msgs[+el.dataset.read]))); } catch (err) { console.warn("voice", err); }
  });
  const watchMedia = () => log.querySelectorAll("[data-unfurl]:not([data-w])").forEach(a => { a.dataset.w = 1; unfurl(a); }); // ponytail: eager, max 4 per reply; add an IntersectionObserver if replies get long
  // broken images: hide the video card, or drop a preview image so the text card stays
  document.addEventListener("error", e => {
    const img = e.target;
    if (img.tagName !== "IMG" || !img.closest(".msg")) return;
    const v = img.closest(".vid");
    if (v) v.remove(); else { img.parentElement.remove(); }
  }, true);

  /* ---------- messages ---------- */
  function msgHtml(m, i) {
    if (m.role === "user") return `<div class="msg user"><div class="bubble">${m.voice ? `<span class="mic" title="Said out loud">${ICON_MIC}</span>` : ""}${esc(m.text)}</div></div>`;
    if (m.error) return `<div class="msg bot err"><div class="body"><p>${esc(m.text)}</p>
      <div class="acts"><button type="button" class="chip" data-retry="${i}">Try again</button>${starterChips()}</div></div></div>`;
    const bd = m.bd;
    const srcs = bd ? (bd.sources || []).map(s => [s, safeUrl(s && s.url)]).filter(([, u]) => u) : [];
    const statLine = m.reply && bd && bd.stats && bd.stats.length
      ? `<p class="evline">${bd.stats.slice(0, 3).map(s => `${esc(s.value)} ${pill(evOf(s))}`).join(" ")}</p>` : "";
    return `<div class="msg bot" data-i="${i}"><div class="body">
      ${m.reply ? md(m.reply) + statLine : bdHtml(bd, m)}
      ${mediaHtml(m)}
      ${m.live === false ? '<p class="note">Live search off: this answer is from what the model already knows.</p>' : ""}
      ${m.sample ? '<p class="note">Offline sample: live research is unavailable right now, so this comes from a saved breakdown.</p>' : ""}
      <div class="foot">
        ${srcs.length ? `<details class="srcs"><summary>Sources (${srcs.length})</summary><ul>${srcs.map(([s, u]) => `<li><a href="${esc(u)}" target="_blank" rel="noopener">${esc(s.title || host(u))}</a> <span>${esc(host(u))}</span></li>`).join("")}</ul></details>` : ""}
        ${V().readBack ? `<span class="read" data-read="${i}"></span>` : ""}
      </div></div></div>`;
  }
  const starterChips = () => [...document.querySelectorAll("#starters .chip")].map(b => `<button type="button" class="chip">${esc(b.textContent)}</button>`).join("");

  function renderChat() {
    const msgs = cur ? cur.msgs : [];
    log.innerHTML = msgs.map(msgHtml).join("");
    chatEl.classList.toggle("started", msgs.length > 0);
    renderHistory();
    watchMedia();
    mountReads();
    dockVoice();
    scrollEnd(false);
  }
  function append(m) {
    cur.msgs.push(m);
    log.insertAdjacentHTML("beforeend", msgHtml(m, cur.msgs.length - 1));
    chatEl.classList.add("started");
    watchMedia();
    mountReads();
    dockVoice();
    save();
    scrollEnd(true);
  }
  function dockVoice() { try { V().dock && FTVoice.dock(chatEl.classList.contains("started")); } catch { /* voice optional */ } }
  const scrollEnd = smooth => requestAnimationFrame(() => log.scrollTo({ top: log.scrollHeight, behavior: smooth && !reduced() ? "smooth" : "auto" }));

  /* ---------- thinking ---------- */
  function thinking() {
    log.insertAdjacentHTML("beforeend", `<div class="msg bot thinking" id="think"><div class="body">
      <ol class="steps">${STEPS.map(s => `<li>${s}</li>`).join("")}</ol><span class="secs" id="secs">0s</span></div></div>`);
    scrollEnd(true);
    try { V().setThinking && FTVoice.setThinking(true); } catch { /* voice optional */ }
    const t0 = Date.now(), lis = [...document.querySelectorAll("#think li")];
    const tick = () => {
      const s = (Date.now() - t0) / 1000;
      const at = s < 6 ? 0 : s < 16 ? 1 : 2;
      lis.forEach((li, i) => li.className = i < at ? "done" : i === at ? "on" : "");
      const el = $("#secs"); if (el) el.textContent = Math.floor(s) + "s";
    };
    tick();
    const timer = setInterval(tick, 500);
    return () => {
      clearInterval(timer);
      $("#think")?.remove();
      try { V().setThinking && FTVoice.setThinking(false); } catch { /* voice optional */ }
    };
  }

  /* ---------- API ---------- */
  async function post(url, body, signal) {
    const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal });
    let d = null;
    try { d = await r.json(); } catch { /* non-JSON */ }
    return { r, d };
  }

  async function ask(text) {
    const ctl = new AbortController();
    const kill = setTimeout(() => ctl.abort(), 120000);
    const history = cur.msgs.filter(m => !m.error && (m.role === "user" || m.reply || m.bd))
      .map(m => ({ role: m.role, content: (m.role === "user" ? m.text : m.reply || bdText(m.bd)).slice(0, 2000) })).slice(-20);
    try {
      let res;
      try { res = await post("/api/chat", { messages: history }, ctl.signal); } catch (e) { if (e.name === "AbortError") throw e; res = null; }
      if (!res || res.r.status === 404) res = await post("/api/breakdown", { company: text.slice(0, 80) }, ctl.signal);
      const { r, d } = res;
      if (r.ok && d && !d.error) {
        if (d.reply) return { reply: String(d.reply), bd: d.breakdown || null, links: d.links, lessons: d.lessons, live: d.live };
        if (d.breakdown || d.one_liner) return { bd: d.breakdown || d, live: d.live };
      }
      throw new Error((d && d.error) || `The research service answered ${r.status}.`);
    } catch (e) {
      const hit = SAMPLES.find(([re]) => re.test(text));
      if (hit) {
        try { const r = await fetch(`samples/${hit[1]}.json`); if (r.ok) { const bd = await r.json(); return { bd, sample: true, ...sampleMedia(bd, hit[1]) }; } } catch { /* fall through */ }
      }
      return { error: true, text: e.name === "AbortError" ? "That took over two minutes, so I stopped. Try again, or pick one of these:" : "I couldn't research that right now. Try again in a moment, or start from one of these:" };
    } finally { clearTimeout(kill); }
  }

  async function send(text, opts) {
    text = String(text || "").trim().slice(0, 2000);
    if (!text || busy) return;
    if (!cur) { cur = { id: Date.now().toString(36), t: Date.now(), title: text.slice(0, 60), msgs: [] }; chats.unshift(cur); try { sessionStorage.setItem("ft-cur", cur.id); } catch { /* ignore */ } }
    cur.t = Date.now();
    append({ role: "user", text, voice: !!(opts && (opts.voice || opts.mode === "talk" || opts.source === "voice")) });
    renderHistory();
    await reply(text);
  }

  async function reply(text) {
    busy = true;
    const chat = cur;
    const stop = thinking();
    const out = await ask(text);
    stop();
    busy = false;
    if (chat !== cur) { chat.msgs.push({ role: "assistant", ...out }); save(); return; }
    append({ role: "assistant", ...out });
  }

  function openChat(id) {
    cur = chats.find(c => c.id === id) || null;
    try { sessionStorage.setItem("ft-cur", cur ? cur.id : ""); } catch { /* ignore */ }
    renderChat();
    closeDrawer();
  }
  function newChat() { if (!busy) openChat(null); q.focus(); }

  /* ---------- drawer (mobile) ---------- */
  const openDrawer = () => { document.body.classList.add("drawer"); $("#menu").setAttribute("aria-expanded", "true"); };
  function closeDrawer() { document.body.classList.remove("drawer"); $("#menu").setAttribute("aria-expanded", "false"); }

  /* ---------- wiring ---------- */
  form.addEventListener("submit", e => { e.preventDefault(); const t = q.value; q.value = ""; send(t); });
  document.addEventListener("click", e => {
    const t = e.target;
    const del = t.closest("[data-del]");
    if (del) {
      chats = chats.filter(c => c.id !== del.dataset.del);
      save();
      if (cur && cur.id === del.dataset.del) { cur = null; renderChat(); } else renderHistory();
      return;
    }
    const open = t.closest("[data-open]");
    if (open && !busy) return openChat(open.dataset.open);
    const retry = t.closest("[data-retry]");
    if (retry && !busy) {
      const i = +retry.dataset.retry, prev = cur.msgs[i - 1];
      cur.msgs.splice(i, 1);
      save();
      renderChat();
      return prev && reply(prev.text);
    }
    const vid = t.closest("[data-yt]");
    if (vid) {
      const f = document.createElement("iframe");
      f.src = "https://www.youtube-nocookie.com/embed/" + encodeURIComponent(vid.dataset.yt) + "?autoplay=1";
      f.title = vid.getAttribute("aria-label");
      f.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
      f.allowFullscreen = true;
      f.className = "vid-frame";
      const box = document.createElement("div");
      box.className = "vid playing";
      box.append(f, ...vid.querySelectorAll(".vid-t"));
      vid.replaceWith(box);
      return;
    }
    if (t.closest(".chip")) return send(t.closest(".chip").textContent);
  });
  log.addEventListener("change", e => {
    const box = e.target.closest("[data-todo]"), msg = e.target.closest("[data-i]");
    if (!box || !msg) return;
    const m = cur.msgs[+msg.dataset.i];
    m.done = [...msg.querySelectorAll("[data-todo]")].filter(b => b.checked).map(b => +b.dataset.todo);
    save();
  });
  $("#newChat").addEventListener("click", newChat);
  $("#newChat2").addEventListener("click", newChat);
  $(".brand").addEventListener("click", e => { e.preventDefault(); newChat(); });
  $("#menu").addEventListener("click", openDrawer);
  $("#scrim").addEventListener("click", closeDrawer);
  document.addEventListener("keydown", e => { if (e.key === "Escape") closeDrawer(); });

  if (V().mount) {
    try { FTVoice.mount($("#voice"), { onSubmit: text => send(text, { voice: document.querySelector(".ftv")?.getAttribute("data-mode") === "talk" }) }); $("#composer").classList.add("has-voice"); }
    catch (err) { console.warn("voice", err); }
  }

  let last = null;
  try { last = sessionStorage.getItem("ft-cur"); } catch { /* ignore */ }
  openChat(last);
  // ?q=Name still works as a deep link
  const deep = new URLSearchParams(location.search).get("q");
  if (deep) { history.replaceState(null, "", location.pathname); newChat(); send(deep); }
})();
