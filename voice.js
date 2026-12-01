/* FounderTrail voice composer. window.FTVoice = { mount, dock, setThinking, readBack, mode, supported }
   Look: a slim glass bar (the recording surface) wrapped in a liquid ember blob. Tap to talk, tap to stop. */
(function () {
  "use strict";
  var FONT = "Geist,system-ui,sans-serif";
  var CSS = `
.ftv,.ftv-read{--ink:#F4F2EE;--txt:rgba(244,242,238,.8);--mut:rgba(244,242,238,.56);--em:#FF4D1F;--line:rgba(255,255,255,.12);
/* real glass: a thin white film, almost no tint — the aura and the page read straight through it */
--glass:linear-gradient(168deg,rgba(255,255,255,.07) 0%,rgba(255,255,255,.035) 46%,rgba(255,255,255,.02) 100%);
--tint:rgba(10,10,14,.2);
/* thickness, not shine: bright top lip, dark inner shadow on the lower-right, cast shadow under */
--edge:inset 0 1px 0 rgba(255,255,255,.3),inset -10px -12px 22px -14px rgba(0,0,0,.5),inset 2px 3px 10px -6px rgba(255,255,255,.14),0 30px 60px -34px rgba(0,0,0,.6);
--frost:blur(5px) saturate(135%);--out:cubic-bezier(.16,1,.3,1);font-family:${FONT}}
.ftv{color:var(--txt);display:grid;grid-template-areas:"card" "ctl" "sugs" "note";grid-template-columns:minmax(0,1fr);justify-items:center;gap:18px;width:100%;box-sizing:border-box}
.ftv *{box-sizing:border-box}
.ftv :focus-visible{outline:2px solid var(--em);outline-offset:2px}

/* ---- shell: the aura is a LIVE RIM, not a backdrop. One rAF loop writes --lvl/--l1..3 and --s0..--s7,
       eight points spread around the outline, each fed by its own slice of the spectrum. ---- */
.ftv-shell{grid-area:card;position:relative;width:min(100%,var(--w,540px));--rad:28px;--lvl:0;--l1:0;--l2:0;--l3:0;--as:.6;
  --s0:.1;--s1:.1;--s2:.1;--s3:.1;--s4:.1;--s5:.1;--s6:.1;--s7:.1;
  /* one gradient, shared by every ring layer: the ember travels round the perimeter */
  --ring:conic-gradient(from -90deg,
    rgba(255,126,74,var(--s0)) 0deg,rgba(255,96,44,var(--s1)) 45deg,rgba(255,77,31,var(--s2)) 90deg,
    rgba(255,110,56,var(--s3)) 135deg,rgba(255,77,31,var(--s4)) 180deg,rgba(255,138,80,var(--s5)) 225deg,
    rgba(255,86,36,var(--s6)) 270deg,rgba(255,106,52,var(--s7)) 315deg,rgba(255,126,74,var(--s0)) 360deg);
  transition:width .55s var(--out)}
/* each layer is the card's own rounded rect, masked down to a band on the rim: bright and tight at the edge,
   then two blurred copies that bleed a short way out. The middle stays clear glass. */
.ftv-ring{position:absolute;pointer-events:none;background:var(--ring);will-change:opacity,transform;
  -webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;
  mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);mask-composite:exclude;
  transition:opacity .35s}
.ftv-ring.r1{inset:-1px;border-radius:calc(var(--rad) + 1px);padding:1.6px;opacity:calc(var(--as) * (.8 + var(--lvl) * .2))}
.ftv-ring.r2{inset:-3px;border-radius:calc(var(--rad) + 3px);padding:4px;filter:blur(4px);
  opacity:calc(var(--as) * (.5 + var(--lvl) * .5));transform:scale(calc(1 + var(--lvl) * .006))}
.ftv-ring.r3{inset:-9px;border-radius:calc(var(--rad) + 9px);padding:11px;filter:blur(13px);
  opacity:calc(var(--as) * (.28 + var(--lvl) * .72));transform:scale(calc(1 + var(--lvl) * .014))}

/* ---- the bar: transparent glass, 5:1. Only recording lives inside it. ---- */
.ftv-card{position:relative;isolation:isolate;display:flex;align-items:center;gap:14px;aspect-ratio:5/1;min-height:86px;
  padding:12px 12px 12px 20px;border-radius:var(--rad);text-align:left;
  background:var(--glass),var(--tint);-webkit-backdrop-filter:var(--frost);backdrop-filter:var(--frost);box-shadow:var(--edge);
  transition:min-height .45s var(--out),padding .45s var(--out),border-radius .45s var(--out)}
.ftv-card>*{position:relative;z-index:1}
/* 1px gradient rim: bright at the top lip, fading round, warm top-left / cool bottom-right */
.ftv-card::before{content:"";position:absolute;inset:0;border-radius:inherit;padding:1px;pointer-events:none;z-index:2;
  background:linear-gradient(142deg,rgba(255,255,255,.72) 0%,rgba(255,216,196,.4) 14%,rgba(255,255,255,.1) 34%,rgba(255,255,255,.03) 52%,rgba(196,216,255,.22) 76%,rgba(255,255,255,.46) 100%);
  -webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;
  mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);mask-composite:exclude}
/* specular highlight across the upper-left, under the content */
.ftv-card::after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;z-index:0;
  background:radial-gradient(130% 150% at 2% -40%,rgba(255,255,255,.17),rgba(255,255,255,.05) 34%,rgba(255,255,255,0) 60%),
             radial-gradient(90% 120% at 104% 150%,rgba(255,255,255,.05),rgba(255,255,255,0) 54%)}
@supports not ((-webkit-backdrop-filter:blur(2px)) or (backdrop-filter:blur(2px))){.ftv-card{background:var(--glass),rgba(16,16,22,.3)}}

/* status: a dot, one word, and the running count. No plate behind it. */
.ftv-status{display:flex;flex-direction:column;gap:5px;flex:none;font:500 12px/1 ${FONT};letter-spacing:.01em;color:var(--mut);white-space:nowrap}
.ftv-status b{display:inline-flex;align-items:center;gap:8px;font-weight:500}
.ftv-status i{width:7px;height:7px;flex:none;border-radius:50%;background:rgba(244,242,238,.35);transition:background .25s,box-shadow .25s}
.ftv-count{font:500 11px/1 ${FONT};color:var(--mut);padding-left:15px}
.ftv-count:empty{display:none}
.ftv-status b span:empty{display:none}
.ftv[data-state=listening] .ftv-status i,.ftv[data-state=speaking] .ftv-status i{background:var(--em);box-shadow:0 0 8px rgba(255,77,31,.8)}
.ftv[data-state=thinking] .ftv-status i{background:#FFB49C;animation:ftvPip 1.1s ease-in-out infinite}
.ftv[data-state=blocked] .ftv-status i{background:#FF8A5C}
.ftv[data-state=listening] .ftv-status,.ftv[data-state=speaking] .ftv-status{color:var(--ink)}
@keyframes ftvPip{50%{opacity:.35}}

/* the live transcript owns the middle: it scrolls, newest line in view */
.ftv-body{flex:1;min-width:0;display:flex;align-items:center;padding:2px}
.ftv-live{position:relative;width:100%;font-size:19px;line-height:26px;font-weight:600;color:#FFF;letter-spacing:-.015em;
  max-height:52px;overflow-y:auto;overflow-x:hidden;overflow-wrap:anywhere;scrollbar-width:none}
.ftv-live::-webkit-scrollbar{display:none}
.ftv[data-state=listening] .ftv-live{max-height:104px}
.ftv-live i{font-style:normal;color:rgba(255,255,255,.62)}

/* mic: tap to start, tap to stop */
.ftv-mic{display:inline-flex;align-items:center;gap:9px;height:44px;padding:0 18px;border:0;border-radius:999px;color:var(--ink);flex:none;
  font:600 13px/1 ${FONT};cursor:pointer;user-select:none;-webkit-user-select:none;
  background:linear-gradient(180deg,rgba(255,255,255,.14),rgba(255,255,255,.05));
  box-shadow:inset 0 1px 0 rgba(255,255,255,.28),inset 0 0 0 1px rgba(255,255,255,.14);
  transition:background .2s,box-shadow .2s,color .2s,transform .14s var(--out)}
.ftv-mic:hover{background:linear-gradient(180deg,rgba(255,255,255,.2),rgba(255,255,255,.08))}
.ftv-mic:active{transform:scale(.97)}
.ftv-mic[aria-pressed=true]{background:rgba(255,77,31,.22);box-shadow:inset 0 0 0 1px rgba(255,77,31,.6);color:#FFD2C4}
.ftv-mic:disabled{opacity:.45;cursor:default;transform:none}
.ftv-mic svg{width:17px;height:17px;flex:none;pointer-events:none}
.ftv-mic span{pointer-events:none}
/* level: seven bars, resting flat. They only move with the voice, never on their own. */
.ftv-meter{display:flex;align-items:center;gap:3px;flex:none;height:22px}
.ftv-meter i{display:block;width:3px;height:22px;border-radius:2px;background:var(--em);transform-origin:50% 100%;opacity:calc(.3 + var(--lvl) * .7)}
.ftv-meter i:nth-child(1){transform:scaleY(calc(.07 + var(--l1) * .5))}
.ftv-meter i:nth-child(2){transform:scaleY(calc(.07 + var(--l1) * .6 + var(--l2) * .28))}
.ftv-meter i:nth-child(3){transform:scaleY(calc(.07 + var(--l1) * .3 + var(--l2) * .62))}
.ftv-meter i:nth-child(4){transform:scaleY(calc(.07 + var(--l2) * .9))}
.ftv-meter i:nth-child(5){transform:scaleY(calc(.07 + var(--l2) * .55 + var(--l3) * .36))}
.ftv-meter i:nth-child(6){transform:scaleY(calc(.07 + var(--l3) * .74))}
.ftv-meter i:nth-child(7){transform:scaleY(calc(.07 + var(--l3) * .48))}
.ftv[data-mode=text] .ftv-mic,.ftv[data-mode=text] .ftv-meter{display:none}

/* ---- controls, outside the bubble: the same Talk/Text switch drives both surfaces ---- */
.ftv-ctl{grid-area:ctl;position:relative;z-index:1;display:flex;align-items:center;justify-content:center;gap:10px;width:min(100%,560px)}
.ftv-seg{display:inline-flex;gap:3px;padding:3px;border-radius:999px;background:rgba(10,10,14,.62);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);box-shadow:inset 0 0 0 1px rgba(255,255,255,.1);flex:none}
.ftv-seg button{display:inline-flex;align-items:center;height:28px;padding:0 13px;border:0;border-radius:999px;background:none;color:var(--txt);font:600 12px/1 ${FONT};cursor:pointer;transition:color .2s,background .2s}
.ftv-seg button:hover{color:var(--ink)}
.ftv-seg button[aria-pressed=true]{background:#fff;color:#0B0B0F}
.ftv-seg [hidden]{display:none}
.ftv-seg.solo{display:none}
/* text mode: one ring around the whole rounded box */
.ftv-form{display:none;align-items:center;gap:8px;flex:1;min-width:0;padding:6px 6px 6px 14px;border-radius:16px;
  background:rgba(255,255,255,.05);box-shadow:inset 0 0 0 1px rgba(255,255,255,.12);transition:box-shadow .2s}
.ftv-form:focus-within{box-shadow:inset 0 0 0 1.5px rgba(255,77,31,.75),0 0 0 4px rgba(255,77,31,.14)}
.ftv-form input{flex:1;min-width:0;background:none;border:0;outline:0;color:var(--ink);font:400 16px/1.4 ${FONT};padding:0}
.ftv-form input::placeholder{color:rgba(244,242,238,.4)}
.ftv-form button{flex:none;height:38px;padding:0 18px;border:0;border-radius:999px;background:var(--em);color:#fff;font:600 14px/1 ${FONT};cursor:pointer;transition:filter .15s,transform .14s var(--out)}
.ftv-form button:hover{filter:brightness(1.07)}
.ftv-form button:active{transform:scale(.97)}
.ftv-form button:disabled,.ftv-form input:disabled{opacity:.5;cursor:default;transform:none}
.ftv[data-mode=text] .ftv-form{display:flex}
.ftv[data-layout=dock][data-mode=text] .ftv-shell{display:none}

.ftv-sugs{grid-area:sugs;display:flex;flex-wrap:wrap;gap:8px;justify-content:center;max-width:560px}
.ftv-sugs:empty{display:none}
.ftv-sug{height:34px;padding:0 14px;border:0;border-radius:999px;background:rgba(255,255,255,.06);box-shadow:inset 0 0 0 1px rgba(255,255,255,.1);color:var(--ink);font:500 13px/1 ${FONT};cursor:pointer;transition:background .2s,box-shadow .2s}
.ftv-sug:hover{background:rgba(255,77,31,.12);box-shadow:inset 0 0 0 1px rgba(255,77,31,.45)}
.ftv-note{grid-area:note;margin:0;font-size:13px;line-height:18px;color:var(--mut);text-align:center;max-width:460px}
.ftv-note:empty{display:none}


/* hero: the bar settles wider and the rim blooms when recording starts */
.ftv[data-layout=hero] .ftv-shell{--w:520px;--as:.52}
.ftv[data-layout=hero][data-state=listening] .ftv-shell,.ftv[data-layout=hero][data-state=speaking] .ftv-shell{--w:580px;--as:1}
.ftv[data-layout=hero][data-state=thinking] .ftv-shell{--as:.7}

/* ---- docked: the composer slot at the bottom. Recording blooms the rim in place. ---- */
.ftv[data-layout=dock]{position:fixed;left:0;right:0;bottom:0;z-index:50;grid-template-areas:"card" "ctl" "note";gap:8px;padding:18px max(16px,calc((100% - 760px) / 2 + 16px)) calc(14px + env(safe-area-inset-bottom));background:linear-gradient(to top,#07070A 62%,rgba(7,7,10,0))}
.ftv[data-layout=dock] .ftv-shell{--w:520px;--as:.42;--rad:22px}
.ftv[data-layout=dock] .ftv-card{gap:10px;padding:10px 10px 10px 16px;min-height:72px}
.ftv[data-layout=dock] .ftv-live{font-size:15px;line-height:22px;max-height:22px;-webkit-line-clamp:1}
.ftv[data-layout=dock] .ftv-ctl{width:100%}
.ftv[data-layout=dock] .ftv-sugs{display:none}
.ftv[data-layout=dock] .ftv-mic{width:44px;padding:0;justify-content:center}
.ftv[data-layout=dock] .ftv-mic span{display:none}
.ftv[data-layout=dock] .ftv-meter{height:18px}
.ftv[data-layout=dock] .ftv-meter i{height:18px}
.ftv[data-layout=dock] .ftv-note{font-size:12px}
/* recording in a chat: same slim bar, wider, with the rim alive */
.ftv[data-layout=dock][data-state=listening] .ftv-shell,.ftv[data-layout=dock][data-state=speaking] .ftv-shell{--w:580px;--as:.95}
.ftv[data-layout=dock][data-state=listening] .ftv-live{font-size:17px;line-height:24px;max-height:24px}
@media (max-width:860px){.ftv[data-layout=dock] .ftv-status span{display:none}}
@media (max-width:560px){
  .ftv-shell{--rad:22px}
  .ftv-card{padding:10px 10px 10px 14px;min-height:72px;gap:10px}
  .ftv[data-layout=hero] .ftv-live{font-size:17px;line-height:24px;max-height:48px}
  .ftv-status span{display:none}
  .ftv-mic{padding:0 14px;font-size:12px}
  .ftv[data-layout=dock]{padding-left:12px;padding-right:12px}
  .ftv-seg button{padding:0 11px}
}
@media (pointer:coarse){.ftv-mic,.ftv-seg button,.ftv-sug,.ftv-form button{min-height:44px}}

/* ---- read-back control ---- */
.ftv-read{display:inline-flex;flex-wrap:wrap;gap:8px;align-items:center}
.ftv-rb{height:34px;padding:0 14px;border:0;border-radius:999px;background:rgba(255,255,255,.06);box-shadow:inset 0 0 0 1px rgba(255,255,255,.1);color:var(--ink);font:600 13px/1 ${FONT};display:inline-flex;gap:8px;align-items:center;cursor:pointer;transition:background .2s,box-shadow .2s}
.ftv-rb:hover:not(:disabled){background:rgba(255,77,31,.12);box-shadow:inset 0 0 0 1px rgba(255,77,31,.45)}
.ftv-rb:focus-visible{outline:2px solid var(--em);outline-offset:2px}
.ftv-rb:disabled{opacity:.5;cursor:default}
.ftv-rb svg{width:15px;height:15px;flex:none}
@media (pointer:coarse){.ftv-rb{min-height:44px}}
@media (prefers-reduced-motion:reduce){.ftv *,.ftv-read *{animation:none!important;transition:none!important}}
`;
  var MIC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
  var STOP = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2.5"/></svg>';
  var SPK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>';
  var STATUS = { idle: "", listening: "Listening…", thinking: "Thinking…", speaking: "Reading back…", blocked: "Microphone blocked" };
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  var SS = window.speechSynthesis && window.SpeechSynthesisUtterance ? window.speechSynthesis : null;
  var inst = null;      // the one mounted composer
  var reading = null;   // the active read-back controller

  function injectCSS() {
    if (!document.getElementById("ftv-css")) {
      var s = document.createElement("style");
      s.id = "ftv-css";
      s.textContent = CSS;
      document.head.appendChild(s);
    }
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function reduced() { return !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches); }
  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }

  // ---- the rim: one rAF loop writes custom properties on the shell. Eight points round the outline. ----
  var SEG = 8;
  var A = { raf: 0, ts: 0, ph: 0, lvl: 0, b: [0, 0, 0], s: [0, 0, 0, 0, 0, 0, 0, 0], fn: null };
  // layered sines at incommensurate frequencies: organic, and it never visibly repeats
  function noise(p, seed) {
    return (Math.sin(p * 0.37 + seed) + Math.sin(p * 0.613 + seed * 1.7) * 0.72 +
      Math.sin(p * 1.117 + seed * 2.31) * 0.44 + Math.sin(p * 0.2113 + seed * 3.13) * 0.9) / 3.06;
  }
  function frame(ts) {
    A.raf = 0;
    if (!inst) return;
    var dt = A.ts ? Math.min(64, ts - A.ts) : 16;
    A.ts = ts;
    var t = A.fn ? A.fn() : null;
    A.lvl += ((t ? t[0] : 0) - A.lvl) * 0.22;
    if (A.lvl < 0.004) A.lvl = 0;
    var i;
    for (i = 0; i < 3; i++) A.b[i] += ((t ? t[i + 1] : 0) - A.b[i]) * 0.32;
    var still = reduced();
    if (!still) A.ph += dt * (0.0016 + A.lvl * 0.004); // slow drift at rest, travelling when loud
    // each rim point follows its own slice of the spectrum, and the slices rotate round the outline
    var off = still ? 0 : A.ph * 0.9;
    for (i = 0; i < SEG; i++) {
      var tgt;
      if (t && t.length > 4) {
        var f = (i + off) % SEG, a = Math.floor(f), w = f - a;
        tgt = t[4 + a] * (1 - w) + t[4 + (a + 1) % SEG] * w;
        tgt = A.lvl * 0.28 + tgt * 0.82;
      } else tgt = A.lvl * 0.7;
      if (!still) tgt += 0.035 + noise(A.ph * (0.5 + i * 0.09), i * 2.7) * 0.045; // faintly alive in silence
      A.s[i] += (clamp01(tgt) - A.s[i]) * (t ? 0.3 : 0.08);
    }
    write(still);
    if (document.hidden) { A.ts = 0; return; }        // resumed by visibilitychange
    if (still && !A.fn && !A.lvl) return;             // reduced motion and silent: nothing left to draw
    A.raf = requestAnimationFrame(frame);
  }
  function write(still) {
    var s = inst.shell.style, l = A.lvl;
    s.setProperty("--lvl", l.toFixed(3));
    s.setProperty("--l1", A.b[0].toFixed(3));
    s.setProperty("--l2", A.b[1].toFixed(3));
    s.setProperty("--l3", A.b[2].toFixed(3));
    for (var i = 0; i < SEG; i++) {
      // the rim never goes dark: a thin calm ring at rest, bright and uneven under a voice
      s.setProperty("--s" + i, (0.17 + A.s[i] * 0.83).toFixed(3));
    }
  }
  function runAura(fn) { // fn -> [level, bass, mid, treble, ...8 rim points], each 0..1; null = resting ring
    A.fn = fn || null;
    if (!inst) return;
    if (!A.raf) { A.ts = 0; A.raf = requestAnimationFrame(frame); }
  }
  document.addEventListener("visibilitychange", function () { if (!document.hidden) runAura(A.fn); });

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
      '<div class="ftv-shell">' +
      '<div class="ftv-ring r3" aria-hidden="true"></div><div class="ftv-ring r2" aria-hidden="true"></div><div class="ftv-ring r1" aria-hidden="true"></div>' +
      '<div class="ftv-card">' +
      '<span class="ftv-status"><b><i aria-hidden="true"></i><span>Ready</span></b><span class="ftv-count"></span></span>' +
      '<div class="ftv-body"><div class="ftv-live" aria-live="polite"></div></div>' +
      '<span class="ftv-meter" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span>' +
      '<button type="button" class="ftv-mic" aria-label="Start recording" aria-pressed="false">' + MIC + "<span>Talk</span></button>" +
      '</div></div>' +
      '<div class="ftv-ctl">' +
      '<form class="ftv-form" autocomplete="off"><input type="text" enterkeyhint="send" aria-label="Your question" placeholder="' + esc(opts.placeholder || "Type a startup or a question") + '"><button type="submit">Ask</button></form>' +
      '<div class="ftv-seg' + (talkOK ? "" : " solo") + '" role="group" aria-label="Input mode"><button type="button" data-m="talk"' + (talkOK ? "" : " hidden") + ">Talk</button><button type=\"button\" data-m=\"text\">Text</button></div></div>" +
      '<div class="ftv-sugs">' + (opts.suggestions || []).map(function (s) { return '<button type="button" class="ftv-sug">' + esc(s) + "</button>"; }).join("") + "</div>" +
      '<p class="ftv-note">' + (talkOK ? "" : "Voice input isn't available in this browser. Type instead.") + "</p>";
    container.appendChild(root);

    var shell = root.querySelector(".ftv-shell"), card = root.querySelector(".ftv-card");
    var live = root.querySelector(".ftv-live"), mic = root.querySelector(".ftv-mic");
    var micLabel = mic.querySelector("span");
    var status = root.querySelector(".ftv-status b span"), count = root.querySelector(".ftv-count"), note = root.querySelector(".ftv-note");
    var input = root.querySelector("input"), sendBtn = root.querySelector(".ftv-form button");
    var self = { root: root, card: card, shell: shell };
    inst = self;
    runAura(null); // the blob breathes from the moment it mounts

    function state() { return root.getAttribute("data-state"); }
    function setState(s) {
      root.setAttribute("data-state", s);
      status.textContent = STATUS[s] || STATUS.idle;
      var busy = s === "thinking";
      mic.disabled = busy; input.disabled = busy; sendBtn.disabled = busy;
      var rec = s === "listening";
      mic.innerHTML = (rec ? STOP : MIC) + "<span>" + (rec ? "Stop" : "Talk") + "</span>";
      micLabel = mic.querySelector("span");
      mic.setAttribute("aria-label", rec ? "Stop recording and send" : "Start recording");
      mic.setAttribute("aria-pressed", rec ? "true" : "false");
      if (rec) syncDockH();
    }
    function idleText() { return prompt; }
    function showText(t) { live.textContent = t; }
    self.idleText = function () { showText(idleText()); };
    setState("idle");
    showText(idleText());
    function submit(text) {
      text = String(text || "").trim();
      if (!text || state() === "thinking") return;
      showText(text);
      if (typeof opts.onSubmit === "function") opts.onSubmit(text);
    }

    // ---- mode toggle (outside the bubble: it drives both surfaces) ----
    var segBtns = root.querySelectorAll(".ftv-seg button");
    function setMode(m) {
      if (m === "talk" && !talkOK) m = "text";
      if (m === "text" && !released) stop();
      var was = root.getAttribute("data-mode");
      root.setAttribute("data-mode", m);
      segBtns.forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-m") === m ? "true" : "false"); });
      syncDockH();
      if (was !== m) try { window.dispatchEvent(new CustomEvent("ftv:mode", { detail: { mode: m } })); } catch (x) { /* old browser */ }
    }
    root.querySelectorAll(".ftv-sug").forEach(function (b) { b.addEventListener("click", function () { submit(b.textContent); }); });
    root.querySelector(".ftv-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var v = input.value;
      if (!v.trim() || state() === "thinking") return;
      input.value = "";
      submit(v);
    });

    // ---- tap to talk, tap to stop. The transcript only ever grows while recording. ----
    var rec = null, released = true, finalText = "", interim = "", prefix = "", err = "", done = true, endTimer = 0, cancelled = false;
    var stream = null, actx = null, restarts = 0, lastStart = 0, reTimer = 0;
    var SOFT = { "no-speech": 1, aborted: 1, network: 1 }; // the engine giving up on silence, not a real failure
    function allText() { return (prefix + finalText + " " + interim).replace(/\s+/g, " ").trim(); }
    function render() {
      var f = (prefix + finalText).replace(/\s+/g, " ").trim();
      live.innerHTML = f || interim ? esc(f) + (interim ? (f ? " " : "") + "<i>" + esc(interim) + "</i>" : "") : "Listening";
      live.scrollTop = live.scrollHeight; // newest words stay in view
      var w = allText() ? allText().split(" ").length : 0;
      count.textContent = w ? w + (w === 1 ? " word" : " words") : "";
      syncDockH();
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
        finalText = f; interim = i;   // this engine run's own results; earlier runs live in `prefix`
        render();
      };
      r.onerror = function (e) {
        var k = e.error || "error";
        if (!SOFT[k]) err = k;        // soft errors mean "restart", not "stop"
      };
      r.onend = function () {
        if (released || err) return finish();
        // the engine stops itself on silence even with continuous=true: bank the text and start again
        prefix = (prefix + finalText + " " + interim).replace(/\s+/g, " ").trim() + " ";
        finalText = ""; interim = "";
        if (restarts > 40 && Date.now() - lastStart < 400) { err = "restart"; return finish(); }
        restarts++;
        var gap = Math.max(0, 180 - (Date.now() - lastStart));
        clearTimeout(reTimer);
        reTimer = setTimeout(function () {
          if (released) return finish();
          rec = newRec();
          lastStart = Date.now();
          try { rec.start(); } catch (x) { err = "start"; finish(); }
        }, gap);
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
      released = false; done = false; cancelled = false; finalText = ""; interim = ""; prefix = ""; err = "";
      restarts = 0; lastStart = Date.now(); note.textContent = "";
      setState("listening");
      render();
      runAura(function () { return [0.2, 0.12, 0.12, 0.06]; }); // a lift straight away, before the mic opens
      rec = newRec();
      try { rec.start(); } catch (x) { err = "start"; stop(); }
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        navigator.mediaDevices.getUserMedia({ audio: true }).then(function (s) {
          if (released) { s.getTracks().forEach(function (t) { t.stop(); }); return; }
          stream = s;
          var AC = window.AudioContext || window.webkitAudioContext;
          actx = new AC();
          var an = actx.createAnalyser();
          an.fftSize = 512;
          an.smoothingTimeConstant = 0.55;
          actx.createMediaStreamSource(s).connect(an);
          var buf = new Uint8Array(an.frequencyBinCount);
          var out = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
          runAura(function () {
            an.getByteFrequencyData(buf);
            var lo = 0, mi = 0, hi = 0, k, g, v;
            for (k = 2; k < 7; k++) lo += buf[k];    // ~190-650 Hz
            for (k = 7; k < 22; k++) mi += buf[k];   // ~650 Hz-2 kHz
            for (k = 22; k < 48; k++) hi += buf[k];  // ~2-4.5 kHz
            lo /= 5; mi /= 15; hi /= 26;
            v = lo * 0.35 + mi * 0.45 + hi * 0.2;
            out[0] = clamp01((v - 12) / 48);
            out[1] = clamp01((lo - 14) / 62);
            out[2] = clamp01((mi - 10) / 56);
            out[3] = clamp01((hi - 8) / 46);
            for (g = 0; g < 8; g++) {               // eight slices of the spectrum, one per rim point
              var sum = 0;
              for (k = 2 + g * 8; k < 10 + g * 8; k++) sum += buf[k];
              out[4 + g] = clamp01((sum / 8 - 10) / (54 - g * 2));
            }
            return out;
          });
        }).catch(function (e) {
          var n = e && e.name;
          if (n === "NotAllowedError" || n === "SecurityError" || n === "NotFoundError") { err = "not-allowed"; stop(); }
          // any other failure: no level read-out, but the recogniser carries on
        });
      }
    }
    function stop(cancel) {
      if (released) return;
      released = true;
      cancelled = !!cancel;
      clearTimeout(reTimer);
      stopAudio();
      runAura(null);
      try { rec && rec.abort ? rec.abort() : rec && rec.stop(); } catch (x) { /* already stopped */ }
      endTimer = setTimeout(finish, 1200); // in case onend never fires
    }
    function finish() {
      if (done) return;
      done = true;
      clearTimeout(endTimer);
      clearTimeout(reTimer);
      if (!released) { released = true; stopAudio(); runAura(null); }
      if (rec) { rec.onresult = rec.onend = rec.onerror = null; try { rec.abort && rec.abort(); } catch (x) {} }
      rec = null;
      var text = allText();
      var blocked = err === "not-allowed" || err === "service-not-allowed" || err === "audio-capture";
      if (state() === "listening") setState(blocked ? "blocked" : "idle");
      count.textContent = "";
      if (cancelled) { showText(idleText()); syncDockH(); return; }
      if (blocked) {
        showText("Microphone blocked — allow access in the browser, or switch to Text.");
        note.textContent = "Allow the microphone in the address bar, then tap the mic again.";
      } else if (text) submit(text);
      else showText("Didn't catch that. Tap the mic and speak.");
      syncDockH();
    }
    function toggle() { if (released) start(); else stop(); }
    setMode(root.getAttribute("data-mode"));
    segBtns.forEach(function (b) {
      b.addEventListener("click", function () { setMode(b.getAttribute("data-m")); if (b.getAttribute("data-m") === "text") input.focus(); else mic.focus(); });
    });
    mic.addEventListener("click", function (e) { e.preventDefault(); toggle(); });

    function freeKey(e) { // Space/Escape only when focus isn't in a field
      if (!root.isConnected) return false;
      var t = document.activeElement;
      if (t && t !== mic && t !== document.body && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable)) return false;
      return true;
    }
    function onKeyDown(e) {
      if (e.repeat || !freeKey(e)) return;
      if (e.code === "Space" && root.getAttribute("data-mode") === "talk" && state() !== "thinking") { e.preventDefault(); toggle(); }
      else if (e.key === "Escape" && !released) { e.preventDefault(); stop(true); }
    }
    document.addEventListener("keydown", onKeyDown);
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
      stop(true);
      if (reading) reading.stop();
      document.removeEventListener("keydown", onKeyDown);
      if (ro) ro.disconnect();
      document.documentElement.style.removeProperty("--ftv-dock-h");
      root.remove();
      if (inst === self) { inst = null; cancelAnimationFrame(A.raf); A.raf = 0; A.fn = null; }
    };
    if (opts.layout === "dock") dock(true);
    return root;
  }

  // hero <-> dock with a FLIP move of the bar; contents fade back in after the move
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
    root.querySelectorAll(".ftv-note").forEach(function (c) {
      c.animate([{ opacity: 0 }, { opacity: 0, offset: 0.4 }, { opacity: 1 }], { duration: 560 });
    });
  }

  function setThinking(on) {
    if (!inst) return;
    var s = inst.state();
    if (on) inst.setState("thinking");                 // the status line says it once; the card keeps its text
    else if (s === "thinking") { inst.setState("idle"); inst.idleText(); }
  }

  function readBack(parts, o) {
    injectCSS();
    var auto = !!(o && o.auto);
    parts = (Array.isArray(parts) ? parts : [parts]).map(function (p) { return String(p == null ? "" : p).trim(); }).filter(Boolean);
    var el = document.createElement("div");
    el.className = "ftv-read";
    if (!SS || !parts.length) {
      if (!auto) el.innerHTML = '<button type="button" class="ftv-rb" disabled title="' + (SS ? "Nothing to read" : "Read-aloud isn't supported in this browser") + '">' + SPK + "Read it to me</button>";
      return el;
    }
    var idx = 0, token = 0, mode = "idle", bump = 0;
    var ctl = {
      stop: function () { token++; SS.cancel(); end(); }
    };
    function ui() {
      el.innerHTML = mode === "idle" ? (auto ? "" : '<button type="button" class="ftv-rb" data-a="play">' + SPK + "Read it to me</button>") :
        '<button type="button" class="ftv-rb" data-a="' + (mode === "paused" ? "resume" : "pause") + '">' + (mode === "paused" ? "Resume" : "Pause") + '</button><button type="button" class="ftv-rb" data-a="stop">Stop</button>';
    }
    function auraOn() { // the blob pulses in ember on every spoken word
      if (!inst || inst.state() === "listening") return;
      inst.setState("speaking");
      runAura(function () { bump *= 0.93; return [Math.min(1, 0.16 + bump), bump * 0.7, bump, bump * 0.5]; });
    }
    function end() {
      if (reading === ctl) reading = null;
      mode = "idle";
      ui();
      if (inst && inst.state() === "speaking") { runAura(null); inst.setState("idle"); }
    }
    function next(t) {
      if (t !== token) return;
      if (idx >= parts.length) return end();
      var u = new SpeechSynthesisUtterance(parts[idx]);
      u.onboundary = function (e) { if (t === token) bump = Math.min(0.85, 0.38 + (e.charLength || 5) * 0.05); };
      u.onend = function () { if (t === token) { idx++; next(t); } };
      u.onerror = function (e) { if (t === token && e.error !== "interrupted" && e.error !== "canceled") { token++; end(); } };
      SS.speak(u);
    }
    el.addEventListener("click", function (e) {
      var b = e.target.closest("[data-a]");
      if (!b) return;
      var a = b.getAttribute("data-a");
      if (a === "play") play();
      else if (a === "pause") { SS.pause(); mode = "paused"; ui(); runAura(function () { return [0.16, 0, 0, 0]; }); }
      else if (a === "resume") { SS.resume(); mode = "speaking"; ui(); auraOn(); }
      else ctl.stop();
      var f = el.querySelector("[data-a]");
      if (f) f.focus();
    });
    function play() {
      if (reading) reading.stop();
      SS.cancel();
      reading = ctl; idx = 0; mode = "speaking"; ui(); auraOn();
      next(++token);
    }
    if (auto) play(); else ui();   // talk mode: it just reads, with a stop/pause control only
    return el;
  }

  window.addEventListener("pagehide", function () { if (SS) SS.cancel(); });
  function mode() { return inst ? inst.root.getAttribute("data-mode") : SR ? "talk" : "text"; }
  window.FTVoice = { mount: mount, dock: dock, setThinking: setThinking, readBack: readBack, mode: mode, supported: { talk: !!SR, read: !!SS } };
})();
