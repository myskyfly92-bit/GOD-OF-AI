/* =========================================================
   지휘 콘솔 모드 — RTS 지휘 화면 (대형 TV·PC용)
   켜는 곳: ⚙ 설정 → 🎮 지휘 콘솔 모드 (이 PC에 기억) · 주소 끝 ?console=1
   끄는 곳: Esc 키 · 오른쪽 아래 '일반 화면' 버튼
   - 지도: 작업구역 탭의 구역 그림 위에 오늘 작업을 핀으로 (위험작업은 빨간 핑)
   - 데이터: data.json(무재해·지표·공지) · sa-news.json(중대재해 보도) · Open-Meteo(날씨) · 작업일정 시트(script.js 가 읽은 wzItems)
   - script.js 다음에 불러온다 (wzItems, wzZones 같은 전역 값을 그대로 쓴다)
   ========================================================= */
(function hseCommandConsole() {
  const LS = "hseConsole";
  const MIN_W = 1100;
  const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  // script.js 의 전역 값 (let·const·function). 없으면 undefined
  const G = {
    wzItems: () => (typeof wzItems !== "undefined" ? wzItems : undefined),
    wzOnDate: () => (typeof wzOnDate !== "undefined" ? wzOnDate : undefined),
    WZ_DAY_ORDER: () => (typeof WZ_DAY_ORDER !== "undefined" ? WZ_DAY_ORDER : undefined),
    WZ_PART_COLORS: () => (typeof WZ_PART_COLORS !== "undefined" ? WZ_PART_COLORS : undefined),
    wzFindPlace: () => (typeof wzFindPlace !== "undefined" ? wzFindPlace : undefined),
    wzClashes: () => (typeof wzClashes !== "undefined" ? wzClashes : undefined),
    BISMAYAH_LAT: () => (typeof BISMAYAH_LAT !== "undefined" ? BISMAYAH_LAT : undefined),
    BISMAYAH_LON: () => (typeof BISMAYAH_LON !== "undefined" ? BISMAYAH_LON : undefined),
  };
  const g = (name) => { try { return G[name](); } catch (e) { return undefined; } };
  const TZ = "Asia/Baghdad";
  const LAT = g("BISMAYAH_LAT") || 33.193, LON = g("BISMAYAH_LON") || 44.597;

  let root = null, timers = [];
  const st = { zone: 0, sel: null, wx: null, data: null, sa: [], zones: [], seen: {}, first: true, loaded: false };

  /* ---------- 켜기 · 끄기 ---------- */
  function enter(remember) {
    if (root) return;
    if (window.innerWidth < MIN_W) { alert("지휘 콘솔 모드는 가로 1100px 이상 화면(PC·TV)에서 쓸 수 있어요."); return; }
    if (remember) try { localStorage.setItem(LS, "1"); } catch (e) {}
    st.sel = null; st.first = true; st.seen = {};
    root = document.createElement("div");
    root.id = "hseConsole";
    root.setAttribute("role", "application");
    root.setAttribute("aria-label", "지휘 콘솔 모드");
    root.innerHTML = shell();
    document.body.appendChild(root);
    document.body.classList.add("cmd-on");
    bind();
    tickClock(); timers.push(setInterval(tickClock, 1000));
    if (st.loaded) { pickZone(); render(); st.first = false; } else loadAll();
    timers.push(setInterval(render, 60 * 1000));          // 작업일정은 script.js 가 10분마다 다시 읽는다 → 1분마다 반영
    window.addEventListener("resize", fitMap);
    syncSetBtn();
  }
  function exit(forget) {
    if (!root) return;
    timers.forEach(clearInterval); timers = [];
    window.removeEventListener("resize", fitMap);
    root.remove(); root = null;
    document.body.classList.remove("cmd-on");
    if (forget) try { localStorage.removeItem(LS); } catch (e) {}
    syncSetBtn();
  }

  /* ---------- 뼈대 ---------- */
  const TABS = [["Q", "home", "종합현황"], ["S", "safety", "안전"], ["H", "health", "보건"], ["E", "env", "환경"], ["F", "fire", "소방"], ["X", "etc", "기타"]];
  const CMDS = [
    ["G", "📖", "사용 안내", () => { exit(true); window.hseGuideStart && window.hseGuideStart(); }],
    ["C", "💬", "1:1 상담", () => { exit(true); setTimeout(() => document.querySelector(".talk-fab")?.click(), 50); }],
    ["L", "⚖️", "법령 도우미", () => { exit(true); setTimeout(() => document.querySelector(".ai-fab")?.click(), 50); }],
    ["M", "🗺️", "작업구역", () => goView("view-workzone")],
    ["W", "🌦️", "날씨·대기", () => goView("view-env-weather")],
    ["D", "🌪️", "모래폭풍", () => goView("view-env-dust")],
    ["A", "🚨", "중대재해", () => goView("view-sa")],
    ["R", "🔥", "화재 현황", () => goView("view-fires")],
    ["Esc", "🖥️", "일반 화면", () => exit(true), "x"],
  ];
  function shell() {
    return `
    <div class="cc-top">
      <div class="cc-brand"><div class="cc-hz"></div>BISMAYAH HSE <small>COMMAND CONSOLE</small></div>
      <div class="cc-tabs">${TABS.map(([k, grp, t]) => `<button type="button" class="cc-btn ${grp === "home" ? "on" : ""}" data-grp="${grp}"><kbd>${k}</kbd>${t}</button>`).join("")}</div>
      <div class="cc-res" id="ccRes"></div>
      <div class="cc-clock mono" id="ccClock"></div>
    </div>
    <div class="cc-view" id="ccView">
      <div class="cc-sat"></div>
      <div class="cc-map" id="ccMap"></div>
      <div class="cc-alert" id="ccAlert" hidden></div>
      <div class="cc-log" id="ccLog"></div>
    </div>
    <div class="cc-con">
      <div class="cc-bay cc-zones" id="ccZones"></div>
      <div class="cc-bay cc-info" id="ccInfo"></div>
      <div class="cc-bay cc-pt" id="ccPt"></div>
      <div class="cc-bay cc-cmd">${CMDS.map(([k, ic, t, , cls], i) => `<button type="button" class="${cls || ""}" data-cmd="${i}" title="${t} (${k})"><kbd>${k}</kbd><i>${ic}</i>${t}</button>`).join("")}</div>
    </div>`;
  }

  function bind() {
    root.querySelector(".cc-tabs").onclick = (e) => {
      const b = e.target.closest("[data-grp]"); if (!b) return;
      if (b.dataset.grp === "home") return;
      goGroup(b.dataset.grp);
    };
    root.querySelector(".cc-cmd").onclick = (e) => { const b = e.target.closest("[data-cmd]"); if (b) CMDS[+b.dataset.cmd][3](); };
    root.querySelector("#ccZones").onclick = (e) => { const b = e.target.closest("[data-z]"); if (b) { st.zone = +b.dataset.z; st.sel = null; render(); } };
    root.querySelector("#ccMap").onclick = (e) => {
      const p = e.target.closest("[data-pin]");
      st.sel = p ? p.dataset.pin : null; render();
    };
    root.querySelector("#ccAlert").onclick = () => { exit(true); setTimeout(() => document.querySelector(".sa-alert-all")?.click(), 80); };
  }
  // 일반 화면의 대분류·소분류 버튼을 대신 눌러 준다
  function goGroup(grp) {
    exit(true);
    document.querySelector(`.group-btn[data-group="${grp}"]`)?.click();
  }
  function goView(view) {
    const btn = document.querySelector(`.tab-btn[data-view="${view}"]`);
    const grp = btn && btn.closest(".sub-row") ? btn.closest(".sub-row").dataset.group : null;
    exit(true);
    if (grp) document.querySelector(`.group-btn[data-group="${grp}"]`)?.click();
    btn?.click();
  }

  /* ---------- 단축키 ---------- */
  document.addEventListener("keydown", (e) => {
    if (!root || e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    const k = e.key.length === 1 ? e.key.toUpperCase() : e.key;
    if (k === "Escape") { e.preventDefault(); exit(true); return; }
    if (/^[1-9]$/.test(k) && st.zones[+k - 1]) { st.zone = +k - 1; st.sel = null; render(); return; }
    const t = TABS.find((x) => x[0] === k); if (t && t[1] !== "home") { goGroup(t[1]); return; }
    const c = CMDS.findIndex((x) => x[0] === k); if (c >= 0) { e.preventDefault(); CMDS[c][3](); }
  });

  /* ---------- 데이터 ---------- */
  const getJson = (u) => fetch(u, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  async function loadAll() {
    const [data, sa, wz, wx] = await Promise.all([
      getJson("data.json"), getJson("sa-news.json"), getJson("work-zones.json"),
      getJson(`https://api.open-meteo.com/v1/forecast?latitude=${LAT}&longitude=${LON}&wind_speed_unit=ms&timezone=${encodeURIComponent(TZ)}&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,wind_gusts_10m,weather_code`),
    ]);
    if (data) st.data = data;
    if (sa && Array.isArray(sa.items)) st.sa = sa.items.filter((n) => Date.now() - Date.parse(n.date) < 72 * 3600 * 1000);
    if (wz && Array.isArray(wz.zones)) st.zones = wz.zones;
    if (wx && wx.current) st.wx = { t: wx.current.temperature_2m, at: wx.current.apparent_temperature, rh: wx.current.relative_humidity_2m, ws: wx.current.wind_speed_10m, wg: wx.current.wind_gusts_10m, fresh: true };
    else if (!st.wx) {   // 날씨 서버가 안 되면 일반 화면이 저장해 둔 값(풍속 km/h)을 쓴다
      try { const c = JSON.parse(localStorage.getItem("wx_main") || "null"); const cur = c && c.d && c.d.current;
        if (cur) st.wx = { t: cur.temperature_2m, at: cur.apparent_temperature, rh: cur.relative_humidity_2m, ws: cur.wind_speed_10m / 3.6, wg: null, fresh: false }; } catch (e) {}
    }
    st.loaded = true;
    if (root) { if (st.first) pickZone(); render(); st.first = false; }
    renderDock();
  }
  function pickZone() {   // 처음 켤 때는 오늘 작업이 가장 많은 구역부터
    const counts = st.zones.map((z) => jobsIn(z).length);
    const best = counts.indexOf(Math.max(...counts));
    if (best >= 0 && counts[best] > 0) st.zone = best;
  }

  const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const hm = (d) => new Intl.DateTimeFormat("ko-KR", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false }).format(d);
  function todayJobs() {
    const items = g("wzItems"), onDate = g("wzOnDate"), order = g("WZ_DAY_ORDER");
    if (!Array.isArray(items) || typeof onDate !== "function" || !order) return null;
    const t = today(), dow = order[(new Date(t + "T00:00:00Z").getUTCDay() + 6) % 7];
    return items.filter((it) => onDate(it, t, dow));
  }
  function jobsIn(z) {
    const all = todayJobs() || [];
    return all.filter((it) => !it.zone || it.zone === z.name || it.zone === z.category);
  }
  const partColor = (p) => ((g("WZ_PART_COLORS") || {})[p] || "#46f0c8");

  /* ---------- 경고 만들기 ---------- */
  function events() {
    const ev = [], wx = st.wx, now = hm(new Date());
    if (wx) {
      const gust = wx.wg != null ? wx.wg : wx.ws;
      if (gust >= 20) ev.push({ lv: "d", t: now, k: "wind20", m: `🌬️ 순간풍속 ${gust.toFixed(1)}m/s — 타워크레인 운전 중지 기준(20m/s) 초과` });
      else if (gust >= 10) ev.push({ lv: "w", t: now, k: "wind10", m: `🌬️ 순간풍속 ${gust.toFixed(1)}m/s — 타워크레인 설치·해체·수리 작업 중지 (10m/s 초과)` });
      if (wx.at >= 35) ev.push({ lv: "d", t: now, k: "heat35", m: `🥵 체감온도 ${Math.round(wx.at)}℃ — 폭염 경보 수준, 옥외작업 휴식 강화` });
      else if (wx.at >= 33) ev.push({ lv: "w", t: now, k: "heat33", m: `🌡️ 체감온도 ${Math.round(wx.at)}℃ — 폭염 주의, 물·그늘·휴식` });
      else if (wx.t <= 2) ev.push({ lv: "w", t: now, k: "cold", m: `🥶 기온 ${Math.round(wx.t)}℃ — 결빙·한랭 주의` });
    }
    const jobs = todayJobs();
    if (jobs) {
      const risky = jobs.filter((it) => it.risks && it.risks.length);
      risky.slice(0, 4).forEach((it) => ev.push({ lv: "w", t: it.wtime ? it.wtime.slice(0, 5) : "오늘", k: "job" + it.row,
        m: `⚠ 위험작업 · ${it.zone || "전체"} · ${it.part} ${it.work}${it.loc ? " (" + it.loc + ")" : ""} — ${it.risks.join(", ")}` }));
      if (risky.length > 4) ev.push({ lv: "w", t: "오늘", k: "jobmore", m: `⚠ 위험작업 ${risky.length - 4}건 더 — [M] 작업구역에서 확인` });
      const clashes = g("wzClashes");
      if (typeof clashes === "function") st.zones.forEach((z) => {
        let n = 0; try { n = clashes(z, jobsIn(z)).length; } catch (e) {}
        if (n) ev.push({ lv: "d", t: "오늘", k: "clash" + z.name, m: `🔥 ${z.name} 동시작업 위험 ${n}건 — 화기·인화물 같은 자리 작업 확인` });
      });
      if (!jobs.length) ev.push({ lv: "o", t: "오늘", k: "nojob", m: "📋 오늘 등록된 작업이 없습니다" });
    }
    const d = st.data, t = today();
    if (d && Array.isArray(d.notices)) d.notices.filter((n) => (!n.until || n.until >= t) && n.date && n.date >= addDays(t, -14))
      .slice(0, 2).forEach((n) => ev.push({ lv: n.level === "긴급" ? "d" : n.level === "주의" ? "w" : "", t: n.date.slice(5).replace("-", "/"), k: "ntc" + n.title, m: `📢 ${n.title}` }));
    st.sa.slice(0, 2).forEach((n) => ev.push({ lv: "d", t: hm(new Date(n.date)), k: "sa" + (n.link || n.title), m: `🚨 국내 중대재해 보도 — ${n.titleKo || n.title}` }));
    const rank = { d: 0, w: 1, "": 2, o: 3 };
    return ev.sort((a, b) => rank[a.lv] - rank[b.lv]);
  }
  const addDays = (iso, n) => { const x = new Date(iso + "T00:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };

  /* ---------- 그리기 ---------- */
  function render() {
    if (!root) return;
    const d = st.data || {}, site = d.site || {}, wx = st.wx;
    const jobs = todayJobs();
    // 위쪽 자원 표시
    const free = site.lastIncidentDate ? Math.max(0, Math.floor((Date.parse(today()) - Date.parse(site.lastIncidentDate)) / 86400000)) : null;
    const risky = jobs ? jobs.filter((it) => it.risks && it.risks.length).length : null;
    const crew = jobs ? jobs.reduce((a, it) => a + (it.crew || 0), 0) : null;
    const gust = wx ? (wx.wg != null ? wx.wg : wx.ws) : null;
    const cls = (v, w, dd) => (v == null ? "" : v >= dd ? "d" : v >= w ? "a" : "");
    root.querySelector("#ccRes").innerHTML = [
      `<div class="cc-r" title="최종 사고 기준일 ${esc(site.lastIncidentDate || "")}">🛡️<small>무재해</small><b class="g">${free ?? "–"}</b>일</div>`,
      `<div class="cc-r">📋<small>오늘 작업</small><b>${jobs ? jobs.length : "–"}</b><small>위험</small><b class="${risky ? "d" : ""}">${risky ?? "–"}</b></div>`,
      `<div class="cc-r">👷<small>투입</small><b>${crew || "–"}</b>명</div>`,
      `<div class="cc-r" title="기온 ${wx ? Math.round(wx.t) + "℃ · 습도 " + wx.rh + "%" : "–"}">🌡️<small>체감</small><b class="${wx ? cls(wx.at, 33, 35) : ""}">${wx ? Math.round(wx.at) + "℃" : "–"}</b></div>`,
      `<div class="cc-r" title="${wx && wx.wg != null ? "순간풍속(돌풍)" : "평균 풍속"}${wx && !wx.fresh ? " · 저장된 값" : ""}">💨<small>${wx && wx.wg != null ? "순간" : "풍속"}</small><b class="${gust != null ? cls(gust, 10, 20) : ""}">${gust != null ? gust.toFixed(1) : "–"}</b>m/s</div>`,
    ].join("");

    // 중대재해 보도 띠
    const al = root.querySelector("#ccAlert");
    if (st.sa.length) { al.hidden = false; al.innerHTML = `<span>국내 중대재해 보도</span>${esc(st.sa[0].titleKo || st.sa[0].title)}`; al.title = "누르면 일반 화면에서 기사 목록을 열어요"; }
    else al.hidden = true;

    // 메시지 로그
    const ev = events();
    const fresh = ev.filter((e) => !st.seen[e.k]);
    root.querySelector("#ccLog").innerHTML = ev.length ? ev.slice(0, 6).map((e) => `<div class="${!st.first && !st.seen[e.k] ? "new" : ""}"><span class="t">${esc(e.t)}</span><span class="${e.lv}">${esc(e.m)}</span></div>`).join("")
      : `<div><span class="t">${hm(new Date())}</span><span class="o">✔ 특이사항 없음 — 오늘도 무재해!</span></div>`;
    if (!st.first && fresh.some((e) => e.lv === "d")) { root.classList.remove("flash"); void root.offsetWidth; root.classList.add("flash"); setTimeout(() => root && root.classList.remove("flash"), 3800); }
    ev.forEach((e) => { st.seen[e.k] = 1; });

    renderZones(); renderMap(); renderInfo(); renderPortrait(ev);
  }

  function renderZones() {
    const box = root.querySelector("#ccZones");
    if (!st.zones.length) { box.innerHTML = `<div class="cc-empty" style="position:static;transform:none">구역 정보 없음</div>`; return; }
    box.style.gridTemplateRows = `repeat(${Math.min(st.zones.length, 4)}, 1fr)`;
    box.innerHTML = st.zones.slice(0, 4).map((z, i) => {
      const js = jobsIn(z), r = js.filter((it) => it.risks && it.risks.length).length;
      return `<button type="button" class="cc-zb ${i === st.zone ? "on" : ""}" data-z="${i}" style="background-image:url('${esc(z.image)}')"><kbd>${i + 1}</kbd><span>${esc(z.name)}</span>
        <em title="오늘 작업 ${js.length}건${r ? " · 위험작업 " + r + "건" : ""}">작업 <b>${todayJobs() ? js.length : "–"}</b>${r ? ` <b class="r">⚠${r}</b>` : ""}</em></button>`;
    }).join("");
  }

  // 구역 그림을 화면 가운데에 비율 그대로 맞춘다 (핀 좌표는 그림의 % 기준)
  const imgSize = {};
  function fitMap() {
    if (!root) return;
    const z = st.zones[st.zone]; const map = root.querySelector("#ccMap"); const view = root.querySelector("#ccView");
    if (!z) { map.style.display = "none"; return; }
    const sz = imgSize[z.image];
    if (!sz) {
      const im = new Image(); im.onload = () => { imgSize[z.image] = [im.naturalWidth, im.naturalHeight]; fitMap(); }; im.src = z.image; return;
    }
    const W = view.clientWidth - 40, H = view.clientHeight - 60;
    const s = Math.min(W / sz[0], H / sz[1]);
    const w = Math.round(sz[0] * s), h = Math.round(sz[1] * s);
    Object.assign(map.style, { display: "", width: w + "px", height: h + "px", left: Math.round((view.clientWidth - w) / 2) + "px", top: Math.round((view.clientHeight - h) / 2 + 10) + "px" });
  }
  function pinsFor(z) {
    const find = g("wzFindPlace"), groups = new Map();
    jobsIn(z).forEach((it) => {
      let p = it.xy ? { name: it.loc || "작업 위치", x: it.xy.x, y: it.xy.y } : null;
      if (!p && typeof find === "function") { try { p = find(z, it); } catch (e) {} }
      if (!p) return;
      const key = `${Math.round(p.x)},${Math.round(p.y)}`;
      if (!groups.has(key)) groups.set(key, { key, place: p, items: [] });
      groups.get(key).items.push(it);
    });
    const out = [...groups.values()].sort((a, b) => a.place.x - b.place.x);
    out.forEach((p, i) => { p.flip = out.slice(0, i).some((q) => !q.flip && Math.abs(q.place.y - p.place.y) < 6 && p.place.x - q.place.x < 22); });
    return out;
  }
  function renderMap() {
    const z = st.zones[st.zone], map = root.querySelector("#ccMap");
    if (!z) return;
    map.style.backgroundImage = `url('${z.image}')`;
    const jobs = todayJobs(), pins = pinsFor(z), n = jobs ? jobsIn(z).length : 0;
    const placed = pins.reduce((a, p) => a + p.items.length, 0);
    map.innerHTML = `<div class="cc-zone-name">▣ ${esc(z.name)} · 오늘 작업 ${jobs ? n : "–"}건${n > placed ? ` (지도 밖 ${n - placed})` : ""}</div>` +
      pins.map((p) => {
        const risk = p.items.some((it) => it.risks && it.risks.length), f = p.items[0];
        return `<div class="cc-pin ${risk ? "risk" : ""} ${p.flip ? "flip" : ""} ${st.sel === p.key ? "sel" : ""}" data-pin="${p.key}" style="left:${p.place.x}%;top:${p.place.y}%;--c:${partColor(f.part)}">
          <i></i><b>${risk ? "⚠ " : ""}${esc(f.part)} · ${esc(f.work.length > 16 ? f.work.slice(0, 16) + "…" : f.work)}${p.items.length > 1 ? ` +${p.items.length - 1}` : ""}</b></div>`;
      }).join("") +
      (!jobs ? `<div class="cc-empty">작업일정 불러오는 중…</div>` : !n ? `<div class="cc-empty">이 구역에 오늘 등록된 작업이 없습니다</div>` : "");
    fitMap();
  }

  function renderInfo() {
    const box = root.querySelector("#ccInfo"), z = st.zones[st.zone];
    const pin = st.sel && z ? pinsFor(z).find((p) => p.key === st.sel) : null;
    if (pin) {   // 핀을 누르면 그 자리 작업 상세
      const it = pin.items[0], more = pin.items.slice(1);
      box.innerHTML = `<h3>${esc(it.part)} · ${esc(it.work)} <small>SELECTED · ${esc(z.name)}${pin.place.name ? " · " + esc(pin.place.name) : ""}</small></h3>
        <dl class="cc-dl">
          <dt>팀 / 파트</dt><dd>${esc(it.team || "–")} · ${esc(it.part || "–")}</dd>
          <dt>세부위치</dt><dd>${esc(it.loc || "–")}</dd>
          <dt>작업시간</dt><dd>${esc(it.wtime || "–")}${it.crew ? ` · 작업인원 ${it.crew}명` : ""}</dd>
          <dt>사용장비</dt><dd>${esc(it.equip || "–")}</dd>
          <dt>위험작업</dt><dd class="${it.risks.length ? "r" : ""}">${it.risks.length ? "⚠ " + esc(it.risks.join(", ")) : "없음"}</dd>
          <dt>담당</dt><dd>${esc(it.person || "–")}${it.note ? " · " + esc(it.note) : ""}</dd>
        </dl>
        ${more.length ? `<div class="cc-chips">${more.map((m) => `<span class="cc-chip" style="--c:${partColor(m.part)}">${esc(m.part)} ${esc(m.work)}${m.risks.length ? " ⚠" : ""}</span>`).join("")}</div>` : ""}`;
      return;
    }
    // 아무것도 안 골랐으면: 구역 요약 + 현장 지표
    const d = st.data || {}, site = d.site || {}, js = z ? jobsIn(z) : [], jobsOk = !!todayJobs();
    const r = js.filter((it) => it.risks && it.risks.length), crew = js.reduce((a, it) => a + (it.crew || 0), 0);
    const pct = (v) => { const m = String(v || "").match(/(\d+(?:\.\d+)?)\s*%/); return m ? Math.min(100, +m[1]) : null; };
    const bars = (d.metrics || []).map((m) => ({ l: m.label, v: m.value, p: pct(m.value) })).filter((m) => m.p != null);
    if (site.trainingRate && !bars.some((b) => /교육/.test(b.l))) bars.push({ l: "안전 교육 이수율", v: site.trainingRate, p: pct(site.trainingRate) });
    const nearMiss = (d.metrics || []).find((m) => /아차/.test(m.label));
    const parts = {}; js.forEach((it) => { parts[it.part] = (parts[it.part] || 0) + 1; });
    const start = site.constructionStartDate ? Math.floor((Date.parse(today()) - Date.parse(site.constructionStartDate)) / 86400000) : null;
    box.innerHTML = `<h3>${esc(z ? z.name : "현장")} <small>오늘 작업 ${jobsOk ? js.length : "–"}건 · 위험작업 ${jobsOk ? r.length : "–"}건${crew ? ` · 투입 ${crew}명` : ""}</small></h3>
      <div class="cc-grid">${bars.slice(0, 4).map((b) => `<div class="cc-stat">${esc(b.l)} <b>${esc(b.v)}</b><div class="cc-bar ${b.p < 90 ? "a" : ""}"><i style="width:${b.p}%"></i></div></div>`).join("")}</div>
      <div class="cc-ks">
        <div class="cc-k"><small>${esc(nearMiss ? nearMiss.label : "이번 주 아차사고")}</small><b>${esc(nearMiss ? String(nearMiss.value).replace(/건/, "") : "–")}</b><em>건</em></div>
        <div class="cc-k"><small>올해 사고</small><b class="${site.incidentCount ? "d" : "g"}">${site.incidentCount ?? "–"}</b><em>건</em></div>
        <div class="cc-k"><small>착공 후</small><b class="g">${start ? start.toLocaleString() : "–"}</b><em>일째</em></div>
      </div>
      ${Object.keys(parts).length ? `<div class="cc-chips">${Object.entries(parts).sort((a, b) => b[1] - a[1]).map(([p, n]) => `<span class="cc-chip" style="--c:${partColor(p)}">${esc(p)}<b>${n}</b></span>`).join("")}</div>` : ""}`;
  }

  const SAY = {
    "": ["특이사항 없음! 오늘도 무재해로 가요 👍", "보호구 착용 확인 부탁드려요.", "작업 전 TBM, 잊지 마세요!", "물 자주 마시고 쉬어 가며 일해요."],
    c: ["주의할 게 있어요. 왼쪽 메시지를 확인해 주세요.", "위험작업이 있는 날이에요. 감시자 배치 확인!", "작업허가서, 다시 한 번 확인해 주세요."],
    d: ["경고 상황이에요! 즉시 확인이 필요해요.", "무리한 작업은 멈추고, 안전부터!"],
  };
  function renderPortrait(ev) {
    const lv = ev.some((e) => e.lv === "d") ? "d" : ev.some((e) => e.lv === "w") ? "c" : "";
    const box = root.querySelector("#ccPt");
    const lines = SAY[lv], line = lines[Math.floor(Date.now() / 60000) % lines.length];
    box.className = "cc-bay cc-pt " + lv;
    box.innerHTML = `<span class="mood">상태: ${lv === "d" ? "경고" : lv === "c" ? "주의" : "평온"}</span>
      <div class="say">${esc(line)}</div>
      <img src="assets/${lv ? "mascot-stand" : "mascot-salute"}.webp" alt="">
      <div class="nm">HSE 당직 · 헌수호</div>`;
  }

  function tickClock() {
    if (!root) return;
    const now = new Date();
    const dt = new Intl.DateTimeFormat("ko-KR", { timeZone: TZ, month: "numeric", day: "numeric", weekday: "short" }).format(now);
    const t = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).format(now);
    root.querySelector("#ccClock").innerHTML = `${t}<small>바그다드 · ${dt}</small>`;
  }

  /* ---------- ⚙ 설정 메뉴 버튼 ---------- */
  let setBtn = null;
  function syncSetBtn() {
    if (!setBtn) return;
    setBtn.innerHTML = `🎮 지휘 콘솔 모드 ${root ? "끄기" : "켜기"}<small>${root ? "Esc 키로도 끌 수 있어요" : "TV·PC용 RTS 지휘 화면 · 이 PC에 기억"}</small>`;
  }
  function addSetBtn() {
    const menu = document.getElementById("setMenu");
    if (!menu || setBtn) return;
    setBtn = document.createElement("button");
    setBtn.type = "button"; setBtn.className = "set-item"; setBtn.id = "consoleToggle";
    const after = document.getElementById("deskInstall");
    if (after) after.after(setBtn); else menu.appendChild(setBtn);
    setBtn.onclick = () => {
      menu.hidden = true; document.getElementById("setBtn")?.setAttribute("aria-expanded", "false");
      if (root) exit(true); else enter(true);
    };
    syncSetBtn();
  }


  /* ---------- RTS 스킨 (일반 화면 겉모습) ----------
     기본으로 켜짐(다크 모드). ⚙ 설정에서 끄면 이 PC에 'classic' 으로 기억.
     켜져 있을 때 Q·S·H·E·F·X 키로 대분류 탭 이동 */
  const SKIN = "hseSkin";
  const skinOn = () => document.documentElement.classList.contains("skin-rts");
  function setSkin(on) {
    document.documentElement.classList.toggle("skin-rts", on);
    try { if (on) localStorage.removeItem(SKIN); else localStorage.setItem(SKIN, "classic"); } catch (e) {}
    syncSkinBtn();
    if (on) buildDock(); else removeDock();
  }
  let skinBtn = null;
  function syncSkinBtn() {
    if (!skinBtn) return;
    const light = document.documentElement.getAttribute("data-theme") === "light";
    skinBtn.innerHTML = `🕹️ RTS 스킨 ${skinOn() ? "끄기" : "켜기"}<small>${light ? "다크 모드에서만 보여요" : skinOn() ? "기존 둥근 카드 화면으로 돌아가요" : "철판 테두리·단축키(Q·S·H·E·F·X) 화면"}</small>`;
  }
  function addSkinBtn() {
    const menu = document.getElementById("setMenu");
    if (!menu || skinBtn) return;
    skinBtn = document.createElement("button");
    skinBtn.type = "button"; skinBtn.className = "set-item"; skinBtn.id = "skinToggle";
    (setBtn || document.getElementById("deskInstall") || menu.lastChild).after(skinBtn);
    skinBtn.onclick = () => setSkin(!skinOn());
    menu.addEventListener("click", (e) => { if (e.target.closest("[data-th]")) setTimeout(syncSkinBtn, 0); });
    syncSkinBtn();
    if (!document.querySelector(".rts-scan")) { const sc = document.createElement("div"); sc.className = "rts-scan"; document.body.appendChild(sc); }
  }
  const GROUP_KEYS = { Q: "home", S: "safety", H: "health", E: "env", F: "fire", X: "etc" };
  document.addEventListener("keydown", (e) => {
    if (root || !skinOn() || e.ctrlKey || e.altKey || e.metaKey || e.repeat) return;
    if (document.documentElement.getAttribute("data-theme") === "light") return;
    const t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    if (document.querySelector('[role="dialog"]:not([hidden]) input:focus, .hse-intro')) return;
    const K = e.key.length === 1 ? e.key.toUpperCase() : "";
    const dc = dock ? DOCK_CMDS.findIndex((x) => x[0] === K) : -1;
    if (dc >= 0) { e.preventDefault(); DOCK_CMDS[dc][3](); return; }
    const grp = GROUP_KEYS[K];
    if (!grp) return;
    const b = document.querySelector(`.group-btn[data-group="${grp}"]`);
    if (b) { e.preventDefault(); b.click(); }
  });


  /* ---------- RTS 스킨의 아래쪽 명령 콘솔 (일반 화면에 붙는 줄) ----------
     구역 미니맵 · 자원/메시지 · 초상화 · 명령 버튼 3×3 (오른쪽 아래 둥근 버튼 대신) */
  let dock = null, dockSeen = {};
  const DOCK_CMDS = [
    ["G", "📖", "사용 안내", () => window.hseGuideStart && window.hseGuideStart()],
    ["C", "💬", "1:1 상담", () => document.querySelector(".talk-fab")?.click(), "talk"],
    ["L", "⚖️", "법령 도우미", () => document.querySelector(".ai-fab")?.click()],
    ["M", "🗺️", "작업구역", () => goView("view-workzone")],
    ["W", "🌦️", "날씨·대기", () => goView("view-env-weather")],
    ["D", "🌪️", "모래폭풍", () => goView("view-env-dust")],
    ["A", "🚨", "중대재해", () => goView("view-sa")],
    ["R", "🔥", "화재 현황", () => goView("view-fires")],
    ["T", "🎮", "지휘 콘솔", () => enter(true), "tv"],
  ];
  function buildDock() {
    if (dock || !skinOn()) return;
    dock = document.createElement("div");
    dock.className = "rts-dock"; dock.id = "rtsDock";
    dock.setAttribute("aria-label", "명령 콘솔");
    dock.innerHTML = `
      <div class="rd-bay rd-mm" id="rdZones"></div>
      <div class="rd-bay rd-mid"><div class="rd-res" id="rdRes"></div><div class="rd-log" id="rdLog"></div></div>
      <div class="rd-bay rd-pt" id="rdPt"></div>
      <div class="rd-bay rd-cmd">${DOCK_CMDS.map(([k, ic, t, , cls], i) => `<button type="button" class="${cls || ""}" data-dc="${i}" title="${t} (${k})"><kbd>${k}</kbd><i>${ic}</i>${t}${cls === "talk" ? `<b class="rd-badge" hidden></b>` : ""}</button>`).join("")}</div>`;
    document.body.appendChild(dock);
    document.body.classList.add("has-dock");
    dock.querySelector(".rd-cmd").onclick = (e) => { const b = e.target.closest("[data-dc]"); if (b) DOCK_CMDS[+b.dataset.dc][3](); };
    dock.querySelector("#rdZones").onclick = (e) => { if (e.target.closest("[data-z]")) goView("view-workzone"); };
    renderDock();
    if (!st.loaded) loadAll();
  }
  function removeDock() {
    if (!dock) return;
    dock.remove(); dock = null;
    document.body.classList.remove("has-dock");
  }
  function renderDock() {
    if (!dock) return;
    const d = st.data || {}, site = d.site || {}, wx = st.wx, jobs = todayJobs();
    const free = site.lastIncidentDate ? Math.max(0, Math.floor((Date.parse(today()) - Date.parse(site.lastIncidentDate)) / 86400000)) : null;
    const risky = jobs ? jobs.filter((it) => it.risks && it.risks.length).length : null;
    const crew = jobs ? jobs.reduce((a, it) => a + (it.crew || 0), 0) : null;
    const gust = wx ? (wx.wg != null ? wx.wg : wx.ws) : null;
    const lv = (v, w, x) => (v == null ? "" : v >= x ? "d" : v >= w ? "a" : "");
    dock.querySelector("#rdRes").innerHTML =
      `<span title="최종 사고 기준일 ${esc(site.lastIncidentDate || "")}">🛡️ 무재해 <b class="g">${free ?? "–"}</b>일</span>` +
      `<span>📋 오늘 작업 <b>${jobs ? jobs.length : "–"}</b> · 위험 <b class="${risky ? "d" : ""}">${risky ?? "–"}</b></span>` +
      `<span>👷 투입 <b>${crew || "–"}</b>명</span>` +
      `<span>🌡️ 체감 <b class="${wx ? lv(wx.at, 33, 35) : ""}">${wx ? Math.round(wx.at) + "℃" : "–"}</b></span>` +
      `<span title="${wx && wx.wg != null ? "순간풍속(돌풍)" : "평균 풍속"}">💨 ${wx && wx.wg != null ? "순간" : "풍속"} <b class="${gust != null ? lv(gust, 10, 20) : ""}">${gust != null ? gust.toFixed(1) : "–"}</b>m/s</span>`;
    const ev = events();
    dock.querySelector("#rdLog").innerHTML = (ev.length ? ev.slice(0, 3) : [{ lv: "o", t: hm(new Date()), m: "✔ 특이사항 없음 — 오늘도 무재해!" }])
      .map((e) => `<div class="${e.k && !dockSeen[e.k] && Object.keys(dockSeen).length ? "new" : ""}"><span class="t">${esc(e.t)}</span><span class="${e.lv}">${esc(e.m)}</span></div>`).join("");
    ev.forEach((e) => { dockSeen[e.k] = 1; });
    const zs = st.zones.slice(0, 3);
    dock.querySelector("#rdZones").innerHTML = zs.map((z, i) => {
      const js = jobsIn(z), r = js.filter((it) => it.risks && it.risks.length).length;
      return `<button type="button" data-z="${i}" style="background-image:url('${esc(z.image)}')" title="${esc(z.name)} · 작업구역 탭 열기"><span>${esc(z.name)}</span><em>${jobs ? js.length : "–"}${r ? ` <b>⚠${r}</b>` : ""}</em></button>`;
    }).join("") || `<p>구역 정보 불러오는 중…</p>`;
    const mood = ev.some((e) => e.lv === "d") ? "d" : ev.some((e) => e.lv === "w") ? "c" : "";
    const lines = SAY[mood];
    const pt = dock.querySelector("#rdPt");
    pt.className = "rd-bay rd-pt " + mood;
    pt.innerHTML = `<img src="assets/${mood ? "mascot-stand" : "mascot-salute"}.webp" alt=""><span class="mood">${mood === "d" ? "경고" : mood === "c" ? "주의" : "평온"}</span><div class="nm">헌수호</div>`;
    pt.title = lines[Math.floor(Date.now() / 60000) % lines.length];
  }
  // 1:1 상담 새 답변 표시를 명령 버튼에도
  setInterval(() => {
    if (!dock) return;
    const src = document.querySelector(".talk-badge"), dst = dock.querySelector(".rd-badge");
    if (!dst) return;
    const on = src && !src.hidden && src.textContent.trim();
    dst.hidden = !on; if (on) dst.textContent = src.textContent.trim();
  }, 3000);

  /* ---------- 시작 ---------- */
  function start() {
    addSetBtn();
    addSkinBtn();
    if (skinOn() && window.innerWidth >= MIN_W) buildDock();
    setInterval(() => { if (dock || root) loadAll(); }, 10 * 60 * 1000);
    setInterval(renderDock, 60 * 1000);
    let want = false;
    try { want = new URLSearchParams(location.search).get("console") === "1" || localStorage.getItem(LS) === "1"; } catch (e) {}
    if (!want || window.innerWidth < MIN_W) return;
    // 인트로가 끝난 뒤에 켠다
    let n = 0;
    const wait = setInterval(() => {
      n++;
      const intro = document.documentElement.classList.contains("intro-pending") || document.querySelector(".hse-intro");
      if (!intro || n > 240) { clearInterval(wait); enter(true); }
    }, 500);
  }
  window.hseConsole = { enter: () => enter(true), exit: () => exit(true) };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
