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
  .hse-intro.boot-mode.reveal .bt-green, .hse-intro.boot-mode.reveal .bt-panel { opacity:0; transition:opacity .4s; }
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
    box.innerHTML = `<canvas class="bt-cv"></canvas><div class="bt-vig"></div><div class="bt-scan"></div><div class="bt-noise"></div>
      <div class="bt-hud"><i></i><i></i><i></i><i></i></div>
      <div class="bt-top"><span><b>BISMAYAH HSE</b> · SITUATION ROOM</span><span class="bt-clock"></span><span class="rec">LIVE</span></div>
      <div class="bt-log"></div>
      <div class="bt-coord"></div>
      <div class="bt-feed"><div class="bt-feed-img"></div><div class="bt-feed-ret"></div><div class="bt-feed-scan"></div>
        <div class="bt-feed-h"><span>● SAT FEED</span><span>BISMAYAH NEW CITY</span></div><div class="bt-feed-f"><span class="bt-feed-t"></span><span>EO · 0.5 m</span></div></div>
      <div class="bt-lock"><div class="bt-lock-b"><i></i><i></i><i></i><i></i></div><span>TARGET LOCKED · BISMAYAH NEW CITY</span></div>
      <div class="bt-panel"><div class="bt-ttl"></div><div class="bt-lines"></div></div>
      <div class="bt-tick"><b>INTEL</b><div class="bt-tick-in"><span></span></div></div>
      <div class="bt-green"><b>ALL SYSTEMS GREEN</b><span>비스마야 안전보건환경 상황실 · 오늘도 무사히</span></div>`;
    el.appendChild(box);
    const cv = box.querySelector(".bt-cv"), ctx = cv.getContext("2d");
    const $ = (s) => box.querySelector(s);
    const clock = () => { try { const t = new Date().toLocaleString("en-GB", { timeZone: "Asia/Baghdad", hour12: false }).replace(",", ""); $(".bt-clock").textContent = t + " AST"; $(".bt-feed-t").textContent = "REC " + t.slice(-8); } catch (e) {} };
    clock(); const ck = setInterval(clock, 1000);
    el.__onDone = () => { stop = true; clearInterval(ck); };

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
      geo: track("GIS layer  iraq-map", getJson("iraq-map.json", 5000), (g) => g).then((g) => (D.geo = g)),
      data: track("Site record  data.json", getJson("data.json"), (d) => d).then((d) => { const s0 = d && d.site && d.site.lastIncidentDate; D.free = s0 ? Math.max(0, Math.floor((Date.now() - new Date(s0 + "T00:00:00")) / 864e5)) : null; }),
      wx: track("Weather  Open-Meteo", getJson(`https://api.open-meteo.com/v1/forecast?latitude=${LAT}&longitude=${LON}&current=temperature_2m,wind_speed_10m,wind_direction_10m&wind_speed_unit=ms&timezone=Asia%2FBaghdad`, 3500), (w) => w && w.current)
        .then((w) => { D.wx = w && w.current ? w.current : null; }),
      fires: track("Fire  NASA FIRMS", getJson("fires.json"), (f) => f && f.fires).then((f) => { D.fires = (f && f.fires) || []; D.fireNew = D.fires.filter((x) => !x.persistent && x.hoursAgo <= 24 && x.distanceKm <= FIRE_KM).length; }),
      planes: track("Air  OpenSky ADS-B", getJson("planes.json"), (p) => p && p.planes).then((p) => { D.planes = ((p && p.planes) || []).filter((x) => x.lat != null); }),
      ships: track("Sea  AIS stream", getJson("ships.json"), (s) => s).then((s) => { D.ships = s ? (s.liveCount != null ? s.liveCount : s.count) : null; }),
      news: getJson("iraq-issues.json").then((n) => { D.news = ((n && n.items) || []).slice(0, 8).map((x) => x.titleKo || x.title).filter(Boolean); }),
    };
    // 위성 창 사진 (오늘 연도 → 없으면 가장 최근)
    (async () => {
      for (let y = new Date().getFullYear(); y >= 2020; y--) {
        const ok = await new Promise((r) => { const im = new Image(); im.onload = () => r(im.src); im.onerror = () => r(null); im.src = `assets/sat-${y}.webp`; });
        if (ok) { $(".bt-feed-img").style.backgroundImage = `url('${ok}')`; D.satYear = y; return; }
      }
    })();

    // ---- 지도 ----
    let W = 0, H = 0, dpr = 1;
    const size = () => { dpr = Math.min(2, window.devicePixelRatio || 1); W = el.clientWidth; H = el.clientHeight; cv.width = W * dpr; cv.height = H * dpr; };
    size(); window.addEventListener("resize", size);
    const wide = () => W > 820;
    const cam = { lon: 44.2, lat: 33.2, k: 0 };   // k = 화면 px / 경도 1도
    const camFrom = () => ({ lon: 44.0, lat: 33.0, k: Math.min(W * 0.62, H * 1.1) / 13 });   // 이라크 전체
    const camTo = () => ({ lon: LON, lat: LAT, k: Math.min(W, H) * 1.9 });                    // 비스마야 주변 (반경 약 30 km)
    let zoomT0 = 0, zoomDur = 3600, zooming = false, showFires = false, showPlanes = false, locked = false, revealR = -1;
    const cx = () => (wide() ? W * 0.36 : W * 0.5), cy = () => (wide() ? H * 0.52 : H * 0.36);
    const proj = (lon, lat) => [cx() + (lon - cam.lon) * cam.k * Math.cos((cam.lat * Math.PI) / 180), cy() - (lat - cam.lat) * cam.k];
    const kmPx = () => cam.k / 111;
    const line = (pts) => pts.forEach((p, i) => { const [x, y] = proj(p[0], p[1]); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
    const drawGeom = (g) => {
      if (!g) return;
      if (g.type === "Polygon") g.coordinates.forEach(line);
      else if (g.type === "MultiPolygon") g.coordinates.forEach((pp) => pp.forEach(line));
      else if (g.type === "LineString") line(g.coordinates);
      else if (g.type === "MultiLineString") g.coordinates.forEach(line);
    };
    const CITIES = [["바그다드", 44.366, 33.315, 1], ["바스라", 47.78, 30.51], ["모술", 43.13, 36.34], ["에르빌", 44.01, 36.19], ["키르쿠크", 44.39, 35.47], ["나자프", 44.33, 32.0], ["카르발라", 44.02, 32.62], ["라마디", 43.3, 33.42], ["쿠트", 45.82, 32.5], ["사마라", 43.87, 34.2]];
    const glow = {};   // 레이더가 지나간 점의 잔광 (id → 밝기)
    let ang = -Math.PI / 2, last = performance.now();
    const t0 = performance.now();
    const norm = (a) => ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    const frame = (now) => {
      if (stop) return;
      const dt = Math.min(50, now - last); last = now;
      const prev = ang; ang += dt * 0.0024;
      if (zooming) {
        const a = camFrom(), b = camTo(), p = ease(Math.min(1, (now - zoomT0) / zoomDur));
        cam.k = Math.exp(Math.log(a.k) + (Math.log(b.k) - Math.log(a.k)) * p);   // 로그 비율로 확대 (일정한 속도감)
        cam.lon = a.lon + (b.lon - a.lon) * p; cam.lat = a.lat + (b.lat - a.lat) * p;
      } else if (!zoomT0) { const a = camFrom(); cam.lon = a.lon; cam.lat = a.lat; cam.k = a.k * (1 + (now - t0) / 40000); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      // 경위도 격자
      ctx.lineWidth = 1; ctx.strokeStyle = "rgba(80,160,220,.09)";
      const step = cam.k > 900 ? 0.1 : cam.k > 250 ? 0.5 : 1;
      const lonA = Math.floor((cam.lon - W / cam.k) / step) * step, lonB = cam.lon + W / cam.k, latA = Math.floor((cam.lat - H / cam.k) / step) * step, latB = cam.lat + H / cam.k;
      ctx.beginPath();
      for (let x = lonA; x <= lonB; x += step) { const [px] = proj(x, cam.lat); ctx.moveTo(px, 0); ctx.lineTo(px, H); }
      for (let y = latA; y <= latB; y += step) { const [, py] = proj(cam.lon, y); ctx.moveTo(0, py); ctx.lineTo(W, py); }
      ctx.stroke();
      const g = D.geo;
      if (g) {
        ctx.lineWidth = 1; ctx.strokeStyle = "rgba(90,150,200,.2)";
        (g.countries || []).forEach((f) => { ctx.beginPath(); drawGeom(f.geometry); ctx.stroke(); });
        (g.governorates || []).forEach((f) => {
          const bag = /Baghdad/i.test((f.properties || {}).en || "");
          ctx.fillStyle = bag ? "rgba(61,255,160,.06)" : "rgba(40,120,180,.06)"; ctx.strokeStyle = bag ? "rgba(61,255,160,.45)" : "rgba(110,200,255,.45)"; ctx.lineWidth = bag ? 1.6 : 1.1;
          ctx.beginPath(); drawGeom(f.geometry); ctx.fill(); ctx.stroke();
        });
        ctx.strokeStyle = "rgba(70,170,255,.6)"; ctx.lineWidth = 1.8;
        (g.rivers || []).forEach((f) => { ctx.beginPath(); drawGeom(f.geometry); ctx.stroke(); });
        if (cam.k < 300) {
          ctx.fillStyle = "rgba(150,205,240,.45)"; ctx.font = "600 11px 'Noto Sans KR',sans-serif"; ctx.textAlign = "center";
          (g.governorates || []).forEach((f) => { const p = f.properties || {}; if (p.labelLon) { const [x, y] = proj(p.labelLon, p.labelLat); ctx.fillText(p.ko || p.en, x, y + 14); } });
        }
      }
      // 도시
      ctx.textAlign = "left";
      CITIES.forEach((c) => { if (!c[3] && cam.k > 400) return; const [x, y] = proj(c[1], c[2]); ctx.fillStyle = "rgba(220,240,255,.85)"; ctx.beginPath(); ctx.arc(x, y, c[3] ? 3 : 2, 0, 7); ctx.fill(); ctx.font = (c[3] ? "700 12px" : "500 10.5px") + " 'Noto Sans KR',sans-serif"; ctx.fillText(c[0] + (c[3] ? " BAGHDAD" : ""), x + 6, y - 5); });
      const [sx, sy] = proj(LON, LAT), kp = kmPx();
      // 거리 고리 + 방위 눈금
      ctx.font = "10px 'JetBrains Mono',monospace";
      [5, 10, 25, 50].forEach((km) => { const r = km * kp; if (r < 14 || r > Math.max(W, H)) return; ctx.strokeStyle = km === FIRE_KM ? "rgba(255,120,90,.5)" : "rgba(110,200,255,.26)"; ctx.setLineDash(km === FIRE_KM ? [5, 4] : []); ctx.beginPath(); ctx.arc(sx, sy, r, 0, 7); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = km === FIRE_KM ? "rgba(255,150,120,.8)" : "rgba(140,210,250,.6)"; ctx.fillText(km + " km" + (km === FIRE_KM ? " · FIRE ALERT" : ""), sx + r * 0.71 + 4, sy - r * 0.71 - 2); });
      const RB = 25 * kp;
      if (RB > 60 && RB < Math.max(W, H)) {
        ctx.strokeStyle = "rgba(110,200,255,.45)"; ctx.fillStyle = "rgba(150,215,250,.75)"; ctx.textAlign = "center";
        for (let d = 0; d < 360; d += 10) {
          const a = ((d - 90) * Math.PI) / 180, l = d % 30 ? 5 : 10;
          ctx.beginPath(); ctx.moveTo(sx + Math.cos(a) * RB, sy + Math.sin(a) * RB); ctx.lineTo(sx + Math.cos(a) * (RB + l), sy + Math.sin(a) * (RB + l)); ctx.stroke();
          if (d % 30 === 0) ctx.fillText(d === 0 ? "N" : d === 90 ? "E" : d === 180 ? "S" : d === 270 ? "W" : String(d).padStart(3, "0"), sx + Math.cos(a) * (RB + 20), sy + Math.sin(a) * (RB + 20) + 4);
        }
        ctx.textAlign = "left";
      }
      // 레이더 훑기 (꼬리가 남는 녹색 부채꼴)
      const R = Math.max(W, H) * 0.9;
      if (ctx.createConicGradient) {
        const grd = ctx.createConicGradient(ang - 1.1, sx, sy);
        grd.addColorStop(0, "rgba(61,255,160,0)"); grd.addColorStop(0.17, "rgba(61,255,160,.17)"); grd.addColorStop(0.175, "rgba(61,255,160,0)");
        ctx.fillStyle = grd; ctx.beginPath(); ctx.arc(sx, sy, R, 0, 7); ctx.fill();
      }
      ctx.strokeStyle = "rgba(61,255,160,.8)"; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + Math.cos(ang) * R, sy + Math.sin(ang) * R); ctx.stroke();
      // 이번 프레임에 레이더 선이 지나간 점은 밝게, 그 뒤로 서서히 어두워진다 (잔광)
      const swept = (x, y) => { const a = norm(Math.atan2(y - sy, x - sx)), p0 = norm(prev), p1 = norm(ang); return p0 <= p1 ? a >= p0 && a <= p1 : a >= p0 || a <= p1; };
      const blip = (id, x, y) => { if (swept(x, y)) glow[id] = 1; else glow[id] = Math.max(0.12, (glow[id] || 0.12) - dt / 2600); return glow[id]; };
      const onScr = (x, y) => x > -10 && y > -10 && x < W + 10 && y < H + 10;
      if (showFires && D.fires) D.fires.forEach((f, i) => {
        const [x, y] = proj(f.lon, f.lat); if (!onScr(x, y)) return;
        const a = blip("f" + i, x, y), hot = !f.persistent && f.hoursAgo <= 24;
        ctx.fillStyle = `rgba(255,${hot ? 80 : 150},60,${a})`; ctx.shadowColor = "rgba(255,90,60,.9)"; ctx.shadowBlur = a > 0.6 ? 10 : 0;
        ctx.beginPath(); ctx.arc(x, y, hot ? 3.4 : 2, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
      });
      if (showPlanes && D.planes) {
        const mv = (now - (D.planeT || now)) / 1000;
        const pos = D.planes.map((p) => {
          const hd = ((p.heading || 0) * Math.PI) / 180, d = (((p.speed || 200) * mv) / 111000) * 30;   // 30배 빠르게 움직여 보이게
          return { p, hd, lon: p.lon + (Math.sin(hd) * d) / Math.cos((p.lat * Math.PI) / 180), lat: p.lat + Math.cos(hd) * d };
        });
        pos.forEach((q, i) => {
          const [x, y] = proj(q.lon, q.lat); if (!onScr(x, y)) return;
          const a = blip("p" + i, x, y);
          ctx.strokeStyle = `rgba(200,235,255,${a * 0.5})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - Math.sin(q.hd) * 10, y + Math.cos(q.hd) * 10); ctx.stroke();
          ctx.fillStyle = `rgba(235,248,255,${a})`; ctx.fillRect(x - 1.6, y - 1.6, 3.2, 3.2);
        });
        // 현장에서 가까운 항공기 3대에 호출부호 · 고도
        if (!D.near) D.near = pos.map((q, i) => ({ i, d: Math.hypot(q.p.lon - LON, q.p.lat - LAT) })).sort((a, b) => a.d - b.d).slice(0, 3).map((x) => x.i);
        ctx.font = "600 10px 'JetBrains Mono',monospace";
        D.near.forEach((i) => {
          const q = pos[i]; const [x, y] = proj(q.lon, q.lat); if (!onScr(x, y)) return;
          ctx.strokeStyle = "rgba(200,235,255,.5)"; ctx.beginPath(); ctx.moveTo(x + 3, y - 3); ctx.lineTo(x + 14, y - 14); ctx.lineTo(x + 70, y - 14); ctx.stroke();
          ctx.fillStyle = "rgba(225,245,255,.92)"; ctx.fillText(`${(q.p.callsign || q.p.icao24 || "").trim()}  FL${Math.round((q.p.altitude || 0) * 3.281 / 100)}`, x + 16, y - 17);
        });
      }
      // 바람 화살표 (현장 기준, 불어 가는 쪽)
      if (locked && D.wx && D.wx.wind_direction_10m != null) {
        const a = ((D.wx.wind_direction_10m + 180 - 90) * Math.PI) / 180, L = 46;
        const ax = sx + Math.cos(a) * 22, ay = sy + Math.sin(a) * 22, bx = ax + Math.cos(a) * L, by = ay + Math.sin(a) * L;
        ctx.strokeStyle = "rgba(255,214,102,.9)"; ctx.fillStyle = "rgba(255,214,102,.9)"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(bx + Math.cos(a) * 8, by + Math.sin(a) * 8); ctx.lineTo(bx + Math.cos(a + 2.5) * 8, by + Math.sin(a + 2.5) * 8); ctx.lineTo(bx + Math.cos(a - 2.5) * 8, by + Math.sin(a - 2.5) * 8); ctx.fill();
        ctx.font = "700 10.5px 'JetBrains Mono',monospace"; ctx.fillText(`WIND ${D.wx.wind_speed_10m.toFixed(1)} m/s`, bx + 10, by + 4);
      }
      // 현장 표시
      const pulse = (now / 900) % 1;
      ctx.strokeStyle = `rgba(61,255,160,${1 - pulse})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(sx, sy, 6 + pulse * 26, 0, 7); ctx.stroke();
      ctx.fillStyle = "#3dffa0"; ctx.beginPath(); ctx.arc(sx, sy, 4.5, 0, 7); ctx.fill();
      ctx.fillStyle = "#e9fff4"; ctx.font = "800 13px 'Noto Sans KR',sans-serif";
      const windRight = locked && D.wx && D.wx.wind_direction_10m != null && Math.cos(((D.wx.wind_direction_10m + 90) * Math.PI) / 180) > 0;
      if (windRight) { ctx.textAlign = "right"; ctx.fillText("비스마야 현장 BISMAYAH", sx - 14, sy + 26); ctx.textAlign = "left"; } else ctx.fillText("비스마야 현장 BISMAYAH", sx + 14, sy + 26);
      // 자물쇠 표시 위치 (HTML)
      const lk = $(".bt-lock"); if (lk) { lk.style.left = sx + "px"; lk.style.top = sy + "px"; }
      // 끝: 현장에서부터 둥글게 열리며 상황실 화면이 드러난다
      if (revealR >= 0) {
        revealR += dt * Math.max(W, H) / 900;
        const m = `radial-gradient(circle at ${sx}px ${sy}px, transparent ${revealR}px, #000 ${revealR + 2}px)`;
        el.style.webkitMaskImage = m; el.style.maskImage = m;
        ctx.strokeStyle = "rgba(61,255,160,.9)"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(sx, sy, revealR + 1, 0, 7); ctx.stroke();
        if (revealR > Math.hypot(W, H)) { revealR = -1; done(); return; }
      }
      $(".bt-coord").textContent = `LAT ${cam.lat.toFixed(4)}°N  LON ${cam.lon.toFixed(4)}°E  ·  RANGE ${Math.round(W / 2 / kp)} km  ·  SCALE 1:${Math.round((111000 / cam.k) * 3780).toLocaleString("en-US")}`;
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);

    // ---- 상태 줄 ----
    const lines = $(".bt-lines");
    const type = (node, text, ms) => { let i = 0; const iv = setInterval(() => { node.textContent = text.slice(0, ++i); if (i >= text.length || stop) clearInterval(iv); }, ms || 24); timers.push(iv); };
    const count = (node, to, ms) => { const s = performance.now(); const st = (n) => { const p = Math.min(1, (n - s) / ms), v = to * (1 - Math.pow(1 - p, 4)); node.textContent = Math.round(v).toLocaleString("en-US"); if (p < 1 && !stop) requestAnimationFrame(st); }; requestAnimationFrame(st); };
    const addLine = (ko, en) => { const d = document.createElement("div"); d.className = "bt-ln"; d.innerHTML = `<span class="k">${esc(ko)}<small>${esc(en)}</small></span><span class="v"><i class="bt-bar"></i></span><span class="s">SCAN</span>`; lines.appendChild(d); requestAnimationFrame(() => d.classList.add("on")); return d; };
    const setLine = (d, html, st, cls) => { d.querySelector(".v").innerHTML = html; const s = d.querySelector(".s"); s.textContent = st; s.className = "s " + (cls || "ok"); d.classList.add("set"); };
    const after = (pr, fn, min) => Promise.all([pr, new Promise((r) => setTimeout(r, min || 550))]).then(() => !stop && fn()).catch(() => {});
    const num = (d, n, unit, st) => { setLine(d, `<span>0</span><small>${unit}</small>`, st || "ONLINE"); count(d.querySelector(".v span"), n, 1100); };

    at(100, () => { cv.classList.add("on"); type($(".bt-ttl"), "▸ SYSTEM BOOT · HSE MONITORING NETWORK"); });
    at(900, () => { zoomT0 = performance.now(); zooming = true; const d = addLine("현장 위치 확인", "LOCATE"); at(1900, () => setLine(d, `${LAT.toFixed(3)}°N <small>${LON.toFixed(3)}°E</small>`, "LOCKED")); });
    at(1700, () => { const d = addLine("무재해", "ZERO-INCIDENT"); after(P.data, () => (D.free == null ? setLine(d, "—", "N/A", "idle") : num(d, D.free, "일 days"))); });
    at(2500, () => { const d = addLine("착공 후", "CONSTRUCTION"); after(Promise.resolve(), () => { setLine(d, `<small>D+</small><span>0</span>`, "ONLINE"); count(d.querySelector(".v span"), days, 1100); }); });
    at(3300, () => { const d = addLine("현장 날씨", "WEATHER"); after(P.wx, () => { if (!D.wx) return setLine(d, "—", "NO DATA", "idle"); const w = D.wx.wind_speed_10m; setLine(d, `${Math.round(D.wx.temperature_2m)}<small>℃</small> · ${w.toFixed(1)}<small>m/s</small>`, w >= 10 ? "WIND" : "ONLINE", w >= 10 ? "warn" : "ok"); }); });
    at(4500, () => { locked = true; box.classList.add("locked"); });
    at(4700, () => { box.classList.add("feed-on"); });
    at(4100, () => { showFires = true; const d = addLine(`화재 감시 (${FIRE_KM} km · 24 h)`, "FIRE WATCH"); after(P.fires, () => setLine(d, `${D.fireNew || 0}<small>건</small>`, D.fireNew ? "ALERT" : "CLEAR", D.fireNew ? "warn" : "ok")); });
    at(4900, () => { D.planeT = performance.now(); showPlanes = true; const d = addLine("중동 상공 항공기", "AIR TRAFFIC"); after(P.planes, () => (D.planes.length ? num(d, D.planes.length, "대", "TRACKING") : setLine(d, "—", "STANDBY", "idle"))); });
    at(5700, () => { const d = addLine("걸프만 선박", "MARITIME"); after(P.ships, () => setLine(d, D.ships ? `${D.ships}<small>척</small>` : "—", D.ships ? "TRACKING" : "STANDBY", D.ships ? "ok" : "idle")); });
    at(2200, () => P.news.then(() => { if (stop || !D.news || !D.news.length) return; const t = $(".bt-tick"); t.querySelector("span").textContent = D.news.join("   ·   "); t.classList.add("on"); }));
    // 마무리: 화재 경보가 있으면 초록 대신 주황 문구
    at(7400, () => {
      const alert = (D.fireNew || 0) > 0 || (D.wx && D.wx.wind_speed_10m >= 10);
      const g = $(".bt-green");
      if (alert) { g.classList.add("warn"); g.querySelector("b").textContent = "SYSTEMS ONLINE"; g.querySelector("span").textContent = (D.fireNew ? `현장 ${FIRE_KM} km 안 화재 ${D.fireNew}건 · ` : "") + (D.wx && D.wx.wind_speed_10m >= 10 ? "강풍 주의 · " : "") + "상황실에서 확인하세요"; }
      el.classList.add("fin"); g.classList.add("on");
    });
    at(9700, () => { el.classList.add("reveal"); revealR = 0; });
    at(13000, done);   // 만일을 위해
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

  /* ---------------- ⚙ 설정 › 인트로 고르기 ---------------- */
  const OPTS = [["auto", "자동 (날마다 번갈아)"], ["boot", "🛰 관제 시스템 부팅 (새)"], ["build", "🧩 화면 조립 (새)"], ["classic", "🛰 위성 타임랩스 (기존)"], ["film", "🎬 필름 (기존)"], ["off", "인트로 안 보기"]];
  const addMenu = () => {
    const menu = document.getElementById("setMenu"); if (!menu || menu.querySelector(".set-intro")) return;
    let cur = "auto"; try { cur = localStorage.getItem("hseIntroPick") || "auto"; } catch (e) {}
    const h = document.createElement("div"); h.className = "set-h"; h.textContent = "인트로";
    const row = document.createElement("div"); row.className = "set-intro";
    row.innerHTML = `<select aria-label="인트로 고르기">${OPTS.map((o) => `<option value="${o[0]}"${o[0] === cur ? " selected" : ""}>${o[1]}</option>`).join("")}</select><button type="button" class="set-item" style="width:auto;padding:6px 10px">▶ 지금 보기</button>`;
    const sel = row.querySelector("select");
    sel.addEventListener("change", () => { try { localStorage.setItem("hseIntroPick", sel.value); } catch (e) {} });
    sel.addEventListener("click", (e) => e.stopPropagation());
    row.querySelector("button").addEventListener("click", (e) => {
      e.stopPropagation();
      const v = sel.value === "auto" || sel.value === "off" ? "1" : sel.value;
      const u = new URL(location.href); u.searchParams.set("intro", v); location.href = u.toString();
    });
    const first = menu.querySelector(".set-h:nth-of-type(2)");
    first ? (first.before(h), h.after(row)) : menu.append(h, row);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", addMenu); else addMenu();
})();
