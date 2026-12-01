/* FounderTrail Playbook: user-set shape for API answers.
   window.FTPlaybook = { mount, get, set, reset, onChange, toPrompt }
   get() -> object | null (null = defaults, app.js then sends no `playbook` field). */
(() => {
  "use strict";
  const KEY = "ft-playbook";

  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const SECTIONS = [
    ["summary", "Summary"],
    ["numbers", "The numbers"],
    ["moves", "What they did"],
    ["checks", "What checks out"],
    ["tries", "Try this week"],
    ["links", "Links and videos"],
    ["lessons", "LaunchVault lessons"],
    ["sources", "Sources"],
  ];
  const LENGTHS = [["short", "Short"], ["normal", "Normal"], ["deep", "Deep"]];
  const LEVELS = [["plain", "Plain"], ["normal", "Normal"], ["technical", "Technical"]];
  const EVIDENCE = [["verified", "Verified only"], ["claimed", "Verified and claimed"], ["all", "Everything, labelled"]];
  const FOCUS = [
    ["pricing", "Pricing", /pric|plan|paid|free|tier|revenue|mrr|subscri|charge|\$/i],
    ["growth", "Growth channel", /post|channel|seo|viral|audience|social|reddit|youtube|tiktok|market|share/i],
    ["first_customers", "First customers", /customer|user|sign.?up|launch|waitlist|outreach|dm|email list/i],
    ["product", "Product", /product|feature|build|ship|open.?source|app|bug|design/i],
    ["fundraising", "Fundraising", /rais|fund|investor|vc|angel|seed|bootstrap/i],
  ];
  const COUNTS = {
    short: { numbers: 2, moves: 2, checks: 1, tries: 2, links: 2, lessons: 1, sources: 3 },
    normal: { numbers: 3, moves: 3, checks: 2, tries: 3, links: 3, lessons: 2, sources: 5 },
    deep: { numbers: 5, moves: 6, checks: 4, tries: 6, links: 6, lessons: 3, sources: 8 },
  };

  const DEFAULTS = {
    length: "normal",
    level: "normal",
    sections: Object.fromEntries(SECTIONS.map(([k]) => [k, true])),
    evidence: "claimed",
    tone: "",
    focus: [],
  };
  const clone = o => JSON.parse(JSON.stringify(o));
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  /* ---------- state ---------- */
  function valid(raw) {
    const o = clone(DEFAULTS), r = raw && typeof raw === "object" ? raw : {};
    if (LENGTHS.some(([k]) => k === r.length)) o.length = r.length;
    if (LEVELS.some(([k]) => k === r.level)) o.level = r.level;
    if (EVIDENCE.some(([k]) => k === r.evidence)) o.evidence = r.evidence;
    if (typeof r.tone === "string") o.tone = r.tone.slice(0, 200);
    if (Array.isArray(r.focus)) o.focus = FOCUS.map(([k]) => k).filter(k => r.focus.includes(k));
    if (r.sections && typeof r.sections === "object") SECTIONS.forEach(([k]) => { if (typeof r.sections[k] === "boolean") o.sections[k] = r.sections[k]; });
    return o;
  }
  let state = clone(DEFAULTS);
  try { const s = localStorage.getItem(KEY); if (s) state = valid(JSON.parse(s)); } catch { /* blocked or corrupt: keep defaults */ }
  const persist = () => {
    try { same(state, DEFAULTS) ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, JSON.stringify(state)); }
    catch { /* storage full or blocked */ }
  };

  const listeners = [];
  const fire = () => listeners.forEach(fn => { try { fn(get()); } catch (e) { console.warn("playbook listener", e); } });
  const get = () => same(state, DEFAULTS) ? null : clone(state);

  /* ---------- prompt ---------- */
  const LEN_TXT = { short: "Keep it to a few lines.", normal: "Keep it short and concrete.", deep: "Go deeper than usual, with more detail per point." };
  const LVL_TXT = { plain: "Write so a 15-year-old gets it first time: plain words, no jargon.", normal: "Write plainly.", technical: "You can use business and product terms (MRR, churn, CAC) without explaining them." };
  const EV_TXT = {
    verified: "Only use numbers that are Stripe or TrustMRR verified; leave out claimed or estimated figures.",
    claimed: "Use verified and founder-claimed numbers, each labelled; skip guesses.",
    all: "You can include estimates, as long as every number says whether it is verified, claimed or an estimate.",
  };
  function toPrompt() {
    const on = SECTIONS.filter(([k]) => state.sections[k]).map(([, l]) => l.toLowerCase());
    const off = SECTIONS.filter(([k]) => !state.sections[k]).map(([, l]) => l.toLowerCase());
    const foc = FOCUS.filter(([k]) => state.focus.includes(k)).map(([, l]) => l.toLowerCase());
    return [
      LEN_TXT[state.length],
      LVL_TXT[state.level],
      on.length ? `Include these sections: ${on.join(", ")}.` : "No fixed sections.",
      off.length ? `Leave out: ${off.join(", ")}.` : "",
      EV_TXT[state.evidence],
      foc.length ? `Focus on ${foc.join(", ")}.` : "",
      state.tone ? `Tone: ${state.tone}.` : "",
    ].filter(Boolean).join(" ");
  }

  /* ---------- sample for the preview ---------- */
  const FALLBACK = {
    company: "Postiz",
    one_liner: "A social media scheduler built by one main developer. Free to self-host, paid to use hosted.",
    stats: [
      { label: "Monthly recurring revenue", value: "$491,324", kind: "verified", evidence: "Verified" },
      { label: "GitHub stars", value: "22,800", kind: "claimed", evidence: "Claimed" },
      { label: "Paying teams", value: "~1,400", kind: "estimate", evidence: "Estimate" },
    ],
    moves: [
      { title: "Open source as the front door", detail: "Anyone can run it free on their own server, which keeps the project in front of developers." },
      { title: "Priced the hosted version", detail: "The paid plan sells the thing self-hosting costs you: time and a server." },
      { title: "Posted every ship", detail: "Small updates went out on X and Reddit the day they landed." },
    ],
    fact_check: [
      { claim: "Monthly recurring revenue", finding: "TrustMRR reads it straight from Stripe.", status: "verified" },
      { claim: "Team size", finding: "Public posts say one main developer; we couldn't confirm contractors.", status: "couldn't verify" },
    ],
    copy_it: [
      "Pick one place your users already hang out and post there every time you ship.",
      "Give the hard-to-run version away free and charge for the easy one.",
      "Put your real numbers somewhere public so people can check them.",
    ],
    sources: [{ title: "TrustMRR: Postiz", url: "https://trustmrr.com/startup/postiz" }, { title: "Postiz on GitHub", url: "https://github.com/gitroomhq/postiz-app" }],
    links: [{ title: "How Postiz grew", kind: "video" }, { title: "Postiz on X", kind: "social" }, { title: "Launch write-up", kind: "article" }],
    lessons: [{ title: "Free tool, paid hosting", summary: "LaunchVault's breakdown of the same pattern." }, { title: "Shipping in public", summary: "Why posting every update compounds." }],
  };
  let sample = FALLBACK;

  /* ---------- preview ---------- */
  const EV_OK = { verified: s => /verified/i.test(s.kind || s.evidence || ""), claimed: s => !/estimate/i.test(s.kind || s.evidence || ""), all: () => true };
  function focused(items, text) {
    const res = FOCUS.filter(([k]) => state.focus.includes(k)).map(([, , re]) => re);
    if (!res.length) return items;
    const hit = items.filter(x => res.some(re => re.test(text(x))));
    return hit.length ? hit : items; // never show an empty section just because nothing matched
  }
  function previewHtml() {
    const n = COUNTS[state.length], S = state.sections, d = sample, out = [];
    const block = (title, body) => `<div class="ftpb-pv-s"><h4>${esc(title)}</h4>${body}</div>`;
    const first = String(d.one_liner || "").split(/(?<=\.)\s/)[0];

    if (state.tone) out.push(`<p class="ftpb-pv-tone">Tone: ${esc(state.tone)}</p>`);
    if (S.summary) {
      const top = (d.stats || [])[0];
      const txt = state.level === "plain" ? first
        : state.level === "technical" && top ? `${d.one_liner} Headline metric: ${top.label} at ${top.value} (${top.kind}).`
        : d.one_liner;
      out.push(block("Summary", `<p>${esc(txt)}</p>`));
    }
    if (S.numbers) {
      const stats = (d.stats || []).filter(EV_OK[state.evidence]).slice(0, n.numbers);
      out.push(block("The numbers", stats.length
        ? `<ul>${stats.map(s => `<li><b>${esc(s.value)}</b> ${esc(s.label)} <span class="ftpb-tag">${esc(s.evidence || s.kind)}</span></li>`).join("")}</ul>`
        : `<p class="ftpb-pv-none">No numbers meet "${esc(label(EVIDENCE, state.evidence))}".</p>`));
    }
    if (S.moves) {
      const moves = focused(d.moves || [], m => m.title + " " + m.detail).slice(0, n.moves);
      out.push(block("What they did", `<ul>${moves.map(m => `<li><b>${esc(m.title)}.</b> ${state.length === "short" ? "" : esc(m.detail)}</li>`).join("")}</ul>`));
    }
    if (S.checks) {
      const fc = (d.fact_check || []).filter(f => state.evidence !== "verified" || /verified/i.test(f.status)).slice(0, n.checks);
      out.push(block("What checks out", fc.length
        ? `<ul>${fc.map(f => `<li>${esc(f.claim)}: ${esc(f.finding)} <span class="ftpb-tag">${esc(f.status)}</span></li>`).join("")}</ul>`
        : `<p class="ftpb-pv-none">Nothing to show at this strictness.</p>`));
    }
    if (S.tries) {
      const tries = focused(d.copy_it || [], t => t).slice(0, n.tries);
      out.push(block("Try this week", `<ol>${tries.map(t => `<li>${esc(t)}</li>`).join("")}</ol>`));
    }
    if (S.links) {
      const links = (d.links || []).slice(0, n.links);
      out.push(block("Links and videos", `<ul>${links.map(l => `<li>${esc(l.title)} <span class="ftpb-tag">${esc(l.kind)}</span></li>`).join("")}</ul>`));
    }
    if (S.lessons) {
      const les = (d.lessons || []).slice(0, n.lessons);
      out.push(block("LaunchVault lessons", `<ul>${les.map(l => `<li><b>${esc(l.title)}.</b> ${esc(l.summary || "")}</li>`).join("")}</ul>`));
    }
    if (S.sources) {
      const src = (d.sources || []).slice(0, n.sources);
      out.push(block("Sources", `<ul>${src.map(s => `<li>${esc(s.title)}</li>`).join("")}</ul>`));
    }
    return out.join("") || `<p class="ftpb-pv-none">Every section is off, so the answer would come back as one plain paragraph.</p>`;
  }
  const label = (list, k) => (list.find(([x]) => x === k) || [, k])[1];

  /* ---------- the JSON the API gets ---------- */
  const sendBody = () => {
    const body = { messages: [{ role: "user", content: "How did Postiz grow?" }] };
    const pb = get();
    if (pb) body.playbook = pb;
    return body;
  };
  const sendJson = () => JSON.stringify(sendBody(), null, 2);
  const curlText = () => `curl -X POST https://foundertrail.vercel.app/api/chat \\\n  -H 'content-type: application/json' \\\n  -d '${JSON.stringify(sendBody())}'`;

  /* ---------- panel ---------- */
  let root = null;
  const radios = (name, list, val) => list.map(([k, l]) =>
    `<label class="ftpb-opt"><input type="radio" name="ftpb-${name}" value="${esc(k)}"${k === val ? " checked" : ""}><span>${esc(l)}</span></label>`).join("");

  function paint() {
    if (!root) return;
    // ponytail: class instead of :has(input:checked) — Chromium misses :has invalidation on programmatic .checked
    root.querySelectorAll(".ftpb-opt, .ftpb-chip").forEach(l => l.classList.toggle("ftpb-on", !!l.querySelector("input").checked));
    root.querySelector("#ftpb-preview").innerHTML = previewHtml();
    root.querySelector("#ftpb-json").textContent = sendJson();
    root.querySelector("#ftpb-curl").textContent = curlText();
    root.querySelector("#ftpb-prompt").textContent = toPrompt();
    root.querySelector("#ftpb-reset").disabled = !get();
  }
  function changed() { persist(); paint(); fire(); }

  function mount(container) {
    root = document.createElement("section");
    root.className = "ftpb";
    root.setAttribute("aria-label", "Playbook");
    root.innerHTML = `
      <header class="ftpb-head"><h2>Playbook</h2><p>Set the shape of every answer. Saved on this device.</p></header>

      <div class="ftpb-grid">
        <div class="ftpb-card">
          <h3>Length</h3>
          <div class="ftpb-opts" id="ftpb-length">${radios("length", LENGTHS, state.length)}</div>
        </div>
        <div class="ftpb-card">
          <h3>Reading level</h3>
          <div class="ftpb-opts" id="ftpb-level">${radios("level", LEVELS, state.level)}</div>
        </div>
        <div class="ftpb-card ftpb-wide">
          <h3>Sections</h3>
          <div class="ftpb-opts ftpb-wrap" id="ftpb-sections">${SECTIONS.map(([k, l]) =>
            `<label class="ftpb-opt"><input type="checkbox" data-sec="${esc(k)}"${state.sections[k] ? " checked" : ""}><span>${esc(l)}</span></label>`).join("")}</div>
        </div>
        <div class="ftpb-card ftpb-wide">
          <h3>Evidence</h3>
          <div class="ftpb-opts ftpb-wrap" id="ftpb-evidence">${radios("evidence", EVIDENCE, state.evidence)}</div>
        </div>
        <div class="ftpb-card ftpb-wide">
          <h3>Focus</h3>
          <div class="ftpb-opts ftpb-wrap" id="ftpb-focus">${FOCUS.map(([k, l]) =>
            `<label class="ftpb-chip"><input type="checkbox" data-foc="${esc(k)}"${state.focus.includes(k) ? " checked" : ""}><span>${esc(l)}</span></label>`).join("")}</div>
        </div>
        <div class="ftpb-card ftpb-wide">
          <h3><label for="ftpb-tone">Tone</label></h3>
          <div class="ftpb-field"><input id="ftpb-tone" type="text" maxlength="200" placeholder="Blunt, no hype, talk to me like a friend" value="${esc(state.tone)}"></div>
          <p class="ftpb-hint"><span id="ftpb-tone-n">${state.tone.length}</span>/200</p>
        </div>
      </div>

      <div class="ftpb-card ftpb-wide">
        <h3>Preview</h3>
        <div class="ftpb-pv" id="ftpb-preview"></div>
      </div>

      <div class="ftpb-card ftpb-wide">
        <h3>What the API gets</h3>
        <p class="ftpb-hint">POST /api/chat. At defaults the <code>playbook</code> field is left out.</p>
        <div class="ftpb-codewrap">
          <button type="button" class="ftpb-copy" id="ftpb-copy" data-copy="json">Copy</button>
          <pre class="ftpb-code" id="ftpb-json" tabindex="0"></pre>
        </div>
        <p class="ftpb-hint">As curl</p>
        <div class="ftpb-codewrap">
          <button type="button" class="ftpb-copy" id="ftpb-copy-curl" data-copy="curl">Copy</button>
          <pre class="ftpb-code" id="ftpb-curl" tabindex="0"></pre>
        </div>
        <p class="ftpb-hint">toPrompt()</p>
        <pre class="ftpb-code" id="ftpb-prompt" tabindex="0"></pre>
      </div>

      <div class="ftpb-foot"><button type="button" class="ftpb-reset" id="ftpb-reset">Reset to defaults</button></div>`;

    root.addEventListener("change", e => {
      const t = e.target;
      if (t.name === "ftpb-length") state.length = t.value;
      else if (t.name === "ftpb-level") state.level = t.value;
      else if (t.name === "ftpb-evidence") state.evidence = t.value;
      else if (t.dataset.sec) state.sections[t.dataset.sec] = t.checked;
      else if (t.dataset.foc) state.focus = FOCUS.map(([k]) => k).filter(k => root.querySelector(`[data-foc="${k}"]`).checked);
      else return;
      changed();
    });
    root.addEventListener("input", e => {
      if (e.target.id !== "ftpb-tone") return;
      state.tone = e.target.value.slice(0, 200);
      root.querySelector("#ftpb-tone-n").textContent = state.tone.length;
      changed();
    });
    root.addEventListener("click", e => {
      const c = e.target.closest("[data-copy]");
      if (c) {
        const text = c.dataset.copy === "curl" ? curlText() : sendJson();
        const done = () => { c.textContent = "Copied"; setTimeout(() => { c.textContent = "Copy"; }, 1400); };
        try { navigator.clipboard.writeText(text).then(done, done); } catch { done(); }
        return;
      }
      if (e.target.closest("#ftpb-reset")) reset();
    });

    (container || document.body).append(root);
    paint();
    fetch("samples/postiz.json").then(r => r.ok ? r.json() : null).then(d => { if (d && d.one_liner) { sample = { ...FALLBACK, ...d }; paint(); } })
      .catch(() => { /* built-in sample stands in */ });
    return root;
  }

  function set(obj) {
    state = valid(obj);
    if (root) {
      root.querySelectorAll(`[name="ftpb-length"]`).forEach(i => { i.checked = i.value === state.length; });
      root.querySelectorAll(`[name="ftpb-level"]`).forEach(i => { i.checked = i.value === state.level; });
      root.querySelectorAll(`[name="ftpb-evidence"]`).forEach(i => { i.checked = i.value === state.evidence; });
      root.querySelectorAll("[data-sec]").forEach(i => { i.checked = !!state.sections[i.dataset.sec]; });
      root.querySelectorAll("[data-foc]").forEach(i => { i.checked = state.focus.includes(i.dataset.foc); });
      const tone = root.querySelector("#ftpb-tone");
      tone.value = state.tone;
      root.querySelector("#ftpb-tone-n").textContent = state.tone.length;
    }
    changed();
  }
  const reset = () => set(clone(DEFAULTS));

  window.FTPlaybook = { mount, get, set, reset, onChange: fn => { if (typeof fn === "function") listeners.push(fn); }, toPrompt };
})();
