/* FounderTrail voice composer. window.FTVoice = { mount, dock, setThinking, readBack, supported }
   Look: a slim glass bar (the recording surface) wrapped in a liquid ember blob. Tap to talk, tap to stop. */
(function () {
  "use strict";
  var FONT = "Geist,system-ui,sans-serif";
  var CSS = `
.ftv,.ftv-read{--ink:#F4F2EE;--txt:rgba(244,242,238,.8);--mut:rgba(244,242,238,.56);--em:#FF4D1F;--line:rgba(255,255,255,.12);
/* real glass: a thin white film over a whisper of tint — the blob reads straight through it */
--glass:linear-gradient(168deg,rgba(255,255,255,.085) 0%,rgba(255,255,255,.045) 46%,rgba(255,255,255,.028) 100%);
--tint:rgba(14,14,20,.16);
/* thickness, not shine: bright top lip, dark inner shadow on the lower-right, cast shadow under */
--edge:inset 0 1px 0 rgba(255,255,255,.3),inset -10px -12px 22px -14px rgba(0,0,0,.5),inset 2px 3px 10px -6px rgba(255,255,255,.14),0 30px 60px -34px rgba(0,0,0,.6);
--frost:blur(7px) saturate(145%);--out:cubic-bezier(.16,1,.3,1);font-family:${FONT}}
.ftv{color:var(--txt);display:grid;grid-template-areas:"card" "ctl" "sugs" "note";grid-template-columns:minmax(0,1fr);justify-items:center;gap:18px;width:100%;box-sizing:border-box}
.ftv *{box-sizing:border-box}
.ftv :focus-visible{outline:2px solid var(--em);outline-offset:2px}

/* ---- shell: the blob wraps the bar; one rAF loop writes --lvl/--l1..3/--b*. The blob is never still. ---- */
.ftv-shell{grid-area:card;position:relative;width:min(100%,560px);--lvl:0;--l1:0;--l2:0;--l3:0;--as:.68;--bl:17px;--rim:.3}
.ftv-halo{position:absolute;inset:-120px;pointer-events:none;border-radius:50%;
  background:radial-gradient(closest-side,rgba(255,77,31,.52),rgba(255,96,44,.11) 55%,rgba(255,77,31,0) 78%);
  filter:blur(calc(42px + var(--lvl) * 36px));opacity:calc((.34 + var(--lvl) * .56) * var(--as));
  transform:translate3d(var(--hx,0px),var(--hy,0px),0) scale(calc(1 + var(--lvl) * .28));will-change:transform,opacity}
/* one layer, five overlapping lobes, run through an SVG goo filter so they merge and part like liquid */
.ftv-aura{position:absolute;inset:-60px;pointer-events:none;opacity:var(--as);filter:blur(var(--bl));transition:inset .45s var(--out),opacity .35s}
.ftv-aura.goo{filter:url(#ftv-goo) blur(calc(var(--bl) * .5))}
.ftv-aura i{position:absolute;display:block;border-radius:50%;will-change:transform,opacity;
  transform:translate3d(var(--x,0px),var(--y,0px),0) rotate(var(--r,0deg)) scale(var(--sx,1),var(--sy,1))}
.ftv-aura i:nth-child(1){--x:var(--b1x);--y:var(--b1y);--r:var(--b1r);--sx:var(--b1sx);--sy:var(--b1sy);
  left:-12%;top:-10%;width:62%;height:84%;background:radial-gradient(closest-side,rgba(255,77,31,.82) 0 40%,rgba(255,77,31,.42) 72%,rgba(255,77,31,0));opacity:calc(.5 + var(--lvl) * .45)}
.ftv-aura i:nth-child(2){--x:var(--b2x);--y:var(--b2y);--r:var(--b2r);--sx:var(--b2sx);--sy:var(--b2sy);
  left:50%;top:-8%;width:62%;height:80%;background:radial-gradient(closest-side,rgba(255,118,48,.78) 0 38%,rgba(255,118,48,.4) 70%,rgba(255,118,48,0));opacity:calc(.46 + var(--lvl) * .48)}
.ftv-aura i:nth-child(3){--x:var(--b3x);--y:var(--b3y);--r:var(--b3r);--sx:var(--b3sx);--sy:var(--b3sy);
  left:4%;top:16%;width:88%;height:88%;background:radial-gradient(closest-side,rgba(255,58,16,.8) 0 42%,rgba(255,58,16,.42) 72%,rgba(255,58,16,0));opacity:calc(.44 + var(--lvl) * .48)}
.ftv-aura i:nth-child(4){--x:var(--b4x);--y:var(--b4y);--r:var(--b4r);--sx:var(--b4sx);--sy:var(--b4sy);
  left:22%;top:-20%;width:50%;height:58%;background:radial-gradient(closest-side,rgba(255,150,82,.72) 0 36%,rgba(255,150,82,.34) 68%,rgba(255,150,82,0));opacity:calc(.4 + var(--lvl) * .55)}
.ftv-aura i:nth-child(5){--x:var(--b5x);--y:var(--b5y);--r:var(--b5r);--sx:var(--b5sx);--sy:var(--b5sy);
  left:34%;top:40%;width:52%;height:62%;background:radial-gradient(closest-side,rgba(255,92,24,.74) 0 38%,rgba(255,92,24,.36) 70%,rgba(255,92,24,0));opacity:calc(.34 + var(--lvl) * .6)}

/* ---- the bar: transparent glass, roughly 5:1. Only recording lives inside it. ---- */
.ftv-card{position:relative;isolation:isolate;display:flex;align-items:center;gap:14px;min-height:112px;
  padding:12px 12px 12px 20px;border-radius:28px;text-align:left;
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

/* status: a dot and one word, left end of the bar */
.ftv-status{display:inline-flex;align-items:center;gap:8px;flex:none;font:500 12px/1 ${FONT};letter-spacing:.01em;color:var(--mut);white-space:nowrap;text-shadow:0 1px 8px rgba(0,0,0,.55)}
.ftv-status i{width:7px;height:7px;flex:none;border-radius:50%;background:rgba(244,242,238,.3);transition:background .25s,box-shadow .25s}
.ftv[data-state=listening] .ftv-status i,.ftv[data-state=speaking] .ftv-status i{background:var(--em);box-shadow:0 0 8px rgba(255,77,31,.8)}
.ftv[data-state=thinking] .ftv-status i{background:#FFB49C}
.ftv[data-state=listening] .ftv-status,.ftv[data-state=speaking] .ftv-status{color:var(--ink)}

/* the live transcript owns the middle, with its own scrim so it stays readable through the glass */
.ftv-body{flex:1;min-width:0;display:flex;align-items:center;padding:2px 2px}
.ftv-body::before{content:"";position:absolute;inset:-6px -10px;border-radius:20px;pointer-events:none;
  background:radial-gradient(70% 76% at 50% 50%,rgba(6,6,10,.4),rgba(6,6,10,.16) 62%,rgba(6,6,10,0) 86%)}
.ftv-live{position:relative;font-size:19px;line-height:26px;font-weight:500;color:var(--ink);letter-spacing:-.015em;max-height:52px;overflow:hidden;overflow-wrap:anywhere;text-shadow:0 1px 12px rgba(0,0,0,.6);
  display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2}
.ftv-live i{font-style:normal;color:var(--mut)}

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

.ftv-sugs{grid-area:sugs;display:flex;flex-wrap:wrap;gap:8px;justify-content:center;max-width:560px}
.ftv-sugs:empty{display:none}
.ftv-sug{height:34px;padding:0 14px;border:0;border-radius:999px;background:rgba(255,255,255,.06);box-shadow:inset 0 0 0 1px rgba(255,255,255,.1);color:var(--ink);font:500 13px/1 ${FONT};cursor:pointer;transition:background .2s,box-shadow .2s}
.ftv-sug:hover{background:rgba(255,77,31,.12);box-shadow:inset 0 0 0 1px rgba(255,77,31,.45)}
.ftv-note{grid-area:note;margin:0;font-size:13px;line-height:18px;color:var(--mut);text-align:center;max-width:460px}
.ftv-note:empty{display:none}

/* ---- thinking: a hairline sweep along the bar's bottom edge ---- */
.ftv-bar{position:absolute;left:28px;right:28px;bottom:0;height:2px;overflow:hidden;border-radius:2px;opacity:0;transition:opacity .2s;pointer-events:none;z-index:1}
.ftv-bar::after{content:"";position:absolute;top:0;bottom:0;left:0;width:35%;background:linear-gradient(90deg,transparent,var(--em),transparent);animation:ftvSweep 1.4s cubic-bezier(.4,0,.2,1) infinite}
.ftv[data-state=thinking] .ftv-bar{opacity:1}
@keyframes ftvSweep{from{transform:translateX(-100%)}to{transform:translateX(290%)}}

/* ---- docked: the composer slot at the bottom. Recording expands the bar in place. ---- */
.ftv[data-layout=dock]{position:fixed;left:0;right:0;bottom:0;z-index:50;grid-template-areas:"card" "ctl" "note";gap:8px;padding:18px max(16px,calc((100% - 760px) / 2 + 16px)) calc(14px + env(safe-area-inset-bottom));background:linear-gradient(to top,#07070A 62%,rgba(7,7,10,0))}
.ftv[data-layout=dock] .ftv-shell{width:100%;--as:.3}
.ftv[data-layout=dock] .ftv-aura{inset:-24px;filter:blur(calc(var(--bl) * .7))}
.ftv[data-layout=dock] .ftv-aura.goo{filter:url(#ftv-goo) blur(calc(var(--bl) * .4))}
.ftv[data-layout=dock] .ftv-halo{inset:-54px;filter:blur(calc(32px + var(--lvl) * 26px))}
.ftv[data-layout=dock] .ftv-card{min-height:64px;gap:10px;padding:8px 8px 8px 14px;border-radius:20px}
.ftv[data-layout=dock] .ftv-live{font-size:15px;line-height:22px;max-height:22px;-webkit-line-clamp:1}
.ftv[data-layout=dock] .ftv-ctl{width:100%}
.ftv[data-layout=dock] .ftv-sugs{display:none}
.ftv[data-layout=dock] .ftv-mic{width:44px;padding:0;justify-content:center}
.ftv[data-layout=dock] .ftv-mic span{display:none}
.ftv[data-layout=dock] .ftv-meter{height:18px}
.ftv[data-layout=dock] .ftv-meter i{height:18px}
.ftv[data-layout=dock] .ftv-bar{left:18px;right:18px}
.ftv[data-layout=dock] .ftv-note{font-size:12px}
/* recording in a chat: the docked bar grows into the recording bubble, aura and all */
.ftv[data-layout=dock][data-state=listening] .ftv-shell{--as:.6}
.ftv[data-layout=dock][data-state=listening] .ftv-aura{inset:-48px}
.ftv[data-layout=dock][data-state=listening] .ftv-card{min-height:104px;padding:12px 12px 12px 20px;border-radius:26px}
.ftv[data-layout=dock][data-state=listening] .ftv-live{font-size:19px;line-height:26px;max-height:52px;-webkit-line-clamp:2}
@media (max-width:860px){.ftv[data-layout=dock] .ftv-status span{display:none}}
@media (max-width:560px){
  .ftv[data-layout=hero] .ftv-card{min-height:92px;padding:10px 10px 10px 16px;border-radius:24px}
  .ftv[data-layout=hero] .ftv-live{font-size:17px;line-height:24px;max-height:48px}
  .ftv[data-layout=hero] .ftv-aura{inset:-44px}
  .ftv[data-layout=hero] .ftv-halo{inset:-86px}
  .ftv-status span{display:none}
  .ftv-mic{padding:0 14px;font-size:12px}
  .ftv[data-layout=dock]{padding-left:12px;padding-right:12px}
  .ftv[data-layout=dock][data-state=listening] .ftv-card{min-height:92px}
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
@media (prefers-reduced-motion:reduce){.ftv *,.ftv-read *{animation:none!important;transition:none!important}.ftv-bar::after{left:32%}}
`;
  var MIC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
  var STOP = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2.5"/></svg>';
  var SPK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>';
  var STATUS = { idle: "Ready", listening: "Listening…", thinking: "Thinking…", speaking: "Reading back…" };
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  var SS = window.speechSynthesis && window.SpeechSynthesisUtterance ? window.speechSynthesis : null;
  var inst = null;      // the one mounted composer
  var reading = null;   // the active read-back controller

  // the goo: blur the lobes together, then step the alpha hard so they read as one liquid body
  var GOO = typeof window.SVGFEColorMatrixElement !== "undefined";
  var SVGDEF = '<filter id="ftv-goo" x="-50%" y="-50%" width="200%" height="200%" color-interpolation-filters="sRGB">' +
    '<feGaussianBlur in="SourceGraphic" stdDeviation="20" result="b"/>' +
    '<feColorMatrix in="b" type="matrix" values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 13 -5.1" result="g"/>' +
    '<feGaussianBlur in="g" stdDeviation="9"/></filter>';
  function injectCSS() {
    if (!document.getElementById("ftv-css")) {
      var s = document.createElement("style");
      s.id = "ftv-css";
      s.textContent = CSS;
      document.head.appendChild(s);
    }
    if (GOO && document.body && !document.getElementById("ftv-svg")) {
      var d = document.createElement("div");
      d.id = "ftv-svg";
      d.setAttribute("aria-hidden", "true");
      d.style.cssText = "position:absolute;width:0;height:0;overflow:hidden";
      d.innerHTML = '<svg width="0" height="0" focusable="false">' + SVGDEF + "</svg>";
      document.body.insertBefore(d, document.body.firstChild);
    }
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function reduced() { return !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches); }
  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }

  // ---- the blob: one rAF loop writes custom properties on the shell. Always alive; the voice distorts it. ----
  var A = { raf: 0, ts: 0, ph: 0, lvl: 0, b: [0, 0, 0], fn: null };
  // layered sines at incommensurate frequencies: organic, and it never visibly repeats
  function noise(p, seed) {
    return (Math.sin(p * 0.37 + seed) + Math.sin(p * 0.613 + seed * 1.7) * 0.72 +
      Math.sin(p * 1.117 + seed * 2.31) * 0.44 + Math.sin(p * 0.2113 + seed * 3.13) * 0.9) / 3.06;
  }
  // lobe: [outward x, outward y, seed, own tempo]
  var LOBES = [[-1, -0.55, 0.4, 1], [1, -0.5, 2.9, 0.86], [-0.35, 1, 5.6, 0.7], [0.75, -0.9, 8.3, 1.24], [0.5, 1, 11.1, 1.05]];
  function frame(ts) {
    A.raf = 0;
    if (!inst) return;
    var dt = A.ts ? Math.min(64, ts - A.ts) : 16;
    A.ts = ts;
    var t = A.fn ? A.fn() : null;
    A.lvl += ((t ? t[0] : 0) - A.lvl) * 0.22;
    if (A.lvl < 0.004) A.lvl = 0;
    for (var i = 0; i < 3; i++) A.b[i] += ((t ? t[i + 1] : 0) - A.b[i]) * 0.32;
    var still = reduced();
    if (!still) A.ph += dt * (0.0011 + A.lvl * 0.0024); // breathing at rest, churning when loud
    write(still);
    if (document.hidden) { A.ts = 0; return; }        // resumed by visibilitychange
    if (still && !A.fn && !A.lvl) return;             // reduced motion and silent: nothing left to draw
    A.raf = requestAnimationFrame(frame);
  }
  function write(still) {
    var s = inst.shell.style, l = A.lvl, p = A.ph;
    var bass = A.b[0], mid = A.b[1], tre = A.b[2];
    s.setProperty("--lvl", l.toFixed(3));
    s.setProperty("--l1", bass.toFixed(3));
    s.setProperty("--l2", mid.toFixed(3));
    s.setProperty("--l3", tre.toFixed(3));
    s.setProperty("--bl", Math.round(16 + l * 10 - tre * 9) + "px"); // treble sharpens the rim detail
    s.setProperty("--rim", (0.3 + tre * 0.7).toFixed(3));
    var amp = still ? 0 : 11 + mid * 64 + l * 24;   // mids drive the wobble
    var sep = still ? 0 : mid * 32 + bass * 18;     // ...and how far the lobes part
    var sc = 1 + l * 0.16 + bass * 0.46;            // bass drives the swell
    var wob = 0.06 + mid * 0.26;
    var dist = still ? 0 : 0.05 + mid * 0.42 + tre * 0.14; // loud input bends the shape, not just its size
    s.setProperty("--hx", (still ? 0 : noise(p * 0.5, 1.1) * amp * 0.5).toFixed(1) + "px");
    s.setProperty("--hy", (still ? 0 : noise(p * 0.43, 4.4) * amp * 0.4).toFixed(1) + "px");
    for (var k = 0; k < LOBES.length; k++) {
      var L = LOBES[k], sd = L[2], f = L[3], v = "--b" + (k + 1);
      var base = sc + (still ? 0 : noise(p * f * 0.55, sd + 3.7) * wob) + (k === 2 ? bass * 0.26 : 0);
      var nd = still ? 0 : noise(p * f * 1.61, sd + 5.3);
      s.setProperty(v + "x", ((still ? 0 : noise(p * f, sd) * amp) + L[0] * sep).toFixed(1) + "px");
      s.setProperty(v + "y", ((still ? 0 : noise(p * f * 1.23, sd + 9.1) * amp * 0.85) + L[1] * sep).toFixed(1) + "px");
      s.setProperty(v + "r", (still ? 0 : noise(p * f * 0.44, sd + 7.9) * (5 + mid * 18)).toFixed(1) + "deg");
      s.setProperty(v + "sx", (base * (1 + nd * dist)).toFixed(3));
      s.setProperty(v + "sy", (base * (1 - nd * dist * 0.8)).toFixed(3));
    }
  }
  function runAura(fn) { // fn -> [level, bass, mid, treble], each 0..1; null = back to the resting breath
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
      '<div class="ftv-halo" aria-hidden="true"></div>' +
      '<div class="ftv-aura' + (GOO ? " goo" : "") + '" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>' +
      '<div class="ftv-card">' +
      '<span class="ftv-status"><i aria-hidden="true"></i><span>Ready</span></span>' +
      '<div class="ftv-body"><div class="ftv-live" aria-live="polite"></div></div>' +
      '<span class="ftv-meter" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span>' +
      '<button type="button" class="ftv-mic" aria-label="Start recording" aria-pressed="false">' + MIC + "<span>Talk</span></button>" +
      '<div class="ftv-bar"></div></div></div>' +
      '<div class="ftv-ctl">' +
      '<form class="ftv-form" autocomplete="off"><input type="text" enterkeyhint="send" aria-label="Your question" placeholder="' + esc(opts.placeholder || "Type a startup or a question") + '"><button type="submit">Ask</button></form>' +
      '<div class="ftv-seg' + (talkOK ? "" : " solo") + '" role="group" aria-label="Input mode"><button type="button" data-m="talk"' + (talkOK ? "" : " hidden") + ">Talk</button><button type=\"button\" data-m=\"text\">Text</button></div></div>" +
      '<div class="ftv-sugs">' + (opts.suggestions || []).map(function (s) { return '<button type="button" class="ftv-sug">' + esc(s) + "</button>"; }).join("") + "</div>" +
      '<p class="ftv-note">' + (talkOK ? "" : "Voice input isn't available in this browser. Type instead.") + "</p>";
    container.appendChild(root);

    var shell = root.querySelector(".ftv-shell"), card = root.querySelector(".ftv-card");
    var live = root.querySelector(".ftv-live"), mic = root.querySelector(".ftv-mic");
    var micLabel = mic.querySelector("span");
    var status = root.querySelector(".ftv-status span"), note = root.querySelector(".ftv-note");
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
      root.setAttribute("data-mode", m);
      segBtns.forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-m") === m ? "true" : "false"); });
      syncDockH();
    }
    root.querySelectorAll(".ftv-sug").forEach(function (b) { b.addEventListener("click", function () { submit(b.textContent); }); });
    root.querySelector(".ftv-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var v = input.value;
      if (!v.trim() || state() === "thinking") return;
      input.value = "";
      submit(v);
    });

    // ---- tap to talk, tap to stop ----
    var rec = null, released = true, finalText = "", interim = "", prefix = "", err = "", done = true, endTimer = 0, cancelled = false;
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
        if (!released && !err) { // engine stopped on its own while still recording: keep going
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
      released = false; done = false; cancelled = false; finalText = ""; interim = ""; prefix = ""; err = "";
      setState("listening");
      render();
      runAura(function () { return [0.2, 0.12, 0.12, 0.06]; }); // a lift straight away, before the mic opens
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
          an.smoothingTimeConstant = 0.55;
          actx.createMediaStreamSource(s).connect(an);
          var buf = new Uint8Array(an.frequencyBinCount);
          runAura(function () {
            an.getByteFrequencyData(buf);
            var lo = 0, mi = 0, hi = 0, k;
            for (k = 2; k < 7; k++) lo += buf[k];    // ~190-650 Hz
            for (k = 7; k < 22; k++) mi += buf[k];   // ~650 Hz-2 kHz
            for (k = 22; k < 48; k++) hi += buf[k];  // ~2-4.5 kHz
            lo /= 5; mi /= 15; hi /= 26;
            var v = lo * 0.35 + mi * 0.45 + hi * 0.2;
            return [clamp01((v - 12) / 48), clamp01((lo - 14) / 62), clamp01((mi - 10) / 56), clamp01((hi - 8) / 46)];
          });
        }).catch(function () { /* no level meter: the blob keeps its breath */ });
      }
    }
    function stop(cancel) {
      if (released) return;
      released = true;
      cancelled = !!cancel;
      stopAudio();
      runAura(null);
      try { rec && rec.stop(); } catch (x) { /* already stopped */ }
      endTimer = setTimeout(finish, 1500); // in case onend never fires
    }
    function finish() {
      if (done) return;
      done = true;
      clearTimeout(endTimer);
      if (!released) { released = true; stopAudio(); runAura(null); }
      rec = null;
      var text = (prefix + finalText + " " + interim).replace(/\s+/g, " ").trim();
      if (state() === "listening") setState("idle");
      syncDockH();
      if (cancelled) { showText(idleText()); return; }
      if (err === "not-allowed" || err === "service-not-allowed") {
        showText(idleText());
        note.textContent = "The microphone is blocked. Allow it in the address bar, or switch to Text.";
      } else if (text) submit(text);
      else showText("Didn't catch that. Tap the mic and speak.");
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
      if (a === "play") {
        if (reading) reading.stop();
        SS.cancel();
        reading = ctl; idx = 0; mode = "speaking"; ui(); auraOn();
        next(++token);
      } else if (a === "pause") { SS.pause(); mode = "paused"; ui(); runAura(function () { return [0.16, 0, 0, 0]; }); }
      else if (a === "resume") { SS.resume(); mode = "speaking"; ui(); auraOn(); }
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
