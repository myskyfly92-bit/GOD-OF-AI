/* ==========================================================
   시험 인트로 5종 (⚙ 설정 › 인트로 에서 '(시험)'으로 고를 수 있음, 기본은 레이더)
   drone · crane · sky · pledge · kinetic — script.js 의 intro() 가 부른다
   ========================================================== */
(function () {
  const LAT = typeof BISMAYAH_LAT !== "undefined" ? BISMAYAH_LAT : 33.193;
  const LON = typeof BISMAYAH_LON !== "undefined" ? BISMAYAH_LON : 44.618;
  const START = new Date("2012-05-30T00:00:00+03:00");
  const D2R = Math.PI / 180;
  const getJson = (u, ms) => Promise.race([fetch(u, { cache: "no-cache" }).then((r) => (r.ok ? r.json() : null)), new Promise((r) => setTimeout(() => r(null), ms || 4000))]).catch(() => null);
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  // 공통: 오늘 숫자 (무재해 · 착공 · 날씨)
  let siteP = null;
  const site = () => siteP || (siteP = Promise.all([
    getJson("data.json"),
    getJson(`https://api.open-meteo.com/v1/forecast?latitude=${LAT}&longitude=${LON}&current=temperature_2m,wind_speed_10m,wind_direction_10m,cloud_cover&wind_speed_unit=ms&timezone=Asia%2FBaghdad`, 3000),
  ]).then(([d, w]) => {
    const s0 = d && d.site && d.site.lastIncidentDate;
    return { free: s0 ? Math.max(0, Math.floor((Date.now() - new Date(s0 + "T00:00:00")) / 864e5)) : null, day: Math.floor((Date.now() - START) / 864e5) + 1, wx: w && w.current ? w.current : null };
  }));
  site();
  const css = (t) => { const s = document.createElement("style"); s.textContent = t; document.head.appendChild(s); };
  const bagTime = (d) => { try { return new Date(d || Date.now()).toLocaleTimeString("en-GB", { timeZone: "Asia/Baghdad", hour: "2-digit", minute: "2-digit", hour12: false }); } catch (e) { return "--:--"; } };

  /* =====================================================
     1) 드론 FPV 비행 — 위성사진을 3D 바닥으로, 드론 조종 화면(OSD)과 함께 하강·착륙
     ===================================================== */
  css(`
  .hse-intro.drone-mode { background:#05090d; display:block; overflow:hidden; }
  .dr-root { position:absolute; inset:0; perspective:900px; perspective-origin:50% 38%; overflow:hidden;
    background:linear-gradient(#7fa9cf 0%, #b9cfdf 26%, #e6dccb 40%, #e6dccb 100%); }
  .dr-world { position:absolute; left:50%; top:58%; width:0; height:0; transform-style:preserve-3d; }
.dr-ground { position:absolute; width:16000px; height:16000px; left:-8000px; top:-8000px; transform-style:preserve-3d; }
  .dr-tile { position:absolute; width:1001px; height:1001px; background-color:#c9b591;
    background-image:repeating-linear-gradient(17deg, rgba(120,95,60,.16) 0 2px, transparent 2px 46px), repeating-linear-gradient(-71deg, rgba(120,95,60,.12) 0 2px, transparent 2px 80px), radial-gradient(circle at 30% 40%, rgba(150,125,85,.35), transparent 60%); }
  .dr-sat { position:absolute; width:4800px; height:2700px; left:5600px; top:6650px; background:center/cover no-repeat; box-shadow:0 0 120px 60px rgba(196,180,145,.9); }
  .dr-pin { position:absolute; left:8000px; top:8000px; width:0; height:0; }
  .dr-pin i { position:absolute; left:-90px; top:-90px; width:180px; height:180px; border:6px solid #3dffa0; border-radius:50%; box-shadow:0 0 30px #3dffa0; animation:drPin 1.4s ease-out infinite; }
  .dr-pin b { position:absolute; left:-40px; top:-40px; width:80px; height:80px; border:6px solid #fff; border-radius:50%; background:rgba(61,255,160,.35); }
  .dr-pin span { position:absolute; left:110px; top:-60px; white-space:nowrap; font:900 64px 'Noto Sans KR',sans-serif; color:#fff; text-shadow:0 4px 14px rgba(0,0,0,.7); }
  @keyframes drPin { from { transform:scale(.6); opacity:1; } to { transform:scale(1.8); opacity:0; } }
  .dr-gl { position:absolute; inset:0; width:100%; height:100%; }
  .dr-label { position:absolute; left:0; top:0; pointer-events:none; transition:opacity .4s; opacity:0; }
  .dr-label i { position:absolute; left:-7px; top:-7px; width:14px; height:14px; border-radius:50%; background:#3dffa0; box-shadow:0 0 0 3px rgba(255,255,255,.9), 0 0 14px #3dffa0; }
  .dr-label span { position:absolute; left:16px; top:-34px; white-space:nowrap; font:800 15px 'Noto Sans KR',sans-serif; color:#fff; background:rgba(0,0,0,.45); padding:3px 9px; border-left:3px solid #3dffa0; text-shadow:0 1px 2px #000; }
  .dr-haze { position:absolute; inset:0; pointer-events:none; background:linear-gradient(rgba(214,222,226,.0) 0%, rgba(220,214,196,.85) 33%, rgba(220,214,196,0) 52%); }
  .dr-osd { position:absolute; inset:0; pointer-events:none; color:#fff; font:700 13px 'JetBrains Mono',monospace; text-shadow:0 1px 2px #000, 0 0 6px rgba(0,0,0,.6); letter-spacing:.04em; }
  .dr-osd .row { position:absolute; display:flex; gap:22px; align-items:center; }
  .dr-osd .tl { left:28px; top:22px; } .dr-osd .tr { right:28px; top:22px; } .dr-osd .bl { left:28px; bottom:26px; } .dr-osd .br { right:28px; bottom:26px; }
  .dr-osd .rec::before { content:"●"; color:#ff3b30; margin-right:6px; animation:btBlink 1s steps(2) infinite; }
  .dr-osd .k { font-size:10.5px; opacity:.75; margin-right:4px; }
  .dr-osd .big { font-size:17px; }
  .dr-bat { display:inline-block; width:26px; height:12px; border:2px solid #fff; border-radius:2px; position:relative; vertical-align:-2px; margin-right:5px; }
  .dr-bat::after { content:""; position:absolute; right:-5px; top:2px; width:3px; height:5px; background:#fff; }
  .dr-bat i { position:absolute; left:1px; top:1px; bottom:1px; background:#3dffa0; }
  .dr-tape { position:absolute; left:50%; top:20px; width:420px; height:30px; margin-left:-210px; overflow:hidden; -webkit-mask-image:linear-gradient(90deg, transparent, #000 20%, #000 80%, transparent); }
  .dr-tape div { position:absolute; top:0; white-space:nowrap; font:700 12px 'JetBrains Mono',monospace; }
  .dr-tape div span { display:inline-block; width:40px; text-align:center; }
  .dr-tape::after { content:"▼"; position:absolute; left:50%; top:16px; transform:translateX(-50%); font-size:10px; color:#3dffa0; }
  .dr-ret { position:absolute; left:50%; top:50%; width:120px; height:120px; margin:-60px; }
  .dr-ret::before, .dr-ret::after { content:""; position:absolute; background:rgba(255,255,255,.85); box-shadow:0 0 3px #000; }
  .dr-ret::before { left:0; right:0; top:50%; height:2px; margin-top:-1px; -webkit-mask-image:linear-gradient(90deg, #000 30%, transparent 30% 70%, #000 70%); }
  .dr-ret::after { top:0; bottom:0; left:50%; width:2px; margin-left:-1px; -webkit-mask-image:linear-gradient(#000 30%, transparent 30% 70%, #000 70%); }
  .dr-ladder { position:absolute; left:50%; top:50%; width:300px; height:0; margin-left:-150px; }
  .dr-ladder i { position:absolute; left:0; right:0; height:0; border-top:2px solid rgba(255,255,255,.55); -webkit-mask-image:linear-gradient(90deg, #000 25%, transparent 25% 75%, #000 75%); }
  .dr-ladder em { position:absolute; right:-34px; font-style:normal; font-size:10px; transform:translateY(-50%); }
  .dr-msg { position:absolute; left:50%; top:63%; transform:translateX(-50%); font:800 15px 'JetBrains Mono',monospace; letter-spacing:.2em; padding:6px 14px; background:rgba(0,0,0,.45); border:1px solid rgba(255,255,255,.4); white-space:nowrap; }
  .dr-msg.warn { color:#ffd200; border-color:#ffd200; animation:btBlink .6s steps(2) infinite; } .dr-msg.ok { color:#3dffa0; border-color:#3dffa0; animation:none; }
  .dr-frame { position:absolute; inset:14px; border:2px solid rgba(255,255,255,.18); border-radius:6px; pointer-events:none; }
  .hse-intro.drone-mode.dr-end .dr-root { filter:brightness(.0); transition:filter .9s ease .2s; }
  `);
  window.hseDroneIntro = function (el, done, timers) {
    el.classList.add("drone-mode");
    const at = (ms, fn) => timers.push(setTimeout(fn, ms));
    let stop = false; el.__onDone = () => { stop = true; };
    const box = document.createElement("div");
    const ladder = [-20, -10, 10, 20].map((p) => `<i style="top:${p * -6}px"></i><em style="top:${p * -6}px">${p}</em>`).join("");
    box.innerHTML = `<div class="dr-root"><canvas class="dr-gl"></canvas><div class="dr-label"><i></i><span>비스마야 현장 · BISMAYAH SITE</span></div></div>
      <div class="dr-osd"><div class="dr-frame"></div>
        <div class="row tl"><span class="rec">REC <span class="dr-rt">00:00</span></span><span>4K 30</span><span>N-MODE</span></div>
        <div class="dr-tape"><div></div></div>
        <div class="row tr"><span><span class="k">GPS</span>18</span><span><span class="k">RC</span>▮▮▮▮</span><span><span class="dr-bat"><i style="width:84%"></i></span>87%</span></div>
        <div class="dr-ladder">${ladder}</div><div class="dr-ret"></div>
        <div class="dr-msg">TAKE-OFF CHECK · 비스마야로 이동</div>
        <div class="row bl"><span><span class="k">H</span><span class="big dr-h">--</span>m</span><span><span class="k">D</span><span class="dr-d">--</span>km</span><span><span class="k">H.S</span><span class="dr-hs">0.0</span>m/s</span><span><span class="k">V.S</span><span class="dr-vs">0.0</span>m/s</span><span><span class="k">GIMBAL</span><span class="dr-gb">0</span>°</span></div>
        <div class="row br"><span class="dr-wx"><span class="k">WIND</span>-- </span><span class="dr-clock"></span></div>
      </div>`;
    el.appendChild(box);
    const $ = (s) => box.querySelector(s);
    site().then((s) => { if (stop || !s.wx) return; const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"]; $(".dr-wx").innerHTML = `<span class="k">WIND</span>${s.wx.wind_speed_10m.toFixed(1)} m/s ${dirs[Math.round(s.wx.wind_direction_10m / 45) % 8]} · ${Math.round(s.wx.temperature_2m)}℃`; });
    $(".dr-clock").textContent = bagTime() + " AST";
    const tape = $(".dr-tape div"); let th = ""; for (let i = -2; i < 22; i++) { const h = ((i * 30) % 360 + 360) % 360; th += `<span>${h === 0 ? "N" : h === 90 ? "E" : h === 180 ? "S" : h === 270 ? "W" : h}</span><span>·</span><span>·</span>`; } tape.innerHTML = th;

    // ---- WebGL: 화면 점마다 카메라 광선이 땅(높이 0)에 닿는 곳을 구해 위성사진/사막을 칠한다 ----
    const cv = $(".dr-gl"), gl = cv.getContext("webgl", { antialias: false, preserveDrawingBuffer: false });
    if (!gl) { at(400, done); return; }
    const VS = "attribute vec2 p; varying vec2 v; void main(){ v=p; gl_Position=vec4(p,0.,1.); }";
    const FS = `precision highp float; varying vec2 v;
      uniform vec3 cam; uniform float yaw, pitch, aspect, tanf, tm, hasTex; uniform sampler2D tex; uniform vec2 halfX;
      float h21(vec2 q){ return fract(sin(dot(q, vec2(127.1,311.7)))*43758.5453); }
      float n2(vec2 q){ vec2 i=floor(q), f=fract(q); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
      void main(){
        float cp=cos(pitch), sp=sin(pitch), cy=cos(yaw), sy=sin(yaw);
        vec3 f=vec3(sy*cp, cy*cp, -sp), r=vec3(cy,-sy,0.), u=cross(r,f);
        vec3 d=normalize(f + v.x*tanf*aspect*r + v.y*tanf*u);
        vec3 sky=mix(vec3(.05,.10,.15), vec3(.01,.03,.07), clamp(d.z*2.5,0.,1.));
        if(d.z > -0.0005){ gl_FragColor=vec4(sky,1.); return; }
        float t=-cam.z/d.z; vec2 P=cam.xy+t*d.xy;
        // 바깥: 디지털 지형 격자 (어두운 바탕 + 청록 선)
        float n=n2(P/1400.)*.7+n2(P/300.)*.3;
        vec3 g=vec3(.035,.07,.095)+vec3(.02,.04,.05)*n;
        float aa=max(1.5, t*.0018);
        vec2 q1=abs(fract(P/250.+.5)-.5)*250.; float l1=1.-smoothstep(0.,aa,min(q1.x,q1.y));
        vec2 q2=abs(fract(P/1000.+.5)-.5)*1000.; float l2=1.-smoothstep(0.,aa*1.6,min(q2.x,q2.y));
        g+=vec3(.16,.55,.75)*(l1*.35+l2*.6)*smoothstep(30000.,2000.,t);
        if(hasTex>.5){
          vec2 uv=vec2(P.x/(2.*halfX.x)+.5, .5-P.y/(2.*halfX.y));
          vec2 e=min(uv,1.-uv); float ed=min(e.x,e.y);
          if(ed>0.){ g=mix(g, texture2D(tex, uv).rgb, smoothstep(0.,.006,ed)); }
          float edge=1.-smoothstep(0., aa*2.5/(2.*halfX.x), abs(ed));   // 스캔 구역 테두리 빛
          g+=vec3(.24,1.,.63)*edge*.9;
        }
        float rd=length(P); float pu=fract(tm*.7);
        float ring=smoothstep(4.,0.,abs(rd-(40.+pu*160.)))*(1.-pu) + smoothstep(3.,0.,abs(rd-34.));
        g=mix(g, vec3(.24,1.,.63), clamp(ring,0.,1.)*.9);
        float fog=1.-exp(-t/30000.);
        gl_FragColor=vec4(mix(g, vec3(.05,.10,.15), fog), 1.);
      }`;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(s)); return s; };
    const pg = gl.createProgram(); gl.attachShader(pg, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pg, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pg); gl.useProgram(pg);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pg, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = {}; ["cam", "yaw", "pitch", "aspect", "tanf", "tm", "hasTex", "tex", "halfX"].forEach((k) => (U[k] = gl.getUniformLocation(pg, k)));
    const HALF = [2500, 1406];   // 위성사진 한 장이 덮는 땅 (가로 5 km 가정, 현장이 가운데)
    gl.uniform2f(U.halfX, HALF[0], HALF[1]); gl.uniform1f(U.hasTex, 0);
    (async () => {
      for (let y = new Date().getFullYear(); y >= 2020; y--) {
        const im = await new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = `assets/sat-${y}.webp`; });
        if (im && !stop) {
          const tx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tx);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          gl.uniform1i(U.tex, 0); gl.uniform1f(U.hasTex, 1); return;
        }
      }
    })();
    let W = 0, H = 0;
    const size = () => { const d = Math.min(1.5, window.devicePixelRatio || 1); W = el.clientWidth; H = el.clientHeight; cv.width = W * d; cv.height = H * d; gl.viewport(0, 0, cv.width, cv.height); };
    size(); window.addEventListener("resize", size);
    const FOV = 62 * D2R, TANF = Math.tan(FOV / 2);
    // 카메라 길 (미터): 남쪽 7 km · 고도 900 m 에서 출발 → 현장으로 → 수직으로 내려다보며 착륙
    const DUR = 8200, t0 = performance.now();
    const K = [   // t, x, y, 고도, 내려다보는 각(°), 방향(°)
      [0.00, 900, -10500, 2700, 20, -12],
      [0.50, 250, -3600, 1700, 30, -4],
      [0.80, 0, -700, 1150, 58, 0],
      [1.00, 0, -10, 760, 89, 0],
    ];
    const camAt = (u) => { let i = 0; while (i < K.length - 2 && u > K[i + 1][0]) i++; const a = K[i], b = K[i + 1], f = ease(clamp((u - a[0]) / (b[0] - a[0]), 0, 1)); return a.map((x, j) => lerp(x, b[j], f)); };
    const lbl = $(".dr-label");
    let prev = null, prevT = t0, landed = false, sp1 = 0, vs1 = 0;
    const frame = (now) => {
      if (stop) return;
      const u = clamp((now - t0) / DUR, 0, 1), c = camAt(u);
      const wob = landed ? 0 : Math.sin(now / 260) * 0.25 + Math.sin(now / 97) * 0.12;
      const yaw = (c[5] + wob * 0.6) * D2R, pitch = (c[4] + wob) * D2R;
      gl.uniform3f(U.cam, c[1], c[2], c[3]); gl.uniform1f(U.yaw, yaw); gl.uniform1f(U.pitch, pitch);
      gl.uniform1f(U.aspect, W / H); gl.uniform1f(U.tanf, TANF); gl.uniform1f(U.tm, (now - t0) / 1000);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      // 현장 이름표: 땅의 (0,0) 을 화면에 투영
      const cp = Math.cos(pitch), sp = Math.sin(pitch), cy = Math.cos(yaw), sy = Math.sin(yaw);
      const f = [sy * cp, cy * cp, -sp], r = [cy, -sy, 0], up = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
      const q = [-c[1], -c[2], -c[3]], zf = q[0] * f[0] + q[1] * f[1] + q[2] * f[2];
      if (zf > 1) { const x = (q[0] * r[0] + q[1] * r[1] + q[2] * r[2]) / zf / (TANF * W / H), y = (q[0] * up[0] + q[1] * up[1] + q[2] * up[2]) / zf / TANF; lbl.style.transform = `translate(${(x + 1) / 2 * W}px, ${(1 - y) / 2 * H}px)`; lbl.style.opacity = u > 0.15 ? 1 : 0; } else lbl.style.opacity = 0;
      const dt = Math.max(16, now - prevT) / 1000;
      if (prev) { sp1 = lerp(sp1, clamp(Math.hypot(c[1] - prev[1], c[2] - prev[2]) / dt / 120, 0, 22), 0.08); vs1 = lerp(vs1, clamp((c[3] - prev[3]) / dt / 40, -8, 8), 0.08); $(".dr-hs").textContent = (landed ? 0 : sp1).toFixed(1); $(".dr-vs").textContent = (landed ? 0 : vs1).toFixed(1); }
      prev = c; prevT = now;
      $(".dr-h").textContent = (landed ? 0 : Math.max(0.4, (c[3] - 745) / 15)).toFixed(1); $(".dr-d").textContent = (Math.hypot(c[1], c[2]) / 4000).toFixed(2); $(".dr-gb").textContent = "-" + Math.round(c[4]);
      tape.style.left = `${210 - 40 * 3 * (2 + ((360 + c[5]) % 360) / 30) - 20}px`;
      $(".dr-ladder").style.transform = `translateY(${(c[4] - 30) * 2}px) rotate(${c[5] * 0.6}deg)`;
      $(".dr-rt").textContent = "00:" + String(Math.floor((now - t0) / 1000)).padStart(2, "0");
      if (u < 1 || !landed) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    at(2400, () => { $(".dr-msg").textContent = "APPROACHING BISMAYAH SITE · 현장 접근"; });
    at(5600, () => { const m = $(".dr-msg"); m.textContent = "LANDING · 착륙 중"; m.classList.add("warn"); });
    at(DUR + 120, () => { landed = true; const m = $(".dr-msg"); m.classList.remove("warn"); m.classList.add("ok"); m.textContent = "LANDED · MOTORS STOPPED · 오늘도 안전 착륙"; });
    at(DUR + 1500, () => el.classList.add("dr-end"));
    at(DUR + 2300, done);
  };

  /* =====================================================
     2) 타워크레인 — 카메라가 마스트를 타고 오르고, 훅이 '무재해' 블록을 흔들리며 옮겨 쌓는다
     ===================================================== */
  css(`
  .hse-intro.crane-mode { background:#0d1622; display:block; overflow:hidden; }
  .cr-cv { position:absolute; inset:0; width:100%; height:100%; }
  .cr-lmi { position:absolute; right:26px; top:22px; font:700 12px 'JetBrains Mono',monospace; color:#ffd200; background:rgba(10,14,20,.72); border:1px solid rgba(255,210,0,.45); border-radius:4px; padding:8px 12px; line-height:1.7; letter-spacing:.06em; }
  .cr-lmi b { color:#fff; } .cr-lmi .bar { display:block; height:5px; margin-top:4px; background:rgba(255,255,255,.12); border-radius:3px; overflow:hidden; } .cr-lmi .bar i { display:block; height:100%; background:linear-gradient(90deg,#3dffa0,#ffd200); }
  .cr-cap { position:absolute; left:0; right:0; bottom:0; padding:80px 0 7% 6%; background:linear-gradient(transparent, rgba(8,12,20,.8)); text-align:left; opacity:0; transform:translateY(14px); transition:opacity .6s, transform .6s; pointer-events:none; }
  .cr-cap.on { opacity:1; transform:none; }
  .cr-cap b { display:block; font:900 clamp(26px,3.6vw,48px) 'Noto Sans KR',sans-serif; color:#fff; text-shadow:0 4px 18px rgba(0,0,0,.6); }
  .cr-cap span { display:block; margin-top:8px; font:600 clamp(13px,1.3vw,17px) 'Noto Sans KR',sans-serif; color:#ffd98a; letter-spacing:.04em; }
  .cr-tag { position:absolute; left:26px; top:22px; font:800 12px 'JetBrains Mono',monospace; letter-spacing:.2em; color:#ffd200; }
  .hse-intro.crane-mode.cr-out { opacity:0; transition:opacity .9s ease; }
  `);
  window.hseCraneIntro = function (el, done, timers) {
    el.classList.add("crane-mode");
    const at = (ms, fn) => timers.push(setTimeout(fn, ms));
    let stop = false; el.__onDone = () => { stop = true; };
    const box = document.createElement("div");
    box.innerHTML = `<canvas class="cr-cv"></canvas><div class="cr-tag">▲ TOWER CRANE · BISMAYAH NEW CITY</div>
      <div class="cr-lmi">LOAD <b class="cr-load">2.4</b> t · RADIUS <b class="cr-rad">--</b> m<br>HOOK H <b class="cr-hh">--</b> m · WIND <b class="cr-wind">--</b> m/s<span class="bar"><i class="cr-bar" style="width:20%"></i></span></div>
      <div class="cr-cap"><b class="cr-capb">오늘도 무재해</b><span>안전하게 들어 올리고, 안전하게 내려놓습니다 · Lift safe, land safe</span></div>`;
    el.appendChild(box);
    const $ = (q) => box.querySelector(q);
    const cv = $(".cr-cv"), ctx = cv.getContext("2d");
    let W = 0, H = 0, dpr = 1;
    const size = () => { dpr = Math.min(2, window.devicePixelRatio || 1); W = el.clientWidth; H = el.clientHeight; cv.width = W * dpr; cv.height = H * dpr; };
    size(); window.addEventListener("resize", size);
    const S = { free: null, day: Math.floor((Date.now() - START) / 864e5) + 1, wx: null };
    site().then((s) => { Object.assign(S, s); if (s.wx) $(".cr-wind").textContent = s.wx.wind_speed_10m.toFixed(1); });
    // 장면 치수 (화면 높이 기준)
    const G = () => H * 0.9;                       // 땅의 화면 위치 (카메라 0일 때)
    const MX = () => W * 0.2, MH = () => H * 1.55; // 마스트 위치 · 높이
    const TX = () => W * 0.7;                      // 블록을 놓을 곳
    const BW = () => Math.min(300, W * 0.2), BH = () => BW() * 0.32;
    const stackTop = () => 230 + BH() * 2;          // 건물 + 블록 2개 높이
    let camY = 0, trolley = 0, hookY = 0, th = 0, om = 0, landed = 0, shake = 0;
    const parts = [];
    const t0 = performance.now();
    // 시간표
    const T1 = 2600, T2 = 4700, T3 = 7000;
    const sy = (y) => G() - (y - camY) + (shake ? (Math.random() - 0.5) * shake : 0);   // 세계 높이 → 화면 y
    const lat = (x0, y0, x1, y1, w, n) => {   // 사다리꼴 격자 (두 선 + 지그재그)
      const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L, px = -uy * w, py = ux * w, k = Math.max(2, Math.round(L / n));
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.moveTo(x0 + px, y0 + py); ctx.lineTo(x1 + px, y1 + py);
      for (let i = 0; i < k; i++) { const a = i / k, b = (i + 1) / k; ctx.moveTo(x0 + dx * a + (i % 2 ? px : 0), y0 + dy * a + (i % 2 ? py : 0)); ctx.lineTo(x0 + dx * b + (i % 2 ? 0 : px), y0 + dy * b + (i % 2 ? 0 : py)); }
      ctx.stroke();
    };
    const block = (cx, topY, w, h, big, small, glow) => {
      ctx.save();
      const g = ctx.createLinearGradient(0, topY, 0, topY + h); g.addColorStop(0, "#d7d9dc"); g.addColorStop(1, "#9ea3aa");
      ctx.fillStyle = g; ctx.fillRect(cx - w / 2, topY, w, h);
      ctx.fillStyle = "#ffd200"; ctx.fillRect(cx - w / 2, topY, w, 6); ctx.fillRect(cx - w / 2, topY + h - 6, w, 6);
      ctx.strokeStyle = "rgba(0,0,0,.35)"; ctx.lineWidth = 1; ctx.strokeRect(cx - w / 2 + .5, topY + .5, w - 1, h - 1);
      if (glow) { ctx.shadowColor = "#3dffa0"; ctx.shadowBlur = 24 * glow; ctx.strokeStyle = `rgba(61,255,160,${glow})`; ctx.lineWidth = 3; ctx.strokeRect(cx - w / 2, topY, w, h); ctx.shadowBlur = 0; }
      ctx.fillStyle = "#1b2430"; ctx.textAlign = "center"; ctx.font = `900 ${Math.round(h * 0.38)}px 'Noto Sans KR',sans-serif`; ctx.fillText(big, cx, topY + h * 0.56);
      ctx.font = `700 ${Math.round(h * 0.17)}px 'JetBrains Mono',monospace`; ctx.fillStyle = "#3a4656"; ctx.fillText(small, cx, topY + h * 0.82);
      ctx.restore();
    };
    // 멀리 보이는 아파트 실루엣 (고정 무늬)
    const city = []; { let x = -50, k = 7; while (x < 4000) { k = (k * 9301 + 49297) % 233280; const w = 40 + (k % 50), h = 90 + (k % 130); city.push([x, w, h, k]); x += w + 8 + (k % 30); } }
    let last = t0;
    const frame = (now) => {
      if (stop) return;
      const t = now - t0, dt = Math.min(40, now - last) / 1000; last = now;
      const mx = MX(), mh = MH(), tx = TX(), bw = BW(), bh = BH(), top = stackTop();
      // ---- 움직임 ----
      const tr0 = mx + 170, tr1 = tx;
      let ta = 0;   // 트롤리 가속도 (흔들림 원인)
      const prevTr = trolley;
      if (t < T1) { trolley = tr0; const u = ease(t / T1); hookY = lerp(40, mh - 300, u); camY = Math.max(0, hookY - H * 0.42); }
      else if (t < T2) { const u = ease((t - T1) / (T2 - T1)); trolley = lerp(tr0, tr1, u); hookY = mh - 300; camY = Math.max(0, hookY - H * 0.42); }
      else if (t < T3) { const u = ease((t - T2) / (T3 - T2)); trolley = tr1; hookY = lerp(mh - 300, top + bh + 26, u); camY = Math.max(0, lerp(mh - 300 - H * 0.42, top - H * 0.3, u)); }
      else { trolley = tr1; hookY = top + bh + 26; if (!landed) { landed = now; shake = 10; for (let i = 0; i < 40; i++) parts.push({ x: tr1 + (Math.random() - 0.5) * bw, y: top, vx: (Math.random() - 0.5) * 160, vy: Math.random() * 90 + 20, l: 1 }); } }
      const v = (trolley - prevTr) / Math.max(dt, 1e-3); frame.v0 = frame.v0 || 0; ta = (v - frame.v0) / Math.max(dt, 1e-3); frame.v0 = v;
      const L = Math.max(60, mh - 40 - hookY);
      const gpx = 9.8 * 70;   // 화면 px 기준 중력
      const acc = -(gpx / L) * Math.sin(th) - (ta * 0.35 / L) * Math.cos(th) - om * 2.2;
      om += acc * dt; th += om * dt; th = clamp(th, -0.22, 0.22);
      if (landed) { th *= 0.85; om *= 0.8; shake *= 0.85; if (shake < 0.3) shake = 0; }
      // ---- 그리기 ----
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const sky = ctx.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, "#0e1c33"); sky.addColorStop(0.55, "#3a4f78"); sky.addColorStop(0.85, "#e0915a"); sky.addColorStop(1, "#f2c27b");
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
      // 해
      const sunY = H * 0.78 + camY * 0.15; ctx.fillStyle = "rgba(255,210,140,.9)"; ctx.beginPath(); ctx.arc(W * 0.86, sunY, 34, 0, 7); ctx.fill();
      const sg = ctx.createRadialGradient(W * 0.86, sunY, 30, W * 0.86, sunY, 220); sg.addColorStop(0, "rgba(255,200,120,.45)"); sg.addColorStop(1, "rgba(255,200,120,0)"); ctx.fillStyle = sg; ctx.fillRect(0, 0, W, H);
      // 먼 도시 (느리게 움직임)
      const fy = G() + camY * 0.35;
      ctx.fillStyle = "rgba(40,48,66,.85)";
      city.forEach(([x, w, h]) => { if (x > W + 50) return; ctx.fillRect(x, fy - h * 0.9, w, h * 0.9 + 400); });
      ctx.fillStyle = "rgba(255,214,140,.55)";
      city.forEach(([x, w, h, k]) => { if (x > W + 50) return; for (let yy = 12; yy < h * 0.9 - 8; yy += 14) for (let xx = 6; xx < w - 6; xx += 11) if (((k + xx * 3 + yy * 7) % 11) === 0) ctx.fillRect(x + xx, fy - h * 0.9 + yy, 4, 5); });
      // 땅
      const gy = sy(0); ctx.fillStyle = "#3b3226"; ctx.fillRect(0, gy, W, H); ctx.fillStyle = "#57493a"; ctx.fillRect(0, gy, W, 6);
      // 짓는 중인 건물 + 쌓인 블록
      ctx.strokeStyle = "#7c8796"; ctx.lineWidth = 3; ctx.fillStyle = "rgba(70,80,96,.95)";
      const bx = tx - bw * 0.75, bwid = bw * 1.5; ctx.fillRect(bx, sy(230), bwid, 230);
      for (let f = 0; f <= 230; f += 46) { ctx.beginPath(); ctx.moveTo(bx, sy(f)); ctx.lineTo(bx + bwid, sy(f)); ctx.stroke(); }
      for (let c = 0; c <= 4; c++) { ctx.beginPath(); ctx.moveTo(bx + (bwid * c) / 4, sy(0)); ctx.lineTo(bx + (bwid * c) / 4, sy(230)); ctx.stroke(); }
      block(tx, sy(230 + bh), bw, bh, `착공 ${S.day.toLocaleString("en-US")}일째`, "DAY OF CONSTRUCTION");
      block(tx, sy(230 + bh * 2), bw, bh, S.wx ? `${Math.round(S.wx.temperature_2m)}℃ · ${S.wx.wind_speed_10m.toFixed(1)} m/s` : "현장 날씨", "SITE WEATHER");
      // 크레인
      const jy = sy(mh), mxL = mx - 23;
      ctx.strokeStyle = "#f2b705"; ctx.lineWidth = 2.2;
      lat(mxL, sy(0), mxL, jy, 46, 40);                                          // 마스트
      lat(mx - 260, jy, mx + W * 0.62, jy, -34, 44);                              // 지브 · 카운터 지브
      ctx.beginPath(); ctx.moveTo(mx, jy - 34); ctx.lineTo(mx, jy - 150); ctx.moveTo(mx, jy - 150); ctx.lineTo(mx + W * 0.62, jy - 34); ctx.moveTo(mx, jy - 150); ctx.lineTo(mx - 260, jy - 34); ctx.stroke();
      ctx.fillStyle = "#4a5260"; ctx.fillRect(mx - 250, jy - 30, 80, 60);                               // 균형추
      ctx.fillStyle = "#f2b705"; ctx.fillRect(mx + 26, jy + 4, 54, 46); ctx.fillStyle = "#9fd3ff"; ctx.fillRect(mx + 34, jy + 10, 38, 22);   // 운전석
      // 트롤리 · 와이어 · 훅 · 블록
      ctx.fillStyle = "#333"; ctx.fillRect(trolley - 22, jy - 6, 44, 14);
      const hx = trolley + Math.sin(th) * L, hy = jy + 8 + Math.cos(th) * L;
      ctx.strokeStyle = "#cfd6de"; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(trolley - 6, jy + 8); ctx.lineTo(hx - 3, hy); ctx.moveTo(trolley + 6, jy + 8); ctx.lineTo(hx + 3, hy); ctx.stroke();
      ctx.fillStyle = "#e23b2e"; ctx.fillRect(hx - 10, hy, 20, 16);
      ctx.strokeStyle = "#c9ccd1"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(hx, hy + 24, 8, -0.3, Math.PI + 0.3); ctx.stroke();
      ctx.save(); ctx.translate(hx, hy + 30); ctx.rotate(-th * 0.35);
      ctx.strokeStyle = "#9aa0a8"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-bw * 0.42, 28); ctx.moveTo(0, 0); ctx.lineTo(bw * 0.42, 28); ctx.stroke();
      const glow = landed ? clamp(1 - (now - landed) / 2500, 0.35, 1) : 0;
      block(0, 28, bw, bh, S.free == null ? "무재해" : `무재해 ${S.free}일`, "ZERO INCIDENT", glow);
      ctx.restore();
      // 먼지
      for (let i = parts.length - 1; i >= 0; i--) { const q = parts[i]; q.x += q.vx * dt; q.y += q.vy * dt; q.vy -= 40 * dt; q.l -= dt * 0.9; if (q.l <= 0) { parts.splice(i, 1); continue; } ctx.fillStyle = `rgba(210,190,160,${q.l * 0.6})`; ctx.beginPath(); ctx.arc(q.x, sy(q.y), 5 + (1 - q.l) * 14, 0, 7); ctx.fill(); }
      // 운전석 표시판
      $(".cr-rad").textContent = ((trolley - mx) / 14).toFixed(1); $(".cr-hh").textContent = Math.max(0, hookY / 7).toFixed(1); $(".cr-bar").style.width = clamp(((trolley - mx) / (W * 0.62)) * 100, 10, 92) + "%";
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    at(T3 + 250, () => { $(".cr-capb").textContent = S.free == null ? "오늘도 무재해" : `오늘도 무재해 ${S.free}일째`; $(".cr-cap").classList.add("on"); });
    at(T3 + 2300, () => el.classList.add("cr-out"));
    at(T3 + 3100, done);
  };

  /* =====================================================
     3) 지금 이 순간의 하늘 — 실제 해·달 위치를 계산해 12시간 전부터 지금까지 빠르게 돌린다
     ===================================================== */
  function sunRaDec(date) {
    const d = (date - Date.UTC(2000, 0, 1, 12)) / 864e5;
    const L = (280.46 + 0.9856474 * d) % 360, g = ((357.528 + 0.9856003 * d) % 360) * D2R;
    const lam = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * D2R, eps = (23.439 - 4e-7 * d) * D2R;
    return { ra: Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam)), dec: Math.asin(Math.sin(eps) * Math.sin(lam)), d };
  }
  function altAz(ra, dec, d) {
    const gmst = (18.697374558 + 24.06570982441908 * d) % 24, H = (gmst * 15 + LON) * D2R - ra, la = LAT * D2R;
    const el = Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(H));
    const az = (Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(la) - Math.tan(dec) * Math.cos(la)) / D2R + 180 + 360) % 360;
    return { el: el / D2R, az };
  }
  const sunAt = (t) => { const s = sunRaDec(t); return altAz(s.ra, s.dec, s.d); };
  const moonAge = (t) => (((t - Date.UTC(2000, 0, 6, 18, 14)) / 864e5) % 29.530588 + 29.530588) % 29.530588;
  const moonAt = (t) => { const s = sunRaDec(t), ph = moonAge(t) / 29.530588; return altAz(s.ra + ph * 2 * Math.PI, s.dec * Math.cos(ph * 2 * Math.PI), s.d); };
  css(`
  .hse-intro.sky-mode { background:#050b1a; display:block; overflow:hidden; }
  .sk-cv { position:absolute; inset:0; width:100%; height:100%; }
  .sk-txt { position:absolute; left:0; right:0; top:9%; text-align:center; color:#fff; text-shadow:0 2px 16px rgba(0,0,0,.45); pointer-events:none; }
  .sk-txt .tm { font:800 clamp(56px,8vw,120px)/1 'JetBrains Mono',monospace; letter-spacing:.04em; }
  .sk-txt .dt { margin-top:8px; font:600 clamp(13px,1.3vw,17px) 'Noto Sans KR',sans-serif; letter-spacing:.18em; opacity:.85; }
  .sk-now { position:absolute; left:0; right:0; top:36%; text-align:center; color:#fff; opacity:0; transform:translateY(10px); transition:opacity .7s, transform .7s; text-shadow:0 2px 14px rgba(0,0,0,.55); pointer-events:none; }
  .sk-now.on { opacity:1; transform:none; }
  .sk-now b { display:block; font:900 clamp(22px,2.6vw,36px) 'Noto Sans KR',sans-serif; }
  .sk-now span { display:block; margin-top:8px; font:600 clamp(13px,1.25vw,17px) 'Noto Sans KR',sans-serif; opacity:.92; }
  .hse-intro.sky-mode.sk-out { opacity:0; transition:opacity 1s ease; }
  `);
  window.hseSkyIntro = function (el, done, timers) {
    el.classList.add("sky-mode");
    const at = (ms, fn) => timers.push(setTimeout(fn, ms));
    let stop = false; el.__onDone = () => { stop = true; };
    const box = document.createElement("div");
    box.innerHTML = `<canvas class="sk-cv"></canvas><div class="sk-txt"><div class="tm">--:--</div><div class="dt"></div></div><div class="sk-now"><b></b><span></span></div>`;
    el.appendChild(box);
    const $ = (q) => box.querySelector(q);
    const cv = $(".sk-cv"), ctx = cv.getContext("2d");
    let W = 0, H = 0, dpr = 1;
    const size = () => { dpr = Math.min(2, window.devicePixelRatio || 1); W = el.clientWidth; H = el.clientHeight; cv.width = W * dpr; cv.height = H * dpr; };
    size(); window.addEventListener("resize", size);
    const NOW = Date.now(), FROM = NOW - 12 * 3600e3, RUN = 6500;
    // 오늘 일출 · 일몰 (해 고도가 0 을 지나는 때를 1분 단위로 찾음)
    const day0 = new Date(new Date(NOW).toLocaleString("en-US", { timeZone: "Asia/Baghdad" })); const off = NOW - day0.getTime(); const mid = NOW - ((day0.getHours() * 60 + day0.getMinutes()) * 60e3) + 0;
    let rise = null, set = null; { let p = sunAt(new Date(mid)).el; for (let m = 1; m <= 1440; m++) { const t = mid + m * 60e3, e = sunAt(new Date(t)).el; if (p < -0.83 && e >= -0.83) rise = t; if (p >= -0.83 && e < -0.83) set = t; p = e; } }
    const S = { wx: null }; site().then((s) => { S.wx = s.wx; });
    // 별 · 건물 (고정 무늬)
    let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const stars = Array.from({ length: 260 }, () => [rnd(), rnd() * 0.7, rnd() * 1.4 + 0.3, rnd() * 6]);
    const mkRow = (gapMin, wMin, wR, hMin, hR) => { const out = []; let x = -30; while (x < 2800) { const w = wMin + rnd() * wR, h = hMin + rnd() * hR, gap = gapMin + rnd() * 26; const wins = []; for (let yy = 0; yy < 14; yy++) for (let xx = 0; xx < Math.floor((w - 8) / 10); xx++) wins.push([xx, yy, rnd() < 0.55 ? -99 : -9 + rnd() * 13]); out.push([x, w, h, wins]); x += w + gap; } return out; };
    const far = mkRow(6, 30, 34, 0.06, 0.05), near = mkRow(14, 70, 50, 0.13, 0.06);   // 뒤 · 앞 아파트 단지
    const cranes = [[0.18, 0.34], [0.63, 0.3]];   // 화면 비율 x, 높이
    const cars = Array.from({ length: 14 }, () => [rnd(), rnd() < 0.5 ? 1 : -1, 0.03 + rnd() * 0.04]);
    const P = [[-90, "#020611", "#060d1f"], [-12, "#050b1a", "#0d1733"], [-6, "#0e1c3f", "#3a2a55"], [-2, "#24376a", "#d9714f"], [3, "#3f6aa3", "#f0a56a"], [10, "#3a7fc8", "#a7cfee"], [90, "#2a72c4", "#b9dcf5"]];
    const mixC = (a, b, t) => { const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16)), pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16)); return `rgb(${pa.map((v, i) => Math.round(v + (pb[i] - v) * t)).join(",")})`; };
    const skyCol = (e) => { for (let i = 0; i < P.length - 1; i++) if (e <= P[i + 1][0]) { const t = (e - P[i][0]) / (P[i + 1][0] - P[i][0]); return [mixC(P[i][1], P[i + 1][1], t), mixC(P[i][2], P[i + 1][2], t)]; } return [P[6][1], P[6][2]]; };
    const fmt = (t) => new Date(t).toLocaleTimeString("ko-KR", { timeZone: "Asia/Baghdad", hour: "numeric", minute: "2-digit" });
    $(".dt").textContent = new Date(NOW).toLocaleDateString("ko-KR", { timeZone: "Asia/Baghdad", year: "numeric", month: "long", day: "numeric", weekday: "long" }) + " · 비스마야";
    const t0 = performance.now();
    const frame = (now) => {
      if (stop) return;
      const u = clamp((now - t0) / RUN, 0, 1), k = u < 0.85 ? u * 0.92 / 0.85 : 0.92 + 0.08 * (1 - Math.pow(1 - (u - 0.85) / 0.15, 2)), vt = FROM + (NOW - FROM) * k;
      const sun = sunAt(new Date(vt)), moon = moonAt(new Date(vt)), e = sun.el;
      const HZ = H * 0.74;
      const azx = (az) => W / 2 + ((az - 180) / 110) * (W / 2), ely = (el) => HZ - (el / 75) * (HZ - H * 0.06);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const [c1, c2] = skyCol(e), g = ctx.createLinearGradient(0, 0, 0, HZ); g.addColorStop(0, c1); g.addColorStop(1, c2);
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      // 별
      const sa = clamp((-e - 3) / 9, 0, 1);
      if (sa > 0) stars.forEach(([x, y, r, ph]) => { ctx.fillStyle = `rgba(255,255,255,${sa * (0.55 + 0.45 * Math.sin(now / 400 + ph))})`; ctx.fillRect(x * W, y * HZ, r, r); });
      // 해
      const sx = azx(sun.az), syy = ely(e);
      if (e > -8) {
        const gl = ctx.createRadialGradient(sx, syy, 10, sx, syy, Math.max(W, H) * 0.5); gl.addColorStop(0, `rgba(255,${e < 6 ? 170 : 230},${e < 6 ? 90 : 170},${0.55 * clamp((e + 8) / 10, 0, 1)})`); gl.addColorStop(1, "rgba(255,200,120,0)");
        ctx.fillStyle = gl; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = e < 4 ? "#ff9a4d" : "#fff6d8"; ctx.beginPath(); ctx.arc(sx, syy, 26, 0, 7); ctx.fill();
      }
      // 달 (모양은 실제 월령)
      if (moon.el > -3) {
        const mx = azx(moon.az), my = ely(moon.el), age = moonAge(vt) / 29.530588, R = 18;
        ctx.save(); ctx.beginPath(); ctx.arc(mx, my, R, 0, 7); ctx.clip();
        ctx.fillStyle = "rgba(240,238,225,.95)"; ctx.fillRect(mx - R, my - R, 2 * R, 2 * R);
        const sh = Math.cos(age * 2 * Math.PI) * R; ctx.fillStyle = c1;
        ctx.beginPath(); if (age < 0.5) { ctx.arc(mx, my, R, Math.PI / 2, -Math.PI / 2); ctx.ellipse(mx, my, Math.abs(sh), R, 0, -Math.PI / 2, Math.PI / 2, sh < 0); } else { ctx.arc(mx, my, R, -Math.PI / 2, Math.PI / 2); ctx.ellipse(mx, my, Math.abs(sh), R, 0, Math.PI / 2, -Math.PI / 2, sh < 0); } ctx.fill();
        ctx.restore();
      }
      // 아파트 단지 (뒤 · 앞 두 겹) + 창문 불빛 (어두워지면 하나둘 켜짐) + 타워크레인
      const lit = clamp((8 - e) / 14, 0, 1), dark = clamp((6 - e) / 12, 0, 1);
      const row = (list, baseY, cTop, cBot, winSize, sunSide) => list.forEach(([x, w, h, wins]) => {
        if (x > W + 20) return; const bh = H * h, top = baseY - bh;
        const gr = ctx.createLinearGradient(0, top, 0, baseY); gr.addColorStop(0, cTop); gr.addColorStop(1, cBot); ctx.fillStyle = gr; ctx.fillRect(x, top, w, bh + 2);
        if (sunSide && e > 0) { ctx.fillStyle = `rgba(255,${190 + e * 3},140,${0.18 * clamp(e / 10, 0, 1)})`; ctx.fillRect(sx < x ? x : x + w * 0.6, top, w * 0.4, bh); }
        const rows = Math.floor((bh - 10) / (winSize * 2.2));
        wins.forEach(([xx, yy, th]) => { if (yy >= rows) return; const wx = x + 5 + xx * 10, wy = top + 6 + yy * winSize * 2.2; if (wx > x + w - 6) return;
          if (e < th || (th < -90 && e < -2 && e > -14 && ((xx + yy) % 3 === 0))) { ctx.fillStyle = `rgba(255,${205 + (xx * 13) % 40},130,${0.9 * lit})`; ctx.fillRect(wx, wy, winSize + 1, winSize); }
          else if (e > 2) { ctx.fillStyle = "rgba(30,40,55,.28)"; ctx.fillRect(wx, wy, winSize + 1, winSize); } });
      });
      const baseFar = HZ + H * 0.015, baseNear = HZ + H * 0.06;
      row(far, baseFar, mixC("#8a93a3", "#121a2c", dark), mixC("#7a8291", "#0e1524", dark), 3, false);
      cranes.forEach(([cx, ch]) => { const x = cx * W, top = baseFar - ch * H; ctx.strokeStyle = mixC("#c79a2a", "#2a2a30", dark); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x, baseFar); ctx.lineTo(x, top); ctx.moveTo(x - 50, top); ctx.lineTo(x + 170, top); ctx.moveTo(x, top - 26); ctx.lineTo(x + 170, top); ctx.moveTo(x, top - 26); ctx.lineTo(x - 50, top); ctx.moveTo(x + 120, top); ctx.lineTo(x + 120, top + 60); ctx.stroke();
        if (dark > 0.4) { ctx.fillStyle = (Math.floor(now / 600) % 2) ? "#ff3b30" : "rgba(255,59,48,.25)"; ctx.beginPath(); ctx.arc(x, top - 28, 2.6, 0, 7); ctx.fill(); } });
      row(near, baseNear, mixC("#6f7887", "#0a1020", dark), mixC("#555d6b", "#070c18", dark), 4, true);
      // 땅 · 도로 · 차량 불빛
      ctx.fillStyle = mixC("#6e5d47", "#070b14", dark); ctx.fillRect(0, baseNear, W, H);
      const ry = baseNear + (H - baseNear) * 0.42; ctx.fillStyle = mixC("#4a4a4c", "#101318", dark); ctx.fillRect(0, ry - 9, W, 18);
      ctx.strokeStyle = `rgba(255,214,102,${0.5 - dark * 0.3})`; ctx.setLineDash([18, 16]); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, ry); ctx.lineTo(W, ry); ctx.stroke(); ctx.setLineDash([]);
      cars.forEach(([p0, dir, sp]) => { const x = ((((p0 + dir * sp * (now - t0) / 1000) % 1) + 1) % 1) * (W + 80) - 40, y = ry + (dir > 0 ? 4 : -4);
        ctx.fillStyle = dark > 0.35 ? (dir > 0 ? "rgba(255,245,210,.95)" : "rgba(255,70,60,.9)") : "rgba(40,44,52,.85)"; ctx.fillRect(x, y - 2, dark > 0.35 ? 5 : 12, dark > 0.35 ? 3 : 5);
        if (dark > 0.35 && dir > 0) { const lg = ctx.createRadialGradient(x + 6, y, 1, x + 6, y, 28); lg.addColorStop(0, "rgba(255,240,200,.35)"); lg.addColorStop(1, "rgba(255,240,200,0)"); ctx.fillStyle = lg; ctx.fillRect(x - 20, y - 28, 60, 56); } });
      $(".tm").textContent = new Date(vt).toLocaleTimeString("en-GB", { timeZone: "Asia/Baghdad", hour: "2-digit", minute: "2-digit", hour12: false });
      if (u < 1 || !stop) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    at(RUN + 200, () => {
      const e = sunAt(new Date(NOW)).el, w = S.wx;
      const pm = new Date(NOW).toLocaleString("en-GB", { timeZone: "Asia/Baghdad", hour: "2-digit", hour12: false }) >= "12";
      $(".sk-now b").textContent = e > 6 ? "지금 비스마야는 낮이에요" : e > -6 ? (pm ? "지금 비스마야는 해 질 무렵이에요" : "지금 비스마야는 해 뜰 무렵이에요") : "지금 비스마야는 밤이에요";
      $(".sk-now span").textContent = [w ? `${Math.round(w.temperature_2m)}℃ · 바람 ${w.wind_speed_10m.toFixed(1)} m/s` : "", rise ? `일출 ${fmt(rise)}` : "", set ? `일몰 ${fmt(set)}` : "", "오늘도 안전하게"].filter(Boolean).join("  ·  ");
      $(".sk-now").classList.add("on");
    });
    at(RUN + 2600, () => el.classList.add("sk-out"));
    at(RUN + 3500, done);
  };

  /* =====================================================
     4) 오늘의 안전 다짐 — 버튼을 꾹 누르면(1.2초) 다짐 완료 후 입장. 이 PC 기준 연속 다짐 일수 표시
     ===================================================== */
  css(`
  .hse-intro.pledge-mode { background:radial-gradient(ellipse at 50% 30%, #14304a, #060c14 70%); display:block; overflow:hidden; cursor:default; }
  .pl-root { position:absolute; inset:0; z-index:6; display:flex; align-items:center; justify-content:center; }
  .pl-card { display:flex; align-items:center; gap:clamp(20px,4vw,60px); max-width:1100px; padding:0 4vw; opacity:0; transform:translateY(16px); transition:opacity .7s, transform .7s; }
  .pl-root.on .pl-card { opacity:1; transform:none; }
  .pl-mascot { width:clamp(120px,15vw,200px); flex:none; filter:drop-shadow(0 12px 24px rgba(0,0,0,.5)); }
  .pl-h { font:800 12px 'JetBrains Mono',monospace; letter-spacing:.3em; color:#3dffa0; margin-bottom:14px; }
  .pl-ko { font:900 clamp(22px,2.6vw,38px)/1.35 'Noto Sans KR',sans-serif; color:#fff; }
  .pl-en { margin-top:12px; font:600 clamp(14px,1.3vw,18px)/1.5 'Noto Sans KR',sans-serif; color:#a9c7e0; }
  .pl-ar { margin-top:6px; font:600 clamp(15px,1.4vw,19px)/1.6 'Noto Sans Arabic','Segoe UI',sans-serif; color:#a9c7e0; direction:rtl; text-align:left; }
  .pl-btnw { margin-top:28px; display:flex; align-items:center; gap:18px; }
  .pl-btn { position:relative; width:96px; height:96px; border-radius:50%; border:0; background:radial-gradient(circle at 50% 40%, #1f6f52, #0d3a2b); color:#fff; cursor:pointer; flex:none; box-shadow:0 0 0 6px rgba(61,255,160,.12), 0 10px 30px rgba(0,0,0,.5); touch-action:none; user-select:none; }
  .pl-btn svg { position:absolute; inset:-8px; width:112px; height:112px; transform:rotate(-90deg); pointer-events:none; }
  .pl-btn svg circle { fill:none; stroke-width:6; }
  .pl-btn .ic { font-size:38px; line-height:96px; pointer-events:none; }
  .pl-btn.hold { transform:scale(.95); } .pl-btn.ok { background:radial-gradient(circle at 50% 40%, #3dffa0, #13915d); }
  .pl-tip b { display:block; font:800 16px 'Noto Sans KR',sans-serif; color:#fff; } .pl-tip span { display:block; margin-top:4px; font:600 12.5px 'Noto Sans KR',sans-serif; color:#7f9bb3; }
  .pl-done { position:absolute; left:0; right:0; bottom:12%; text-align:center; opacity:0; transform:translateY(10px); transition:opacity .5s, transform .5s; pointer-events:none; }
  .pl-done.on { opacity:1; transform:none; }
  .pl-done b { display:block; font:900 clamp(24px,3vw,40px) 'Noto Sans KR',sans-serif; color:#3dffa0; text-shadow:0 0 24px rgba(61,255,160,.4); }
  .pl-done span { display:block; margin-top:8px; font:600 14px 'Noto Sans KR',sans-serif; color:#cfe3f2; }
  .pl-ripple { position:absolute; width:20px; height:20px; border-radius:50%; border:3px solid #3dffa0; pointer-events:none; animation:plRip 1.1s ease-out forwards; }
  @keyframes plRip { from { transform:translate(-50%,-50%) scale(1); opacity:1; } to { transform:translate(-50%,-50%) scale(60); opacity:0; } }
  .hse-intro.pledge-mode.pl-out { opacity:0; transition:opacity .8s ease; }
  @media (max-width:700px) { .pl-card { flex-direction:column; text-align:center; } .pl-ar { text-align:center; } .pl-btnw { justify-content:center; } }
  `);
  window.hsePledgeIntro = function (el, done, timers) {
    el.classList.add("pledge-mode");
    const at = (ms, fn) => timers.push(setTimeout(fn, ms));
    const box = document.createElement("div"); box.className = "pl-root";
    const C = 2 * Math.PI * 50;
    box.innerHTML = `<div class="pl-card"><img class="pl-mascot" src="assets/mascot-salute.webp" alt="">
      <div><div class="pl-h">TODAY'S SAFETY PLEDGE · 오늘의 안전 다짐</div>
        <div class="pl-ko">나는 오늘도 안전 수칙을 지키고,<br>동료와 함께 무사히 집으로 돌아가겠습니다.</div>
        <div class="pl-en">I will follow the safety rules today and go home safely with my colleagues.</div>
        <div class="pl-ar">سألتزم اليوم بقواعد السلامة، وأعود مع زملائي إلى بيوتنا سالمين.</div>
        <div class="pl-btnw"><button type="button" class="pl-btn" aria-label="꾹 눌러 다짐하기"><svg viewBox="0 0 112 112"><circle cx="56" cy="56" r="50" stroke="rgba(61,255,160,.18)"/><circle class="pl-ring" cx="56" cy="56" r="50" stroke="#3dffa0" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C}"/></svg><span class="ic">✋</span></button>
          <div class="pl-tip"><b>꾹 눌러서 다짐하기 · Hold to pledge</b><span>버튼을 1초 동안 누르고 있으면 입장해요 (스페이스 키도 돼요)</span></div></div>
      </div></div><div class="pl-done"><b>다짐 완료 · 오늘도 안전하게!</b><span></span></div>`;
    el.appendChild(box);
    el.style.cursor = "default";
    const $ = (q) => box.querySelector(q);
    at(80, () => box.classList.add("on"));
    const btn = $(".pl-btn"), ring = $(".pl-ring"), HOLD = 1200;
    let hold0 = 0, raf = 0, ok = false;
    const draw = () => { if (!hold0 || ok) return; const p = clamp((performance.now() - hold0) / HOLD, 0, 1); ring.style.strokeDashoffset = C * (1 - p); if (p >= 1) return finish(); raf = requestAnimationFrame(draw); };
    const start = (e) => { if (ok) return; if (e) { e.preventDefault(); e.stopPropagation(); } hold0 = performance.now(); btn.classList.add("hold"); raf = requestAnimationFrame(draw); };
    const cancel = (e) => { if (e) e.stopPropagation(); if (ok || !hold0) return; hold0 = 0; cancelAnimationFrame(raf); btn.classList.remove("hold"); ring.style.transition = "stroke-dashoffset .3s"; ring.style.strokeDashoffset = C; setTimeout(() => (ring.style.transition = ""), 320); };
    const finish = () => {
      ok = true; btn.classList.remove("hold"); btn.classList.add("ok"); $(".ic").textContent = "✓";
      const r = btn.getBoundingClientRect(), rp = document.createElement("div"); rp.className = "pl-ripple"; rp.style.left = r.left + r.width / 2 + "px"; rp.style.top = r.top + r.height / 2 + "px"; el.appendChild(rp);
      // 이 PC 기준 연속 다짐 일수
      let streak = 1; try { const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Baghdad" }), v = JSON.parse(localStorage.getItem("hsePledge") || "{}"); const y = new Date(Date.now() - 864e5).toLocaleDateString("en-CA", { timeZone: "Asia/Baghdad" }); streak = v.last === today ? v.n : v.last === y ? (v.n || 0) + 1 : 1; localStorage.setItem("hsePledge", JSON.stringify({ last: today, n: streak })); } catch (e) {}
      $(".pl-done span").textContent = `${new Date().toLocaleString("ko-KR", { timeZone: "Asia/Baghdad", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" })} 다짐 · 이 PC에서 ${streak}일 연속`;
      $(".pl-done").classList.add("on");
      at(1700, () => el.classList.add("pl-out")); at(2500, done);
    };
    btn.addEventListener("pointerdown", start); btn.addEventListener("pointerup", cancel); btn.addEventListener("pointerleave", cancel); btn.addEventListener("click", (e) => e.stopPropagation());
    const kd = (e) => { if (e.code === "Space" && !e.repeat) start(e); }, ku = (e) => { if (e.code === "Space") cancel(e); };
    document.addEventListener("keydown", kd); document.addEventListener("keyup", ku);
    el.__onDone = () => { document.removeEventListener("keydown", kd); document.removeEventListener("keyup", ku); };
    // 화면 아무 곳 클릭으로 넘어가지 않게 (인트로 생략 버튼은 그대로)
    box.addEventListener("click", (e) => e.stopPropagation());
  };

  /* =====================================================
     5) 키네틱 타이포 (기본 인트로) — 오늘의 숫자를 큰 글자 연출로
        숫자는 계기판처럼 굴러 올라가고, 장면마다 다른 전환 (밀어 올림 · 쓸어내림 · 위아래로 갈라짐 · 확대 통과)
     ===================================================== */
  css(`
  .hse-intro.kinetic-mode { background:#050607; display:block; overflow:hidden; }
  .kt-root { position:absolute; inset:0; z-index:5; }
  .kt-ghost { position:absolute; left:0; right:0; white-space:nowrap; font:900 clamp(120px,22vw,340px)/1 'Noto Sans KR','JetBrains Mono',sans-serif; color:transparent;
    -webkit-text-stroke:1px rgba(61,255,160,.10); pointer-events:none; animation:ktGhost 12s linear infinite; }
  .kt-ghost.g2 { -webkit-text-stroke:1px rgba(255,255,255,.06); animation-duration:16s; animation-direction:reverse; }
  .kt-grain { position:absolute; inset:-50%; pointer-events:none; opacity:.06; background-image:radial-gradient(rgba(255,255,255,.9) 1px, transparent 1px); background-size:3px 3px; animation:ktGrain .3s steps(3) infinite; }
  .kt-hud { position:absolute; inset:24px 30px; pointer-events:none; font:700 11px 'JetBrains Mono',monospace; letter-spacing:.24em; color:rgba(255,255,255,.55); }
  .kt-hud .tl { position:absolute; left:0; top:0; } .kt-hud .tr { position:absolute; right:0; top:0; } .kt-hud .bl { position:absolute; left:0; bottom:0; } .kt-hud .br { position:absolute; right:0; bottom:0; }
  .kt-hud b { color:#3dffa0; }
  .kt-prog { position:absolute; left:30px; right:30px; bottom:14px; height:2px; background:rgba(255,255,255,.08); pointer-events:none; }
  .kt-prog i { display:block; height:100%; width:0; background:#3dffa0; box-shadow:0 0 8px #3dffa0; }
  .kt-line { position:absolute; left:50%; top:50%; height:2px; width:0; background:#3dffa0; transform:translate(-50%,-50%); box-shadow:0 0 14px #3dffa0; pointer-events:none; }
  .kt-line.go { animation:ktLine .7s cubic-bezier(.7,0,.2,1) forwards; }
  .kt-sc { position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center; opacity:0; pointer-events:none; }
  .kt-sc.on { opacity:1; }
  .kt-mask { overflow:hidden; display:inline-block; line-height:1; padding:.06em .02em; vertical-align:bottom; }
  .kt-l { display:inline-block; transform:translateY(110%) rotateX(-70deg); opacity:0; filter:blur(4px); transform-origin:50% 100%; }
  .kt-sc.on .kt-l { animation:ktUp .75s cubic-bezier(.2,.9,.2,1) forwards; }
  .kt-big { font:900 clamp(90px,17vw,260px)/.95 'Noto Sans KR','JetBrains Mono',sans-serif; letter-spacing:-.02em; color:#fff; }
  .kt-mid { font:900 clamp(54px,8.5vw,128px)/1 'Noto Sans KR',sans-serif; letter-spacing:.03em; color:#fff; }
  .kt-sub { margin-top:20px; font:700 clamp(13px,1.4vw,19px) 'JetBrains Mono','Noto Sans KR',monospace; letter-spacing:.32em; color:#3dffa0; opacity:0; transform:translateY(10px); text-align:center; }
  .kt-sc.on .kt-sub { animation:ktFade .6s .5s forwards; }
  .kt-acc { color:#3dffa0; } .kt-warn { color:#ffb340; }
  .kt-row { display:flex; align-items:baseline; gap:.22em; }
  .kt-unit { font:800 clamp(26px,4vw,60px) 'Noto Sans KR',sans-serif; color:#fff; opacity:0; transform:translateX(-14px); }
  .kt-sc.on .kt-unit { animation:ktFade .5s .55s forwards; }
  /* 계기판 숫자: 0~9 기둥이 굴러가 목표 숫자에 멈춤 */
  .kt-odo { display:inline-flex; align-items:flex-end; line-height:1.2; }
  .kt-dg { display:inline-block; height:1.2em; overflow:hidden; -webkit-mask-image:linear-gradient(transparent 0, #000 16%, #000 90%, transparent 100%); mask-image:linear-gradient(transparent 0, #000 16%, #000 90%, transparent 100%); }
  .kt-odo .kt-sep { height:1.2em; line-height:1.2em; }
  .kt-dg > span { display:flex; flex-direction:column; transition:transform 1.25s cubic-bezier(.15,.85,.15,1); }
  .kt-dg > span > i { display:block; font-style:normal; height:1.2em; line-height:1.04em; padding-top:.06em; box-sizing:border-box; text-align:center; }
  .kt-sep { display:inline-block; }
  .kt-sc.teal { background:#3dffa0; } .kt-sc.teal .kt-big, .kt-sc.teal .kt-mid, .kt-sc.teal .kt-unit, .kt-sc.teal .kt-sub { color:#04140c; }
  .kt-sc.off { animation:ktOff .42s cubic-bezier(.7,0,.8,.3) forwards; }
  .kt-sc.off-split { animation:ktSplit .45s cubic-bezier(.7,0,.2,1) forwards; }
  .kt-sc.off-zoom { animation:ktZoom .5s cubic-bezier(.6,0,.9,.4) forwards; }
  .kt-wipe { position:absolute; inset:0; background:#3dffa0; transform:scaleX(0); pointer-events:none; z-index:3; }
  .kt-wipe.go { animation:ktWipe .6s cubic-bezier(.7,0,.2,1) forwards; }
  .kt-echo { position:absolute; inset:0; display:flex; align-items:center; justify-content:center; pointer-events:none; }
  .kt-echo b { font:900 clamp(90px,17vw,260px)/.95 'Noto Sans KR',sans-serif; color:transparent; -webkit-text-stroke:2px #3dffa0; opacity:0; }
  .kt-sc.on .kt-echo b { animation:ktEcho 1.4s .6s ease-out forwards; } .kt-sc.on .kt-echo b:nth-child(2) { animation-delay:.85s; } .kt-sc.on .kt-echo b:nth-child(3) { animation-delay:1.1s; }
  .kt-echo { flex-direction:column; } .kt-echo b { position:absolute; }
  .kt-flash { position:absolute; inset:0; background:#3dffa0; opacity:0; pointer-events:none; z-index:4; }
  .kt-flash.go { animation:ktFlash .5s ease-out forwards; }
  .kt-bars { position:absolute; inset:0; display:flex; pointer-events:none; z-index:4; }
  .kt-bars i { flex:1; background:#050607; transform-origin:top; }
  .hse-intro.kinetic-mode.kt-open .kt-bars i { animation:ktBar .65s cubic-bezier(.7,0,.2,1) forwards; }
  .hse-intro.kinetic-mode.kt-open { background:transparent; }
  .hse-intro.kinetic-mode.kt-open .kt-root { opacity:0; transition:opacity .25s; }
  @keyframes ktUp { to { transform:none; opacity:1; filter:none; } }
  @keyframes ktFade { to { opacity:1; transform:none; } }
  @keyframes ktOff { to { opacity:0; transform:translateY(-40px); filter:blur(6px); } }
  @keyframes ktSplit { 0% { clip-path:inset(0 0 0 0); } 100% { clip-path:inset(50% 0 50% 0); opacity:.4; } }
  @keyframes ktZoom { to { transform:scale(3.2); opacity:0; filter:blur(10px); } }
  @keyframes ktWipe { 0% { transform:scaleX(0); transform-origin:left; } 50% { transform:scaleX(1); transform-origin:left; } 51% { transform:scaleX(1); transform-origin:right; } 100% { transform:scaleX(0); transform-origin:right; } }
  @keyframes ktLine { 0% { width:0; } 70% { width:70vw; height:2px; } 100% { width:70vw; height:0; opacity:0; } }
  @keyframes ktEcho { 0% { opacity:.8; transform:scale(1); } 100% { opacity:0; transform:scale(1.6); } }
  @keyframes ktFlash { 0% { opacity:.85; } 100% { opacity:0; } }
  @keyframes ktBar { to { transform:scaleY(0); } }
  @keyframes ktGhost { from { transform:translateX(0); } to { transform:translateX(-50%); } }
  @keyframes ktGrain { 33% { transform:translate(1%,2%); } 66% { transform:translate(-2%,1%); } }
  `);
  window.hseKineticIntro = function (el, done, timers) {
    el.classList.add("kinetic-mode");
    const at = (ms, fn) => timers.push(setTimeout(fn, ms));
    let stop = false; el.__onDone = () => { stop = true; };
    const L = (txt, cls, d0) => `<span class="kt-mask"><span class="${cls}">${[...txt].map((c, i) => `<span class="kt-l" style="animation-delay:${(d0 || 0) + i * 0.045}s">${c === " " ? "&nbsp;" : c}</span>`).join("")}</span></span>`;
    // 계기판 숫자 (예: "5,326") — 자리마다 0~9 두 바퀴를 굴려 멈춘다
    const ODO = (txt, cls) => `<span class="${cls} kt-odo">${[...txt].map((c, i) => /\d/.test(c) ? `<span class="kt-dg" data-d="${c}" data-i="${i}"><span>${Array.from({ length: 20 }, (_, k) => `<i>${k % 10}</i>`).join("")}<i>${c}</i></span></span>` : `<span class="kt-sep">${c}</span>`).join("")}</span>`;
    const roll = (sc) => sc.querySelectorAll(".kt-dg").forEach((d, k, all) => { const n = 20; d.firstChild.style.transitionDelay = (0.08 * (all.length - 1 - k)) + "s"; requestAnimationFrame(() => { d.firstChild.style.transform = `translateY(-${n * 1.2}em)`; }); });
    const root = document.createElement("div"); root.className = "kt-root";
    const now = new Date();
    const dstr = now.toLocaleDateString("en-GB", { timeZone: "Asia/Baghdad", year: "numeric", month: "short", day: "2-digit" }).toUpperCase();
    root.innerHTML = `<div class="kt-ghost" style="top:8%">ZERO INCIDENT · ZERO INCIDENT · ZERO INCIDENT · ZERO INCIDENT · </div><div class="kt-ghost g2" style="bottom:6%">BISMAYAH · SAFETY FIRST · BISMAYAH · SAFETY FIRST · </div><div class="kt-grain"></div>
      <div class="kt-hud"><span class="tl"><b>●</b> BISMAYAH HSE</span><span class="tr">${dstr} · <span class="kt-clk"></span></span><span class="bl kt-idx">01 / 06</span><span class="br">SITUATION ROOM</span></div>
      <div class="kt-prog"><i></i></div><div class="kt-line"></div>`;
    el.appendChild(root);
    const $ = (q) => root.querySelector(q);
    const clk = () => { $(".kt-clk").textContent = new Date().toLocaleTimeString("en-GB", { timeZone: "Asia/Baghdad", hour12: false }); };
    clk(); const ci = setInterval(clk, 1000); timers.push(ci);
    const prev = el.__onDone; el.__onDone = () => { prev(); clearInterval(ci); };
    const scene = (html, cls) => { const d = document.createElement("div"); d.className = "kt-sc " + (cls || ""); d.innerHTML = html; root.appendChild(d); return d; };
    const wipe = document.createElement("div"); wipe.className = "kt-wipe";
    const flash = document.createElement("div"); flash.className = "kt-flash";
    at(60, () => $(".kt-line").classList.add("go"));
    Promise.all([site(), getJson("fires.json", 3000)]).then(([S, F]) => {
      if (stop) return;
      const fireKm = typeof FIRE_ALERT_KM !== "undefined" ? FIRE_ALERT_KM : 10;
      const fires = F && F.fires ? F.fires.filter((x) => !x.persistent && x.hoursAgo <= 24 && x.distanceKm <= fireKm).length : null;
      const free = S.free == null ? "--" : String(S.free), day = S.day.toLocaleString("en-US");
      const wx = S.wx ? `${Math.round(S.wx.temperature_2m)}℃` : "--℃", wind = S.wx ? `${S.wx.wind_speed_10m.toFixed(1)} m/s` : "";
      // 12월 15일부터는 새해 카운트다운 장면
      const ym = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Baghdad" }), [yy, mm, dd] = ym.split("-").map(Number);
      const newYear = mm === 12 && dd >= 15 ? 32 - dd : 0;
      const list = [
        { html: `${L("BISMAYAH", "kt-mid")}<div class="kt-sub">HSE SITUATION ROOM · 안전보건환경 상황실</div>`, off: "off" },
        { html: `<div class="kt-row">${ODO(free, "kt-big kt-acc")}<span class="kt-unit">DAYS</span></div><div class="kt-sub">무재해 연속 · ZERO INCIDENT</div>`, off: "wipe", odo: true },
        { html: `<div class="kt-row">${ODO(day, "kt-big")}<span class="kt-unit">일째</span></div><div class="kt-sub">착공 후 · DAY OF CONSTRUCTION</div>`, cls: "teal", off: "off-split", odo: true },
        { html: `<div class="kt-row">${L(wx, "kt-big")}</div><div class="kt-sub">${wind ? "바람 " + wind + " · " : ""}SITE WEATHER NOW</div>`, off: "off" },
        fires == null ? null : { html: `<div class="kt-row">${ODO(String(fires), "kt-big " + (fires ? "kt-warn" : "kt-acc"))}<span class="kt-unit">${fires === 1 ? "FIRE" : "FIRES"}</span></div><div class="kt-sub">${fires ? "주의 · " : ""}현장 ${fireKm} km · 최근 24시간 화재</div>`, off: "off-zoom", odo: true },
        newYear ? { html: `<div class="kt-row"><span class="kt-unit" style="opacity:1;transform:none">D-</span>${ODO(String(newYear), "kt-big kt-acc")}</div><div class="kt-sub">HAPPY ${yy + 1} · 새해까지</div>`, off: "off-zoom", odo: true } : null,
        { html: `<div class="kt-echo"><b>SAFE.</b><b>SAFE.</b><b>SAFE.</b></div>${L("SAFE.", "kt-big kt-acc")}<div class="kt-sub">오늘도 모두 무사히 · GO HOME SAFE</div>`, off: null, last: true },
      ].filter(Boolean);
      const sc = list.map((x) => scene(x.html, x.cls));
      root.appendChild(wipe); root.appendChild(flash);
      const bars = document.createElement("div"); bars.className = "kt-bars"; bars.innerHTML = Array.from({ length: 10 }, (_, i) => `<i style="animation-delay:${i * 0.04}s"></i>`).join(""); el.appendChild(bars);
      const STEP = 1350, T0 = 650, N = list.length, END = T0 + N * STEP + 250;
      const prog = $(".kt-prog i"); prog.style.transition = `width ${END / 1000}s linear`; requestAnimationFrame(() => (prog.style.width = "100%"));
      list.forEach((x, i) => {
        at(T0 + i * STEP, () => { sc[i].classList.add("on"); if (x.odo) roll(sc[i]); $(".kt-idx").textContent = String(i + 1).padStart(2, "0") + " / " + String(N).padStart(2, "0"); if (x.last) { flash.classList.remove("go"); void flash.offsetWidth; flash.classList.add("go"); } });
        if (x.off) at(T0 + (i + 1) * STEP - 280, () => {
          if (x.off === "wipe") { wipe.classList.remove("go"); void wipe.offsetWidth; wipe.classList.add("go"); at(300, () => sc[i].classList.add("off")); }
          else sc[i].classList.add(x.off);
        });
      });
      at(END, () => el.classList.add("kt-open"));
      at(END + 800, done);
    });
  };
})();
