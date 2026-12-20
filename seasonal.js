/* =========================================================
   계절·행사 효과 (정해진 기간에만 자동으로 나타났다가 사라짐)
   - 지금: 성탄절(12/20~12/26) — 눈 내림 + 배너 아래 반짝이 전구
   - 기간·효과는 아래 SEASONS 에서 고친다 (날짜는 바그다드 기준 MM-DD)
   - ⚙ 설정 → '계절 효과 끄기' 로 이 PC에서 끌 수 있음 · 움직임 줄이기 설정이면 눈은 멈춘 채로 옅게만
   ========================================================= */
(function seasonalFx() {
  const SEASONS = [
    { id: "xmas", from: "12-20", to: "12-26", snow: true, lights: true, label: "❄️ 성탄 효과" },
  ];
  const LS = "hseSeasonOff";
  const md = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Baghdad", month: "2-digit", day: "2-digit" }).format(new Date());
  const season = SEASONS.find((s) => (s.from <= s.to ? md >= s.from && md <= s.to : md >= s.from || md <= s.to));
  const params = new URLSearchParams(location.search);
  const forced = params.get("season");   // 미리보기용: ?season=xmas
  const S = forced ? SEASONS.find((s) => s.id === forced) : season;
  if (!S) return;

  const MOBILE = /\/m\/(index\.html)?$/.test(location.pathname);   // 모바일 화면(m/): 눈만, 메뉴·시트 아래로
  const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  let off = false; try { off = localStorage.getItem(LS) === S.id; } catch (e) {}

  const css = document.createElement("style");
  css.textContent = `
    .sx-snow { position: fixed; inset: 0; z-index: 310; pointer-events: none; }
    .sx-lights { position: fixed; left: 0; right: 0; top: var(--hdr, 0px); height: 34px; z-index: 310; pointer-events: none; overflow: hidden; }
    .sx-lights svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
    .sx-bulb { position: absolute; width: 8px; height: 12px; margin-left: -4px; border-radius: 50% 50% 45% 45%; background: var(--c);
      box-shadow: 0 0 6px 2px var(--c), 0 0 16px 3px var(--c); animation: sxTw 2.4s ease-in-out infinite; animation-delay: var(--d); }
    .sx-bulb::before { content: ""; position: absolute; left: 1px; top: -4px; width: 6px; height: 5px; border-radius: 1px; background: #2a3a2a; }
    @keyframes sxTw { 0%, 100% { opacity: 1; filter: brightness(1.15); } 50% { opacity: .35; filter: brightness(.7); box-shadow: 0 0 3px 1px var(--c); } }
    html[data-theme="light"] .sx-bulb::before { background: #556b55; }
    body.cmd-on .sx-snow, body.cmd-on .sx-lights, body.bg-reveal .sx-lights { display: none; }
    @media (prefers-reduced-motion: reduce) { .sx-bulb { animation: none; } }
    @media print { .sx-snow, .sx-lights { display: none; } }`;
  if (MOBILE) css.textContent += ".sx-snow { z-index: 45; }";
  document.head.appendChild(css);

  let snowEl = null, lightsEl = null, raf = 0;

  /* ---- 눈 ---- */
  function startSnow() {
    if (snowEl || !S.snow) return;
    snowEl = document.createElement("canvas"); snowEl.className = "sx-snow"; snowEl.setAttribute("aria-hidden", "true");
    document.body.appendChild(snowEl);
    const g = snowEl.getContext("2d");
    let W = 0, H = 0, flakes = [];
    const light = () => document.documentElement.getAttribute("data-theme") === "light";
    function size() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = innerWidth; H = innerHeight; snowEl.width = W * dpr; snowEl.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.round(Math.min(140, Math.max(40, (W * H) / 14000)));
      while (flakes.length < n) flakes.push(mk(true)); flakes.length = n;
    }
    function mk(any) {
      const r = 0.8 + Math.random() * 2.4;
      return { x: Math.random() * W, y: any ? Math.random() * H : -6, r, vy: 0.35 + r * 0.32, sw: Math.random() * 6.28, a: 0.35 + Math.random() * 0.5 };
    }
    size(); window.addEventListener("resize", size);
    let last = 0;
    function frame(t) {
      raf = requestAnimationFrame(frame);
      if (t - last < 33) return;   // 약 30fps (가볍게)
      const dt = Math.min(3, (t - last) / 16.7 || 1); last = t;
      g.clearRect(0, 0, W, H);
      const col = light() ? "150,175,200" : "255,255,255";
      for (const f of flakes) {
        if (!reduce) { f.y += f.vy * dt; f.sw += 0.02 * dt; f.x += Math.sin(f.sw) * 0.35 * dt; }
        if (f.y > H + 6) Object.assign(f, mk(false));
        if (f.x < -6) f.x = W + 6; else if (f.x > W + 6) f.x = -6;
        g.beginPath(); g.fillStyle = `rgba(${col},${f.a})`; g.arc(f.x, f.y, f.r, 0, 6.283); g.fill();
      }
      if (reduce) cancelAnimationFrame(raf);
    }
    raf = requestAnimationFrame(frame);
    document.addEventListener("visibilitychange", () => {
      if (!snowEl) return;
      if (document.hidden) cancelAnimationFrame(raf); else if (!reduce) raf = requestAnimationFrame(frame);
    });
  }

  /* ---- 전구 줄 ---- */
  function startLights() {
    if (lightsEl || !S.lights || MOBILE) return;
    lightsEl = document.createElement("div"); lightsEl.className = "sx-lights"; lightsEl.setAttribute("aria-hidden", "true");
    document.body.appendChild(lightsEl);
    const COLS = ["#ff5a5a", "#ffd166", "#5fd68f", "#4fb4ff", "#ff9ad5"];
    function draw() {
      const W = innerWidth, step = W < 900 ? 46 : 58, sag = 7;
      const y = (x) => 6 + sag * (0.5 - 0.5 * Math.cos((x / (step * 4)) * Math.PI * 2));
      let d = "M0," + y(0).toFixed(1);
      for (let x = 8; x <= W + 8; x += 8) d += " L" + x + "," + y(x).toFixed(1);
      let bulbs = "";
      for (let x = step / 2, i = 0; x < W; x += step, i++)
        bulbs += `<span class="sx-bulb" style="left:${x}px;top:${(y(x) + 3).toFixed(1)}px;--c:${COLS[i % COLS.length]};--d:${((i * 0.37) % 2.4).toFixed(2)}s"></span>`;
      lightsEl.innerHTML = `<svg aria-hidden="true"><path d="${d}" fill="none" stroke="rgba(30,45,30,.95)" stroke-width="2"/></svg>${bulbs}`;
    }
    draw(); window.addEventListener("resize", draw);
  }

  function stopAll() {
    cancelAnimationFrame(raf);
    snowEl && snowEl.remove(); lightsEl && lightsEl.remove(); snowEl = lightsEl = null;
  }
  const startAll = () => { startSnow(); startLights(); };

  /* ---- ⚙ 설정 메뉴 버튼 ---- */
  function addBtn() {
    const menu = document.getElementById("setMenu");
    if (!menu || document.getElementById("seasonToggle")) return;
    const b = document.createElement("button");
    b.type = "button"; b.className = "set-item"; b.id = "seasonToggle";
    const sync = () => { b.innerHTML = `${S.label} ${off ? "켜기" : "끄기"}<small>${off ? "눈·전구 효과를 다시 보여줘요" : "성탄 기간(12/20~12/26)에만 나와요 · 이 PC에 기억"}</small>`; };
    b.onclick = () => {
      off = !off;
      try { if (off) localStorage.setItem(LS, S.id); else localStorage.removeItem(LS); } catch (e) {}
      off ? stopAll() : startAll(); sync();
    };
    const ref = document.getElementById("alertReset");
    ref ? ref.before(b) : menu.appendChild(b);
    sync();
  }

  function init() {
    addBtn();
    if (off) return;
    // 인트로가 끝난 뒤에 시작
    let n = 0;
    const wait = setInterval(() => {
      n++;
      if (!(document.documentElement.classList.contains("intro-pending") || document.querySelector(".hse-intro")) || n > 240) { clearInterval(wait); startAll(); }
    }, 500);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
