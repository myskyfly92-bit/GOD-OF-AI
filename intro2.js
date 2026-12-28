/* ==========================================================
   새 인트로 2종 (script.js 의 intro() 가 부른다)
   - boot  : 관제 시스템 부팅 — 레이더가 돌며 이라크 → 비스마야로 좁혀 들어가고, 오늘의 실제 숫자가 하나씩 켜진다
   - build : 화면 조립 — 종합현황 카드들이 선(와이어프레임)으로 그려진 뒤 하나씩 채워지며 그대로 실제 화면이 된다
   ⚙ 설정 › 인트로 에서 고를 수 있다 (PC마다 기억: localStorage hseIntroPick)
   ========================================================== */
(function () {
  const LAT = typeof BISMAYAH_LAT !== "undefined" ? BISMAYAH_LAT : 33.193;
  const LON = typeof BISMAYAH_LON !== "undefined" ? BISMAYAH_LON : 44.618;
  const FIRE_KM = typeof FIRE_ALERT_KM !== "undefined" ? FIRE_ALERT_KM : 10;
  const START = new Date("2012-05-30T00:00:00+03:00");
  const getJson = (u, ms) => Promise.race([fetch(u, { cache: "no-cache" }).then((r) => (r.ok ? r.json() : null)), new Promise((r) => setTimeout(() => r(null), ms || 4000))]).catch(() => null);
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  /* ---------------- 공통 CSS ---------------- */
  const css = document.createElement("style");
  css.textContent = `
  .hse-intro.boot-mode { background:#03080d; display:block; font-family:'JetBrains Mono','Noto Sans KR',monospace; color:#9fd8ff; overflow:hidden; }
  .bt-cv { position:absolute; inset:0; width:100%; height:100%; opacity:0; transition:opacity 1.2s ease; }
  .bt-cv.on { opacity:1; }
  .bt-vig { position:absolute; inset:0; pointer-events:none; background:radial-gradient(ellipse at 38% 50%, transparent 40%, rgba(0,0,0,.75) 100%); }
  .bt-scan { position:absolute; inset:0; pointer-events:none; background:repeating-linear-gradient(0deg, rgba(120,200,255,.035) 0 1px, transparent 1px 3px); mix-blend-mode:screen; }
  .bt-hud { position:absolute; inset:18px; pointer-events:none; }
  .bt-hud i { position:absolute; width:26px; height:26px; border-color:rgba(120,210,255,.55); border-style:solid; }
  .bt-hud i:nth-child(1){left:0;top:0;border-width:2px 0 0 2px} .bt-hud i:nth-child(2){right:0;top:0;border-width:2px 2px 0 0}
  .bt-hud i:nth-child(3){left:0;bottom:0;border-width:0 0 2px 2px} .bt-hud i:nth-child(4){right:0;bottom:0;border-width:0 2px 2px 0}
  .bt-top { position:absolute; left:46px; top:34px; right:46px; display:flex; justify-content:space-between; font-size:12px; letter-spacing:.14em; color:#6fb9e8; }
  .bt-top b { color:#e6f6ff; font-weight:800; letter-spacing:.18em; }
  .bt-top .rec { color:#ff5b5b; } .bt-top .rec::before { content:"●"; margin-right:6px; animation:btBlink 1s steps(2) infinite; }
  .bt-coord { position:absolute; left:46px; bottom:34px; font-size:12px; letter-spacing:.12em; color:#6fb9e8; }
  .bt-panel { position:absolute; right:4vw; top:57%; transform:translateY(-50%); width:min(580px,44vw); padding:20px 24px 14px; background:rgba(3,10,17,.78); border:1px solid rgba(110,190,240,.22); border-radius:6px; backdrop-filter:blur(3px); box-shadow:0 10px 40px rgba(0,0,0,.5); }
  .bt-ttl { font-size:13px; letter-spacing:.3em; color:#5fa8d8; margin-bottom:14px; min-height:18px; }
  .bt-ln { display:grid; grid-template-columns:1fr auto auto; align-items:baseline; gap:12px; padding:9px 0; border-bottom:1px solid rgba(110,190,240,.14);
           opacity:0; transform:translateX(18px); transition:opacity .35s ease, transform .35s ease; }
  .bt-ln.on { opacity:1; transform:none; }
  .bt-ln .k { font:600 15px/1.3 'Noto Sans KR',sans-serif; color:#d8efff; white-space:nowrap; overflow:hidden; }
  .bt-ln .k small { font:500 11px 'JetBrains Mono',monospace; color:#5f9cc4; letter-spacing:.12em; margin-left:8px; }
  .bt-ln .v { font:800 22px/1 'JetBrains Mono',monospace; color:#fff; text-align:right; white-space:nowrap; }
  .bt-ln .v small { font-size:12px; font-weight:600; color:#8cc6ea; margin-left:4px; }
  .bt-ln .s { font:700 10.5px 'JetBrains Mono',monospace; letter-spacing:.12em; padding:3px 7px; border-radius:3px; color:#5f9cc4; border:1px solid rgba(110,190,240,.3); min-width:64px; text-align:center; }
  .bt-ln .s.ok { color:#3dffa0; border-color:rgba(61,255,160,.45); background:rgba(61,255,160,.08); }
  .bt-ln .s.warn { color:#ffb340; border-color:rgba(255,179,64,.5); background:rgba(255,179,64,.1); }
  .bt-ln .s.idle { color:#7f93a6; }
  .bt-green { position:absolute; left:0; right:0; top:50%; transform:translateY(-50%); text-align:center; opacity:0; pointer-events:none; }
  .bt-green.on { animation:btGreen 2.4s ease forwards; }
  .bt-green b { display:block; font:900 clamp(34px,6vw,84px)/1 'JetBrains Mono',monospace; letter-spacing:.12em; color:#3dffa0; text-shadow:0 0 28px rgba(61,255,160,.55), 0 0 2px #fff; }
  .bt-green span { display:block; margin-top:16px; font:700 clamp(15px,1.7vw,22px) 'Noto Sans KR',sans-serif; color:#e6fff3; letter-spacing:.08em; }
  .hse-intro.boot-mode.fin .bt-panel, .hse-intro.boot-mode.fin .bt-cv { opacity:.18; transition:opacity .6s; }
  .bt-noise { position:absolute; inset:0; pointer-events:none; opacity:.05; background-image:radial-gradient(rgba(255,255,255,.8) 1px, transparent 1px); background-size:3px 3px; animation:btNoise .25s steps(3) infinite; }
  .bt-log { position:absolute; left:46px; bottom:62px; width:min(360px,40vw); font:500 11px/1.6 'JetBrains Mono',monospace; color:#6f9fc0; }
  .bt-log em { font-style:normal; color:#7f93a6; } .bt-log em.ok { color:#3dffa0; } .bt-log em.bad { color:#ff6b5b; }
  .bt-feed { position:absolute; right:4vw; top:76px; width:min(330px,26vw); aspect-ratio:16/9; border:1px solid rgba(110,190,240,.45); border-radius:4px; overflow:hidden;
    background:#02060a; opacity:0; transform:scale(.96); transition:opacity .7s ease, transform .7s ease; box-shadow:0 10px 40px rgba(0,0,0,.6); }
  .bt-root.feed-on .bt-feed { opacity:1; transform:none; }
  .bt-feed-img { position:absolute; inset:-6%; background:center/cover no-repeat; filter:grayscale(.55) contrast(1.15) brightness(.85) sepia(.25) hue-rotate(110deg) saturate(1.4); }
  .bt-root.feed-on .bt-feed-img { animation:btKen 9s ease-out forwards; }
  .bt-feed-ret { position:absolute; inset:0; background:
     linear-gradient(rgba(61,255,160,.7),rgba(61,255,160,.7)) center/1px 26% no-repeat, linear-gradient(90deg,rgba(61,255,160,.7),rgba(61,255,160,.7)) center/16% 1px no-repeat; }
  .bt-feed-ret::after { content:""; position:absolute; left:50%; top:50%; width:22%; aspect-ratio:1; transform:translate(-50%,-50%); border:1px solid rgba(61,255,160,.75); border-radius:50%; }
  .bt-feed-scan { position:absolute; left:0; right:0; height:30%; top:-30%; background:linear-gradient(transparent, rgba(61,255,160,.16), transparent); animation:btFeedScan 2.6s linear infinite; }
  .bt-feed-h, .bt-feed-f { position:absolute; left:8px; right:8px; display:flex; justify-content:space-between; font:700 10px 'JetBrains Mono',monospace; letter-spacing:.1em; color:#c8ffe4; text-shadow:0 1px 2px #000; }
  .bt-feed-h { top:6px; } .bt-feed-h span:first-child { color:#ff6b5b; } .bt-feed-f { bottom:6px; color:#9fd8ff; }
  .bt-lock { position:absolute; width:0; height:0; pointer-events:none; }
  .bt-lock-b { position:absolute; width:150px; height:150px; left:-75px; top:-75px; opacity:0; }
  .bt-lock i { position:absolute; width:18px; height:18px; border:2px solid #3dffa0; filter:drop-shadow(0 0 4px rgba(61,255,160,.8)); }
  .bt-lock i:nth-child(1){left:0;top:0;border-width:2px 0 0 2px} .bt-lock i:nth-child(2){right:0;top:0;border-width:2px 2px 0 0}
  .bt-lock i:nth-child(3){left:0;bottom:0;border-width:0 0 2px 2px} .bt-lock i:nth-child(4){right:0;bottom:0;border-width:0 2px 2px 0}
  .bt-lock span { position:absolute; left:46px; top:-58px; white-space:nowrap; font:800 11px 'JetBrains Mono',monospace; letter-spacing:.14em; color:#3dffa0; background:rgba(3,14,10,.75); padding:3px 7px; border:1px solid rgba(61,255,160,.5); opacity:0; }
  .bt-root.locked .bt-lock-b { animation:btLock .7s cubic-bezier(.2,.8,.2,1) forwards; }
  .bt-root.locked .bt-lock span { animation:btShow 1.1s .5s forwards; }
  .bt-tick { position:absolute; left:40vw; right:190px; bottom:30px; display:flex; align-items:center; gap:10px; font:500 12px 'Noto Sans KR',sans-serif; color:#a9cfe8; opacity:0; transition:opacity .6s; overflow:hidden; }
  .bt-tick.on { opacity:1; }
  .bt-tick b { flex:none; font:800 10.5px 'JetBrains Mono',monospace; letter-spacing:.16em; color:#03080d; background:#ffb340; padding:3px 7px; border-radius:2px; }
  .bt-tick-in { flex:1; overflow:hidden; white-space:nowrap; mask-image:linear-gradient(90deg, transparent, #000 4%, #000 92%, transparent); }
  .bt-tick-in span { display:inline-block; padding-left:100%; animation:btTick 28s linear forwards; }
  .bt-ln .v { position:relative; min-width:120px; }
  .bt-bar { position:absolute; right:0; top:50%; width:110px; height:4px; margin-top:-2px; background:rgba(110,190,240,.15); overflow:hidden; border-radius:2px; }
  .bt-bar::after { content:""; position:absolute; inset:0; width:40%; background:linear-gradient(90deg, transparent, #58c8ff, transparent); animation:btBar .7s linear infinite; }
  .bt-ln .s { transition:background .3s, color .3s; } .bt-ln.set .v { animation:btSet .4s ease; }
  .bt-green.warn b { color:#ffb340; text-shadow:0 0 28px rgba(255,179,64,.55), 0 0 2px #fff; }
  .hse-intro.boot-mode.fin .bt-lock span { opacity:0 !important; transition:opacity .4s; animation:none; }
  .hse-intro.boot-mode.reveal .bt-green { animation:none; }
  .hse-intro.boot-mode.reveal .bt-green, .hse-intro.boot-mode.reveal .bt-panel { opacity:0; transition:opacity .4s; }
  .bt-stage { position:absolute; inset:0; transition:transform 1.4s cubic-bezier(.2,.8,.2,1); }
  .bt-root.tilt .bt-stage { transform:perspective(1300px) rotateX(34deg) scale(1.12); }
  .bt-gl, .bt-fx { position:absolute; inset:0; width:100%; height:100%; pointer-events:none; }
  .bt-gl { opacity:0; transition:opacity .6s ease; } .bt-gl.on { opacity:1; } .bt-gl.off { opacity:0; transition:opacity .35s ease; }
  .bt-cv { transition:opacity .45s ease; }
  .bt-uplink { position:absolute; left:36%; top:88px; transform:translateX(-50%); text-align:center; opacity:0; transition:opacity .4s; white-space:nowrap; }
  .bt-uplink.on { opacity:1; } .bt-uplink.out { opacity:0; }
  .bt-uplink b { display:block; font:800 15px 'JetBrains Mono',monospace; letter-spacing:.26em; color:#ffd666; animation:btBlink .8s steps(2) infinite; }
  .bt-uplink.ok b { color:#3dffa0; animation:none; }
  .bt-uplink span { display:block; margin-top:6px; font:600 11px 'JetBrains Mono',monospace; letter-spacing:.18em; color:#6fb9e8; }
  @media (max-width:820px) { .bt-uplink { left:50%; } }
  .bt-locktxt { position:absolute; white-space:nowrap; font:800 11px 'JetBrains Mono',monospace; letter-spacing:.14em; color:#3dffa0; background:rgba(3,14,10,.78); padding:3px 7px; border:1px solid rgba(61,255,160,.5); opacity:0; pointer-events:none; }
  .bt-root.locked .bt-locktxt { animation:btShow 1.1s .45s forwards; }
  .hse-intro.boot-mode.fin .bt-locktxt { opacity:0 !important; animation:none; transition:opacity .4s; }
  .glitch { position:relative; } .bt-locktxt.glitch { position:absolute; }
  .bt-panel { opacity:0; transition:opacity .5s ease; } .bt-root.pon .bt-panel { opacity:1; }
  .glitch::before, .glitch::after { content:attr(data-text); position:absolute; left:0; top:0; right:0; opacity:0; pointer-events:none; background:inherit; }
  .bt-green.on .glitch::before, .bt-root.locked .bt-locktxt::before { color:#ff2a6d; text-shadow:none; animation:glA .7s steps(7) .05s 1; }
  .bt-green.on .glitch::after, .bt-root.locked .bt-locktxt::after { color:#00e5ff; text-shadow:none; animation:glB .7s steps(7) .05s 1; }
  .bt-root.locked .bt-locktxt::before, .bt-root.locked .bt-locktxt::after { padding:3px 7px; animation-delay:.5s; }
  .bt-green.on b { animation:glMain .7s steps(7) 1; }
  @keyframes glA { 0% { opacity:.9; transform:translate(-5px,1px); clip-path:inset(8% 0 62% 0); } 30% { transform:translate(4px,-1px); clip-path:inset(55% 0 18% 0); } 60% { transform:translate(-3px,0); clip-path:inset(28% 0 44% 0); } 99% { opacity:.9; } 100% { opacity:0; } }
  @keyframes glB { 0% { opacity:.9; transform:translate(5px,-1px); clip-path:inset(60% 0 10% 0); } 30% { transform:translate(-4px,1px); clip-path:inset(12% 0 66% 0); } 60% { transform:translate(3px,0); clip-path:inset(40% 0 30% 0); } 99% { opacity:.9; } 100% { opacity:0; } }
  @keyframes glMain { 0%,40% { transform:translate(2px,0) skewX(-6deg); } 20%,60% { transform:translate(-2px,0) skewX(4deg); } 80%,100% { transform:none; } }
  .bt-sig { display:inline-flex; align-items:center; gap:10px; }
  .bt-sig em { font-style:normal; color:#5f9cc4; font-size:11px; }
  .bt-spec { display:inline-flex; align-items:flex-end; gap:2px; height:16px; }
  .bt-spec i { width:3px; height:4px; background:linear-gradient(#3dffa0,#1e8f6a); opacity:.85; transition:height .1s; }
  .bt-gauge { width:26px; height:26px; vertical-align:middle; margin-right:8px; transform:rotate(-90deg); }
  .bt-gauge circle { fill:none; stroke-width:4; }
  .bt-gauge .gv { stroke-linecap:round; animation:btGauge 1.1s ease-out forwards; }
  @keyframes btGauge { to { stroke-dashoffset:var(--to); } }
  .hse-intro.boot-mode.fin .bt-fx, .hse-intro.boot-mode.fin .bt-feed { opacity:.25; transition:opacity .6s; }
  @keyframes btNoise { 33% { background-position:1px 2px; } 66% { background-position:2px 0; } }
  @keyframes btKen { from { transform:scale(1.25); } to { transform:scale(1); } }
  @keyframes btFeedScan { to { top:100%; } }
  @keyframes btLock { 0% { opacity:0; transform:scale(2.4) rotate(45deg); } 60% { opacity:1; } 100% { opacity:1; transform:scale(.5) rotate(0); } }
  @keyframes btShow { 0%,30%,60% { opacity:0; } 15%,45%,75%,100% { opacity:1; } }
  @keyframes btTick { to { transform:translateX(-100%); } }
  @keyframes btBar { from { left:-40%; } to { left:100%; } }
  @keyframes btSet { from { filter:brightness(2.2); } to { filter:none; } }
  @keyframes btBlink { 50% { opacity:0; } }
  @keyframes btGreen { 0% { opacity:0; transform:translateY(-50%) scale(1.15); filter:blur(6px); } 18% { opacity:1; transform:translateY(-50%) scale(1); filter:none; } 100% { opacity:1; transform:translateY(-50%) scale(1); } }
  @media (max-height:760px) { .bt-feed { display:none; } }
  @media (max-width:820px) { .bt-feed, .bt-tick, .bt-log { display:none; } .bt-panel { left:6vw; right:6vw; width:auto; top:auto; bottom:70px; transform:none; } .bt-ln .k { font-size:13px; } .bt-ln .v { font-size:17px; } }

  /* 화면 조립 */
  .hse-intro.asm-mode { background:transparent; display:block; pointer-events:auto; transition:opacity .6s ease, visibility .6s; }
  .asm-grid { position:fixed; inset:0; z-index:1; pointer-events:none; opacity:0; transition:opacity .8s ease;
    background-image:linear-gradient(rgba(90,190,255,.10) 1px, transparent 1px), linear-gradient(90deg, rgba(90,190,255,.10) 1px, transparent 1px),
      linear-gradient(rgba(90,190,255,.05) 1px, transparent 1px), linear-gradient(90deg, rgba(90,190,255,.05) 1px, transparent 1px);
    background-size:80px 80px, 80px 80px, 16px 16px, 16px 16px; background-color:rgba(3,10,18,.92); }
  .asm-grid.on { opacity:1; } .asm-grid.fade { opacity:0; transition:opacity 1.2s ease; }
  .asm-svg { position:fixed; inset:0; width:100%; height:100%; pointer-events:none; overflow:visible; }
  .asm-svg rect { fill:none; stroke:#58c8ff; stroke-width:1.4; filter:drop-shadow(0 0 4px rgba(88,200,255,.8)); transition:opacity .6s ease; }
  .asm-svg rect.done { opacity:0; }
  .asm-svg text { fill:#7fd6ff; font:600 11px 'JetBrains Mono',monospace; letter-spacing:.12em; transition:opacity .6s ease; }
  .asm-svg text.done { opacity:0; }
  .asm-svg line { stroke:#58c8ff; stroke-width:1; opacity:.55; }
  .asm-scan { position:fixed; left:0; right:0; height:2px; top:0; pointer-events:none; opacity:0;
    background:linear-gradient(90deg, transparent, #7fe0ff 20%, #fff 50%, #7fe0ff 80%, transparent); box-shadow:0 0 18px 4px rgba(120,220,255,.55); }
  .asm-scan.go { animation:asmScan 1.1s ease-in-out forwards; }
  .asm-hud { position:fixed; left:50%; bottom:28px; transform:translateX(-50%); font:700 12px 'JetBrains Mono',monospace; letter-spacing:.22em; color:#7fd6ff;
    background:rgba(3,12,22,.75); border:1px solid rgba(88,200,255,.4); padding:7px 16px; border-radius:4px; pointer-events:none; transition:opacity .5s; white-space:nowrap; }
  .asm-hud b { color:#fff; } .asm-hud.ok { color:#3dffa0; border-color:rgba(61,255,160,.5); }
  body.asm-on .asm-t:not(.asm-in) { opacity:0 !important; transform:translateY(10px) scale(.985); clip-path:inset(0 100% 0 0); }
  body.asm-on .asm-t.asm-in { opacity:1 !important; box-shadow:0 0 0 1px rgba(88,200,255,.35), 0 0 30px rgba(88,200,255,.18); transform:none; clip-path:inset(0 0 0 0);
    transition:opacity .45s ease, transform .6s cubic-bezier(.2,.8,.2,1), clip-path .55s cubic-bezier(.6,0,.2,1) !important; }
  @keyframes asmScan { 0% { top:0; opacity:0; } 10% { opacity:1; } 90% { opacity:1; } 100% { top:100%; opacity:0; } }

  /* 출발 안내판 */
  .hse-intro.board-mode { background:transparent; display:block; }
  .sf-root { position:absolute; inset:0; --cw:min(26px,2.05vw); }
  .sf-shut { position:absolute; left:0; right:0; height:50.2%; background:radial-gradient(ellipse at 50% 100%, #141820, #05070a 75%); transition:transform .95s cubic-bezier(.7,0,.2,1); }
  .sf-shut.top { top:0; } .sf-shut.bot { bottom:0; background:radial-gradient(ellipse at 50% 0%, #141820, #05070a 75%); }
  .sf-shut.top::after, .sf-shut.bot::before { content:""; position:absolute; left:0; right:0; height:2px; background:linear-gradient(90deg, transparent, #ffd200 20%, #ffd200 80%, transparent); opacity:0; transition:opacity .3s; }
  .sf-shut.top::after { bottom:0; } .sf-shut.bot::before { top:0; }
  .sf-root.open .sf-shut.top::after, .sf-root.open .sf-shut.bot::before { opacity:1; }
  .sf-root.open .sf-shut.top { transform:translateY(-101%); } .sf-root.open .sf-shut.bot { transform:translateY(101%); }
  .sf-board { position:absolute; z-index:2; left:50%; top:50%; transform:translate(-50%,-50%) scale(.95); opacity:0; background:linear-gradient(#0e1014,#090a0d); border:1px solid #2a2e36; border-radius:12px;
    padding:22px 26px 16px; box-shadow:0 30px 80px rgba(0,0,0,.7), inset 0 1px 0 rgba(255,255,255,.04); transition:opacity .6s ease, transform .6s cubic-bezier(.2,.8,.2,1); }
  .sf-root.on .sf-board { opacity:1; transform:translate(-50%,-50%); }
  .sf-root.open .sf-board { opacity:0; transform:translate(-50%,-50%) scale(1.05); transition:opacity .35s ease, transform .35s ease; }
  .sf-head { display:flex; align-items:center; gap:18px; margin-bottom:14px; }
  .sf-title { display:flex; align-items:baseline; gap:12px; }
  .sf-title b { font:900 calc(var(--cw)*1.35) 'JetBrains Mono',monospace; letter-spacing:.12em; color:#ffd200; }
  .sf-title span { font:700 13px 'Noto Sans KR',sans-serif; color:#c9c3a8; }
  .sf-plane { font-style:normal; font-size:calc(var(--cw)*1.3); color:#ffd200; transform:translateY(3px); display:inline-block; }
  .sf-sub { flex:1; text-align:center; font:600 11px 'JetBrains Mono',monospace; letter-spacing:.22em; color:#6d7684; }
  .sf-cols { display:flex; gap:14px; padding:0 0 6px; border-bottom:2px solid #ffd200; margin-bottom:4px; }
  .sf-cols span { font:800 11px 'JetBrains Mono',monospace; letter-spacing:.18em; color:#ffd200; }
  .sf-cols small { margin-left:6px; font:600 10px 'Noto Sans KR',sans-serif; color:#8b8670; letter-spacing:0; }
  .sf-cols span:nth-child(1) { width:calc(5 * (var(--cw) + 2px)); } .sf-cols span:nth-child(2) { width:calc(16 * (var(--cw) + 2px)); }
  .sf-cols span:nth-child(3) { width:calc(10 * (var(--cw) + 2px)); } .sf-cols span:nth-child(4) { width:calc(9 * (var(--cw) + 2px)); }
  .sf-row { display:flex; gap:14px; align-items:flex-start; padding:7px 0 6px; border-bottom:1px solid #191c21; }
  .sf-dest { display:inline-flex; flex-direction:column; gap:3px; } .sf-dest small { font:600 11px 'Noto Sans KR',sans-serif; color:#7d8794; padding-left:2px; }
  .sf-w { display:inline-flex; gap:2px; white-space:nowrap; }
  .sf { display:inline-block; position:relative; width:var(--cw); height:calc(var(--cw)*1.42); border-radius:3px; overflow:hidden;
    background:linear-gradient(#24272d 0 49.4%, #050607 49.4% 50.6%, #1b1e23 50.6%); box-shadow:inset 0 1px 0 rgba(255,255,255,.07), 0 2px 3px rgba(0,0,0,.6); }
  .sf b { display:block; text-align:center; font:800 calc(var(--cw)*.92)/calc(var(--cw)*1.42) 'JetBrains Mono','Noto Sans KR',monospace; color:#f3efe2; }
  .sf::after { content:""; position:absolute; left:0; right:0; top:0; height:50%; background:linear-gradient(#30343b,#22252b); transform-origin:50% 100%; opacity:0; pointer-events:none; }
  .sf.f::after { animation:sfFlip .07s linear; }
  .sf[data-c="g"] b { color:#3dffa0; } .sf[data-c="a"] b { color:#ffb340; } .sf[data-c="r"] b { color:#ff5b5b; } .sf[data-c="y"] b { color:#ffd200; } .sf[data-c="w"] b { color:#9aa4b0; }
  .sf-w.clk .sf b { color:#ffd200; }
  .sf-row.blink .c3 .sf b { animation:btBlink .55s steps(2) infinite; }
  .sf-foot { display:flex; justify-content:space-between; margin-top:12px; font:700 11.5px 'JetBrains Mono','Noto Sans KR',monospace; letter-spacing:.14em; color:#6d7684; }
  .sf-msg.go { color:#ffd200; animation:btBlink .8s steps(2) infinite; }
  @keyframes sfFlip { from { opacity:1; transform:rotateX(0); } to { opacity:1; transform:rotateX(-90deg); } }
  @media (max-width:820px) { .sf-root { --cw:min(15px,2.2vw); } .sf-sub { display:none; } }
  /* ⚙ 설정 › 인트로 */
  .set-intro { display:flex; gap:6px; align-items:center; padding:2px 10px 8px; }
  .set-intro select { flex:1; min-width:0; background:rgba(255,255,255,.06); color:inherit; border:1px solid rgba(255,255,255,.18); border-radius:6px; padding:6px 8px; font:inherit; font-size:13px; }
  .set-intro select option { color:#111; }
  .set-intro button { white-space:nowrap; }
  `;
  document.head.appendChild(css);

  /* ---------------- 1) 관제 시스템 부팅 ---------------- */
  window.hseBootIntro = function (el, done, timers) {
    el.classList.add("boot-mode");
    const at = (ms, fn) => timers.push(setTimeout(fn, ms));
    let stop = false;
    const days = Math.floor((Date.now() - START) / 864e5);
    const box = document.createElement("div");
    box.className = "bt-root";
    box.innerHTML = `<div class="bt-stage"><canvas class="bt-cv"></canvas><div class="bt-lock"><div class="bt-lock-b"><i></i><i></i><i></i><i></i></div></div></div>
      <canvas class="bt-gl"></canvas><canvas class="bt-fx"></canvas>
      <div class="bt-vig"></div><div class="bt-scan"></div><div class="bt-noise"></div>
      <div class="bt-hud"><i></i><i></i><i></i><i></i></div>
      <div class="bt-top"><span><b>BISMAYAH HSE</b> · SITUATION ROOM</span><span class="bt-clock"></span><span class="bt-sig"><span class="bt-spec">${"<i></i>".repeat(14)}</span><em>SIG −61 dBm</em><span class="rec">LIVE</span></span></div>
      <div class="bt-uplink"></div>
      <div class="bt-locktxt glitch" data-text="TARGET LOCKED · BISMAYAH NEW CITY">TARGET LOCKED · BISMAYAH NEW CITY</div>
      <div class="bt-log"></div>
      <div class="bt-coord"></div>
      <div class="bt-feed"><div class="bt-feed-img"></div><div class="bt-feed-ret"></div><div class="bt-feed-scan"></div>
        <div class="bt-feed-h"><span>● SAT FEED</span><span>BISMAYAH NEW CITY</span></div><div class="bt-feed-f"><span class="bt-feed-t"></span><span>EO · 0.5 m</span></div></div>
      <div class="bt-panel"><div class="bt-ttl"></div><div class="bt-lines"></div></div>
      <div class="bt-tick"><b>INTEL</b><div class="bt-tick-in"><span></span></div></div>
      <div class="bt-green"><b class="glitch" data-text="ALL SYSTEMS GREEN">ALL SYSTEMS GREEN</b><span>비스마야 안전보건환경 상황실 · 오늘도 무사히</span></div>`;
    el.appendChild(box);
    const $ = (s) => box.querySelector(s);
    const cv = $(".bt-cv"), ctx = cv.getContext("2d"), gl = $(".bt-gl"), gctx = gl.getContext("2d"), fx = $(".bt-fx"), fctx = fx.getContext("2d");
    const clock = () => { try { const t = new Date().toLocaleString("en-GB", { timeZone: "Asia/Baghdad", hour12: false }).replace(",", ""); $(".bt-clock").textContent = t + " AST"; $(".bt-feed-t").textContent = "REC " + t.slice(-8); } catch (e) {} };
    clock(); const ck = setInterval(clock, 1000);
    // 신호 스펙트럼 (장식)
    const spec = [...box.querySelectorAll(".bt-spec i")];
    const sp = setInterval(() => spec.forEach((b, i) => { b.style.height = 3 + Math.round(Math.random() * (6 + 8 * Math.sin((i / spec.length) * Math.PI))) + "px"; }), 120);
    el.__onDone = () => { stop = true; clearInterval(ck); clearInterval(sp); };

    // ---- 부팅 기록 (실제로 받는 자료의 결과와 걸린 시간) ----
    const logEl = $(".bt-log");
    const log = (txt, st) => {
      const d = document.createElement("div");
      d.innerHTML = `<em class="${st === "OK" ? "ok" : st === "--" ? "" : "bad"}">[${st === "OK" ? " OK " : st === "--" ? " .. " : "FAIL"}]</em> ${esc(txt)}`;
      logEl.appendChild(d); while (logEl.children.length > 9) logEl.removeChild(logEl.firstChild);
    };
    const T0 = performance.now();
    log("BISMAYAH HSE NODE · boot", "--");
    const track = (name, pr, ok) => pr.then((v) => { if (!stop) log(`${name} · ${Math.round(performance.now() - T0)} ms`, ok(v) ? "OK" : "FAIL"); return v; });

    // ---- 데이터 (동시에 받는다) ----
    const D = {};
    const P = {
      world: getJson("world-map.json?v=iso2", 6000).then((w) => { D.world = w; buildLand(); }),
      geo: track("GIS layer  iraq-map", getJson("iraq-map.json", 5000), (g) => g).then((g) => (D.geo = g)),
      data: track("Site record  data.json", getJson("data.json"), (d) => d).then((d) => { const s0 = d && d.site && d.site.lastIncidentDate; D.free = s0 ? Math.max(0, Math.floor((Date.now() - new Date(s0 + "T00:00:00")) / 864e5)) : null; }),
      wx: track("Weather  Open-Meteo", getJson(`https://api.open-meteo.com/v1/forecast?latitude=${LAT}&longitude=${LON}&current=temperature_2m,apparent_temperature,wind_speed_10m,wind_direction_10m&wind_speed_unit=ms&timezone=Asia%2FBaghdad`, 3500), (w) => w && w.current)
        .then((w) => { D.wx = w && w.current ? w.current : null; }),
      fires: track("Fire  NASA FIRMS", getJson("fires.json"), (f) => f && f.fires).then((f) => { D.fires = (f && f.fires) || []; D.fireNew = D.fires.filter((x) => !x.persistent && x.hoursAgo <= 24 && x.distanceKm <= FIRE_KM).length; }),
      planes: track("Air  OpenSky ADS-B", getJson("planes.json"), (p) => p && p.planes).then((p) => { D.planes = ((p && p.planes) || []).filter((x) => x.lat != null); }),
      ships: track("Sea  AIS stream", getJson("ships.json"), (s) => s).then((s) => { D.ships = s ? (s.liveCount != null ? s.liveCount : s.count) : null; }),
      news: getJson("iraq-issues.json").then((n) => { D.news = ((n && n.items) || []).slice(0, 8).map((x) => x.titleKo || x.title).filter(Boolean); }),
    };
    (async () => {   // 위성 창 사진 (가장 최근 연도)
      for (let y = new Date().getFullYear(); y >= 2020; y--) {
        const ok = await new Promise((r) => { const im = new Image(); im.onload = () => r(im.src); im.onerror = () => r(null); im.src = `assets/sat-${y}.webp`; });
        if (ok) { $(".bt-feed-img").style.backgroundImage = `url('${ok}')`; return; }
      }
    })();

    // ---- 화면 크기 ----
    let W = 0, H = 0, dpr = 1;
    const size = () => { dpr = Math.min(2, window.devicePixelRatio || 1); W = el.clientWidth; H = el.clientHeight; [cv, gl, fx].forEach((c) => { c.width = W * dpr; c.height = H * dpr; }); };
    const wide = () => W > 820;
    const cx = () => (wide() ? W * 0.36 : W * 0.5), cy = () => (wide() ? H * 0.52 : H * 0.36);
    const stage = $(".bt-stage");
    const size2 = () => { size(); stage.style.transformOrigin = `${cx()}px ${cy()}px`; };
    size2(); window.addEventListener("resize", size2);
    const D2R = Math.PI / 180;

    /* ===== 1막: 점으로 된 홀로그램 지구본 → 이라크로 확대 ===== */
    const land = [];   // [lon, lat, iraq?]
    function buildLand() {
      const w = D.world; if (!w || !w.features) return;
      const polys = [];
      w.features.forEach((f) => {
        const iq = (f.properties || {}).iso === "IRQ", g = f.geometry; if (!g) return;
        const add = (rings) => { const r = rings[0]; let x0 = 999, x1 = -999, y0 = 999, y1 = -999; r.forEach((p) => { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }); polys.push({ r, x0, x1, y0, y1, iq }); };
        if (g.type === "Polygon") add(g.coordinates); else if (g.type === "MultiPolygon") g.coordinates.forEach(add);
      });
      const inside = (x, y, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
      for (let lat = -58; lat <= 78; lat += 1.6) {
        const st = 1.6 / Math.max(0.2, Math.cos(lat * D2R));
        for (let lon = -180; lon < 180; lon += st) {
          for (const p of polys) { if (lon < p.x0 || lon > p.x1 || lat < p.y0 || lat > p.y1) continue; if (inside(lon, lat, p.r)) { land.push([lon, lat, p.iq]); break; } }
        }
      }
    }
    let glK = 1, glOn = true;
    const g0 = performance.now();
    const drawGlobe = (now) => {
      const t = now - g0, p = ease(Math.min(1, t / 2300));
      const lam0 = -25 + (LON + 25) * p, phi0 = 8 + (LAT - 8) * p;
      const R = Math.min(W, H) * 0.34 * glK * (0.86 + 0.14 * Math.min(1, t / 900));
      const X = cx(), Y = cy(), sl = Math.sin(phi0 * D2R), cl = Math.cos(phi0 * D2R);
      const pr = (lon, lat) => { const f = lat * D2R, l = (lon - lam0) * D2R, cf = Math.cos(f); const cc = sl * Math.sin(f) + cl * cf * Math.cos(l); return [X + R * cf * Math.sin(l), Y - R * (cl * Math.sin(f) - sl * cf * Math.cos(l)), cc]; };
      gctx.setTransform(dpr, 0, 0, dpr, 0, 0); gctx.clearRect(0, 0, W, H);
      // 대기 빛
      const ag = gctx.createRadialGradient(X, Y, R * 0.9, X, Y, R * 1.25); ag.addColorStop(0, "rgba(60,180,255,.25)"); ag.addColorStop(1, "rgba(60,180,255,0)");
      gctx.fillStyle = ag; gctx.beginPath(); gctx.arc(X, Y, R * 1.25, 0, 7); gctx.fill();
      gctx.fillStyle = "rgba(4,18,30,.85)"; gctx.beginPath(); gctx.arc(X, Y, R, 0, 7); gctx.fill();
      gctx.strokeStyle = "rgba(110,200,255,.5)"; gctx.lineWidth = 1; gctx.stroke();
      // 경위선
      gctx.strokeStyle = "rgba(90,180,240,.16)";
      for (let lo = -180; lo < 180; lo += 30) { gctx.beginPath(); let pen = false; for (let la = -90; la <= 90; la += 4) { const q = pr(lo, la); if (q[2] > 0) { pen ? gctx.lineTo(q[0], q[1]) : gctx.moveTo(q[0], q[1]); pen = true; } else pen = false; } gctx.stroke(); }
      for (let la = -60; la <= 60; la += 30) { gctx.beginPath(); let pen = false; for (let lo = -180; lo <= 180; lo += 4) { const q = pr(lo, la); if (q[2] > 0) { pen ? gctx.lineTo(q[0], q[1]) : gctx.moveTo(q[0], q[1]); pen = true; } else pen = false; } gctx.stroke(); }
      // 육지 점
      const ds = Math.max(1.2, Math.min(3.2, R / 160));
      for (const L of land) {
        const q = pr(L[0], L[1]); if (q[2] <= 0.02) continue;
        if (q[0] < -5 || q[1] < -5 || q[0] > W + 5 || q[1] > H + 5) continue;
        gctx.fillStyle = L[2] ? `rgba(61,255,160,${0.55 + 0.45 * q[2]})` : `rgba(110,200,255,${0.18 + 0.6 * q[2]})`;
        gctx.fillRect(q[0] - ds / 2, q[1] - ds / 2, ds, ds);
      }
      if (!land.length) { for (let la = -80; la <= 80; la += 8) for (let lo = -180; lo < 180; lo += 8) { const q = pr(lo, la); if (q[2] > 0) { gctx.fillStyle = `rgba(110,200,255,${0.12 + 0.4 * q[2]})`; gctx.fillRect(q[0] - 1, q[1] - 1, 2, 2); } } }
      // 위성 궤도 + 업링크
      if (glK < 1.5) {
        const th = t / 900, rx = R * 1.45, ry = R * 0.42, rot = -0.35;
        gctx.save(); gctx.translate(X, Y); gctx.rotate(rot);
        gctx.strokeStyle = "rgba(255,214,102,.45)"; gctx.setLineDash([4, 6]); gctx.beginPath(); gctx.ellipse(0, 0, rx, ry, 0, 0, 7); gctx.stroke(); gctx.setLineDash([]);
        const satX = Math.cos(th) * rx, satY = Math.sin(th) * ry;
        gctx.restore();
        const sx = X + satX * Math.cos(rot) - satY * Math.sin(rot), sy = Y + satX * Math.sin(rot) + satY * Math.cos(rot);
        gctx.fillStyle = "#ffd666"; gctx.beginPath(); gctx.moveTo(sx, sy - 5); gctx.lineTo(sx + 5, sy); gctx.lineTo(sx, sy + 5); gctx.lineTo(sx - 5, sy); gctx.fill();
        gctx.fillRect(sx - 12, sy - 1, 6, 2); gctx.fillRect(sx + 6, sy - 1, 6, 2);
        gctx.font = "600 10px 'JetBrains Mono',monospace"; gctx.fillText("NOAA-20 · VIIRS", sx + 14, sy - 6);
        if (t > 1100) {   // 업링크 빔: 위성 ↔ 현장, 데이터 알갱이가 오간다
          const s = pr(LON, LAT);
          gctx.strokeStyle = "rgba(255,214,102,.55)"; gctx.lineWidth = 1.2; gctx.beginPath(); gctx.moveTo(sx, sy); gctx.lineTo(s[0], s[1]); gctx.stroke();
          for (let k = 0; k < 4; k++) { const u = ((t / 600 + k / 4) % 1); gctx.fillStyle = "#fff1c2"; gctx.fillRect(sx + (s[0] - sx) * u - 1.5, sy + (s[1] - sy) * u - 1.5, 3, 3); }
        }
      }
      // 현장 표시
      const s = pr(LON, LAT);
      if (s[2] > 0) { const pu = (now / 700) % 1; gctx.strokeStyle = `rgba(61,255,160,${1 - pu})`; gctx.lineWidth = 2; gctx.beginPath(); gctx.arc(s[0], s[1], 4 + pu * 18, 0, 7); gctx.stroke(); gctx.fillStyle = "#3dffa0"; gctx.beginPath(); gctx.arc(s[0], s[1], 3, 0, 7); gctx.fill(); }
      return R;
    };

    /* ===== 2막: 레이더 지도 ===== */
    const cam = { lon: 44.0, lat: 33.0, k: 0 };   // k = 화면 px / 경도 1도
    const camFrom = () => ({ lon: 44.0, lat: 33.0, k: Math.min(W * 0.62, H * 1.1) / 13 });
    const camTo = () => ({ lon: LON, lat: LAT, k: Math.min(W, H) * 1.9 });
    let mapOn = false, zoomT0 = 0, zoomDur = 3400, zooming = false, showFires = false, showPlanes = false, locked = false, revealR = -1;
    const proj = (lon, lat) => [cx() + (lon - cam.lon) * cam.k * Math.cos(cam.lat * D2R), cy() - (lat - cam.lat) * cam.k];
    const kmPx = () => cam.k / 111;
    const line = (pts) => pts.forEach((p, i) => { const [x, y] = proj(p[0], p[1]); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
    const drawGeom = (g) => { if (!g) return; if (g.type === "Polygon") g.coordinates.forEach(line); else if (g.type === "MultiPolygon") g.coordinates.forEach((pp) => pp.forEach(line)); else if (g.type === "LineString") line(g.coordinates); else if (g.type === "MultiLineString") g.coordinates.forEach(line); };
    const CITIES = [["바그다드", 44.366, 33.315, 1], ["바스라", 47.78, 30.51], ["모술", 43.13, 36.34], ["에르빌", 44.01, 36.19], ["키르쿠크", 44.39, 35.47], ["나자프", 44.33, 32.0], ["카르발라", 44.02, 32.62], ["라마디", 43.3, 33.42], ["쿠트", 45.82, 32.5], ["사마라", 43.87, 34.2]];
    const glow = {};
    const norm = (a) => ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    let ang = -Math.PI / 2, last = performance.now();
    const beams = [];   // 데이터 링크 빔 {from:el, t0}
    const siteScreen = () => { const r = $(".bt-lock").getBoundingClientRect(), b = el.getBoundingClientRect(); return [r.left - b.left, r.top - b.top]; };
    const drawMap = (now, dt, prev) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      const [sx, sy] = proj(LON, LAT), kp = kmPx();
      // 육각 점 격자: 레이더 선 근처는 밝게 (물결)
      const HX = 24, HY = HX * 0.866;
      for (let r = 0, y = 0; y < H + HY; r++, y += HY) {
        for (let x = (r % 2) * HX / 2; x < W + HX; x += HX) {
          let a = norm(Math.atan2(y - sy, x - sx) - ang); a = 2 * Math.PI - a;   // 레이더 선 뒤쪽 거리
          const b = a < 1.2 ? (1 - a / 1.2) : 0;
          ctx.fillStyle = b ? `rgba(61,255,160,${0.08 + 0.5 * b})` : "rgba(90,170,230,.09)";
          ctx.fillRect(x - 1, y - 1, b ? 2.2 : 1.6, b ? 2.2 : 1.6);
        }
      }
      const g = D.geo;
      if (g) {
        ctx.lineWidth = 1; ctx.strokeStyle = "rgba(90,150,200,.2)";
        (g.countries || []).forEach((f) => { ctx.beginPath(); drawGeom(f.geometry); ctx.stroke(); });
        (g.governorates || []).forEach((f) => {
          const bag = /Baghdad/i.test((f.properties || {}).en || "");
          ctx.fillStyle = bag ? "rgba(61,255,160,.07)" : "rgba(40,120,180,.06)"; ctx.strokeStyle = bag ? "rgba(61,255,160,.5)" : "rgba(110,200,255,.45)"; ctx.lineWidth = bag ? 1.6 : 1.1;
          ctx.beginPath(); drawGeom(f.geometry); ctx.fill(); ctx.stroke();
        });
        ctx.strokeStyle = "rgba(70,170,255,.6)"; ctx.lineWidth = 1.8;
        (g.rivers || []).forEach((f) => { ctx.beginPath(); drawGeom(f.geometry); ctx.stroke(); });
        if (cam.k < 300) {
          ctx.fillStyle = "rgba(150,205,240,.45)"; ctx.font = "600 11px 'Noto Sans KR',sans-serif"; ctx.textAlign = "center";
          (g.governorates || []).forEach((f) => { const p = f.properties || {}; if (p.labelLon) { const [x, y] = proj(p.labelLon, p.labelLat); ctx.fillText(p.ko || p.en, x, y + 14); } });
        }
      }
      ctx.textAlign = "left";
      CITIES.forEach((c) => { if (!c[3] && cam.k > 400) return; const [x, y] = proj(c[1], c[2]); ctx.fillStyle = "rgba(220,240,255,.85)"; ctx.beginPath(); ctx.arc(x, y, c[3] ? 3 : 2, 0, 7); ctx.fill(); ctx.font = (c[3] ? "700 12px" : "500 10.5px") + " 'Noto Sans KR',sans-serif"; ctx.fillText(c[0] + (c[3] ? " BAGHDAD" : ""), x + 6, y - 5); });
      ctx.font = "10px 'JetBrains Mono',monospace";
      [5, 10, 25, 50].forEach((km) => { const r = km * kp; if (r < 14 || r > Math.max(W, H)) return; ctx.strokeStyle = km === FIRE_KM ? "rgba(255,120,90,.5)" : "rgba(110,200,255,.26)"; ctx.setLineDash(km === FIRE_KM ? [5, 4] : []); ctx.beginPath(); ctx.arc(sx, sy, r, 0, 7); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = km === FIRE_KM ? "rgba(255,150,120,.8)" : "rgba(140,210,250,.6)"; ctx.fillText(km + " km" + (km === FIRE_KM ? " · FIRE ALERT" : ""), sx + r * 0.71 + 4, sy - r * 0.71 - 2); });
      const RB = 25 * kp;
      if (RB > 60 && RB < Math.max(W, H)) {
        ctx.strokeStyle = "rgba(110,200,255,.45)"; ctx.fillStyle = "rgba(150,215,250,.75)"; ctx.textAlign = "center";
        for (let d = 0; d < 360; d += 10) {
          const a = (d - 90) * D2R, l = d % 30 ? 5 : 10;
          ctx.beginPath(); ctx.moveTo(sx + Math.cos(a) * RB, sy + Math.sin(a) * RB); ctx.lineTo(sx + Math.cos(a) * (RB + l), sy + Math.sin(a) * (RB + l)); ctx.stroke();
          if (d % 30 === 0) ctx.fillText(d === 0 ? "N" : d === 90 ? "E" : d === 180 ? "S" : d === 270 ? "W" : String(d).padStart(3, "0"), sx + Math.cos(a) * (RB + 20), sy + Math.sin(a) * (RB + 20) + 4);
        }
        ctx.textAlign = "left";
      }
      const R = Math.max(W, H) * 0.9;
      if (ctx.createConicGradient) {
        const grd = ctx.createConicGradient(ang - 1.1, sx, sy);
        grd.addColorStop(0, "rgba(61,255,160,0)"); grd.addColorStop(0.17, "rgba(61,255,160,.17)"); grd.addColorStop(0.175, "rgba(61,255,160,0)");
        ctx.fillStyle = grd; ctx.beginPath(); ctx.arc(sx, sy, R, 0, 7); ctx.fill();
      }
      ctx.strokeStyle = "rgba(61,255,160,.85)"; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + Math.cos(ang) * R, sy + Math.sin(ang) * R); ctx.stroke();
      const swept = (x, y) => { const a = norm(Math.atan2(y - sy, x - sx)), p0 = norm(prev), p1 = norm(ang); return p0 <= p1 ? a >= p0 && a <= p1 : a >= p0 || a <= p1; };
      const blip = (id, x, y) => { if (swept(x, y)) glow[id] = 1; else glow[id] = Math.max(0.12, (glow[id] || 0.12) - dt / 2600); return glow[id]; };
      const onScr = (x, y) => x > -10 && y > -10 && x < W + 10 && y < H + 10;
      if (showFires && D.fires) D.fires.forEach((f, i) => {
        const [x, y] = proj(f.lon, f.lat); if (!onScr(x, y)) return;
        const a = blip("f" + i, x, y), hot = !f.persistent && f.hoursAgo <= 24;
        ctx.fillStyle = `rgba(255,${hot ? 80 : 150},60,${a})`; ctx.shadowColor = "rgba(255,90,60,.9)"; ctx.shadowBlur = a > 0.6 ? 10 : 0;
        ctx.beginPath(); ctx.arc(x, y, hot ? 3.4 : 2, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
        if (a > 0.9) { ctx.strokeStyle = `rgba(255,120,80,${a - 0.5})`; ctx.strokeRect(x - 7, y - 7, 14, 14); }
      });
      if (showPlanes && D.planes) {
        const mv = (now - (D.planeT || now)) / 1000;
        const pos = D.planes.map((p) => { const hd = (p.heading || 0) * D2R, d = (((p.speed || 200) * mv) / 111000) * 30; return { p, hd, lon: p.lon + (Math.sin(hd) * d) / Math.cos(p.lat * D2R), lat: p.lat + Math.cos(hd) * d }; });
        pos.forEach((q, i) => {
          const [x, y] = proj(q.lon, q.lat); if (!onScr(x, y)) return;
          const a = blip("p" + i, x, y);
          ctx.strokeStyle = `rgba(200,235,255,${a * 0.5})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - Math.sin(q.hd) * 10, y + Math.cos(q.hd) * 10); ctx.stroke();
          ctx.fillStyle = `rgba(235,248,255,${a})`; ctx.fillRect(x - 1.6, y - 1.6, 3.2, 3.2);
        });
        if (!D.near) D.near = pos.map((q, i) => ({ i, d: Math.hypot(q.p.lon - LON, q.p.lat - LAT) })).sort((a, b) => a.d - b.d).slice(0, 3).map((x) => x.i);
        ctx.font = "600 10px 'JetBrains Mono',monospace";
        D.near.forEach((i) => {
          const q = pos[i]; const [x, y] = proj(q.lon, q.lat); if (!onScr(x, y)) return;
          ctx.strokeStyle = "rgba(200,235,255,.5)"; ctx.beginPath(); ctx.moveTo(x + 3, y - 3); ctx.lineTo(x + 14, y - 14); ctx.lineTo(x + 70, y - 14); ctx.stroke();
          ctx.fillStyle = "rgba(225,245,255,.92)"; ctx.fillText(`${(q.p.callsign || q.p.icao24 || "").trim()}  FL${Math.round(((q.p.altitude || 0) * 3.281) / 100)}`, x + 16, y - 17);
        });
      }
      if (locked && D.wx && D.wx.wind_direction_10m != null) {
        const a = (D.wx.wind_direction_10m + 90) * D2R, L = 46;
        const ax = sx + Math.cos(a) * 22, ay = sy + Math.sin(a) * 22, bx = ax + Math.cos(a) * L, by = ay + Math.sin(a) * L;
        ctx.strokeStyle = "rgba(255,214,102,.9)"; ctx.fillStyle = "rgba(255,214,102,.9)"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(bx + Math.cos(a) * 8, by + Math.sin(a) * 8); ctx.lineTo(bx + Math.cos(a + 2.5) * 8, by + Math.sin(a + 2.5) * 8); ctx.lineTo(bx + Math.cos(a - 2.5) * 8, by + Math.sin(a - 2.5) * 8); ctx.fill();
        ctx.font = "700 10.5px 'JetBrains Mono',monospace"; ctx.fillText(`WIND ${D.wx.wind_speed_10m.toFixed(1)} m/s`, bx + 10, by + 4);
      }
      const pulse = (now / 900) % 1;
      ctx.strokeStyle = `rgba(61,255,160,${1 - pulse})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(sx, sy, 6 + pulse * 26, 0, 7); ctx.stroke();
      ctx.fillStyle = "#3dffa0"; ctx.beginPath(); ctx.arc(sx, sy, 4.5, 0, 7); ctx.fill();
      ctx.fillStyle = "#e9fff4"; ctx.font = "800 13px 'Noto Sans KR',sans-serif";
      const windRight = locked && D.wx && D.wx.wind_direction_10m != null && Math.cos((D.wx.wind_direction_10m + 90) * D2R) > 0;
      if (windRight) { ctx.textAlign = "right"; ctx.fillText("비스마야 현장 BISMAYAH", sx - 14, sy + 26); ctx.textAlign = "left"; } else ctx.fillText("비스마야 현장 BISMAYAH", sx + 14, sy + 26);
      const lk = $(".bt-lock"); lk.style.left = sx + "px"; lk.style.top = sy + "px";
      $(".bt-coord").textContent = `LAT ${cam.lat.toFixed(4)}°N  LON ${cam.lon.toFixed(4)}°E  ·  RANGE ${Math.round(W / 2 / kp)} km  ·  SCALE 1:${Math.round((111000 / cam.k) * 3780).toLocaleString("en-US")}`;
    };
    // 데이터 링크 빔 (상태판 줄 → 현장): 기울어진 지도 위에서도 맞도록 화면 좌표로 그린다
    const drawFx = (now) => {
      fctx.setTransform(dpr, 0, 0, dpr, 0, 0); fctx.clearRect(0, 0, W, H);
      if (!beams.length || !mapOn) return;
      const [tx, ty] = siteScreen(), b0 = el.getBoundingClientRect();
      for (let i = beams.length - 1; i >= 0; i--) {
        const bm = beams[i], u = (now - bm.t0) / 1400; if (u > 1) { beams.splice(i, 1); continue; }
        const r = bm.from.getBoundingClientRect(), fx0 = r.left - b0.left - 6, fy0 = r.top - b0.top + r.height / 2;
        const mx = (fx0 + tx) / 2, my = Math.min(fy0, ty) - 60;
        const al = u < 0.2 ? u / 0.2 : 1 - (u - 0.2) / 0.8;
        fctx.strokeStyle = `rgba(88,200,255,${0.55 * al})`; fctx.lineWidth = 1.2; fctx.setLineDash([3, 5]); fctx.lineDashOffset = -now / 30;
        fctx.beginPath(); fctx.moveTo(fx0, fy0); fctx.quadraticCurveTo(mx, my, tx, ty); fctx.stroke(); fctx.setLineDash([]);
        for (let k = 0; k < 3; k++) {
          const v = Math.min(1, u * 1.6 - k * 0.12); if (v < 0) continue;
          const px = (1 - v) * (1 - v) * fx0 + 2 * (1 - v) * v * mx + v * v * tx, py = (1 - v) * (1 - v) * fy0 + 2 * (1 - v) * v * my + v * v * ty;
          fctx.fillStyle = `rgba(200,245,255,${al})`; fctx.beginPath(); fctx.arc(px, py, 2.4, 0, 7); fctx.fill();
        }
        fctx.fillStyle = `rgba(88,200,255,${al})`; fctx.beginPath(); fctx.arc(fx0, fy0, 3, 0, 7); fctx.fill();
      }
    };
    let glZoomT0 = 0;
    const frame = (now) => {
      if (stop) return;
      const dt = Math.min(50, now - last); last = now;
      const prev = ang; ang += dt * 0.0024;
      // 지구본 → 지도 확대 (지구본 1도의 크기가 지도 첫 화면과 같아질 때 넘긴다)
      if (glOn) {
        if (glZoomT0) { const u = Math.min(1, (now - glZoomT0) / 1000); glK = Math.exp(Math.log(1) + u * u * Math.log(14)); }
        const R = drawGlobe(now);
        if (glZoomT0 && (R * D2R >= camFrom().k || now - glZoomT0 > 1100)) { glOn = false; mapOn = true; gl.classList.add("off"); cv.classList.add("on"); }
      }
      if (mapOn) {
        if (zooming) {
          const a = camFrom(), b = camTo(), p = ease(Math.min(1, (now - zoomT0) / zoomDur));
          cam.k = Math.exp(Math.log(a.k) + (Math.log(b.k) - Math.log(a.k)) * p);
          cam.lon = a.lon + (b.lon - a.lon) * p; cam.lat = a.lat + (b.lat - a.lat) * p;
        } else { const a = camFrom(); cam.lon = a.lon; cam.lat = a.lat; cam.k = a.k; }
        drawMap(now, dt, prev);
      }
      drawFx(now);
      if (locked) { const [x, y] = siteScreen(), lt = $(".bt-locktxt"); lt.style.left = x + 40 + "px"; lt.style.top = y - 62 + "px"; }
      if (revealR >= 0) {
        const [sx, sy] = siteScreen();
        revealR += (dt * Math.max(W, H)) / 900;
        const m = `radial-gradient(circle at ${sx}px ${sy}px, transparent ${revealR}px, #000 ${revealR + 2}px)`;
        el.style.webkitMaskImage = m; el.style.maskImage = m;
        fctx.strokeStyle = "rgba(61,255,160,.9)"; fctx.lineWidth = 3; fctx.beginPath(); fctx.arc(sx, sy, revealR + 1, 0, 7); fctx.stroke();
        if (revealR > Math.hypot(W, H)) { revealR = -1; done(); return; }
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);

    // ---- 상태 줄 ----
    const lines = $(".bt-lines");
    const type = (node, text, ms) => { let i = 0; const iv = setInterval(() => { node.textContent = text.slice(0, ++i); if (i >= text.length || stop) clearInterval(iv); }, ms || 24); timers.push(iv); };
    const count = (node, to, ms) => { const s = performance.now(); const st = (n) => { const p = Math.min(1, (n - s) / ms), v = to * (1 - Math.pow(1 - p, 4)); node.textContent = Math.round(v).toLocaleString("en-US"); if (p < 1 && !stop) requestAnimationFrame(st); }; requestAnimationFrame(st); };
    const addLine = (ko, en) => { const d = document.createElement("div"); d.className = "bt-ln"; d.innerHTML = `<span class="k">${esc(ko)}<small>${esc(en)}</small></span><span class="v"><i class="bt-bar"></i></span><span class="s">SCAN</span>`; lines.appendChild(d); requestAnimationFrame(() => d.classList.add("on")); return d; };
    const setLine = (d, html, st, cls) => { d.querySelector(".v").innerHTML = html; const s = d.querySelector(".s"); s.textContent = st; s.className = "s " + (cls || "ok"); d.classList.add("set"); beams.push({ from: d, t0: performance.now() }); };
    const after = (pr, fn, min) => Promise.all([pr, new Promise((r) => setTimeout(r, min || 550))]).then(() => !stop && fn()).catch(() => {});
    const num = (d, n, unit, st) => { setLine(d, `<span>0</span><small>${unit}</small>`, st || "ONLINE"); count(d.querySelector(".v span"), n, 1100); };
    // HSE 위험지수 (참고용 자동 계산: 체감온도 · 바람 · 현장 근처 화재)
    const risk = () => {
      const w = D.wx || {}, T = w.apparent_temperature != null ? w.apparent_temperature : w.temperature_2m;
      const heat = T == null ? 0 : Math.max(0, Math.min(45, (T - 28) * 3)), wind = w.wind_speed_10m == null ? 0 : Math.max(0, Math.min(30, (w.wind_speed_10m - 6) * 4)), fire = Math.min(30, (D.fireNew || 0) * 15);
      return Math.round(Math.min(100, heat + wind + fire));
    };
    const gauge = (v) => { const c = v >= 60 ? "#ff6b5b" : v >= 30 ? "#ffb340" : "#3dffa0", L = 2 * Math.PI * 13; return `<svg class="bt-gauge" viewBox="0 0 34 34"><circle cx="17" cy="17" r="13" stroke="rgba(110,190,240,.2)"/><circle class="gv" cx="17" cy="17" r="13" stroke="${c}" stroke-dasharray="${L}" stroke-dashoffset="${L}" style="--to:${L * (1 - Math.max(0.03, v / 100))}"/></svg>`; };

    const G = 2500;   // 지구본 장면 길이 — 지도 장면은 이만큼 늦게 시작
    gl.classList.add("on");
    at(80, () => { const u = $(".bt-uplink"); u.innerHTML = `<b>▸ ESTABLISHING SATELLITE UPLINK</b><span>GEO-SYNC · NOAA-20 / VIIRS · OPENSKY · AIS</span>`; u.classList.add("on"); });
    at(1300, () => { $(".bt-uplink").classList.add("ok"); $(".bt-uplink b").textContent = "▸ UPLINK ESTABLISHED"; });
    at(G - 900, () => { glZoomT0 = performance.now(); $(".bt-uplink").classList.add("out"); });
    at(G, () => { box.classList.add("pon"); type($(".bt-ttl"), "▸ SYSTEM BOOT · HSE MONITORING NETWORK"); });
    at(G + 250, () => { zoomT0 = performance.now(); zooming = true; const d = addLine("현장 위치 확인", "LOCATE"); at(1900, () => setLine(d, `${LAT.toFixed(3)}°N <small>${LON.toFixed(3)}°E</small>`, "LOCKED")); });
    at(G + 900, () => { const d = addLine("무재해", "ZERO-INCIDENT"); after(P.data, () => (D.free == null ? setLine(d, "—", "N/A", "idle") : num(d, D.free, "일 days"))); });
    at(G + 1600, () => { const d = addLine("착공 후", "CONSTRUCTION"); after(Promise.resolve(), () => { setLine(d, `<small>D+</small><span>0</span>`, "ONLINE"); count(d.querySelector(".v span"), days, 1100); }); });
    at(G + 2300, () => { const d = addLine("현장 날씨", "WEATHER"); after(P.wx, () => { if (!D.wx) return setLine(d, "—", "NO DATA", "idle"); const w = D.wx.wind_speed_10m; setLine(d, `${Math.round(D.wx.temperature_2m)}<small>℃</small> · ${w.toFixed(1)}<small>m/s</small>`, w >= 10 ? "WIND" : "ONLINE", w >= 10 ? "warn" : "ok"); }); });
    at(G + 3000, () => { showFires = true; const d = addLine(`화재 감시 (${FIRE_KM} km · 24 h)`, "FIRE WATCH"); after(P.fires, () => setLine(d, `${D.fireNew || 0}<small>건</small>`, D.fireNew ? "ALERT" : "CLEAR", D.fireNew ? "warn" : "ok")); });
    at(G + 3700, () => { locked = true; box.classList.add("locked"); });
    at(G + 4000, () => { box.classList.add("feed-on", "tilt"); });
    at(G + 3900, () => { D.planeT = performance.now(); showPlanes = true; const d = addLine("중동 상공 항공기", "AIR TRAFFIC"); after(P.planes, () => (D.planes.length ? num(d, D.planes.length, "대", "TRACKING") : setLine(d, "—", "STANDBY", "idle"))); });
    at(G + 4600, () => { const d = addLine("걸프만 선박", "MARITIME"); after(P.ships, () => setLine(d, D.ships ? `${D.ships}<small>척</small>` : "—", D.ships ? "TRACKING" : "STANDBY", D.ships ? "ok" : "idle")); });
    at(G + 5100, () => { const d = addLine("HSE 위험지수 (참고)", "RISK INDEX"); after(Promise.all([P.wx, P.fires]), () => { const v = risk(); setLine(d, `${gauge(v)}<span>${v}</span><small>/100</small>`, v >= 60 ? "HIGH" : v >= 30 ? "MODERATE" : "LOW", v >= 60 ? "warn" : v >= 30 ? "warn" : "ok"); }, 700); });
    at(G + 1500, () => P.news.then(() => { if (stop || !D.news || !D.news.length) return; const t = $(".bt-tick"); t.querySelector("span").textContent = D.news.join("   ·   "); t.classList.add("on"); }));
    at(G + 7000, () => {
      const alert = (D.fireNew || 0) > 0 || (D.wx && D.wx.wind_speed_10m >= 10);
      const g = $(".bt-green");
      if (alert) { g.classList.add("warn"); const b = g.querySelector("b"); b.textContent = "SYSTEMS ONLINE"; b.dataset.text = "SYSTEMS ONLINE"; g.querySelector("span").textContent = (D.fireNew ? `현장 ${FIRE_KM} km 안 화재 ${D.fireNew}건 · ` : "") + (D.wx && D.wx.wind_speed_10m >= 10 ? "강풍 주의 · " : "") + "상황실에서 확인하세요"; }
      box.classList.remove("tilt"); el.classList.add("fin"); g.classList.add("on");
    });
    at(G + 9100, () => { el.classList.add("reveal"); revealR = 0; });
    at(G + 12500, done);   // 만일을 위해
  };

  /* ---------------- 2) 화면 조립 ---------------- */
  window.hseBuildIntro = function (el, done, timers) {
    el.classList.add("asm-mode");
    const at = (ms, fn) => timers.push(setTimeout(fn, ms));
    const vis = (n) => { const r = n.getBoundingClientRect(); return r.width > 30 && r.height > 20 && r.bottom > 0 && r.top < innerHeight * 1.05; };
    const tb = document.querySelector(".tab-bar"), cal = document.getElementById("holidayPanel");
    const tabKids = tb ? [...tb.children].filter((c) => !(cal && c.contains(cal))) : [];
    const pick = [document.querySelector(".topbar")].concat(tabKids, [document.getElementById("holidayPanel")], [...document.querySelectorAll(".view.active .panel")]).filter((n) => n && vis(n));
    const targets = pick.map((n) => ({ n, r: n.getBoundingClientRect() })).sort((a, b) => (Math.abs(a.r.top - b.r.top) > 30 ? a.r.top - b.r.top : a.r.left - b.r.left));
    const grid = document.createElement("div"); grid.className = "asm-grid";
    document.body.classList.add("asm-on");
    targets.forEach((t) => { t.n.classList.add("asm-t"); const cs = getComputedStyle(t.n); if (cs.position === "static") { t.n.style.position = "relative"; t.pos = true; } if (cs.zIndex === "auto" || Number(cs.zIndex) < 3) { t.z = t.n.style.zIndex; t.n.style.zIndex = 3; t.zs = true; } });
    const cleanup = () => { if (grid.parentNode) { grid.classList.add("fade"); setTimeout(() => grid.remove(), 1300); } document.body.classList.remove("asm-on"); targets.forEach((t) => { t.n.classList.remove("asm-t", "asm-in"); if (t.pos) t.n.style.position = ""; if (t.zs) t.n.style.zIndex = t.z || ""; }); };
    el.__onDone = cleanup;
    const NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg"); svg.setAttribute("class", "asm-svg");
    const scan = document.createElement("div"); scan.className = "asm-scan";
    const hud = document.createElement("div"); hud.className = "asm-hud"; hud.innerHTML = "ASSEMBLING <b>0</b> / " + targets.length;
    document.body.appendChild(grid); el.append(svg, scan, hud);
    const label = (n, i) => {
      const a = n.getAttribute("aria-label") || (n.querySelector("h2,h3,.panel-title") || {}).textContent || (n.classList.contains("topbar") ? "상황실 상단" : n.parentElement && n.parentElement.classList.contains("tab-bar") ? "메뉴" : n.id === "holidayPanel" ? "달력 · 일정" : "패널");
      return String(i + 1).padStart(2, "0") + " · " + String(a).trim().replace(/\s+/g, " ").slice(0, 22);
    };
    at(60, () => grid.classList.add("on"));
    const T0 = 500, GAP = Math.max(220, Math.min(420, 4200 / Math.max(1, targets.length)));
    targets.forEach((t, i) => {
      const r = t.r, per = 2 * (r.width + r.height);
      at(T0 + i * GAP, () => {
        const rc = document.createElementNS(NS, "rect");
        rc.setAttribute("x", r.left + 0.5); rc.setAttribute("y", r.top + 0.5); rc.setAttribute("width", r.width - 1); rc.setAttribute("height", r.height - 1); rc.setAttribute("rx", 8);
        rc.style.strokeDasharray = per; rc.style.strokeDashoffset = per; rc.style.transition = "stroke-dashoffset .7s cubic-bezier(.6,0,.2,1), opacity .6s ease";
        const tx = document.createElementNS(NS, "text"); tx.setAttribute("x", r.left + 10); tx.setAttribute("y", Math.max(14, r.top - 6)); tx.textContent = label(t.n, i);
        // 가로·세로 치수선 느낌
        const ln = document.createElementNS(NS, "line"); ln.setAttribute("x1", r.left); ln.setAttribute("x2", r.right); ln.setAttribute("y1", r.bottom + 6); ln.setAttribute("y2", r.bottom + 6); ln.style.opacity = 0; ln.style.transition = "opacity .4s";
        svg.append(rc, tx, ln);
        requestAnimationFrame(() => { rc.style.strokeDashoffset = 0; ln.style.opacity = 0.4; });
        at(560, () => { t.n.classList.add("asm-in"); hud.querySelector("b").textContent = i + 1; });
        at(1300, () => { rc.classList.add("done"); tx.classList.add("done"); ln.style.opacity = 0; });
      });
    });
    const end = T0 + targets.length * GAP + 700;
    at(end - 400, () => { grid.classList.add("fade"); scan.classList.add("go"); });
    at(end + 300, () => { hud.classList.add("ok"); hud.innerHTML = "● SYSTEM READY · 비스마야 안전보건환경 상황실"; });
    at(end + 1700, () => { done(); setTimeout(cleanup, 50); });
  };

  /* ---------------- 3) 공항 출발 안내판 (스플릿 플랩) ---------------- */
  window.hseBoardIntro = function (el, done, timers) {
    el.classList.add("board-mode");
    const at = (ms, fn) => timers.push(setTimeout(fn, ms));
    let stop = false;
    const ivs = [];
    el.__onDone = () => { stop = true; ivs.forEach(clearInterval); };
    const CH = " ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789:+-./℃";
    const hhmm = (iso) => { try { return new Date(iso || Date.now()).toLocaleTimeString("en-GB", { timeZone: "Asia/Baghdad", hour: "2-digit", minute: "2-digit", hour12: false }); } catch (e) { return "--:--"; } };
    const pad = (s, n, right) => { s = String(s).toUpperCase(); return s.length >= n ? s.slice(0, n) : right ? " ".repeat(n - s.length) + s : s + " ".repeat(n - s.length); };
    const cells = (n, cls) => `<span class="sf-w ${cls || ""}">${'<span class="sf"><b> </b></span>'.repeat(n)}</span>`;
    const COLS = [5, 16, 10, 9];   // 시각 · 항목 · 값 · 상태 (글자 수)
    const ROWS = [
      ["무재해", "ZERO INCIDENT"], ["착공 후", "CONSTRUCTION"], ["현장 날씨", "SITE WEATHER"], ["화재 감시 10 km · 24 h", "FIRE WATCH"],
      ["중동 상공 항공기", "AIR TRAFFIC"], ["걸프만 선박", "MARITIME"], ["비스마야 상황실", "SITUATION ROOM"],
    ];
    const box = document.createElement("div");
    box.className = "sf-root";
    box.innerHTML = `<div class="sf-board">
        <div class="sf-head"><div class="sf-title"><i class="sf-plane">✈</i><b>DEPARTURES</b><span>출발 · 오늘의 현장</span></div>
          <div class="sf-sub">BISMAYAH NEW CITY · HSE SITUATION ROOM</div><div class="sf-clock">${cells(5, "clk")}</div></div>
        <div class="sf-cols"><span>TIME<small>시각</small></span><span>DESTINATION<small>항목</small></span><span>INFO<small>현황</small></span><span>REMARKS<small>상태</small></span></div>
        <div class="sf-rows">${ROWS.map((r, i) => `<div class="sf-row" data-i="${i}">${cells(COLS[0], "c0")}<span class="sf-dest">${cells(COLS[1], "c1")}<small>${r[0]}</small></span>${cells(COLS[2], "c2")}${cells(COLS[3], "c3 st")}</div>`).join("")}</div>
        <div class="sf-foot"><span class="sf-msg">PLEASE STAND BY · 잠시만 기다려 주세요</span><span>BAGHDAD · AST (UTC+3)</span></div>
      </div><div class="sf-shut top"></div><div class="sf-shut bot"></div>`;
    el.appendChild(box);
    const $ = (s) => box.querySelector(s);

    // 한 칸을 목표 글자까지 착착 넘긴다
    const flipTo = (wrap, text, startDelay, color) => {
      const sp = [...wrap.querySelectorAll(".sf")];
      sp.forEach((c, k) => {
        const target = text[k] || " ";
        let n = target === " " ? 2 + (k % 3) : 6 + Math.floor(Math.random() * 9);
        at(startDelay + k * 45, () => {
          const iv = setInterval(() => {
            if (stop) return clearInterval(iv);
            const ch = --n <= 0 ? target : CH[Math.floor(Math.random() * CH.length)];
            const b = c.querySelector("b"); b.textContent = ch;
            c.classList.remove("f"); void c.offsetWidth; c.classList.add("f");
            if (n <= 0) { clearInterval(iv); if (color) c.dataset.c = color; }
          }, 62);
          ivs.push(iv);
        });
      });
    };
    // 시계
    const tick = () => { const t = hhmm(); [...$(".sf-w.clk").querySelectorAll(".sf b")].forEach((b, i) => { if (b.textContent !== t[i]) { b.textContent = t[i]; b.parentNode.classList.remove("f"); void b.offsetWidth; b.parentNode.classList.add("f"); } }); };
    at(200, () => flipTo($(".sf-w.clk"), hhmm(), 0));
    const ck = setInterval(() => !stop && tick(), 5000); ivs.push(ck);

    // ---- 실제 자료 ----
    const D = {};
    const P = Promise.all([
      getJson("data.json").then((d) => { const s0 = d && d.site && d.site.lastIncidentDate; D.free = s0 ? Math.max(0, Math.floor((Date.now() - new Date(s0 + "T00:00:00")) / 864e5)) : null; }),
      getJson(`https://api.open-meteo.com/v1/forecast?latitude=${LAT}&longitude=${LON}&current=temperature_2m,wind_speed_10m&wind_speed_unit=ms&timezone=Asia%2FBaghdad`, 3000).then((w) => { D.wx = w && w.current ? w.current : null; }),
      getJson("fires.json").then((f) => { D.fireT = f && f.generatedAt; D.fireNew = f && f.fires ? f.fires.filter((x) => !x.persistent && x.hoursAgo <= 24 && x.distanceKm <= FIRE_KM).length : null; }),
      getJson("planes.json").then((p) => { D.planeT = p && p.generatedAt; D.planes = p && p.planes ? p.planes.length : null; }),
      getJson("ships.json").then((s) => { D.shipT = s && s.generatedAt; D.ships = s ? (s.liveCount != null ? s.liveCount : s.count) : null; }),
    ]);
    const days = Math.floor((Date.now() - START) / 864e5);
    const rowData = () => {
      const now = hhmm(), w = D.wx;
      const windy = w && w.wind_speed_10m >= 10, hot = w && w.temperature_2m >= 46;
      return [
        [now, "ZERO INCIDENT", D.free == null ? "--" : String(D.free).padStart(4, "0") + " DAYS", "ON TIME", "g"],
        [now, "CONSTRUCTION", "D+" + days, "ON TIME", "g"],
        [now, "SITE WEATHER", w ? `${Math.round(w.temperature_2m)}℃ ${w.wind_speed_10m.toFixed(1)}M/S` : "NO DATA", windy ? "WIND" : hot ? "HEAT" : w ? "NORMAL" : "DELAYED", windy || hot ? "a" : w ? "g" : "a"],
        [hhmm(D.fireT), "FIRE WATCH", D.fireNew == null ? "--" : D.fireNew + " FIRE", D.fireNew ? "ALERT" : "CLEAR", D.fireNew ? "r" : "g"],
        [hhmm(D.planeT), "AIR TRAFFIC", D.planes == null ? "--" : D.planes + " A/C", D.planes ? "TRACKING" : "DELAYED", D.planes ? "g" : "a"],
        [hhmm(D.shipT), "MARITIME", D.ships ? D.ships + " SHIPS" : "--", D.ships ? "TRACKING" : "STANDBY", D.ships ? "g" : "w"],
        [now, "SITUATION ROOM", "BISMAYAH", "BOARDING", "y"],
      ];
    };
    // 장면: 안내판 등장 → 줄마다 차례로 넘김 → 마지막 줄 BOARDING 깜빡 → NOW OPEN → 위아래로 열림
    at(60, () => box.classList.add("on"));
    let rows;
    const R0 = 650, GAP = 380;
    P.then(() => !stop && (rows = rowData()));
    const fill = (i) => {
      const go = () => {
        if (stop) return;
        const r = rows[i], row = box.querySelector(`.sf-row[data-i="${i}"]`), ws = row.querySelectorAll(".sf-w");
        flipTo(ws[0], pad(r[0], COLS[0]), 0); flipTo(ws[1], pad(r[1], COLS[1]), 80); flipTo(ws[2], pad(r[2], COLS[2]), 160); flipTo(ws[3], pad(r[3], COLS[3]), 240, r[4]);
        row.classList.add("lit");
      };
      if (rows) go(); else Promise.race([P, new Promise((r) => setTimeout(r, 2500))]).then(() => { if (!rows) rows = rowData(); go(); });
    };
    ROWS.forEach((_, i) => at(R0 + i * GAP, () => fill(i)));
    const T_BOARD = R0 + ROWS.length * GAP + 1500;
    at(T_BOARD, () => { const last = box.querySelector(`.sf-row[data-i="${ROWS.length - 1}"]`); last.classList.add("blink"); $(".sf-msg").textContent = "NOW BOARDING · 상황실로 입장하세요"; $(".sf-msg").classList.add("go"); });
    at(T_BOARD + 1500, () => { const last = box.querySelector(`.sf-row[data-i="${ROWS.length - 1}"]`); last.classList.remove("blink"); flipTo(last.querySelectorAll(".sf-w")[3], pad("NOW OPEN", COLS[3]), 0, "g"); });
    at(T_BOARD + 2600, () => { box.classList.add("open"); });
    at(T_BOARD + 3500, done);
  };

  /* ---------------- ⚙ 설정 › 인트로 고르기 ---------------- */
  const OPTS = [["kinetic", "🔤 키네틱 타이포 (기본)"], ["boot", "🛰 관제 시스템 부팅 (레이더)"], ["board", "✈ 출발 안내판 (시험)"], ["drone", "🚁 드론 비행 (시험)"], ["crane", "🏗 타워크레인 (시험)"], ["sky", "🌅 지금 이 순간의 하늘 (시험)"], ["pledge", "✋ 오늘의 안전 다짐 (시험)"], ["off", "인트로 안 보기"]];   // 다른 인트로(위성·필름·조립)는 숨김 — 주소 ?intro= 로만 볼 수 있음
  const addMenu = () => {
    const menu = document.getElementById("setMenu"); if (!menu || menu.querySelector(".set-intro")) return;
    let cur = "kinetic"; try { const v = localStorage.getItem("hseIntroPick"); cur = OPTS.some((x) => x[0] === v) ? v : "kinetic"; } catch (e) {}
    const h = document.createElement("div"); h.className = "set-h"; h.textContent = "인트로";
    const row = document.createElement("div"); row.className = "set-intro";
    row.innerHTML = `<select aria-label="인트로 고르기">${OPTS.map((o) => `<option value="${o[0]}"${o[0] === cur ? " selected" : ""}>${o[1]}</option>`).join("")}</select><button type="button" class="set-item" style="width:auto;padding:6px 10px">▶ 지금 보기</button>`;
    const sel = row.querySelector("select");
    sel.addEventListener("change", () => { try { localStorage.setItem("hseIntroPick", sel.value); } catch (e) {} });
    sel.addEventListener("click", (e) => e.stopPropagation());
    row.querySelector("button").addEventListener("click", (e) => {
      e.stopPropagation();
      const v = sel.value === "off" ? "kinetic" : sel.value;
      const u = new URL(location.href); u.searchParams.set("intro", v); location.href = u.toString();
    });
    const first = menu.querySelector(".set-h:nth-of-type(2)");
    first ? (first.before(h), h.after(row)) : menu.append(h, row);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", addMenu); else addMenu();
})();
