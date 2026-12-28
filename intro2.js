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
  .bt-panel { position:absolute; right:4vw; top:50%; transform:translateY(-50%); width:min(580px,44vw); padding:20px 24px 14px; background:rgba(3,10,17,.78); border:1px solid rgba(110,190,240,.22); border-radius:6px; backdrop-filter:blur(3px); box-shadow:0 10px 40px rgba(0,0,0,.5); }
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
  @keyframes btBlink { 50% { opacity:0; } }
  @keyframes btGreen { 0% { opacity:0; transform:translateY(-50%) scale(1.15); filter:blur(6px); } 18% { opacity:1; transform:translateY(-50%) scale(1); filter:none; } 100% { opacity:1; transform:translateY(-50%) scale(1); } }
  @media (max-width:820px) { .bt-panel { left:6vw; right:6vw; width:auto; top:auto; bottom:70px; transform:none; } .bt-ln .k { font-size:13px; } .bt-ln .v { font-size:17px; } }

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
    el.__onDone = () => { stop = true; };
    const days = Math.floor((Date.now() - START) / 864e5);
    const box = document.createElement("div");
    box.innerHTML = `<canvas class="bt-cv"></canvas><div class="bt-vig"></div><div class="bt-scan"></div>
      <div class="bt-hud"><i></i><i></i><i></i><i></i></div>
      <div class="bt-top"><span><b>BISMAYAH HSE</b> · SITUATION ROOM</span><span class="bt-clock"></span><span class="rec">LIVE</span></div>
      <div class="bt-coord"></div>
      <div class="bt-panel"><div class="bt-ttl"></div><div class="bt-lines"></div></div>
      <div class="bt-green"><b>ALL SYSTEMS GREEN</b><span>비스마야 안전보건환경 상황실 · 오늘도 무사히</span></div>`;
    el.appendChild(box);
    const cv = box.querySelector(".bt-cv"), ctx = cv.getContext("2d");
    const $ = (s) => box.querySelector(s);
    // 시계 (바그다드)
    const clock = () => { try { $(".bt-clock").textContent = new Date().toLocaleString("en-GB", { timeZone: "Asia/Baghdad", hour12: false }).replace(",", "") + " AST"; } catch (e) {} };
    clock(); const ck = setInterval(clock, 1000); timers.push(ck);
    const oldDone = el.__onDone; el.__onDone = () => { oldDone(); clearInterval(ck); };

    // ---- 데이터 (동시에 받는다) ----
    const D = {};
    const P = {
      geo: getJson("iraq-map.json", 5000).then((g) => (D.geo = g)),
      data: getJson("data.json").then((d) => { const s0 = d && d.site && d.site.lastIncidentDate; D.free = s0 ? Math.max(0, Math.floor((Date.now() - new Date(s0 + "T00:00:00")) / 864e5)) : null; }),
      wx: getJson(`https://api.open-meteo.com/v1/forecast?latitude=${LAT}&longitude=${LON}&current=temperature_2m,wind_speed_10m&wind_speed_unit=ms&timezone=Asia%2FBaghdad`, 3500)
        .then((w) => { D.wx = w && w.current ? w.current : null; }),
      fires: getJson("fires.json").then((f) => { D.fires = (f && f.fires) || []; D.fireNew = D.fires.filter((x) => !x.persistent && x.hoursAgo <= 24 && x.distanceKm <= FIRE_KM).length; }),
      planes: getJson("planes.json").then((p) => { D.planes = (p && p.planes) || []; }),
      ships: getJson("ships.json").then((s) => { D.ships = s ? (s.liveCount != null ? s.liveCount : s.count) : null; }),
    };

    // ---- 지도 ----
    let W = 0, H = 0, dpr = 1;
    const size = () => { dpr = Math.min(2, window.devicePixelRatio || 1); W = el.clientWidth; H = el.clientHeight; cv.width = W * dpr; cv.height = H * dpr; };
    size(); window.addEventListener("resize", size);
    const cam = { lon: 44.2, lat: 33.2, k: 0 };   // k = 화면 px / 경도 1도
    const camFrom = () => ({ lon: 44.0, lat: 33.0, k: Math.min(W * 0.62, H * 1.1) / 13 });   // 이라크 전체
    const camTo = () => ({ lon: LON, lat: LAT, k: Math.min(W, H) * 1.9 });    // 비스마야 주변 (~ 반경 30 km)
    let zoomT0 = 0, zoomDur = 3600, zooming = false, showFires = false, showPlanes = false;
    const cx = () => (W > 820 ? W * 0.36 : W * 0.5), cy = () => (W > 820 ? H * 0.52 : H * 0.36);
    const proj = (lon, lat) => [cx() + (lon - cam.lon) * cam.k * Math.cos((cam.lat * Math.PI) / 180), cy() - (lat - cam.lat) * cam.k];
    const kmPx = () => (cam.k / 111);
    const poly = (coords) => { coords.forEach((ring) => { ring.forEach((p, i) => { const [x, y] = proj(p[0], p[1]); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); }); };
    const drawGeom = (g) => {
      if (!g) return;
      if (g.type === "Polygon") poly(g.coordinates);
      else if (g.type === "MultiPolygon") g.coordinates.forEach(poly);
      else if (g.type === "LineString") g.coordinates.forEach((p, i) => { const [x, y] = proj(p[0], p[1]); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
      else if (g.type === "MultiLineString") g.coordinates.forEach((l) => l.forEach((p, i) => { const [x, y] = proj(p[0], p[1]); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }));
    };
    let ang = 0, last = performance.now();
    const t0 = performance.now();
    const frame = (now) => {
      if (stop) return;
      const dt = Math.min(50, now - last); last = now;
      ang += dt * 0.0021;
      if (zooming) {
        const a = camFrom(), b = camTo(), p = ease(Math.min(1, (now - zoomT0) / zoomDur));
        // 확대는 로그 비율로 (일정한 속도감)
        cam.k = Math.exp(Math.log(a.k) + (Math.log(b.k) - Math.log(a.k)) * p);
        cam.lon = a.lon + (b.lon - a.lon) * p; cam.lat = a.lat + (b.lat - a.lat) * p;
      } else if (!zoomT0) { const a = camFrom(); cam.lon = a.lon; cam.lat = a.lat; cam.k = a.k * (1 + (now - t0) / 40000); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      // 경위도 격자
      ctx.lineWidth = 1; ctx.strokeStyle = "rgba(80,160,220,.10)"; ctx.fillStyle = "rgba(110,180,230,.45)"; ctx.font = "10px 'JetBrains Mono',monospace";
      const step = cam.k > 900 ? 0.1 : cam.k > 250 ? 0.5 : 1;
      const lonA = Math.floor((cam.lon - W / cam.k) / step) * step, lonB = cam.lon + W / cam.k, latA = Math.floor((cam.lat - H / cam.k) / step) * step, latB = cam.lat + H / cam.k;
      ctx.beginPath();
      for (let x = lonA; x <= lonB; x += step) { const [px] = proj(x, cam.lat); ctx.moveTo(px, 0); ctx.lineTo(px, H); }
      for (let y = latA; y <= latB; y += step) { const [, py] = proj(cam.lon, y); ctx.moveTo(0, py); ctx.lineTo(W, py); }
      ctx.stroke();
      const g = D.geo;
      if (g) {
        // 이웃 나라 · 이라크 주 경계 · 강
        ctx.lineWidth = 1; ctx.strokeStyle = "rgba(90,150,200,.22)";
        (g.countries || []).forEach((f) => { ctx.beginPath(); drawGeom(f.geometry); ctx.stroke(); });
        ctx.fillStyle = "rgba(40,120,180,.07)"; ctx.strokeStyle = "rgba(110,200,255,.55)"; ctx.lineWidth = 1.2;
        (g.governorates || []).forEach((f) => { ctx.beginPath(); drawGeom(f.geometry); ctx.fill(); ctx.stroke(); });
        ctx.strokeStyle = "rgba(70,170,255,.55)"; ctx.lineWidth = 1.6;
        (g.rivers || []).forEach((f) => { ctx.beginPath(); drawGeom(f.geometry); ctx.stroke(); });
        // 주 이름 (멀리 있을 때만)
        if (cam.k < 300) {
          ctx.fillStyle = "rgba(150,205,240,.55)"; ctx.font = "600 11px 'Noto Sans KR',sans-serif"; ctx.textAlign = "center";
          (g.governorates || []).forEach((f) => { const p = f.properties || {}; if (p.labelLon) { const [x, y] = proj(p.labelLon, p.labelLat); ctx.fillText(p.ko || p.en, x, y); } });
        }
      }
      // 바그다드
      { const [x, y] = proj(44.366, 33.315); ctx.fillStyle = "rgba(220,240,255,.9)"; ctx.beginPath(); ctx.arc(x, y, 3, 0, 7); ctx.fill(); ctx.font = "700 12px 'Noto Sans KR',sans-serif"; ctx.textAlign = "left"; ctx.fillText("바그다드 BAGHDAD", x + 7, y - 6); }
      const [sx, sy] = proj(LON, LAT), kp = kmPx();
      // 거리 고리
      ctx.textAlign = "left"; ctx.font = "10px 'JetBrains Mono',monospace";
      [5, 10, 25, 50].forEach((km) => { const r = km * kp; if (r < 14 || r > Math.max(W, H)) return; ctx.strokeStyle = km === FIRE_KM ? "rgba(255,120,90,.45)" : "rgba(110,200,255,.28)"; ctx.setLineDash(km === FIRE_KM ? [5, 4] : []); ctx.beginPath(); ctx.arc(sx, sy, r, 0, 7); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = "rgba(140,210,250,.6)"; ctx.fillText(km + " km", sx + r * 0.71 + 4, sy - r * 0.71 - 2); });
      // 레이더 훑기
      const R = Math.max(W, H) * 0.9;
      const grd = ctx.createConicGradient ? ctx.createConicGradient(ang - 0.9, sx, sy) : null;
      if (grd) { grd.addColorStop(0, "rgba(61,255,160,0)"); grd.addColorStop(0.14, "rgba(61,255,160,.16)"); grd.addColorStop(0.1433, "rgba(61,255,160,0)"); ctx.fillStyle = grd; ctx.beginPath(); ctx.arc(sx, sy, R, 0, 7); ctx.fill(); }
      ctx.strokeStyle = "rgba(61,255,160,.7)"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + Math.cos(ang) * R, sy + Math.sin(ang) * R); ctx.stroke();
      const lit = (x, y) => { let a = Math.atan2(y - sy, x - sx) - ang; a = ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI); return Math.max(0.25, 1 - (2 * Math.PI - a) / 3.2); };
      // 화재 (빨강) · 항공기 (흰 점)
      if (showFires && D.fires) D.fires.forEach((f) => { const [x, y] = proj(f.lon, f.lat); if (x < -10 || y < -10 || x > W + 10 || y > H + 10) return; const a = lit(x, y); ctx.fillStyle = `rgba(255,${f.persistent ? 150 : 90},60,${a})`; ctx.beginPath(); ctx.arc(x, y, f.persistent ? 2 : 3.2, 0, 7); ctx.fill(); });
      if (showPlanes && D.planes) {
        const mv = (now - (D.planeT || now)) / 1000;
        D.planes.forEach((p) => {
          if (p.lat == null) return;
          const hd = ((p.heading || 0) * Math.PI) / 180, d = ((p.speed || 200) * mv) / 111000 * 30;   // 30배 빠르게 움직여 보이게
          const lon = p.lon + Math.sin(hd) * d / Math.cos((p.lat * Math.PI) / 180), lat = p.lat + Math.cos(hd) * d;
          const [x, y] = proj(lon, lat); if (x < -10 || y < -10 || x > W + 10 || y > H + 10) return;
          const a = lit(x, y); ctx.strokeStyle = `rgba(200,235,255,${a * 0.5})`; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - Math.sin(hd) * 9, y + Math.cos(hd) * 9); ctx.stroke();
          ctx.fillStyle = `rgba(235,248,255,${a})`; ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
        });
      }
      // 현장 표시
      const pulse = (now / 900) % 1;
      ctx.strokeStyle = `rgba(61,255,160,${1 - pulse})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(sx, sy, 6 + pulse * 26, 0, 7); ctx.stroke();
      ctx.fillStyle = "#3dffa0"; ctx.beginPath(); ctx.arc(sx, sy, 4.5, 0, 7); ctx.fill();
      ctx.strokeStyle = "rgba(61,255,160,.8)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(sx - 18, sy); ctx.lineTo(sx - 8, sy); ctx.moveTo(sx + 8, sy); ctx.lineTo(sx + 18, sy); ctx.moveTo(sx, sy - 18); ctx.lineTo(sx, sy - 8); ctx.moveTo(sx, sy + 8); ctx.lineTo(sx, sy + 18); ctx.stroke();
      ctx.fillStyle = "#e9fff4"; ctx.font = "800 13px 'Noto Sans KR',sans-serif"; ctx.fillText("비스마야 현장 BISMAYAH", sx + 14, sy + 26);
      $(".bt-coord").textContent = `LAT ${cam.lat.toFixed(4)}°N  LON ${cam.lon.toFixed(4)}°E  ·  SCALE 1:${Math.round(111000 / cam.k * 3780).toLocaleString("en-US")}`;
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);

    // ---- 상태 줄 ----
    const lines = $(".bt-lines");
    const type = (node, text, ms) => { let i = 0; const iv = setInterval(() => { node.textContent = text.slice(0, ++i); if (i >= text.length || stop) clearInterval(iv); }, ms || 28); timers.push(iv); };
    const count = (node, to, ms, fmt) => { const s = performance.now(); const st = (n) => { const p = Math.min(1, (n - s) / ms), v = to * (1 - Math.pow(1 - p, 4)); node.textContent = fmt ? fmt(v) : Math.round(v).toLocaleString("en-US"); if (p < 1 && !stop) requestAnimationFrame(st); }; requestAnimationFrame(st); };
    const addLine = (ko, en) => { const d = document.createElement("div"); d.className = "bt-ln"; d.innerHTML = `<span class="k">${esc(ko)}<small>${esc(en)}</small></span><span class="v">…</span><span class="s">CHECK</span>`; lines.appendChild(d); requestAnimationFrame(() => d.classList.add("on")); return d; };
    const setLine = (d, html, st, cls) => { d.querySelector(".v").innerHTML = html; const s = d.querySelector(".s"); s.textContent = st; s.className = "s " + (cls || "ok"); };
    const after = (pr, fn) => pr.then(() => !stop && fn()).catch(() => {});

    at(150, () => { cv.classList.add("on"); type($(".bt-ttl"), "▸ SYSTEM BOOT · HSE MONITORING NETWORK", 22); });
    at(900, () => { zoomT0 = performance.now(); zooming = true; const d = addLine("현장 위치 확인", "LOCATE"); at(1800, () => setLine(d, `${LAT.toFixed(3)}°N <small>${LON.toFixed(3)}°E</small>`, "LOCKED")); });
    at(1900, () => { const d = addLine("무재해", "ZERO-INCIDENT"); after(P.data, () => { if (D.free == null) return setLine(d, "—", "N/A", "idle"); d.querySelector(".v").innerHTML = `<span>0</span><small>일 days</small>`; count(d.querySelector(".v span"), D.free, 1200); const s = d.querySelector(".s"); s.textContent = "ONLINE"; s.className = "s ok"; }); });
    at(2800, () => { const d = addLine("착공 후", "CONSTRUCTION"); d.querySelector(".v").innerHTML = `<small>D+</small><span>0</span>`; count(d.querySelector(".v span"), days, 1200); const s = d.querySelector(".s"); s.textContent = "ONLINE"; s.className = "s ok"; });
    at(3700, () => { const d = addLine("현장 날씨", "WEATHER"); after(P.wx, () => { if (!D.wx) return setLine(d, "—", "NO DATA", "idle"); const w = D.wx.wind_speed_10m; setLine(d, `${Math.round(D.wx.temperature_2m)}<small>℃</small> · ${w.toFixed(1)}<small>m/s</small>`, w >= 10 ? "WIND" : "ONLINE", w >= 10 ? "warn" : "ok"); }); });
    at(4600, () => { showFires = true; const d = addLine(`화재 감시 (${FIRE_KM} km · 24 h)`, "FIRE WATCH"); after(P.fires, () => setLine(d, `${D.fireNew || 0}<small>건</small>`, D.fireNew ? "ALERT" : "CLEAR", D.fireNew ? "warn" : "ok")); });
    at(5500, () => { D.planeT = performance.now(); showPlanes = true; const d = addLine("중동 상공 항공기", "AIR TRAFFIC"); after(P.planes, () => { if (!D.planes.length) return setLine(d, "—", "STANDBY", "idle"); d.querySelector(".v").innerHTML = `<span>0</span><small>대</small>`; count(d.querySelector(".v span"), D.planes.length, 900); const s = d.querySelector(".s"); s.textContent = "TRACKING"; s.className = "s ok"; }); });
    at(6300, () => { const d = addLine("걸프만 선박", "MARITIME"); after(P.ships, () => setLine(d, D.ships ? `${D.ships}<small>척</small>` : "—", D.ships ? "TRACKING" : "STANDBY", D.ships ? "ok" : "idle")); });
    at(7600, () => { el.classList.add("fin"); $(".bt-green").classList.add("on"); });
    at(10300, done);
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
