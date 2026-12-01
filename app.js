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
  const STEPS = ["Searching the web", "Reading the sources", "Checking the numbers", "Writing what you can copy"];
  const STARTERS = [
    { company: "Postiz", logo: "assets/logos/postiz.svg", label: "MRR", value: "$491,324", ev: "Verified", q: "How did Postiz get to $491K a month?" },
    { company: "Codédex", logo: "assets/logos/codedex.png", label: "MRR", value: "$78,740", ev: "Verified", q: "Is Codédex's revenue real?" },
    { company: "Rezi", logo: "assets/logos/rezi.png", label: "MRR", value: "$228,390", ev: "Verified", q: "What can I copy from Rezi at 16?" },
    { company: "Notion", logo: null, label: "Revenue", value: "Never published", ev: "Couldn't verify", q: "Break down Notion's early days" },
  ];
  const ICON_MIC = '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="5.5" y="2" width="5" height="8" rx="2.5" fill="currentColor"/><path d="M3.5 8a4.5 4.5 0 0 0 9 0M8 12.5V14" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>';

  const log = $("#log"), chatEl = $("#chat"), form = $("#form"), q = $("#q");
  const V = () => window.FTVoice || {};
  const SKINS = [{ id: "vault", name: "Vault" }, { id: "timbit", name: "Timbit" }]; // fallback names when skins.css/dot.js are absent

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
  // a bold label with a colon at the head of a line reads like a slide; make it part of the sentence
  const unlabel = s => s.replace(/^\*\*([^*\n]{1,48}?):?\*\*:?\s*/, "$1 — ");
  function md(text) {
    const BULLET = /^\s*([-*•]|\d+\.)\s+/;
    return String(text).trim().split(/\n{2,}/).map(block => {
      let lines = block.split("\n"), lead = "";
      // a lead-in line stuck to its bullets: keep the sentence, don't print the dashes
      if (lines.length > 1 && !BULLET.test(lines[0]) && lines.slice(1).every(l => BULLET.test(l))) {
        lead = `<p>${inline(unlabel(lines[0].replace(/:\s*$/, ".")))}</p>`;
        lines = lines.slice(1);
      }
      if (lines.every(l => BULLET.test(l))) {
        // always unnumbered: numbered answer lists read like a generated report
        return `${lead}<ul>${lines.map(l => `<li>${inline(unlabel(l.replace(/^\s*([-*•]|\d+\.)\s+/, "")))}</li>`).join("")}</ul>`;
      }
      return `<p>${lines.map(l => inline(unlabel(l))).join("<br>")}</p>`;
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
      stats.length ? stats.map(s => `${s.label} sits at ${s.value} (${evOf(s)})`).join(", ") + "." : "",
      moves.length ? moves.map(m => `- ${m.title}. ${m.detail}`).join("\n") : "",
      miss ? `One thing we couldn't settle: ${miss.claim}. ${miss.finding}` : "",
      tries.length ? "Worth trying this week.\n" + tries.map(t => "- " + t).join("\n") : ""].filter(Boolean).join("\n\n");
  }
  function bdHtml(d, m) {
    const { stats, moves, miss, tries } = bdParts(d);
    const done = m.done || [];
    return `<p>${esc(d.one_liner)}</p>
      ${stats.length ? `<p>${stats.map(s => `${esc(s.label)}: <b class="num">${esc(s.value)}</b> ${pill(evOf(s))}`).join("<span class=\"sep\">·</span>")}</p>` : ""}
      ${moves.length ? `<ul>${moves.map(x => `<li>${esc(x.title)}. ${esc(x.detail)}</li>`).join("")}</ul>` : ""}
      ${miss ? `<p>${pill(String(miss.status).toLowerCase() === "differs" ? "Sources differ" : "Couldn't verify")} ${esc(miss.claim)}. ${esc(miss.finding)}</p>` : "<p>Everything we checked lines up with public numbers.</p>"}
      ${tries.length ? `<p>Worth trying this week.</p><ul class="todo">${tries.map((t, i) => `<li><label><input type="checkbox" data-todo="${i}"${done.includes(i) ? " checked" : ""}><span>${esc(t)}</span></label></li>`).join("")}</ul>` : ""}`;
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

  const GO_SVG = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 12 12 4M6.5 4H12v5.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const PLAY_SVG = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5.5 3.5v9l7-4.5z" fill="currentColor"/></svg>';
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
        <span class="vid-img"><img src="https://i.ytimg.com/vi/${esc(v.id)}/hqdefault.jpg" alt="" loading="lazy" referrerpolicy="no-referrer"><span class="play">${PLAY_SVG}</span></span>
        <span class="vid-t">${esc(v.title || "Watch on YouTube")}</span></button>`).join("")}</div>` : "";
    const cHtml = cards.slice(0, 4).map(l => { const u = safeUrl(l.url); return `<a class="lcard" href="${esc(u)}" target="_blank" rel="noopener" data-unfurl="${esc(u)}">
        <span class="lc-img"></span><span class="lc-txt"><b>${esc(l.title || host(u))}</b><span class="lc-d">${esc(l.note || "")}</span><span class="lc-h">${esc(host(u))}</span></span></a>`; }).join("");
    // accounts: a row you can read and tap, not a grey chip
    const sHtml = socials.length ? `<div class="socials">${socials.slice(0, 6).map(l => { const u = safeUrl(l.url), h = host(u), n = SOC.find(([re]) => re.test(h));
        return `<a class="soc" href="${esc(u)}" target="_blank" rel="noopener"><span class="soc-ic">${svg16(n ? n[2] : LINK_SVG)}</span><span class="soc-txt"><span class="soc-h">${esc(handle(u))}</span><span class="soc-n">${esc(n ? n[1] : h)}</span></span><span class="soc-go">${GO_SVG}</span></a>`; }).join("")}</div>` : "";
    const lessons = (Array.isArray(m.lessons) ? m.lessons : []).filter(l => l && safeUrl(l.url)).slice(0, 3);
    const lHtml = lessons.length ? `<div class="lv"><p class="lv-h"><span class="lv-mark">LV</span>The written story on LaunchVault</p><div class="lv-row">${lessons.map(l => { const u = safeUrl(l.url);
        return `<a class="lv-card" href="${esc(u)}" target="_blank" rel="noopener"><b>${esc(l.title || "LaunchVault breakdown")}</b>${l.summary ? `<span>${esc(l.summary)}</span>` : ""}<em>${esc(host(u))}</em></a>`; }).join("")}</div></div>` : "";
    const body = vHtml + (cHtml ? `<div class="lcards">${cHtml}</div>` : "") + sHtml + lHtml;
    return body ? `<div class="media"><p class="media-h">Where to go next</p>${body}</div>` : "";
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
  // Talk mode reads the new answer itself, so no "read it to me" control; Text mode keeps the small manual one
  let autoRead = false;
  const talking = () => { try { return !!(V().mode && FTVoice.mode() === "talk"); } catch { return false; } };
  const mountReads = () => {
    const last = cur ? cur.msgs.length - 1 : -1;
    log.querySelectorAll(".read:empty").forEach(el => {
      const i = +el.dataset.read;
      const auto = autoRead && i === last && talking();
      try { el.append(FTVoice.readBack(readParts(cur.msgs[i]), auto ? { auto: true } : undefined)); }
      catch (err) { console.warn("voice", err); }
    });
    autoRead = false;
  };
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
      ${m.reply ? withMedia(md(m.reply), mediaHtml(m)) + statLine : bdHtml(bd, m) + mediaHtml(m)}
      ${m.live === false ? '<p class="note">Live search off: this answer is from what the model already knows.</p>' : ""}
      ${m.sample ? '<p class="note">Offline sample: live research is unavailable right now, so this comes from a saved breakdown.</p>' : ""}
      <div class="foot">
        ${srcs.length ? `<details class="srcs"><summary>Sources (${srcs.length})</summary><ul>${srcs.map(([s, u]) => `<li><a href="${esc(u)}" target="_blank" rel="noopener">${esc(s.title || host(u))}</a> <span>${esc(host(u))}</span></li>`).join("")}</ul></details>` : ""}
        ${V().readBack ? `<span class="read" data-read="${i}"></span>` : ""}
      </div>
      ${fups(m)}</div></div>`;
  }
  // the media block goes in front of the closing paragraph: the question back to the user stays last
  function withMedia(html, media) {
    if (!media) return html;
    const i = html.lastIndexOf("<p>");
    return i > 0 && html.endsWith("</p>") ? html.slice(0, i) + media + html.slice(i) : html + media;
  }
  const fups = m => {
    const list = (Array.isArray(m.followups) ? m.followups : []).filter(x => typeof x === "string" && x.trim()).slice(0, 3);
    return list.length ? `<div class="fups">${list.map(x => `<button type="button" class="chip">${esc(x.trim().slice(0, 120))}</button>`).join("")}</div>` : "";
  };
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
    autoRead = m.role === "assistant" && !m.error;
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

  /* ---------- thinking: designed waiting state (on screen 20-60s) ---------- */
  // best-effort subject name for the waiting card; blank when the question has no obvious name
  function subject(text) {
    const t = String(text).replace(/^\s*(how|what|is|why|when|who|did|does|can|tell|break|show|explain|give)\b/i, "");
    const m = /\b([A-Z][\p{L}\p{N}.&+-]{2,})/u.exec(t);
    return m ? m[1].replace(/[.,]$/, "") : "";
  }
  function thinking(name, onStop) {
    log.insertAdjacentHTML("beforeend", `<div class="msg bot wait" id="think"><div class="body">
      <div class="wait-head">
        <p class="wait-t">${name ? `Researching <b>${esc(name)}</b>` : "Researching your question"}</p>
        <span class="secs" id="secs">0s</span>
        <button type="button" class="wstop" id="wstop">Stop</button>
      </div>
      <div class="prog"><i id="progbar"></i></div>
      <ol class="steps">${STEPS.map(s => `<li><span>${esc(s)}</span></li>`).join("")}</ol>
      <div class="skel" aria-hidden="true">
        <span class="sk sk-l"></span><span class="sk sk-l b"></span>
        <span class="sk-pills"><span class="sk sk-p"></span><span class="sk sk-p w"></span></span>
        <span class="sk-rows"><span class="sk sk-r"></span><span class="sk sk-r b"></span><span class="sk sk-r"></span></span>
        <span class="sk sk-card"></span>
      </div></div></div>`);
    scrollEnd(true);
    try { V().setThinking && FTVoice.setThinking(true); } catch { /* voice optional */ }
    $("#wstop").addEventListener("click", onStop);
    const t0 = Date.now(), lis = [...document.querySelectorAll("#think li")];
    const tick = () => {
      const s = (Date.now() - t0) / 1000;
      const at = s < 7 ? 0 : s < 18 ? 1 : s < 32 ? 2 : 3;
      lis.forEach((li, i) => li.className = i < at ? "done" : i === at ? "on" : "");
      const el = $("#secs"); if (el) el.textContent = Math.floor(s) + "s";
      const bar = $("#progbar"); if (bar) bar.style.width = (95 * (1 - Math.exp(-s / 20))).toFixed(1) + "%"; // eases to ~95%, never "done"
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

  const playbook = () => { try { const p = window.FTPlaybook && FTPlaybook.get(); return p && typeof p === "object" ? p : null; } catch (e) { console.warn("playbook", e); return null; } };

  async function ask(text, ctl) {
    const kill = setTimeout(() => ctl.abort(), 120000);
    const history = cur.msgs.filter(m => !m.error && (m.role === "user" || m.reply || m.bd))
      .map(m => ({ role: m.role, content: (m.role === "user" ? m.text : m.reply || bdText(m.bd)).slice(0, 2000) })).slice(-20);
    const pb = playbook();
    try {
      let res;
      try { res = await post("/api/chat", pb ? { messages: history, playbook: pb } : { messages: history }, ctl.signal); } catch (e) { if (e.name === "AbortError") throw e; res = null; }
      if (!res || res.r.status === 404) res = await post("/api/breakdown", { company: text.slice(0, 80) }, ctl.signal);
      const { r, d } = res;
      if (r.ok && d && !d.error) {
        if (d.reply) return { reply: String(d.reply), bd: d.breakdown || null, links: d.links, lessons: d.lessons, followups: d.followups, live: d.live };
        if (d.breakdown || d.one_liner) return { bd: d.breakdown || d, followups: d.followups, live: d.live };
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
    if (!cur) {
      cur = { id: Date.now().toString(36), t: Date.now(), title: text.slice(0, 60), msgs: [] };
      chats.unshift(cur);
      try { sessionStorage.setItem("ft-cur", cur.id); } catch { /* ignore */ }
      setView("chat");
      history.pushState({ id: cur.id }, "", "#c=" + cur.id);
    }
    cur.t = Date.now();
    append({ role: "user", text, voice: !!(opts && (opts.voice || opts.mode === "talk" || opts.source === "voice")) });
    renderHistory();
    await reply(text);
  }

  async function reply(text) {
    busy = true;
    const chat = cur;
    const ctl = new AbortController();
    let stopped = false;
    const stop = thinking(subject(text), () => { stopped = true; ctl.abort(); });
    const out = await ask(text, ctl);
    stop();
    busy = false;
    const m = stopped
      ? { role: "assistant", error: true, text: "Stopped. Ask again, or start from one of these:" }
      : { role: "assistant", ...out };
    if (chat !== cur) { chat.msgs.push(m); save(); return; }
    append(m);
  }

  /* ---------- views: landing | app home | chat ---------- */
  function placeVoice(v) {
    const root = document.querySelector(".ftv"), to = $(v === "land" ? "#landVoice" : v === "home" ? "#homeVoice" : "#voice");
    if (root && to && root.parentElement !== to) to.appendChild(root);
  }
  function setView(v) {
    document.body.classList.toggle("on-land", v === "land");
    document.body.classList.toggle("on-home", v === "home");
    if (v === "land") landInit(); else if (v === "home") homeInit();
    placeVoice(v);
    closeDrawer();
  }
  function openChat(id, push) {
    cur = chats.find(c => c.id === id) || null;
    try { sessionStorage.setItem("ft-cur", cur ? cur.id : ""); } catch { /* ignore */ }
    renderChat();
    setView(cur ? "chat" : "home");
    if (push) history.pushState({ id: cur ? cur.id : "" }, "", cur ? "#c=" + cur.id : "#app");
  }
  function newChat() { if (!busy) openChat(null, true); }
  function goLand(push) {
    cur = null;
    try { sessionStorage.setItem("ft-cur", ""); } catch { /* ignore */ }
    renderChat();
    setView("land");
    if (push) history.pushState({ id: "" }, "", location.pathname + location.search);
  }
  function route(push) {
    const h = location.hash;
    if (/^#c=/.test(h)) return openChat(h.slice(3), push);
    if (h === "#app") return openChat(null, push);
    goLand(push);
  }
  addEventListener("popstate", () => route(false));

  /* ---------- card artwork ---------- */
  const key = c => String(c || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const COVERS = ["postiz", "rezi"];
  const LOGOS = { postiz: "postiz.svg", codedex: "codedex.png", rezi: "rezi.png", habitkit: "habitkit.png", capgo: "capgo.png", cartboss: "cartboss.png", apiframe: "apiframe.png", beardbrand: "beardbrand.png", simpleanalytics: "simpleanalytics.png", boothie: "boothie.png", mindset: "mindset.png", gojiberry: "gojiberry.png", dmchamp: "dmchamp.png", aeoengine: "aeoengine.png" };
  const initial = c => esc((String(c || "?").trim()[0] || "?").toUpperCase());
  const mono = c => `<span class="logo mono" aria-hidden="true">${initial(c)}</span>`;
  // the logo tile that sits under the cover on the slim cards
  function logoTile(company) {
    const k = key(company), logo = LOGOS[k] ? `assets/logos/${LOGOS[k]}` : "";
    return logo ? `<span class="logo" aria-hidden="true"><img src="${esc(logo)}" alt="" loading="lazy" data-mono="${esc(company)}"></span>` : mono(company);
  }
  // cover art where we have it, otherwise a gradient field with the logo, otherwise a monogram
  function art(company, badged = true) {
    const k = key(company), logo = LOGOS[k] ? `assets/logos/${LOGOS[k]}` : "";
    const badge = logo && badged ? `<span class="art-badge"><img src="${esc(logo)}" alt="" loading="lazy" data-mono="${esc(company)}"></span>` : "";
    if (COVERS.includes(k)) {
      return `<span class="art has-cover" aria-hidden="true"><picture><source srcset="assets/covers/${k}.webp" type="image/webp"><img src="assets/covers/${k}.png" alt="" loading="lazy" data-cover="1"></picture>${badge}</span>`;
    }
    // badged === false: the card prints its own logo tile, so the field stays clean
    if (!badged) return `<span class="art art-grad" aria-hidden="true"></span>`;
    if (logo) return `<span class="art art-grad" aria-hidden="true"><img class="art-logo" src="${esc(logo)}" alt="" loading="lazy" data-mono="${esc(company)}"></span>`;
    return `<span class="art art-grad" aria-hidden="true"><span class="art-mono">${initial(company)}</span></span>`;
  }

  /* ---------- homepage ---------- */
  function renderStarters() {
    const html = STARTERS.map(s => `<button type="button" class="scard" data-ask="${esc(s.q)}">
      ${art(s.company, false)}
      <span class="sc-in">
        ${logoTile(s.company)}
        <span class="sc-mid">
          <span class="sc-co">${esc(s.company)}</span>
          <span class="sc-num"><b class="num" data-count="${esc(s.value)}">${esc(s.value)}</b><span class="sc-lab">${esc(s.label)}</span></span>
          ${pill(s.ev)}
        </span>
        <span class="sc-q">${esc(s.q)}</span>
      </span></button>`).join("");
    document.querySelectorAll("[data-starters]").forEach(el => { el.innerHTML = html; });
  }

  /* ---------- landing page ---------- */
  const EVIDENCE_DOC = [
    ["Verified", "Two independent public sources say the same number, and we link both."],
    ["Live", "Read from a page that is public right now, so you can open it and check."],
    ["Wayback", "The page is gone, so the number comes from an archived copy with its date."],
    ["Claimed", "The founder said it. Nothing contradicts it, nothing confirms it either."],
    ["Sources differ", "Two sources, two numbers. You get both and the gap between them."],
    ["Couldn't verify", "We looked and found nothing solid. It stays in the answer, marked."],
    ["Estimate", "A figure worked out from other numbers, with the arithmetic shown."],
  ];
  const FAQ = [
    ["Where do the numbers come from?", "Public pages: revenue trackers, founder posts, interviews, archived pages. Every answer carries its sources, and you can open each one."],
    ["What if a company has nothing public?", "You still get the moves it made, and every number stays marked as unverified rather than dressed up."],
    ["Is this the same as the LaunchVault breakdowns?", "LaunchVault stories are written and checked by hand. FounderTrail researches live, and links the matching story when there is one."],
    ["Does it keep my chats?", "Chats stay in this browser. Nothing is published, and clearing the list removes them."],
  ];
  let landDone = false;
  function landInit() {
    if (landDone) return;
    landDone = true;
    renderStarters();
    $("#evidList").innerHTML = EVIDENCE_DOC.map(([label, text]) => `<button type="button" class="ex" data-ex aria-expanded="false">
      <span class="ex-h">${pill(label)}<span class="ex-plus" aria-hidden="true"></span></span>
      <span class="ex-b">${esc(text)}</span></button>`).join("");
    $("#faq").innerHTML = FAQ.map(([q, a]) => `<button type="button" class="qa" data-ex aria-expanded="false">
      <span class="qa-h">${esc(q)}<span class="ex-plus" aria-hidden="true"></span></span>
      <span class="ex-b">${esc(a)}</span></button>`).join("");
    reveal();
  }

  let homeDone = false, trendsDone = false, stories = [];
  function homeInit() {
    if (homeDone) return;
    homeDone = true;
    renderStarters();
    reveal();
    loadStories();
  }
  // a headline number counts up once, the first time it scrolls into view
  function countUp(root) {
    if (reduced()) return;
    root.querySelectorAll("[data-count]:not([data-counted])").forEach(el => {
      el.dataset.counted = "1";
      const m = /^([^0-9]*)([0-9][0-9,]*)(.*)$/.exec(el.dataset.count || "");
      const target = m ? +m[2].replace(/,/g, "") : 0;
      if (!target || target > 1e9) return;
      const t0 = performance.now();
      const step = now => {
        const pr = Math.min(1, (now - t0) / 900), e = 1 - Math.pow(1 - pr, 3);
        el.textContent = m[1] + Math.round(target * e).toLocaleString("en-US") + m[3];
        if (pr < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }
  function reveal() {
    const els = [...document.querySelectorAll(".reveal:not(.in)")];
    if (reduced() || !("IntersectionObserver" in window)) return els.forEach(e => e.classList.add("in"));
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); countUp(e.target); io.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px" });
    els.forEach(e => io.observe(e));
  }
  async function loadStories() {
    try {
      const r = await fetch("/api/trending");
      const d = r.ok ? await r.json() : null;
      stories = (d && d.ok && Array.isArray(d.stories) ? d.stories : []).filter(s => s && s.company);
      if (!stories.length) return;
      $("#storiesSec").hidden = false;
      drawStories("");
      reveal();
    } catch { /* section stays hidden */ }
  }
  function drawStories(term) {
    const t = term.trim().toLowerCase();
    const list = t ? stories.filter(s => (s.company + " " + s.headline + " " + (s.summary || "")).toLowerCase().includes(t)) : stories;
    $("#stories").innerHTML = list.slice(0, 12).map(s => `<button type="button" class="card" data-ask="How did ${esc(s.company)} really grow?">
      ${art(s.company)}
      <span class="c-top"><span class="c-co">${esc(s.company)}</span>${s.verdict_label ? pill(s.verdict_label) : ""}</span>
      ${s.mrr_display ? `<span class="c-num"><b class="num">${esc(s.mrr_display)}</b><span class="c-lab">${esc(s.metric_label || "Revenue")}</span></span>` : ""}
      <span class="c-sum">${esc(s.summary || s.headline)}</span>
      <span class="c-foot">${esc(s.date || "")}<span class="c-go">Ask about ${esc(s.company)}</span></span></button>`).join("");
    $("#storiesNone").hidden = !!list.length;
  }
  async function loadTrends() {
    if (trendsDone) return;
    const btn = $("#trendsBtn"), box = $("#trends");
    btn.disabled = true;
    btn.textContent = "Searching X…";
    box.innerHTML = `<div class="box load"><span class="sk sk-l"></span><span class="sk sk-l b"></span></div>`.repeat(3);
    try {
      const r = await fetch("/api/trends");
      const d = r.ok ? await r.json() : null;
      const list = (d && d.ok && Array.isArray(d.trends) ? d.trends : []).filter(x => x && x.company);
      if (!list.length) throw new Error("no trends");
      trendsDone = true;
      btn.remove();
      box.innerHTML = list.map(x => { const u = safeUrl(x.source_url); return `<div class="box">
        <p class="bx-h">${esc(x.company)}<span class="bx-m">${esc(x.claimed_metric || "")}</span></p>
        <p class="bx-t">${esc(x.headline || "")}</p>
        <p class="bx-f">${u ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(host(u))}</a>` : ""}
          <button type="button" class="bx-ask" data-ask="Is ${esc(x.company)}'s revenue claim real?">Check it</button></p></div>`; }).join("");
    } catch { $("#trendsSec").hidden = true; }
  }

  /* ---------- sheet: Theme UI + Playbook ---------- */
  let lastFocus = null;
  function openSheet(title, fill) {
    lastFocus = document.activeElement;
    $("#sheetTitle").textContent = title;
    const body = $("#sheetBody");
    body.innerHTML = "";
    try { fill(body); } catch (e) { console.warn("sheet", e); body.textContent = "That panel couldn't load."; }
    // a panel that prints its own heading (playbook.js) keeps it; ours drops to a screen-reader label
    $("#sheet").toggleAttribute("data-own-title", !!body.querySelector(":scope > h1, :scope > h2, :scope > header > h2"));
    $("#sheet").hidden = false;
    document.body.classList.add("sheeted");
    $("#sheet").querySelector("[data-close]").focus?.();
    closeDrawer();
  }
  function closeSheet() {
    $("#sheet").hidden = true;
    document.body.classList.remove("sheeted");
    try { lastFocus && lastFocus.focus(); } catch { /* gone */ }
  }

  const SK = () => window.FTSkin || null;
  const skinList = () => { try { const l = SK() && SK().list(); return Array.isArray(l) && l.length ? l : SKINS; } catch { return SKINS; } };
  const skinId = () => { try { return (SK() && SK().get()) || "vault"; } catch { return "vault"; } };

  function flavourHtml() {
    const D = window.FTDot;
    if (skinId() !== "timbit" || !D || typeof D.flavours !== "function") return "";
    let list = [];
    try { list = D.flavours() || []; } catch { return ""; }
    if (!list.length) return "";
    return `<div class="flav"><p class="flav-h">Donut flavour</p><div class="flav-row">${list.map(f => {
      const id = typeof f === "string" ? f : (f && (f.id || f.name)) || "";
      const name = typeof f === "string" ? f : (f && (f.name || f.id)) || "";
      return `<button type="button" class="fchip" data-flav="${esc(id)}">${esc(name)}</button>`;
    }).join("")}</div></div>`;
  }
  function themeBody(body) {
    const ok = !!SK();
    const now = skinId();
    body.innerHTML = `<p class="sheet-group">Theme UI</p>
      <div class="skins">${skinList().map(s => `<button type="button" class="skin${s.id === now ? " on" : ""}" data-skin="${esc(s.id)}"${ok ? "" : " disabled"}>
        <span class="sw sw-${esc(s.id)}"><i></i><i></i><i></i></span>
        <span class="sk-name">${esc(s.name || s.id)}</span>
        <span class="sk-cur">${s.id === now ? "Current" : "Use"}</span></button>`).join("")}</div>
      ${flavourHtml()}
      <p class="sheet-note">${ok ? "The look is saved on this device." : "Themes aren't loaded in this build, so the switch is off."}</p>
      <details class="adv"><summary>API \u00b7 advanced</summary>
        <p class="sheet-note adv-note">The knobs on the API wrapper. What you set here is sent as the playbook field on every request, and the panel below shows the JSON body and a curl example.</p>
        <div id="pbMount"></div></details>`;
    mountPlaybook(body.querySelector("#pbMount"));
  }
  const refreshTheme = () => { if (!$("#sheet").hidden && $("#sheetTitle").textContent === "Settings") themeBody($("#sheetBody")); };

  // the playbook is the API wrapper's knobs: it lives inside Settings, under Advanced
  function mountPlaybook(body) {
    if (window.FTPlaybook && typeof FTPlaybook.mount === "function") { try { return FTPlaybook.mount(body); } catch (e) { console.warn("playbook", e); } }
    body.innerHTML = '<p class="sheet-note">The playbook panel isn\'t loaded in this build. Answers use the default shape.</p>';
  }

  // FTDot's character widget asks on our behalf; mount is idempotent and hidden under the vault skin
  function syncDot() {
    const D = window.FTDot;
    if (!D || typeof D.mount !== "function") return;
    try { D.mount({ onAsk: t => send(t) }); } catch (e) { console.warn("dot", e); }
  }
  addEventListener("ft:skin", refreshTheme); // FTSkin.set() mounts/unmounts the character itself

  /* ---------- drawer (mobile) ---------- */
  const openDrawer = () => { document.body.classList.add("drawer"); $("#menu").setAttribute("aria-expanded", "true"); };
  function closeDrawer() { document.body.classList.remove("drawer"); $("#menu").setAttribute("aria-expanded", "false"); }

  /* ---------- wiring ---------- */
  form.addEventListener("submit", e => { e.preventDefault(); if (busy) return; const t = q.value; q.value = ""; send(t); });
  document.addEventListener("click", e => {
    const t = e.target;
    if (t.closest("[data-close]")) return closeSheet();
    if (t.closest("[data-settings]")) return openSheet("Settings", themeBody);
    if (t.closest("[data-go=app]")) return newChat();
    const ex = t.closest("[data-ex]");
    if (ex) {
      const open = ex.getAttribute("aria-expanded") === "true";
      if (!open) [...ex.parentElement.children].forEach(s => s.setAttribute("aria-expanded", "false")); // single open
      ex.setAttribute("aria-expanded", open ? "false" : "true");
      return;
    }
    const ask2 = t.closest("[data-ask]");
    if (ask2) return send(ask2.dataset.ask);
    const skin = t.closest("[data-skin]");
    if (skin) { try { SK() && SK().set(skin.dataset.skin); } catch (err) { console.warn("skin", err); } refreshTheme(); return; }
    const flav = t.closest("[data-flav]");
    if (flav) {
      try { window.FTDot && FTDot.setFlavour && FTDot.setFlavour(flav.dataset.flav); } catch (err) { console.warn("dot", err); }
      [...flav.parentElement.children].forEach(b => b.classList.toggle("on", b === flav));
      return;
    }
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
  $(".brand").addEventListener("click", e => { e.preventDefault(); goLand(true); });
  $(".lmark").addEventListener("click", e => { e.preventDefault(); $("#land").scrollTo({ top: 0, behavior: reduced() ? "auto" : "smooth" }); });
  $("#menu").addEventListener("click", openDrawer);
  $("#scrim").addEventListener("click", closeDrawer);
  // every settings control (sidebar row, mobile bar, landing nav) opens the one panel
  $("#trendsBtn").addEventListener("click", loadTrends);
  $("#storyFind").addEventListener("input", e => drawStories(e.target.value));
  document.addEventListener("keydown", e => { if (e.key === "Escape") { if ($("#sheet").hidden) closeDrawer(); else closeSheet(); } });
  // artwork that won't load degrades: cover -> gradient field, logo -> monogram. Never a broken image.
  document.addEventListener("error", e => {
    const img = e.target;
    if (img.tagName !== "IMG") return;
    if (img.dataset.cover) {
      const a = img.closest(".art");
      if (a) { a.classList.remove("has-cover"); a.classList.add("art-grad"); img.closest("picture").remove(); }
      return;
    }
    if (!img.dataset.mono) return;
    const badge = img.closest(".art-badge"), tile = img.closest(".logo"), solo = img.closest(".art-grad");
    if (badge) badge.remove();
    else if (tile) tile.outerHTML = mono(img.dataset.mono);
    else if (solo) { img.remove(); solo.insertAdjacentHTML("beforeend", `<span class="art-mono">${initial(img.dataset.mono)}</span>`); }
  }, true);

  if (V().mount) {
    try { FTVoice.mount($("#voice"), { onSubmit: text => send(text, { voice: document.querySelector(".ftv")?.getAttribute("data-mode") === "talk" }) }); $("#composer").classList.add("has-voice"); }
    catch (err) { console.warn("voice", err); }
  }

  /* ---------- living background: dot field + light pools, one rAF loop ---------- */
  // ponytail: a capped particle field; raise DOTS if a denser sky is wanted
  (() => {
    const bg = $("#ftbg"), cv = $("#ftdots");
    const ctx = cv && cv.getContext ? cv.getContext("2d") : null;
    const still = reduced();
    const DOTS = innerWidth < 700 ? 70 : 170;
    let w = 0, h = 0, dpr = 1, dots = [];
    function size() {
      dpr = Math.min(2, devicePixelRatio || 1);
      w = innerWidth; h = innerHeight;
      if (!ctx) return;
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    const seed = () => {
      dots = Array.from({ length: DOTS }, () => ({
        x: Math.random(), y: Math.random(),
        r: 0.5 + Math.random() * 1.3,
        a: 0.18 + Math.random() * 0.55,
        s: 0.1 + Math.random() * 0.5,          // depth: parallax and drift speed
      }));
    };
    size(); seed();
    addEventListener("resize", () => { size(); draw(0, 0, 0); }, { passive: true });

    // the field is denser and brighter at the top of the page, and fades downward
    function draw(px, py, sy) {
      if (!ctx) return;
      ctx.clearRect(0, 0, w, h);
      for (const d of dots) {
        const x = ((d.x * w + px * d.s * 40 + w) % w);
        const y = ((d.y * h + py * d.s * 28 - sy * d.s * 0.25) % h + h) % h;
        const fade = 1 - Math.min(1, (y / h) * 0.72) - Math.min(0.5, sy / 2600);
        if (fade <= 0.02) continue;
        ctx.globalAlpha = d.a * fade;
        ctx.fillStyle = d.s > 0.45 ? "#F4F2EE" : "#C9C6E6";
        ctx.beginPath();
        ctx.arc(x, y, d.r, 0, 6.283);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    if (!bg || still) return draw(0, 0, 0);

    let tx = 0, ty = 0, ax = 0, ay = 0, bx = 0, by = 0, sy = 0, ss = 0, el = 0, last = 0;
    addEventListener("pointermove", e => { tx = (e.clientX / innerWidth - .5) * 2; ty = (e.clientY / innerHeight - .5) * 2; }, { passive: true });
    document.addEventListener("scroll", e => { const t = e.target; sy = (t && t.scrollTop) || 0; }, { passive: true, capture: true });
    const set = (k, v) => bg.style.setProperty(k, v);
    let raf = 0;
    const frame = now => {
      const dt = last ? Math.min(50, now - last) : 16; last = now; el += dt / 1000;
      ax += (tx - ax) * .05; ay += (ty - ay) * .05;
      bx += (tx - bx) * .02; by += (ty - by) * .02;
      ss += (sy - ss) * .07;
      const d1x = Math.sin(el * .11) * 48, d1y = Math.cos(el * .085) * 38;
      const d2x = Math.cos(el * .07) * 56, d2y = Math.sin(el * .055) * 44;
      set("--ax", (ax * 150 + d1x).toFixed(1) + "px");
      set("--ay", (ay * 110 + d1y - ss * .05).toFixed(1) + "px");
      set("--bx", (bx * -90 + d2x).toFixed(1) + "px");
      set("--by", (by * -70 + d2y - ss * .1).toFixed(1) + "px");
      set("--cx", (ax * -48 + d2x * .5).toFixed(1) + "px");
      set("--cy", (ay * -34 + d1y * .4 - ss * .16).toFixed(1) + "px");
      set("--gl", (.92 + Math.sin(el * .3) * .08).toFixed(3));
      draw(ax + Math.sin(el * .05) * .4, ay + Math.cos(el * .04) * .4, ss);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    document.addEventListener("visibilitychange", () => {
      cancelAnimationFrame(raf);
      if (!document.hidden) { last = 0; raf = requestAnimationFrame(frame); }
    });
  })();

  syncDot();
  // ?q=Name still works as a deep link: straight into a chat, no landing page
  const deep = new URLSearchParams(location.search).get("q");
  if (deep) { history.replaceState(null, "", location.pathname); openChat(null, false); setView("chat"); send(deep); }
  else if (location.hash) route(false);
  else {
    let last = null;
    try { last = sessionStorage.getItem("ft-cur"); } catch { /* ignore */ }
    const has = last && chats.some(c => c.id === last);
    if (has) { openChat(last, false); history.replaceState(null, "", "#c=" + last); } else goLand(false);
  }
})();
