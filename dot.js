/* FounderTrail: "Dot", the little glazed treat, ported from the LaunchVault app (site/assets/newapp/dot.js).
   It can be dragged anywhere on wide screens, watches your pointer while its panel is open, blinks, bobs,
   and hands a typed question back to the page through opts.onAsk(text). No navigation, no network of its own.
   Also owns the two UI skins (window.FTSkin): Dot is part of the "timbit" skin and is off in "vault".
   Stored on this device: ft-skin, ft-dot-flavour, ft-dot-pos ([x, y] as fractions of the window).
   CSS lives in skins.css (.ftdot-*), not injected. */
(() => {
  "use strict";
  const d = document, w = window, $ = (s, r = d) => r.querySelector(s);
  const ls = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
    set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  };
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const small = () => innerWidth <= 720;
  const dockH = () => parseFloat(getComputedStyle(d.documentElement).getPropertyValue("--ftv-dock-h")) || 0;

  /* ---------- drawing: one body, five coatings ---------- */
  const FL = {
    honey:      { name: "Honey dip",        body: "#DE9440", feet: "#B9762A", glaze: "#F3C27A", cheek: "#F08A5A", top: "shine" },
    chocolate:  { name: "Chocolate glazed", body: "#96613F", feet: "#6A4129", glaze: "#5A3320", cheek: "#D97B58", top: "powder" },
    sprinkle:   { name: "Sprinkle",         body: "#DE9440", feet: "#B9762A", glaze: "#FFF3EA", cheek: "#F08A5A", top: "sprinkles" },
    strawberry: { name: "Strawberry",       body: "#DE9440", feet: "#B9762A", glaze: "#FF8FA8", cheek: "#F08A5A", top: "white" },
    old:        { name: "Old fashioned",    body: "#CF8A44", feet: "#A8692A", glaze: "",        cheek: "#F08A5A", top: "cracks" },
  };
  const L = (p, c, sw = 3.2) => `<path d="${p}" stroke="${c}" stroke-width="${sw}" stroke-linecap="round"/>`;
  const TOP = {
    shine: L("M23 31 Q29 21 40 18", "#fff") + '<circle cx="47" cy="17.5" r="1.9" fill="#fff"/>',
    powder: [[30, 27, 1.9], [40, 20, 1.5], [52, 24, 2.1], [63, 19, 1.5], [72, 29, 1.9], [45, 33, 1.4], [60, 35, 1.6], [22, 37, 1.4], [80, 39, 1.4]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/>`).join(""),
    sprinkles: L("M29 29 l5 3", "#00C27A") + L("M45 22 l6 -1", "#2F6BFF") + L("M62 26 l4 4", "#7B5CFF") + L("M73 36 l5 -2", "#FF4D1F") + L("M37 37 l4 -3", "#FF4D1F") + L("M54 34 l5 2", "#00C27A"),
    white: L("M23 31 Q29 21 40 18", "#fff") + L("M52 24 l5 2", "#fff", 3) + L("M66 30 l4 -3", "#fff", 3) + L("M40 34 l4 3", "#fff", 3) + L("M75 39 l4 1", "#fff", 3),
    cracks: L("M24 34 Q33 27 41 31", "#A8692A", 3) + L("M57 25 Q66 23 73 30", "#A8692A", 3) + L("M44 41 Q51 37 58 41", "#A8692A", 3),
  };
  const draw = (flavour, size = 64) => { const f = FL[flavour] || FL.honey;
    return `<svg width="${size}" height="${size}" viewBox="0 -3 100 100" fill="none" aria-hidden="true">
<ellipse cx="38" cy="90" rx="9" ry="5" fill="${f.feet}"/><ellipse cx="62" cy="90" rx="9" ry="5" fill="${f.feet}"/>
<path d="M50 13 C74 13 90 31 90 54 C90 76 74 89 50 89 C26 89 10 76 10 54 C10 31 26 13 50 13 Z" fill="${f.body}"/>
${f.glaze ? `<path class="ftdot-glaze" d="M11 46 C13 27 29 13 50 13 C71 13 87 27 89 46 C85 51 80 51 76 46 C72 41 67 42 64 48 C61 54 55 54 52 48 C49 42 44 42 41 47 C38 53 32 54 28 48 C24 42 16 43 11 46 Z" fill="${f.glaze}"/>` : ""}${TOP[f.top]}
<g class="ftdot-eyes"><g class="ftdot-eye l"><ellipse cx="38" cy="63" rx="5.5" ry="7" fill="#0B0B10"/><circle class="ftdot-glint" cx="38" cy="63" r="2.1" fill="#fff"/><circle class="ftdot-spark" cx="36.32" cy="65.75" r="1" fill="#fff"/></g><g class="ftdot-eye r"><ellipse cx="62" cy="63" rx="5.5" ry="7" fill="#0B0B10"/><circle class="ftdot-glint" cx="62" cy="63" r="2.1" fill="#fff"/><circle class="ftdot-spark" cx="60.32" cy="65.75" r="1" fill="#fff"/></g></g>
<ellipse class="ftdot-cheek l" cx="26" cy="72" rx="5.5" ry="3.3" fill="${f.cheek}"/><ellipse class="ftdot-cheek r" cx="74" cy="72" rx="5.5" ry="3.3" fill="${f.cheek}"/>
<g class="ftdot-smile">${L("M46 72 Q50 76 54 72", "#0B0B10", 2.4)}</g><ellipse class="ftdot-oh" cx="50" cy="76" rx="2.8" ry="3.2" fill="#0B0B10"/></svg>`; };

  /* ---------- state ---------- */
  let flavour = FL[ls.get("ft-dot-flavour")] ? ls.get("ft-dot-flavour") : "honey";
  let opts = {}, el = null, panel = null, btn = null;
  const say = t => { const s = panel && $(".ftdot-say", panel); if (s) s.textContent = t; };
  const mood = m => { if (el) el.dataset.mood = m; };

  function open(on) {
    if (!panel) return;
    panel.hidden = !on; btn.setAttribute("aria-expanded", String(on)); mood("idle");
    if (!on) return;
    place();
    const inp = $("input", panel); if (inp && !small()) inp.focus({ preventScroll: true });
  }
  function place() {                                                  // the panel opens toward the middle of the window
    if (!el || !panel) return; const r = el.getBoundingClientRect();
    panel.dataset.x = r.left + r.width / 2 > innerWidth / 2 ? "l" : "r";
    panel.dataset.y = r.top + r.height / 2 > innerHeight / 2 ? "u" : "d";
  }
  function setPos(fx, fy) {
    const s = 68;
    el.style.left = Math.max(8, Math.min(innerWidth - s - 8, fx * innerWidth)) + "px";
    el.style.top = Math.max(8, Math.min(innerHeight - s - 8, fy * innerHeight)) + "px";
    el.style.right = el.style.bottom = "auto";
  }
  function restPos() {                                                // default spot: bottom right, clear of the composer
    el.style.left = el.style.top = "";
    el.style.right = ""; el.style.bottom = "";
  }
  const flavourRow = () => Object.keys(FL).map(k =>
    `<button type="button" role="radio" aria-checked="${flavour === k}" data-ftfl="${k}" title="${FL[k].name}" aria-label="${FL[k].name}">${draw(k, 26)}</button>`).join("");

  function build() {
    if (el) el.remove();
    el = d.createElement("div"); el.className = "ftdot"; el.dataset.mood = "idle";
    el.style.setProperty("--ftdot-dock", dockH() + "px");
    el.innerHTML = `<button class="ftdot-b" type="button" aria-label="Open Dot" aria-expanded="false" aria-controls="ftdotP">${draw(flavour)}</button>
<div class="ftdot-p" id="ftdotP" role="dialog" aria-label="Dot" hidden><p class="ftdot-say" role="status">Hi. Ask me about any startup and I'll pass it on.</p>
<form><input type="text" maxlength="500" placeholder="Ask me anything" aria-label="Ask Dot a question" enterkeyhint="send"><button type="submit" aria-label="Ask"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg></button></form>
<div class="ftdot-fl" role="radiogroup" aria-label="Flavour">${flavourRow()}</div></div>`;
    d.body.appendChild(el); btn = $(".ftdot-b", el); panel = $(".ftdot-p", el);
    const pos = ls.get("ft-dot-pos"); if (Array.isArray(pos) && !small()) setPos(pos[0], pos[1]);

    /* drag (wide screens), or a plain tap */
    let sx = 0, sy = 0, ox = 0, oy = 0, drag = false, down = false;
    btn.addEventListener("pointerdown", e => { down = true; drag = false; sx = e.clientX; sy = e.clientY;
      const r = el.getBoundingClientRect(); ox = e.clientX - r.left; oy = e.clientY - r.top;
      try { btn.setPointerCapture(e.pointerId); } catch {} });
    btn.addEventListener("pointermove", e => { if (!down || small()) return;
      if (!drag && Math.hypot(e.clientX - sx, e.clientY - sy) < 6) return;
      drag = true; el.classList.add("drag"); if (!panel.hidden) open(false);
      setPos((e.clientX - ox) / innerWidth, (e.clientY - oy) / innerHeight); });
    const up = () => { if (!down) return; down = false; el.classList.remove("drag");
      if (drag) { const r = el.getBoundingClientRect(); ls.set("ft-dot-pos", [+(r.left / innerWidth).toFixed(4), +(r.top / innerHeight).toFixed(4)]); } };
    btn.addEventListener("pointerup", up); btn.addEventListener("pointercancel", up);
    btn.addEventListener("click", e => { if (drag) { e.preventDefault(); drag = false; return; } open(panel.hidden); });

    /* it listens (wide eyes) only while you are typing to it, and settles a moment after you stop */
    const inp = $("input", panel);
    inp.addEventListener("focus", () => mood("listening"));
    inp.addEventListener("input", () => mood("listening"));
    inp.addEventListener("blur", () => { if (el && el.dataset.mood === "listening") mood("idle"); });

    $("form", panel).addEventListener("submit", e => {
      e.preventDefault();
      const v = inp.value.trim(); if (!v) return;
      inp.value = ""; mood("thinking"); say("Passed it on.");
      open(false);
      try { if (typeof opts.onAsk === "function") opts.onAsk(v); } catch (err) { console.error(err); }
      setTimeout(() => { if (el && el.dataset.mood === "thinking") mood("idle"); say("Hi. Ask me about any startup and I'll pass it on."); }, 1200);
    });
    panel.addEventListener("click", e => {
      const b = e.target.closest("[data-ftfl]"); if (!b) return;
      api.setFlavour(b.dataset.ftfl);
    });
  }

  /* left alone, it looks around: left, up, right, back to you. The pointer takes over again as soon as it moves. */
  let lastMove = 0, li = 0, wandering = false;
  const REST = [2, -2.8], LOOK = [[-2.8, 0], [-2.8, 0], [0, -4], [2.4, -3], [2.8, 0], REST, REST, [-2, 3], [0, -4], REST];
  function wander() {
    const using = !!panel && !panel.hidden;                           // it only watches your pointer while its panel is open
    if (el && el.dataset.mood === "idle" && (!using || Date.now() - lastMove > 1400)) {
      const g = LOOK[li++ % LOOK.length]; el.style.setProperty("--ex", g[0] + "px"); el.style.setProperty("--ey", g[1] + "px");
    } else if (el && el.dataset.mood === "listening" && Date.now() - lastMove > 1400) {
      el.style.setProperty("--ex", REST[0] + "px"); el.style.setProperty("--ey", REST[1] + "px");
    }
    setTimeout(wander, 900 + Math.random() * 1500);
  }
  /* eyes follow the pointer a little (mouse only); a blink is CSS */
  function watch() {
    let q = 0;
    addEventListener("pointermove", e => { lastMove = Date.now(); if (!el || q) return;
      q = requestAnimationFrame(() => { q = 0; if (!el || !panel || panel.hidden) return;
        const r = el.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2),
          n = Math.hypot(dx, dy) || 1, k = Math.min(1, n / 200);
        el.style.setProperty("--ex", (dx / n * 2.8 * k).toFixed(2) + "px");
        el.style.setProperty("--ey", (dy / n * 4 * k).toFixed(2) + "px"); }); }, { passive: true });
  }

  d.addEventListener("click", e => { if (panel && !panel.hidden && !e.target.closest(".ftdot")) open(false); });
  d.addEventListener("keydown", e => { if (e.key === "Escape" && panel && !panel.hidden) { open(false); btn.focus(); } });
  addEventListener("resize", () => { if (!el) return;
    el.style.setProperty("--ftdot-dock", dockH() + "px");
    if (small()) restPos(); else { const p = ls.get("ft-dot-pos"); if (Array.isArray(p)) setPos(p[0], p[1]); }
    place(); });

  const api = w.FTDot = {
    mount(o) {
      opts = Object.assign({}, opts, o || {});
      if (!d.body) { d.addEventListener("DOMContentLoaded", () => api.mount()); return api; }
      build();
      if (!reduce && !wandering) { wandering = true; wander(); if (matchMedia("(hover:hover) and (pointer:fine)").matches) watch(); }
      return api;
    },
    unmount() { if (el) el.remove(); el = panel = btn = null; return api; },
    setFlavour(name) {
      if (!FL[name]) return api;
      flavour = name; ls.set("ft-dot-flavour", name);
      if (btn) btn.innerHTML = draw(flavour);
      if (panel) { $(".ftdot-fl", panel).innerHTML = flavourRow(); say(FL[flavour].name + ". Good choice."); }
      return api;
    },
    flavours: () => Object.keys(FL).map(id => ({ id, name: FL[id].name })),
  };

  /* ---------- the two skins ---------- */
  const SKINS = [{ id: "vault", name: "Vault" }, { id: "timbit", name: "Timbit" }];
  const valid = s => SKINS.some(k => k.id === s) ? s : "vault";
  w.FTSkin = {
    get: () => valid(d.documentElement.dataset.skin),
    set(name) {
      const s = valid(name);
      d.documentElement.dataset.skin = s;
      ls.set("ft-skin", s);
      s === "timbit" ? api.mount() : api.unmount();
      dispatchEvent(new CustomEvent("ft:skin", { detail: { skin: s } }));
      return s;
    },
    list: () => SKINS.map(s => ({ ...s })),
  };
  d.documentElement.dataset.skin = valid(ls.get("ft-skin"));          // applied before paint; nothing is mounted here
})();
