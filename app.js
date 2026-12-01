(() => {
  "use strict";
  const $ = s => document.querySelector(s);
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const safeUrl = u => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : null; } catch { return null; } };
  const host = u => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return ""; } };
  const MON = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
  const ymLabel = d => { const [y, m] = String(d).split("-"); return m ? `${MON[+m - 1] || ""} ${y}`.trim() : y; };
  const ymNum = d => { const [y, m] = String(d).split("-").map(Number); return y * 12 + ((m || 1) - 1); };
  const money = n => n >= 1e6 ? `$${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M` : n >= 1e3 ? `$${Math.round(n / 1e3)}K` : `$${Math.round(n)}`;
  const EVID = new Set(["Verified", "Live", "Wayback", "Claimed", "Sources differ", "Couldn't verify", "Estimate"]);
  const KIND = { verified: "Verified", claimed: "Claimed", estimate: "Estimate" };
  const STATUS = { verified: ["Verified", "k-verified"], differs: ["Differs", "k-differs"], "couldn't verify": ["Couldn't verify", "k-couldnt"] };

  const hero = $("#hero"), form = $("#form"), q = $("#q"), go = $("#go");
  const loading = $("#loading"), errBox = $("#error"), result = $("#result");
  let timer = null, run = 0;

  function show(which) {
    loading.hidden = which !== "loading";
    errBox.hidden = which !== "error";
    result.hidden = which !== "result";
    hero.classList.toggle("compact", which !== "home");
    go.disabled = which === "loading";
  }

  function startSteps(name) {
    $("#ldName").textContent = name;
    const steps = [...document.querySelectorAll("#steps li")];
    const t0 = Date.now(), total = 45000;
    steps.forEach(li => li.className = "");
    clearInterval(timer);
    const tick = () => {
      const t = Date.now() - t0;
      $("#ldTime").textContent = Math.floor(t / 1000) + "s";
      // ease toward 95% so the bar never claims to be done before the answer is
      const p = Math.min(.95, 1 - Math.exp(-t / (total / 2.2)));
      $("#barFill").style.width = (p * 100).toFixed(1) + "%";
      const at = Math.min(steps.length - 1, Math.floor(p / .95 * steps.length));
      steps.forEach((li, i) => li.className = i < at ? "done" : i === at ? "on" : "");
    };
    tick();
    timer = setInterval(tick, 400);
  }

  async function research(name) {
    const id = ++run;
    show("loading");
    startSteps(name);
    history.replaceState(null, "", "?q=" + encodeURIComponent(name));
    const ctl = new AbortController();
    const kill = setTimeout(() => ctl.abort(), 120000);
    try {
      const r = await fetch("/api/breakdown", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ company: name }), signal: ctl.signal,
      });
      let d = null;
      try { d = await r.json(); } catch { /* non-JSON error page */ }
      if (id !== run) return;
      if (!r.ok || !d || d.error) throw new Error((d && d.error) || `The research service answered ${r.status}.`);
      render(d, false);
    } catch (e) {
      if (id !== run) return;
      clearInterval(timer);
      $("#errMsg").textContent = e.name === "AbortError" ? "Grok took too long on this one." : (e.message || "Something went wrong.");
      show("error");
    } finally { clearTimeout(kill); }
  }

  async function sample(slug) {
    const id = ++run;
    clearInterval(timer);
    try {
      const r = await fetch(`samples/${slug}.json`);
      const d = await r.json();
      if (id !== run) return;
      history.replaceState(null, "", "?sample=" + slug);
      render(d, true);
    } catch {
      $("#errMsg").textContent = "Couldn't load that sample.";
      show("error");
    }
  }

  function chart(timeline) {
    const tl = (timeline || []).filter(t => t && /^\d{4}(-\d{2})?$/.test(t.date)).sort((a, b) => ymNum(a.date) - ymNum(b.date));
    const pts = tl.filter(t => typeof t.metric === "number" && isFinite(t.metric));
    if (pts.length < 2) return { svg: '<div class="no-chart">Not enough public numbers to draw a line for this one. The timeline below still shows what happened.</div>', tl };
    const W = 960, H = 340, L = 56, R = 16, T = 20, B = 64;
    // the x range starts at the first metric point; earlier events get pinned to the left edge
    const x0 = ymNum(pts[0].date), x1 = Math.max(ymNum(tl[tl.length - 1].date), ymNum(pts[pts.length - 1].date));
    const span = Math.max(1, x1 - x0);
    const maxV = Math.max(...pts.map(p => p.metric)) * 1.08;
    const X = d => L + (Math.max(0, ymNum(d) - x0) / span) * (W - L - R);
    const Y = v => T + (1 - v / maxV) * (H - T - B);
    const line = pts.map((p, i) => `${i ? "L" : "M"}${X(p.date).toFixed(1)} ${Y(p.metric).toFixed(1)}`).join(" ");
    const area = `${line} L${X(pts[pts.length - 1].date).toFixed(1)} ${H - B} L${X(pts[0].date).toFixed(1)} ${H - B} Z`;
    let len = 0;
    for (let i = 1; i < pts.length; i++) len += Math.hypot(X(pts[i].date) - X(pts[i - 1].date), Y(pts[i].metric) - Y(pts[i - 1].metric));
    const ticks = [0, .25, .5, .75, 1].map(f => maxV / 1.08 * f);
    const grid = ticks.map(v => `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}"/>`).join("");
    const yl = ticks.map(v => `<text x="${L - 8}" y="${Y(v) + 4}" text-anchor="end">${money(v)}</text>`).join("");
    const years = [];
    for (let y = Math.ceil(x0 / 12); y * 12 <= x1; y++) years.push(y);
    const step = Math.ceil(years.length / 8);
    const xl = years.filter((_, i) => i % step === 0).map(y => `<text x="${X(y + "-01")}" y="${H - B + 18}" text-anchor="middle">${y}</text>`).join("");
    // events: numbered markers. With a metric they sit on the line; without, on a row under the axis.
    const evs = tl.map((t, i) => {
      const has = typeof t.metric === "number";
      const cx = X(t.date), cy = has ? Y(t.metric) : H - B + 38;
      const stem = has ? "" : `<line class="stem" x1="${cx}" x2="${cx}" y1="${H - B}" y2="${cy - 9}"/>`;
      return `<g class="ev" data-i="${i}" tabindex="0" role="button" aria-label="${esc(ymLabel(t.date) + ": " + t.event)}">${stem}<circle cx="${cx}" cy="${cy}" r="9"/><text x="${cx}" y="${cy}">${i + 1}</text><title>${esc(ymLabel(t.date) + ": " + t.event)}</title></g>`;
    }).join("");
    const dots = pts.map(p => `<circle class="pt" cx="${X(p.date)}" cy="${Y(p.metric)}" r="3.5"/>`).join("");
    const svg = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(pts[0].metric_label || "Metric")} over time">
      <defs><linearGradient id="ftFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FF4D1F" stop-opacity=".28"/><stop offset="1" stop-color="#FF4D1F" stop-opacity="0"/></linearGradient></defs>
      <g class="grid">${grid}</g><g class="ax">${yl}${xl}</g>
      <path class="area" d="${area}"/><path class="ln" d="${line}" style="--len:${Math.ceil(len)}"/>${dots}${evs}</svg>`;
    return { svg, tl };
  }

  function render(d, isSample) {
    clearInterval(timer);
    const site = safeUrl(d.url);
    const { svg, tl } = chart(d.timeline);
    const label = (tl.find(t => t.metric_label) || {}).metric_label || "Revenue";
    const stats = (d.stats || []).map(s => {
      const k = KIND[s.kind] ? s.kind : "estimate", src = safeUrl(s.source);
      const ev = s.evidence || (EVID.has(s.label) ? s.label : KIND[k]), name = EVID.has(s.label) ? (s.name || "") : s.label;
      return `<div class="stat"><span class="tag k-${k}">${esc(ev)}</span><span class="v">${esc(s.value)}</span><span class="l">${esc(name)}</span>${src ? `<a class="s" href="${esc(src)}" target="_blank" rel="noopener">${esc(host(src))}</a>` : s.source ? `<span class="s">${esc(s.source)}</span>` : ""}</div>`;
    }).join("");
    const events = tl.map((t, i) => `<li data-i="${i}"><span class="n">${i + 1}</span><span class="d">${esc(ymLabel(t.date))}</span><span class="t">${esc(t.event)}${typeof t.metric === "number" ? `<span class="m">${money(t.metric)}</span>` : ""}</span></li>`).join("");
    const moves = (d.moves || []).map(m => `<li><b>${esc(m.title)}</b><p>${esc(m.detail)}</p></li>`).join("");
    const copy = (d.copy_it || []).map((c, i) => `<li><label><input type="checkbox" data-c="${i}"><span>${esc(c)}</span></label></li>`).join("");
    const fc = (d.fact_check || []).map(f => {
      const [txt, cls] = STATUS[f.status] || STATUS["couldn't verify"];
      return `<tr><td>${esc(f.claim)}</td><td>${esc(f.finding)}</td><td><span class="tag ${cls}">${txt}</span></td></tr>`;
    }).join("");
    const srcs = (d.sources || []).map(s => safeUrl(s.url)).map((u, i) => u ? `<li><a href="${esc(u)}" target="_blank" rel="noopener">${esc(d.sources[i].title || host(u))}</a><span class="host">${esc(host(u))}</span></li>` : "").join("");

    result.innerHTML = `
      <header class="r-head"><div><h2>${esc(d.company)}</h2><p>${esc(d.one_liner)}</p>
        ${isSample ? '<div class="sample-note">Sample from a finished LaunchVault story. Type any company above for a live one.</div>' : ""}</div>
        ${site ? `<a class="site" href="${esc(site)}" target="_blank" rel="noopener">${esc(host(site))} ↗</a>` : ""}</header>
      ${stats ? `<div class="stats">${stats}</div>` : ""}
      <section class="card"><h3>Why the line moved</h3><p class="sub">${esc(label)}. Numbered dots are what the founders did; tap one.</p>${svg}<ol class="events">${events}</ol></section>
      <div class="two">
        ${moves ? `<section class="card"><h3>The moves</h3><p class="sub">What they did, in order.</p><ol class="moves">${moves}</ol></section>` : ""}
        ${copy ? `<section class="card"><h3>Copy it at 15-20</h3><p class="progress" id="prog"></p><ul class="copy">${copy}</ul></section>` : ""}
      </div>
      ${fc ? `<section class="card" style="margin-top:18px"><h3>Fact check</h3><p class="sub">What the founders said, against what we could find.</p><table class="fc"><thead><tr><th>Claim</th><th>What we found</th><th>Status</th></tr></thead><tbody>${fc}</tbody></table></section>` : ""}
      ${srcs ? `<section class="card"><h3>Sources</h3><ul class="sources">${srcs}</ul></section>` : ""}`;
    show("result");
    wire(d.company);
    result.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  }

  function wire(company) {
    const hi = i => result.querySelectorAll("[data-i]").forEach(el => el.classList.toggle("hi", el.dataset.i === String(i)));
    result.querySelectorAll(".ev, .events li").forEach(el => {
      el.addEventListener("mouseenter", () => hi(el.dataset.i));
      el.addEventListener("mouseleave", () => hi(-1));
      el.addEventListener("focus", () => hi(el.dataset.i));
      el.addEventListener("click", () => {
        hi(el.dataset.i);
        if (el.classList.contains("ev")) result.querySelector(`.events li[data-i="${el.dataset.i}"]`)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      });
    });
    const key = "ft-copy-" + String(company).toLowerCase();
    let saved = [];
    try { saved = JSON.parse(localStorage.getItem(key) || "[]"); } catch { /* storage blocked */ }
    const boxes = [...result.querySelectorAll(".copy input")];
    const prog = () => { const p = $("#prog"); if (p) p.textContent = `${boxes.filter(b => b.checked).length} of ${boxes.length} done`; };
    boxes.forEach(b => {
      b.checked = saved.includes(+b.dataset.c);
      b.addEventListener("change", () => {
        prog();
        try { localStorage.setItem(key, JSON.stringify(boxes.filter(x => x.checked).map(x => +x.dataset.c))); } catch { /* ignore */ }
      });
    });
    prog();
  }

  form.addEventListener("submit", e => {
    e.preventDefault();
    const name = q.value.trim();
    if (!name) return;
    research(name);
  });
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-sample]");
    if (b) { q.value = b.textContent.trim(); sample(b.dataset.sample); }
  });

  const params = new URLSearchParams(location.search);
  if (params.get("sample")) sample(params.get("sample").replace(/[^a-z0-9-]/g, ""));
  else if (params.get("q")) { q.value = params.get("q"); research(params.get("q")); }
})();
