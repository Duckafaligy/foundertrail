/* FounderTrail voice composer. window.FTVoice = { mount, dock, setThinking, readBack, supported } */
(function () {
  "use strict";
  var MONO = '"Geist Mono",ui-monospace,monospace';
  var CSS = `
.ftv,.ftv-read{--i1:#F4F2EE;--i2:#B9B7C0;--i3:#8F8D98;--em:#FF4D1F;--mi:#00C27A;--hl:rgba(255,255,255,.1);font-family:Geist,system-ui,sans-serif}
.ftv{color:var(--i2);display:grid;grid-template-areas:"card" "seg" "sugs" "note";justify-items:center;gap:16px;width:100%;box-sizing:border-box}
.ftv *{box-sizing:border-box}
.ftv-card{grid-area:card;--lv:0;--gc:255 255 255;--gs:1;position:relative;width:min(100%,520px);min-height:248px;padding:36px 28px 28px;border-radius:28px;background:#131319;border:1px solid var(--hl);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:20px;text-align:center}
.ftv-card::before{content:"";position:absolute;inset:-1px;border-radius:inherit;pointer-events:none;opacity:0;transition:opacity .35s;box-shadow:0 0 calc((14px + var(--lv) * 64px) * var(--gs)) calc(var(--lv) * 16px * var(--gs)) rgb(var(--gc) / calc(.14 + var(--lv) * .45)),inset 0 0 0 1px rgb(var(--gc) / calc(.3 + var(--lv) * .5))}
.ftv-card[data-glow]::before{opacity:1}
.ftv-card[data-glow=mint]{--gc:0 194 122}
.ftv-card[data-glow=ember]{--gc:255 77 31}
.ftv-live{font-size:22px;line-height:30px;font-weight:500;color:var(--i1);letter-spacing:-.01em;max-width:420px;min-height:30px;overflow-wrap:anywhere}
.ftv-live i{font-style:normal;color:var(--i3)}
.ftv-talk{display:flex;flex-direction:column;align-items:center;gap:10px}
.ftv-mic{width:72px;height:72px;flex:none;border-radius:50%;border:0;background:var(--em);color:#fff;display:grid;place-items:center;cursor:pointer;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;transition:transform .15s,filter .15s,background .2s}
.ftv-mic:hover{filter:brightness(1.08)}
.ftv-mic[aria-pressed=true]{transform:scale(.94);background:var(--mi)}
.ftv-mic:focus-visible{outline:2px solid #fff;outline-offset:3px}
.ftv-mic:disabled{opacity:.45;cursor:default;filter:none}
.ftv-mic svg{width:28px;height:28px;pointer-events:none}
.ftv-hint{font:400 13px/18px ${MONO};color:var(--i3)}
.ftv-hint kbd{font:inherit;border:1px solid var(--hl);border-radius:6px;padding:1px 6px;color:var(--i2)}
.ftv-form{display:none;width:100%;gap:8px;padding:6px;border-radius:16px;background:#15151C;border:1px solid var(--hl);transition:border-color .2s}
.ftv-form:focus-within{border-color:rgba(255,77,31,.6)}
.ftv-form input{flex:1;min-width:0;background:none;border:0;outline:0;color:var(--i1);font:inherit;font-size:16px;padding:10px}
.ftv-form input::placeholder{color:rgba(255,255,255,.38)}
.ftv-form button{border:0;border-radius:10px;background:var(--em);color:#fff;font:600 15px Geist,system-ui,sans-serif;padding:0 18px;cursor:pointer}
.ftv-form button:disabled,.ftv-form input:disabled{opacity:.5;cursor:default}
.ftv[data-mode=text] .ftv-form{display:flex}
.ftv[data-mode=text] .ftv-talk{display:none}
.ftv-seg{grid-area:seg;display:inline-flex;padding:3px;border:1px solid var(--hl);border-radius:999px;background:#0E0E13}
.ftv-seg button{border:0;background:none;color:var(--i3);font:500 13px/1 ${MONO};padding:9px 16px;border-radius:999px;cursor:pointer;transition:color .2s,background .2s}
.ftv-seg button:hover{color:var(--i1)}
.ftv-seg button[aria-pressed=true]{background:rgba(255,255,255,.09);color:var(--i1)}
.ftv-seg button:focus-visible,.ftv-sug:focus-visible,.ftv-rb:focus-visible,.ftv-form button:focus-visible{outline:2px solid var(--em);outline-offset:2px}
.ftv-seg [hidden]{display:none}
.ftv-sugs{grid-area:sugs;display:flex;flex-wrap:wrap;gap:8px;justify-content:center;max-width:560px}
.ftv-sugs:empty{display:none}
.ftv-sug{border:1px solid var(--hl);background:rgba(255,255,255,.03);color:var(--i1);border-radius:999px;padding:7px 14px;font:inherit;font-size:14px;cursor:pointer;transition:border-color .2s,background .2s}
.ftv-sug:hover{border-color:rgba(255,77,31,.5);background:rgba(255,77,31,.08)}
.ftv-note{grid-area:note;margin:0;font-size:13px;line-height:18px;color:var(--i3);text-align:center}
.ftv-note:empty{display:none}
.ftv-bar{position:absolute;left:28px;right:28px;bottom:-1px;height:2px;overflow:hidden;border-radius:2px;opacity:0;transition:opacity .2s;pointer-events:none}
.ftv-bar::after{content:"";position:absolute;top:0;bottom:0;left:0;width:35%;background:linear-gradient(90deg,transparent,var(--em),transparent);animation:ftvSweep 1.4s cubic-bezier(.4,0,.2,1) infinite}
.ftv[data-state=thinking] .ftv-bar{opacity:1}
@keyframes ftvSweep{from{transform:translateX(-100%)}to{transform:translateX(290%)}}
.ftv[data-layout=dock]{position:fixed;left:0;right:0;bottom:0;z-index:50;grid-template-areas:"seg card" "note note";grid-template-columns:auto minmax(0,1fr);align-items:center;gap:8px 10px;padding:18px max(16px,calc((100% - 760px) / 2 + 16px)) calc(14px + env(safe-area-inset-bottom));background:linear-gradient(to top,#07070A 62%,rgba(7,7,10,0))}
.ftv[data-layout=dock] .ftv-card{--gs:.45;width:100%;min-height:60px;padding:8px 8px 8px 18px;border-radius:20px;flex-direction:row;justify-content:flex-start;gap:12px;text-align:left}
.ftv[data-layout=dock] .ftv-live{flex:1;min-width:0;max-width:none;font-size:15px;line-height:22px;font-weight:400;min-height:22px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ftv[data-layout=dock] .ftv-talk{flex-direction:row}
.ftv[data-layout=dock] .ftv-hint,.ftv[data-layout=dock] .ftv-sugs{display:none}
.ftv[data-layout=dock] .ftv-mic{width:44px;height:44px}
.ftv[data-layout=dock] .ftv-mic svg{width:20px;height:20px}
.ftv[data-layout=dock][data-mode=text] .ftv-live{display:none}
.ftv[data-layout=dock][data-mode=text] .ftv-card{padding:6px}
.ftv[data-layout=dock][data-mode=text] .ftv-form{border:0;background:none;padding:0}
.ftv[data-layout=dock] .ftv-bar{left:18px;right:18px}
.ftv[data-layout=dock] .ftv-seg button{padding:9px 12px}
.ftv[data-layout=dock] .ftv-note{font-size:12px}
@media (max-width:480px){.ftv[data-layout=hero] .ftv-card{padding:28px 20px 22px;min-height:224px}.ftv[data-layout=hero] .ftv-live{font-size:20px;line-height:28px}.ftv[data-layout=dock]{padding-left:12px;padding-right:12px;gap:8px}}
.ftv-seg.solo{display:none}
.ftv-read{display:inline-flex;flex-wrap:wrap;gap:8px;align-items:center}
.ftv-rb{border:1px solid var(--hl);background:rgba(255,255,255,.03);color:var(--i1);border-radius:999px;padding:7px 14px;font:500 14px/18px Geist,system-ui,sans-serif;display:inline-flex;gap:8px;align-items:center;cursor:pointer;transition:border-color .2s,background .2s}
.ftv-rb:hover:not(:disabled){border-color:rgba(255,77,31,.5)}
.ftv-rb:disabled{opacity:.5;cursor:default}
.ftv-rb svg{width:16px;height:16px;flex:none}
@media (prefers-reduced-motion:reduce){.ftv *,.ftv-read *{animation:none!important;transition:none!important}.ftv-bar::after{left:32%}}
`;
  var MIC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
  var SPK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>';
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  var SS = window.speechSynthesis && window.SpeechSynthesisUtterance ? window.speechSynthesis : null;
  var KBD = !(window.matchMedia && matchMedia("(hover: none)").matches); // touch-only devices get no Space hint
  var inst = null;      // the one mounted composer
  var reading = null;   // the active read-back controller

  function injectCSS() {
    if (document.getElementById("ftv-css")) return;
    var s = document.createElement("style");
    s.id = "ftv-css";
    s.textContent = CSS;
    document.head.appendChild(s);
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function reduced() { return !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches); }

  // ---- glow: one rAF loop drives --lv on the card ----
  var lv = 0, lvShown = -1, glowRaf = 0, levelFn = null;
  function setGlow(color) {
    if (!inst) return;
    if (color) inst.card.setAttribute("data-glow", color); else inst.card.removeAttribute("data-glow");
  }
  function paint(v) {
    if (!inst || Math.abs(v - lvShown) < 0.004) return; // nothing changes when silent: no idle motion
    lvShown = v;
    inst.card.style.setProperty("--lv", v.toFixed(3));
  }
  function loop() {
    glowRaf = 0;
    if (!levelFn) return;
    var target = levelFn();
    lv += (target - lv) * 0.25;
    if (lv < 0.003) lv = 0;
    paint(lv);
    glowRaf = requestAnimationFrame(loop);
  }
  function runGlow(fn) {
    levelFn = fn;
    if (reduced()) { cancelAnimationFrame(glowRaf); glowRaf = 0; paint(fn ? 0.35 : 0); return; }
    if (fn && !glowRaf) glowRaf = requestAnimationFrame(loop);
    if (!fn) { cancelAnimationFrame(glowRaf); glowRaf = 0; lv = 0; paint(0); }
  }

  function mount(container, opts) {
    injectCSS();
    opts = opts || {};
    if (inst) inst.destroy();
    var talkOK = !!SR;
    var prompt = opts.prompt || "Ask about any startup";
    var root = document.createElement("div");
    root.className = "ftv";
    root.setAttribute("data-layout", "hero");
    root.setAttribute("data-mode", talkOK && opts.mode !== "text" ? "talk" : "text");
    root.setAttribute("data-state", "idle");
    root.innerHTML =
      '<div class="ftv-card"><div class="ftv-live" aria-live="polite"></div>' +
      '<div class="ftv-talk"><button type="button" class="ftv-mic" aria-label="Hold to talk" aria-pressed="false">' + MIC + '</button><span class="ftv-hint">' + (KBD ? "Hold to talk, or hold <kbd>Space</kbd>" : "Hold the button to talk") + '</span></div>' +
      '<form class="ftv-form" autocomplete="off"><input type="text" enterkeyhint="send" aria-label="Your question" placeholder="' + esc(opts.placeholder || "Type a startup or a question") + '"><button type="submit">Ask</button></form>' +
      '<div class="ftv-bar"></div></div>' +
      '<div class="ftv-seg' + (talkOK ? "" : " solo") + '" role="group" aria-label="Input mode"><button type="button" data-m="talk"' + (talkOK ? "" : " hidden") + '>Talk</button><button type="button" data-m="text">Text</button></div>' +
      '<div class="ftv-sugs">' + (opts.suggestions || []).map(function (s) { return '<button type="button" class="ftv-sug">' + esc(s) + "</button>"; }).join("") + "</div>" +
      '<p class="ftv-note">' + (talkOK ? "" : "Voice input isn't available in this browser. Type instead.") + "</p>";
    container.appendChild(root);

    var card = root.querySelector(".ftv-card"), live = root.querySelector(".ftv-live"), mic = root.querySelector(".ftv-mic");
    var input = root.querySelector("input"), sendBtn = root.querySelector(".ftv-form button"), note = root.querySelector(".ftv-note");
    var self = { root: root, card: card };
    inst = self;

    function state() { return root.getAttribute("data-state"); }
    function setState(s) {
      root.setAttribute("data-state", s);
      var busy = s === "thinking";
      mic.disabled = busy; input.disabled = busy; sendBtn.disabled = busy;
    }
    function idleText() { return root.getAttribute("data-layout") === "dock" ? (root.getAttribute("data-mode") === "talk" ? (KBD && innerWidth > 560 ? "Hold to talk, or hold Space" : "Hold the mic to talk") : "") : prompt; }
    function showText(t) { live.textContent = t; }
    self.idleText = function () { showText(idleText()); };
    showText(idleText());
    function submit(text) {
      text = String(text || "").trim();
      if (!text || state() === "thinking") return;
      showText(text);
      if (typeof opts.onSubmit === "function") opts.onSubmit(text);
    }

    // ---- mode toggle ----
    var segBtns = root.querySelectorAll(".ftv-seg button");
    function setMode(m) {
      if (m === "talk" && !talkOK) m = "text";
      root.setAttribute("data-mode", m);
      segBtns.forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-m") === m ? "true" : "false"); });
      if (state() === "idle") showText(idleText());
    }
    setMode(root.getAttribute("data-mode"));
    segBtns.forEach(function (b) {
      b.addEventListener("click", function () { setMode(b.getAttribute("data-m")); if (b.getAttribute("data-m") === "text") input.focus(); else mic.focus(); });
    });
    root.querySelectorAll(".ftv-sug").forEach(function (b) { b.addEventListener("click", function () { submit(b.textContent); }); });
    root.querySelector(".ftv-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var v = input.value;
      if (!v.trim() || state() === "thinking") return;
      input.value = "";
      submit(v);
    });

    // ---- push to talk ----
    var rec = null, released = true, finalText = "", interim = "", prefix = "", err = "", done = true, endTimer = 0;
    var stream = null, actx = null;
    function render() {
      var f = (prefix + finalText).trim();
      live.innerHTML = f || interim ? esc(f) + (interim ? (f ? " " : "") + "<i>" + esc(interim) + "</i>" : "") : "Listening";
    }
    function newRec() {
      var r = new SR();
      r.lang = opts.lang || navigator.language || "en-US";
      r.interimResults = true;
      r.continuous = true;
      r.onresult = function (e) {
        var f = "", i = "";
        for (var k = 0; k < e.results.length; k++) {
          if (e.results[k].isFinal) f += e.results[k][0].transcript; else i += e.results[k][0].transcript;
        }
        finalText = f; interim = i;
        render();
      };
      r.onerror = function (e) { err = e.error || "error"; };
      r.onend = function () {
        if (!released && !err) { // engine stopped on its own while still held: keep going
          prefix += finalText + " "; finalText = ""; interim = "";
          rec = newRec();
          try { rec.start(); return; } catch (x) { /* fall through */ }
        }
        finish();
      };
      return r;
    }
    function stopAudio() {
      if (stream) stream.getTracks().forEach(function (t) { t.stop(); });
      if (actx && actx.state !== "closed") actx.close().catch(function () {});
      stream = null; actx = null;
    }
    function start() {
      if (!talkOK || !released || state() === "thinking" || !done) return;
      if (reading) reading.stop();
      released = false; done = false; finalText = ""; interim = ""; prefix = ""; err = "";
      note.textContent = talkOK ? "" : note.textContent;
      setState("listening");
      mic.setAttribute("aria-pressed", "true");
      render();
      setGlow("mint");
      runGlow(function () { return 0; });
      rec = newRec();
      try { rec.start(); } catch (x) { err = "start"; }
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        navigator.mediaDevices.getUserMedia({ audio: true }).then(function (s) {
          if (released) { s.getTracks().forEach(function (t) { t.stop(); }); return; }
          stream = s;
          var AC = window.AudioContext || window.webkitAudioContext;
          actx = new AC();
          var an = actx.createAnalyser();
          an.fftSize = 512;
          an.smoothingTimeConstant = 0.6;
          actx.createMediaStreamSource(s).connect(an);
          var buf = new Uint8Array(an.frequencyBinCount);
          runGlow(function () {
            an.getByteFrequencyData(buf);
            var sum = 0;
            for (var k = 2; k < 40; k++) sum += buf[k]; // ~180 Hz to 3.5 kHz: the voice band
            return Math.max(0, Math.min(1, (sum / 38 - 18) / 90));
          });
        }).catch(function () { /* no level meter: the glow just stays still */ });
      }
    }
    function stop() {
      if (released) return;
      released = true;
      mic.setAttribute("aria-pressed", "false");
      stopAudio();
      runGlow(null);
      setGlow(null);
      try { rec && rec.stop(); } catch (x) { /* already stopped */ }
      endTimer = setTimeout(finish, 1500); // in case onend never fires
    }
    function finish() {
      if (done) return;
      done = true;
      clearTimeout(endTimer);
      if (!released) { released = true; mic.setAttribute("aria-pressed", "false"); stopAudio(); runGlow(null); setGlow(null); }
      rec = null;
      var text = (prefix + finalText + " " + interim).replace(/\s+/g, " ").trim();
      if (state() === "listening") setState("idle");
      if (err === "not-allowed" || err === "service-not-allowed") {
        showText(idleText());
        note.textContent = "The microphone is blocked. Allow it in the address bar, or switch to Text.";
      } else if (text) submit(text);
      else showText(root.getAttribute("data-layout") === "dock" ? "Didn't catch that. Hold and speak." : "Didn't catch that. Hold the button and speak.");
    }
    mic.addEventListener("pointerdown", function (e) {
      if (e.button) return;
      e.preventDefault();
      try { mic.setPointerCapture(e.pointerId); } catch (x) { /* ok */ }
      start();
    });
    ["pointerup", "pointercancel", "lostpointercapture"].forEach(function (ev) { mic.addEventListener(ev, stop); });
    mic.addEventListener("contextmenu", function (e) { e.preventDefault(); });
    mic.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); if (released) start(); else stop(); } });

    function spaceOK(e) {
      if (e.code !== "Space" || root.getAttribute("data-mode") !== "talk" || !root.isConnected) return false;
      var t = document.activeElement;
      if (t && t !== mic && t !== document.body && (/^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(t.tagName) || t.isContentEditable)) return false;
      return true;
    }
    function onKeyDown(e) { if (!spaceOK(e)) return; e.preventDefault(); if (!e.repeat) start(); }
    function onKeyUp(e) { if (e.code === "Space" && !released) { e.preventDefault(); stop(); } }
    function onBlur() { stop(); }
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    var ro = window.ResizeObserver ? new ResizeObserver(syncDockH) : null;
    if (ro) ro.observe(root);
    function syncDockH() {
      if (root.getAttribute("data-layout") === "dock") document.documentElement.style.setProperty("--ftv-dock-h", root.offsetHeight + "px");
      else document.documentElement.style.removeProperty("--ftv-dock-h");
    }

    self.setState = setState;
    self.state = state;
    self.syncDockH = syncDockH;
    self.destroy = function () {
      stop();
      if (reading) reading.stop();
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      if (ro) ro.disconnect();
      document.documentElement.style.removeProperty("--ftv-dock-h");
      root.remove();
      if (inst === self) inst = null;
    };
    if (opts.layout === "dock") dock(true);
    return root;
  }

  // hero <-> dock with a FLIP move of the card; contents fade back in after the move
  function dock(on) {
    if (!inst) return;
    var root = inst.root, card = inst.card;
    var to = on ? "dock" : "hero";
    if (root.getAttribute("data-layout") === to) return;
    var a = card.getBoundingClientRect();
    root.setAttribute("data-layout", to);
    if (inst.state() === "idle") inst.idleText();
    inst.syncDockH();
    if (reduced() || !card.animate) return;
    var b = card.getBoundingClientRect();
    var ease = "cubic-bezier(.2,.8,.2,1)";
    card.animate([
      { transform: "translate(" + (a.left - b.left) + "px," + (a.top - b.top) + "px) scale(" + a.width / b.width + "," + a.height / b.height + ")", transformOrigin: "0 0" },
      { transform: "none", transformOrigin: "0 0" }
    ], { duration: 560, easing: ease });
    Array.prototype.forEach.call(card.children, function (c) {
      c.animate([{ opacity: 0 }, { opacity: 0, offset: 0.45 }, { opacity: 1 }], { duration: 560, easing: "ease-out" });
    });
    root.querySelectorAll(".ftv-seg,.ftv-note").forEach(function (c) {
      c.animate([{ opacity: 0 }, { opacity: 0, offset: 0.4 }, { opacity: 1 }], { duration: 560 });
    });
  }

  function setThinking(on) {
    if (!inst) return;
    var s = inst.state();
    if (on) { inst.setState("thinking"); inst.root.querySelector(".ftv-live").textContent = "Thinking"; }
    else if (s === "thinking") { inst.setState("idle"); inst.idleText(); }
  }

  function readBack(parts) {
    injectCSS();
    parts = (Array.isArray(parts) ? parts : [parts]).map(function (p) { return String(p == null ? "" : p).trim(); }).filter(Boolean);
    var el = document.createElement("div");
    el.className = "ftv-read";
    if (!SS || !parts.length) {
      el.innerHTML = '<button type="button" class="ftv-rb" disabled title="' + (SS ? "Nothing to read" : "Read-aloud isn't supported in this browser") + '">' + SPK + "Read it to me</button>";
      return el;
    }
    var idx = 0, token = 0, mode = "idle", bump = 0;
    var ctl = {
      stop: function () { token++; SS.cancel(); end(); }
    };
    function ui() {
      el.innerHTML = mode === "idle" ? '<button type="button" class="ftv-rb" data-a="play">' + SPK + "Read it to me</button>" :
        '<button type="button" class="ftv-rb" data-a="' + (mode === "paused" ? "resume" : "pause") + '">' + (mode === "paused" ? "Resume" : "Pause") + '</button><button type="button" class="ftv-rb" data-a="stop">Stop</button>';
    }
    function glowOn() {
      if (!inst || inst.state() === "listening") return;
      inst.setState("speaking");
      setGlow("ember");
      runGlow(function () { bump *= 0.93; return Math.min(1, 0.12 + bump); });
    }
    function end() {
      if (reading === ctl) reading = null;
      mode = "idle";
      ui();
      if (inst && inst.state() === "speaking") { runGlow(null); setGlow(null); inst.setState("idle"); }
    }
    function next(t) {
      if (t !== token) return;
      if (idx >= parts.length) return end();
      var u = new SpeechSynthesisUtterance(parts[idx]);
      u.onboundary = function (e) { if (t === token) bump = Math.min(0.7, 0.3 + (e.charLength || 5) * 0.04); };
      u.onend = function () { if (t === token) { idx++; next(t); } };
      u.onerror = function (e) { if (t === token && e.error !== "interrupted" && e.error !== "canceled") { token++; end(); } };
      SS.speak(u);
    }
    el.addEventListener("click", function (e) {
      var b = e.target.closest("[data-a]");
      if (!b) return;
      var a = b.getAttribute("data-a");
      if (a === "play") {
        if (reading) reading.stop();
        SS.cancel();
        reading = ctl; idx = 0; mode = "speaking"; ui(); glowOn();
        next(++token);
      } else if (a === "pause") { SS.pause(); mode = "paused"; ui(); if (inst) runGlow(function () { return lv; }); }
      else if (a === "resume") { SS.resume(); mode = "speaking"; ui(); glowOn(); }
      else ctl.stop();
      var f = el.querySelector("[data-a]");
      if (f) f.focus();
    });
    ui();
    return el;
  }

  window.addEventListener("pagehide", function () { if (SS) SS.cancel(); });
  window.FTVoice = { mount: mount, dock: dock, setThinking: setThinking, readBack: readBack, supported: { talk: !!SR, read: !!SS } };
})();
