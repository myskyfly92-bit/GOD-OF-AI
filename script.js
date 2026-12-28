// 아랍어가 그대로 남은 '번역'은 번역 안 된 것으로 본다 (화면에 아랍어 제목·본문이 쏟아지지 않게)
function arHeavy(t) { const s = String(t || ""), a = (s.match(/[\u0600-\u06FF]/g) || []).length, l = (s.match(/[A-Za-z\u0600-\u06FF\uAC00-\uD7A3]/g) || []).length; return l > 0 && a / l > 0.25; }
function koReady(n) { return !n || n.lang === "ko" || (n.titleKo && !arHeavy(n.titleKo)); }
function koBody(n) { return n.lang === "ko" ? (n.body || n.bodyKo || "") : (n.bodyKo && !arHeavy(n.bodyKo) ? n.bodyKo : ""); }
/* 작업구역(안전 › 작업구역) 잠시 숨김 — 다시 보이려면 false 로 */
window.WZ_OFF = false;
/* ==========================================================
   Bismayah HSE Situation Room — script.js
   - 실시간 시계 (바그다드 표준시 UTC+3)
   - Open-Meteo 날씨/대기질 API 연동 (무료, API 키 불필요)
   - data.json 기반 안전지표/공지/비상연락망 렌더링
   - 기온 기반 옥외작업 상태 판정 (폭염 지수)
   ========================================================== */

const BISMAYAH_LAT = 33.193;
const BISMAYAH_LON = 44.618;
const TIMEZONE = "Asia/Baghdad";

/* ---------------- 구글 번역 배너 강제 제거 ----------------
   구글 번역 스크립트는 언어를 바꿀 때마다 상단 배너(goog-te-banner-frame)의
   인라인 스타일을 자바스크립트로 다시 덮어써서, CSS의 display:none !important
   조차 무시하고 배너를 다시 노출시키는 경우가 있다.
   (인라인 style + important 는 외부 stylesheet의 !important보다도 우선순위가 높음)
   그래서 배너가 생길 때마다 즉시 다시 강제로 숨기는 감시 로직을 둔다. */
function killGoogleTranslateBanner() {
  // 클래스명만으로는 구글이 마크업을 바꿀 때 못 잡을 수 있으므로,
  // "화면 맨 위에 딱 붙어 있고 가로폭이 화면 대부분을 차지하는 얇은 막대"라는
  // 배너의 생김새(좌표) 자체로도 판별한다. 이렇게 하면 클래스명이 바뀌어도
  // 안전하게 잡히고, 언어 선택 드롭다운(작고 위젯 옆에 뜨는 iframe)은
  // 건드리지 않는다.
  document.querySelectorAll("iframe").forEach((el) => {
    const cls = el.className && el.className.baseVal !== undefined
      ? el.className.baseVal : (el.className || "");
    let looksLikeBanner = cls.includes("banner"); // goog-te-banner-frame 등
    if (!looksLikeBanner) {
      const rect = el.getBoundingClientRect();
      looksLikeBanner =
        rect.top <= 5 &&
        rect.width >= window.innerWidth * 0.7 &&
        rect.height > 0 && rect.height < 60;
    }
    if (looksLikeBanner) {
      el.style.setProperty("display", "none", "important");
      el.style.setProperty("visibility", "hidden", "important");
      el.style.setProperty("height", "0px", "important");
      el.style.setProperty("border", "0", "important");
    }
  });
  // 구글이 배너를 위해 밀어낸 body 위치도 매번 원상 복구
  if (document.body.style.top !== "0px") {
    document.body.style.setProperty("top", "0px", "important");
  }
  document.body.style.setProperty("position", "static", "important");
}

// 배너는 DOM에 새로 삽입/변경될 때 나타나므로 MutationObserver로 실시간 감시
const googleBannerObserver = new MutationObserver(killGoogleTranslateBanner);
googleBannerObserver.observe(document.documentElement, {
  childList: true, subtree: true, attributes: true, attributeFilter: ["style", "class"]
});
// 혹시 옵저버가 못 잡는 타이밍이 있을 수 있어 짧은 주기로도 한 번씩 더 확인
setInterval(killGoogleTranslateBanner, 400);
killGoogleTranslateBanner();

/* ---------------- 자체 제작 언어 전환 버튼 ----------------
   구글 번역 위젯의 <select>를 흉내 내서 change 이벤트를 발생시키는 방식은
   구글 스크립트 버전에 따라 씹히는 경우가 있어 신뢰할 수 없었다.
   대신 구글 번역이 실제로 사용하는 "googtrans" 쿠키를 직접 심고
   새로고침하는 방식을 쓴다 — 이건 위젯을 직접 클릭했을 때와 동일한
   효과를 내는, 훨씬 확실한 방법이다. (버튼 클릭 시 페이지가 한 번
   새로고침되며 그 언어로 반영된다) */
function setCookie(name, value, path) {
  document.cookie = `${name}=${value}; path=${path || "/"}`;
}
function clearCookie(name) {
  const expired = "Thu, 01 Jan 1970 00:00:00 UTC";
  document.cookie = `${name}=; expires=${expired}; path=/;`;
  document.cookie = `${name}=; expires=${expired}; path=/; domain=${location.hostname};`;
}

function setGoogleTranslateLanguage(lang) {
  if (lang === "ko") {
    // 원문(한국어)으로 되돌리기: 번역 쿠키를 지우고 새로고침
    clearCookie("googtrans");
  } else {
    // 구글이 실제로 쓰는 쿠키 형식: /{원문언어}/{번역할언어}
    clearCookie("googtrans");
    setCookie("googtrans", `/ko/${lang}`);
  }
  location.reload();
}

// 페이지가 새로고침된 뒤에도 방금 선택했던 언어에 맞는 버튼이
// active 상태로 표시되도록, 현재 googtrans 쿠키를 읽어 초기 상태를 맞춘다.
function syncActiveLangButtonFromCookie() {
  const match = document.cookie.match(/googtrans=\/[^/]*\/([a-zA-Z-]+)/);
  const current = match ? match[1] : "ko";
  document.querySelectorAll(".lang-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.lang === current);
  });
}
syncActiveLangButtonFromCookie();

document.querySelectorAll(".lang-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    setGoogleTranslateLanguage(btn.dataset.lang);
  });
});

/* ---------------- 패밀리사이트 드롭다운 ---------------- */
const familySiteSelect = document.getElementById("familySiteSelect");
if (familySiteSelect) {
  familySiteSelect.addEventListener("change", () => {
    const url = familySiteSelect.value;
    if (url) {
      // 항상 새 탭으로만 열기 — 현재 상황실 화면은 그대로 유지되도록
      // (팝업이 차단되더라도 현재 탭을 대체하지 않음)
      window.open(url, "_blank", "noopener");
    }
    familySiteSelect.selectedIndex = 0; // 선택 후 다시 "패밀리사이트 ▾" 표시로 복귀
  });
}

/* ---------------- 공휴일 달력 위젯 (이라크 · 한국) ----------------
   출처: 대한민국 - 공식 공휴일에 관한 법률/law.go.kr 기준 공표 일정(2026),
         이라크 - 이라크 정부 발표 및 각국 공휴일 데이터 서비스 종합(2026).
   이슬람력 기반 공휴일(이드 알피트르, 이드 알아드하, 이슬람 신년, 아슈라,
   마울리드 등)은 실제 초승달 관측에 따라 발표 시점에 ±1일 조정될 수 있음. */
const KR_HOLIDAYS_2026 = {
  "2026-01-01": "신정",
  "2026-02-16": "설날 연휴",
  "2026-02-17": "설날",
  "2026-02-18": "설날 연휴",
  "2026-03-01": "삼일절",
  "2026-03-02": "삼일절 대체공휴일",
  "2026-05-01": "근로자의 날",
  "2026-05-05": "어린이날",
  "2026-05-24": "부처님오신날",
  "2026-05-25": "부처님오신날 대체공휴일",
  "2026-06-06": "현충일",
  "2026-07-17": "제헌절",
  "2026-08-15": "광복절",
  "2026-08-17": "광복절 대체공휴일",
  "2026-09-24": "추석 연휴",
  "2026-09-25": "추석",
  "2026-09-26": "추석 연휴",
  "2026-10-03": "개천절",
  "2026-10-05": "개천절 대체공휴일",
  "2026-10-09": "한글날",
  "2026-12-25": "크리스마스",
};

const IQ_HOLIDAYS_2026 = {
  "2026-01-01": "New Year's Day",
  "2026-01-06": "Army Day",
  "2026-03-18": "Eid al-Fitr holiday",
  "2026-03-19": "Eid al-Fitr holiday",
  "2026-03-20": "Eid al-Fitr",
  "2026-03-21": "Nowruz",
  "2026-03-22": "Eid al-Fitr holiday",
  "2026-03-23": "Eid al-Fitr holiday",
  "2026-05-01": "Labour Day",
  "2026-05-26": "Eid al-Adha holiday",
  "2026-05-27": "Eid al-Adha",
  "2026-05-28": "Eid al-Adha holiday",
  "2026-05-29": "Eid al-Adha holiday",
  "2026-06-04": "Eid al-Ghadeer",
  "2026-06-16": "Islamic New Year",
  "2026-06-25": "Ashura",
  "2026-07-14": "Republic Day",
  "2026-08-25": "The Prophet's Birthday",
  "2026-10-03": "Iraqi National Day",
  "2026-12-10": "Victory Day",
  "2026-12-25": "Christmas Day",
};

/* 갑작스러운 이라크 휴무 발표 (달력에 청록 점 + "발표" 표시)
   iraq-issues.json 의 announcedHolidays 를 자동으로 받아 채운다 (뉴스에서 AI가 날짜·사유를 뽑음).
   자동 수집 전에 먼저 알게 된 건 여기 직접 적어 둔다. */
const IQ_ANNOUNCED = {
  "2026-10-25": { reason: "파티마 순교일", scope: "일부 주", provinces: ["키르쿠크", "디와니야"] },
};
/* 이라크 공휴일 자세한 설명 (달력 칸에 마우스를 올리면 말풍선에 표시)
   ar: 아랍어 이름 · what: 어떤 날 · why: 유래 · site: 현장에서 알아 둘 점 · lunar: 이슬람력이라 날짜가 바뀔 수 있음 */
const IQ_INFO = {
  "New Year's Day": { ar: "رأس السنة الميلادية", what: "양력 새해 첫날이에요.", why: "이라크는 공문서·회계에 양력을 쓰기 때문에 1월 1일을 공식 휴일로 지켜요.", site: "전날 밤 바그다드 시내에서 폭죽과 축포(공중 사격)가 있을 수 있어요. 밤에 야외에 있으면 떨어지는 탄두에 주의하세요." },
  "Army Day": { ar: "عيد الجيش العراقي", what: "이라크 국군 창설 기념일이에요.", why: "1921년 1월 6일, 영국 위임통치 아래에서 이라크군 첫 부대(무사 알카딤 연대)가 바그다드에서 창설된 날이에요.", site: "바그다드에서 군 퍼레이드·의장 행사가 열리는 해가 있어요. 행사장 주변 도로 통제와 검문소 강화를 예상하세요." },
  "Eid al-Fitr": { ar: "عيد الفطر", what: "라마단(금식의 달)이 끝난 것을 축하하는 이슬람 최대 명절이에요. 이슬람력 10월(샤우왈) 1일이에요.", why: "한 달 동안의 금식을 마치고 감사 예배를 드린 뒤 가족·친척을 찾아가 인사하고 아이들에게 용돈(이디야)을 줘요.", site: "정부가 보통 4~5일 연휴를 발표해요. 이라크인 근로자 대부분이 고향에 가니 인력 공백과 귀성 교통 정체를 미리 계획하세요. 축포가 자주 있어요.", lunar: true },
  "Eid al-Fitr holiday": { same: "Eid al-Fitr" },
  "Nowruz": { ar: "عيد نوروز", what: "춘분에 맞는 페르시아·쿠르드 전통 새해예요.", why: "쿠르드족의 대표 명절이에요. 폭군을 물리친 대장장이 카와 전설에 따라 언덕에서 불을 피우며 봄을 맞아요. 이라크 전국 공휴일이에요.", site: "쿠르디스탄 지역(에르빌·술라이마니야)은 큰 축제와 나들이로 붐벼요. 쿠르드인 직원이 있으면 휴가를 챙겨 주세요." },
  "Labour Day": { ar: "عيد العمال", what: "세계 노동절이에요.", why: "1886년 미국 시카고 노동자들의 8시간 노동 요구에서 시작된 국제 기념일이에요. 이라크도 공식 휴일로 지켜요.", site: "노조·정당이 집회를 여는 경우가 있어요. 바그다드 타흐리르 광장 주변은 피하는 게 좋아요." },
  "Eid al-Adha": { ar: "عيد الأضحى", what: "'희생제'예요. 메카 성지순례(하지)가 끝날 무렵인 이슬람력 12월 10일에 지켜요.", why: "아브라함(이브라힘)이 신의 명령에 아들을 바치려 하자 신이 대신 양을 내려 준 이야기를 기려요. 양·소를 잡아 고기를 가족·이웃·가난한 이들과 나눠요.", site: "이슬람 명절 중 가장 긴 연휴(보통 4~5일)예요. 거리에서 가축 도축이 많아 위생·악취 문제가 생기고, 귀성 교통이 몰려요.", lunar: true },
  "Eid al-Adha holiday": { same: "Eid al-Adha" },
  "Eid al-Ghadeer": { ar: "عيد الغدير", what: "시아파 무슬림의 명절이에요. 이슬람력 12월 18일이에요.", why: "632년 예언자 무함마드가 마지막 순례에서 돌아오던 길에 '가디르 쿰'이라는 곳에서 사촌 알리를 후계자로 지목했다고 시아파가 믿는 날이에요. 2024년 공휴일법이 바뀌면서 공식 휴일이 됐어요.", site: "시아파 지역(바그다드 동부·남부)에서 축하 행사가 열려요. 수니파 쪽에서는 반대 목소리도 있었던 날이라, 종교 이야기는 꺼내지 않는 게 좋아요.", lunar: true },
  "Islamic New Year": { ar: "رأس السنة الهجرية", what: "이슬람력(히즈라력) 새해 첫날, 1월(무하람) 1일이에요.", why: "622년 예언자 무함마드가 메카에서 메디나로 옮겨 간 '히즈라'를 기준으로 해를 세요.", site: "이날부터 시아파의 애도 기간(무하람)이 시작돼요. 열흘 뒤 아슈라까지 검은 깃발이 걸리고, 축하·음악은 삼가는 분위기예요.", lunar: true },
  "Ashura": { ar: "عاشوراء", what: "시아파에게 가장 슬픈 추모일이에요. 이슬람력 1월(무하람) 10일이에요.", why: "680년 카르발라 전투에서 예언자의 손자 이맘 후세인과 그 일행이 우마이야 왕조 군대에 맞서다 순교한 날을 기려요.", site: "카르발라로 수백만 명이 순례하고, 바그다드에서도 대규모 행렬이 이어져요. 남쪽 도로 혼잡·검문 강화를 예상하세요. 현장에서 음악을 틀거나 웃고 떠드는 행동은 삼가세요. 40일 뒤 '아르바인' 때는 더 큰 도보 순례가 있어요.", lunar: true },
  "Republic Day": { ar: "ذكرى ثورة 14 تموز", what: "공화국 수립 기념일(7월 14일 혁명)이에요.", why: "1958년 7월 14일 압둘 카림 카심 장군이 이끈 군사 혁명으로 하심 왕조가 무너지고 이라크가 공화국이 된 날이에요.", site: "한여름이라 휴일과 관계없이 폭염 대책을 유지하세요." },
  "The Prophet's Birthday": { ar: "المولد النبوي الشريف", what: "예언자 무함마드의 탄신일(마울리드)이에요. 이슬람력 3월(라비 알아왈) 12일이에요.", why: "수니파는 12일, 시아파는 17일을 탄신일로 봐서 이라크에서는 두 날 모두 기념하는 분위기가 있어요.", site: "바그다드 아다미야의 아부 하니파 사원 주변에서 행렬과 축하 행사가 열려요. 그 주변 교통이 막혀요.", lunar: true },
  "Iraqi National Day": { ar: "اليوم الوطني العراقي", what: "이라크의 '국경일'이에요. 독립을 기념하는 날이에요.", why: "1932년 10월 3일 이라크가 영국 위임통치에서 벗어나 국제연맹에 가입하면서 독립국으로 인정받은 날이에요. 2020년 정부가 이날을 공식 국경일로 정했어요.", site: "관공서·학교가 쉬고 국기 게양 행사가 있어요. 정부 기관과의 서류·허가 업무가 멈추니 일정에 반영하세요." },
  "Victory Day": { ar: "يوم النصر على داعش", what: "IS(다에시) 격퇴 승전 기념일이에요.", why: "2017년 12월 10일 하이다르 알아바디 총리가 3년 넘게 이어진 IS와의 전쟁에서 이라크 영토를 모두 되찾았다고 선언한 날이에요.", site: "전사자 추모 행사와 군·경 행사가 열려요. 안보 관련 기념일이라 검문소가 평소보다 엄격할 수 있어요." },
  "Christmas Day": { ar: "عيد الميلاد المجيد", what: "성탄절이에요.", why: "이라크에는 칼데아·아시리아 등 오래된 기독교 공동체가 있어요. 2018년부터 기독교인뿐 아니라 모든 국민의 공식 휴일이 됐어요.", site: "바그다드 카라다 지역 교회 주변 경비가 강화돼요." },
};
const IQ_ANN_INFO = "정부·주(州) 의회가 종교 추모일, 폭염, 행사 등을 이유로 며칠 전에 갑자기 발표하는 휴무예요. 해당 주만 쉬는 경우가 많으니 바그다드가 포함되는지 꼭 확인하세요.";
/* 발표 휴무 사유별 설명 (사유 글자에 이 낱말이 들어 있으면 함께 보여 줌) */
const IQ_ANN_REASON = [
  ["파티마", "예언자 무함마드의 딸이자 이맘 알리의 아내인 파티마 알자흐라의 기일이에요. 시아파 추모일이라 시아파가 많은 남부·중부 주에서 휴무를 발표하곤 해요."],
  ["아르바인", "아슈라(이맘 후세인 순교일) 40일 뒤의 추모일이에요. 수백만 명이 카르발라까지 걸어서 순례해서 남부 도로가 거의 마비돼요."],
  ["카딤", "7대 이맘 무사 알카딤의 순교일이에요. 바그다드 카디미야 성지로 큰 도보 순례가 몰려 바그다드 시내 교통이 크게 막혀요."],
  ["알리", "이맘 알리의 순교일(라마단 21일 무렵)이에요. 나자프 성지를 중심으로 추모 행사가 열려요."],
  ["폭염", "기온이 50℃ 가까이 오르면 전력난과 폭염 때문에 관공서 근무를 쉬게 하는 경우예요. 현장도 휴식·작업시간 조정을 검토하세요."],
  ["선거", "선거나 인구조사 때 투표·조사 진행을 위해 쉬어요. 이동 통제나 통행금지가 함께 나오기도 해요."],
];
function iqInfo(n) { const x = IQ_INFO[n]; return x && x.same ? IQ_INFO[x.same] : x; }
/* 이라크 공휴일 한국어 이름 (달력 위 '다가오는 일정' 줄·말풍선용) */
const IQ_KO = { "New Year's Day": "신정", "Army Day": "국군의 날", "Eid al-Fitr": "이드 알피트르 (라마단 종료)", "Eid al-Fitr holiday": "이드 알피트르 연휴", "Nowruz": "노루즈 (쿠르드 새해)", "Labour Day": "노동절", "Eid al-Adha": "이드 알아드하 (희생제)", "Eid al-Adha holiday": "이드 알아드하 연휴", "Eid al-Ghadeer": "가디르 축일", "Islamic New Year": "이슬람 새해", "Ashura": "아슈라", "Republic Day": "공화국의 날", "The Prophet's Birthday": "예언자 탄신일", "Iraqi National Day": "이라크 국경일", "Victory Day": "승전 기념일", "Christmas Day": "성탄절" };
const iqKo = (n) => IQ_KO[n] || n;
function iqAnnLabel(h) {
  if (!h) return "";
  const where = h.scope === "전국" ? "전국 휴무" : h.baghdad === true ? "바그다드 휴무" : "일부 주 휴무";
  return `${h.reason} · ${where}${h.verified === false ? " (미확인)" : ""}`;
}
/* 현장 일정 (달력에 금색 점 + 아래 목록에 표시). 새 일정은 여기에 한 줄씩 추가 */
const SITE_EVENTS = {
  "2026-10-15": "얼음물 배부 종료",
  "2026-10-20": "안전보건교육 (이라크인·TCN 근로자)",
};
/* 매달 반복 현장 일정: 소화기 일제 점검 기간 (매달 1~5일, 2026년 11월부터) — 달력 칸 아래 주황 띠 + 목록 한 줄 */
const MONTHLY_EVENTS = [
  { from: "2026-11", d1: 1, d2: 5, ic: "🧯", name: "소화기 일제 점검 기간", cls: "has-firecheck" },
];
const monthlyOn = (y, m0, d) => { const ym = `${y}-${String(m0 + 1).padStart(2, "0")}`; return MONTHLY_EVENTS.filter((e) => ym >= e.from && d >= e.d1 && d <= e.d2); };

/* ---------------- 달력용 일별 날씨 아이콘 (Open-Meteo weathercode) ---------------- */
let CALENDAR_DAILY_FORECAST = {}; // { "YYYY-MM-DD": { code, tmax, tmin } }
let refreshHolidayCalendarWeather = null; // 아래 IIFE 안에서 실제 렌더 함수로 채워짐

function weatherCodeToIcon(code) {
  if (code === 0) return "☀️";
  if (code === 1 || code === 2) return "⛅";
  if (code === 3) return "☁️";
  if (code === 45 || code === 48) return "🌫️";
  if ([51, 53, 55, 56, 57, 80, 81, 82].includes(code)) return "🌦️";
  if ([61, 63, 65, 66, 67].includes(code)) return "🌧️";
  if ([71, 73, 75, 77, 85, 86].includes(code)) return "❄️";
  if ([95, 96, 99].includes(code)) return "⛈️";
  return "";
}

function storeDailyForecastForCalendar(daily) {
  if (!daily || !daily.time) return;
  CALENDAR_DAILY_FORECAST = {};
  daily.time.forEach((dateStr, i) => {
    CALENDAR_DAILY_FORECAST[dateStr] = {
      code: daily.weathercode ? daily.weathercode[i] : null,
      tmax: daily.temperature_2m_max ? daily.temperature_2m_max[i] : null,
      tmin: daily.temperature_2m_min ? daily.temperature_2m_min[i] : null,
    };
  });
  if (typeof refreshHolidayCalendarWeather === "function") refreshHolidayCalendarWeather();
}

(function initHolidayWidget() {
  const panel = document.getElementById("holidayPanel");
  const monthLabel = document.getElementById("holidayMonthLabel");
  const grid = document.getElementById("holidayGrid");
  const list = document.getElementById("holidayList");
  const prevBtn = document.getElementById("holidayPrevBtn");
  const nextBtn = document.getElementById("holidayNextBtn");
  if (!panel || !grid) return;

  const nowBaghdad = new Date(); // 표시 기준은 오늘 날짜(로컬)
  let viewYear = nowBaghdad.getFullYear();
  let viewMonth = nowBaghdad.getMonth(); // 0-11

  function pad2(n) { return String(n).padStart(2, "0"); }
  function dateKey(y, m, d) { return `${y}-${pad2(m + 1)}-${pad2(d)}`; }

  function renderCalendar() {
    monthLabel.textContent = `${viewYear}년 ${viewMonth + 1}월`;
    grid.innerHTML = "";

    const firstDay = new Date(viewYear, viewMonth, 1).getDay(); // 0=일요일
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const todayKey = dateKey(nowBaghdad.getFullYear(), nowBaghdad.getMonth(), nowBaghdad.getDate());

    for (let i = 0; i < firstDay; i++) {
      const empty = document.createElement("div");
      empty.className = "holiday-cell is-empty";
      grid.appendChild(empty);
    }

    const monthEntries = [];

    for (let d = 1; d <= daysInMonth; d++) {
      const key = dateKey(viewYear, viewMonth, d);
      const krName = KR_HOLIDAYS_2026[key];
      const iqName = IQ_HOLIDAYS_2026[key] || iqAnnLabel(IQ_ANNOUNCED[key]);
      const evName = SITE_EVENTS[key];

      const cell = document.createElement("div");
      cell.className = "holiday-cell";
      if (key === todayKey) cell.classList.add("is-today");
      if (krName || iqName) cell.classList.add("has-holiday");
      if (krName) cell.classList.add("is-kr");
      if (iqName) cell.classList.add("is-iq");
      if (evName) cell.classList.add("has-event");
      const mon = monthlyOn(viewYear, viewMonth, d);
      mon.forEach((e) => { cell.classList.add(e.cls); if (d === e.d1) cell.classList.add("mo-start"); if (d === e.d2) cell.classList.add("mo-end"); });
      if (mon.length && !(krName || iqName || evName)) { cell.dataset.tip = mon.map((e) => `mo|${e.ic} ${e.name} (매달 ${e.d1}~${e.d2}일)`).join("\n"); cell.classList.add("has-tip"); }

      const num = document.createElement("span");
      num.textContent = String(d);
      cell.appendChild(num);

      const fc = CALENDAR_DAILY_FORECAST[key];
      if (fc && fc.code !== null && fc.code !== undefined) {
        const icon = document.createElement("span");
        icon.className = "holiday-weather-icon";
        icon.textContent = weatherCodeToIcon(fc.code);
        if (fc.tmax !== null && fc.tmax !== undefined) {
          icon.title = `최고 ${Math.round(fc.tmax)}° / 최저 ${Math.round(fc.tmin)}°`;
        }
        cell.appendChild(icon);

        if (fc.tmax !== null && fc.tmax !== undefined && fc.tmin !== null && fc.tmin !== undefined) {
          const temp = document.createElement("span");
          temp.className = "holiday-temp";
          temp.innerHTML = `<span class="holiday-temp-max">${Math.round(fc.tmax)}°</span>/<span class="holiday-temp-min">${Math.round(fc.tmin)}°</span>`;
          cell.appendChild(temp);
        }
      }

      if (krName || iqName || evName) {
        const dots = document.createElement("span");
        dots.className = "holiday-dots";
        if (krName) {
          const dot = document.createElement("span");
          dot.className = "holiday-dot holiday-dot-kr";
          dots.appendChild(dot);
        }
        if (iqName) {
          const dot = document.createElement("span");
          dot.className = "holiday-dot holiday-dot-iq";
          dots.appendChild(dot);
        }
        if (evName) {
          const dot = document.createElement("span");
          dot.className = "holiday-dot holiday-dot-ev";
          dots.appendChild(dot);
        }
        cell.appendChild(dots);
        const titleParts = [];
        if (krName) titleParts.push(`🇰🇷 ${krName}`);
        if (iqName) titleParts.push(`🇮🇶 ${iqName}`);
        if (evName) titleParts.push(`📌 ${evName}`);
        mon.forEach((e) => titleParts.push(`${e.ic} ${e.name}`));
        cell.dataset.tip = [krName && `kr|한국 · ${krName}`, iqName && `iq|이라크 · ${iqKo(iqName)}|${IQ_HOLIDAYS_2026[key] ? IQ_HOLIDAYS_2026[key] : "@ann"}`, evName && `ev|${evName}`, ...mon.map((e) => `mo|${e.ic} ${e.name}`)].filter(Boolean).join("\n");
        cell.classList.add("has-tip");
        monthEntries.push({ d, krName, iqName, evName });
      }

      grid.appendChild(cell);
    }

    list.innerHTML = "";
    // 매달 반복 일정은 날짜 범위로 한 줄 (맨 위)
    const ym = `${viewYear}-${pad2(viewMonth + 1)}`;
    MONTHLY_EVENTS.filter((e) => ym >= e.from).forEach((e) => {
      const li = document.createElement("li"); li.className = "holiday-list-mo";
      li.innerHTML = `<span class="holiday-list-date">${pad2(viewMonth + 1)}/${pad2(e.d1)}~${pad2(e.d2)}</span><span><span class="holiday-list-fire">${e.ic} ${e.name}</span> <small>매달 ${e.d1}~${e.d2}일</small></span>`;
      list.appendChild(li);
    });
    if (monthEntries.length === 0 && !list.children.length) {
      const li = document.createElement("li");
      li.className = "holiday-list-empty";
      li.textContent = "이번 달은 공휴일·현장 일정이 없습니다.";
      list.appendChild(li);
    } else {
      monthEntries.forEach(({ d, krName, iqName, evName }) => {
        const li = document.createElement("li");
        const dateSpan = document.createElement("span");
        dateSpan.className = "holiday-list-date";
        dateSpan.textContent = `${pad2(viewMonth + 1)}/${pad2(d)}`;
        li.appendChild(dateSpan);
        const nameSpan = document.createElement("span");
        const names = [];
        if (krName) names.push(`🇰🇷 ${krName}`);
        if (iqName) names.push(`🇮🇶 ${iqName}`);
        nameSpan.textContent = names.join("  ·  ");
        if (evName) {
          const ev = document.createElement("span");
          ev.className = "holiday-list-ev";
          ev.textContent = `📌 ${evName}`;
          if (names.length) nameSpan.append("  ·  ");
          nameSpan.appendChild(ev);
        }
        li.appendChild(nameSpan);
        list.appendChild(li);
      });
    }
    renderNext();
  }

  /* ── 달력 맨 위 '오늘·다가오는 일정' 줄: 아래 목록까지 스크롤하지 않아도 바로 보이게 ── */
  const nextBox = document.createElement("div");
  nextBox.className = "hol-next"; nextBox.id = "holidayNext";
  panel.querySelector(".holiday-weekdays").before(nextBox);
  const WD = ["일", "월", "화", "수", "목", "금", "토"];
  const esc = (x) => String(x).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  function dayItems(dt) {
    const y = dt.getFullYear(), m = dt.getMonth(), d = dt.getDate(), key = dateKey(y, m, d), out = [];
    const ann = !IQ_HOLIDAYS_2026[key] && IQ_ANNOUNCED[key];
    if (IQ_HOLIDAYS_2026[key]) out.push({ k: "iq", t: "이라크 · " + iqKo(IQ_HOLIDAYS_2026[key]) });
    if (ann) out.push({ k: "iq", t: "이라크 · " + iqAnnLabel(ann) + ((ann.provinces || []).length ? ` (${ann.provinces.join("·")})` : ""), ann: true });
    if (KR_HOLIDAYS_2026[key]) out.push({ k: "kr", t: "한국 · " + KR_HOLIDAYS_2026[key] });
    if (SITE_EVENTS[key]) out.push({ k: "ev", t: SITE_EVENTS[key] });
    monthlyOn(y, m, d).forEach((e) => { if (d === e.d1) out.push({ k: "mo", t: `${e.ic} ${e.name} (${e.d1}~${e.d2}일)` }); });
    return out;
  }
  function renderNext() {
    const t0 = new Date(); t0.setHours(0, 0, 0, 0);
    const rows = []; let moShown = false;
    for (let i = 0; i <= 45 && rows.length < 3; i++) {
      const dt = new Date(t0); dt.setDate(t0.getDate() + i);
      let it = dayItems(dt);
      if (moShown) it = it.filter((x) => x.k !== "mo");
      if (it.some((x) => x.k === "mo")) moShown = true;
      if (it.length) rows.push({ i, dt, it });
    }
    if (!rows.length) { nextBox.className = "hol-next is-quiet"; nextBox.innerHTML = `<div class="hol-next-h">📅 앞으로 45일 동안 휴일·현장 일정이 없어요</div>`; return; }
    const soon = rows[0].i <= 3 && rows[0].it.some((x) => x.k === "iq" || x.k === "kr");
    nextBox.className = "hol-next" + (soon ? " is-soon" : "");
    nextBox.innerHTML = `<div class="hol-next-h">${soon ? "🔔 곧 휴일이에요" : "📅 다가오는 일정"}</div>` + rows.map((r) => {
      const dd = r.i === 0 ? "오늘" : r.i === 1 ? "내일" : `D-${r.i}`;
      return `<button type="button" class="hol-next-row${r.i <= 1 ? " is-now" : ""}" data-y="${r.dt.getFullYear()}" data-m="${r.dt.getMonth()}" data-d="${r.dt.getDate()}">`
        + `<span class="hol-dd">${dd}</span><span class="hol-dt">${r.dt.getMonth() + 1}/${r.dt.getDate()}(${WD[r.dt.getDay()]})</span>`
        + `<span class="hol-nm">${r.it.map((x) => `<span class="hol-it k-${x.k}"><i></i>${esc(x.t)}${x.ann ? " <em>발표</em>" : ""}</span>`).join("")}</span></button>`;
    }).join("");
  }
  nextBox.addEventListener("click", (e) => {
    const b = e.target.closest(".hol-next-row"); if (!b) return;
    e.stopPropagation();
    viewYear = +b.dataset.y; viewMonth = +b.dataset.m; renderCalendar();
    if (typeof alignSideWidgets === "function") alignSideWidgets();
    const c = [...grid.querySelectorAll(".holiday-cell:not(.is-empty)")][+b.dataset.d - 1];
    if (c) { c.classList.add("hol-flash"); showTip(c); setTimeout(() => c.classList.remove("hol-flash"), 2400); }
  });

  /* ── 칸에 마우스를 올리거나 누르면 그날 내용이 말풍선으로 ── */
  const tip = document.createElement("div"); tip.className = "hol-tip"; tip.hidden = true; document.body.appendChild(tip); // 오른쪽 아래 떠 있는 버튼들보다 위에 보이도록 body에 붙임
  window.addEventListener("scroll", () => { if (!tip.hidden) hideTip(); }, { passive: true });
  let tipCell = null;
  function showTip(c) {
    if (!c || !c.dataset.tip) return;
    tipCell = c;
    const d = c.querySelector("span").textContent;
    let rich = false;
    tip.innerHTML = `<b>${viewMonth + 1}월 ${d}일</b>` + c.dataset.tip.split("\n").map((x) => {
      const [k, t, en] = x.split("|");
      let html = `<div class="hol-it k-${k}"><i></i>${esc(t)}</div>`;
      const inf = en && en !== "@ann" ? iqInfo(en) : null;
      if (inf) {
        rich = true;
        html += `<div class="hol-info">${inf.ar ? `<div class="hol-ar" dir="rtl" lang="ar">${esc(inf.ar)}</div>` : ""}`
          + `<p><span>무슨 날</span>${esc(inf.what)}</p><p><span>유래</span>${esc(inf.why)}</p><p class="hol-site"><span>현장 참고</span>${esc(inf.site)}</p>`
          + (inf.lunar ? `<p class="hol-lunar">🌙 이슬람력(음력) 날짜라 초승달 관측에 따라 하루 앞뒤로 바뀔 수 있어요. 정확한 날은 정부 발표를 따르세요.</p>` : "") + `</div>`;
      } else if (en === "@ann") {
        rich = true;
        const key = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`, a = IQ_ANNOUNCED[key] || {};
        const why = IQ_ANN_REASON.find(([w]) => (a.reason || "").includes(w));
        html += `<div class="hol-info">`
          + ((a.provinces || []).length ? `<p><span>쉬는 지역</span>${esc(a.provinces.join(" · "))}${a.baghdad === true ? "" : " <small>(바그다드는 해당 없음)</small>"}</p>` : a.scope === "전국" ? `<p><span>쉬는 지역</span>이라크 전국</p>` : "")
          + (why ? `<p><span>유래</span>${esc(why[1])}</p>` : "")
          + (a.verified === false ? `<p class="hol-lunar">⚠ 아직 한 곳에서만 보도됐어요 (정부 발표·다른 언론 확인 전). 실제 휴무인지 공지를 확인하세요.${a.link ? ` <a href="${esc(a.link)}" target="_blank" rel="noopener">기사 보기</a>` : ""}</p>` : "")
          + `<p class="hol-site"><span>발표 휴무</span>${esc(IQ_ANN_INFO)}</p></div>`;
      }
      return html;
    }).join("");
    tip.classList.toggle("is-rich", rich);
    tip.hidden = false;
    const pr = panel.getBoundingClientRect(), cr = c.getBoundingClientRect();
    const w = tip.offsetWidth, h = tip.offsetHeight, vw = document.documentElement.clientWidth;
    // 화면 좌표(position: fixed). 넓은 설명은 달력 왼쪽(본문 위)으로 넘어가도 되게, 화면 밖으로만 안 나가게
    let left = cr.left + cr.width / 2 - w / 2;
    left = Math.min(left, (rich ? vw - 8 : pr.right - 6) - w);
    left = Math.max(left, rich ? 8 : pr.left + 6);
    tip.style.left = left + "px";
    // 아래 공간이 모자라면 칸 위쪽에 띄운다
    const below = cr.bottom + 6 + h <= window.innerHeight - 8 || cr.top - 6 - h < 8;
    tip.style.top = (below ? cr.bottom + 6 : cr.top - 6 - h) + "px";
  }
  function hideTip() { tip.hidden = true; tipCell = null; }
  grid.addEventListener("pointerover", (e) => { if (e.pointerType !== "mouse") return; const c = e.target.closest(".has-tip"); if (c && c !== tipCell) showTip(c); });
  grid.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") hideTip(); });
  grid.addEventListener("click", (e) => { const c = e.target.closest(".has-tip"); if (!c) { hideTip(); return; } e.stopPropagation(); if (tipCell === c && !tip.hidden) hideTip(); else showTip(c); });
  document.addEventListener("click", (e) => { if (!panel.contains(e.target) && !tip.contains(e.target)) hideTip(); });

  // 발표된 휴무(자동 수집)를 받아 달력에 더한다 — 상황실을 켜 둔 채로도 새 발표를 잡도록 30분마다 다시 확인
  const loadAnnounced = () => fetch("iraq-issues.json", { cache: "no-store" }).then((r) => r.ok ? r.json() : null).then((j) => {
    const list = (j && j.announcedHolidays) || [];
    let added = 0;
    // 서버 목록에서 빠진 발표(가짜로 판명 등)는 달력에서도 내린다
    Object.keys(IQ_ANNOUNCED).forEach((k) => { if (IQ_ANNOUNCED[k] && IQ_ANNOUNCED[k].link && !list.some((h) => h.date === k)) { delete IQ_ANNOUNCED[k]; added++; } });
    list.forEach((h) => { if (h && h.date && !IQ_HOLIDAYS_2026[h.date]) { const was = IQ_ANNOUNCED[h.date]; if (!was || h.scope === "전국" || (h.provinces || []).length > (was.provinces || []).length || (was.verified === false && h.verified !== false) || (was.link === h.link && was.verified !== h.verified)) { IQ_ANNOUNCED[h.date] = h; added++; } } });
    if (added) renderCalendar();
  }).catch(() => {}).then(() => holidayPopup());
  loadAnnounced();
  setInterval(loadAnnounced, 30 * 60000);

  /* ── 휴일 팝업: 3일 안에 한국·이라크 공휴일이 오거나, 갑작스러운 휴무가 발표되면 화면 가운데에 한 번 띄운다 ──
     PC(브라우저)마다 같은 휴일은 한 번만. ⚙ 설정 › '닫은 알림 다시 보기'로 다시 볼 수 있음 */
  const POP_KEY = "hseHolPop";
  const popSeen = () => { try { return JSON.parse(localStorage.getItem(POP_KEY) || "[]"); } catch (e) { return []; } };
  const popBase = (k, t) => k === "kr" ? t.replace(/ (연휴|대체공휴일)$/, "") : ((IQ_INFO[t] && IQ_INFO[t].same) || t);
  function holidayPopup() {
    if (document.querySelector(".hol-pop-bg")) return;
    const t0 = new Date(); t0.setHours(0, 0, 0, 0);
    const seen = popSeen(), rows = [], keys = [];
    for (let i = 0; i <= 60; i++) {
      const dt = new Date(t0); dt.setDate(t0.getDate() + i);
      const y = dt.getFullYear(), m = dt.getMonth(), d = dt.getDate(), key = dateKey(y, m, d);
      const items = [];
      const ann = !IQ_HOLIDAYS_2026[key] && IQ_ANNOUNCED[key];
      if (ann && ann.verified !== false) items.push({ k: "iq", ann, pk: `ann:${key}`, t: iqAnnLabel(ann) });   // 미확인 휴무는 팝업 없이 달력에만           // 발표 휴무는 날짜가 멀어도 띄움
      if (i <= 3) {                                                                          // 정기 공휴일은 3일 안일 때
        if (IQ_HOLIDAYS_2026[key]) items.push({ k: "iq", en: IQ_HOLIDAYS_2026[key], pk: `iq:${y}:${popBase("iq", IQ_HOLIDAYS_2026[key])}`, t: iqKo(IQ_HOLIDAYS_2026[key]) });
        if (KR_HOLIDAYS_2026[key]) items.push({ k: "kr", pk: `kr:${y}:${popBase("kr", KR_HOLIDAYS_2026[key])}`, t: KR_HOLIDAYS_2026[key] });
      }
      if (items.length) rows.push({ i, dt, items });
      items.forEach((x) => keys.push(x.pk));
    }
    const fresh = keys.filter((k) => !seen.includes(k));
    if (!fresh.length) return;
    const isAnn = rows.some((r) => r.items.some((x) => x.ann && fresh.includes(x.pk)));
    const ddOf = (i) => i === 0 ? "오늘" : i === 1 ? "내일" : `D-${i}`;
    const body = rows.map((r) => r.items.map((x) => {
      const inf = x.en ? iqInfo(x.en) : null;
      const prov = x.ann && (x.ann.provinces || []).length ? `<p><span>쉬는 지역</span>${esc(x.ann.provinces.join(" · "))}${x.ann.baghdad === true ? "" : " <small>(바그다드는 해당 없음 — 현장은 평소대로일 수 있어요)</small>"}</p>` : x.ann && x.ann.scope === "전국" ? `<p><span>쉬는 지역</span>이라크 전국</p>` : "";
      const why = x.ann ? IQ_ANN_REASON.find(([w]) => (x.ann.reason || "").includes(w)) : null;
      return `<div class="hol-pop-row${fresh.includes(x.pk) ? " is-new" : ""}">
        <div class="hol-pop-d"><b>${ddOf(r.i)}</b><span>${r.dt.getMonth() + 1}/${r.dt.getDate()}(${WD[r.dt.getDay()]})</span></div>
        <div class="hol-pop-t"><div class="hol-it k-${x.k}"><i></i>${x.k === "kr" ? "한국" : "이라크"} · ${esc(x.t)}${x.ann ? " <em>발표</em>" : ""}</div>
          <div class="hol-info">${inf && inf.ar ? `<div class="hol-ar" dir="rtl" lang="ar">${esc(inf.ar)}</div>` : ""}${prov}
            ${inf ? `<p><span>무슨 날</span>${esc(inf.what)}</p><p class="hol-site"><span>현장 참고</span>${esc(inf.site)}</p>${inf.lunar ? `<p class="hol-lunar">🌙 이슬람력 날짜라 하루 앞뒤로 바뀔 수 있어요.</p>` : ""}` : ""}
            ${why ? `<p><span>유래</span>${esc(why[1])}</p>` : ""}${x.ann ? `<p class="hol-lunar">${esc(IQ_ANN_INFO)}</p>` : ""}
            ${x.k === "kr" ? `<p class="hol-lunar">한국 본사·협력사 연락이 어려울 수 있어요. 결재·송금 일정을 미리 챙기세요.</p>` : ""}</div></div></div>`;
    }).join("")).join("");
    const bg = document.createElement("div"); bg.className = "ntc-pop-bg hol-pop-bg";
    bg.innerHTML = `<div class="ntc-pop hol-pop${isAnn ? " is-ann" : ""}" role="dialog" aria-label="휴일 안내">
      <div class="ntc-pop-h"><span class="ntc-pop-k">${isAnn ? "📢 갑작스러운 휴무 발표" : "🔔 곧 휴일이에요"}</span><button type="button" class="ntc-x" aria-label="닫기">✕</button></div>
      <h2>${isAnn ? "이라크 정부가 휴무를 발표했어요" : "다가오는 휴일을 확인하세요"}</h2>
      <div class="hol-pop-list">${body}</div>
      <div class="ntc-pop-f"><button type="button" class="hol-pop-cal">📅 달력에서 보기</button><button type="button" class="ntc-ok">확인</button></div></div>`;
    const close = () => {
      try { localStorage.setItem(POP_KEY, JSON.stringify(popSeen().concat(fresh).slice(-80))); } catch (e) {}
      bg.classList.add("out"); setTimeout(() => bg.remove(), 250); document.removeEventListener("keydown", onEsc);
    };
    const onEsc = (e) => { if (e.key === "Escape") close(); };
    bg.addEventListener("click", (e) => {
      if (e.target.closest(".hol-pop-cal")) {
        close();
        const r0 = rows.find((r) => r.items.some((x) => fresh.includes(x.pk))) || rows[0];
        viewYear = r0.dt.getFullYear(); viewMonth = r0.dt.getMonth(); renderCalendar();
        if (typeof alignSideWidgets === "function") alignSideWidgets();
        panel.scrollIntoView({ behavior: "smooth", block: "center" });
        setTimeout(() => { const c = [...grid.querySelectorAll(".holiday-cell:not(.is-empty)")][r0.dt.getDate() - 1]; if (c) { c.classList.add("hol-flash"); showTip(c); setTimeout(() => c.classList.remove("hol-flash"), 2400); } }, 700);
        return;
      }
      if (e.target === bg || e.target.closest(".ntc-x, .ntc-ok")) close();
    });
    document.addEventListener("keydown", onEsc);
    // 인트로·공지 팝업이 끝난 뒤에 띄운다
    let waited = 0;
    const tryShow = () => {
      if ((document.querySelector(".hse-intro") || document.querySelector(".ntc-pop-bg:not(.hol-pop-bg)") || document.querySelector(".hg-bubble")) && waited < 180000) { waited += 800; return setTimeout(tryShow, 800); }
      if (!document.querySelector(".hol-pop-bg")) document.body.appendChild(bg);
    };
    setTimeout(tryShow, 1500);
  }

  function openPanel() {
    renderCalendar();
    if (typeof alignSideWidgets === "function") alignSideWidgets();
  }

  prevBtn.addEventListener("click", (e) => {
    e.stopPropagation(); hideTip();
    viewMonth -= 1;
    if (viewMonth < 0) { viewMonth = 11; viewYear -= 1; }
    renderCalendar();
    if (typeof alignSideWidgets === "function") alignSideWidgets();
  });
  nextBtn.addEventListener("click", (e) => {
    e.stopPropagation(); hideTip();
    viewMonth += 1;
    if (viewMonth > 11) { viewMonth = 0; viewYear += 1; }
    renderCalendar();
    if (typeof alignSideWidgets === "function") alignSideWidgets();
  });

  // 항상 표시: 페이지 로드 시 바로 렌더링
  openPanel();

  // 날씨 데이터가 나중에 도착했을 때(비동기) 달력을 다시 그릴 수 있도록 외부에 노출
  refreshHolidayCalendarWeather = () => {
    renderCalendar();
    if (typeof alignSideWidgets === "function") alignSideWidgets();
  };
})();


/* 탭(소분류) → 그 탭이 속한 대분류의 배경 이름 */
const BG_OF_GROUP = { home: "bg-dashboard", safety: "bg-safety", health: "bg-health", env: "bg-env", fire: "bg-fire", etc: "bg-etc" };
function bgClassOfView(viewId) {
  const b = document.querySelector(`.sub-row .tab-btn[data-view="${viewId}"]`);
  const g = b && b.closest(".sub-row") ? b.closest(".sub-row").dataset.group : "home";
  return BG_OF_GROUP[g] || "bg-dashboard";
}

/* 공항 전광판식 시계: 숫자가 바뀌는 칸만 위쪽 반이 접히며 넘어간다 */
const FLAP_CLOCK_REDUCE = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
function flapClock(el, text) {
  if (!el) return;
  if (FLAP_CLOCK_REDUCE) { el.textContent = text; return; }
  if (!el.classList.contains("flapclock")) {
    el.classList.add("flapclock");
    el.innerHTML = [...text].map((ch) => (/\d/.test(ch)
      ? `<span class="fc" data-v="${ch}"><span class="fc-top">${ch}</span><span class="fc-bot">${ch}</span><span class="fc-flip fc-flip-top">${ch}</span><span class="fc-flip fc-flip-bot">${ch}</span></span>`
      : `<span class="fc-sep">${ch}</span>`)).join("");
    return;
  }
  const cards = el.querySelectorAll(".fc");
  const digits = [...text].filter((c) => /\d/.test(c));
  cards.forEach((card, i) => {
    const nv = digits[i], ov = card.dataset.v;
    if (nv === undefined || nv === ov) return;
    card.dataset.v = nv;
    const top = card.querySelector(".fc-top"), bot = card.querySelector(".fc-bot");
    const ft = card.querySelector(".fc-flip-top"), fb = card.querySelector(".fc-flip-bot");
    // 뒤쪽 위 반쪽은 새 숫자, 앞에서 접히는 위 반쪽은 옛 숫자 → 접힌 뒤 아래 반쪽이 새 숫자로 펼쳐짐
    top.textContent = nv; ft.textContent = ov; fb.textContent = nv; bot.textContent = ov;
    card.classList.remove("flipping"); void card.offsetWidth; card.classList.add("flipping");
    clearTimeout(card._t);
    card._t = setTimeout(() => { bot.textContent = nv; card.classList.remove("flipping"); }, 600);
  });
  el.setAttribute("aria-label", text);
}

function updateClock() {
  const now = new Date();
  const timeFmt = new Intl.DateTimeFormat("ko-KR", {
    timeZone: TIMEZONE, hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false
  });
  const dateFmt = new Intl.DateTimeFormat("ko-KR", {
    timeZone: TIMEZONE, year: "numeric", month: "long", day: "numeric", weekday: "long"
  });
  flapClock(document.getElementById("clock"), timeFmt.format(now));
  document.getElementById("date").textContent = dateFmt.format(now);

  const kstFmt = new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false
  });
  const kstEl = document.getElementById("clockKst");
  if (kstEl) kstEl.textContent = kstFmt.format(now);
}
updateClock();
setInterval(updateClock, 1000);

/* ---------------- data.json 로드 & 렌더 ---------------- */
async function loadSiteData() {
  try {
    const res = await fetch("data.json", { cache: "no-store" });
    if (!res.ok) throw new Error("data.json 로드 실패");
    const data = await res.json();
    renderIncidentCounter(data.site);
    renderMetrics(data.metrics);
    renderNotices(data.notices);
    renderContacts(data.emergencyContacts);
    renderOrgChart(data.orgChart);
    renderIncidentByDept(data.site ? data.site.incidentByDept : null);
  } catch (err) {
    console.error(err);
    document.getElementById("lastIncidentText").textContent =
      "data.json을 불러올 수 없습니다 (로컬에서 열람 시 브라우저 보안정책으로 fetch가 막힐 수 있습니다. GitHub Pages 배포 후 정상 동작합니다).";
  }
}

function renderIncidentCounter(site) {
  if (!site) return;
  const start = new Date(site.lastIncidentDate + "T00:00:00");
  const now = new Date();
  const days = Math.max(0, Math.floor((now - start) / 86400000));
  animateCount(document.getElementById("incidentFreeDays"), days);
  // 두 줄로 나눠 표시: 기준일 / 무사고 문구 (긴 한 줄이 어색하게 꺾이지 않게)
  document.getElementById("lastIncidentText").innerHTML =
    `최종 사고 기준일: ${escapeHtml(site.lastIncidentDate)}<br>무사고 목표를 함께 지켜주세요.`;
  document.getElementById("monthlyInspections").textContent = site.monthlyInspections ?? "–";
  document.getElementById("trainingRate").textContent = site.trainingRate ?? "–";
  document.getElementById("incidentCount").textContent = site.incidentCount ?? "–";
  renderConstructionCounter(site);
}

function renderConstructionCounter(site) {
  if (!site || !site.constructionStartDate) return;
  const start = new Date(site.constructionStartDate + "T00:00:00");
  const now = new Date();
  const days = Math.max(0, Math.floor((now - start) / 86400000));
  animateCount(document.getElementById("constructionDays"), days);
  document.getElementById("constructionStartText").textContent =
    `착공일: ${site.constructionStartDate} · 오늘까지 누적 공사일수`;
}

function animateCount(el, target) {
  let current = 0;
  const step = Math.max(1, Math.ceil(target / 60));
  const timer = setInterval(() => {
    current += step;
    if (current >= target) { current = target; clearInterval(timer); }
    el.textContent = current.toLocaleString("ko-KR");
  }, 16);
}

function renderMetrics(metrics) {
  const list = document.getElementById("metricList");
  if (!metrics || !metrics.length) {
    list.innerHTML = `<li class="metric-row skeleton">등록된 안전 지표가 없습니다.</li>`;
    return;
  }
  list.innerHTML = metrics.map(m => `
    <li class="metric-row">
      <span>${escapeHtml(m.label)}</span>
      <span class="metric-value">${escapeHtml(m.value)}</span>
    </li>
  `).join("");
}

function renderNotices(notices) {
  const list = document.getElementById("noticeList");
  if (!notices || !notices.length) {
    list.innerHTML = `<li class="notice-row skeleton">등록된 공지사항이 없습니다.</li>`;
    return;
  }
  // 'until' 날짜가 지난 공지는 화면에서 내린다 (data.json 에는 남아 있음)
  const todayN = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Baghdad" }).format(new Date());
  notices = notices.filter((n) => !n.until || todayN <= n.until);
  // 중요도순(긴급 → 주의 → 안내), 같은 등급 안에서는 data.json 순서 그대로
  const rank = { "긴급": 0, "주의": 1, "안내": 2 };
  notices = notices.map((n, i) => [n, i]).sort((x, y) => ((rank[x[0].level] ?? 3) - (rank[y[0].level] ?? 3)) || (x[1] - y[1])).map((x) => x[0]);
  // 공지가 길어져도 아래 '오늘 작업 현황'이 밀려나지 않게: 본문은 두 줄만, 누르면 그 공지만 펼침 · 2개 넘으면 '더 보기'
  const SHOW = 2;
  if (!list.dataset.tapBound) { list.dataset.tapBound = "1"; list.addEventListener("click", (e) => {
    const more = e.target.closest(".notice-more button");
    if (more) { const all = list.classList.toggle("all"); more.textContent = all ? "공지 접기 ⌃" : more.dataset.label; if (!all) list.querySelectorAll(".notice-extra.open").forEach((x) => x.classList.remove("open")); return; }
    const r = e.target.closest(".notice-row"); if (!r || e.target.closest("a")) return;
    const was = r.classList.contains("open"); list.querySelectorAll(".notice-row.open").forEach((x) => x.classList.remove("open")); if (!was) r.classList.add("open");
  }); }
  list.classList.remove("all");
  list.innerHTML = notices.map((n, i) => `
    <li class="notice-row level-${escapeHtml(n.level)}${i >= SHOW ? " notice-extra" : ""}" title="눌러서 전체 내용 보기">
      <div class="notice-top">
        <span class="notice-title"><span class="notice-tag">${escapeHtml(n.level)}</span>${escapeHtml(n.title)}${n.image ? ' <span class="notice-cam" title="사진 있음">📷</span>' : ""}</span>
        <span class="notice-date">${escapeHtml(n.date)}</span>
      </div>
      <div class="notice-body">${escapeHtml(n.body)}</div>
      ${n.image ? `<button type="button" class="notice-img" data-img="${escapeHtml(n.image)}" title="사진 크게 보기"><img src="${escapeHtml(n.image)}" alt="${escapeHtml(n.imageAlt || n.title)}" loading="lazy"><span>📷 사진 보기</span></button>` : ""}
    </li>
  `).join("") + (notices.length > SHOW ? `<li class="notice-more"><button type="button" data-label="공지 ${notices.length - SHOW}개 더 보기 ⌄">공지 ${notices.length - SHOW}개 더 보기 ⌄</button></li>` : "");
  list.querySelectorAll(".notice-img").forEach((b) => b.onclick = (e) => { e.stopPropagation(); const n = notices.find((x) => x.image === b.dataset.img); if (n) noticePopup(n, true); });
  // popupUntil 날짜까지는 상황실을 열 때 팝업으로 (인트로가 끝난 뒤, 페이지당 한 번)
  if (!renderNotices._popped) {
    renderNotices._popped = true;
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Baghdad" }).format(new Date());
    const pop = notices.filter((n) => n.popupUntil && today <= n.popupUntil && today >= (n.date || "")).filter((n) => { try { return localStorage.getItem("ntcPopHide") !== today + "|" + n.title; } catch (e) { return true; } });
    if (pop.length) {
      let waited = 0;
      const tryShow = () => {
        if (document.querySelector(".hse-intro") && waited < 90000) { waited += 600; return setTimeout(tryShow, 600); }
        setTimeout(() => noticePopup(pop[0]), 1200);
      };
      tryShow();
    }
  }
}
// 공지 팝업 (사진 + 내용) — '오늘 그만 보기'는 이 브라우저에서 오늘 하루만, 순환 화면처럼 아무도 안 만지면 90초 뒤 저절로 닫힘
function noticePopup(n, manual) {
  document.querySelectorAll(".ntc-pop-bg").forEach((x) => x.remove());
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Baghdad" }).format(new Date());
  const bg = document.createElement("div"); bg.className = "ntc-pop-bg";
  bg.innerHTML = `<div class="ntc-pop level-${escapeHtml(n.level)}" role="dialog" aria-label="공지 ${escapeHtml(n.title)}">
      <div class="ntc-pop-h"><span class="notice-tag">${escapeHtml(n.level)}</span><span class="ntc-pop-k">📢 HSE 공지 · ${escapeHtml(n.date || "")}</span><button type="button" class="ntc-x" aria-label="닫기">✕</button></div>
      <h2>${escapeHtml(n.title)}</h2>
      <div class="ntc-pop-c">${n.image ? `<img src="${escapeHtml(n.image)}" alt="${escapeHtml(n.imageAlt || n.title)}">` : ""}
        <div class="ntc-pop-b">${escapeHtml(n.body)}</div></div>
      <div class="ntc-pop-f">${manual ? "" : `<button type="button" class="ntc-hide">오늘 그만 보기</button>`}<button type="button" class="ntc-ok">확인</button></div>
    </div>`;
  const close = () => { bg.classList.add("out"); setTimeout(() => bg.remove(), 250); clearTimeout(auto); };
  const auto = manual ? 0 : setTimeout(close, 90000);
  bg.addEventListener("click", (e) => { if (e.target === bg || e.target.closest(".ntc-x, .ntc-ok")) close(); });
  const hide = bg.querySelector(".ntc-hide"); if (hide) hide.onclick = () => { try { localStorage.setItem("ntcPopHide", today + "|" + n.title); } catch (e) {} close(); };
  document.addEventListener("keydown", function esc(e) { if (e.key === "Escape") { close(); document.removeEventListener("keydown", esc); } });
  document.body.appendChild(bg);
}

function renderContacts(contacts) {
  const list = document.getElementById("contactList");
  if (!contacts || !contacts.length) {
    list.innerHTML = `<li class="contact-row skeleton">등록된 연락처가 없습니다.</li>`;
    return;
  }
  list.innerHTML = contacts.map(c => `
    <li class="contact-row">
      <span>
        <span class="contact-role">${escapeHtml(c.role)}</span>
        <span class="contact-name">${escapeHtml(c.name || "")}</span>
      </span>
      <span class="contact-phone">${escapeHtml(c.phone)}</span>
    </li>
  `).join("");
}

async function loadNews() {
  const list = document.getElementById("newsList");
  try {
    const res = await fetch("news.json", { cache: "no-store" });
    if (!res.ok) throw new Error("news.json 로드 실패");
    const data = await res.json();
    renderNews(data.items, data.generatedAt);
  } catch (err) {
    console.error(err);
    list.innerHTML = `<li class="news-row skeleton">아직 news.json이 없거나 불러올 수 없습니다. GitHub Actions가 최초 1회 실행된 후 표시됩니다.</li>`;
  }
}

function renderNews(items, generatedAt) {
  const list = document.getElementById("newsList");
  if (!items || !items.length) {
    list.innerHTML = `<li class="news-row skeleton">최근 수집된 소식이 없습니다.</li>`;
    return;
  }
  list.innerHTML = items.map(n => `
    <li class="news-row">
      <div class="notice-top">
        <span class="notice-title">${escapeHtml(n.title_ko || n.title_en)}</span>
        <span class="notice-date">${escapeHtml(n.published ? n.published.slice(0, 16) : "")}</span>
      </div>
      <div class="notice-body">${escapeHtml(n.summary_ko || "")}</div>
      <div class="news-footer">
        <span class="news-source">${escapeHtml(n.source || "")}</span>
        <a class="news-link" href="${n.link}" target="_blank" rel="noopener noreferrer">원문 보기 ↗</a>
      </div>
    </li>
  `).join("");

  if (generatedAt) {
    const dt = new Date(generatedAt);
    document.getElementById("newsMeta").textContent =
      "Google News 기반 자동 수집 · 마지막 수집: " +
      new Intl.DateTimeFormat("ko-KR", { timeZone: TIMEZONE, month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).format(dt);
  }
}

function escapeHtml(str) {
  if (str === undefined || str === null) return "";
  return String(str)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/* ---------------- 날씨 & 대기질 (Open-Meteo) ---------------- */
// 일시 장애·호출 제한에 대비: 날씨와 대기질을 따로 받고, 실패하면 몇 번 다시 시도하고,
// 그래도 안 되면 마지막으로 받은 값(이 기기에 저장)을 '○시 기준'으로 보여 준다
async function fetchJsonRetry(url, tries = 3) {
  let last;
  for (let k = 0; k < tries; k++) {
    try {
      const r = await fetch(url, { cache: "no-store" });
      if (!r.ok) throw new Error("HTTP " + r.status);
      const j = await r.json();
      if (j && j.error) throw new Error(j.reason || "API error");
      return j;
    } catch (e) { last = e; if (k < tries - 1) await new Promise((res) => setTimeout(res, 1500 * (k + 1))); }
  }
  throw last;
}
const wxCache = {
  get(k) { try { const v = JSON.parse(localStorage.getItem("wx_" + k) || "null"); return v && Date.now() - v.t < 12 * 3600 * 1000 ? v : null; } catch (e) { return null; } },
  set(k, d) { try { localStorage.setItem("wx_" + k, JSON.stringify({ t: Date.now(), d })); } catch (e) {} },
};
async function loadWeather() {
  const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${BISMAYAH_LAT}&longitude=${BISMAYAH_LON}&current=temperature_2m,relative_humidity_2m,apparent_temperature,wind_speed_10m,wind_direction_10m&hourly=precipitation_probability&daily=sunrise,sunset,weathercode,temperature_2m_max,temperature_2m_min&forecast_days=16&timezone=${encodeURIComponent(TIMEZONE)}`;
  const airUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${BISMAYAH_LAT}&longitude=${BISMAYAH_LON}&current=pm10,pm2_5,ozone,uv_index&timezone=${encodeURIComponent(TIMEZONE)}`;
  const [wr, ar] = await Promise.allSettled([fetchJsonRetry(weatherUrl), fetchJsonRetry(airUrl)]);
  let weather = null, air = null, staleAt = 0;
  if (wr.status === "fulfilled" && wr.value && wr.value.current) { weather = wr.value; wxCache.set("main", weather); }
  else { const c = wxCache.get("main"); if (c) { weather = c.d; staleAt = c.t; } }
  if (ar.status === "fulfilled" && ar.value && ar.value.current) { air = ar.value; wxCache.set("air", air); }
  else { const c = wxCache.get("air"); if (c) air = c.d; }
  if (!weather) {
    console.error(wr.reason);
    document.getElementById("heatStatus").innerHTML = `
      <div class="heat-status-title">날씨 데이터를 불러올 수 없습니다</div>
      <div class="heat-status-desc">날씨 서버(Open-Meteo)가 잠시 응답하지 않습니다. 1분 뒤 자동으로 다시 시도합니다.</div>
    `;
    if (!loadWeather._retry) { loadWeather._retry = setTimeout(() => { loadWeather._retry = null; loadWeather(); }, 60 * 1000); }
    return;
  }
  try {
    const c = weather.current;
    const a = (air && air.current) || {};
    document.getElementById("wTemp").textContent = c.temperature_2m?.toFixed(1) ?? "–";
    document.getElementById("wFeels").textContent = c.apparent_temperature?.toFixed(1) ?? "–";
    document.getElementById("wHumidity").textContent = c.relative_humidity_2m ?? "–";
    document.getElementById("wWind").textContent = c.wind_speed_10m?.toFixed(1) ?? "–";
    updateWindDirection(c.wind_direction_10m);
    if (air) {
      updateAirQualityGrade("wPm10", a.pm10, PM10_GRADES);
      updateAirQualityGrade("wPm25", a.pm2_5, PM25_GRADES);
      updateAirQualityGrade("wOzone", a.ozone, OZONE_GRADES);
      updateUvIndex(a.uv_index);
    }
    updateHeatStatus(c.temperature_2m, c.apparent_temperature);
    updateSunTimes(weather.daily);
    updateRainChance(weather.hourly);
    storeDailyForecastForCalendar(weather.daily);
    const hm = (t) => new Intl.DateTimeFormat("ko-KR", { timeZone: TIMEZONE, hour: "2-digit", minute: "2-digit" }).format(new Date(t));
    document.getElementById("lastUpdated").textContent = staleAt
      ? `날씨 서버 응답 지연 · ${hm(staleAt)}에 받은 값을 표시 중 (자동 재시도)`
      : "마지막 갱신: " + hm(Date.now()) + (air ? "" : " · 대기질은 잠시 후 다시 시도");
  } catch (err) {
    console.error(err);
  }
}

/* 기온 기준 임계값은 현장 안전관리 기준에 맞춰 data.json 화 하거나 아래 값을 조정하세요. */
const HEAT_THRESHOLDS = [
  { max: 35, key: "ok",      label: "정상 작업",     desc: "특이사항 없음. 통상적인 수분 섭취 수칙을 준수하세요.", seg: "seg-ok" },
  { max: 42, key: "caution", label: "주의 · 수분보충 강화", desc: "매시간 그늘 휴식과 수분 섭취를 의무화하세요.", seg: "seg-caution" },
  { max: 46, key: "warn",    label: "경고 · 옥외작업 단축", desc: "정오~오후 옥외작업 시간을 단축하고 순환 근무를 적용하세요.", seg: "seg-warn" },
  { max: Infinity, key: "danger", label: "위험 · 옥외작업 중지 권고", desc: "고온 노출 위험이 매우 높습니다. 옥외작업 중지를 권고합니다.", seg: "seg-danger" }
];

const WIND_COMPASS = [
  "N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE",
  "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"
];

// 어르신들도 바로 이해하실 수 있도록 한글 풍향 이름도 같이 표기
const WIND_COMPASS_KO = [
  "북풍", "북북동풍", "북동풍", "동북동풍", "동풍", "동남동풍", "남동풍", "남남동풍",
  "남풍", "남남서풍", "남서풍", "서남서풍", "서풍", "서북서풍", "북서풍", "북북서풍"
];

function updateWindDirection(deg) {
  const arrow = document.getElementById("windArrow");
  const label = document.getElementById("wWindDir");
  if (deg === undefined || deg === null || isNaN(deg)) {
    if (label) label.textContent = "–";
    return;
  }
  // 화살표는 구글 날씨처럼 '바람이 불어가는 방향'을 가리키도록 표시
  // (Open-Meteo의 deg 값은 '불어오는 방향' 기준이라 180도 반전해서 사용합니다.)
  if (arrow) arrow.style.transform = `rotate(${deg + 180}deg)`;
  const idx = Math.round(deg / 22.5) % 16;
  if (label) {
    label.innerHTML =
      `<span class="wind-compass-deg">${WIND_COMPASS[idx]}<small class="wv-grade">${Math.round(deg)}°</small></span>` +
      `<span class="wind-compass-ko">${WIND_COMPASS_KO[idx]}</span>`;
  }
}

/* 국내 환경부 대기환경기준 등급 (24시간 평균 기준, ㎍/㎥) */
const PM10_GRADES = [
  { max: 30, label: "좋음", color: "var(--cyan)" },
  { max: 80, label: "보통", color: "var(--green)" },
  { max: 150, label: "나쁨", color: "var(--warn)" },
  { max: Infinity, label: "매우나쁨", color: "var(--danger)" },
];
const PM25_GRADES = [
  { max: 15, label: "좋음", color: "var(--cyan)" },
  { max: 35, label: "보통", color: "var(--green)" },
  { max: 75, label: "나쁨", color: "var(--warn)" },
  { max: Infinity, label: "매우나쁨", color: "var(--danger)" },
];
/* 오존(O3)은 환경부 기준이 ppm(0.030/0.090/0.150)으로 정의돼 있는데,
   오픈메테오는 µg/㎥로 값을 주기 때문에 표준 변환식(µg/㎥ = ppb × 48/24.45)으로
   환산한 값을 기준으로 사용한다. */
const OZONE_GRADES = [
  { max: 59, label: "좋음", color: "var(--cyan)" },
  { max: 177, label: "보통", color: "var(--green)" },
  { max: 295, label: "나쁨", color: "var(--warn)" },
  { max: Infinity, label: "매우나쁨", color: "var(--danger)" },
];

function updateAirQualityGrade(elementId, value, grades) {
  const el = document.getElementById(elementId);
  if (!el) return;
  if (value === undefined || value === null || isNaN(value)) {
    el.textContent = "–";
    el.style.color = "";
    return;
  }
  const grade = grades.find((g) => value <= g.max) || grades[grades.length - 1];
  el.innerHTML = `${value.toFixed(0)}<small class="wv-grade">${escapeHtml(grade.label)}</small>`;   // 등급은 작게 옆에 (두 줄로 안 넘어가게)
  el.style.color = grade.color;
}

function updateUvIndex(uv) {
  const el = document.getElementById("wUv");
  if (!el) return;
  if (uv === undefined || uv === null || isNaN(uv)) {
    el.textContent = "–";
    return;
  }
  let label;
  if (uv < 3) label = "낮음";
  else if (uv < 6) label = "보통";
  else if (uv < 8) label = "높음";
  else if (uv < 11) label = "매우높음";
  else label = "위험";
  el.innerHTML = `${uv.toFixed(1)}<small class="wv-grade">${escapeHtml(label)}</small>`;
}

function updateSunTimes(daily) {
  const riseEl = document.getElementById("wSunrise");
  const setEl = document.getElementById("wSunset");
  if (!riseEl || !setEl) return;
  if (!daily || !daily.sunrise || !daily.sunrise[0]) {
    riseEl.textContent = "–";
    setEl.textContent = "–";
    return;
  }
  const fmt = new Intl.DateTimeFormat("ko-KR", { timeZone: TIMEZONE, hour: "2-digit", minute: "2-digit", hour12: false });
  riseEl.textContent = fmt.format(new Date(daily.sunrise[0]));
  setEl.textContent = fmt.format(new Date(daily.sunset[0]));
}

function updateRainChance(hourly) {
  const el = document.getElementById("wRainChance");
  if (!el) return;
  if (!hourly || !hourly.time || !hourly.precipitation_probability) {
    el.textContent = "–";
    return;
  }
  // 현재 시각과 가장 가까운(이전) 시간대의 예보를 찾습니다.
  const now = new Date();
  let idx = 0;
  for (let i = 0; i < hourly.time.length; i++) {
    if (new Date(hourly.time[i]) <= now) idx = i;
    else break;
  }
  const prob = hourly.precipitation_probability[idx];
  el.textContent = (prob === undefined || prob === null) ? "–" : `${prob}%`;
}

function updateHeatStatus(temp, feelsLike) {
  const ref = feelsLike ?? temp;
  const level = HEAT_THRESHOLDS.find(t => ref < t.max) || HEAT_THRESHOLDS[HEAT_THRESHOLDS.length - 1];

  const box = document.getElementById("heatStatus");
  box.classList.remove("heat-loading", "status-ok", "status-caution", "status-warn", "status-danger");
  box.classList.add(`status-${level.key}`);
  box.innerHTML = `
    <div class="heat-status-title">${level.label} (체감 ${ref?.toFixed(1) ?? "–"}°C)</div>
    <div class="heat-status-desc">${level.desc}</div>
  `;

  document.querySelectorAll(".heat-scale-seg").forEach(seg => seg.classList.remove("active"));
  document.querySelector(`.${level.seg}`)?.classList.add("active");
}

/* ---------------- 초기 실행 ---------------- */
loadSiteData();
loadWeather();
setInterval(loadWeather, 10 * 60 * 1000); // 10분마다 갱신

/* ---------------- 환율 (USD 기준 IQD · KRW) ---------------- */
async function loadExchangeRates() {
  const elUsdIqd = document.getElementById("fxUsdIqd");
  const elUsdIqdOfficial = document.getElementById("fxUsdIqdOfficial");
  const elUsdKrw = document.getElementById("fxUsdKrw");
  const elKrwJpy = document.getElementById("fxKrwJpy");
  const elKrwCny = document.getElementById("fxKrwCny");
  const elUpdated = document.getElementById("fxUpdated");
  if (!elUsdIqd) return;

  // KRW/JPY/CNY는 일반적인 실시간(중간시장) 환율 API로 충분히 정확하다.
  // IQD는 공식 고시환율과 실제 시장(암시장) 환율의 차이가 커서,
  // 시장환율은 market-fx.json(별도 GitHub Actions가 usdiqd.com에서 수집)에서 가져오고,
  // 실패 시에만 공식 환율 API 값으로 대체한다.
  let krw = null, jpy = null, cny = null, officialIqd = null;
  try {
    const res = await fetch("https://api.exchangerate.fun/latest?base=USD");
    if (!res.ok) throw new Error("환율 API 응답 오류");
    const data = await res.json();
    krw = data.rates && data.rates.KRW;
    jpy = data.rates && data.rates.JPY;
    cny = data.rates && data.rates.CNY;
    officialIqd = data.rates && data.rates.IQD;
  } catch (err) {
    console.error(err);
  }

  // 공식 고시환율은 data.json 의 iqdOfficial (중앙은행 발표를 직접 적어 둔 값)을 쓴다.
  // usdiqd.com 의 '공식' 숫자는 2026-10-07 개정(1,300→1,500)을 반영하지 않아 쓰지 않는다.
  let official = null;
  try {
    const res = await fetch("data.json", { cache: "no-store" });
    if (res.ok) official = (await res.json()).iqdOfficial || null;
  } catch (err) {
    console.error(err);
  }
  if (official && official.rate) officialIqd = official.rate;

  let marketIqd = null, marketAt = null;
  try {
    const res = await fetch("market-fx.json", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      marketIqd = data.usdIqdParallel || null;
      marketAt = data.sourceDate || data.generatedAt || null;
      if (!official && data.usdIqdOfficial) officialIqd = data.usdIqdOfficial;
    }
  } catch (err) {
    console.error(err);
  }

  if (!krw) {
    elUpdated.textContent = "환율 정보를 불러올 수 없습니다";
    return;
  }

  if (officialIqd) {
    elUsdIqdOfficial.textContent = officialIqd.toLocaleString("ko-KR", { maximumFractionDigits: 0 });
  }
  const subEl = document.getElementById("fxOfficialSub");
  if (subEl && official) {
    const f = (n) => Number(n).toLocaleString("ko-KR");
    const since = official.since ? `${Number(official.since.slice(5, 7))}/${Number(official.since.slice(8, 10))} 개정` : "";
    subEl.textContent = [official.bankSell && `은행 판매 ${f(official.bankSell)}`, official.retailMax && `일반 ${f(official.retailMax)}`, since].filter(Boolean).join(" · ");
    subEl.hidden = false;
  }
  if (marketIqd) {
    elUsdIqd.textContent = marketIqd.toLocaleString("ko-KR", { maximumFractionDigits: 0 });
  } else {
    elUsdIqd.textContent = "수집 전";
  }

  elUsdKrw.textContent = krw.toLocaleString("ko-KR", { maximumFractionDigits: 1 });

  // 1,000원 기준으로 환산해야 숫자가 너무 작아지지 않아 보기 편하다
  if (jpy) {
    // 네이버 환율처럼 그 나라 돈 기준으로 원화 환산 (엔화는 100엔 단위가 관례)
    const krwPer100Jpy = (krw / jpy) * 100;
    elKrwJpy.textContent = krwPer100Jpy.toLocaleString("ko-KR", { maximumFractionDigits: 2 }) + " 원";
  }
  if (cny) {
    const krwPer1Cny = krw / cny;
    elKrwCny.textContent = krwPer1Cny.toLocaleString("ko-KR", { maximumFractionDigits: 2 }) + " 원";
  }

  const now = new Date();
  const stamp = new Intl.DateTimeFormat("ko-KR", { timeZone: TIMEZONE, month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).format(now);
  // 시장환율은 수집한 시각을 따로 보여 준다 (화면 갱신 시각과 다를 수 있음)
  let mAt = "";
  if (marketAt) {
    const d = new Date(marketAt);
    if (!isNaN(d)) mAt = new Intl.DateTimeFormat("ko-KR", { timeZone: TIMEZONE, month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).format(d);
  }
  elUpdated.textContent = marketIqd
    ? `갱신: ${stamp} (바그다드) · 시장환율 ${mAt ? mAt + " 수집" : ""} (usdiqd.com)`
    : `갱신: ${stamp} (바그다드) · 시장환율 수집 전`;
}
loadExchangeRates();
setInterval(loadExchangeRates, 10 * 60 * 1000); // 10분마다 갱신

/* ---------------- 우측 여백 위젯(공휴일 달력 · 환율) 정렬 ----------------
   .grid(대시보드 카드 영역)의 실제 오른쪽 끝 좌표를 측정해서, 그 옆
   여백에 정확히 붙인다. 화면 폭에 따른 계산식으로 추측하지 않고
   실측하기 때문에 카드 위에 겹치는 일이 없다.
   여백이 위젯 하나 들어갈 만큼도 없는 좁은 화면에서는 위젯을 숨긴다
   (768px 미만은 CSS 미디어쿼리가 별도로 처리). */
function alignSideWidgets() {
  // 지금 보고 있는 탭의 카드 영역을 기준으로 잡는다.
  // (예전엔 항상 첫 번째 .grid(종합현황)를 기준으로 잡아서, 다른 탭에서 화면을
  //  확대·축소하면 숨겨진 종합현황 탭의 좌표(0)를 읽어 달력이 왼쪽으로 튀던 버그가 있었음)
  const gridEl = document.querySelector(".view.active .grid") || document.querySelector(".grid");
  const holidayPanel = document.getElementById("holidayPanel");
  const fxWidget = document.getElementById("fxWidget");
  if (!gridEl) return;
  // 탭 전환 직후처럼 아직 화면에 그려지지 않은 상태면 계산하지 않는다
  if (gridEl.getBoundingClientRect().width === 0) return;

  // 휴대폰: 달력이 위에 떠서 탭·카드를 가리지 않도록, 종합현황 카드들 '아래'로 옮겨 일반 흐름에 넣는다
  // (다시 넓어지면 원래 자리로 돌려놓는다)
  const dash = document.getElementById("view-dashboard");
  if (holidayPanel && dash) {
    if (!holidayPanel.__home) holidayPanel.__home = { parent: holidayPanel.parentElement, next: holidayPanel.nextSibling };
    const mobile = window.innerWidth <= 980;          // 카드가 한 줄로 쌓이는 폭부터
    if (mobile && holidayPanel.parentElement !== dash) dash.appendChild(holidayPanel);
    if (!mobile && holidayPanel.parentElement === dash) holidayPanel.__home.parent.insertBefore(holidayPanel, holidayPanel.__home.next);
    holidayPanel.classList.toggle("in-flow", mobile);
    if (mobile) { holidayPanel.style.top = ""; holidayPanel.style.width = ""; holidayPanel.style.left = ""; holidayPanel.style.display = ""; }
  }

  if (window.innerWidth <= 768) {
    // 좁은 화면: JS로 강제 설정한 left 값을 지워서 CSS 미디어쿼리가 그대로 적용되게 둔다
    if (holidayPanel) holidayPanel.style.left = "";
    if (fxWidget) fxWidget.style.left = "";
    if (fxWidget) fxWidget.style.display = "";
    const rightGroupMobile = document.getElementById("tabbarRightGroup");
    if (rightGroupMobile) {
      rightGroupMobile.style.position = "static";
      rightGroupMobile.style.left = "";
      rightGroupMobile.style.top = "";
      rightGroupMobile.style.marginLeft = "auto";
    }
    return;
  }

  // .grid 컨테이너 자체의 경계가 아니라, 실제 카드(패널)들의 경계를 기준으로 잡는다.
  // (.grid에는 좌우 padding(32px)이 있어서 컨테이너 기준으로 재면 카드 테두리보다
  //  32px 더 바깥쪽이 기준점이 되어 버려, 카드-카드 간격보다 카드-달력 간격이
  //  더 벌어져 보이는 버그가 있었다)
  const panels = gridEl.querySelectorAll(".panel");
  let gridRight = gridEl.getBoundingClientRect().right;
  let gridLeft = gridEl.getBoundingClientRect().left;
  // 화면에 안 보이는 카드(display:none → 좌표 0)는 빼고 잰다.
  // (종합현황에서 숨겨 둔 온열질환·중대재해 카드의 0 좌표가 섞이면 왼쪽 여백이 0으로 잡혀
  //  달력이 들어갈 자리가 없다고 판단해 달력·환율 위젯을 숨기던 버그)
  const rects = Array.from(panels)
    .map((p) => p.getBoundingClientRect())
    .filter((r) => r.width > 0 && r.height > 0);
  if (rects.length) {
    gridRight = Math.max(...rects.map((r) => r.right));
    gridLeft = Math.min(...rects.map((r) => r.left));
  }
  const gap = 20;
  const scrollX = window.scrollX || window.pageXOffset || 0;
  const scrollY = window.scrollY || window.pageYOffset || 0;

  // 달력은 grid 컨테이너 자체가 아니라, 실제 카드(첫 패널)의 위쪽 끝과 높이를 맞춘다
  // (grid에는 위쪽 padding이 있어서 컨테이너 기준으로 맞추면 그만큼 더 위에 위치하게 됨)
  // position:absolute라 문서 좌표(스크롤 오프셋 포함)로 넣어야 페이지와 같이 스크롤된다.
  // 카드가 나타나는 효과(아래에서 위로 떠오름) 도중에 재면 그만큼 아래로 어긋나므로,
  // 움직이는 카드 대신 grid 위쪽 끝 + grid 위쪽 여백으로 첫 줄 카드의 '최종' 위치를 계산한다.
  const firstPanel = gridEl.querySelector(".panel");
  if (holidayPanel && firstPanel) {
    const padTop = parseFloat(getComputedStyle(gridEl).paddingTop) || 0;
    holidayPanel.style.top = `${Math.round(gridEl.getBoundingClientRect().top + padTop + scrollY)}px`;
  }

  // 좌우 여백이 완전히 같아지도록 달력 폭을 계산: (뷰포트 폭) - (카드 오른쪽 끝 + 간격) - (왼쪽 여백)
  // 예전엔 460px 상한을 둬서 화면이 넓을 때 오른쪽 여백이 왼쪽보다 남아버리는 문제가 있었음 —
  // 좌우 여백을 정확히 맞추는 게 우선이므로 상한은 넉넉하게 풀어둔다.
  const left = gridRight + gap;
  const minWidth = 220;
  const maxWidth = 900; // 지나치게 넓어지는 것만 막는 넉넉한 상한
  let calendarWidth = window.innerWidth - left - gridLeft;
  calendarWidth = Math.max(minWidth, Math.min(maxWidth, calendarWidth));

  const fitsOnScreen = left + calendarWidth <= window.innerWidth - 8;

  [holidayPanel, fxWidget].forEach((el) => {
    if (!el) return;
    if (el === holidayPanel && el.classList.contains("in-flow")) return;

    if (fitsOnScreen) {
      el.style.left = `${Math.round(left + scrollX)}px`;
      el.style.width = `${Math.round(calendarWidth)}px`;
      el.style.display = "";
    } else {
      // 여백이 위젯 하나 들어갈 만큼도 없으면 겹치지 않도록 숨긴다
      el.style.display = "none";
    }
  });

  // 환율 위젯은 "화면 하단에서 20px" 고정이 아니라, 달력 패널 바로 아래에
  // 오도록 실제 달력 높이를 측정해서 위치를 계산한다.
  // (달력에 표시되는 공휴일 개수·아이콘 등에 따라 높이가 달마다 달라지므로
  // 매번 다시 측정해야 겹치지 않는다)
  if (fitsOnScreen && holidayPanel && fxWidget && holidayPanel.style.display !== "none") {
    const holidayBottom = holidayPanel.getBoundingClientRect().bottom + scrollY;
    fxWidget.style.bottom = "auto";
    fxWidget.style.top = `${Math.round(holidayBottom + gap)}px`;
  }

  // 언어 선택 + 패밀리사이트 그룹: 탭 바 자체의 오른쪽 끝이 아니라
  // 달력의 오른쪽 끝에 맞춰서 정렬한다 (달력이 탭 바보다 더 오른쪽까지 있으므로).
  const rightGroup = document.getElementById("tabbarRightGroup");
  const tabBarEl = document.querySelector(".tab-bar");
  if (rightGroup && tabBarEl) {
    if (fitsOnScreen) {
      const calendarRight = left + calendarWidth; // 달력의 실제 오른쪽 끝(뷰포트 기준)
      const groupWidth = rightGroup.offsetWidth || 0;
      // 소분류 줄이 열려 있어도 언어 버튼은 대분류 줄(첫 줄) 높이에 맞춘다
      const tabBarRect = (tabBarEl.querySelector(".group-bar") || tabBarEl).getBoundingClientRect();
      const tabBarCenterY = tabBarRect.top + tabBarRect.height / 2;
      const groupHeight = rightGroup.offsetHeight || 0;
      // 왼쪽 위치 대신 '오른쪽 끝'을 달력에 맞춘다 (글꼴이 늦게 읽혀 버튼 폭이 바뀌어도 오른쪽 끝은 그대로)
      void groupWidth;
      rightGroup.style.position = ""; rightGroup.style.marginLeft = "";   // 창을 좁혔다 넓히면 남아 있던 static(탭 줄 안 자리)을 풀어 준다
      rightGroup.style.left = "auto";
      rightGroup.style.right = `${Math.round(document.documentElement.clientWidth - calendarRight - scrollX)}px`;
      rightGroup.style.top = `${Math.round(tabBarCenterY - groupHeight / 2 + scrollY)}px`;
      rightGroup.style.display = "";
    } else {
      // 달력 자체가 안 뜨는 좁은 화면에서는 탭 바 안의 원래 자리로 되돌린다
      rightGroup.style.left = "";
      rightGroup.style.top = "";
      rightGroup.style.right = "";
      rightGroup.style.position = "static";
      rightGroup.style.marginLeft = "auto";
    }
  }
  fitRowToFx(fitsOnScreen && fxWidget && fxWidget.style.display !== "none" ? fxWidget : null);
  alignFooterToFx(fitsOnScreen && fxWidget && fxWidget.style.display !== "none" ? fxWidget : null);
}

// 아래쪽 '마지막 갱신' 글자의 오른쪽 끝을 환율 위젯의 '갱신 …' 글자 오른쪽 끝에 맞춘다
function alignFooterToFx(fx) {
  const footer = document.querySelector(".footer");
  if (!footer) return;
  if (!fx) { footer.style.width = ""; footer.style.maxWidth = ""; return; }
  footer.style.maxWidth = "none";
  const fr = footer.getBoundingClientRect(), xr = fx.getBoundingClientRect();
  const fxText = fx.querySelector(".fx-updated") || fx;
  const textRight = fxText.getBoundingClientRect().right - (parseFloat(getComputedStyle(fxText).paddingRight) || 0);
  const padR = parseFloat(getComputedStyle(footer).paddingRight) || 0;
  const borderBox = getComputedStyle(footer).boxSizing === "border-box";
  const w = textRight + padR - fr.left - (borderBox ? 0 : (parseFloat(getComputedStyle(footer).paddingLeft) || 0) + padR);
  if (xr.width && w > 300) footer.style.width = Math.round(w) + "px";
}

// 종합현황 둘째 줄(오늘 작업 현황 · 오늘 작업 목록) 카드의 아래 끝을 오른쪽 환율 위젯 아래 끝에 맞춘다
function fitRowToFx(fx) {
  const tw = document.querySelector("#view-dashboard .today-work-panel");
  const nt = document.querySelector("#view-dashboard .today-list-panel");
  if (!tw || !nt) return;
  const docTop = (el) => { let t = 0; for (let e = el; e; e = e.offsetParent) t += e.offsetTop; return t; }; // 떠오르는 효과(transform)와 무관한 최종 위치
  const clear = () => { [tw, nt].forEach((p) => { p.style.height = ""; p.style.minHeight = ""; p.classList.remove("fit-fx"); }); };
  if (!fx || !tw.offsetParent || docTop(tw) !== docTop(nt)) return clear(); // 한 줄에 나란히 있을 때만
  const h = Math.round(docTop(fx) + fx.offsetHeight - docTop(tw));
  if (h < 240) return clear();
  // 최소 높이만 맞춘다: 내용이 더 많으면 스크롤 대신 카드가 길어진다
  [tw, nt].forEach((p) => { p.style.height = ""; p.style.minHeight = h + "px"; p.classList.add("fit-fx"); });
}
if (window.ResizeObserver) {
  let raf = 0;
  const ro = new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(alignSideWidgets); });
  ["holidayPanel", "fxWidget"].forEach((id) => { const el = document.getElementById(id); if (el) ro.observe(el); });
}

window.addEventListener("load", alignSideWidgets);
window.addEventListener("resize", alignSideWidgets);
// 구글 위젯/번역 등으로 레이아웃이 뒤늦게 흔들리는 경우를 대비해 재계산
setTimeout(alignSideWidgets, 600);
setTimeout(alignSideWidgets, 1500);
alignSideWidgets();


/* ---------------- 탭 전환 ---------------- */
document.querySelectorAll(".tab-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
    document.querySelectorAll(".view").forEach(v => v.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById(btn.dataset.view).classList.add("active");

    // 탭에 맞춰 배경 사진도 전환
    // 배경 사진은 대분류(종합현황·안전·보건·환경·소방·기타 정보)마다 하나. 소분류는 대분류 사진을 따른다
    document.body.className = bgClassOfView(btn.dataset.view);

    // 탭마다 카드 영역 크기가 달라서 달력·환율 위치를 다시 맞춘다
    if (typeof alignSideWidgets === "function") {
      requestAnimationFrame(alignSideWidgets);
    }
  });
});

/* ---------------- 중동·주변국 대사관 안전공지 ----------------
   embassy-notices.json: 나라별(이라크·이란·시리아·요르단·사우디 등 16개국) 최근 공지를 날짜순으로 합친 것.
   위쪽 나라 버튼으로 걸러 볼 수 있다. */
let embData = null, embCountry = "ALL", embKind = "ALL", embShown = 8;
// 대사관 바로가기 (외교부 재외공관 홈페이지). 시리아는 주레바논대사관이 겸임
const EMBASSY_LINKS = [
  ["IQ", "이라크", "iq-ko"], ["IR", "이란", "ir-ko"], ["JO", "요르단", "jo-ko"], ["SA", "사우디아라비아", "sa-ko"],
  ["KW", "쿠웨이트", "kw-ko"], ["TR", "튀르키예", "tr-ko"], ["LB", "레바논 (시리아 겸임)", "lb-ko"], ["IL", "이스라엘", "il-ko"],
  ["PS", "팔레스타인 (대표사무소)", "ps-ko"], ["EG", "이집트", "eg-ko"], ["AE", "아랍에미리트", "ae-ko"], ["QA", "카타르", "qa-ko"],
  ["BH", "바레인", "bh-ko"], ["OM", "오만", "om-ko"], ["YE", "예멘", "ye-ko"],
];
(function renderEmbassyLinks() {
  const box = document.getElementById("embLinks");
  if (!box) return;
  box.innerHTML = EMBASSY_LINKS.map(([iso, name, path]) => `
    <a class="emb-link" href="https://overseas.mofa.go.kr/${path}/index.do" target="_blank" rel="noopener noreferrer">
      <img src="https://flagcdn.com/w40/${iso.toLowerCase()}.png" alt="" loading="lazy">
      <span>${escapeHtml(name)}</span><i>↗</i>
    </a>`).join("");
})();
async function loadEmbassyNotices() {
  const list = document.getElementById("embassyList");
  try {
    const res = await fetch("embassy-notices.json", { cache: "no-store" });
    if (!res.ok) throw new Error("embassy-notices.json 로드 실패");
    embData = await res.json();
    renderEmbassyNotices();
  } catch (err) {
    console.error(err);
    list.innerHTML = `<li class="embassy-row skeleton">아직 embassy-notices.json이 없거나 불러올 수 없습니다. GitHub Actions가 최초 1회 실행된 후 표시됩니다.</li>`;
  }
}

function renderEmbassyNotices() {
  const list = document.getElementById("embassyList");
  const items = (embData && embData.items) || [];
  // 외교부 API에 자료가 없으면 이 칸 전체를 숨긴다 (자료가 다시 들어오면 자동으로 나타남)
  const apiBox = document.getElementById("embApiBox");
  if (apiBox) apiBox.hidden = !items.length;
  if (!items.length) return;
  // 나라 버튼 (공지가 있는 나라만, 많은 순)
  const counts = {};
  items.forEach((n) => { const k = n.iso2 || "IQ"; counts[k] = counts[k] || { name: n.country || "이라크", n: 0 }; counts[k].n++; });
  const flag = (iso) => `<img src="https://flagcdn.com/w40/${iso.toLowerCase()}.png" alt="" loading="lazy">`;
  document.getElementById("embFilter").innerHTML =
    `<button type="button" data-c="ALL" class="${embCountry === "ALL" ? "active" : ""}">전체 <b>${items.length}</b></button>` +
    Object.entries(counts).sort((a, b) => b[1].n - a[1].n).map(([iso, c]) =>
      `<button type="button" data-c="${iso}" class="${embCountry === iso ? "active" : ""}">${flag(iso)}${escapeHtml(c.name)} <b>${c.n}</b></button>`).join("");
  // 종류 버튼 (안전공지 / 공지사항)
  const kinds = [...new Set(items.map((n) => n.kind || "안전공지"))];
  if (kinds.length > 1) {
    document.getElementById("embFilter").insertAdjacentHTML("beforeend", `<span class="emb-sep"></span>` +
      ["ALL", ...kinds].map((k) => `<button type="button" data-k="${k}" class="${embKind === k ? "active" : ""}">${k === "ALL" ? "모든 종류" : escapeHtml(k)}</button>`).join(""));
  }
  document.querySelectorAll("#embFilter button[data-c]").forEach((b) => b.onclick = () => { embCountry = b.dataset.c; embShown = 8; renderEmbassyNotices(); });
  document.querySelectorAll("#embFilter button[data-k]").forEach((b) => b.onclick = () => { embKind = b.dataset.k; embShown = 8; renderEmbassyNotices(); });

  const shown = items.filter((n) => (embCountry === "ALL" || (n.iso2 || "IQ") === embCountry) && (embKind === "ALL" || (n.kind || "안전공지") === embKind));
  if (!shown.length) {
    list.innerHTML = `<li class="embassy-row skeleton">외교부 공지 API가 현재 자료를 제공하지 않고 있습니다. 위의 대사관 바로가기와 아래 관련 뉴스를 확인해 주세요. (API에 자료가 다시 들어오면 여기에 자동으로 표시됩니다)</li>`;
  } else {
    // 최근 3일 안에 올라온 공지는 NEW 표시
    const newSince = Date.now() - 3 * 86400000;
    const isNew = (d) => { const t = Date.parse(String(d || "").slice(0, 10)); return !isNaN(t) && t >= newSince; };
    list.innerHTML = shown.slice(0, embShown).map((n) => {
      const hasBody = n.body && n.body.trim().length > 0;
      const iso = n.iso2 || "IQ";
      return `
      <li class="embassy-row${isNew(n.date) ? " is-new" : ""}">
        <div class="notice-top">
          <span class="notice-title"><span class="emb-country">${flag(iso)}${escapeHtml(n.country || "")}</span><span class="emb-kind ${(n.kind || "안전공지") === "안전공지" ? "safe" : ""}">${escapeHtml(n.kind || "안전공지")}</span>${isNew(n.date) ? `<span class="emb-new">NEW</span>` : ""}${escapeHtml(n.title)}</span>
          <span class="notice-date">${escapeHtml(n.date || "")}</span>
        </div>
        ${hasBody ? `
          <div class="notice-body">${escapeHtml(n.body)}</div>
          <button type="button" class="embassy-toggle">자세히 보기 ▾</button>
        ` : `
          <div class="notice-body embassy-empty">이 공지는 본문 요약이 제공되지 않습니다.</div>
          <a class="embassy-link" href="https://www.0404.go.kr/" target="_blank" rel="noopener noreferrer">해외안전여행 홈페이지에서 원문 확인 ↗</a>
        `}
      </li>`;
    }).join("") + (shown.length > embShown
      ? `<li><button type="button" class="emb-more">이전 공지 더 보기 (${shown.length - embShown}건)</button></li>` : "");
    const more = list.querySelector(".emb-more");
    if (more) more.onclick = () => { embShown += 8; renderEmbassyNotices(); };
    // 제목이나 '자세히 보기'를 누르면 본문 펼치기/접기
    list.querySelectorAll(".embassy-row").forEach((row) => {
      const btn = row.querySelector(".embassy-toggle");
      if (!btn) return;
      const toggle = () => {
        const expanded = row.classList.toggle("expanded");
        btn.textContent = expanded ? "접기 ▴" : "자세히 보기 ▾";
      };
      btn.addEventListener("click", toggle);
      row.querySelector(".notice-top").addEventListener("click", toggle);
    });
  }
  if (embData && embData.generatedAt) {
    document.getElementById("embassyMeta").textContent =
      `외교부 공공데이터 API 연동 · 중동·주변국 ${(embData.countries || []).length || 1}개국 · 3시간마다 갱신 · 마지막 수집: ` +
      new Intl.DateTimeFormat("ko-KR", { timeZone: TIMEZONE, month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(embData.generatedAt));
  }
}

loadEmbassyNotices();

/* 이름 가운데 글자 가리기 (상황판에 실명이 그대로 보이지 않게)
   김대영 → 김○영, 남궁민수 → 남○○수, 홍길 → 홍○, "김대영 대리" → "김○영 대리"
   Ahmed Ali Hassan → Ahmed ○ Hassan, Cha, Min Sung → Cha, ○ Sung, Ahmed Ali → Ahmed A.
   직함·역할 낱말(대리, 과장, 안전관리자 …)은 그대로 둔다 */
const NAME_KEEP = /^(성명|대리|과장|차장|부장|사원|주임|대표|소장|반장|팀장|조장|기사|이사|상무|전무|담당|감독|책임|선임|수석|매니저|관리자|기능공|협력사|한화|직영|외주|본사|현장|캠프|전원|미정|없음|휴무|안전|보건|환경|공무|관리|품질|공정|설비|전기|기계|토목|건축)$|(관리자|담당자?|팀장|반장|소장|조장|과장|부장|차장|대리|주임|사원|기사|감독관?|공|신호수|유도원|감시인|감시자|작업자|운전원|기능원|업체|건설|팀|조)$/;
const KO_SURNAME = "남궁제갈선우독고김이박최정강조윤장임한오서신권황안송류유전홍고문양손배백허남심노하곽성차주우구민진나지엄채원천방공현함변염여추도소석선설마길연위표명기반왕금옥육인맹제모탁국어은편용예봉경사부황보";
function maskName(s) {
  s = String(s || "");
  // 한글 이름 (2~4글자 낱말)
  s = s.replace(/[가-힣]+/g, (w) => {
    if (w.length < 2 || w.length > 4 || NAME_KEEP.test(w) || !KO_SURNAME.includes(w[0])) return w;
    if (w.length === 2) return w[0] + "○";
    return w[0] + "○".repeat(w.length - 2) + w[w.length - 1];
  });
  // 영어·아랍어 이름: 슬래시·가운뎃점으로 나뉜 사람마다 가운데 낱말을 ○ 로 ('Cha, Min Sung' 은 한 사람)
  return s.split(/(\s*[/·;]\s*)/).map((part) => {
    if (/[가-힣]/.test(part) || !/[A-Za-z\u0600-\u06FF]{2}/.test(part)) return part;
    const w = part.trim().split(/\s+/);
    if (w.length >= 3) return part.replace(part.trim(), [w[0], ...w.slice(1, -1).map(() => "○"), w[w.length - 1]].join(" "));
    if (w.length === 2 && /^[A-Z\u0600-\u06FF]/.test(w[1])) return part.replace(part.trim(), w[0] + " " + w[1][0] + ".");
    return part;
  }).join("");
}

function renderOrgChart(org) {
  const container = document.getElementById("orgChartContainer");
  if (!container) return;
  if (!org || !org.root) {
    container.innerHTML = `<p class="skeleton">등록된 조직도가 없습니다.</p>`;
    return;
  }

  const teamsHtml = (org.teams || []).map(team => `
    <div class="org-team">
      <div class="org-box org-lead">
        <span class="org-title">${escapeHtml(team.title)}</span>
        <span class="org-name">${escapeHtml(maskName(team.name))}</span>
      </div>
      <div class="org-members">
        ${(team.members || []).map(m => `
          <div class="org-box org-member">
            <span class="org-title">${escapeHtml(m.title)}</span>
            <span class="org-name">${escapeHtml(maskName(m.name))}</span>
          </div>
        `).join("")}
      </div>
    </div>
  `).join("");

  container.innerHTML = `
    <div class="org-root-row">
      <div class="org-box org-root">
        <span class="org-title">${escapeHtml(org.root.title)}</span>
        <span class="org-name">${escapeHtml(maskName(org.root.name))}</span>
      </div>
    </div>
    <div class="org-teams-row">
      ${teamsHtml}
    </div>
  `;
}

function renderIncidentByDept(list) {
  const el = document.getElementById("incidentDeptList");
  if (!el) return;
  if (!list || !list.length) {
    el.innerHTML = `<li class="metric-row skeleton">등록된 부서별 사고 데이터가 없습니다.</li>`;
    return;
  }
  el.innerHTML = list.map(d => `
    <li class="metric-row">
      <span>${escapeHtml(d.dept)}${d.detail ? `<span class="metric-detail"> · ${escapeHtml(d.detail)}</span>` : ""}</span>
      <span class="metric-value${Number(d.count) > 0 ? " metric-alert" : ""}">${escapeHtml(String(d.count))}건</span>
    </li>
  `).join("");
}

/* ---------------- 국내 온열질환 현황 ---------------- */
async function loadHeatIllness() {
  try {
    const res = await fetch("domestic-heat-illness.json", { cache: "no-store" });
    if (!res.ok) throw new Error("domestic-heat-illness.json 로드 실패");
    const data = await res.json();
    renderHeatIllness(data);
  } catch (err) {
    console.error(err);
    document.getElementById("heatIllnessMeta").textContent = "데이터를 불러올 수 없습니다.";
  }
}

function renderHeatIllness(data) {
  document.getElementById("heatIllnessTotal").textContent =
    (data.totalCount ?? 0).toLocaleString("ko-KR");

  const metaParts = [];
  if (data.year) metaParts.push(`${data.year}년 시즌 누적`);
  if (data.latestDate) metaParts.push(`최근 발생일 ${data.latestDate}`);
  document.getElementById("heatIllnessMeta").textContent =
    metaParts.length ? metaParts.join(" · ") : "집계된 데이터가 없습니다.";

  const noteEl = document.getElementById("heatIllnessNote");
  if (noteEl) {
    noteEl.textContent = data.note || "";
    noteEl.style.display = data.note ? "block" : "none";
  }

  const list = document.getElementById("heatIllnessRegionList");
  if (!data.byRegion || !data.byRegion.length) {
    list.innerHTML = `<li class="metric-row skeleton">지역별 데이터가 없습니다.</li>`;
    return;
  }
  list.innerHTML = data.byRegion.map(r => `
    <li class="metric-row">
      <span>${escapeHtml(r.region)}</span>
      <span class="metric-value">${escapeHtml(String(r.count))}건</span>
    </li>
  `).join("");
}

loadHeatIllness();

/* ---------------- 전국 건설업 중대재해 (연간 누적) ---------------- */
async function loadDailyDisaster() {
  try {
    const res = await fetch("daily-disaster.json", { cache: "no-store" });
    if (!res.ok) throw new Error("daily-disaster.json 로드 실패");
    const data = await res.json();
    renderDailyDisaster(data);
  } catch (err) {
    console.error(err);
    document.getElementById("disasterMeta").textContent = "데이터를 불러올 수 없습니다.";
  }
}

function renderDailyDisaster(data) {
  const totalEl = document.getElementById("disasterTotal");
  const meta = document.getElementById("disasterMeta");
  const typeList = document.getElementById("disasterTypeList");
  const list = document.getElementById("disasterList");
  const count = data.totalCount ?? 0;

  totalEl.textContent = count.toLocaleString("ko-KR");
  meta.textContent = data.year
    ? `${data.year}년 누적 (${data.daysChecked ?? "–"}일 조회 기준)`
    : "데이터가 아직 없습니다.";

  if (data.byType && data.byType.length) {
    typeList.innerHTML = data.byType.map(t => `
      <li class="metric-row">
        <span>${escapeHtml(t.type)}</span>
        <span class="metric-value">${escapeHtml(String(t.count))}건</span>
      </li>
    `).join("");
  } else {
    typeList.innerHTML = `<li class="metric-row skeleton">유형별 데이터가 없습니다.</li>`;
  }

  if (!data.recentIncidents || !data.recentIncidents.length) {
    list.innerHTML = `<li class="notice-row skeleton">올해 보고된 중대재해가 없습니다.</li>`;
    return;
  }

  list.innerHTML = data.recentIncidents.map(it => `
    <li class="notice-row level-긴급">
      <div class="notice-top">
        <span class="notice-title"><span class="notice-tag">${escapeHtml(it.type || "재해")}</span>${escapeHtml(it.location || "")} · ${escapeHtml(it.jobProcess || "")}</span>
        <span class="notice-date">${escapeHtml(it.date || "")}</span>
      </div>
      <div class="notice-body">${escapeHtml(it.detail || "")}</div>
      ${it.prevention ? `<div class="notice-body embassy-empty">예방대책: ${escapeHtml(it.prevention)}</div>` : ""}
    </li>
  `).join("");
}

// loadDailyDisaster();  // 종합현황 '전국 건설업 중대재해' 칸은 공단 자료가 끊겨(2026-09-28~) 뺐다

/* ---------------- WHO 전세계 감염병 발생 정보 ---------------- */
async function loadWhoOutbreaks() {
  const list = document.getElementById("whoOutbreakList");
  try {
    const res = await fetch("who-outbreaks.json", { cache: "no-store" });
    if (!res.ok) throw new Error("who-outbreaks.json 로드 실패");
    const data = await res.json();
    renderWhoOutbreaks(data.items, data.generatedAt);
  } catch (err) {
    console.error(err);
    list.innerHTML = `<li class="embassy-row skeleton">아직 who-outbreaks.json이 없거나 불러올 수 없습니다. GitHub Actions가 최초 1회 실행된 후 표시됩니다.</li>`;
  }
}

let appsScriptUrlPromise = null;
function getAppsScriptUrl() {
  if (!appsScriptUrlPromise) {
    appsScriptUrlPromise = fetch("work-zones.json", { cache: "no-store" })
      .then((r) => r.json()).then((c) => (c.appsScriptUrl || "").trim()).catch(() => "");
  }
  return appsScriptUrlPromise;
}

let whoKind = "ALL";
function renderWhoOutbreaks(items, generatedAt) {
  const list = document.getElementById("whoOutbreakList");
  if (!items || !items.length) {
    list.innerHTML = `<li class="embassy-row skeleton">최근 수집된 정보가 없습니다.</li>`;
    return;
  }
  // 종류 버튼: 전체 / 감염병 발생 / WHO 소식 (예전 파일은 kind 가 없어서 감염병으로 본다)
  const kindOf = (n) => n.kind || "감염병 발생";
  const filterBox = document.getElementById("whoFilter");
  let lastKo = null;
  if (filterBox) {
    const kinds = ["감염병 발생", "WHO 소식"].filter((k) => items.some((n) => kindOf(n) === k));
    const cnt = (k) => items.filter((n) => k === "ALL" || kindOf(n) === k).length;
    const btns = () => (kinds.length > 1 ? ["ALL", ...kinds] : []).map((k) =>
      `<button type="button" data-k="${k}" class="${whoKind === k ? "active" : ""}">${k === "ALL" ? "전체" : k} <b>${cnt(k)}</b></button>`).join("");
    filterBox.innerHTML = btns();
    filterBox.onclick = (e) => {
      const b = e.target.closest("button[data-k]"); if (!b) return;
      whoKind = b.dataset.k; filterBox.innerHTML = btns(); draw(lastKo);
    };
  }
  const draw = (ko) => {
    lastKo = ko;
    const shown = items.filter((n) => whoKind === "ALL" || kindOf(n) === whoKind);
    list.innerHTML = shown.map(n => {
      const k = ko && n.link ? ko[n.link] : null;
      const title = k && k.titleKo ? k.titleKo : n.title;
      const summary = k && k.summaryKo ? k.summaryKo : (n.summary || "");
      return `
    <li class="embassy-row">
      <div class="notice-top">
        <span class="notice-title"><span class="emb-kind ${kindOf(n) === "감염병 발생" ? "safe" : ""}">${escapeHtml(kindOf(n))}</span>${escapeHtml(title)}</span>
        <span class="notice-date">${escapeHtml((n.date || "").slice(0, 10))}</span>
      </div>
      <div class="notice-body">${escapeHtml(summary)}</div>
      ${k && k.titleKo ? `<details class="inews-orig"><summary>원문 보기</summary><p><b>${escapeHtml(n.title)}</b></p><p>${escapeHtml(n.summary || "")}</p>
        ${n.link ? `<a href="${n.link}" target="_blank" rel="noopener noreferrer">WHO 원문 페이지 ↗</a>` : ""}</details>`
        : (n.link ? `<a class="embassy-link" href="${n.link}" target="_blank" rel="noopener noreferrer">WHO 원문 보기 ↗</a>` : "")}
    </li>`;
    }).join("");
  };
  draw(null); // 먼저 영어 원문으로 그리고
  // Apps Script가 번역해 둔 한국어가 있으면 바꿔 그린다
  getAppsScriptUrl().then(async (url) => {
    if (!url) return;
    try {
      const r = await (await fetch(url + (url.includes("?") ? "&" : "?") + "action=who&t=" + Date.now())).json();
      if (r.ok && r.map && Object.keys(r.map).length) draw(r.map);
    } catch (e) { console.warn("WHO 번역 불러오기 실패", e); }
  });

  if (generatedAt) {
    const dt = new Date(generatedAt);
    document.getElementById("whoOutbreakMeta").textContent =
      "World Health Organization 공식 API 연동 (감염병 발생 정보 + 최신 소식) · 6시간마다 갱신 · 한국어는 구글 번역 · 마지막 수집: " +
      new Intl.DateTimeFormat("ko-KR", { timeZone: TIMEZONE, month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).format(dt);
  }
}

loadWhoOutbreaks();

/* ---------------- 국내 뉴스 (의학 · 질병 · 사고) ---------------- */
async function loadDomesticNews() {
  const list = document.getElementById("domesticNewsList");
  try {
    const res = await fetch("domestic-news.json", { cache: "no-store" });
    if (!res.ok) throw new Error("domestic-news.json 로드 실패");
    const data = await res.json();
    renderDomesticNews(data.items, data.generatedAt);
  } catch (err) {
    console.error(err);
    list.innerHTML = `<li class="embassy-row skeleton">아직 domestic-news.json이 없거나 불러올 수 없습니다. GitHub Actions가 최초 1회 실행된 후 표시됩니다.</li>`;
  }
}

function renderDomesticNews(items, generatedAt) {
  const list = document.getElementById("domesticNewsList");
  if (!items || !items.length) {
    list.innerHTML = `<li class="embassy-row skeleton">최근 수집된 뉴스가 없습니다.</li>`;
    return;
  }
  list.innerHTML = items.map(n => `
    <li class="embassy-row">
      <div class="notice-top">
        <span class="notice-title">${escapeHtml(n.title)}</span>
        <span class="notice-date">${escapeHtml((n.date || "").slice(0, 10))}</span>
      </div>
      <div class="notice-body">${escapeHtml(n.summary || n.source || "")}</div>
      ${n.link ? `<a class="embassy-link" href="${n.link}" target="_blank" rel="noopener noreferrer">기사 원문 보기 ↗</a>` : ""}
    </li>
  `).join("");

  if (generatedAt) {
    const dt = new Date(generatedAt);
    document.getElementById("domesticNewsMeta").textContent =
      "Google 뉴스 검색 연동 · 마지막 수집: " +
      new Intl.DateTimeFormat("ko-KR", { timeZone: TIMEZONE, month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).format(dt);
  }
}

loadDomesticNews();

/* ---------------- 질병관리청 · 보건복지부 소식 ---------------- */
async function loadHealthAuthorityNews() {
  const list = document.getElementById("healthAuthorityNewsList");
  try {
    const res = await fetch("health-authority-news.json", { cache: "no-store" });
    if (!res.ok) throw new Error("health-authority-news.json 로드 실패");
    const data = await res.json();
    renderHealthAuthorityNews(data.items, data.generatedAt);
  } catch (err) {
    console.error(err);
    list.innerHTML = `<li class="embassy-row skeleton">아직 health-authority-news.json이 없거나 불러올 수 없습니다. GitHub Actions가 최초 1회 실행된 후 표시됩니다.</li>`;
  }
}

function renderHealthAuthorityNews(items, generatedAt) {
  const list = document.getElementById("healthAuthorityNewsList");
  if (!items || !items.length) {
    list.innerHTML = `<li class="embassy-row skeleton">최근 수집된 소식이 없습니다.</li>`;
    return;
  }
  list.innerHTML = items.map(n => `
    <li class="embassy-row">
      <div class="notice-top">
        <span class="notice-title">${n.agency ? `[${escapeHtml(n.agency)}] ` : ""}${escapeHtml(n.title)}</span>
        <span class="notice-date">${escapeHtml((n.date || "").slice(0, 10))}</span>
      </div>
      ${n.source ? `<div class="notice-body">${escapeHtml(n.source)}</div>` : ""}
      ${n.link ? `<a class="embassy-link" href="${n.link}" target="_blank" rel="noopener noreferrer">원문 보기 ↗</a>` : ""}
    </li>
  `).join("");

  if (generatedAt) {
    const dt = new Date(generatedAt);
    document.getElementById("healthAuthorityNewsMeta").textContent =
      "질병관리청·보건복지부 공식 도메인 검색 연동 · 마지막 수집: " +
      new Intl.DateTimeFormat("ko-KR", { timeZone: TIMEZONE, month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).format(dt);
  }
}

loadHealthAuthorityNews();

/* ---------------- 안전작업절차서 (procedures.json 기반) ---------------- */
function procEscapeHtml(str) {
  if (str === undefined || str === null) return "";
  return String(str)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

async function loadProcedures() {
  const container = document.getElementById("procedureContainer");
  if (!container) return;
  try {
    const res = await fetch("procedures.json", { cache: "no-store" });
    if (!res.ok) throw new Error("procedures.json 로드 실패");
    const data = await res.json();
    renderProcedures(data.categories);
  } catch (err) {
    console.error(err);
    container.innerHTML = `<p class="skeleton">procedures.json을 불러올 수 없습니다.</p>`;
  }
}

function renderProcedures(categories) {
  const container = document.getElementById("procedureContainer");
  if (!categories || !categories.length) {
    container.innerHTML = `<p class="skeleton">등록된 절차서가 없습니다.</p>`;
    return;
  }

  container.innerHTML = categories.map(cat => `
    <div class="proc-category">
      <div class="proc-category-title">${procEscapeHtml(cat.name)}</div>
      <ul class="proc-doc-list">
        ${(cat.documents || []).map(doc => `
          <li class="proc-doc-row">
            <a href="${procEscapeHtml(doc.file)}" target="_blank" rel="noopener noreferrer">
              📄 ${procEscapeHtml(doc.title)}
            </a>
          </li>
        `).join("")}
      </ul>
    </div>
  `).join("");
}

loadProcedures();

/* ---------------- 중대재해 사이렌 (kosha-siren.json · 2시간마다 수집) ----------------
   산업안전포털 '중대재해 사이렌'에 올라오는 발생 알림 포스터를 최신순 카드로 보여 주고,
   누르면 크게 본다 (← → 로 넘김). 자료: 고용노동부·한국산업안전보건공단 (공공누리) */
const sirenState = { items: [], i: 0 };
function sirenDayLabel(it) {
  const d = it.day || it.posted || "";
  if (!d) return "";
  const [y, mo, da] = d.split("-").map(Number);
  const wd = "일월화수목금토"[new Date(Date.UTC(y, mo - 1, da)).getUTCDay()];
  return `${mo}월 ${da}일(${wd}) 발표` + (it.seq ? ` · ${it.seq}번째` : "");
}
function sirenIsNew(it) {
  const d = it.day || it.posted; if (!d) return false;
  return (Date.now() - new Date(d + "T00:00:00+09:00").getTime()) < 3 * 86400000;
}
async function loadSiren() {
  const box = document.getElementById("sirenContainer");
  if (!box) return;
  let data = null;
  try { const r = await fetch("kosha-siren.json", { cache: "no-store" }); if (r.ok) data = await r.json(); } catch (e) { data = null; }
  const items = (data && data.items) || [];
  sirenState.items = items;
  if (!items.length) { box.innerHTML = `<p class="skeleton">중대재해 사이렌 자료를 준비 중이에요.</p>`; return; }
  const shown = items.slice(0, 12);
  const upd = data.generatedAt ? new Date(data.generatedAt).toLocaleString("ko-KR", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "";
  box.innerHTML = `<div class="sir-row">${shown.map((it, i) => `
      <button type="button" class="sir-card" data-sir="${i}" title="${accEscapeHtml(it.title)} — 눌러서 크게 보기">
        <span class="sir-img"><img src="${accEscapeHtml(it.thumb || it.img)}" alt="${accEscapeHtml(it.title)}" loading="lazy">${sirenIsNew(it) ? '<span class="sir-new">NEW</span>' : ""}</span>
        <span class="sir-cap">${accEscapeHtml(sirenDayLabel(it) || it.title)}</span>
      </button>`).join("")}</div>
    <p class="source-note">출처: <a href="${accEscapeHtml(data.source || "https://portal.kosha.or.kr")}" target="_blank" rel="noopener">산업안전포털 › 중대재해 사이렌 ↗</a> · 고용노동부·한국산업안전보건공단 (공공누리 출처표시) · 포스터를 누르면 크게 보고 ← → 로 넘길 수 있어요${upd ? ` · 최근 반영 ${accEscapeHtml(upd)}` : ""}</p>`;
}
function sirenOpen(i) {
  const items = sirenState.items; if (!items.length) return;
  sirenState.i = (i + items.length) % items.length;
  const it = items[sirenState.i];
  let m = document.getElementById("sirModal");
  if (!m) {
    m = document.createElement("div"); m.id = "sirModal"; m.className = "sir-modal"; m.setAttribute("role", "dialog"); m.setAttribute("aria-modal", "true");
    m.innerHTML = `<div class="sir-box"><div class="sir-head"><b class="sir-t"></b><span class="sir-n"></span><a class="sir-src" target="_blank" rel="noopener">원문 ↗</a><button type="button" class="sir-x" aria-label="닫기">✕</button></div>
      <div class="sir-body"><button type="button" class="sir-nav sir-prev" aria-label="이전">‹</button><img alt=""><button type="button" class="sir-nav sir-next" aria-label="다음">›</button></div></div>`;
    document.body.appendChild(m);
    m.addEventListener("click", (e) => {
      if (e.target === m || e.target.closest(".sir-x")) return sirenClose();
      if (e.target.closest(".sir-prev")) return sirenOpen(sirenState.i - 1);
      if (e.target.closest(".sir-next")) return sirenOpen(sirenState.i + 1);
    });
    document.addEventListener("keydown", (e) => {
      if (!document.getElementById("sirModal") || document.getElementById("sirModal").hidden) return;
      if (e.key === "Escape") sirenClose();
      else if (e.key === "ArrowLeft") sirenOpen(sirenState.i - 1);
      else if (e.key === "ArrowRight") sirenOpen(sirenState.i + 1);
    });
  }
  m.hidden = false; document.body.classList.add("sir-lock");
  m.querySelector(".sir-t").textContent = "🚨 중대재해 발생 알림 · " + (sirenDayLabel(it) || it.title);
  m.querySelector(".sir-n").textContent = `${sirenState.i + 1} / ${items.length}`;
  m.querySelector(".sir-src").href = "https://portal.kosha.or.kr/archive/imprtnDsstrAlrame/CSADV50000/CSADV50000M01";
  const img = m.querySelector(".sir-body img"); img.src = it.img; img.alt = it.title;
}
function sirenClose() { const m = document.getElementById("sirModal"); if (m) m.hidden = true; document.body.classList.remove("sir-lock"); }
document.addEventListener("click", (e) => { const c = e.target.closest("[data-sir]"); if (c) sirenOpen(Number(c.dataset.sir)); });
loadSiren();

/* ---------------- 사고사례: 국내 산업재해 사례 (kosha-cases.json 기반) ----------------
   한국산업안전보건공단 국내재해사례 게시판의 전 업종 사례를 (건설업은 따로 표시)
   GitHub Actions(update-kosha-cases.yml)가 매일 kosha-cases.json으로 저장한다. */
function accEscapeHtml(str) {
  if (str === undefined || str === null) return "";
  return String(str)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

let accKosha = null;
let accKoshaType = "전체";
let accKoshaBiz = "전체";
let accKoshaShown = 15;
const ACC_KOSHA_STEP = 15;

async function loadAccidentCases() {
  const container = document.getElementById("accidentContainer");
  if (!container) return;
  try {
    const res = await fetch("kosha-cases.json", { cache: "no-store" });
    if (!res.ok) throw new Error("kosha-cases.json 로드 실패");
    accKosha = await res.json();
  } catch (err) {
    console.error(err);
    accKosha = null;
  }
  container.innerHTML = renderKoshaCases();
}

function renderKoshaCases() {
  if (!accKosha || !(accKosha.items || []).length) {
    return `<p class="skeleton">국내 산업재해 사례를 준비 중입니다. (자동 수집이 처음 실행되면 표시됩니다)</p>`;
  }
  // 공단 게시 최신순 (공단은 사고 몇 달 뒤에 사례를 올리므로, 발생일순이면 최근 게시가 묻힌다)
  const all = [...accKosha.items].map((it) => ({ ...it, business: it.business || "건설업" }))
    .sort((a, b) => String(b.boardno || "").localeCompare(String(a.boardno || "")));
  // 업종 버튼: 건설업을 맨 앞에
  const bizCount = {};
  all.forEach((it) => { bizCount[it.business] = (bizCount[it.business] || 0) + 1; });
  const bizList = Object.keys(bizCount).sort((x, y) => (x === "건설업" ? -1 : y === "건설업" ? 1 : bizCount[y] - bizCount[x]));
  if (accKoshaBiz !== "전체" && !bizCount[accKoshaBiz]) accKoshaBiz = "전체";
  const items = accKoshaBiz === "전체" ? all : all.filter((it) => it.business === accKoshaBiz);
  const counts = {};
  items.forEach(it => { counts[it.type] = (counts[it.type] || 0) + 1; });
  const types = Object.keys(counts).sort((x, y) => counts[y] - counts[x]);
  if (accKoshaType !== "전체" && !counts[accKoshaType]) accKoshaType = "전체";
  const filtered = accKoshaType === "전체" ? items : items.filter(it => it.type === accKoshaType);
  const shown = filtered.slice(0, accKoshaShown);
  const updated = accKosha.generatedAt
    ? new Date(accKosha.generatedAt).toLocaleDateString("ko-KR") : "";

  const chip = (label, n) => `
    <button type="button" class="kosha-chip${accKoshaType === label ? " is-active" : ""}"
      data-kosha-type="${accEscapeHtml(label)}">${accEscapeHtml(label)} <span>${n}</span></button>`;

  const bizChip = (label, n) => `
    <button type="button" class="kosha-chip kosha-biz-chip${label === "건설업" ? " is-cons" : ""}${accKoshaBiz === label ? " is-active" : ""}"
      data-kosha-biz="${accEscapeHtml(label)}">${accEscapeHtml(label)} <span>${n}</span></button>`;

  return `
    <p class="kosha-source">
      한국산업안전보건공단 산업안전포털 국내재해사례 최신 ${all.length}건 (건설업 <b>${bizCount["건설업"] || 0}</b>건)${updated ? ` · ${updated} 갱신` : ""}
    </p>
    <div class="kosha-chips kosha-biz-row"><span class="kosha-row-label">업종</span>
      ${bizChip("전체", all.length)}
      ${bizList.map((b) => bizChip(b, bizCount[b])).join("")}
    </div>
    <div class="kosha-chips"><span class="kosha-row-label">재해 형태</span>
      ${chip("전체", items.length)}
      ${types.map(t => chip(t, counts[t])).join("")}
    </div>
    <ul class="kosha-list">
      ${shown.map(it => `
        <li>
          <details class="kosha-case${it.business === "건설업" ? " is-cons" : ""}">
            <summary>
              <span class="kosha-biz${it.business === "건설업" ? " is-cons" : ""}">${accEscapeHtml(it.business)}</span>
              <span class="kosha-type kosha-type--${accEscapeHtml(it.type)}">${accEscapeHtml(it.type)}</span>
              <span class="kosha-title">${accEscapeHtml(it.title)}</span>
              <span class="kosha-date" title="사고 발생일 · 공단 게시일">${accEscapeHtml(koshaDateLabel(it.accidentDate))}${it.registeredAt ? `<small>게시 ${accEscapeHtml(it.registeredAt.slice(5, 10).replace("-", "."))}</small>` : ""}</span>
            </summary>
            <p class="kosha-body">${accEscapeHtml(it.contents)}</p>
            ${koshaLinks(it)}
          </details>
        </li>
      `).join("")}
    </ul>
    ${filtered.length > accKoshaShown
      ? `<button type="button" class="kosha-more" data-kosha-more>더 보기 (${filtered.length - accKoshaShown}건 남음)</button>`
      : ""}
    <p class="kosha-note">출처: 한국산업안전보건공단 <a href="${accEscapeHtml(accKosha.sourceUrl || "https://portal.kosha.or.kr")}" target="_blank" rel="noopener noreferrer">산업안전포털</a> 국내재해사례 · 공공데이터포털 오픈API · 매일 자동 갱신 · 공단 게시 최신순 · 큰 날짜는 사고 발생일(일자가 가려진 사례는 연·월만), 작은 날짜는 공단 게시일 · 공단은 보통 사고 2~3개월 뒤에 사례를 올립니다 · 상세 자료는 공단이 사례별로 첨부한 원문입니다</p>
  `;
}

// "2025-11-20" → "2025.11.20", "2025-11" → "2025.11", 없으면 "발생일 미상"
function koshaDateLabel(d) {
  if (!d) return "발생일 미상";
  return d.replace(/-/g, ".");
}

// 공단이 사례에 붙인 상세 자료(사고 경위·원인·대책 PDF) 버튼
function koshaLinks(it) {
  const files = Array.isArray(it.files) ? it.files : [];
  if (!files.length) return "";
  const fileBtns = files.map((f) => {
    const ext = (String(f.name).match(/\.([a-z0-9]+)$/i) || [])[1];
    const label = files.length > 1 ? f.name.replace(/\.[a-z0-9]+$/i, "") : "상세 자료";
    return `<a class="kosha-file" href="${accEscapeHtml(f.url)}" target="_blank" rel="noopener noreferrer"
      title="${accEscapeHtml(f.name)}">📄 ${accEscapeHtml(label)}${ext ? ` (${accEscapeHtml(ext.toUpperCase())})` : ""} ↗</a>`;
  }).join("");
  return `<div class="kosha-links">${fileBtns}</div>`;
}

document.addEventListener("click", (e) => {
  const box = document.getElementById("accidentContainer");
  if (!box || !box.contains(e.target)) return;
  const biz = e.target.closest("[data-kosha-biz]");
  if (biz) {
    accKoshaBiz = biz.dataset.koshaBiz;
    accKoshaType = "전체";
    accKoshaShown = ACC_KOSHA_STEP;
    box.innerHTML = renderKoshaCases();
    return;
  }
  const chip = e.target.closest("[data-kosha-type]");
  if (chip) {
    accKoshaType = chip.dataset.koshaType;
    accKoshaShown = ACC_KOSHA_STEP;
    box.innerHTML = renderKoshaCases();
    return;
  }
  if (e.target.closest("[data-kosha-more]")) {
    accKoshaShown += ACC_KOSHA_STEP;
    box.innerHTML = renderKoshaCases();
  }
});

loadAccidentCases();

/* ==========================================================
   작업구역 (work-zones.json 기반) — 최종본
   점(마커) 없이, 구역 탭으로 전환하며 사진 + 요일별 일정을 보여줍니다.
   ========================================================== */

function wzEscapeHtml(str) {
  if (str === undefined || str === null) return "";
  return String(str)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

async function loadWorkZones() {
  const wrap = document.getElementById("workzoneMapWrap");
  if (!wrap) return;
  try {
    const res = await fetch("work-zones.json", { cache: "no-store" });
    if (!res.ok) throw new Error("work-zones.json 로드 실패");
    const data = await res.json();
    await wzLoadSheet(data);
    renderWorkZones(data);
  } catch (err) {
    console.error(err);
    wrap.innerHTML = `<p class="skeleton">work-zones.json을 불러올 수 없습니다. (${err.message})</p>`;
  }
}

/* ---------------- 구글 시트(작업일정) 연동 ---------------- */
// 팀·파트 구성과 색. 시트의 '팀'이 비어 있어도 '파트'로 팀을 알아낸다.
const WZ_TEAMS = {
  "공사팀": { color: "#f2a93b", parts: ["플랜트", "건축", "토목", "조경", "기계", "전기", "수처리시설"] },
  "관리재경팀": { color: "#35d0c0", parts: ["Maintenance", "IT", "케이터링", "캠프", "HSE", "정수장", "자재"] },
};
const WZ_PART_COLORS = {
  "플랜트": "#ff7e79", "건축": "#f2a93b", "토목": "#c9a26b", "조경": "#5fd68f", "기계": "#4fb4ff",
  "전기": "#ffd166", "수처리시설": "#7fc8f8",
  "Maintenance": "#35d0c0", "IT": "#9d8cff", "케이터링": "#ff9fd0", "캠프": "#b7e07a",
  "HSE": "#2fe0a8", "정수장": "#5ec8ff", "자재": "#d9b38c",
  "유지보수": "#35d0c0", // 예전 시트에 남아 있는 이름
};
// 사용 장비 목록 (장비 종류 → 규격). 바꾸려면 여기만 고치면 된다.
const WZ_EQUIP = [
  ["Ambulance", "구급차", ["H-1"]],
  ["Arm Roll Truck", "암롤트럭", ["6x4,27m3"]],
  ["Asphalt Distributor", "아스팔트 살포기", ["8,000L"]],
  ["Asphalt Finisher", "아스팔트 피니셔", ["3-7.5m"]],
  ["Box Truck (W/Lifter)", "탑차(리프트)", ["2.5Ton"]],
  ["Bucket(Boom)Truck", "버킷(고소작업)차", ["39.5m,2인"]],
  ["Bull Dozer", "불도저", ["7.8Ton", "18Ton", "27Ton"]],
  ["Bus", "버스", ["시티형(21+1)", "우등형(45+1)"]],
  ["Cargo Crane Truck", "카고크레인", ["6X4,6T", "8X4,16T", "8X4,20T"]],
  ["Cargo Truck", "카고트럭", ["4X4,8.5T", "6X4,11.5T", "8X4,19T"]],
  ["Combi Roller", "콤비롤러", ["3.4Ton", "3.7Ton"]],
  ["Concrete Pump Car", "콘크리트 펌프카", ["37m,135m3/h", "43m,150m3/h", "53m"]],
  ["Crawler Crane", "크롤러 크레인", ["70Ton", "75Ton", "80Ton", "100Ton", "110Ton"]],
  ["Dump Truck", "덤프트럭", ["4X2,8T", "6X4,15T", "8X4,24T"]],
  ["Excavator(crawler)", "굴착기(크롤러)", ["0.2m3", "1.27m3", "2.9m3"]],
  ["Excavator(wheel)", "굴착기(타이어)", ["0.2m3", "0.7m3"]],
  ["Fire Truck", "소방차", ["16,000L"]],
  ["Fork Lift", "지게차", ["3Ton", "5Ton", "7Ton", "16Ton", "25Ton"]],
  ["Fuel Truck", "급유차", ["4X2,8KL", "6X4,15KL", "6X4,20KL"]],
  ["Hyd. Crane", "유압 크레인", ["30Ton", "50Ton", "70Ton"]],
  ["MINI BUS", "미니버스", ["M/T,16P"]],
  ["Mini Cargo Truck", "소형 카고트럭", ["2.5Ton,DLX"]],
  ["Mixer Truck", "레미콘 트럭", ["7m3"]],
  ["Motor Grader", "모터그레이더", ["14Feet"]],
  ["Pick-Up", "픽업트럭", ["M/T,4x2", "M/T,4x4", "A/T,4x4"]],
  ["Refrigerator Truck", "냉동탑차", ["4X2,8T"]],
  ["Road Sweeper", "노면청소차", ["6.0m3"]],
  ["Sewage Truck", "오수 흡입차", ["6X4,14KL"]],
  ["Sheepfoot Roller", "탬핑롤러", ["10Ton", "15Ton"]],
  ["Skid Loader", "스키드 로더", ["0.4m3", "0.5m3"]],
  ["Slipform Paver", "슬립폼 페이버", ["3.5-8.5m"]],
  ["SUV, Wagon", "SUV·왜건", ["A/T,4x4"]],
  ["Tandem Roller", "탠덤롤러", ["12Ton"]],
  ["Tire Roller", "타이어롤러", ["10Ton"]],
  ["Tractor", "트랙터(트레일러)", ["6X4,55T"]],
  ["Tractor(Bulk/Cement)", "벌크 시멘트 트랙터", ["6X4,55T"]],
  ["Vibration Roller", "진동롤러", ["10Ton", "15Ton"]],
  ["Water Truck", "살수차", ["6X4,16KL"]],
  ["Water Truck(High)", "고압 살수차", ["12KL"]],
  ["Water Truck(Sus)", "스테인리스 살수차", ["6X4,16KL"]],
  ["Wheel Loader", "휠로더", ["3.0m3", "3.9m3", "5.4m3"]],
  ["Wrecker Truck", "견인차(렉카)", ["25Ton"]],
];
// 시트에 적는 모양: "Dump Truck(6X4,15T) 2대 / Fork Lift(5Ton) 1대"
const wzEquipParse = (t) => String(t || "").split(/\s*\/\s*(?![^()]*\))/).map((x) => x.trim()).filter(Boolean).map((x) => {
  const m = x.match(/^(.*?)(?:\s+(\d+)\s*대)?$/);
  return { name: m[1].trim(), n: m[2] ? parseInt(m[2], 10) : 1 };
});
const wzEquipText = (list) => list.map((e) => `${e.name} ${e.n}대`).join(" / ");
const wzEquipKo = (name) => { const t = WZ_EQUIP.find(([en]) => name.startsWith(en + "(") || name === en); return t ? t[1] : ""; };
const WZ_RISK_WORDS = ["고소", "중량물", "화기", "밀폐", "굴착", "전기", "해체", "크레인", "야간"];

let wzItems = null;        // 시트에서 읽은 작업 목록 (null = 시트 미연결)
let wzSheetError = "";
let wzTeam = "all", wzPart = null, wzWeekOffset = 0;

function wzParseCsv(text) {
  const rows = []; let row = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') q = false;
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += ch;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

function wzParseDate(v) {
  v = (v || "").trim();
  let m = v.match(/^(\d{4})\s*[-./년]\s*(\d{1,2})\s*[-./월]\s*(\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  m = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); // 미국식 월/일/연도
  if (m) return `${m[3]}-${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}`;
  return null;
}

// 기간 작업: 날짜 칸에 '2026-10-13~2026-10-19' (뒤에 '(금 제외)'가 붙으면 금요일은 빼고)
function wzParseRange(v) {
  v = String(v || "").trim();
  const m = v.match(/^(.+?)\s*[~∼～]\s*(.+?)(\s*\(?\s*금\s*제외\s*\)?)?$/);
  if (!m) return null;
  const a = wzParseDate(m[1]), b = wzParseDate(m[2]);
  if (!a || !b || b < a) return null;
  return { start: a, end: b, noFri: !!m[3] };
}
// 이 작업이 그 날짜(iso, 요일 dayName)에 하는 작업인지
function wzOnDate(it, iso, dayName) {
  if (it.dateEnd) {
    if (iso < it.date || iso > it.dateEnd) return false;
    return !(it.noFri && new Date(iso + "T00:00:00Z").getUTCDay() === 5);
  }
  return it.date ? it.date === iso : it.day === dayName;
}
const wzMD = (iso) => `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}`;

function wzBaghdadToday() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

function wzAddDays(iso, n) {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function wzWeekDates(offset) {
  const today = wzBaghdadToday();
  const dow = (new Date(today + "T00:00:00Z").getUTCDay() + 6) % 7; // 월=0
  const monday = wzAddDays(today, -dow + offset * 7);
  return WZ_DAY_ORDER.map((_, i) => wzAddDays(monday, i));
}

// 구역별 작업 위치 목록: work-zones.json 의 places + '위치목록' 시트(placesCsvUrl)
let wzPlaces = {};
let wzSelDate = null; // 지도에 표시할 날짜 (null = 오늘)

async function wzLoadPlaces(data) {
  wzPlaces = {};
  (data.zones || []).forEach((z) => {
    wzPlaces[z.name] = (z.places || []).map((p) => ({ name: p.name, x: Number(p.x), y: Number(p.y) }));
  });
  const url = (data.placesCsvUrl || "").trim();
  if (!url) return;
  try {
    const res = await fetch(url + (url.includes("?") ? "&" : "?") + "t=" + Date.now(), { cache: "no-store" });
    if (!res.ok) throw new Error("응답 " + res.status);
    const rows = wzParseCsv(await res.text());
    const head = (rows[0] || []).map((h) => h.replace(/\s|\(.*?\)/g, "").toUpperCase());
    const ci = (...n) => head.findIndex((h) => n.some((x) => h.startsWith(x)));
    const cz = ci("구역"), cn = ci("위치이름", "위치", "이름"), cx = ci("X"), cy = ci("Y");
    rows.slice(1).forEach((r) => {
      const zone = (r[cz] || "").trim(), name = (r[cn] || "").trim();
      const x = parseFloat(r[cx]), y = parseFloat(r[cy]);
      if (!zone || !name || !isFinite(x) || !isFinite(y)) return;
      const z = (data.zones || []).find((zz) => zz.name === zone || zz.category === zone);
      const key = z ? z.name : zone;
      (wzPlaces[key] = wzPlaces[key] || []).push({ name, x, y });
    });
  } catch (err) {
    console.error("위치목록 시트 불러오기 실패:", err);
  }
}

// 작업의 세부위치 글자 안에 등록된 위치 이름이 들어 있으면 그 좌표 (가장 긴 이름 우선)
function wzFindPlace(zone, it) {
  const list = wzPlaces[zone.name] || [];
  const text = ((it.loc || "") + " " + (it.work || "")).replace(/\s+/g, "");
  let best = null;
  list.forEach((p) => {
    const n = p.name.replace(/\s+/g, "");
    if (n && text.includes(n) && (!best || n.length > best.name.replace(/\s+/g, "").length)) best = p;
  });
  return best;
}

let wzConfig = {};

async function wzFetchRows(data) {
  const script = (data.appsScriptUrl || "").trim();
  if (script) {
    try {
      const t0 = performance.now();
      const res = await wzFetchT(script + (script.includes("?") ? "&" : "?") + "action=wz2&op=read&t=" + Date.now(), 25000);
      let j = await res.json();
      if (j.ok && !Array.isArray(j.rows)) {   // 혹시 모르는 서버 응답이면 예전 방식 읽기로 한 번 더
        j = await (await wzFetchT(script + (script.includes("?") ? "&" : "?") + "t=" + Date.now(), 25000)).json();
        j.wz2 = false;
      }
      if (!j.ok) throw new Error(j.error || "Apps Script 오류");
      if (typeof wzConfig === "object" && wzConfig) wzConfig._wz2 = !!j.wz2;   // 빠른 저장(wz2) 설치 여부
      wzDiag("read", performance.now() - t0, j.ms, "");
      return j.rows;
    } catch (err) {
      console.error("Apps Script 읽기 실패, 웹 게시 CSV로 대신 읽습니다:", err);
    }
  }
  const url = (data.sheetCsvUrl || "").trim();
  if (!url) return null;
  const res = await fetch(url + (url.includes("?") ? "&" : "?") + "t=" + Date.now(), { cache: "no-store" });
  if (!res.ok) throw new Error("응답 " + res.status);
  return wzParseCsv(await res.text());
}

async function wzLoadSheet(data) {
  wzConfig = data;
  await wzLoadPlaces(data);
  if (!(data.sheetCsvUrl || "").trim() && !(data.appsScriptUrl || "").trim()) { wzItems = null; return; }
  try {
    const rows = await wzFetchRows(data);
    wzApplyRows(rows);
  } catch (err) {
    console.error("작업일정 시트 불러오기 실패:", err);
    wzItems = null;
    wzSheetError = err.message;
  }
  renderTodayWork();
}
// 시트 줄(머리글 포함) → 작업 목록 (읽기·저장 응답 모두 여기로)
function wzApplyRows(rows) {
  {
    if (!rows) { wzItems = null; return; }
    if (!rows.length) { wzItems = []; return; }
    const head = rows[0].map((h) => h.replace(/\s|\(.*?\)/g, ""));
    const col = (...names) => head.findIndex((h) => names.some((n) => h.startsWith(n)));
    const c = {
      date: col("날짜", "일자"), day: col("요일"), zone: col("구역"), team: col("팀"), part: col("파트"),
      work: col("작업내용", "작업"), loc: col("세부위치", "위치"), risk: col("위험작업", "위험"),
      person: col("담당"), note: col("비고"), xy: col("좌표"), crew: col("작업인원", "인원"), equip: col("사용장비"), wtime: col("작업시간"),
    };
    const get = (r, i) => (i >= 0 && r[i] ? r[i].trim() : "");
    wzItems = rows.slice(1).map((r, idx) => {
      const part = get(r, c.part);
      let team = get(r, c.team);
      if (!team) team = Object.keys(WZ_TEAMS).find((t) => WZ_TEAMS[t].parts.includes(part)) || "";
      const rawDate = get(r, c.date), range = wzParseRange(rawDate);
      const date = range ? range.start : wzParseDate(rawDate);
      let day = get(r, c.day).replace("요일", "");
      if (date) day = WZ_DAY_ORDER[(new Date(date + "T00:00:00Z").getUTCDay() + 6) % 7];
      const riskText = get(r, c.risk);
      const risks = riskText ? riskText.split(/[,/·\s]+/).map((x) => x.trim()).filter(Boolean) : [];
      const xyM = get(r, c.xy).match(/([\d.]+)\s*[,\s]\s*([\d.]+)/);
      const xy = xyM ? { x: parseFloat(xyM[1]), y: parseFloat(xyM[2]) } : null;
      return { date, dateEnd: range ? range.end : "", noFri: range ? range.noFri : false, day, zone: get(r, c.zone), team, part, work: get(r, c.work), loc: get(r, c.loc), risks,
               person: get(r, c.person), note: get(r, c.note), xy, row: idx + 2,
               crew: parseInt(get(r, c.crew).replace(/[^\d]/g, ""), 10) || 0, equip: get(r, c.equip), wtime: get(r, c.wtime) };
    }).filter((it) => it.work && (it.date || WZ_DAY_ORDER.includes(it.day)));
    wzSheetError = "";
  }
}

/* ---------- 작업구역 안전 보조: ① 동시작업 경고 ② 날씨 경고 ---------- */
const WZ_HOT = /용접|용단|절단|그라인더|화기|토치|브레이징/;
const WZ_FLAM = /도장|페인트|유류|연료|주유|시너|인화|가연|우레탄|단열재|방수|아스팔트|LPG|가스\s?충전/i;
function wzTags(it) {
  const t = `${it.work} ${it.loc || ""} ${it.equip || ""}`, r = it.risks || [];
  return {
    hot: r.includes("화기") || WZ_HOT.test(t),
    flam: WZ_FLAM.test(t),
    lift: r.includes("중량물") || r.includes("크레인") || /crane|크레인|인양|양중|카고|hiab|호이스트/i.test(t),
    high: r.includes("고소") || /고소|비계|사다리|지붕|옥상|철골|외벽/.test(t),
    dig: r.includes("굴착") || /굴착|터파기|트렌치|되메우기/.test(t),
    conf: r.includes("밀폐") || /밀폐|맨홀|탱크\s?내부|피트|정화조/.test(t),
    elec: r.includes("전기") || /활선|분전반|케이블|전기/.test(t),
  };
}
function wzTimeRange(w) {
  const m = String(w || "").match(/(\d{1,2}):(\d{2})\s*~\s*(\d{1,2}):(\d{2})/);
  return m ? [m[1] * 60 + +m[2], m[3] * 60 + +m[4]] : null;
}
// 같은 날 가까운 자리에서 서로 위험을 키우는 작업 짝 찾기
function wzClashes(zone, items) {
  const img = document.getElementById("wzBgImg");
  const ratio = img && img.naturalWidth ? img.naturalHeight / img.naturalWidth : 0.6;
  const pos = (it) => it.xy || (typeof wzFindPlace === "function" ? wzFindPlace(zone, it) : null);
  const out = [];
  for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
    const a = items[i], b = items[j], pa = pos(a), pb = pos(b);
    if (!pa || !pb) continue;
    const d = Math.hypot(pa.x - pb.x, (pa.y - pb.y) * ratio);
    if (d > 9) continue;                                    // 사진 폭의 약 9% 안쪽만 '가까움'
    const ta = wzTimeRange(a.wtime), tb = wzTimeRange(b.wtime);
    if (ta && tb && (ta[1] <= tb[0] || tb[1] <= ta[0])) continue;   // 시간이 안 겹치면 괜찮음
    const A = wzTags(a), B = wzTags(b), pair = (x, y) => (A[x] && B[y]) || (A[y] && B[x]);
    let msg = "";
    if (pair("hot", "flam")) msg = "🔥 화기작업 옆 가연물 작업 — 화재감시자 배치 · 11m 안 가연물 치우기 · 방화포";
    else if (pair("hot", "conf")) msg = "🔥 밀폐공간 가까이 화기작업 — 가스농도 측정 · 환기 확인";
    else if ((A.lift && !B.lift) || (B.lift && !A.lift)) msg = "🏗 인양작업 반경 안 다른 작업 — 인양 중 하부 출입통제 · 신호수 배치";
    else if ((A.high && !B.high) || (B.high && !A.high)) msg = "⬆ 고소작업 아래 다른 작업 — 낙하물 방지망 · 하부 출입통제";
    else if (pair("dig", "elec")) msg = "⚡ 굴착 근처 전기작업 — 매설 케이블 위치 확인 · 활선 여부 확인";
    else if (A.hot && B.hot) continue;
    else if ((a.risks.length && b.risks.length) && d < 4) msg = "⚠ 위험작업 두 개가 붙어 있음 — 작업 순서·구획 조정";
    if (msg) out.push({ a, b, msg });
  }
  return out;
}
// 날씨: 하루 중 최대 순간풍속 · 최고기온 (비스마야, 지난 7일 ~ 앞으로 14일)
let wzWxDay = null, wzWxLoading = false;
function wzLoadWx() {
  if (wzWxDay || wzWxLoading) return;
  wzWxLoading = true;
  fetch(`https://api.open-meteo.com/v1/forecast?latitude=${BISMAYAH_LAT}&longitude=${BISMAYAH_LON}&daily=wind_gusts_10m_max,temperature_2m_max&wind_speed_unit=ms&timezone=Asia%2FBaghdad&past_days=7&forecast_days=14`)
    .then((r) => r.json()).then((j) => {
      const d = j.daily || {}; wzWxDay = {};
      (d.time || []).forEach((t, i) => { wzWxDay[t] = { g: d.wind_gusts_10m_max[i], t: d.temperature_2m_max[i] }; });
      if (wzZones[wzActiveIdx] && document.getElementById("wzScheduleCol") && !document.getElementById("wzMain")?.hidden) wzShowSchedule(wzZones[wzActiveIdx]);
    }).catch(() => {}).finally(() => { wzWxLoading = false; });
}
function wzWxItem(it, iso) {
  const w = wzWxDay && wzWxDay[iso]; if (!w || w.g == null) return "";
  const T = wzTags(it), g = Math.round(w.g);
  if (T.lift && w.g >= 20) return `🌬 최대 순간풍속 ${g}m/s — 크레인 운전 중지 기준(20m/s) 넘음`;
  if (T.lift && w.g >= 10) return `🌬 최대 순간풍속 ${g}m/s — 인양 주의 (10m/s 넘으면 크레인 설치·해체 중지)`;
  if (T.high && w.g >= 10) return `🌬 최대 순간풍속 ${g}m/s — 철골·고소작업 중지 검토 (10m/s)`;
  return "";
}
function wzWxDayChip(iso) {
  const w = wzWxDay && wzWxDay[iso]; if (!w || w.t == null) return "";
  const hot = w.t >= 40 ? "x" : w.t >= 35 ? "h" : "", windy = w.g >= 15 ? "x" : w.g >= 10 ? "h" : "";
  return `<span class="wz-wx"><i class="${hot}">${Math.round(w.t)}°</i><i class="${windy}">${Math.round(w.g)}m/s</i></span>`;
}
// 다음 근무일(금요일 건너뜀)
function wzNextWorkday(iso) { let d = wzAddDays(iso, 1); if (new Date(d + "T00:00:00Z").getUTCDay() === 5) d = wzAddDays(d, 1); return d; }
function wzTomorrowNote() {
  const now = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Baghdad" }));
  if (!wzItems || now.getHours() < 14) return "";
  const nd = wzNextWorkday(wzBaghdadToday()), dow = WZ_DAY_ORDER[(new Date(nd + "T00:00:00Z").getUTCDay() + 6) % 7];
  const n = wzItems.filter((it) => it.date && wzOnDate(it, nd, dow)).length;
  return `<div class="wz-due ${n ? "ok" : ""}">📝 내일(${wzMD(nd)} ${dow}) 작업 <b>${n}</b>건 입력됨 · <span>전날 17시까지 입력해 주세요</span></div>`;
}

/* ---------------- 종합현황: 오늘 작업 현황 ---------------- */
function renderTodayWork() {
  const totalEl = document.getElementById("twTotal");
  if (!totalEl) return;
  const riskEl = document.getElementById("twRisk");
  const rowsEl = document.getElementById("twRows");
  const today = wzBaghdadToday();
  const dow = WZ_DAY_ORDER[(new Date(today + "T00:00:00Z").getUTCDay() + 6) % 7];
  document.getElementById("twDate").textContent = `· ${Number(today.slice(5, 7))}/${Number(today.slice(8, 10))} (${dow})`;
  document.getElementById("twGo").onclick = () => document.querySelector('.tab-btn[data-view="view-workzone"]')?.click();

  if (!wzItems) {
    totalEl.textContent = "–"; riskEl.textContent = "–"; document.getElementById("twCrew").textContent = "–";
    rowsEl.innerHTML = `<p class="tw-empty">${wzSheetError ? "작업일정을 불러오지 못했습니다" : "작업일정 시트 연결 전입니다"}</p>`;
    renderTodayList(null);
    return;
  }
  const items = wzItems.filter((it) => wzOnDate(it, today, dow));
  const risky = items.filter((it) => it.risks.length);
  totalEl.textContent = items.length;
  riskEl.textContent = risky.length;
  const crewAll = items.reduce((a, it) => a + it.crew, 0);
  const crewRisk = risky.reduce((a, it) => a + it.crew, 0);
  document.getElementById("twCrew").textContent = crewAll;
  document.getElementById("twRiskCrew").textContent = crewRisk ? `위험작업 투입 ${crewRisk}명` : "";
  document.getElementById("twRiskBox").classList.toggle("on", risky.length > 0);

  const count = (arr, key) => arr.reduce((m, it) => { const k = key(it); if (k) m[k] = (m[k] || 0) + 1; return m; }, {});
  const chips = (obj, color) => Object.entries(obj).sort((a, b) => b[1] - a[1])
    .map(([k, n]) => `<span class="tw-chip" style="--c:${color ? color(k) : "#8996a6"}">${wzEscapeHtml(k)} <b>${n}</b></span>`).join("");
  const byTeam = count(items, (it) => it.team);
  const byZone = count(items, (it) => it.zone || "전체");
  const byRisk = {};
  risky.forEach((it) => it.risks.forEach((r) => { byRisk[r] = (byRisk[r] || 0) + 1; }));

  rowsEl.innerHTML = items.length ? `
    <div class="tw-row"><span class="tw-key">팀별</span><div>${chips(byTeam, (t) => (WZ_TEAMS[t] || {}).color || "#8996a6")}</div></div>
    <div class="tw-row"><span class="tw-key">구역별</span><div>${chips(byZone)}</div></div>
    ${crewAll ? `<div class="tw-row"><span class="tw-key">인원(명)</span><div>${chips(Object.fromEntries(Object.keys(WZ_TEAMS).map((t) => [t, items.filter((it) => it.team === t).reduce((a, it) => a + it.crew, 0)]).filter(([, n]) => n)), (t) => (WZ_TEAMS[t] || {}).color || "#8996a6")}</div></div>` : ""}
    ${risky.length ? `<div class="tw-row"><span class="tw-key">위험작업</span><div>${chips(byRisk, () => "#e5484d")}</div></div>` : ""}
    ${(() => { const n = wzZones.reduce((a, z) => a + wzClashes(z, items.filter((it) => !it.zone || it.zone === z.name || it.zone === z.category)).length, 0); return n ? `<div class="tw-row"><span class="tw-key">동시작업</span><div><span class="tw-chip" style="--c:#ff6b6b">⚠ 가까운 위험 겹침 <b>${n}</b></span></div></div>` : ""; })()}`
    : `<p class="tw-empty">오늘 등록된 작업이 없습니다</p>`;
  renderTodayList(items);
}

// 오늘 작업 목록 카드: 위험작업을 먼저, 그다음 팀·파트 순
function renderTodayList(items) {
  const box = document.getElementById("twList");
  if (!box) return;
  const cnt = document.getElementById("twListCount");
  if (!items) {
    if (cnt) cnt.textContent = "";
    box.innerHTML = `<p class="tw-empty">${wzSheetError ? "작업일정을 불러오지 못했습니다" : "작업일정 시트 연결 전입니다"}</p>`;
    return;
  }
  if (cnt) cnt.textContent = items.length ? `· ${items.length}건` : "";
  const list = items.slice().sort((a, b) => (b.risks.length > 0) - (a.risks.length > 0) || (a.team || "").localeCompare(b.team || "") || (a.part || "").localeCompare(b.part || ""));
  box.innerHTML = list.length ? list.map((it) => `
    <div class="tw-job ${it.risks.length ? "risky" : ""}" style="--c:${WZ_PART_COLORS[it.part] || "#8996a6"}">
      <div class="tw-job-top"><span class="tw-job-part">${wzEscapeHtml(it.part || it.team || "–")}</span><b>${wzEscapeHtml(it.work)}</b>${it.wtime ? `<span class="tw-job-time">🕘 ${wzEscapeHtml(it.wtime)}</span>` : ""}${it.crew ? `<span class="tw-job-crew">👥 ${it.crew}명</span>` : ""}</div>
      <div class="tw-job-meta">${[it.zone && "📍 " + wzEscapeHtml(it.zone) + (it.loc ? " · " + wzEscapeHtml(it.loc) : ""), it.person && "👷 " + wzEscapeHtml(maskName(it.person))].filter(Boolean).join(" · ")}</div>
      ${it.equip ? `<div class="tw-job-meta">🚜 ${wzEscapeHtml(it.equip)}</div>` : ""}
      ${it.risks.length ? `<div class="tw-job-risks">${it.risks.map((r) => `<span>⚠ ${wzEscapeHtml(r)}</span>`).join("")}</div>` : ""}
    </div>`).join("") : `<p class="tw-empty">오늘 등록된 작업이 없습니다</p>`;
}

// 상황실 화면을 켜 두어도 10분마다 작업일정을 다시 읽는다
setInterval(() => { if (typeof wzConfig === "object" && (wzConfig.appsScriptUrl || wzConfig.sheetCsvUrl)) wzLoadSheet(wzConfig).then(() => { if (wzZones[wzActiveIdx] && document.getElementById("wzScheduleCol")) wzShowSchedule(wzZones[wzActiveIdx]); }); }, 10 * 60 * 1000);

// 현재 구역·주간에 해당하는 작업 (날짜 없이 요일만 적힌 작업은 매주 반복)
function wzItemsFor(zone, dates) {
  if (!wzItems) return [];
  const zoneNames = [zone.name, zone.category].filter(Boolean);
  return wzItems.filter((it) => (!it.zone || zoneNames.includes(it.zone) || it.zone === "전체")
    && (it.dateEnd ? dates.some((d) => wzOnDate(it, d)) : it.date ? dates.includes(it.date) : true));
}

function wzPassFilter(it) {
  if (wzTeam !== "all" && it.team !== wzTeam) return false;
  if (wzPart && it.part !== wzPart) return false;
  return true;
}

const WZ_DAY_ORDER = ["월", "화", "수", "목", "금", "토", "일"];
const WZ_CATEGORY_CLASS = {
  "캠프": "wz-cat-camp",
  "Site 북부": "wz-cat-north",
  "Site 남부": "wz-cat-south"
};

let wzZones = [];
let wzActiveIdx = 0;
let wzScale = 1, wzTx = 0, wzTy = 0;

function renderWorkZones(data) {
  const wrap = document.getElementById("workzoneMapWrap");
  wzZones = data.zones || [];

  // 범례 숨김 (구역 탭 자체가 구분 역할을 하므로 불필요)
  const legendEl = document.querySelector(".workzone-legend");
  if (legendEl) legendEl.style.display = "none";

  if (!wzZones.length) {
    wrap.innerHTML = `<p class="skeleton">등록된 구역이 없습니다.</p>`;
    return;
  }

  const tabsHtml = wzZones.map((z, i) => `
    <button type="button" class="wz-tab-btn ${i === 0 ? "active" : ""}" data-idx="${i}">
      <span class="wz-tab-dot ${WZ_CATEGORY_CLASS[z.category] || ""}"></span>
      ${wzEscapeHtml(z.name)}
    </button>
  `).join("");

  wrap.innerHTML = `
    <div class="wz-home" id="wzHome"></div>
    <div class="wz-main" id="wzMain" hidden>
    <div class="wz-zone-tabs"><button type="button" class="wz-home-back" id="wzHomeBack" title="이라크 지도에서 구역 다시 고르기">🗺 구역 선택</button>${tabsHtml}<span class="wz-info" tabindex="0">ⓘ 입력 안내<span class="wz-info-pop"><b>📝 입력 안내</b>사무실·창고 등 평소 근무 구역의 일상 업무는 적지 않아도 됩니다.<br>새 작업, 위험작업, 장비 투입처럼 <b>평소와 다른 작업</b>만 기입해 주세요.<br><small>전날 17시까지 다음 날 작업을 넣어 주세요.</small></span></span></div>
    <div class="wz-filter-bar" id="wzFilterBar"></div>
    <div class="wz-layout">
      <div class="wz-map-col">
        <div class="wz-board" id="wzBoard">
        <div class="wz-co-strip wz-co-top" id="wzCoTop"></div>
        <div class="wz-vpwrap">
        <div class="wz-viewport" id="wzViewport">
          <div class="wz-zoombox" id="wzZoombox">
            <img src="" alt="구역 사진" class="workzone-bg" id="wzBgImg"
                 onerror="this.style.display='none'; document.getElementById('workzoneMapFallback').style.display='flex';">
            <div id="workzoneMapFallback" class="workzone-fallback" style="display:none;"></div>
            <div class="wz-pins" id="wzPins"></div>
          </div>
        </div>
          <div class="wz-map-day" id="wzMapDay"></div>
          <div class="wz-pick-box" id="wzPickBox" hidden></div>
        </div>
        <div class="wz-co-strip wz-co-bot" id="wzCoBot"></div>
        <svg class="wz-co-lines" id="wzCoLines" aria-hidden="true"></svg>
        </div>
        <div class="wz-zoom-controls">
          <button type="button" id="wzZoomOut" class="wz-zoom-btn">−</button>
          <button type="button" id="wzZoomReset" class="wz-zoom-btn">초기화</button>
          <button type="button" id="wzZoomIn" class="wz-zoom-btn">+</button>
          <button type="button" id="wzCoToggle" class="wz-zoom-btn wz-co-btn" title="작업 위치마다 확대 사진 상자를 붙여 보여 줍니다">🎯 상황도</button>
          <span class="wz-zoom-hint">휠로 확대·축소 · 확대하면 드래그나 스크롤로 이동</span>
          <button type="button" id="wzPickToggle" class="wz-pick-toggle" title="지도를 클릭해 그 자리에 작업을 추가합니다" hidden>➕ 지도에 작업 추가</button>
        </div>
        <div class="wz-unplaced" id="wzUnplaced"></div>
      </div>
      <div class="wz-schedule-col" id="wzScheduleCol"></div>
    </div>
    </div>
  `;

  document.querySelectorAll(".wz-tab-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      wzActiveIdx = parseInt(btn.dataset.idx, 10);
      document.querySelectorAll(".wz-tab-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      wzShowZone(wzActiveIdx);
    });
  });

  wzSetupPickMode();
  wzShowZone(0, true);
  document.getElementById("wzHomeBack").onclick = () => wzShowHome(true);
  wzShowHome(false);
  renderTodayWork();   // 구역 정보가 생긴 뒤 다시 (종합현황 '동시작업' 줄)
}

/* ---------- 작업구역 첫 화면: 이라크 지도 + BNCP 현장 3개 구역(Camp · 북부 · 남부) 고르기 ---------- */
let wzIraqGeo = null;
function wzOpenZone(i) {
  const home = document.getElementById("wzHome"), main = document.getElementById("wzMain");
  if (home) home.hidden = true;
  if (main) main.hidden = false;
  const btn = document.querySelector(`.wz-tab-btn[data-idx="${i}"]`);
  if (btn) btn.click(); else wzShowZone(i);
  requestAnimationFrame(() => { wzFitViewport(); wzCoLayout(); });
}
function wzShowHome(scroll) {
  const home = document.getElementById("wzHome"), main = document.getElementById("wzMain");
  if (!home) return;
  home.hidden = false; if (main) main.hidden = true;
  const today = wzBaghdadToday(), dow = WZ_DAY_ORDER[(new Date(today + "T00:00:00Z").getUTCDay() + 6) % 7];
  const stat = (z) => {
    const its = wzItemsFor(z, [today]).filter((it) => wzOnDate(it, today, dow));
    return { n: its.length, risk: its.filter((it) => it.risks.length).length, crew: its.reduce((a, it) => a + (it.crew || 0), 0) };
  };
  const SUB = { "캠프": "숙소·사무·식당", "Site 북부": "북쪽 공사 현장", "Site 남부": "남쪽 공사 현장" };
  home.innerHTML = `
    <div class="wzh-map"><svg id="wzhSvg" viewBox="0 0 400 420" role="img" aria-label="이라크 지도 · 비스마야 신도시 위치"></svg>
      <div class="wzh-cap">🇮🇶 이라크 · 바그다드 남동쪽 약 10km</div></div>
    <div class="wzh-side">
      <div class="wzh-h"><b>BNCP 비스마야 신도시 현장</b><span>보고 싶은 구역을 고르세요 · 오늘 ${Number(today.slice(5, 7))}/${Number(today.slice(8, 10))} (${dow}) 작업 기준</span></div>
      <div class="wzh-cards">${wzZones.map((z, i) => { const t = stat(z); return `
        <button type="button" class="wzh-card ${WZ_CATEGORY_CLASS[z.category] || ""}" data-i="${i}">
          <span class="wzh-thumb" style="background-image:url('${wzEscapeHtml(z.image || "")}')"><i class="wzh-no">${i + 1}</i></span>
          <span class="wzh-body"><b>${wzEscapeHtml(z.name)}</b><small>${wzEscapeHtml(SUB[z.category] || z.category || "")}</small>
            <span class="wzh-stat">${t.n ? `오늘 작업 <em>${t.n}</em>건${t.crew ? ` · 👥 ${t.crew}명` : ""}${t.risk ? ` · <em class="r">⚠ 위험 ${t.risk}</em>` : ""}` : `<span class="dim">오늘 등록된 작업 없음</span>`}</span></span>
          <span class="wzh-go">›</span>
        </button>`; }).join("")}</div>
      <p class="wzh-note">구역 안에서는 지도 위 <b>🗺 구역 선택</b> 버튼으로 이 화면에 돌아올 수 있어요.</p>
    </div>`;
  home.querySelectorAll(".wzh-card").forEach((b) => b.onclick = () => wzOpenZone(Number(b.dataset.i)));
  wzDrawIraq();
  if (scroll) home.scrollIntoView({ block: "nearest", behavior: "smooth" });
}
async function wzDrawIraq() {
  const svg = document.getElementById("wzhSvg");
  if (!svg) return;
  try { wzIraqGeo = wzIraqGeo || await (await fetch("iraq-map.json", { cache: "force-cache" })).json(); } catch (e) { return; }
  const LON0 = 38.6, LON1 = 48.8, LAT0 = 28.9, LAT1 = 37.5, W = 400, H = 420;
  const kx = Math.cos(33 * Math.PI / 180), sc = Math.min(W / ((LON1 - LON0) * kx), H / (LAT1 - LAT0));
  const ox = (W - (LON1 - LON0) * kx * sc) / 2, oy = (H - (LAT1 - LAT0) * sc) / 2;
  const P = (lon, lat) => [ox + (lon - LON0) * kx * sc, oy + (LAT1 - lat) * sc];
  const ring = (r) => r.map((c, i) => { const [x, y] = P(c[0], c[1]); return (i ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1); }).join("") + "Z";
  const geoPath = (g) => !g ? "" : g.type === "Polygon" ? g.coordinates.map(ring).join("") : g.type === "MultiPolygon" ? g.coordinates.map((p) => p.map(ring).join("")).join("") : "";
  const line = (g) => { if (!g) return ""; const ls = g.type === "LineString" ? [g.coordinates] : g.type === "MultiLineString" ? g.coordinates : []; return ls.map((l) => l.map((c, i) => { const [x, y] = P(c[0], c[1]); return (i ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1); }).join("")).join(""); };
  const G = wzIraqGeo;
  const [bx, by] = P(BISMAYAH_LON, BISMAYAH_LAT), [gx, gy] = P(44.366, 33.315);
  svg.innerHTML =
    `<g class="wzh-cty">${(G.countries || []).map((f) => `<path d="${geoPath(f.geometry)}"/>`).join("")}</g>` +
    `<g class="wzh-gov">${(G.governorates || []).map((f) => `<path class="${f.properties.en === "Baghdad" ? "bg" : ""}" d="${geoPath(f.geometry)}"><title>${wzEscapeHtml(f.properties.ko || f.properties.en || "")}</title></path>`).join("")}</g>` +
    `<g class="wzh-riv">${(G.rivers || []).map((f) => `<path d="${line(f.geometry)}"/>`).join("")}</g>` +
    `<g class="wzh-brd">${(G.borders || []).map((f) => `<path d="${line(f.geometry)}"/>`).join("")}</g>` +
    `<g class="wzh-lbl">${(G.countries || []).map((f) => { const p = f.properties; if (!p.labelLat) return ""; const [x, y] = P(p.labelLon, p.labelLat); return x > 0 && x < W && y > 0 && y < H ? `<text x="${x}" y="${y}">${wzEscapeHtml(p.ko || "")}</text>` : ""; }).join("")}</g>` +
    `<circle class="wzh-bgd" cx="${gx}" cy="${gy}" r="3"/><text class="wzh-city" x="${gx - 6}" y="${gy - 8}" text-anchor="end">바그다드</text>` +
    `<circle class="wzh-ping" cx="${bx}" cy="${by}" r="6"/><circle class="wzh-pt" cx="${bx}" cy="${by}" r="5"/>` +
    `<path class="wzh-lead" d="M${bx + 6} ${by + 2} L${bx + 40} ${by + 26} L${W - 6} ${by + 26}"/>` +
    `<text class="wzh-site" x="${W - 6}" y="${by + 20}" text-anchor="end">BNCP 현장</text>`;
}

function wzShowZone(idx, init) {
  const zone = wzZones[idx];
  if (!zone) return;
  if (!init) {   // 다른 곳(입력창 다시 열기 등)에서 구역을 열면 첫 화면은 닫는다
    const home = document.getElementById("wzHome"), main = document.getElementById("wzMain");
    if (home && !home.hidden) { home.hidden = true; if (main) main.hidden = false; requestAnimationFrame(() => { wzFitViewport(); wzCoLayout(); }); }
  }

  const img = document.getElementById("wzBgImg");
  const fallback = document.getElementById("workzoneMapFallback");
  if (img) {
    img.style.display = "block";
    img.src = zone.image || "";
    fallback.textContent = `사진(${zone.image || ""})을 아직 찾을 수 없습니다. assets 폴더에 사진을 넣어주세요.`;
    fallback.style.display = "none";
  }

  wzSetupZoomPan();
  if (img) img.onload = () => { wzFitViewport(); wzCoLayout(); };
  wzShowSchedule(zone);
}

/* ---------- 상황도 보기: 작업 위치마다 확대 사진 상자(콜아웃)와 연결선 ----------
   - 좌표(위경도)는 보여 주지 않는다 (현장 인원 위치가 밖으로 드러나지 않게) → 상자에는 작업 정보만 */
let wzCoOn = (() => { try { return localStorage.getItem("wzCo") !== "0"; } catch (e) { return true; } })();
let wzCoGroups = [];
let wzFitRO = null;
function wzFitViewport() {
  const vpx = document.getElementById("wzViewport");
  if (vpx && window.ResizeObserver && (!wzFitRO || wzFitRO.__el !== vpx)) {
    if (wzFitRO) wzFitRO.disconnect();
    let lastW = 0;
    wzFitRO = new ResizeObserver(() => { const w = vpx.offsetWidth; if (w && w !== lastW) { lastW = w; wzFitViewport(); wzCoLayout(); } });
    wzFitRO.__el = vpx; wzFitRO.observe(vpx);
  }
  // 사진 비율에 맞춰 지도 칸 높이를 맞춘다 (사진 아래 빈 공간 없애기). 작업 입력창이 열려 있으면 원래 높이
  const vp = document.getElementById("wzViewport"), img = document.getElementById("wzBgImg");
  if (!vp || !img || !img.naturalWidth) return;
  const h = Math.round(vp.offsetWidth * img.naturalHeight / img.naturalWidth);
  vp.style.height = Math.min(h, Math.round(window.innerHeight * 0.75)) + "px";
}
function wzRenderCallouts(groups) {
  wzCoGroups = groups;
  const board = document.getElementById("wzBoard"), top = document.getElementById("wzCoTop"), bot = document.getElementById("wzCoBot");
  if (!board || !top || !bot) return;
  const btn = document.getElementById("wzCoToggle"); if (btn) btn.classList.toggle("on", wzCoOn);
  board.classList.toggle("wz-co-on", wzCoOn && groups.length > 0);
  top.innerHTML = ""; bot.innerHTML = "";
  document.querySelectorAll("#wzPins .wz-pin").forEach((p) => { p.removeAttribute("data-k"); p.querySelector(".wz-pin-num")?.remove(); });
  if (!wzCoOn || !groups.length) { wzCoLines(); return; }
  // 위쪽 절반 핀 → 위 줄, 아래쪽 → 아래 줄 (한 줄에 4개까지, 넘치면 반대 줄로)
  const PER = 4;
  let up = groups.filter((g) => g.place.y < 50), dn = groups.filter((g) => g.place.y >= 50);
  up.sort((a, b) => b.place.y - a.place.y); dn.sort((a, b) => a.place.y - b.place.y);
  while (up.length > PER && dn.length < PER) dn.push(up.shift());
  while (dn.length > PER && up.length < PER) up.push(dn.shift());
  up = up.slice(-PER); dn = dn.slice(-PER);
  const place = (list) => {   // 가로 위치에 가까운 칸(4칸)에 차례로
    const used = new Set(), out = [];
    list.slice().sort((a, b) => a.place.x - b.place.x).forEach((g) => {
      const want = Math.min(PER - 1, Math.floor(g.place.x / (100 / PER)));
      let best = -1, bd = 99;
      for (let c = 0; c < PER; c++) if (!used.has(c) && Math.abs(c - want) < bd) { bd = Math.abs(c - want); best = c; }
      used.add(best); out.push({ g, col: best });
    });
    return out.sort((a, b) => a.col - b.col);
  };
  const N = "①②③④⑤⑥⑦⑧";
  let k = 0;
  const imgSrc = (document.getElementById("wzBgImg") || {}).src || "";
  const card = ({ g, col }) => {
    const it = g.items[0], c = WZ_PART_COLORS[it.part] || "#8996a6", n = N[k], i = k++;
    const risks = [...new Set(g.items.flatMap((x) => x.risks))];
    const crew = g.items.reduce((a, x) => a + (Number(x.crew) || 0), 0);
    const pin = [...document.querySelectorAll("#wzPins .wz-pin")].find((p) => p.dataset.gx === String(g.place.x) && p.dataset.gy === String(g.place.y));
    if (pin) { pin.dataset.k = i; const t = pin.querySelector(".wz-pin-tag"); if (t) t.insertAdjacentHTML("afterbegin", `<b class="wz-pin-num">${n}</b>`); }
    return `<div class="wz-co ${risks.length ? "risky" : ""}" data-k="${i}" style="grid-column:${col + 1};--c:${c}">
      <div class="wz-co-h"><b>${n}</b><span>${wzEscapeHtml(it.part)} · ${wzEscapeHtml(it.work)}</span>${g.items.length > 1 ? `<em>+${g.items.length - 1}</em>` : ""}</div>
      <div class="wz-co-img" data-x="${g.place.x}" data-y="${g.place.y}" style="background-image:url('${imgSrc.replace(/'/g, "%27")}')"><i class="wz-co-mk"></i></div>
      <div class="wz-co-f">${g.place.name && g.place.name !== "작업 위치" ? `📍 ${wzEscapeHtml(g.place.name)}` : ""}${crew ? ` 👥 ${crew}명` : ""}${it.wtime ? ` 🕘 ${wzEscapeHtml(it.wtime)}` : ""}</div>
      ${risks.length ? `<div class="wz-co-r">⚠ ${risks.map(wzEscapeHtml).join(" · ")}</div>` : ""}
    </div>`;
  };
  top.innerHTML = place(up).map(card).join("");
  bot.innerHTML = place(dn).map(card).join("");
  // 상자를 누르면 그 핀의 설명 카드를 연다
  board.querySelectorAll(".wz-co").forEach((el) => el.onclick = () => {
    const p = document.querySelector(`#wzPins .wz-pin[data-k="${el.dataset.k}"]`); if (p) p.classList.toggle("open");
  });
  requestAnimationFrame(wzCoLayout);
}
function wzCoLayout() {
  const img = document.getElementById("wzBgImg");
  if (!img) return;
  const W = img.clientWidth, H = img.clientHeight, Z = 2.4;
  document.querySelectorAll(".wz-co-img").forEach((el) => {
    const cw = el.clientWidth, ch = el.clientHeight, x = Number(el.dataset.x) / 100, y = Number(el.dataset.y) / 100;
    el.style.backgroundSize = `${W * Z}px ${H * Z}px`;
    el.style.backgroundPosition = `${-(x * W * Z - cw / 2)}px ${-(y * H * Z - ch / 2)}px`;
  });
  wzCoLines();
}
let wzCoRaf = 0;
function wzCoLines() {
  cancelAnimationFrame(wzCoRaf);
  wzCoRaf = requestAnimationFrame(() => {
    const board = document.getElementById("wzBoard"), svg = document.getElementById("wzCoLines"), vp = document.getElementById("wzViewport");
    if (!board || !svg || !vp) return;
    const br = board.getBoundingClientRect(), vr = vp.getBoundingClientRect();
    svg.setAttribute("viewBox", `0 0 ${br.width} ${br.height}`);
    if (!board.classList.contains("wz-co-on")) { svg.innerHTML = ""; return; }
    let html = "";
    board.querySelectorAll(".wz-co").forEach((el) => {
      const pin = document.querySelector(`#wzPins .wz-pin[data-k="${el.dataset.k}"]`);
      if (!pin) return;
      const pr = pin.getBoundingClientRect(), cr = el.getBoundingClientRect();
      const isTop = !!el.closest(".wz-co-top");
      const ax = cr.left + cr.width / 2 - br.left, ay = (isTop ? cr.bottom : cr.top) - br.top;
      const px = pr.left - br.left, py = pr.top - br.top;
      const inside = pr.left >= vr.left && pr.left <= vr.right && pr.top >= vr.top && pr.top <= vr.bottom;
      const my = ay + (isTop ? 14 : -14);
      html += `<path class="${inside ? "" : "off"}" style="--c:${getComputedStyle(el).getPropertyValue("--c")}" d="M${ax} ${ay} L${ax} ${my} L${px} ${py}" />` +
        (inside ? `<rect x="${px - 9}" y="${py - 9}" width="18" height="18" rx="2" />` : "");
    });
    svg.innerHTML = html;
  });
}

function wzShowSchedule(zone) {
  const col = document.getElementById("wzScheduleCol");
  if (!col) return;
  const catClass = WZ_CATEGORY_CLASS[zone.category] || "";
  const header = `
    <div class="wz-schedule-header">
      <span class="wz-schedule-cat-badge ${catClass}">${wzEscapeHtml(zone.category || "")}</span>
      <span class="wz-schedule-title">${wzEscapeHtml(zone.name)}</span>
    </div>`;

  // 시트가 연결되지 않았으면 예전처럼 work-zones.json 의 요일별 한 줄 일정
  if (!wzItems) {
    const scheduleMap = {};
    (zone.schedule || []).forEach(s => { scheduleMap[s.day] = s.work; });
    const rows = WZ_DAY_ORDER.map(day => {
      const work = scheduleMap[day] || "";
      return `
      <div class="wz-day-row ${work ? "" : "wz-day-empty"}">
        <span class="wz-day-label">${wzEscapeHtml(day)}</span>
        <span class="wz-day-work">${work ? wzEscapeHtml(work) : "—"}</span>
      </div>`;
    }).join("");
    col.innerHTML = header + `<div class="wz-day-list">${rows}</div>` +
      `<p class="wz-sheet-note">${wzSheetError ? "⚠ 작업일정 시트를 불러오지 못했습니다 (" + wzEscapeHtml(wzSheetError) + ")" : "작업일정 구글 시트 연결 전입니다"}</p>`;
    document.getElementById("wzFilterBar").innerHTML = "";
    wzRenderPins(zone, [], "");
    return;
  }

  const dates = wzWeekDates(wzWeekOffset);
  const today = wzBaghdadToday();
  const weekItems = wzItemsFor(zone, dates);

  // 필터 칩 (팀 → 파트, 건수 표시)
  const bar = document.getElementById("wzFilterBar");
  const cnt = (f) => weekItems.filter(f).length;
  const teamChips = [["all", "전체", "#8996a6"], ...Object.entries(WZ_TEAMS).map(([t, v]) => [t, t, v.color])]
    .map(([key, label, color]) => `<button type="button" class="wz-chip ${wzTeam === key ? "active" : ""}" data-team="${wzEscapeHtml(key)}" style="--c:${color}">
      ${wzEscapeHtml(label)} <span>${key === "all" ? weekItems.length : cnt((it) => it.team === key)}</span></button>`).join("");
  const partList = wzTeam === "all" ? Object.values(WZ_TEAMS).flatMap((v) => v.parts) : (WZ_TEAMS[wzTeam] || { parts: [] }).parts;
  const partChips = partList.map((p) => `<button type="button" class="wz-chip wz-chip-part ${wzPart === p ? "active" : ""}" data-part="${wzEscapeHtml(p)}" style="--c:${WZ_PART_COLORS[p] || "#8996a6"}">
      <i></i>${wzEscapeHtml(p)} <span>${cnt((it) => it.part === p)}</span></button>`).join("");
  const todayItems = weekItems.filter((it) => wzOnDate(it, today, WZ_DAY_ORDER[(new Date(today + "T00:00:00Z").getUTCDay() + 6) % 7]));
  const todayRisk = todayItems.filter((it) => it.risks.length).length;
  wzLoadWx();
  const todayClash = wzClashes(zone, todayItems).length;
  const inWeek = dates.includes(today);
  // 다음 근무일 입력 건수 (오후 2시 이후에만 강조)
  const nd = wzNextWorkday(today), ndDow = WZ_DAY_ORDER[(new Date(nd + "T00:00:00Z").getUTCDay() + 6) % 7];
  const ndN = (wzItems || []).filter((it) => it.date && wzOnDate(it, nd, ndDow)).length;
  const lateDay = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Baghdad" })).getHours() >= 14;
  const kpi = (lab, n, cls, title) => `<span class="wz-kpi ${cls || ""}" ${title ? `title="${wzEscapeHtml(title)}"` : ""}><em>${lab}</em><b>${n}</b></span>`;
  bar.innerHTML = `
    <div class="wz-bar-row">
      <div class="wz-kpis">${inWeek ? kpi("오늘 작업", todayItems.length) + kpi("인원", todayItems.reduce((a, it) => a + it.crew, 0) + "명") +
        kpi("⚠ 위험", todayRisk, todayRisk ? "risk" : "") + kpi("🚧 동시작업", todayClash, todayClash ? "risk" : "", "같은 날 가까운 자리에서 위험이 겹치는 작업") +
        kpi(`📝 내일(${wzMD(nd)}) 입력`, ndN + "건", lateDay && !ndN ? "due" : "", "전날 17시까지 다음 날 작업을 넣어 주세요") : `<span class="wz-kpi"><em>다른 주를 보고 있습니다</em></span>`}</div>
      <div class="wz-filt">
        <div class="wz-seg">${[["all", "전체"], ...Object.keys(WZ_TEAMS).map((t) => [t, t])].map(([k, lab]) => `<button type="button" class="${wzTeam === k ? "on" : ""}" data-team="${wzEscapeHtml(k)}">${wzEscapeHtml(lab)} <small>${k === "all" ? weekItems.length : cnt((it) => it.team === k)}</small></button>`).join("")}</div>
        <select class="wz-part-sel" aria-label="파트 고르기"><option value="">파트: 전체</option>${partList.map((p) => `<option value="${wzEscapeHtml(p)}" ${wzPart === p ? "selected" : ""}>${wzEscapeHtml(p)} (${cnt((it) => it.part === p)})</option>`).join("")}</select>
      </div>
    </div>`;
  bar.querySelector(".wz-part-sel").onchange = (e) => { wzPart = e.target.value || null; wzShowSchedule(zone); };
  bar.querySelectorAll("[data-team]").forEach((b) => b.onclick = () => { wzTeam = b.dataset.team; wzPart = null; wzShowSchedule(zone); });

  const fmt = (iso) => `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}`;
  const canEdit = !!((wzConfig && wzConfig.appsScriptUrl) || "").trim();
  const rows = WZ_DAY_ORDER.map((day, i) => {
    const iso = dates[i];
    const list = weekItems.filter((it) => wzOnDate(it, iso, day)).filter(wzPassFilter);
    const clash = wzClashes(zone, weekItems.filter((it) => wzOnDate(it, iso, day)));
    const icons = (it) => {
      const cl = clash.filter((c) => c.a === it || c.b === it), w = wzWxItem(it, iso);
      return (cl.length ? `<span class="wz-ic risk" title="${wzEscapeHtml(cl.map((c) => c.msg + " · '" + (c.a === it ? c.b : c.a).work + "'와 가까움").join("\n"))}">🚧</span>` : "") +
        (w ? `<span class="wz-ic wx" title="${wzEscapeHtml(w)}">🌬</span>` : "");
    };
    const items = list.map((it) => `
      <div class="wz-item${it.pending ? " wz-item-pending" : ""}${it.risks.length ? " is-risk" : ""}" style="--c:${WZ_PART_COLORS[it.part] || "#8996a6"}">
        <span class="wz-part-badge"><i></i>${wzEscapeHtml(it.part || it.team || "–")}</span>
        <div class="wz-item-body">
          <div class="wz-item-work">${it.pending ? '<span class="wz-pend">⏳ 저장 중</span> ' : ""}${wzEscapeHtml(it.work)}${icons(it)}${it.dateEnd ? ` <span class="wz-repeat wz-range">${wzMD(it.date)}~${wzMD(it.dateEnd)}${it.noFri ? " 금 제외" : ""}</span>` : it.date ? "" : ' <span class="wz-repeat">매주</span>'}${it.wtime ? ` <span class="wz-time">🕘 ${wzEscapeHtml(it.wtime)}</span>` : ""}</div>
          ${(it.loc || it.person || it.note || it.crew) ? `<div class="wz-item-meta">${[it.loc && "📍 " + wzEscapeHtml(it.loc), it.crew && "👥 " + it.crew + "명", it.person && "👷 " + wzEscapeHtml(maskName(it.person)), it.note && wzEscapeHtml(it.note)].filter(Boolean).join(" · ")}</div>` : ""}
          ${it.equip ? `<div class="wz-item-equip">🚜 ${wzEscapeHtml(it.equip)}</div>` : ""}
          ${it.risks.length ? `<div class="wz-risks">${it.risks.map((r) => `<span class="wz-risk">⚠ ${wzEscapeHtml(r)}</span>`).join("")}</div>` : ""}
        </div>
        ${canEdit && !it.pending ? `<span class="wz-item-tools"><button type="button" class="wz-edit" data-row="${it.row}" title="수정" aria-label="수정">✎</button><button type="button" class="wz-copy" data-row="${it.row}" title="복사 — 같은 작업을 다른 날짜로 다시 넣기" aria-label="복사">⧉</button><button type="button" class="wz-del" data-row="${it.row}" title="삭제" aria-label="삭제">✕</button></span>` : ""}
      </div>`).join("");
    return `
      <div class="wz-day-row wz-day-v2 ${list.length ? "" : "wz-day-empty"} ${iso === today ? "wz-today" : ""}">
        <span class="wz-day-label">${wzEscapeHtml(day)}<small>${fmt(iso)}</small>${wzWxDayChip(iso)}</span>
        <div class="wz-day-items">${items || '<span class="wz-day-work">—</span>'}</div>
      </div>`;
  }).join("");

  col.innerHTML = header.replace("</div>", `
      <span class="wz-week-nav">
        <button type="button" data-w="-1" aria-label="이전 주">‹</button>
        <span>${fmt(dates[0])} ~ ${fmt(dates[6])}${wzWeekOffset === 0 ? " (이번 주)" : ""}</span>
        <button type="button" data-w="1" aria-label="다음 주">›</button>
      </span></div>`) + (canEdit ? `<div class="wz-copyweek-bar"><button type="button" class="wz-copyweek" id="wzCopyWeek" title="지난주 같은 요일 작업을 이번 주로 한꺼번에 옮겨 적기">📋 지난주 작업 가져오기</button></div>` : "") + `<div class="wz-alerts" id="wzAlerts"></div><div class="wz-day-list">${rows}</div>`;
  col.querySelectorAll(".wz-week-nav button").forEach((b) => b.onclick = () => { wzWeekOffset += Number(b.dataset.w); wzSelDate = null; wzShowSchedule(zone); });

  // 수정·삭제 버튼 (누를 때 그 줄 선택(날짜 바꾸기)이 같이 일어나지 않게 막는다)
  const byRow = (r) => (wzItems || []).find((it) => it.row === Number(r));
  col.querySelectorAll(".wz-edit").forEach((b) => b.onclick = (e) => {
    e.stopPropagation();
    const it = byRow(b.dataset.row);
    if (it) { wzShowAddForm(null, null, it); document.getElementById("wzPickBox")?.scrollIntoView({ behavior: "smooth", block: "center" }); }
  });
  col.querySelectorAll(".wz-copy").forEach((b) => b.onclick = (e) => {
    e.stopPropagation();
    const it = byRow(b.dataset.row);
    if (it) { wzShowAddForm(it.xy ? it.xy.x : null, it.xy ? it.xy.y : null, null, it); document.getElementById("wzPickBox")?.scrollIntoView({ behavior: "smooth", block: "center" }); }
  });
  const cw = document.getElementById("wzCopyWeek");
  if (cw) cw.onclick = () => wzCopyLastWeek(zone, dates);
  col.querySelectorAll(".wz-del").forEach((b) => b.onclick = async (e) => {
    e.stopPropagation();
    const it = byRow(b.dataset.row);
    if (!it) return;
    if (!confirm(`'${it.work}' 작업을 지울까요?\n(구글 시트에서도 지워집니다)`)) return;
    b.disabled = true; b.textContent = "…";
    const before = wzItems.slice();
    wzItems = wzItems.filter((x) => x !== it);
    wzShowSchedule(wzZones[wzActiveIdx]);
    const ok = await wzSaveAndRefresh("del", { row: it.row, work: it.work });
    if (!ok) { wzItems = before; wzShowSchedule(wzZones[wzActiveIdx]); }
  });

  // 지도에 표시할 날짜: 고른 날짜 → 오늘(이번 주면) → 그 주 월요일
  const sel = dates.includes(wzSelDate) ? wzSelDate : (dates.includes(today) ? today : dates[0]);
  col.querySelectorAll(".wz-day-v2").forEach((row, i) => {
    row.classList.toggle("wz-selected", dates[i] === sel);
    row.onclick = () => { wzSelDate = dates[i]; wzShowSchedule(zone); };
  });
  const selDay = WZ_DAY_ORDER[dates.indexOf(sel)];
  const dayItems = weekItems.filter((it) => wzOnDate(it, sel, selDay)).filter(wzPassFilter);
  wzRenderPins(zone, dayItems, `${selDay} ${fmt(sel)}${sel === today ? " (오늘)" : ""}`);
  const selAll = weekItems.filter((it) => wzOnDate(it, sel, selDay));
  const selClash = wzClashes(zone, selAll);
  wzDrawClash(zone, selClash);
  // 고른 날의 주의사항: 동시작업 · 날씨를 한곳에 한 번씩
  const al = document.getElementById("wzAlerts");
  if (al) {
    const wxs = [...new Set(selAll.map((it) => wzWxItem(it, sel)).filter(Boolean))].map((w) => ({ t: w, who: selAll.filter((it) => wzWxItem(it, sel) === w).map((it) => it.work) }));
    const list = selClash.map((c) => `<li class="risk"><b>${wzEscapeHtml(c.msg.split(" — ")[0])}</b><span>${wzEscapeHtml(c.a.work)} ↔ ${wzEscapeHtml(c.b.work)}</span><small>${wzEscapeHtml(c.msg.split(" — ")[1] || "")}</small></li>`)
      .concat(wxs.map((w) => `<li class="wx"><b>${wzEscapeHtml(w.t.split(" — ")[0])}</b><span>${w.who.map(wzEscapeHtml).join(", ")}</span><small>${wzEscapeHtml(w.t.split(" — ")[1] || "")}</small></li>`));
    al.innerHTML = list.length ? `<div class="wz-al-h">${wzEscapeHtml(selDay)} ${fmt(sel)} 주의사항 <em>${list.length}</em></div><ul>${list.join("")}</ul>` : "";
  }
}
// 지도: 겹치는 두 작업을 빨간 점선으로 잇고 가운데 ⚠
function wzDrawClash(zone, list) {
  const box = document.getElementById("wzZoombox"); if (!box) return;
  let svg = document.getElementById("wzClashSvg");
  if (!svg) { svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"); svg.id = "wzClashSvg"; svg.setAttribute("class", "wz-clash-svg"); svg.setAttribute("viewBox", "0 0 100 100"); svg.setAttribute("preserveAspectRatio", "none"); box.insertBefore(svg, document.getElementById("wzPins")); }
  const pos = (it) => it.xy || wzFindPlace(zone, it);
  svg.innerHTML = list.map((c) => { const a = pos(c.a), b = pos(c.b); return a && b ? `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"><title>${wzEscapeHtml(c.msg)}</title></line>` : ""; }).join("");
  // 가운데 경고 표시는 글자가 찌그러지지 않게 HTML 로
  box.querySelectorAll(".wz-clash-mk").forEach((x) => x.remove());
  list.forEach((c) => { const a = pos(c.a), b = pos(c.b); if (!a || !b) return; const m = document.createElement("div"); m.className = "wz-clash-mk"; m.style.left = (a.x + b.x) / 2 + "%"; m.style.top = (a.y + b.y) / 2 + "%"; m.title = c.msg; m.textContent = "⚠"; box.appendChild(m); });
  const label = document.getElementById("wzMapDay");
  if (label && list.length && !/동시작업/.test(label.innerHTML)) label.innerHTML += ` · <span class="wz-clash-sum">🚧 동시작업 주의 ${list.length}</span>`;
}
// 지난주 같은 요일 작업을 이번 주로 (하루짜리 작업만 · 이미 있는 건 건너뜀)
async function wzCopyLastWeek(zone, dates) {
  const prev = dates.map((d) => wzAddDays(d, -7));
  const src = wzItemsFor(zone, prev).filter((it) => it.date && !it.dateEnd && prev.includes(it.date) && !it.pending);
  const todo = src.filter((it) => { const nd = wzAddDays(it.date, 7); return !wzItems.some((x) => x.date === nd && x.work === it.work && x.part === it.part && (x.zone || "") === (it.zone || "")); });
  if (!src.length) { wzToast("지난주에 이 구역의 하루짜리 작업이 없어요"); return; }
  if (!todo.length) { wzToast("지난주 작업이 이미 모두 이번 주에 들어가 있어요"); return; }
  if (!confirm(`지난주(${wzMD(prev[0])}~${wzMD(prev[6])}) 작업 ${todo.length}건을 이번 주 같은 요일로 복사할까요?${src.length > todo.length ? `\n(이미 있는 ${src.length - todo.length}건은 건너뜀)` : ""}\n\n복사한 뒤 바뀐 내용은 '수정'으로 고치거나 '삭제'하세요.`)) return;
  const t = wzToast(`⏳ 지난주 작업 ${todo.length}건 복사 중…`);
  let ok = 0, fail = 0;
  for (const it of todo) {
    const payload = { date: wzAddDays(it.date, 7), zone: it.zone || zone.name, team: it.team, part: it.part, work: it.work, loc: it.loc, risks: it.risks,
      person: it.person, crew: it.crew || "", x: it.xy ? it.xy.x : "", y: it.xy ? it.xy.y : "", equip: it.equip, time: it.wtime };
    try { await wzCallScript("add", payload); ok++; t.querySelector("span").textContent = `⏳ 복사 중… ${ok}/${todo.length}`; } catch (e) { fail++; }
  }
  t.remove();
  if (!wzConfig._wz2) { try { await wzLoadSheet(wzConfig); } catch (e) {} }
  wzShowSchedule(zone); renderTodayWork();
  wzToast(fail ? `${ok}건 복사, ${fail}건 실패 — 실패한 건 다시 눌러 주세요` : `✓ 지난주 작업 ${ok}건을 이번 주로 복사했어요`, !!fail);
}

function wzRenderPins(zone, items, dayLabel) {
  const layer = document.getElementById("wzPins");
  const label = document.getElementById("wzMapDay");
  const unplacedBox = document.getElementById("wzUnplaced");
  if (!layer) return;
  const groups = new Map(); // 같은 위치의 작업은 핀 하나로
  const unplaced = [];
  items.forEach((it) => {
    const p = it.xy ? { name: it.loc || "작업 위치", x: it.xy.x, y: it.xy.y } : wzFindPlace(zone, it);
    if (!p) { unplaced.push(it); return; }
    const key = it.xy ? `${Math.round(p.x)},${Math.round(p.y)}` : p.name; // 거의 같은 자리는 핀 하나로
    if (!groups.has(key)) groups.set(key, { place: p, items: [] });
    groups.get(key).items.push(it);
  });

  layer.innerHTML = [...groups.values()].map((g) => {
    const first = g.items[0];
    const color = WZ_PART_COLORS[first.part] || "#8996a6";
    const risky = g.items.some((it) => it.risks.length);
    const list = g.items.map((it) => `
      <div class="wz-pin-row"><b style="color:${WZ_PART_COLORS[it.part] || "#8996a6"}">${wzEscapeHtml(it.part)}</b> ${wzEscapeHtml(it.work)}${it.wtime ? ` <span class="wz-pin-crew">🕘 ${wzEscapeHtml(it.wtime)}</span>` : ""}${it.crew ? ` <span class="wz-pin-crew">👥 ${it.crew}명</span>` : ""}${it.equip ? ` <span class="wz-pin-crew">🚜 ${wzEscapeHtml(wzEquipParse(it.equip).map((e) => e.name.replace(/\(.*\)$/, "") + (e.n > 1 ? "×" + e.n : "")).join(", "))}</span>` : ""}
        ${it.risks.length ? `<span class="wz-pin-risk">⚠ ${it.risks.map(wzEscapeHtml).join(", ")}</span>` : ""}</div>`).join("");
    // 사진 위쪽 핀은 설명 카드를 아래로 펼쳐서 잘리지 않게
    return `<div class="wz-pin ${risky ? "wz-pin-risky" : ""} ${g.place.y < 40 ? "wz-pin-below" : ""}" data-gx="${g.place.x}" data-gy="${g.place.y}" style="left:${g.place.x}%;top:${g.place.y}%;--c:${color}">
      <div class="wz-pin-inner">
        <div class="wz-pin-card"><div class="wz-pin-title">📍 ${wzEscapeHtml(g.place.name)}</div>${list}</div>
        <span class="wz-pin-tag">${wzEscapeHtml(first.part)}${g.items.length > 1 ? ` +${g.items.length - 1}` : ""}</span>
        <span class="wz-pin-dot"></span>
      </div>
    </div>`;
  }).join("");
  // 핀을 눌러도 지도가 끌리지 않게
  layer.querySelectorAll(".wz-pin").forEach((el) => {
    el.addEventListener("mousedown", (e) => e.stopPropagation());
    el.addEventListener("click", (e) => { e.stopPropagation(); el.classList.toggle("open"); });
  });

  wzRenderCallouts([...groups.values()]);
  if (label) {
    label.innerHTML = `${wzEscapeHtml(dayLabel)} 작업 위치 <b>${groups.size}</b>곳` +
      (items.length ? "" : " · 작업 없음");
  }
  if (unplacedBox) {
    const canEdit = !!(wzConfig.appsScriptUrl || "").trim();
    unplacedBox.innerHTML = unplaced.length
      ? `<span class="wz-unplaced-title">지도에 위치가 없는 작업 ${unplaced.length}건</span> ` +
        unplaced.map((it, i) => canEdit
          ? `<button type="button" class="wz-unplaced-item wz-unplaced-btn" data-i="${i}">📍 ${wzEscapeHtml(it.part)} · ${wzEscapeHtml(it.work)}</button>`
          : `<span class="wz-unplaced-item">${wzEscapeHtml(it.part)} · ${wzEscapeHtml(it.work)}</span>`).join("") +
        `<span class="wz-unplaced-hint">${canEdit ? "작업을 누른 뒤 지도에서 위치를 클릭하면 바로 저장됩니다" : "시트의 '좌표' 칸이 비어 있는 작업입니다"}</span>`
      : "";
    unplacedBox.querySelectorAll(".wz-unplaced-btn").forEach((b) => b.onclick = () => wzStartPick({ mode: "setxy", item: unplaced[Number(b.dataset.i)] }));
  }
}

/* 지도 클릭으로 작업 추가 / 위치 찍기 (구글 시트 Apps Script 로 바로 저장) */
let wzPick = null; // { mode: 'add' } | { mode: 'setxy', item }

function wzStartPick(pick) {
  wzPick = pick;
  const zb = document.getElementById("wzZoombox");
  const btn = document.getElementById("wzPickToggle");
  const box = document.getElementById("wzPickBox");
  if (zb) zb.classList.toggle("wz-picking", !!pick);
  if (btn) btn.classList.toggle("active", pick && pick.mode === "add");
  if (!box) return;
  if (!pick) { box.hidden = true; return; }
  box.hidden = false;
  box.innerHTML = pick.mode === "add"
    ? `<div><b>지도에서 작업 위치를 클릭하세요</b></div><button type="button" class="wz-pick-cancel">취소</button>`
    : `<div><b>'${wzEscapeHtml(pick.item.work)}'</b> 위치를 지도에서 클릭하세요</div><button type="button" class="wz-pick-cancel">취소</button>`;
  box.querySelector(".wz-pick-cancel").onclick = () => wzStartPick(null);
}

// 저장 암호: 평소엔 묻지 않고, 시트 쪽에 암호가 걸려 있을 때만 한 번 물어본다
function wzPasscode(ask) {
  let pw = "";
  try { pw = localStorage.getItem("wzPass") || ""; } catch (e) {}
  if (ask) {
    pw = prompt("작업일정 저장 암호를 입력하세요 (담당자에게 문의)") || "";
    try { pw ? localStorage.setItem("wzPass", pw) : localStorage.removeItem("wzPass"); } catch (e) {}
  }
  return pw;
}

// 구글 서버가 가끔 응답 없이 붙잡고 있는 경우가 있어서, 정해진 시간이 지나면 끊는다
function wzFetchT(url, ms) {
  const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), ms);
  return fetch(url, { signal: ctl.signal }).finally(() => clearTimeout(tm));
}
// 저장 속도 기록 (원인 찾기용): 화면 주소 끝에 ?wzdiag=1 을 붙이면 최근 기록이 보인다
function wzDiag(op, ms, serverMs, err) {
  try {
    const L = JSON.parse(localStorage.getItem("wzDiag") || "[]");
    L.push({ t: new Date().toISOString().slice(5, 19).replace("T", " "), op, ms: Math.round(ms), s: serverMs == null ? "" : serverMs, e: String(err || "").slice(0, 80) });
    localStorage.setItem("wzDiag", JSON.stringify(L.slice(-40)));
  } catch (e) { /* 저장 안 돼도 그만 */ }
}
// 미리 깨우기: '지도에 작업 추가'를 누르는 순간 구글 서버를 깨워 두면, 입력을 마치고 저장할 때 빨라진다
let wzWarmAt = 0;
function wzWarmUp() {
  const url = ((wzConfig && wzConfig.appsScriptUrl) || "").trim();
  if (!url || wzConfig._wz2 === false || Date.now() - wzWarmAt < 60000) return;
  wzWarmAt = Date.now();
  wzFetchT(url + (url.includes("?") ? "&" : "?") + "action=wz2&op=ping&t=" + Date.now(), 20000).catch(() => {});
}
async function wzCallScript(action, payload) {
  const url = wzConfig.appsScriptUrl.trim();
  if (wzConfig._wz2 !== false) {
    if (action === "add" && !payload.uid) payload.uid = "u" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    const q2 = () => `action=wz2&op=${action}&withRows=1&payload=${encodeURIComponent(JSON.stringify(payload))}&t=${Date.now()}`;
    const t0 = performance.now();
    let j = null, lastErr = null, tries = 0;
    // 서버 처리는 1초 안팎인데 가끔 오가는 길(인터넷·구글 입구)에서 수십 초씩 걸리는 경우가 있다.
    // → 오래 걸리면 끊고 다시 보낸다 (새 작업은 uid 로 두 번 안 들어감 · 삭제는 다시 보내지 않음)
    // 서버는 다른 저장이 끝나기를 최대 20초 기다리므로 첫 시도도 25초는 기다린다 (2026-10-14: 10초 → 25초)
    const LIMITS = action === "del" ? [40000] : [25000, 30000];
    const readJ = async (res) => {
      const txt = await res.text();
      try { return JSON.parse(txt); } catch (e) {
        // 구글이 JSON 대신 오류 화면(HTML)을 보냄 → 화면 속 문장을 꺼내 진짜 이유를 남긴다
        const m = (txt.match(/<div[^>]*>([^<]{8,200})<\/div>/) || txt.match(/<title>([^<]+)<\/title>/) || [])[1] || ("HTTP " + res.status);
        const err = new Error(m.trim()); err.gas = true; throw err;
      }
    };
    for (let k = 0; k < LIMITS.length && !j; k++) {
      tries = k + 1;
      try {
        const res = await wzFetchT(url + (url.includes("?") ? "&" : "?") + q2(), LIMITS[k]);
        j = await readJ(res);
        // 서버가 '잠시 밀렸습니다'(다른 저장 대기)·'동시 실행' 류로 실패하면 잠깐 쉬고 다시 (새 작업은 uid 로 중복 안 됨)
        if (j && j.wz2 && !j.ok && action !== "del" && k < LIMITS.length - 1 && /밀렸|too many|simultaneous|동시|timed out|시간 초과|Service|서비스/i.test(j.error || "")) {
          lastErr = new Error(j.error); j = null; await new Promise((r) => setTimeout(r, 2500));
        }
      } catch (err) {
        lastErr = err;
        if (k < LIMITS.length - 1) await new Promise((r) => setTimeout(r, err.gas ? 2500 : 800));
      }
    }
    if (!j && action === "add") {
      // 응답은 못 받았지만 실제로는 들어갔을 수 있다 → 목록을 새로 읽어 같은 작업이 있으면 성공으로 본다
      try {
        const res = await wzFetchT(url + (url.includes("?") ? "&" : "?") + `action=wz2&op=read&fresh=1&t=${Date.now()}`, 25000);
        const r = await readJ(res);
        const norm = (v) => String(v || "").replace(/\s/g, "");
        const hit = r && r.ok && (r.rows || []).some((row) => row.some((v) => String(v).trim() === payload.work) && row.some((v) => String(v).trim() === payload.zone) && row.some((v) => norm(v).startsWith(norm(payload.date).slice(0, 10))));
        if (hit) { wzDiag(action, performance.now() - t0, null, "응답 없었지만 시트에서 확인됨"); wzApplyRows(r.rows); renderTodayWork(); return { ok: true, verified: true, _applied: true }; }
      } catch (e2) { /* 아래 안내로 */ }
    }
    if (!j) {
      const why = lastErr && lastErr.name !== "AbortError" && !/Failed to fetch|NetworkError|Load failed/i.test(lastErr.message) ? lastErr.message : "";
      wzDiag(action, performance.now() - t0, null, (why || (lastErr && lastErr.name === "AbortError" ? "시간 초과" : "network")) + " ×" + tries);
      if (why) throw new Error("구글 서버가 거절했습니다 (" + why.slice(0, 120) + "). 1~2분 뒤 다시 저장해 주세요");
      throw new Error(action === "del" ? "구글 시트와 연결이 끊겼습니다. 새로고침해서 지워졌는지 확인해 주세요" : "구글 서버 응답이 너무 늦습니다. 1~2분 뒤 '다시 저장'을 눌러 주세요 (같은 작업이 두 번 들어가지는 않습니다)");
    }
    if (j.wz2) {
      wzDiag(action, performance.now() - t0, j.ms, (j.ok ? "" : j.error) + (tries > 1 ? ` (다시 보냄 ×${tries - 1}${j.again ? ", 중복 막음" : ""})` : ""));
      if (!j.ok) throw new Error(j.error || "저장 실패");
      if (j.rows) { wzApplyRows(j.rows); renderTodayWork(); j._applied = true; }
      return j;
    }
    wzConfig._wz2 = false;   // 빠른 저장이 아직 설치 안 된 서버 → 아래 예전 방식으로
  }
  const q = `action=${action}&payload=${encodeURIComponent(JSON.stringify(payload))}&t=${Date.now()}`;
  let res;
  try {
    res = await wzFetchT(url + (url.includes("?") ? "&" : "?") + q, 30000);
  } catch (err) {
    // 새 작업 추가가 응답 없이 끊겼으면: 시트를 다시 읽어 실제로 들어갔는지 확인 (두 번 들어가지 않게 다시 보내지 않음)
    if (action === "add") {
      try {
        const rows = await wzFetchRows(wzConfig);
        const hit = (rows || []).some((r) => r.some((v) => String(v).trim() === payload.work) && r.some((v) => String(v).trim() === payload.zone) && r.some((v) => String(v).replace(/\s/g, "").startsWith(String(payload.date).replace(/\s/g, "").slice(0, 10))));
        if (hit) return { ok: true, verified: true };
      } catch (e2) { /* 아래 안내로 */ }
      throw new Error("구글 시트 응답이 늦어 저장됐는지 확인하지 못했습니다. 1~2분 뒤 새로고침해서 목록에 없으면 다시 저장해 주세요");
    }
    // 구글 서버 응답이 중간에 끊기는 경우(Failed to fetch): 같은 내용으로 다시 보내도 안전한 '수정·위치'만 1.5초 뒤 한 번 더
    if (action !== "edit" && action !== "setxy") throw new Error("구글 시트와 연결이 잠깐 끊겼습니다. 새로고침해서 저장됐는지 확인한 뒤 다시 시도해 주세요");
    await new Promise((r) => setTimeout(r, 1500));
    try {
      res = await wzFetchT(url + (url.includes("?") ? "&" : "?") + q.replace(/&t=\d+$/, "&t=" + Date.now()), 30000);
    } catch (err2) {
      throw new Error("구글 시트와 연결이 잠깐 끊겼습니다. 잠시 뒤 다시 시도해 주세요");
    }
  }
  const j = await res.json();
  if (!j.ok) throw new Error(j.error || "저장 실패");
  return j;
}

let wzPendingN = 0;
window.addEventListener("beforeunload", (e) => { if (wzPendingN > 0) { e.preventDefault(); e.returnValue = "아직 저장 중인 작업이 있습니다"; } });
async function wzSaveAndRefresh(action, payload, opt) {
  opt = opt || {};
  payload.passcode = wzPasscode(false);
  const t0 = performance.now();
  wzPendingN++;
  let j;
  try {
    try {
      j = await wzCallScript(action, payload);
    } catch (err) {
      if (!/암호/.test(err.message)) throw err;
      payload.passcode = wzPasscode(true); // 암호가 걸려 있으면 그때만 물어보고 한 번 더 시도
      if (!payload.passcode) { wzPendingN--; return false; }
      j = await wzCallScript(action, payload);
    }
  } catch (err) {
    wzPendingN--;
    if (opt.quiet) throw err;
    alert("저장하지 못했습니다: " + err.message);
    return false;
  }
  wzPendingN--;
  if (j && j._applied) { if (wzZones[wzActiveIdx]) wzShowSchedule(wzZones[wzActiveIdx]); }
  // 예전 서버: 목록 새로 읽기는 기다리지 않고 뒤에서 (느려도 저장 버튼이 멈추지 않게)
  else wzLoadSheet(wzConfig).then(() => wzShowSchedule(wzZones[wzActiveIdx])).catch(() => {});
  wzToast(`✓ 저장됨 · ${((performance.now() - t0) / 1000).toFixed(1)}초`);
  return true;
}

// 작업시간 고르기 (30분 단위, 05:00 ~ 23:30 먼저, 그다음 새벽)
function wzTimeOpts(label) {
  const t = [];
  for (let k = 0; k < 48; k++) { const h = (k + 10) % 48; t.push(`${String(Math.floor(h / 2)).padStart(2, "0")}:${h % 2 ? "30" : "00"}`); }
  return `<option value="">${label}</option>` + t.map((v) => `<option>${v}</option>`).join("");
}
function wzSetTime(id, v) {
  const el = document.getElementById(id); if (!el) return;
  const [h, m] = v.split(":"); const val = `${h.padStart(2, "0")}:${m}`;
  if (![...el.options].some((o) => o.value === val)) el.insertAdjacentHTML("beforeend", `<option>${val}</option>`);
  el.value = val;
}
function wzShowAddForm(x, y, editItem, copyFrom) {
  const box = document.getElementById("wzPickBox");
  const zone = wzZones[wzActiveIdx];
  const today = wzBaghdadToday();
  const ed = editItem || null;
  const cp = !ed && copyFrom ? copyFrom : null;   // '복사': 내용은 그대로, 날짜만 바꿔 새로 저장
  const src = ed || cp;
  const defDate = ed ? (ed.date || "") : cp ? wzNextWorkday(cp.date && cp.date >= today ? cp.date : today) : (wzSelDate || today);
  const defEnd = ed && ed.dateEnd ? ed.dateEnd : "";
  if (ed) wzPick = { mode: "editing" };
  const partOpts = Object.entries(WZ_TEAMS).map(([t, v]) =>
    `<optgroup label="${wzEscapeHtml(t)}">${v.parts.map((p) => `<option value="${wzEscapeHtml(p)}">${wzEscapeHtml(p)}</option>`).join("")}</optgroup>`).join("");
  box.hidden = false;
  box.innerHTML = `
    <div>${ed ? `<b>작업 수정</b> <small>${ed.date ? "" : "(매주 반복 작업 · 날짜를 넣으면 그날 작업으로 바뀝니다)"}</small>` : cp ? `<b>작업 복사</b> <small>· 날짜만 고르고 저장하면 같은 작업이 새로 들어가요</small>` : `<b>${wzEscapeHtml(zone.name)}</b>에 작업 추가${x != null ? ` <small>(X ${x}, Y ${y})</small>` : ""}`}</div>
    <div class="wz-period"><span class="wz-plab">기간</span><input type="date" id="wzfDate" value="${defDate}" aria-label="시작일"><span>~</span><input type="date" id="wzfEnd" value="${defEnd}" aria-label="종료일 (하루 작업이면 비워 두기)"></div>
    <div class="wz-period-opt"><button type="button" data-d="0">하루</button><button type="button" data-d="2">3일</button><button type="button" data-d="6">1주</button><button type="button" data-d="13">2주</button><label><input type="checkbox" id="wzfNoFri" ${ed && ed.noFri ? "checked" : ""}> 금요일 제외</label><span id="wzfDays"></span></div>
    <div class="wz-when wz-when2"><span class="wz-plab">시간</span><select id="wzfT1" aria-label="시작 시간">${wzTimeOpts("시작")}</select><span>~</span><select id="wzfT2" aria-label="종료 시간">${wzTimeOpts("종료")}</select></div>
    <select id="wzfPart">${partOpts}</select>
    <input type="text" id="wzfWork" placeholder="작업내용 (필수)">
    <div class="wz-equip">
      <div class="wz-equip-head">사용장비 <small>(선택 · 여러 대 추가 가능)</small></div>
      <select id="wzfEqType"><option value="">장비 종류 고르기</option>${WZ_EQUIP.map(([en, ko], i) => `<option value="${i}">${wzEscapeHtml(en)} · ${wzEscapeHtml(ko)}</option>`).join("")}</select>
      <div class="wz-equip-row"><select id="wzfEqCap" disabled><option value="">규격</option></select><input type="number" id="wzfEqN" min="1" step="1" value="1" inputmode="numeric" aria-label="대수"><span>대</span><button type="button" id="wzfEqAdd" disabled>추가</button></div>
      <div class="wz-equip-list" id="wzfEqList"></div>
    </div>
    <input type="text" id="wzfLoc" placeholder="세부위치 (예: 식당동 옥상)">
    <div class="wz-risk-checks">${WZ_RISK_WORDS.map((r) => `<label><input type="checkbox" value="${r}">${r}</label>`).join("")}</div>
    <div class="wz-form-pair">
      <input type="number" id="wzfCrew" min="0" step="1" inputmode="numeric" placeholder="작업인원 (명)">
      <input type="text" id="wzfPerson" placeholder="담당자 (선택)">
    </div>
    <div class="wz-pick-actions"><button type="button" id="wzfSave">저장</button>${ed ? '<button type="button" id="wzfMove">위치 다시 찍기</button>' : ""}<button type="button" class="wz-pick-cancel">취소</button></div>`;
  box.querySelector(".wz-pick-cancel").onclick = () => wzStartPick(null);
  if (src) {
    // 원래 값 채우기 (수정 · 복사)
    document.getElementById("wzfPart").value = src.part || "";
    document.getElementById("wzfWork").value = src.work || "";
    document.getElementById("wzfLoc").value = src.loc || "";
    document.getElementById("wzfCrew").value = src.crew || "";
    document.getElementById("wzfPerson").value = src.person || "";
    const tm = String(src.wtime || "").match(/(\d{1,2}:\d{2})\s*[~\-]\s*(\d{1,2}:\d{2})?/);
    if (tm) { wzSetTime("wzfT1", tm[1]); if (tm[2]) wzSetTime("wzfT2", tm[2]); }
    box.querySelectorAll(".wz-risk-checks input").forEach((c) => { c.checked = src.risks.includes(c.value); });
    if (ed) document.getElementById("wzfMove").onclick = () => wzStartPick({ mode: "setxy", item: ed });
  }
  // 사용장비 고르기: 종류 → 규격 → 대수 → 추가 (같은 장비·규격은 대수만 더함)
  let equip = src ? wzEquipParse(src.equip) : [];
  const eqType = document.getElementById("wzfEqType"), eqCap = document.getElementById("wzfEqCap");
  const eqN = document.getElementById("wzfEqN"), eqAdd = document.getElementById("wzfEqAdd");
  const drawEquip = () => {
    document.getElementById("wzfEqList").innerHTML = equip.map((e, i) =>
      `<span class="wz-eq-chip" title="${wzEscapeHtml(wzEquipKo(e.name))}">${wzEscapeHtml(e.name)} <b>${e.n}대</b><button type="button" data-i="${i}" aria-label="빼기">×</button></span>`).join("");
  };
  document.getElementById("wzfEqList").onclick = (e) => { const b = e.target.closest("button[data-i]"); if (b) { equip.splice(+b.dataset.i, 1); drawEquip(); } };
  eqType.onchange = () => {
    const t = WZ_EQUIP[eqType.value];
    eqCap.innerHTML = t ? t[2].map((c) => `<option>${wzEscapeHtml(c)}</option>`).join("") : `<option value="">규격</option>`;
    eqCap.disabled = eqAdd.disabled = !t;
  };
  eqAdd.onclick = () => {
    const t = WZ_EQUIP[eqType.value]; if (!t) return;
    const name = `${t[0]}(${eqCap.value})`, n = Math.max(1, parseInt(eqN.value, 10) || 1);
    const same = equip.find((e) => e.name === name);
    if (same) same.n += n; else equip.push({ name, n });
    eqN.value = 1; drawEquip();
  };
  drawEquip();
  // 기간: 빠른 버튼 · 일수 표시
  const fD = document.getElementById("wzfDate"), fE = document.getElementById("wzfEnd"), fF = document.getElementById("wzfNoFri");
  const dayCount = () => {
    const a = fD.value, b = fE.value, out = document.getElementById("wzfDays");
    if (!a || !b || b <= a) { out.textContent = a ? "하루 작업" : ""; out.className = ""; return; }
    let n = 0; for (let d = a; d <= b && n < 400; d = wzAddDays(d, 1)) if (!(fF.checked && new Date(d + "T00:00:00Z").getUTCDay() === 5)) n++;
    out.textContent = `${n}일 작업`; out.className = "on";
  };
  box.querySelectorAll(".wz-period-opt button[data-d]").forEach((b) => b.onclick = () => {
    if (!fD.value) fD.value = today;
    const n = +b.dataset.d; fE.value = n ? wzAddDays(fD.value, n) : ""; dayCount();
  });
  [fD, fE, fF].forEach((el) => el.addEventListener("change", dayCount));
  dayCount();
  document.getElementById("wzfWork").focus();
  document.getElementById("wzfSave").onclick = async () => {
    const work = document.getElementById("wzfWork").value.trim();
    if (!work) { document.getElementById("wzfWork").focus(); return; }
    const d1 = fD.value, d2 = fE.value;
    if (!d1) { alert("시작 날짜를 넣어 주세요"); fD.focus(); return; }
    if (d2 && d2 < d1) { alert("종료일이 시작일보다 앞입니다"); fE.focus(); return; }
    if (d2 && (Date.parse(d2) - Date.parse(d1)) / 864e5 > 92) { alert("기간은 최대 3개월까지 넣을 수 있어요"); fE.focus(); return; }
    const dateVal = d2 && d2 > d1 ? `${d1}~${d2}${fF.checked ? " (금 제외)" : ""}` : d1;
    const part = document.getElementById("wzfPart").value;
    const team = Object.keys(WZ_TEAMS).find((t) => WZ_TEAMS[t].parts.includes(part)) || "";
    const payload = {
      ...(ed ? { row: ed.row, origWork: ed.work } : {}),
      date: dateVal, zone: zone.name, team, part, work,
      loc: document.getElementById("wzfLoc").value.trim(),
      risks: [...box.querySelectorAll(".wz-risk-checks input:checked")].map((c) => c.value),
      person: document.getElementById("wzfPerson").value.trim(),
      crew: parseInt(document.getElementById("wzfCrew").value, 10) || "", x: x == null ? "" : x, y: y == null ? "" : y,
      equip: wzEquipText(equip),
      time: (() => { const a = document.getElementById("wzfT1").value, b = document.getElementById("wzfT2").value; return a || b ? `${a || "?"}~${b || "?"}` : ""; })(),
    };
    // 기다리지 않게: 창은 바로 닫고, 목록에 '⏳ 저장 중'으로 먼저 보여 준 뒤 뒤에서 저장
    wzStartPick(null);
    wzOptimistic(ed ? "edit" : "add", payload, ed, x, y);
  };
}

// 저장 결과 알림 (화면 오른쪽 아래)
function wzToast(msg, bad, actions) {
  let box = document.getElementById("wzToastBox");
  if (!box) { box = document.createElement("div"); box.id = "wzToastBox"; box.className = "wz-toast-box"; document.body.appendChild(box); }
  const el = document.createElement("div");
  el.className = "wz-toast" + (bad ? " bad" : "");
  el.innerHTML = `<span>${wzEscapeHtml(msg)}</span>`;
  (actions || []).forEach(([label, fn]) => { const b = document.createElement("button"); b.type = "button"; b.textContent = label; b.onclick = () => { el.remove(); fn(); }; el.appendChild(b); });
  if (bad) { const x = document.createElement("button"); x.type = "button"; x.textContent = "✕"; x.onclick = () => el.remove(); el.appendChild(x); }
  box.appendChild(el);
  if (!bad) setTimeout(() => el.remove(), 3500);
  return el;
}
function wzOptimistic(action, payload, ed, x, y) {
  const range = wzParseRange(payload.date);
  const temp = { date: range ? range.start : payload.date, dateEnd: range ? range.end : "", noFri: range ? range.noFri : false,
    day: payload.date ? WZ_DAY_ORDER[(new Date((range ? range.start : payload.date) + "T00:00:00Z").getUTCDay() + 6) % 7] : (ed ? ed.day : ""),
    zone: payload.zone, team: payload.team, part: payload.part, work: payload.work, loc: payload.loc, risks: payload.risks || [],
    person: payload.person, note: "", xy: x != null ? { x, y } : (ed ? ed.xy : null), row: ed ? ed.row : -Date.now(),
    crew: Number(payload.crew) || 0, equip: payload.equip, wtime: payload.time, pending: true };
  const before = wzItems ? wzItems.slice() : [];
  if (wzItems) { if (ed) wzItems = wzItems.map((it) => (it.row === ed.row ? temp : it)); else wzItems.push(temp); }
  if (wzZones[wzActiveIdx]) wzShowSchedule(wzZones[wzActiveIdx]);
  const busy = wzToast(`⏳ '${payload.work}' 저장 중…`);
  wzSaveAndRefresh(action, payload, { quiet: true }).then(() => busy.remove()).catch((err) => {
    busy.remove();
    wzItems = before; if (wzZones[wzActiveIdx]) wzShowSchedule(wzZones[wzActiveIdx]);
    wzToast(`저장 못 함: '${payload.work}' — ${err.message}`, true, [
      ["다시 저장", () => wzOptimistic(action, payload, ed, x, y)],
      ["입력창 다시 열기", () => { const zi = wzZones.findIndex((z) => z.name === payload.zone); if (zi >= 0 && zi !== wzActiveIdx) { wzActiveIdx = zi; document.querySelectorAll(".wz-tab-btn").forEach((b, i) => b.classList.toggle("active", i === zi)); wzShowZone(zi); } wzShowAddForm(x, y, ed ? Object.assign({}, ed, temp, { row: ed.row, pending: false }) : null); if (!ed) wzRefill(payload); }],
    ]);
  });
}
// 저장 못 한 새 작업을 다시 열 때 입력값 채우기
function wzRefill(p) {
  const set = (id, v) => { const el = document.getElementById(id); if (el && v != null) el.value = v; };
  const r = wzParseRange(p.date);
  set("wzfDate", r ? r.start : p.date); set("wzfEnd", r ? r.end : ""); const nf = document.getElementById("wzfNoFri"); if (nf) nf.checked = !!(r && r.noFri);
  set("wzfPart", p.part); set("wzfWork", p.work); set("wzfLoc", p.loc); set("wzfCrew", p.crew); set("wzfPerson", p.person);
  const tm = String(p.time || "").match(/(\d{1,2}:\d{2})\s*~\s*(\d{1,2}:\d{2})?/); if (tm) { wzSetTime("wzfT1", tm[1]); if (tm[2]) wzSetTime("wzfT2", tm[2]); }
  document.querySelectorAll("#wzPickBox .wz-risk-checks input").forEach((c) => { c.checked = (p.risks || []).includes(c.value); });
}
function wzSetupPickMode() {
  const btn = document.getElementById("wzPickToggle");
  const zb = document.getElementById("wzZoombox");
  if (!btn || !zb) return;
  const canEdit = !!(wzConfig.appsScriptUrl || "").trim();
  btn.hidden = !canEdit;
  btn.onclick = () => { if (!(wzPick && wzPick.mode === "add")) wzWarmUp(); wzStartPick(wzPick && wzPick.mode === "add" ? null : { mode: "add" }); };
  let downX = 0, downY = 0;
  zb.addEventListener("mousedown", (e) => { downX = e.clientX; downY = e.clientY; });
  zb.addEventListener("click", async (e) => {
    if (!wzPick || Math.hypot(e.clientX - downX, e.clientY - downY) > 4) return; // 끌기는 무시
    const r = zb.getBoundingClientRect();
    const x = Math.round(((e.clientX - r.left) / r.width) * 1000) / 10;
    const y = Math.round(((e.clientY - r.top) / r.height) * 1000) / 10;
    if (wzPick.mode === "add") {
      wzPick = { mode: "adding" };
      wzShowAddForm(x, y);
    } else if (wzPick.mode === "setxy") {
      const it = wzPick.item;
      wzStartPick(null);
      const old = it.xy; it.xy = { x, y }; it.pending = true;
      if (wzZones[wzActiveIdx]) wzShowSchedule(wzZones[wzActiveIdx]);
      const ok = await wzSaveAndRefresh("setxy", { row: it.row, work: it.work, x, y });
      if (!ok) { it.xy = old; it.pending = false; if (wzZones[wzActiveIdx]) wzShowSchedule(wzZones[wzActiveIdx]); }
    }
  });
}

/* ---------------- 지도 확대/축소/이동 ---------------- */
function wzApplyTransform() {
  const box = document.getElementById("wzZoombox");
  if (!box) return;
  // 확대는 그림 폭을 키우고, 이동은 스크롤로 (그림 밖 빈 공간이 생기지 않게)
  box.style.transform = "none";
  box.style.width = (wzScale * 100) + "%";
  box.style.setProperty("--inv", "1");
  // 원래 크기일 때는 스크롤바를 숨긴다 (반올림 1~2px 차이로 스크롤바가 생기지 않게)
  const vpEl = document.getElementById("wzViewport");
  if (vpEl) { vpEl.classList.toggle("wz-zoomed", wzScale > 1.001); if (wzScale <= 1.001) { vpEl.scrollLeft = 0; vpEl.scrollTop = 0; } }
  wzCoLines();
}

function wzClamp(val, min, max) {
  return Math.min(max, Math.max(min, val));
}

if (!window.__wzCoBound) {
  window.__wzCoBound = true;
  document.addEventListener("click", (e) => {
    if (!e.target.closest("#wzCoToggle")) return;
    wzCoOn = !wzCoOn; try { localStorage.setItem("wzCo", wzCoOn ? "1" : "0"); } catch (er) {}
    wzRenderCallouts(wzCoGroups);
  });
  window.addEventListener("resize", () => { wzFitViewport(); wzCoLayout(); });
  // 작업 입력창이 열리면 지도 칸을 원래 높이로 (입력창이 잘리지 않게)
  new MutationObserver(() => {
    const pb = document.getElementById("wzPickBox"), vp = document.getElementById("wzViewport");
    if (pb && vp) { vp.classList.toggle("wz-tall", !pb.hidden); requestAnimationFrame(wzCoLines); }
  }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["hidden"] });
}
function wzSetupZoomPan() {
  const viewport = document.getElementById("wzViewport");
  const zoombox = document.getElementById("wzZoombox");
  if (!viewport || !zoombox) return;

  wzScale = 1; wzTx = 0; wzTy = 0;
  wzApplyTransform();

  const MIN_SCALE = 1, MAX_SCALE = 5;

  function zoomAt(clientX, clientY, factor) {
    const v = document.getElementById("wzViewport");
    const rect = v.getBoundingClientRect();
    const mx = clientX - rect.left, my = clientY - rect.top;
    const cx = (v.scrollLeft + mx) / wzScale, cy = (v.scrollTop + my) / wzScale;   // 마우스 아래 지점을 그대로 두고 확대
    wzScale = wzClamp(wzScale * factor, MIN_SCALE, MAX_SCALE);
    wzApplyTransform();
    v.scrollLeft = cx * wzScale - mx;
    v.scrollTop = cy * wzScale - my;
  }

  // 이전 리스너가 중복 등록되지 않도록 새 요소로 교체
  const newViewport = viewport.cloneNode(false);
  while (viewport.firstChild) newViewport.appendChild(viewport.firstChild);
  viewport.parentNode.replaceChild(newViewport, viewport);

  const vp = newViewport;
  const zb = document.getElementById("wzZoombox");

  vp.addEventListener("wheel", (e) => {
    if (e.target.closest && e.target.closest("#wzPickBox")) return; // 입력창 안에서는 그냥 스크롤
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
    zoomAt(e.clientX, e.clientY, factor);
  }, { passive: false });

  const _wzZoomIn = document.getElementById("wzZoomIn"); if (_wzZoomIn) _wzZoomIn.onclick = (() => {
    const rect = vp.getBoundingClientRect();
    zoomAt(rect.left + rect.width / 2, rect.top + rect.height / 2, 1.3);
  });
  const _wzZoomOut = document.getElementById("wzZoomOut"); if (_wzZoomOut) _wzZoomOut.onclick = (() => {
    const rect = vp.getBoundingClientRect();
    zoomAt(rect.left + rect.width / 2, rect.top + rect.height / 2, 1 / 1.3);
  });
  document.getElementById("wzZoomReset")?.addEventListener("click", () => {
    wzScale = 1; wzTx = 0; wzTy = 0;
    wzApplyTransform();
    vp.scrollLeft = 0; vp.scrollTop = 0;
  });
  vp.addEventListener("scroll", () => wzCoLines(), { passive: true });

  // 드래그로 이동 (마우스)
  let dragging = false, startX = 0, startY = 0, startTx = 0, startTy = 0;
  // 구역을 바꿀 때마다 같은 손잡이가 겹쳐 붙지 않게 (지도 그림·창 이벤트는 한 번만)
  if (!zb.dataset.panBound) {
    zb.dataset.panBound = "1";
    zb.addEventListener("mousedown", (e) => {
      if (wzScale <= 1) return;
      const v = document.getElementById("wzViewport");
      dragging = true;
      startX = e.clientX; startY = e.clientY;
      startTx = v.scrollLeft; startTy = v.scrollTop;
      zb.classList.add("wz-dragging");
      e.preventDefault();
    });
    window.addEventListener("mousemove", (e) => {
      if (!dragging) return;
      const v = document.getElementById("wzViewport");
      v.scrollLeft = startTx - (e.clientX - startX);
      v.scrollTop = startTy - (e.clientY - startY);
    });
    window.addEventListener("mouseup", () => {
      dragging = false;
      zb.classList.remove("wz-dragging");
    });
  }

  // 터치 지원 (모바일)
  let touchStartDist = null, touchStartScale = 1;
  vp.addEventListener("touchstart", (e) => {
    if (e.target.closest && e.target.closest("#wzPickBox")) return;
    if (e.touches.length === 2) {
      touchStartDist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      touchStartScale = wzScale;
    }
  }, { passive: true });

  vp.addEventListener("touchmove", (e) => {
    if (e.touches.length === 2 && touchStartDist) {
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      const factor = dist / touchStartDist;
      wzScale = wzClamp(touchStartScale * factor, MIN_SCALE, MAX_SCALE);
      wzApplyTransform();
    }
  }, { passive: true });

  vp.addEventListener("touchend", () => {
    dragging = false;
    touchStartDist = null;
  });
}

loadWorkZones();


/* ==========================================================
   선박 추적 (ships.json 기반, Leaflet 지도)
   ========================================================== */

let shipsMapInstance = null;
let shipsMarkerLayer = null;

let planesMarkerLayer = null;

function initShipsMap() {
  if (!shipsMapInstance) {
    shipsMapInstance = L.map("shipsMap").setView([27.0, 46.5], 5);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 12,
    }).addTo(shipsMapInstance);
    shipsMarkerLayer = L.layerGroup().addTo(shipsMapInstance);
    planesMarkerLayer = L.layerGroup().addTo(shipsMapInstance);
  }
  setTimeout(() => shipsMapInstance.invalidateSize(), 100);
  airSetupOnce();
  // 선박은 아래 VesselFinder 지도에서 보여 주므로 여기서는 항공기만 불러온다
  loadPlanes();
  refreshVesselFinderOnce();
}

/* ---------- 항공기: 실시간 지도(iframe) / 요약 지도 전환 ---------- */
const AIR_LIVE_URL = "https://adsb.lol/?lat=32.0&lon=45.0&zoom=6&hideSidebar&hideButtons";
const AIR_LIVE_OPEN = "https://adsb.lol/?lat=32.0&lon=45.0&zoom=6";
const IRAQ_AIRPORTS = [
  { name: "바그다드 국제공항", code: "BGW", lat: 33.262, lon: 44.235 },
  { name: "바스라 국제공항", code: "BSR", lat: 30.549, lon: 47.662 },
  { name: "에르빌 국제공항", code: "EBL", lat: 36.238, lon: 43.963 },
  { name: "술라이마니야 국제공항", code: "ISU", lat: 35.562, lon: 45.317 },
  { name: "나자프 국제공항", code: "NJF", lat: 31.990, lon: 44.404 },
];
let airSetupDone = false, airView = "summary", airLiveTimer = null;

function airSetupOnce() {
  if (airSetupDone) return;
  airSetupDone = true;
  document.getElementById("airLiveOpen").href = AIR_LIVE_OPEN;
  airView = "summary"; // adsb.lol 웹지도는 iframe 안에서 보안 확인에 막혀 내장 지도만 쓴다
  document.querySelectorAll(".air-tab").forEach((b) => b.onclick = () => airShow(b.dataset.air));
  // 공항 표시
  const apLayer = L.layerGroup().addTo(shipsMapInstance);
  IRAQ_AIRPORTS.forEach((a) => {
    L.marker([a.lat, a.lon], {
      icon: L.divIcon({ className: "airport-wrap", html: `<span class="airport-pin">✈</span><span class="airport-label">${escapeHtml(a.code)}</span>`, iconSize: [0, 0] }),
      zIndexOffset: -100,
    }).bindPopup(`<b>${escapeHtml(a.name)}</b> (${escapeHtml(a.code)})`).addTo(apLayer);
  });
  airShow(airView);
}

function airShow(v) {
  airView = v;
  try { localStorage.setItem("airView", v); } catch (e) {}
  document.querySelectorAll(".air-tab").forEach((b) => b.classList.toggle("active", b.dataset.air === v));
  document.getElementById("airLiveBox").hidden = v !== "live";
  document.getElementById("airSummaryBox").hidden = v !== "summary";
  if (v === "live") {
    const f = document.getElementById("airLiveFrame");
    if (!f.src) f.src = AIR_LIVE_URL; // 처음 볼 때만 불러온다
  } else {
    setTimeout(() => shipsMapInstance && shipsMapInstance.invalidateSize(), 50);
    loadPlanes();
  }
}

/* ---------- 요약 지도: 브라우저에서 adsb.lol 실시간 조회 → 실패하면 planes.json ---------- */
const AIR_LIVE_POINTS = [ // 반경 250해리(약 460km) 원 여러 개로 중동을 덮는다
  [33.3, 44.4], [30.0, 47.7], [36.3, 40.0], [26.0, 50.5], [25.0, 45.0], [32.0, 36.5], [24.5, 55.0], [35.5, 51.5],
];

async function fetchLivePlanes() {
  const results = await Promise.allSettled(AIR_LIVE_POINTS.map(([lat, lon]) =>
    fetch(`https://api.adsb.lol/v2/lat/${lat}/lon/${lon}/dist/250`, { cache: "no-store" }).then((r) => {
      if (!r.ok) throw new Error("응답 " + r.status);
      return r.json();
    })));
  const ok = results.filter((r) => r.status === "fulfilled");
  if (!ok.length) throw new Error("adsb.lol 실시간 조회 실패");
  const map = new Map();
  ok.forEach((r) => (r.value.ac || []).forEach((a) => {
    if (a.lat == null || a.lon == null || a.alt_baro === "ground") return;
    if ((a.seen_pos || 0) > 60) return;
    const id = (a.hex || "").replace("~", "").toLowerCase();
    if (!id || map.has(id)) return;
    map.set(id, {
      icao24: id,
      callsign: (a.flight || "").trim() || a.r || id,
      type: a.t || "",
      lat: a.lat, lon: a.lon,
      altitude: typeof a.alt_baro === "number" ? a.alt_baro * 0.3048 : null,
      speed: typeof a.gs === "number" ? a.gs * 0.514444 : null,
      heading: a.track != null ? a.track : a.true_heading,
      source: "adsb.lol 실시간",
    });
  }));
  // 응답은 왔는데 비행기가 하나도 없으면(차단·점검 등) 실시간이 아닌 것으로 보고 저장 데이터로 넘어간다
  if (!map.size) throw new Error("adsb.lol 응답에 항공기 0대");
  return { planes: [...map.values()], generatedAt: new Date().toISOString(), live: true };
}

async function loadPlanes() {
  let data = null;
  try {
    data = await fetchLivePlanes();
  } catch (err) {
    console.warn(err.message, "→ 저장된 planes.json 사용");
    try {
      const res = await fetch("planes.json", { cache: "no-store" });
      if (!res.ok) throw new Error("planes.json 로드 실패");
      data = await res.json();
    } catch (e) {
      console.error(e);
    }
  }
  if (data) renderPlanes(data);
  // 요약 지도를 보고 있는 동안만 1분마다 새로고침
  clearTimeout(airLiveTimer);
  airLiveTimer = setTimeout(function check() {
    const onTab = document.getElementById("view-ships")?.classList.contains("active");
    if (onTab && airView === "summary" && document.visibilityState === "visible") loadPlanes();
    else airLiveTimer = setTimeout(check, 60 * 1000); // 안 보고 있으면 불러오지 않고 1분 뒤 다시 확인
  }, 60 * 1000);
}

function renderPlanes(data) {
  if (!planesMarkerLayer) return;
  planesMarkerLayer.clearLayers();

  const planes = data.planes || [];
  planes.forEach(p => {
    const heading = p.heading || 0;
    const icon = L.divIcon({
      className: "plane-icon-wrap",
      html: `<div class="plane-icon" style="transform: rotate(${heading}deg);">✈</div>`,
      iconSize: [18, 18],
      iconAnchor: [9, 9],
    });
    const marker = L.marker([p.lat, p.lon], { icon }).addTo(planesMarkerLayer);

    const alt = (p.altitude !== undefined && p.altitude !== null) ? `${Math.round(p.altitude)} m` : "–";
    const speed = (p.speed !== undefined && p.speed !== null) ? `${(p.speed * 3.6).toFixed(0)} km/h` : "–";
    marker.bindPopup(`
      <b>${escapeHtml(p.callsign || p.icao24)}</b><br>
      ${p.type ? `기종: ${escapeHtml(p.type)}<br>` : ""}${p.originCountry ? `국가: ${escapeHtml(p.originCountry)}<br>` : ""}
      고도: ${escapeHtml(alt)} · 속도: ${escapeHtml(speed)}${p.source ? `<br><span style="opacity:.6">출처: ${escapeHtml(p.source)}</span>` : ""}
    `);
  });

  // 상단 안내문에 항공기 수도 같이 표기
  const meta = document.getElementById("shipsMeta");
  if (meta) {
    const genText = data.generatedAt
      ? " · 마지막 수집: " + new Intl.DateTimeFormat("ko-KR", { timeZone: TIMEZONE, month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(data.generatedAt)) + " (바그다드)"
      : "";
    meta.textContent = data.live
      ? `항공기 ${planes.length}대 · 실시간 (adsb.lol) · ${new Intl.DateTimeFormat("ko-KR", { timeZone: TIMEZONE, hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(new Date())} (바그다드) 기준, 1분마다 갱신`
      : `항공기 ${planes.length}대 표시 중${genText} · 실시간 연결이 안 돼 저장된 데이터를 표시합니다`;
  }
}

function shipsUpdateCombinedMeta() {
  const meta = document.getElementById("shipsMeta");
  if (!meta) return;
  const shipCount = meta.dataset.shipCount || "–";
  const planeCount = meta.dataset.planeCount || "–";
  meta.textContent = `선박 ${shipCount}척 · 항공기 ${planeCount}대 표시 중`;
}

async function loadShips() {
  const meta = document.getElementById("shipsMeta");
  try {
    const res = await fetch("ships.json", { cache: "no-store" });
    if (!res.ok) throw new Error("ships.json 로드 실패");
    const data = await res.json();
    renderShips(data);
  } catch (err) {
    console.error(err);
    if (meta) meta.textContent = "선박 데이터를 불러올 수 없습니다.";
  }
}

function renderShips(data) {
  const meta = document.getElementById("shipsMeta");
  if (!shipsMarkerLayer) return;

  shipsMarkerLayer.clearLayers();

  const ships = data.ships || [];
  ships.forEach(s => {
    const marker = L.circleMarker([s.lat, s.lon], {
      radius: 6,
      color: "#35d0c0",
      fillColor: "#35d0c0",
      fillOpacity: 0.8,
      weight: 1.5,
    }).addTo(shipsMarkerLayer);

    const name = s.name && s.name.trim() ? s.name.trim() : `MMSI ${s.mmsi}`;
    const speed = (s.speed !== undefined && s.speed !== null) ? `${s.speed.toFixed(1)} knots` : "–";
    marker.bindPopup(`
      <b>${escapeHtml(name)}</b><br>
      MMSI: ${escapeHtml(String(s.mmsi))}<br>
      속도: ${escapeHtml(speed)}<br>
      갱신: ${escapeHtml(s.updatedAt || "–")}
    `);
  });

  if (meta) {
    meta.dataset.shipCount = ships.length;
    shipsUpdateCombinedMeta();
    const genText = data.generatedAt
      ? " · 마지막 수집: " + new Intl.DateTimeFormat("ko-KR", { timeZone: TIMEZONE, month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(data.generatedAt))
      : "";
    meta.textContent += genText;
  }
}

document.querySelectorAll(".tab-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    if (btn.dataset.view === "view-ships") {
      initShipsMap();
    }
  });
});


/* 선박 지도(VesselFinder)는 숨겨진 탭 안에서 처음 만들어지면 크기를 0으로
   잡는 경우가 있어서, 탭을 처음 열 때 한 번만 새로 불러와 크기를 맞춘다 */
let vesselFinderRefreshed = false;
function refreshVesselFinderOnce() {
  if (vesselFinderRefreshed) return;
  const frame = document.querySelector("#vesselFinderBox iframe");
  if (!frame) return;
  vesselFinderRefreshed = true;
  const src = frame.src;
  frame.src = "about:blank";
  setTimeout(() => { frame.src = src; }, 50);
}


/* ==========================================================
   이라크 화재 현황 (NASA FIRMS 위성 감지 · fires.json)
   배경 지도는 한글 지명을 쓰기 위해 타일 대신 iraq-map.json
   (Natural Earth 주 경계·주변국·강)을 직접 그린다.
   ========================================================== */

let fireMapInstance = null;
let fireLayer = null;

function fireFmtTime(iso) {
  if (!iso) return "–";
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: TIMEZONE, month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
  }).format(new Date(iso));
}

function fireLabelIcon(text, cls) {
  return L.divIcon({
    className: "map-label-wrap",
    html: `<span class="${cls}">${escapeHtml(text)}</span>`,
    iconSize: [0, 0],
  });
}

async function initFireMap() {
  if (fireMapInstance) {
    setTimeout(() => fireMapInstance.invalidateSize(), 100);
    loadFires();
    return;
  }

  fireMapInstance = L.map("fireMap", {
    zoomSnap: 0.25,
    minZoom: 5,
    maxZoom: 11,
    attributionControl: true,
  });
  fireMapInstance.attributionControl.setPrefix(false);
  fireMapInstance.attributionControl.addAttribution("지도: Natural Earth · 화재: NASA FIRMS");
  fireMapInstance.fitBounds([[29.0, 38.8], [37.4, 48.6]]);
  fireMapInstance.setMaxBounds([[25.0, 33.0], [42.0, 55.0]]);

  // 라벨은 화재 점보다 위, 경계선은 화재 점보다 아래에 오도록 레이어 순서를 나눈다
  fireMapInstance.createPane("firePane").style.zIndex = 450;
  fireMapInstance.createPane("labelPane").style.zIndex = 500;
  fireMapInstance.getPane("labelPane").style.pointerEvents = "none";

  try {
    const res = await fetch("iraq-map.json", { cache: "force-cache" });
    if (!res.ok) throw new Error("iraq-map.json 로드 실패");
    const geo = await res.json();

    L.geoJSON({ type: "FeatureCollection", features: geo.countries || [] }, {
      style: { stroke: false, fillColor: "#1b232d", fillOpacity: 1 },
      interactive: false,
    }).addTo(fireMapInstance);

    L.geoJSON({ type: "FeatureCollection", features: geo.borders || [] }, {
      style: { color: "#4a5563", weight: 1 },
      interactive: false,
    }).addTo(fireMapInstance);

    L.geoJSON({ type: "FeatureCollection", features: geo.governorates || [] }, {
      style: { color: "#6b7a8c", weight: 1.2, fillColor: "#26313d", fillOpacity: 1 },
      interactive: false,
    }).addTo(fireMapInstance);

    L.geoJSON({ type: "FeatureCollection", features: geo.lakes || [] }, {
      style: { color: "#2c5d7c", weight: 1, fillColor: "#1d4a66", fillOpacity: 1 },
      interactive: false,
    }).addTo(fireMapInstance);

    L.geoJSON({ type: "FeatureCollection", features: geo.rivers || [] }, {
      style: { color: "#3a8fc4", weight: 1.6, opacity: 0.85 },
      interactive: false,
    }).addTo(fireMapInstance);

    (geo.governorates || []).forEach((f) => {
      const p = f.properties;
      L.marker([p.labelLat, p.labelLon], { icon: fireLabelIcon(p.ko, "gov-label"), pane: "labelPane", interactive: false })
        .addTo(fireMapInstance);
    });
    (geo.countries || []).forEach((f) => {
      const p = f.properties;
      L.marker([p.labelLat, p.labelLon], { icon: fireLabelIcon(p.ko, "country-label"), pane: "labelPane", interactive: false })
        .addTo(fireMapInstance);
    });
    [
      { t: "티그리스강", lat: 34.75, lon: 43.35 },
      { t: "유프라테스강", lat: 34.55, lon: 41.75 },
      { t: "페르시아만", lat: 29.2, lon: 49.4 },
    ].forEach((w) => {
      L.marker([w.lat, w.lon], { icon: fireLabelIcon(w.t, "water-label"), pane: "labelPane", interactive: false })
        .addTo(fireMapInstance);
    });
  } catch (err) {
    console.error(err);
  }

  // 비스마야 현장 + 경보 반경 10km
  L.circle([BISMAYAH_LAT, BISMAYAH_LON], {
    radius: FIRE_ALERT_KM * 1000, color: "#35d0c0", weight: 1.5, dashArray: "6 6", fill: true, fillOpacity: 0.05, interactive: false,
  }).addTo(fireMapInstance);
  L.marker([BISMAYAH_LAT, BISMAYAH_LON], {
    icon: L.divIcon({ className: "map-label-wrap", html: '<span class="site-star">★</span>', iconSize: [0, 0] }),
    pane: "labelPane",
    interactive: false,
  }).addTo(fireMapInstance);
  L.marker([BISMAYAH_LAT, BISMAYAH_LON], {
    icon: fireLabelIcon("비스마야 현장", "site-label"), pane: "labelPane", interactive: false,
  }).addTo(fireMapInstance);

  fireLayer = L.layerGroup().addTo(fireMapInstance);
  setTimeout(() => fireMapInstance.invalidateSize(), 100);
  loadFires();
}

const FIRE_ALERT_KM = 10;   // 화재 경보 반경 (현장 기준)
async function loadFires() {
  const meta = document.getElementById("fireMeta");
  const alertBox = document.getElementById("fireAlert");
  try {
    const res = await fetch("fires.json", { cache: "no-store" });
    if (!res.ok) throw new Error("fires.json 로드 실패");
    const data = await res.json();
    renderFires(data);
  } catch (err) {
    console.error(err);
    if (meta) meta.textContent = "화재 데이터를 불러올 수 없습니다.";
    if (alertBox) { alertBox.className = "fire-alert"; alertBox.textContent = "화재 데이터를 불러올 수 없습니다."; }
  }
}

function renderFires(data) {
  const meta = document.getElementById("fireMeta");
  const alertBox = document.getElementById("fireAlert");

  if (!data.generatedAt) {
    if (meta) meta.textContent = "아직 수집된 데이터가 없습니다. (FIRMS_MAP_KEY 등록 후 Actions에서 첫 수집이 필요합니다)";
    if (alertBox) { alertBox.className = "fire-alert"; alertBox.textContent = "화재 데이터 수집 대기 중"; }
    return;
  }

  if (fireLayer) {
    fireLayer.clearLayers();
    const fires = (data.fires || []).slice().sort((a, b) => (a.persistent === b.persistent ? 0 : a.persistent ? -1 : 1));
    fires.forEach((f) => {
      const recent = f.hoursAgo <= 24;
      let color, opacity, radius;
      if (f.persistent) {
        color = "#8a94a3"; opacity = 0.45; radius = 3;
      } else {
        color = recent ? "#ff4d4f" : "#f2a93b";
        opacity = recent ? 0.9 : 0.7;
        radius = Math.max(4, Math.min(12, 3 + Math.sqrt(f.frp || 0)));
      }
      const m = L.circleMarker([f.lat, f.lon], {
        pane: "firePane", radius, color, weight: 1, fillColor: color, fillOpacity: opacity, opacity: Math.min(1, opacity + 0.1),
      }).addTo(fireLayer);
      const kind = f.persistent ? "상시 열원 (가스 플레어 추정)" : recent ? "신규 화재 (24시간 이내)" : "신규 화재 (24~48시간)";
      m.bindPopup(`
        <b>${escapeHtml(kind)}</b><br>
        감지: ${escapeHtml(fireFmtTime(f.time))} (바그다드) · 약 ${escapeHtml(String(Math.round(f.hoursAgo)))}시간 전<br>
        강도(FRP): ${escapeHtml(String(f.frp))} MW<br>
        현장까지: ${escapeHtml(String(f.distanceKm))} km<br>
        <span style="opacity:.6">${escapeHtml(f.sensor)} 위성 감지 · 신뢰도 ${escapeHtml(String(f.confidence || "–"))}</span>
      `);
    });
  }

  if (meta) {
    meta.textContent = `최근 48시간 신규 화재 ${data.newCount ?? 0}건 · 상시 열원 ${data.persistentCount ?? 0}건 · 마지막 수집: ${fireFmtTime(data.generatedAt)} (바그다드)`;
  }

  if (alertBox) {
    // 경보는 현장 반경 10km 안만 (수집 파일의 반경과 상관없이 여기서 다시 거른다)
    const nearList = (data.fires || []).filter((f) => !f.persistent && f.hoursAgo <= 24 && f.distanceKm <= FIRE_ALERT_KM)
      .sort((a, b) => a.distanceKm - b.distanceKm);
    const near = { count: nearList.length, closest: nearList, radiusKm: FIRE_ALERT_KM };
    if (near.count > 0) {
      const c = near.closest[0];
      alertBox.className = "fire-alert fire-alert-warn";
      alertBox.textContent = `⚠ 현장 반경 ${near.radiusKm}km 안에서 최근 24시간 신규 화재 ${near.count}건 감지 · 가장 가까운 지점 약 ${c.distanceKm}km (${fireFmtTime(c.time)})`;
    } else {
      alertBox.className = "fire-alert fire-alert-ok";
      alertBox.textContent = `현장 반경 ${near.radiusKm}km 안에서 최근 24시간 신규 화재 감지 없음`;
    }
  }
}

document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    if (btn.dataset.view === "view-fires") initFireMap();
  });
});
setInterval(() => { if (fireMapInstance) loadFires(); }, 30 * 60 * 1000); // 열어 둔 화면도 30분마다 새로고침


/* ==========================================================
   해외 현장 지도 (overseas-projects.json)
   회사 로고는 담당자가 assets 폴더에 넣은 이미지를 쓰고,
   없으면 회사 약칭을 색 배지로 보여 준다.
   ========================================================== */

let globalMapInstance = null;
let globalMarkers = [];      // { marker, project, company }
let globalCompanies = {};
let globalActiveCompany = "all";

const GLOBAL_STATUS_COLOR = { "공사중": "#35d0c0", "수주": "#f2a93b", "준공": "#8a94a3" };
// 지도용 회사 색: 회사 고유색은 파란색이 대부분이라 지도에서 구분이 안 된다 → 서로 확실히 다른 색으로
const GLOBAL_PALETTE = { hanwha: "#f37321", hdec: "#2f6fd6", samsungcnt: "#14a38b", samsungea: "#8b5cf6", daewoo: "#e5487a",
  dlenc: "#c99a06", doosan: "#0ea5e9", kolon: "#d6001c", dongbu: "#65a30d", hj: "#8b5e3c", shi: "#64748b" };
const GLOBAL_EXTRA = ["#db2777", "#0891b2", "#a16207", "#4d7c0f", "#7c3aed", "#be123c"];
let globalClusterLayer = null;

function globalBadgeHtml(company, size) {
  const s = size || 34;
  if (company.logo) {
    // 로고는 가로로 긴 경우가 많아서 둥근 사각형 배지에 넣는다
    return `<span class="gbadge gbadge-logo" style="width:${Math.round(s * 1.9)}px;height:${s}px;border-color:${escapeHtml(company.color || "#35d0c0")}">
      <img src="${escapeHtml(company.logo)}" alt="${escapeHtml(company.name)}"></span>`;
  }
  const label = company.short || (company.name || "?").slice(0, 2);
  return `<span class="gbadge gbadge-text" style="width:${s}px;height:${s}px;background:${escapeHtml(company.color || "#35d0c0")};font-size:${label.length > 2 ? 10 : 12}px">${escapeHtml(label)}</span>`;
}

async function initGlobalMap() {
  if (globalMapInstance) {
    setTimeout(() => globalMapInstance.invalidateSize(), 100);
    return;
  }
  globalMapInstance = L.map("globalMap", { zoomSnap: 0.5, minZoom: 1.5, maxZoom: 9, worldCopyJump: true });
  globalMapInstance.attributionControl.setPrefix(false);
  globalMapInstance.attributionControl.addAttribution("지도: Natural Earth");
  globalMapInstance.setView([25, 40], 2);
  globalMapInstance.createPane("labelPane").style.zIndex = 450;
  globalMapInstance.getPane("labelPane").style.pointerEvents = "none";

  let data;
  try {
    const res = await fetch("overseas-projects.json", { cache: "no-store" });
    if (!res.ok) throw new Error("overseas-projects.json 로드 실패");
    data = await res.json();
  } catch (err) {
    console.error(err);
    document.getElementById("globalMeta").textContent = "현장 데이터를 불러올 수 없습니다.";
    return;
  }

  globalCompanies = {};
  (data.companies || []).forEach((c, i) => { globalCompanies[c.id] = Object.assign({}, c, { color: GLOBAL_PALETTE[c.id] || GLOBAL_EXTRA[i % GLOBAL_EXTRA.length] }); });

  // 로고를 따로 지정하지 않은 회사는 assets/logos/회사id.png(.jpg/.svg) 파일이 있으면 자동으로 쓴다
  // 예: 현대건설 → assets/logos/hdec.png, 삼성물산 → assets/logos/samsungcnt.png
  await Promise.all(Object.values(globalCompanies).map(async (c) => {
    if (c.logo) return;
    for (const ext of ["png", "jpg", "svg"]) {
      try {
        const r = await fetch(`assets/logos/${c.id}.${ext}`, { method: "HEAD", cache: "no-store" });
        if (r.ok) { c.logo = `assets/logos/${c.id}.${ext}`; return; }
      } catch (e) { /* 파일 없음 */ }
    }
  }));
  // 준공된 현장은 빼고, 수주·공사중 현장만 보여 준다
  const projects = (data.projects || []).filter((p) => globalCompanies[p.company] && typeof p.lat === "number" && typeof p.lon === "number"
    && p.status !== "준공");
  const activeCountries = new Set(projects.map((p) => p.country));

  // 배경 세계 지도 (현장이 있는 나라는 색을 입힌다)
  try {
    const res = await fetch("world-map.json", { cache: "force-cache" });
    const world = await res.json();
    L.geoJSON(world, {
      style: (f) => activeCountries.has(f.properties.ko)
        ? { color: "#4f6b7a", weight: 0.8, fillColor: "#1f4a55", fillOpacity: 1 }
        : { color: "#3a4452", weight: 0.6, fillColor: "#1b232d", fillOpacity: 1 },
      interactive: false,
    }).addTo(globalMapInstance);
    world.features.forEach((f) => {
      if (!activeCountries.has(f.properties.ko)) return;
      L.marker([f.properties.labelLat, f.properties.labelLon], {
        icon: L.divIcon({ className: "map-label-wrap", html: `<span class="gcountry-label">${escapeHtml(f.properties.ko)}</span>`, iconSize: [0, 0] }),
        pane: "labelPane", interactive: false,
      }).addTo(globalMapInstance);
    });
  } catch (err) {
    console.error(err);
  }

  // 같은 자리에 겹치는 현장은 조금씩 비켜서 놓는다
  const seen = {};
  globalMarkers = projects.map((p) => {
    const c = globalCompanies[p.company];
    const key = `${p.lat.toFixed(1)},${p.lon.toFixed(1)}`;
    const n = seen[key] = (seen[key] || 0) + 1;
    // 같은 나라 중앙에 여러 현장이 몰리면 해바라기 씨앗 모양(나선)으로 퍼뜨린다
    let dLat = 0, dLon = 0;
    if (n > 1) {
      const angle = (n - 1) * 2.39996; // 황금각(라디안)
      const r = 1.1 * Math.sqrt(n - 1);
      dLat = r * Math.sin(angle) * 0.7;
      dLon = r * Math.cos(angle);
    }
    const marker = L.marker([p.lat + dLat, p.lon + dLon], {
      icon: L.divIcon({
        className: "gdot-wrap",
        html: `<span class="gdot${p.status === "수주" ? " won" : ""}" style="--c:${c.color}"></span>`,
        iconSize: [16, 16], iconAnchor: [8, 8],
      }),
      riseOnHover: true,
    });
    marker.bindTooltip(`<b style="color:${c.color}">●</b> <b>${escapeHtml(c.name)}</b><br>${escapeHtml(p.name)}<br><span style="opacity:.75">${escapeHtml(p.country || "")} · ${escapeHtml(p.status || "")}</span>`, { direction: "top", offset: [0, -8], className: "gtooltip" });
    marker.bindPopup(`
      <div class="gpopup">
        <div class="gpopup-head">${globalBadgeHtml(c, 40)}<div><b>${escapeHtml(c.name)}</b><br><span>${escapeHtml(p.name)}</span></div></div>
        국가: ${escapeHtml(p.country || "–")}${p.city ? " · " + escapeHtml(p.city) : ""}<br>
        공종: ${escapeHtml(p.type || "–")} · 상태: <b style="color:${GLOBAL_STATUS_COLOR[p.status] || "inherit"}">${escapeHtml(p.status || "–")}</b><br>
        ${p.amount ? `금액: ${escapeHtml(p.amount)}<br>` : ""}${p.period ? `기간: ${escapeHtml(p.period)}<br>` : ""}<!--prog-->${p.note ? `<span style="opacity:.65">${escapeHtml(p.note)}</span><br>` : ""}
        ${p.link ? `<a href="${escapeHtml(p.link)}" target="_blank" rel="noopener">${p.auto ? "DART 공시 원문 보기 ↗" : "관련 자료 보기 ↗"}</a>` : ""}
      </div>`);
    return { marker, project: p, company: c };
  });

  // 공정률 (DART 정기보고서 진행률, 있는 현장만)
  try {
    const r = await fetch("dart-progress.json", { cache: "no-store" });
    if (r.ok) globalProgress = (await r.json()).matches || {};
  } catch (e) { /* 아직 없음 */ }
  globalMarkers.forEach((m) => { const pr = globalProgressBar(m.project, true); if (pr) m.marker.setPopupContent(m.marker.getPopup().getContent().replace("<!--prog-->", pr)); });

  globalClusterLayer = L.layerGroup().addTo(globalMapInstance);
  globalMapInstance.on("zoomend", globalRefresh);
  globalRefresh();
  renderGlobalFilter(projects);
  renderGlobalList();
  renderGlobalLegend();
  const countries = new Set(projects.map((p) => p.country)).size;
  const companyCount = new Set(projects.map((p) => p.company)).size;
  document.getElementById("globalMeta").textContent =
    `${companyCount}개사 · ${countries}개국 · 현장 ${projects.length}곳${data.updatedAt ? " · 자료 기준일 " + data.updatedAt : ""}${data.autoSource ? " · 자동 수집: " + data.autoSource : ""}`;
  setTimeout(() => globalMapInstance.invalidateSize(), 100);
}

// 기간 경과율(계약기간 중 오늘까지 지난 비율)과 공정률(DART 공시 진행률)을 한 막대에
let globalProgress = {};
function globalElapsed(p) {
  const m = String(p.period || "").match(/(\d{4}-\d{2}-\d{2})\s*~\s*(\d{4}-\d{2}-\d{2})/);
  if (!m) return null;
  const a = Date.parse(m[1]), b = Date.parse(m[2]), now = Date.now();
  if (!(b > a)) return null;
  return Math.max(0, Math.min(100, Math.round(((now - a) / (b - a)) * 100)));
}
function globalProgressBar(p, popup) {
  const el = globalElapsed(p);
  const pr = globalProgress[p.name];
  if (el == null && !pr) return "";
  const asOf = pr && pr.asOf ? pr.asOf.replace(/^20(\d{2})-0?(\d+)$/, "$1.$2") : "";
  // 기간 경과율과 공정률을 나란히 (같은 길이 막대 두 줄) – 공정이 기간보다 뒤처지면 주황색
  const rate = pr ? Math.round(pr.rate * 10) / 10 : null;
  const behind = el != null && rate != null && rate + 10 < el;
  const line = (label, v, cls, extra, tip) => `<span class="gp-row" title="${tip}"><span class="gp-l">${label}</span>` +
    `<span class="gprog"><i class="${cls}" style="width:${Math.min(100, v)}%"></i></span><span class="gp-v">${v}%${extra}</span></span>`;
  // 계약이 여러 개로 나뉜 현장(예: 비스마야 주택 / 인프라)은 공정 막대를 계약별로 그린다
  const parts = pr && Array.isArray(pr.parts) && pr.parts.length > 1 ? pr.parts : null;
  const partRows = parts ? parts.map((x) => {
    const v = Math.round(x.rate * 10) / 10;
    const pe = globalElapsed({ period: `${x.contractDate} ~ ${x.due}` });
    const late = pe != null && v + 10 < pe;
    return line(escapeHtml(x.label), v, "gprog-pr" + (late ? " behind" : ""), `<small> ${asOf}</small>`,
      `${escapeHtml(x.contract)} 공정률 ${v}% (DART ${asOf} 기준${pe != null ? ` · 이 계약 기간 ${pe}% 경과` : ""})`);
  }).join("") : "";
  const rows = (el != null ? line("기간", el, "gprog-el", "", `계약기간 ${el}% 경과`) : "") +
    (parts ? partRows : pr ? line("공정", rate, "gprog-pr" + (behind ? " behind" : ""), `<small> ${asOf}</small>`, `공정률 ${rate}% (DART ${asOf} 기준)`) : "");
  return `<span class="gp-pair${popup ? " pop" : ""}${parts ? " multi" : ""}">${rows}</span>`;
}

function renderGlobalFilter(projects) {
  const box = document.getElementById("globalFilter");
  const counts = {};
  projects.forEach((p) => { counts[p.company] = (counts[p.company] || 0) + 1; });
  const chips = [`<button type="button" class="gchip active" data-company="all">전체 <span>${projects.length}</span></button>`];
  Object.keys(counts).forEach((id) => {
    const c = globalCompanies[id];
    chips.push(`<button type="button" class="gchip" data-company="${escapeHtml(id)}">${globalBadgeHtml(c, 18)}${escapeHtml(c.name)} <span>${counts[id]}</span></button>`);
  });
  box.innerHTML = chips.join("");
  box.querySelectorAll(".gchip").forEach((btn) => {
    btn.addEventListener("click", () => {
      globalActiveCompany = btn.dataset.company;
      box.querySelectorAll(".gchip").forEach((b) => b.classList.toggle("active", b === btn));
      applyGlobalFilter();
    });
  });
}

// 지도 다시 그리기: 화면에서 서로 가까운(36px 안) 현장은 하나의 원(회사 비율 원그래프 + 현장 수)으로 묶고,
// 떨어져 있는 현장은 점으로 보여 준다. 확대하면 묶음이 저절로 풀린다
function globalRefresh() {
  if (!globalMapInstance || !globalClusterLayer) return;
  const map = globalMapInstance;
  const shown = globalMarkers.filter((m) => globalActiveCompany === "all" || m.project.company === globalActiveCompany);
  globalClusterLayer.clearLayers();
  globalMarkers.forEach((m) => m.marker.remove());
  const R = 36, groups = [];
  shown.forEach((m) => {
    const pt = map.latLngToLayerPoint(m.marker.getLatLng());
    const g = groups.find((x) => x.pt.distanceTo(pt) < R);
    if (g) { g.list.push(m); g.pt = L.point((g.pt.x * (g.list.length - 1) + pt.x) / g.list.length, (g.pt.y * (g.list.length - 1) + pt.y) / g.list.length); }
    else groups.push({ pt, list: [m] });
  });
  groups.forEach((g) => {
    if (g.list.length === 1) { g.list[0].marker.addTo(map); return; }
    const by = {}; g.list.forEach((m) => { by[m.company.id] = (by[m.company.id] || 0) + 1; });
    const ids = Object.keys(by).sort((a, b) => by[b] - by[a]);
    let acc = 0;
    const pie = ids.map((id) => { const a0 = acc; acc += by[id] / g.list.length * 360; return `${globalCompanies[id].color} ${a0}deg ${acc}deg`; }).join(",");
    const size = Math.round(26 + 6 * Math.sqrt(g.list.length));
    const countries = [...new Set(g.list.map((m) => m.project.country).filter(Boolean))];
    const mk = L.marker(map.layerPointToLatLng(g.pt), {
      icon: L.divIcon({ className: "gclu-wrap", html: `<div class="gclu" style="width:${size}px;height:${size}px;background:conic-gradient(${pie})"><b>${g.list.length}</b></div>`, iconSize: [size, size], iconAnchor: [size / 2, size / 2] }),
      riseOnHover: true,
    }).addTo(globalClusterLayer);
    mk.bindTooltip(`<b>${escapeHtml(countries.slice(0, 4).join(" · "))}${countries.length > 4 ? " 외" : ""}</b> · 현장 ${g.list.length}곳<br>` +
      ids.map((id) => `<span style="color:${globalCompanies[id].color}">●</span> ${escapeHtml(globalCompanies[id].name)} ${by[id]}`).join("<br>") + `<br><span style="opacity:.7">누르면 확대</span>`,
      { direction: "top", offset: [0, -size / 2], className: "gtooltip" });
    mk.on("click", () => {
      const b = L.latLngBounds(g.list.map((m) => m.marker.getLatLng()));
      map.fitBounds(b.pad(0.5), { maxZoom: Math.max(map.getZoom() + 2, 5) });
    });
  });
}
// 지도 아래 회사 색 범례
function renderGlobalLegend() {
  const box = document.getElementById("globalLegend"); if (!box) return;
  const ids = [...new Set(globalMarkers.map((m) => m.company.id))];
  box.innerHTML = ids.map((id) => `<span><i style="background:${globalCompanies[id].color}"></i>${escapeHtml(globalCompanies[id].name)}</span>`).join("") +
    `<span class="gl-note"><i class="won"></i>테두리 점선 = 수주(착공 전) · 숫자 원 = 가까이 모인 현장 수 (누르면 확대)</span>`;
}

function applyGlobalFilter() {
  const visible = [];
  globalMarkers.forEach((m) => {
    const show = globalActiveCompany === "all" || m.project.company === globalActiveCompany;
    if (show) visible.push(m.marker.getLatLng());
  });
  globalRefresh();
  if (globalActiveCompany !== "all" && visible.length) {
    globalMapInstance.fitBounds(L.latLngBounds(visible).pad(0.5), { maxZoom: 5 });
  } else if (globalActiveCompany === "all") {
    globalMapInstance.setView([25, 40], 2);
  }
  renderGlobalList();
}

function renderGlobalList() {
  const tbody = document.getElementById("globalList");
  const rows = globalMarkers.filter((m) => globalActiveCompany === "all" || m.project.company === globalActiveCompany);
  if (!rows.length) {
    tbody.innerHTML = `<tr><td colspan="7" class="global-empty">등록된 현장이 없습니다</td></tr>`;
    return;
  }
  tbody.innerHTML = rows.map((m, i) => {
    const p = m.project;
    return `<tr data-idx="${globalMarkers.indexOf(m)}">
      <td><span class="glist-company">${globalBadgeHtml(m.company, 22)}${escapeHtml(m.company.name)}</span></td>
      <td>${escapeHtml(p.name)}</td>
      <td>${escapeHtml(p.country || "–")}</td>
      <td>${escapeHtml(p.type || "–")}</td>
      <td><span class="gstatus" style="color:${GLOBAL_STATUS_COLOR[p.status] || "inherit"}">${escapeHtml(p.status || "–")}</span></td>
      <td>${escapeHtml(p.amount || "–")}</td>
      <td class="gprog-cell">${globalProgressBar(p, false) || "–"}</td>
    </tr>`;
  }).join("");
  tbody.querySelectorAll("tr[data-idx]").forEach((tr) => {
    tr.addEventListener("click", () => {
      const m = globalMarkers[Number(tr.dataset.idx)];
      globalMapInstance.flyTo(m.marker.getLatLng(), 5, { duration: 0.8 });
      setTimeout(() => m.marker.openPopup(), 850);
      document.getElementById("globalMap").scrollIntoView({ behavior: "smooth", block: "center" });
    });
  });
}

document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    if (btn.dataset.view === "view-global") initGlobalMap();
  });
});


/* ==========================================================
   전국 중대재해 현황 (serious-accidents.json)
   왼쪽: 자동으로 넘어가는 통계 슬라이드 / 오른쪽: 발생유형별 카드
   ========================================================== */

const SA_COLORS = { construction: "#f2a93b", manufacturing: "#4fb4ff", etc: "#5fd68f" };
let saSlideIdx = 0, saTimer = null, saPaused = false, saSideIdx = 0, saSideTimer = null, saLoaded = false;

function saYoyHtml(v) {
  if (v === null || v === undefined || v === "") return "";
  const n = Number(v);
  const cls = n > 0 ? "sa-up" : n < 0 ? "sa-down" : "";
  return `<span class="sa-yoy ${cls}">${n > 0 ? "▲" : n < 0 ? "▼" : "–"} ${Math.abs(n).toFixed(1)}%</span>`;
}

function saBars(groups, color, total) {
  const max = Math.max(1, ...groups.map((g) => g[1]));
  return `<div class="sa-bars">
    <div class="sa-bar-row sa-bar-total"><span class="sa-bar-label">총계</span>
      <span class="sa-bar-track"><span class="sa-bar" style="width:100%;background:var(--danger)"></span></span><b>${total}</b></div>
    ${groups.map((g) => `
      <div class="sa-bar-row"><span class="sa-bar-label">${escapeHtml(g[0])}</span>
        <span class="sa-bar-track"><span class="sa-bar" style="width:${(g[1] / Math.max(total, max)) * 100}%;background:${color}"></span></span><b>${g[1]}</b></div>`).join("")}
  </div>`;
}

function buildSaSlides(d) {
  const inds = (d.byIndustry || []).filter((x) => x && x.total != null);
  const total = inds.reduce((a, x) => a + Number(x.total || 0), 0);
  const slides = [];

  if (inds.length) {
    slides.push({
      title: "업종별 사고사망자",
      html: `<div class="sa-s1">
        <div class="sa-big"><span>${escapeHtml(d.period || "")} 사고사망자</span><b>${total}<small>명</small></b>${saYoyHtml(d.totalYoy)}</div>
        <div class="sa-ind-tiles">${inds.map((x) => `
          <div class="sa-ind" style="--c:${SA_COLORS[x.key] || "#35d0c0"}">
            <div class="sa-ind-name">${escapeHtml(x.name)}</div>
            <div class="sa-ind-num">${x.total}<small>명</small></div>
            <div class="sa-ind-share"><span style="width:${total ? (x.total / total) * 100 : 0}%"></span></div>
            <div class="sa-ind-foot">전체의 ${total ? ((x.total / total) * 100).toFixed(1) : 0}% ${saYoyHtml(x.yoy)}</div>
          </div>`).join("")}</div>
      </div>`,
    });

    slides.push({
      title: "업종·규모별",
      html: `<div class="sa-s2">${inds.map((x) => `
        <div class="sa-chart">
          <div class="sa-chart-title" style="--c:${SA_COLORS[x.key] || "#35d0c0"}"><b>${escapeHtml(x.name)}</b>(${escapeHtml(x.basis || "")})</div>
          ${saBars(x.groups || [], SA_COLORS[x.key] || "#35d0c0", x.total)}
        </div>`).join("")}</div>`,
    });
  }

  // 3. 업종·재해유형별
  const withTypes = inds.filter((x) => Array.isArray(x.types) && x.types.length);
  if (withTypes.length) {
    slides.push({
      title: "업종·재해유형별",
      html: `<div class="sa-s5">${withTypes.map((x) => `
        <div class="sa-tcard" style="--c:${SA_COLORS[x.key] || "#35d0c0"}">
          <div class="sa-tcard-head"><span>${escapeHtml(x.name)}</span><b>${x.total}<small>명</small></b></div>
          <div class="sa-tgrid">${x.types.map((t, i) => `
            <div class="sa-titem${i === 0 ? " top" : ""}"><span>${escapeHtml(t[0])}</span><b>${t[1]}<small>명</small></b></div>`).join("")}
          </div>
        </div>`).join("")}</div>`,
    });

    // 4. 전 업종 재해유형 순위 (업종별 재해유형을 합산)
    const sum = {};
    withTypes.forEach((x) => x.types.forEach(([name, n]) => { sum[name] = (sum[name] || 0) + n; }));
    const yoyOf = {};
    (d.byType || []).forEach((t) => { yoyOf[t.type] = t.yoy; });
    const ranked = Object.entries(sum).sort((a, b) => (a[0] === "기타") - (b[0] === "기타") || b[1] - a[1]);
    const tmax = Math.max(...ranked.map((r) => r[1]), 1);
    const tsum = ranked.reduce((a, r) => a + r[1], 0);
    slides.push({
      title: "재해유형 순위",
      html: `<div class="sa-s4"><div class="sa-s4-title">전 업종 재해유형별 사고사망자 (합계 ${tsum}명)</div>
        ${ranked.map(([name, n], i) => `
          <div class="sa-type-row"><span class="sa-rank">${name === "기타" ? "–" : i + 1}</span><span class="sa-type-name">${escapeHtml(name)}</span>
            <span class="sa-bar-track"><span class="sa-bar" style="width:${(n / tmax) * 100}%;background:${i === 0 ? "var(--danger)" : name === "기타" ? "var(--text-dim)" : "var(--amber)"}"></span></span>
            <b>${n}명</b><span class="sa-type-pct">${((n / tsum) * 100).toFixed(1)}%${saYoyHtml(yoyOf[name])}</span></div>`).join("")}
      </div>`,
    });
  }

  // 5. 사망사고 최다 발생 유형 (연령·직종·요일·시간)
  const tops = (d.topFactors || []).filter((f) => f && f.deaths != null);
  if (tops.length) {
    const colors = ["#e8743b", "#4f8ef7", "#e8743b", "#4f8ef7"];
    slides.push({
      title: "사망사고 최다 발생 유형",
      html: `<div class="sa-s6">${tops.map((f, i) => `
        <div class="sa-fdonut">
          <div class="sa-fring" style="--p:${Number(f.pct) || 0};--c:${colors[i % colors.length]}">
            <span class="sa-fcount" style="color:${colors[i % colors.length]}">${f.deaths}명</span>
            <div><b>${escapeHtml(f.label)}</b><small>(${Number(f.pct).toFixed(1)}%)</small></div>
          </div>
          <div class="sa-faxis">${escapeHtml(f.axis)}</div>
        </div>`).join("")}</div>`,
    });
  }

  // 건설업 집중 분석: 공사금액 50억 미만 소규모 현장 비중
  const con = inds.find((x) => x.key === "construction");
  if (con && con.groups && con.groups.length) {
    const small = con.groups.filter((g) => /1억 미만|1~5억|5~20억|20~50억/.test(g[0])).reduce((a, g) => a + g[1], 0);
    const pct = con.total ? (small / con.total) * 100 : 0;
    slides.push({
      title: "건설업 집중",
      html: `<div class="sa-s3">
        <div class="sa-donut" style="--p:${pct.toFixed(1)}">
          <div><b>${pct.toFixed(1)}%</b><span>공사금액 50억 미만</span></div>
        </div>
        <div class="sa-s3-text">
          <div class="sa-s3-kicker">건설업 사고사망자 ${con.total}명 중</div>
          <div class="sa-s3-head"><b>${small}명</b>이 공사금액 <b>50억 원 미만</b> 소규모 현장에서 발생</div>
          <ul>${con.groups.map((g) => `<li><span>${escapeHtml(g[0])}</span><b>${g[1]}명</b></li>`).join("")}</ul>
        </div>
      </div>`,
    });
  }

  return slides;
}

function saShow(i) {
  const slides = document.querySelectorAll("#saSlides .sa-slide");
  if (!slides.length) return;
  saSlideIdx = (i + slides.length) % slides.length;
  slides.forEach((s, k) => s.classList.toggle("active", k === saSlideIdx));
  document.querySelectorAll("#saDots .sa-dot").forEach((b, k) => b.classList.toggle("active", k === saSlideIdx));
}

function saRestart() {
  clearInterval(saTimer);
  if (!saPaused) saTimer = setInterval(() => saShow(saSlideIdx + 1), 7000);
}

function saRowHtml(label, value, cls) {
  // "27명" → 숫자는 크게, 단위는 작게
  const m = String(value).match(/^([-+]?[\d,.]+)\s*(.*)$/);
  const v = m ? `${escapeHtml(m[1])}<small>${escapeHtml(m[2])}</small>` : escapeHtml(value);
  return `<div class="sa-side-row"><span>${escapeHtml(label).replace(/\s*(사망자수|증감률)$/, "<br>$1")}</span><b class="${cls || ""}">${v}</b></div>`;
}

function saRenderSide(d, moel) {
  const cards = [];
  if (moel && Array.isArray(moel.cards) && moel.cards.length) {
    // 고용노동부 사이트에서 자동 수집한 카드
    moel.cards.forEach((c) => cards.push({
      sub: c.subtitle || c.title,
      rows: (c.items || []).map((it) => ({
        label: it.label, value: it.value,
        cls: /증감/.test(it.label) && it.number != null ? (it.number > 0 ? "sa-up" : it.number < 0 ? "sa-down" : "") : "",
      })),
    }));
  } else {
    const inds = (d.byIndustry || []).filter((x) => x && x.total != null);
    const total = inds.reduce((a, x) => a + Number(x.total || 0), 0);
    const yoyRow = (y) => ({ label: "전년동기대비 증감률", value: y == null ? "–" : `${y > 0 ? "+" : ""}${Number(y).toFixed(1)}%`, cls: y > 0 ? "sa-up" : y < 0 ? "sa-down" : "" });
    if (total) cards.push({ sub: "전체 사고사망자", rows: [{ label: `${d.period || ""} 사망자수`, value: `${total}명` }, yoyRow(d.totalYoy)] });
    (d.byType || []).filter((t) => t && t.deaths != null).forEach((t) =>
      cards.push({ sub: `발생유형(${t.type})`, rows: [{ label: `${d.period || ""} 사망자수`, value: `${t.deaths}명` }, yoyRow(t.yoy)] }));
    (d.bySize || []).filter((t) => t && t.deaths != null).forEach((t) =>
      cards.push({ sub: t.name, rows: [{ label: `${d.period || ""} 사망자수`, value: `${t.deaths}명` }, yoyRow(t.yoy)] }));
  }
  if (!cards.length) return;

  document.getElementById("saSideSrc").textContent = moel && moel.cards && moel.cards.length
    ? `고용노동부 사이트 자동 연동 · ${fireFmtTime(moel.fetchedAt)} 확인`
    : "직접 입력한 수치";

  const show = (i) => {
    saSideIdx = (i + cards.length) % cards.length;
    const c = cards[saSideIdx];
    document.getElementById("saSideSub").textContent = c.sub;
    const card = document.getElementById("saSideCard");
    card.innerHTML = c.rows.map((r, k) => (k ? '<div class="sa-side-sep"></div>' : "") + saRowHtml(r.label, r.value, r.cls)).join("");
    card.classList.remove("sa-flash"); void card.offsetWidth; card.classList.add("sa-flash");
  };
  const restartSide = () => { clearInterval(saSideTimer); if (cards.length > 1) saSideTimer = setInterval(() => show(saSideIdx + 1), 5000); };
  document.getElementById("saSidePrev").onclick = () => { show(saSideIdx - 1); restartSide(); };
  document.getElementById("saSideNext").onclick = () => { show(saSideIdx + 1); restartSide(); };
  show(0);
  restartSide();
}

// '2026년 2분기(누적)' → 다음 분기 통계가 보통 언제 나오는지 한 줄
//   지난 발표일: 1분기 2022-05-05·2024-05-29 / 상반기 2025-08-21 / 3분기 2023-11-06·2025-11-25 / 연간 2024-03-07·2025-03-11
function saNextRelease(period) {
  const m = String(period || "").match(/(\d{4})\s*년\s*(\d)\s*분기/) || (/(\d{4})\s*년/.test(period || "") && /연간|4분기/.test(period) ? [0, period.match(/(\d{4})/)[1], "4"] : null);
  if (!m) return "";
  let y = +m[1], q = +m[2] + 1; if (q > 4) { q = 1; y++; }
  const WHEN = { 1: ["1~3월", "5월 중·하순", "2024년 5월 29일"], 2: ["1~6월 누적", "8월 하순", "2025년 8월 21일"], 3: ["1~9월 누적", "11월 초~하순", "2023년 11월 6일 · 2025년 11월 25일"], 4: ["1년 전체", "다음 해 3월 초·중순", "2024년 3월 7일 · 2025년 3월 11일"] };
  const w = WHEN[q];
  const label = q === 4 ? `${y}년 연간` : `${y}년 ${q}분기`;
  const when = q === 4 ? `${y + 1}년 3월 초·중순` : `${y}년 ${w[1]}`;
  return `📅 <b>${label}(${w[0]})</b> 통계는 고용노동부가 보통 <b>${when}</b>에 발표합니다 <small>(지난 발표: ${w[2]})</small> · 분기가 끝나고 재해조사를 마친 뒤 집계해서 1~2달 늦게 나옵니다. 발표되는 대로 바로 반영하며, 그 전까지는 지금 보이는 <b>${escapeHtml(period)}</b> 숫자가 가장 최신 공식 통계입니다.`;
}

async function initSeriousAccidents() {
  if (saLoaded) return;
  let d;
  try {
    const res = await fetch("serious-accidents.json", { cache: "no-store" });
    if (!res.ok) throw new Error("serious-accidents.json 로드 실패");
    d = await res.json();
  } catch (err) {
    console.error(err);
    document.getElementById("saSource").textContent = "중대재해 통계를 불러올 수 없습니다.";
    return;
  }
  saLoaded = true;
  // 다음 발표 시기 안내 (고용노동부는 분기가 끝나고 1~2달 뒤에 발표 → 그동안 숫자가 안 바뀌는 이유를 알려 줌)
  try { const nx = saNextRelease(d.period); if (nx) { const el = document.getElementById("saRelease"); el.innerHTML = nx; el.hidden = false; } } catch (e) { /* 안내만 생략 */ }

  // 고용노동부 사이트 자동 수집분(있으면): 발생유형별 수치는 이것을 우선 사용
  let moel = null;
  try {
    const r = await fetch("moel-serious.json", { cache: "no-store" });
    if (r.ok) moel = await r.json();
  } catch (e) { /* 아직 수집 전 */ }
  if (moel && Array.isArray(moel.cards)) {
    const types = moel.cards.filter((c) => c.accidentType).map((c) => {
      const deaths = (c.items || []).find((it) => /사망/.test(it.label));
      const yoy = (c.items || []).find((it) => /증감/.test(it.label));
      return { type: c.accidentType, deaths: deaths ? deaths.number : null, yoy: yoy ? yoy.number : null };
    }).filter((t) => t.deaths != null);
    if (types.length) d.byType = types;

    // 고용노동부가 더 새 배너(통계)를 올렸으면 안내
    const notice = document.getElementById("saNotice");
    if (moel.latestBannerDate && d.bannerDate && moel.latestBannerDate > d.bannerDate) {
      notice.hidden = false;
      notice.innerHTML = `📢 고용노동부 중대재해 통계가 새로 발표됐습니다 (배너 ${escapeHtml(moel.latestBannerDate)} 수정) · 아래 막대그래프는 이전 발표(${escapeHtml(d.bannerDate)}) 기준입니다 · <a href="${escapeHtml(moel.source)}" target="_blank" rel="noopener">원문 보기 ↗</a>`;
    }
  }
  document.getElementById("saPeriod").textContent = d.period ? `· ${d.period}` : "";
  document.getElementById("saSource").textContent =
    `출처: ${d.source || "고용노동부"} (재해조사 대상 사망사고 기준) · 자료 반영일 ${d.updatedAt || "–"} · 분기별 발표 수치를 옮겨 적은 참고 자료입니다`;

  const slides = buildSaSlides(d);
  document.getElementById("saSlides").innerHTML = slides.map((s, i) =>
    `<div class="sa-slide${i === 0 ? " active" : ""}" role="group" aria-label="${i + 1} / ${slides.length}">
      <div class="sa-slide-tag"><span>${i + 1}</span>${escapeHtml(s.title)}</div>${s.html}</div>`).join("");
  document.getElementById("saDots").innerHTML = slides.map((s, i) =>
    `<button type="button" class="sa-dot${i === 0 ? " active" : ""}" data-i="${i}" title="${escapeHtml(s.title)}">${i + 1}</button>`).join("");
  document.querySelectorAll("#saDots .sa-dot").forEach((b) => b.addEventListener("click", () => { saShow(Number(b.dataset.i)); saRestart(); }));
  document.getElementById("saPrev").onclick = () => { saShow(saSlideIdx - 1); saRestart(); };
  document.getElementById("saNext").onclick = () => { saShow(saSlideIdx + 1); saRestart(); };
  const pauseBtn = document.getElementById("saPause");
  pauseBtn.onclick = () => {
    saPaused = !saPaused;
    pauseBtn.textContent = saPaused ? "▶" : "❚❚";
    pauseBtn.setAttribute("aria-label", saPaused ? "재생" : "일시정지");
    saRestart();
  };
  const stage = document.getElementById("saStage");
  stage.addEventListener("mouseenter", () => clearInterval(saTimer));
  stage.addEventListener("mouseleave", saRestart);
  saRestart();
  saRenderSide(d, moel);
}

document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    if (btn.dataset.view === "view-sa") initSeriousAccidents();
  });
});


/* ==========================================================
   배너 마스코트: 배너 위를 걸어 다니고, 가끔 폴짝 뛰고, 누르면 한마디
   (그림 파일은 그대로 쓰고 움직임만 준다)
   - 걸음: 속도에 맞춰 한 걸음마다 한 번씩 통통 튀고, 걸음마다 좌우로 살짝 기운다
   - 출발·정지 때 천천히 빨라지고 느려진다 / 돌아설 때 멈칫한 뒤 몸을 돌린다
   - 그림자가 발 밑에서 같이 움직인다
   ========================================================== */
(function mascotRunner() {
  const bar = document.querySelector(".topbar");
  const home = document.querySelector(".brand-mascot");
  if (!bar || !home) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const runner = document.createElement("div");
  runner.className = "mascot-runner";
  runner.innerHTML = `<div class="mascot-shadow"></div>
    <div class="mascot-body"><div class="mascot-step"><img src="assets/mascot-stand.webp" alt="" draggable="false"></div></div>
    <div class="mascot-bubble" hidden></div>`;
  bar.appendChild(runner);
  home.classList.add("mascot-home");
  const body = runner.querySelector(".mascot-body");
  const step = runner.querySelector(".mascot-step");
  const img = runner.querySelector("img");
  const shadow = runner.querySelector(".mascot-shadow");
  const bubble = runner.querySelector(".mascot-bubble");

  // 대사 묶음: 주제별로 골고루, 같은 말이 연달아 나오지 않게 (아래 pickLine 참고)
  const LINES = [
    // 보호구
    "안전모 턱끈까지 딸깍!", "안전대 고리는 내 생명줄!", "보안경 쓰셨죠?", "안전화 끈 다시 한 번!", "장갑은 작업에 맞는 걸로!",
    "안전모는 패션이 아니라 생명!", "귀마개도 보호구예요!",
    // 추락·고소
    "사다리는 세 점 지지!", "개구부엔 덮개부터!", "비계 발판 고정 확인!", "높은 곳에선 고리 먼저!", "난간에 기대지 않기!",
    // 장비·차량
    "장비 회전반경 밖으로!", "후진 차량엔 유도자!", "인양물 밑으로 지나가지 않기!", "줄걸이 각도 확인!", "운전석 비우면 시동 OFF!",
    // 전기·화기·밀폐
    "전원 차단하고 잠금!", "젖은 손으로 전기 NO!", "용접 불티 주변 확인!", "소화기 위치 알고 계시죠?", "밀폐공간은 측정 먼저!",
    // 습관·태도
    "급할수록 돌아가요!", "아차! 싶으면 멈추기!", "모르면 묻고 하기!", "위험하면 작업중지 요청!", "작업 전 TBM 꼭!",
    "아차사고도 신고해요!", "정리정돈이 안전의 시작!", "통로에 자재 두지 않기!", "서로서로 한 번 더 확인!",
    // 건강
    "물은 목마르기 전에!", "스트레칭 한 번 하고 가요!", "무거운 건 둘이서!", "허리 말고 무릎으로 들기!", "어지러우면 바로 클리닉!",
    // 장난
    "오늘도 무사히 퇴근 각!", "안전 순찰 중… 이상 무!", "제가 지켜보고 있어요 👀", "현장의 평화는 내가 지킨다!", "오늘 컨디션 몇 점이에요?",
  ];
  // 지금 상황에 맞춘 대사 (시간·요일·무재해 일수)
  function contextLines() {
    const out = [];
    const now = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Baghdad" }));
    const h = now.getHours(), d = now.getDay();
    if (h >= 5 && h < 8) out.push("좋은 아침! TBM 하고 시작해요", "아침 체조로 몸 풀기!");
    else if (h >= 8 && h < 11) out.push("오전 작업 힘내요!", "출근하자마자 보호구 점검!");
    else if (h >= 11 && h < 13) out.push("곧 점심! 밥 먹고 꼭 쉬어요", "배고프다고 서두르지 않기!");
    else if (h >= 13 && h < 16) out.push("오후엔 졸음 주의!", "제일 더운 시간, 그늘 휴식!");
    else if (h >= 16 && h < 19) out.push("마무리 정리정돈!", "퇴근 직전이 제일 위험해요!");
    else out.push("야간작업 조명 확인!", "늦게까지 고생 많아요!", "피곤하면 꼭 쉬어 가요");
    if (d === 4) out.push("내일은 금요일! 끝까지 안전하게");
    if (d === 5) out.push("금요일에도 근무 중이시군요, 화이팅!");
    if (d === 6) out.push("한 주 시작! 안전하게 출발!");
    const n = parseInt(String((document.getElementById("incidentFreeDays") || {}).textContent || "").replace(/[^\d]/g, ""), 10);
    if (n > 0) out.push(`무재해 ${n}일째! 오늘도 이어가요`, n % 10 === 0 ? `무재해 ${n}일 달성! 🎉` : `${Math.ceil(n / 10) * 10}일까지 ${Math.ceil(n / 10) * 10 - n}일!`);
    return out;
  }
  // 눌렀을 때 대답
  const POKES = ["앗, 간지러워요!", "저 헌수호예요! 순찰 중!", "헌수호 출동! 안전 이상 무!", "부르셨어요? 안전 이상 무!", "한 번 더 누르면… 안전교육!", "충성! 🫡", "헤헤, 오늘도 안전!"];
  const MAX_SPEED = 55;      // px/초 (달리는 그림에 맞춘 속도)
  // 달릴 때는 옆모습 달리기 움직임(투명 배경 움직이는 그림), 멈추면 원래 마스코트 그림
  let STAND_SRC = "assets/mascot-stand.webp";   // 처음부터 달리기·경례와 같은 3D 그림 (예전 2D 그림이 잠깐 보이지 않게)
  const RUN_SRC = "assets/mascot-run.webp";
  let running = false, runReady = false;
  const pre = new Image();
  pre.onload = () => { runReady = true; };
  pre.src = RUN_SRC;
  // 서 있는 그림: 달리기·경례와 같은 3D 그림체로 (못 불러오면 원래 그림)
  const standPre = new Image();
  standPre.onerror = () => { STAND_SRC = home.getAttribute("src"); if (!running && !acting) img.src = STAND_SRC; };
  standPre.src = "assets/mascot-stand.webp";
  // 시계 앞에 도착하면: 급정거 → 비틀 → 정면 경례 (한 번 재생, 8.4초)
  // 같은 주소의 움직이는 그림은 브라우저가 처음부터 다시 틀어 주지 않아서, 한 번 받아 두고 재생할 때마다 새 주소(blob)를 만든다
  const ACTION_MS = 8400;
  let actionBlob = null, actionUrl = "", acting = false;
  setTimeout(() => fetch("assets/mascot-salute.webp").then((r) => (r.ok ? r.blob() : null)).then((b) => { actionBlob = b; }).catch(() => {}), 12000);   // 첫 화면 뒤에 받기
  function playAction(t) {
    if (!actionBlob) return false;
    if (actionUrl) URL.revokeObjectURL(actionUrl);
    actionUrl = URL.createObjectURL(actionBlob);
    acting = true; running = false;
    runner.classList.remove("is-running");
    runner.classList.add("is-acting");
    facing = 1; img.style.setProperty("--flip", 1);
    img.src = actionUrl;
    mode = "action"; target = 0; speed = 0;
    busyUntil = t + ACTION_MS + 1500;          // 경례 자세로 잠깐 서 있다가
    setTimeout(() => say(SALUTES[saluteI++ % SALUTES.length]), 6600); // 경례하면서 한마디
    setTimeout(() => {                          // 정면으로 선 그림으로
      acting = false;
      runner.classList.remove("is-acting");
      img.src = STAND_SRC;
      afterEdgeShow();
    }, ACTION_MS + 1200);
    return true;
  }
  // 낮잠: 하품 → 안전모 벗어 베개 삼아 눕기 → 쿨쿨(반복) → 깨서 안전모 다시 쓰고 경례
  // 주기: 처음 오른쪽으로 달려가다가 중간쯤에서 한숨 자고, 그 뒤로는 5~8분마다 오른쪽으로 달리는 길에 한 번씩
  //       (그림 3개 약 2MB 는 화면이 뜨고 3초 뒤에 받아 둔다)
  const SLEEP = { a: { src: "assets/mascot-sleep.webp", ms: 13300 }, l: { src: "assets/mascot-sleep-loop.webp?v=2", ms: 3800 }, w: { src: "assets/mascot-wake.webp?v=3", ms: 8800 } };
  const sleepBlob = {}, sleepUrl = {};
  let sleeping = 0, sleepTimers = [], lastSleep = 0;
  let napDue = Infinity, napX = null;       // napDue: 이 시각 이후 오른쪽으로 달릴 때 napX 에서 잠든다. 처음에는 고리 걸기(줄 타기)·경례를 본 다음에
  const afterEdgeShow = () => { if (napDue === Infinity) { napDue = 0; napX = null; } };
  const nextNap = () => { napDue = performance.now() + (5 + Math.random() * 3) * 60 * 1000; napX = null; };   // sleeping: 0=깨어 있음, 1=잠드는 중, 2=쿨쿨, 3=깨는 중
  setTimeout(() => {
    Object.keys(SLEEP).forEach((k) => fetch(SLEEP[k].src).then((r) => (r.ok ? r.blob() : null)).then((b) => { if (b) sleepBlob[k] = b; }).catch(() => {}));
  }, 45000);   // 낮잠은 몇 분 뒤에야 나오니 첫 화면과 겹치지 않게 45초 뒤에 받는다
  const sleepReady = () => sleepBlob.a && sleepBlob.l && sleepBlob.w;
  function showSleep(k) {
    if (sleepUrl[k]) URL.revokeObjectURL(sleepUrl[k]);
    sleepUrl[k] = URL.createObjectURL(sleepBlob[k]);   // 매번 새 주소 → 처음부터 재생
    img.src = sleepUrl[k];
  }
  const later = (fn, ms) => sleepTimers.push(setTimeout(fn, ms));
  function startSleep(t) {
    if (!sleepReady() || window.__mascotHold || acting) return false;
    acting = true; running = false; sleeping = 1; lastSleep = t;
    runner.classList.remove("is-running"); runner.classList.add("is-sleeping");
    facing = 1; img.style.setProperty("--flip", 1);
    mode = "action"; target = 0; speed = 0; busyUntil = Infinity;
    showSleep("a");
    later(() => say(["하암~ 잠깐 휴식!", "휴게시간엔 푹 쉬어요 💤", "안전모는 잠깐 베개로…"][Math.floor(Math.random() * 3)]), 1200);
    later(() => { sleeping = 2; showSleep("l"); }, SLEEP.a.ms);   // 자는 동안은 말 없이 조용히
    const cycles = 4 + Math.floor(Math.random() * 3);   // 15~23초 쿨쿨
    later(wakeUp, SLEEP.a.ms + cycles * SLEEP.l.ms);
    return true;
  }
  function wakeUp() {
    if (sleeping !== 1 && sleeping !== 2) return;
    sleepTimers.forEach(clearTimeout); sleepTimers = [];
    sleeping = 3;
    showSleep("w");
    later(() => say("안전모 다시 착용! 턱끈까지 딸깍 ✔"), 6000);
    // 경례 끝 → 원래 서 있는 그림으로 살짝 겹치듯 바꿔서(뚝 끊기지 않게) 다시 순찰
    later(() => { img.style.transition = "opacity .22s ease"; img.style.opacity = "0"; }, SLEEP.w.ms + 400);
    later(() => {
      sleeping = 0;
      runner.classList.remove("is-sleeping");
      img.src = STAND_SRC;
      img.style.opacity = "1";
      setTimeout(() => { img.style.transition = ""; acting = false; busyUntil = performance.now() + 1500; nextNap(); }, 260);
    }, SLEEP.w.ms + 640);
  }
  const STEPS_PER_PX = 0.05; // 이동 거리당 걸음 수 → 빨리 걸으면 걸음도 빨라진다
  let x = 0, dir = 1, facing = 1, speed = 0, target = 0, phase = 0, breath = 0;
  let minX = 0, maxX = 0, last = 0, hover = false, busyUntil = 0, mode = "idle";

  // 뛰는 구역: 제목 글자 오른쪽 끝 ~ 시계(오른쪽 상태 영역) 사이의 빈 공간 (글자를 가리지 않게)
  function bounds() {
    const b = bar.getBoundingClientRect();
    const txt = bar.querySelector(".brand-text");
    const status = bar.querySelector(".topbar-status");
    const t = txt ? txt.getBoundingClientRect() : home.getBoundingClientRect();
    minX = t.right - b.left + 28;
    const right = status ? status.getBoundingClientRect().left - b.left : b.width;
    maxX = right - runner.offsetWidth - 44; // 도착 후 경례 그림이 조금 넓어서 여유를 더 둔다
    // 빈 공간이 너무 좁으면(작은 화면) 숨긴다
    runner.classList.toggle("too-narrow", maxX - minX < 40);   // (줄 타기 장면이 숨겨 둔 것을 다시 보이게 하지 않도록 클래스로)
    maxX = Math.max(minX, maxX);
    x = Math.min(Math.max(x || minX, minX), maxX);
    runner.style.top = Math.round(t.top - b.top + (t.height - runner.offsetHeight) / 2 + 6) + "px";
  }

  // 날씨에 따라 다른 대사를 쓰게 (window.hseMascotLines 가 있으면 70% 확률로 그쪽에서 고름)
  // 대사 고르기: 날씨(있으면 35%) → 지금 상황(25%) → 나머지는 큰 묶음에서 '카드 섞기'로 (다 쓸 때까지 같은 말 안 나옴)
  let bag = [];
  const recent = [];
  const fresh = (arr) => arr.filter((t) => !recent.includes(t));
  const pickLine = () => {
    const w = fresh(window.hseMascotLines || []), c = fresh(contextLines());
    const r = Math.random();
    let line;
    if (w.length && r < 0.35) line = w[Math.floor(Math.random() * w.length)];
    else if (c.length && r < 0.6) line = c[Math.floor(Math.random() * c.length)];
    else {
      if (!bag.length) bag = LINES.slice().sort(() => Math.random() - 0.5);
      line = bag.pop();
      if (recent.includes(line) && bag.length) line = bag.pop();
    }
    recent.push(line); if (recent.length > 8) recent.shift();
    return line;
  };
  let pokeI = Math.floor(Math.random() * 6);
  const SALUTES = ["충성! 안전 이상 무!", "보고합니다! 현장 이상 무!", "오늘도 무재해 경례!", "시계 앞 순찰 완료!", "경례! 보호구 점검 끝!"];
  let saluteI = Math.floor(Math.random() * 5);
  function say(text) {
    bubble.textContent = text;
    bubble.classList.remove("bye");
    bubble.hidden = true; void bubble.offsetWidth;  // 다시 말할 때도 톡 튀어나오게
    bubble.hidden = false;
    // 오른쪽 끝(시계 쪽)에서는 말풍선이 시계를 가리지 않게 왼쪽으로
    bubble.classList.toggle("left", x > maxX - 160);
    clearTimeout(say.t); clearTimeout(say.t2);
    say.t = setTimeout(() => { bubble.classList.add("bye"); say.t2 = setTimeout(() => { bubble.hidden = true; }, 250); }, 2800);
  }

  function jump(big) {
    body.classList.remove("jump", "jump-big");
    void body.offsetWidth;
    body.classList.add(big ? "jump-big" : "jump");
  }

  // 돌아서기: 서 있을 때는 정면 그림이라 뒤집지 않고, 방향만 바꿔 두었다가 달리기 시작할 때 그쪽을 보게 한다
  function turn(newDir) {
    if (newDir === facing) return;
    dir = newDir;
    target = 0;
    mode = "turn";
    facing = newDir;
    busyUntil = performance.now() + 300;
  }

  function decide(now) {
    if (maxX <= minX) { mode = "idle"; target = 0; busyUntil = now + 4000; return; }
    const r = Math.random();
    if (r < 0.6) {
      // 한 번 출발하면 반대쪽 끝(시계 앞 또는 제목 옆)까지 멈추지 않고 쭉 달린다
      let d = facing;
      if (x <= minX + 4) d = 1; else if (x >= maxX - 4) d = -1;
      if (d !== facing) { turn(d); return; }
      mode = "walk"; dir = d; target = MAX_SPEED;
      busyUntil = Infinity; // 끝에 닿으면 아래 tick 에서 다음 행동을 고른다
    } else if (r < 0.85) {   // (제자리 폴짝 뛰기는 뺐다)
      mode = "idle"; target = 0; busyUntil = now + 3000;
      say(pickLine());
    } else {
      mode = "idle"; target = 0; busyUntil = now + 2000 + Math.random() * 3000;
    }
  }

  function tick(t) {
    const dt = last ? Math.min(0.05, (t - last) / 1000) : 0;
    last = t;
    const held = window.__mascotHold;           // 줄 타기 장면 중에는 그 자리에 멈춰 서 있는다
    if (!hover && !held && !acting && t > busyUntil) decide(t);
    if (hover || held) target = 0;

    // 달리는 그림이 제자리에서 헛발질하지 않도록 속도는 바로 붙고 바로 멈춘다
    speed = target;
    x += dir * speed * dt;
    // 낮잠 때가 됐으면: 오른쪽으로 달리는 길의 중간쯤(40~70%)에서 멈춰 잠든다
    if (mode === "walk" && dir > 0 && !acting && !held && !hover && t >= napDue && sleepReady() && maxX - minX > 120) {
      if (napX === null) napX = minX + (maxX - minX) * (0.4 + Math.random() * 0.3);
      if (x >= napX && x < maxX - 30) { running = false; startSleep(t); }
    }
    if (x <= minX && dir < 0) { x = minX; if (mode === "walk") { mode = "idle"; target = 0; speed = 0; busyUntil = t + 3200; if (Math.random() < 0.75) setTimeout(() => say(pickLine()), 300); } }
    if (x >= maxX && dir > 0) { x = maxX; if (mode === "walk") {
      // 오른쪽 끝(시계 앞)에 닿으면: 줄 타기 장면을 할 수 있으면 바로 아래로 뛰어내리고, 아니면 경례
      if (window.hseRappelCan && window.hseRappelCan()) {
        mode = "idle"; target = 0; speed = 0; busyUntil = Infinity;
        window.hseRappelShow().finally(() => { busyUntil = performance.now() + 2500; afterEdgeShow(); });
      } else if (!playAction(t)) { mode = "idle"; target = 0; speed = 0; busyUntil = t + 1200; }
    } }

    // 걸음: 한 걸음(π)마다 한 번 튀고, 걸음마다 좌우로 번갈아 기울기
    // 움직이기 시작하면 달리는 그림으로, 거의 멈추면 서 있는 그림으로 (자주 깜빡이지 않게 간격을 둠)
    if (acting) { /* 경례 중에는 그림을 바꾸지 않는다 */ }
    else if (runReady && !running && speed > 0) { running = true; img.style.setProperty("--flip", facing); img.src = RUN_SRC; runner.classList.add("is-running"); }
    else if (running && speed === 0) { running = false; img.style.setProperty("--flip", 1); img.src = STAND_SRC; runner.classList.remove("is-running"); }
    // 달리는 그림은 몸이 스스로 튀므로 통통 튀기·기울기는 끈다
    const walkAmt = running ? 0 : Math.min(1, speed / MAX_SPEED);
    phase += speed * dt * STEPS_PER_PX * Math.PI;
    const bob = Math.abs(Math.sin(phase)) * 5 * walkAmt;
    const tilt = Math.sin(phase) * 3 * walkAmt;
    // 쉴 때: 천천히 숨쉬기
    breath += dt * 2.2;
    const squash = 1 - (1 - walkAmt) * 0.015 * (1 + Math.sin(breath));

    runner.style.transform = `translateX(${x.toFixed(1)}px)`;
    if (!runner.classList.contains("ready") && maxX > 0 && img.complete) requestAnimationFrame(() => runner.classList.add("ready"));   // 자리를 잡은 뒤에 보이게
    step.style.transform = `translateY(${(-bob).toFixed(2)}px) rotate(${(tilt * facing).toFixed(2)}deg) scaleY(${squash.toFixed(4)})`;
    shadow.style.transform = `scaleX(${(1 - bob / 18).toFixed(3)})`;
    shadow.style.opacity = (0.35 - bob / 40).toFixed(3);
    requestAnimationFrame(tick);
  }

  window.hseMascotSay = (t) => say(t);
  window.hseMascotSleep = () => startSleep(performance.now());   // 시험용: 콘솔에서 바로 재우기
  runner.addEventListener("mouseenter", () => { hover = true; });
  runner.addEventListener("mouseleave", () => { hover = false; busyUntil = performance.now() + 800; });
  runner.addEventListener("click", () => {
    if (sleeping === 2 || sleeping === 1) { say("앗! 깜빡 졸았네요 😅"); wakeUp(); return; }   // 자고 있으면 깨운다
    if (sleeping === 3) return;
    say(POKES[pokeI++ % POKES.length]);
  }); // 누르면 대답 (폴짝 뛰기는 뺐다)

  const start = () => { bounds(); busyUntil = performance.now() + 1500; requestAnimationFrame(tick); };
  if (home.complete) start(); else home.addEventListener("load", start, { once: true });
  window.addEventListener("resize", bounds);
})();


/* ==========================================================
   대분류(종합현황·안전·보건·환경·기타) → 소분류 탭
   - 소분류 버튼은 예전 탭 버튼(.tab-btn)을 그대로 써서 기존 기능이 모두 그대로 동작한다
   - 보건·환경 화면 일부는 종합현황의 카드를 잠깐 빌려 와서 보여 주고,
     종합현황으로 돌아가면 제자리로 돌려놓는다 (같은 카드를 두 벌 만들지 않기 위해)
   ========================================================== */
(function navGroups() {
  const groupBtns = document.querySelectorAll(".group-btn");
  const subBar = document.getElementById("subBar");
  if (!groupBtns.length || !subBar) return;
  const lastView = {}; // 대분류마다 마지막으로 본 소분류

  function showGroup(g) {
    groupBtns.forEach((b) => b.classList.toggle("active", b.dataset.group === g));
    subBar.querySelectorAll(".sub-row").forEach((r) => { r.hidden = r.dataset.group !== g || g === "home"; });
    subBar.hidden = g === "home";
  }

  // 빌려 온 카드 관리
  const borrowed = []; // { el, marker }
  function restoreAll() {
    borrowed.forEach(({ el, marker }) => {
      if (el.previousSibling !== marker) marker.parentNode.insertBefore(el, marker.nextSibling);
    });
  }
  function borrowInto(view) {
    const grid = view.querySelector(".grid");
    (view.dataset.borrow || "").split(",").map((x) => x.trim()).filter(Boolean).forEach((sel) => {
      let rec = borrowed.find((r) => r.sel === sel);
      if (!rec) {
        const el = document.querySelector(`#view-dashboard ${sel}`);
        if (!el) return;
        const marker = document.createComment(" 원래 자리: " + sel);
        el.parentNode.insertBefore(marker, el);
        rec = { sel, el, marker };
        borrowed.push(rec);
      }
      grid.appendChild(rec.el);
    });
  }

  /* 브라우저 '뒤로' 버튼: 사이트를 나가지 않고 이전에 본 탭으로 돌아간다 (종합현황에서 한 번 더 누르면 나감)
     탭마다 주소 끝에 #탭이름 이 붙어서, 새로고침하거나 주소를 공유해도 같은 탭이 열린다 */
  let fromHistory = false;
  const viewFromHash = () => {
    const h = decodeURIComponent((location.hash || "").slice(1));
    const id = h ? "view-" + h : "";
    return id && document.querySelector(`.sub-row .tab-btn[data-view="${id}"]`) ? id : null;
  };
  try { history.replaceState(Object.assign({}, history.state, { hseView: viewFromHash() || "view-dashboard" }), ""); } catch (e) {}
  function rememberView(v) {
    if (fromHistory) return;
    const cur = history.state && history.state.hseView;
    if (cur === v) return;
    try { history.pushState({ hseView: v }, "", v === "view-dashboard" ? location.pathname + location.search : "#" + v.slice(5)); } catch (e) {}
  }
  // 주소창에서 #탭이름 만 바꿔 들어온 경우 (예: 공유받은 링크를 같은 창에 붙여넣기)
  window.addEventListener("hashchange", () => {
    if (history.state && history.state.hseView) return;
    const v = viewFromHash(); if (!v) return;
    try { history.replaceState({ hseView: v }, ""); } catch (e) {}
    const b = document.querySelector(`.sub-row .tab-btn[data-view="${v}"]`);
    fromHistory = true; try { b.click(); } finally { fromHistory = false; }
  });
  window.addEventListener("popstate", (e) => {
    const v = e.state && e.state.hseView;   // '#' 링크 같은 다른 주소 변화는 무시
    if (!v) return;
    const b = document.querySelector(`.sub-row .tab-btn[data-view="${v}"]`);
    if (!b) return;
    fromHistory = true;
    try { b.click(); } finally { fromHistory = false; }
  });

  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const row = btn.closest(".sub-row");
      const g = row ? row.dataset.group : "home";
      lastView[g] = btn.dataset.view;
      showGroup(g);
      rememberView(btn.dataset.view);
      const view = document.getElementById(btn.dataset.view);
      restoreAll();
      if (view && view.classList.contains("view-borrow")) borrowInto(view);
      // 빌려 온 카드 안의 그래프·지도가 크기를 다시 잡도록
      window.dispatchEvent(new Event("resize"));
    });
  });

  groupBtns.forEach((gb) => gb.addEventListener("click", () => {
    const g = gb.dataset.group;
    const row = subBar.querySelector(`.sub-row[data-group="${g}"]`);
    const target = (lastView[g] && row.querySelector(`.tab-btn[data-view="${lastView[g]}"]:not([hidden])`)) || row.querySelector(".tab-btn:not([hidden])");
    if (target) target.click();
  }));

  showGroup("home");
  // 주소에 #탭이름 이 있으면 그 탭으로 시작
  const startView = viewFromHash();
  if (startView && startView !== "view-dashboard") setTimeout(() => {   // 아래쪽 탭별 불러오기 코드가 모두 준비된 뒤에
    const b = document.querySelector(`.sub-row .tab-btn[data-view="${startView}"]`);
    fromHistory = true; try { b.click(); } finally { fromHistory = false; }
  }, 0);
})();


/* ==========================================================
   환경 > 날씨·대기환경 : 작업 안전 기상 지표 (비스마야 vs 서울)
   ① 돌풍(순간풍속)과 크레인 작업 기준  ② 모래먼지·시정
   ③ 미국 대기질 지수(US AQI)  ④ WBGT 추정(더위 스트레스)
   ========================================================== */
const HSEWX_SITES = [
  { key: "bnc", name: "비스마야", lat: BISMAYAH_LAT, lon: BISMAYAH_LON },
  { key: "sel", name: "서울", lat: 37.5665, lon: 126.978 },
];
let hsewxLoaded = 0;

// 등급표: [상한, 이름, 색]
const HSEWX_BANDS = {
  gust: [[10, "정상", "#35d0c0"], [20, "설치·해체 중지", "#f2a93b"], [Infinity, "운전 중지", "#e5484d"]],
  dust: [[30, "좋음", "#35d0c0"], [80, "보통", "#8bd35f"], [150, "나쁨", "#f2a93b"], [Infinity, "매우 나쁨", "#e5484d"]],
  vis: [[1, "매우 나쁨", "#e5484d"], [5, "나쁨", "#f2a93b"], [10, "보통", "#8bd35f"], [Infinity, "좋음", "#35d0c0"]],
  aqi: [[50, "좋음", "#35d0c0"], [100, "보통", "#8bd35f"], [150, "민감군 나쁨", "#f2a93b"], [200, "나쁨", "#ff7e79"], [300, "매우 나쁨", "#e5484d"], [Infinity, "위험", "#b11f4a"]],
  wbgt: [[21, "거의 안전", "#35d0c0"], [25, "주의", "#8bd35f"], [28, "경계", "#ffd166"], [31, "엄중 경계", "#f2a93b"], [Infinity, "위험", "#e5484d"]],
};
function hsewxBand(kind, v) {
  if (v == null || !isFinite(v)) return { name: "–", color: "#7d8998" };
  const b = HSEWX_BANDS[kind].find(([max]) => v < max) || HSEWX_BANDS[kind][HSEWX_BANDS[kind].length - 1];
  return { name: b[1], color: b[2] };
}

// WBGT 간이 추정식 (호주 기상청 방식, 기온·습도로 계산하는 그늘 기준 값)
function hsewxWbgt(t, rh) {
  if (t == null || rh == null) return null;
  const e = (rh / 100) * 6.105 * Math.exp((17.27 * t) / (237.7 + t));
  return 0.567 * t + 0.393 * e + 3.94;
}

async function hsewxFetch(site) {
  const q = `latitude=${site.lat}&longitude=${site.lon}&timezone=auto`;
  const [wx, aq] = await Promise.all([
    fetch(`https://api.open-meteo.com/v1/forecast?${q}&wind_speed_unit=ms&current=temperature_2m,relative_humidity_2m,apparent_temperature,dew_point_2m,wind_speed_10m,wind_gusts_10m,visibility,shortwave_radiation,cloud_cover,pressure_msl&hourly=wind_gusts_10m&forecast_hours=24`).then((r) => r.json()),
    fetch(`https://air-quality-api.open-meteo.com/v1/air-quality?${q}&current=us_aqi,pm10,pm2_5,dust,aerosol_optical_depth,carbon_monoxide,nitrogen_dioxide`).then((r) => r.json()),
  ]);
  const c = wx.current || {}, a = aq.current || {};
  const gustNext = (wx.hourly && wx.hourly.wind_gusts_10m || []).filter((x) => x != null);
  return {
    time: c.time, tz: wx.timezone_abbreviation || "",
    temp: c.temperature_2m, rh: c.relative_humidity_2m, feel: c.apparent_temperature, dew: c.dew_point_2m,
    wind: c.wind_speed_10m, gust: c.wind_gusts_10m, gustMax24: gustNext.length ? Math.max(...gustNext) : null,
    vis: c.visibility != null ? c.visibility / 1000 : null, rad: c.shortwave_radiation, cloud: c.cloud_cover, pres: c.pressure_msl,
    aqi: a.us_aqi, pm10: a.pm10, pm25: a.pm2_5, dust: a.dust, aod: a.aerosol_optical_depth, co: a.carbon_monoxide, no2: a.nitrogen_dioxide,
    wbgt: hsewxWbgt(c.temperature_2m, c.relative_humidity_2m),
  };
}

function hsewxFmt(v, d = 0) { return v == null || !isFinite(v) ? "–" : Number(v).toFixed(d); }

function hsewxCard(title, unit, kind, key, d, data, extra) {
  const rows = HSEWX_SITES.map((s) => {
    const v = data[s.key] ? data[s.key][key] : null;
    const b = hsewxBand(kind, v);
    return `<div class="hsewx-row">
      <span class="hsewx-site">${s.name}</span>
      <b style="color:${b.color}">${hsewxFmt(v, d)}<small>${unit}</small></b>
      <span class="hsewx-badge" style="--c:${b.color}">${b.name}</span>
    </div>`;
  }).join("");
  return `<div class="hsewx-card"><div class="hsewx-card-title">${title}</div>${rows}${extra || ""}</div>`;
}

async function loadHsewx() {
  if (Date.now() - hsewxLoaded < 10 * 60 * 1000) return; // 10분 안에는 다시 부르지 않는다
  const cards = document.getElementById("hsewxCards");
  if (!cards) return;
  const results = await Promise.allSettled(HSEWX_SITES.map(hsewxFetch));
  const data = {};
  results.forEach((r, i) => { if (r.status === "fulfilled") data[HSEWX_SITES[i].key] = r.value; });
  if (!Object.keys(data).length) {
    cards.innerHTML = '<p class="skeleton">기상 지표를 불러올 수 없습니다. 잠시 후 다시 시도해 주세요.</p>';
    return;
  }
  hsewxLoaded = Date.now();
  const b = data.bnc || {};

  // ① 돌풍 카드: 비스마야 크레인 작업 판단 문구
  const g = b.gust, gmax = b.gustMax24;
  const crane = g == null ? "" : g > 20
    ? "⛔ 지금 순간풍속 20m/s 초과: 타워크레인 운전 작업 중지"
    : g > 10 ? "⚠ 지금 순간풍속 10m/s 초과: 타워크레인 설치·수리·점검·해체 작업 중지"
    : "✅ 크레인 작업 가능 (순간풍속 10m/s 이하)";
  const gustExtra = `<p class="hsewx-note">${crane}${gmax != null ? `<br>비스마야 24시간 내 최대 순간풍속 예보 <b>${hsewxFmt(gmax, 1)} m/s</b>${gmax > 10 ? " · 작업 계획 시 주의" : ""}` : ""}</p>`;

  // ② 모래먼지 + 시정
  const visRows = HSEWX_SITES.map((s) => {
    const v = data[s.key] ? data[s.key].vis : null; const bd = hsewxBand("vis", v);
    return `<span>${s.name} 시정 <b style="color:${bd.color}">${hsewxFmt(v, 1)} km</b></span>`;
  }).join(" · ");
  const dustAlert = (b.dust != null && b.dust > 150) || (b.vis != null && b.vis < 1)
    ? "🌪 모래폭풍 수준: 옥외작업 중지 검토, 방진마스크 착용, 장비·차량 운행 주의"
    : (b.dust != null && b.dust > 80) || (b.vis != null && b.vis < 5)
      ? "😷 먼지 많음: 방진마스크 착용, 시야 확보 주의" : "";
  const dustExtra = `<p class="hsewx-note">${visRows}${dustAlert ? `<br><b class="hsewx-alert">${dustAlert}</b>` : ""}</p>`;

  // ④ WBGT
  const wb = b.wbgt;
  const wbAdvice = wb == null ? "" : wb >= 31 ? "위험: 옥외 중작업 중지 검토, 매시간 충분한 휴식"
    : wb >= 28 ? "엄중 경계: 작업·휴식 시간 조정, 물·그늘·휴식 철저"
    : wb >= 25 ? "경계: 규칙적인 물 섭취와 휴식" : wb >= 21 ? "주의: 수분 보충" : "거의 안전";
  const wbExtra = `<p class="hsewx-note">비스마야: ${wbAdvice}<br><span class="hsewx-dim">기온·습도로 계산한 그늘 기준 추정치이며, 햇볕 아래에서는 보통 2~3℃ 더 높습니다</span></p>`;

  cards.innerHTML =
    hsewxCard("💨 순간풍속(돌풍)", " m/s", "gust", "gust", 1, data, gustExtra) +
    hsewxCard("🌪 모래먼지", " ㎍/㎥", "dust", "dust", 0, data, dustExtra) +
    hsewxCard("🌫 대기질 지수 (US AQI)", "", "aqi", "aqi", 0, data,
      `<p class="hsewx-note hsewx-dim">미세먼지·오존·가스 농도를 합친 종합 점수 (0~50 좋음 · 51~100 보통 · 101 이상 나쁨)</p>`) +
    hsewxCard("🌡 WBGT 추정 (더위 스트레스)", " ℃", "wbgt", "wbgt", 1, data, wbExtra);

  // 세부 비교표
  const rows = [
    ["기온", "temp", "℃", 1], ["체감온도", "feel", "℃", 1], ["습도", "rh", "%", 0], ["이슬점", "dew", "℃", 1],
    ["평균 풍속", "wind", "m/s", 1], ["순간풍속", "gust", "m/s", 1], ["시정", "vis", "km", 1],
    ["일사량", "rad", "W/㎡", 0], ["구름양", "cloud", "%", 0], ["기압", "pres", "hPa", 0],
    ["미세먼지 PM10", "pm10", "㎍/㎥", 0], ["초미세먼지 PM2.5", "pm25", "㎍/㎥", 0], ["모래먼지", "dust", "㎍/㎥", 0],
    ["연무(에어로졸 광학두께)", "aod", "", 2], ["일산화탄소", "co", "㎍/㎥", 0], ["이산화질소", "no2", "㎍/㎥", 0],
  ];
  document.getElementById("hsewxTable").innerHTML = `
    <thead><tr><th>항목</th>${HSEWX_SITES.map((s) => `<th>${s.name}</th>`).join("")}<th>차이 (비스마야 − 서울)</th></tr></thead>
    <tbody>${rows.map(([label, key, unit, d]) => {
      const a = data.bnc ? data.bnc[key] : null, c = data.sel ? data.sel[key] : null;
      const diff = a != null && c != null ? a - c : null;
      return `<tr><td>${label}${unit ? ` <small>(${unit})</small>` : ""}</td><td>${hsewxFmt(a, d)}</td><td>${hsewxFmt(c, d)}</td>
        <td class="${diff > 0 ? "hsewx-up" : diff < 0 ? "hsewx-down" : ""}">${diff == null ? "–" : (diff > 0 ? "+" : "") + diff.toFixed(d)}</td></tr>`;
    }).join("")}</tbody>`;

  const t = (k) => data[k] && data[k].time ? `${data[k].time.slice(11, 16)}` : "–";
  document.getElementById("hsewxMeta").textContent =
    `Open-Meteo 날씨·대기질 API · 기준 시각: 비스마야 ${t("bnc")} (현지), 서울 ${t("sel")} (현지) · 10분마다 갱신 · ` +
    `크레인 기준: 산업안전보건기준에 관한 규칙(순간풍속 10m/s·20m/s) · WBGT 구간: 일본 환경성 지침 · 먼지 구간: 한국 PM10 예보 기준 준용`;
}

document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => { if (btn.dataset.view === "view-env-weather") loadHsewx(); });
});
setInterval(() => {
  if (document.getElementById("view-env-weather")?.classList.contains("active")) { hsewxLoaded = 0; loadHsewx(); }
}, 10 * 60 * 1000);


/* ---------------- 이라크 보건부·환경부 소식 (구글 Apps Script가 모아 번역한 기사) ---------------- */
let inewsCache = null, inewsAt = 0;

async function loadIraqNews(force) {
  const lists = document.querySelectorAll(".inews-list");
  if (!lists.length) return;
  if (!force && inewsCache && Date.now() - inewsAt < 10 * 60 * 1000) return renderIraqNews(inewsCache);
  let data = null, err = "";
  try {
    const cfg = await (await fetch("work-zones.json", { cache: "no-store" })).json();
    const url = (cfg.appsScriptUrl || "").trim();
    if (!url) throw new Error("Apps Script 주소(appsScriptUrl)가 없습니다");
    const res = await fetch(url + (url.includes("?") ? "&" : "?") + "action=news&t=" + Date.now());
    data = await res.json();
    if (!data.ok) throw new Error(data.error || "불러오기 실패");
  } catch (e) {
    err = e.message;
  }
  // Apps Script 가 안 되면(시간 초과·할당량 등) GitHub 가 하루 두 번 모아 두는 iraq-ministry-news.json 으로 대신 보여 준다
  if (!data || !(data.items || []).some((n) => n.topic === "보건부" || n.topic === "환경부")) {
    try {
      const fb = await (await fetch("iraq-ministry-news.json", { cache: "no-store" })).json();
      const map = { health: "보건부", environment: "환경부" };
      const extra = Object.keys(map).flatMap((k) => (fb[k] || []).map((n) => Object.assign({}, n, { topic: map[k] })));
      if (extra.length) data = { ok: true, items: ((data && data.items) || []).concat(extra), updatedAt: (data && data.updatedAt) || fb.generatedAt, gn: true };
    } catch (e) {}
  }
  if (!data) {
    lists.forEach((l) => { l.innerHTML = `<p class="skeleton">기사를 불러오지 못했습니다 (${escapeHtml(err)})</p>`; });
    return;
  }
  inewsCache = data; inewsAt = Date.now();
  renderIraqNews(data);
}

function renderIraqNews(data) {
  const fmt = (d) => (d || "").slice(0, 16).replace("T", " ");
  document.querySelectorAll(".inews-list").forEach((list) => {
    const items = (data.items || []).filter((n) => n.topic === list.dataset.topic && koReady(n));
    if (!items.length) {
      list.innerHTML = `<p class="skeleton">아직 모은 기사가 없습니다. Apps Script에서 setupNewsTrigger를 한 번 실행하면 6시간마다 모입니다.</p>`;
      return;
    }
    list.innerHTML = items.map((n, i) => {
      const ar = /arab/i.test(n.lang || "");
      const body = (n.bodyKo || "").split(/\n+/).filter(Boolean);
      return `
      <article class="inews-item">
        ${n.image ? `<img class="inews-img" src="${escapeHtml(n.image)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ""}
        <div class="inews-main">
          <div class="inews-meta-row"><span class="inews-date">${escapeHtml(fmt(n.date))}</span><span class="inews-src">${escapeHtml(n.source || "")}</span></div>
          <h3 class="inews-title">${escapeHtml(n.titleKo || n.title)}</h3>
          ${body.length ? `<div class="inews-body${body.join("").length > 260 ? " clamp" : ""}">${body.map((p) => `<p>${escapeHtml(p)}</p>`).join("")}</div>
            ${body.join("").length > 260 ? `<button type="button" class="inews-more">더 보기 ▾</button>` : ""}` : ""}
          <details class="inews-orig"><summary>원문 보기</summary>
            <p ${ar ? 'dir="rtl" lang="ar"' : ""}><b>${escapeHtml(n.title)}</b></p>
            ${n.body ? `<p ${ar ? 'dir="rtl" lang="ar"' : ""}>${escapeHtml(n.body)}</p>` : ""}
            ${n.link ? `<a href="${escapeHtml(n.link)}" target="_blank" rel="noopener noreferrer">원문 기사 페이지 ↗</a>` : ""}
          </details>
        </div>
      </article>`;
    }).join("");
    // 보건부·환경부 목록이 같은 번호를 쓰면 엉뚱한 기사가 펼쳐지므로, 버튼 바로 앞의 본문을 펼친다
    list.querySelectorAll(".inews-more").forEach((b) => b.onclick = () => {
      const el = b.previousElementSibling;
      const open = el.classList.toggle("clamp");
      b.textContent = open ? "더 보기 ▾" : "접기 ▴";
    });
    const meta = list.parentElement.querySelector(".inews-meta");
    if (meta && data.updatedAt) {
      meta.textContent = (data.gn ? "이라크 언론 기사(구글 뉴스 검색)를 모아" : "이라크 언론 기사(GDELT 검색)를 모아") + " 구글 번역으로 한국어로 옮긴 참고 자료입니다 · 번역은 기계 번역이라 어색할 수 있습니다 · 마지막 수집: " +
        new Intl.DateTimeFormat("ko-KR", { timeZone: TIMEZONE, month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(data.updatedAt));
    }
  });
}

document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    if (["view-iraq-moh", "view-iraq-moen", "view-iraq-cd"].includes(btn.dataset.view)) loadIraqNews(false);
  });
});


/* ==========================================================
   보건 > 국내 감염병 현황 (kdca-infectious.json · 질병관리청 전수신고)
   ========================================================== */
const KDCA_GRADE_COLOR = { "제1급": "#e5484d", "제2급": "#f2a93b", "제3급": "#4fb4ff" };
let kdcaLoaded = false;

function kdcaDelta(now, before) {
  const d = now - before;
  if (!before && !now) return '<span class="kdca-flat">–</span>';
  if (d === 0) return '<span class="kdca-flat">0</span>';
  const pct = before ? ` (${d > 0 ? "+" : ""}${Math.round((d / before) * 100)}%)` : "";
  return `<span class="${d > 0 ? "kdca-up" : "kdca-down"}">${d > 0 ? "▲" : "▼"} ${Math.abs(d).toLocaleString()}${pct}</span>`;
}

async function loadKdca() {
  if (kdcaLoaded) return;
  let d;
  try {
    const res = await fetch("kdca-infectious.json", { cache: "no-store" });
    if (!res.ok) throw new Error("없음");
    d = await res.json();
  } catch (e) {
    document.getElementById("kdcaGrades").innerHTML =
      '<p class="skeleton">아직 통계가 없습니다. GitHub Actions에서 "Update KDCA infectious disease stats"를 한 번 실행하면 표시됩니다.</p>';
    return;
  }
  kdcaLoaded = true;
  const bw = d.baseWeek, md = (s) => s.slice(5).replace("-", "/");
  document.getElementById("kdcaWeek").textContent = `· ${bw.label} (${md(bw.start)}~${md(bw.end)}) 기준`;

  // 1급 감염병 경보
  const alert = document.getElementById("kdcaAlert");
  if (d.grade1Recent && d.grade1Recent.length) {
    alert.className = "kdca-alert on";
    alert.innerHTML = `⚠ 최근 4주 제1급 감염병 신고: ` + d.grade1Recent.map((g) =>
      `<b>${escapeHtml(g.name)}</b> ${g.total}건 <small>(${g.weeks.map((w) => escapeHtml(w.week.replace(/^\d+년 /, ""))).join(", ")})</small>`).join(" · ");
  } else {
    alert.className = "kdca-alert ok";
    alert.textContent = "최근 4주간 제1급 감염병(에볼라, 페스트, 탄저 등) 신고 없음";
  }

  // 급별 카드 + 추이 막대
  document.getElementById("kdcaGrades").innerHTML = ["제1급", "제2급", "제3급"].map((g) => {
    const v = d.grades[g] || { base: 0, prev: 0, provisional: 0, trend: [], diseases: 0, outnatn: 0 };
    const max = Math.max(1, ...v.trend);
    const c = KDCA_GRADE_COLOR[g];
    return `<div class="kdca-card" style="--c:${c}">
      <div class="kdca-card-head"><b>${g} 감염병</b><span>${v.diseases}종</span></div>
      <div class="kdca-num">${v.base.toLocaleString()}<small>건</small></div>
      <div class="kdca-delta">전주 대비 ${kdcaDelta(v.base, v.prev)}</div>
      <div class="kdca-bars" title="최근 ${v.trend.length}주 추이">${v.trend.map((t, i) =>
        `<i style="height:${Math.max(4, (t / max) * 100)}%" title="${escapeHtml(d.trendWeeks[i] || "")}: ${t}건"></i>`).join("")}</div>
      <div class="kdca-foot">해외유입 ${v.outnatn}건 · 잠정(${escapeHtml(d.provisionalWeek.label.replace(/^\d+년 /, ""))}) ${v.provisional.toLocaleString()}건</div>
    </div>`;
  }).join("");

  // 상위 감염병 표
  document.getElementById("kdcaTop").innerHTML = `
    <thead><tr><th>#</th><th>감염병</th><th>급</th><th>${escapeHtml(bw.label.replace(/^\d+년 /, ""))}</th><th>전주 대비</th><th>해외유입</th></tr></thead>
    <tbody>${(d.top || []).slice(0, 10).map((t, i) => `<tr>
      <td>${i + 1}</td><td>${escapeHtml(t.name)}</td>
      <td><span class="kdca-grade" style="--c:${KDCA_GRADE_COLOR[t.grade] || "#8996a6"}">${escapeHtml(t.grade.replace("제", ""))}</span></td>
      <td class="num">${t.base.toLocaleString()}</td><td class="num">${kdcaDelta(t.base, t.prev)}</td>
      <td class="num">${t.outnatn ? t.outnatn : "–"}</td></tr>`).join("") || '<tr><td colspan="6">신고 없음</td></tr>'}</tbody>`;

  document.getElementById("kdcaImported").innerHTML = (d.importedRecent4 || []).length
    ? d.importedRecent4.map((m) => `<li><span class="kdca-grade" style="--c:${KDCA_GRADE_COLOR[m.grade] || "#8996a6"}">${escapeHtml(m.grade.replace("제", ""))}</span>${escapeHtml(m.name)}<b>${m.count}건</b></li>`).join("")
    : "<li>최근 4주 해외유입 신고 없음</li>";

  document.getElementById("kdcaMeta").textContent =
    `출처: 질병관리청 전수신고 감염병 발생현황 (공공누리 제4유형) · 신고가 늦게 쌓이므로 진행 중인 주의 2주 전(${bw.label})을 기준으로 봅니다 · 마지막 수집: ` +
    new Intl.DateTimeFormat("ko-KR", { timeZone: TIMEZONE, month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(d.generatedAt));
}

document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => { if (btn.dataset.view === "view-health-kdca") loadKdca(); });
});


/* ==========================================================
   배경 사진 살리기
   ① 탭을 누르면 배경이 잠깐 보인 뒤 카드들이 차례로 떠오른다
   ② '배경 보기' 버튼: 누르면 카드가 사라지고 사진만 보인다 (다시 누르거나 Esc로 복귀)
   ③ 상황실 화면을 3분 동안 아무도 만지지 않으면 카드가 서서히 사라져 사진이 보이고,
      마우스를 움직이면 다시 나타난다
   ========================================================== */
(function backgroundShowcase() {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const IDLE_MS = 3 * 60 * 1000;

  // ① 카드 차례로 나타나기
  function playEnter(view) {
    if (!view || reduce) return;
    view.querySelectorAll(".grid > .panel").forEach((p, i) => p.style.setProperty("--i", i));
    view.classList.remove("view-enter");
    void view.offsetWidth; // 애니메이션 다시 시작
    view.classList.add("view-enter");
  }
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => playEnter(document.getElementById(btn.dataset.view)));
  });
  playEnter(document.querySelector(".view.active")); // 처음 열 때도

  // ② 배경 보기 버튼
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "bg-peek-btn";
  btn.textContent = "🖼 배경 보기";
  btn.title = "카드를 잠시 숨기고 배경 사진을 봅니다 (Esc로 복귀)";
  // 위쪽 메뉴줄(언어·패밀리사이트 옆)에 둔다. 없으면 예전처럼 화면 오른쪽 아래
  const slot = document.getElementById("setPeekSlot"), rg = document.getElementById("tabbarRightGroup");
  if (slot) { btn.className = "set-item bg-peek-btn"; btn.innerHTML = "🖼 배경 보기<small>카드를 잠시 숨기고 배경 사진 보기 (Esc 로 복귀)</small>"; slot.appendChild(btn); }
  else if (rg) { btn.classList.add("in-bar"); rg.insertBefore(btn, rg.querySelector(".family-site")); } else document.body.appendChild(btn);
  let manual = false;
  function setReveal(on, byUser) {
    manual = on && byUser;
    document.body.classList.toggle("bg-reveal", on);
    if (slot) btn.innerHTML = on ? "↩ 정보 보기<small>숨긴 카드를 다시 보이기</small>" : "🖼 배경 보기<small>카드를 잠시 숨기고 배경 사진 보기 (Esc 로 복귀)</small>";
    else btn.textContent = on ? "↩ 정보 보기" : "🖼 배경 보기";
    document.dispatchEvent(new CustomEvent("hse-reveal", { detail: on }));
    if (!on) playEnter(document.querySelector(".view.active"));
  }
  btn.addEventListener("click", (e) => { e.stopPropagation(); setReveal(!document.body.classList.contains("bg-reveal"), true); });
  window.hseSetReveal = setReveal;
  // 배경 보기 중에 다른 탭(대분류·소분류)을 누르면 배경 보기를 풀고 그 탭의 정보를 보여 준다
  document.addEventListener("click", (e) => {
    if (document.body.classList.contains("bg-reveal") && e.target.closest(".tab-btn, .group-btn")) setReveal(false);
  }, true);
  window.hsePlayEnter = () => playEnter(document.querySelector(".view.active"));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && document.body.classList.contains("bg-reveal")) setReveal(false); });

  // ③ 오래 안 만지면 자동으로 배경 보이기
  let idleTimer = null;
  function wake() {
    if (window.hseKiosk && window.hseKiosk.running) { window.hseKiosk.stop(); }
    else if (document.body.classList.contains("bg-reveal") && !manual) setReveal(false);
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
      if (document.body.classList.contains("bg-reveal")) return;
      // 상황실 순환 모드가 있으면 그걸로, 없으면 배경만 보여 주기
      if (window.hseKiosk) window.hseKiosk.start(); else setReveal(true, false);
    }, IDLE_MS);
  }
  ["mousemove", "mousedown", "keydown", "touchstart", "wheel"].forEach((ev) =>
    document.addEventListener(ev, wake, { passive: true }));
  wake();
})();

/* 배경 사진이 배너 바로 아래에서 시작하도록 배너 높이를 CSS(--hdr)에 알려 준다 */
(function syncHeaderHeight() {
  const bar = document.querySelector(".topbar");
  if (!bar) return;
  const set = () => document.documentElement.style.setProperty("--hdr", bar.getBoundingClientRect().height + "px");
  set();
  window.addEventListener("resize", set);
  if (window.ResizeObserver) new ResizeObserver(set).observe(bar);
})();


/* ==========================================================
   배경 특수효과 (발표·상황실 모니터용)
   1) 실제 날씨 효과: 비스마야 현재 날씨에 따라 모래바람·빗줄기·아지랑이·밤하늘
   2) 상황실 순환 모드: 3분 동안 아무도 안 만지면 탭 사진이 바뀌며 핵심 숫자를 크게 보여 줌
   3) 사진 전환: 탭을 바꾸면 사진이 스르르 겹치며 넘어가고, 평소엔 아주 천천히 확대(켄 번즈)
   4) 첫 화면 인트로: 로고·상황실 이름이 잠깐 나타났다 사라지고 숫자가 올라감
   5) 경보 테두리: 중요한 경보가 있을 때만 화면 가장자리가 붉게 숨 쉬듯 빛남
   - 미리 보기: 주소 끝에 ?fx=dust 또는 ?fx=rain,night,heat,alert 를 붙이면 날씨와 상관없이 효과를 볼 수 있음
   - 컴퓨터에서 '움직임 줄이기'를 켠 사용자에게는 움직이는 효과를 끔
   ========================================================== */
(function hseEffects() {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const params = new URLSearchParams(location.search);
  const forced = new Set((params.get("fx") || "").split(",").map((x) => x.trim()).filter(Boolean));
  const fetchJson = (u) => fetch(u, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null);

  /* ---------- 3) 사진 전환(크로스페이드) ---------- */
  const fadeLayer = document.createElement("div");
  fadeLayer.className = "bg-fade-layer";
  document.body.appendChild(fadeLayer);
  function crossfadeSnapshot() {
    if (reduce) return;
    const cs = getComputedStyle(document.body, "::before");
    fadeLayer.style.transition = "none";
    fadeLayer.style.backgroundImage = cs.backgroundImage;
    fadeLayer.style.backgroundSize = cs.backgroundSize;
    fadeLayer.style.backgroundPosition = cs.backgroundPosition;
    fadeLayer.style.transform = cs.transform === "none" ? "" : cs.transform;
    fadeLayer.style.opacity = "1";
    void fadeLayer.offsetWidth;
    requestAnimationFrame(() => {
      fadeLayer.style.transition = "opacity 1s ease";
      fadeLayer.style.opacity = "0";
    });
  }
  // 탭 버튼이 배경을 바꾸기 '전에' 지금 사진을 찍어 둔다 (캡처 단계에서 먼저 실행)
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest(".tab-btn");
    if (b && !b.classList.contains("active")) crossfadeSnapshot();
  }, true);

  /* ---------- 1) 실제 날씨 효과 ---------- */
  const canvas = document.createElement("canvas");
  canvas.className = "wx-canvas";
  document.body.appendChild(canvas);
  const ctx = canvas.getContext("2d");
  const chip = document.createElement("div");
  chip.className = "wx-chip";
  chip.hidden = true;
  document.body.appendChild(chip);

  const wx = { dust: 0, rain: 0, heat: 0, night: false, windTo: 90, windSpeed: 3, raw: null };
  let parts = [], stars = [], W = 0, H = 0, dpr = 1;

  function resize() {
    dpr = Math.min(1.5, window.devicePixelRatio || 1);
    const r = canvas.getBoundingClientRect();
    W = r.width; H = r.height;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    stars = Array.from({ length: 90 }, () => ({ x: Math.random() * W, y: Math.random() * H * 0.45, r: Math.random() * 1.2 + 0.3, p: Math.random() * 6 }));
    spawn();
  }

  function spawn() {
    const n = Math.round(wx.dust * 260) + Math.round(wx.rain * 180);
    parts = Array.from({ length: n }, (_, i) => newPart(i < Math.round(wx.dust * 260) ? "dust" : "rain", true));
  }
  function newPart(kind, anywhere) {
    const p = { kind, x: Math.random() * W, y: anywhere ? Math.random() * H : -20 };
    if (kind === "dust") {
      p.r = Math.random() * 1.8 + 0.6; p.a = Math.random() * 0.45 + 0.15;
      p.v = 0.6 + Math.random() * 0.8; p.wob = Math.random() * 6;
      p.streak = Math.random() < 0.18;
    } else {
      p.len = 14 + Math.random() * 12; p.v = 0.8 + Math.random() * 0.5;
    }
    return p;
  }

  function wind() {
    const rad = (wx.windTo * Math.PI) / 180; // 바람이 '불어 가는' 방향
    const speed = 25 + wx.windSpeed * 14;
    return { vx: Math.sin(rad) * speed, vy: -Math.cos(rad) * speed * 0.25 }; // 옆에서 보는 화면이라 세로 움직임은 약하게
  }

  let last = 0, running = false;
  function frame(t) {
    if (!running) return;
    const dt = Math.min(0.05, (t - last) / 1000 || 0); last = t;
    ctx.clearRect(0, 0, W, H);

    if (wx.night) {
      ctx.fillStyle = "rgba(4, 10, 30, 0.38)"; ctx.fillRect(0, 0, W, H);
      stars.forEach((s) => {
        const a = 0.35 + 0.35 * Math.sin(t / 900 + s.p);
        ctx.fillStyle = `rgba(255,255,255,${a.toFixed(3)})`;
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
      });
    }
    if (wx.heat > 0) {
      ctx.fillStyle = `rgba(255, 140, 40, ${(0.05 * wx.heat).toFixed(3)})`; ctx.fillRect(0, 0, W, H);
      // 아지랑이: 아래에서 위로 천천히 올라가는 일렁이는 띠
      for (let k = 0; k < 7; k++) {
        const baseY = H - ((t / 40 + k * (H / 7)) % (H * 0.9));
        ctx.beginPath();
        for (let x = 0; x <= W; x += 24) {
          const y = baseY + Math.sin(x / 70 + t / 500 + k) * 6;
          x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        ctx.strokeStyle = `rgba(255, 220, 170, ${(0.05 * wx.heat).toFixed(3)})`;
        ctx.lineWidth = 10; ctx.stroke();
      }
    }
    if (wx.dust > 0) {
      ctx.fillStyle = `rgba(196, 150, 80, ${(0.16 * wx.dust).toFixed(3)})`; ctx.fillRect(0, 0, W, H);
    }

    const w = wind();
    parts.forEach((p, i) => {
      if (p.kind === "dust") {
        p.x += w.vx * p.v * dt; p.y += (w.vy * p.v + Math.sin(t / 700 + p.wob) * 6) * dt;
        if (p.streak) {
          ctx.strokeStyle = `rgba(222, 190, 135, ${(p.a * 0.5).toFixed(3)})`; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - w.vx * 0.35, p.y - w.vy * 0.35); ctx.stroke();
        } else {
          ctx.fillStyle = `rgba(222, 190, 135, ${p.a.toFixed(3)})`;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
        }
      } else {
        const vx = w.vx * 0.6, vy = 700 * p.v;
        p.x += vx * dt; p.y += vy * dt;
        ctx.strokeStyle = "rgba(190, 210, 235, 0.35)"; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - vx * 0.03, p.y - p.len); ctx.stroke();
      }
      if (p.x < -40 || p.x > W + 40 || p.y > H + 30 || p.y < -60) {
        const np = newPart(p.kind, false);
        if (p.kind === "dust") { np.x = w.vx >= 0 ? -20 : W + 20; np.y = Math.random() * H; }
        else { np.x = Math.random() * (W + 200) - 100; }
        parts[i] = np;
      }
    });
    requestAnimationFrame(frame);
  }
  function start() {
    const active = wx.dust > 0 || wx.rain > 0 || wx.heat > 0 || wx.night;
    canvas.style.display = active ? "" : "none";
    if (!active || reduce) { running = false; if (!active) ctx.clearRect(0, 0, W, H); return; }
    if (!running) { running = true; last = 0; requestAnimationFrame(frame); }
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) running = false; else start();
  });
  window.addEventListener("resize", () => { resize(); });

  const DIRS = ["북", "북동", "동", "남동", "남", "남서", "서", "북서"];
  async function loadWeather() {
    const lat = typeof BISMAYAH_LAT !== "undefined" ? BISMAYAH_LAT : 33.193;
    const lon = typeof BISMAYAH_LON !== "undefined" ? BISMAYAH_LON : 44.618;
    const [w, a] = await Promise.all([
      fetchJson(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&wind_speed_unit=ms&current=temperature_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m`),
      fetchJson(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=dust,pm10`),
    ]);
    const c = (w && w.current) || {}, q = (a && a.current) || {};
    wx.raw = { temp: c.temperature_2m, feel: c.apparent_temperature, isDay: c.is_day, gust: c.wind_gusts_10m, dust: q.dust, pm10: q.pm10, wind: c.wind_speed_10m, dir: c.wind_direction_10m };
    window.hseWx = wx.raw;
    window.dispatchEvent(new CustomEvent("hse-weather", { detail: wx.raw }));
    const code = c.weather_code || 0;
    const rainy = (c.precipitation || 0) > 0.05 || (code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95;
    wx.dust = Math.max(0, Math.min(1, ((q.dust || 0) - 40) / 200, ((q.pm10 || 0) - 120) / 300));
    wx.rain = rainy ? 1 : 0;
    wx.heat = c.temperature_2m >= 40 ? Math.min(1, (c.temperature_2m - 38) / 8) : 0;
    wx.night = c.is_day === 0;
    wx.windTo = ((c.wind_direction_10m || 270) + 180) % 360;
    wx.windSpeed = c.wind_speed_10m || 3;
    applyForced();
    resize(); start(); updateChip(); checkAlerts();
  }
  function applyForced() {
    if (forced.has("dust")) wx.dust = Math.max(wx.dust, 0.85);
    if (forced.has("rain")) wx.rain = 1;
    if (forced.has("heat")) wx.heat = 1;
    if (forced.has("night")) wx.night = true;
  }
  function updateChip() {
    const r = wx.raw || {};
    const tags = [];
    if (wx.dust > 0) tags.push("모래바람");
    if (wx.rain) tags.push("비");
    if (wx.heat > 0) tags.push("폭염 아지랑이");
    if (wx.night) tags.push("밤");
    if (!tags.length) { chip.hidden = true; return; }
    const dir = r.dir != null ? DIRS[Math.round(r.dir / 45) % 8] + "풍 " : "";
    chip.hidden = false;
    chip.innerHTML = `<i></i>현장 실시간 효과 · ${tags.join(" · ")}${r.temp != null ? ` · ${Math.round(r.temp)}℃` : ""}${r.wind != null ? ` · ${dir}${r.wind.toFixed(1)}m/s` : ""}${forced.size ? " <b>(미리 보기)</b>" : ""}`;
  }

  /* ---------- 5) 경보 테두리 ---------- */
  const glow = document.createElement("div");
  glow.className = "alert-glow";
  glow.hidden = true;
  const glowChip = document.createElement("div");
  glowChip.className = "alert-chip";
  glowChip.hidden = true;
  document.body.appendChild(glow);
  document.body.appendChild(glowChip);
  async function checkAlerts() {
    const reasons = [];
    const [kd, fi] = await Promise.all([fetchJson("kdca-infectious.json"), fetchJson("fires.json")]);
    if (kd && kd.grade1Recent && kd.grade1Recent.length) reasons.push(`제1급 감염병 신고: ${kd.grade1Recent.map((g) => g.name).join(", ")}`);
    const fiNear = fi ? (fi.fires || []).filter((f) => !f.persistent && f.hoursAgo <= 24 && f.distanceKm <= FIRE_ALERT_KM).length : 0;
    if (fiNear > 0) reasons.push(`현장 ${FIRE_ALERT_KM}km 내 신규 화재 ${fiNear}건`);
    const r = wx.raw || {};
    if (r.gust > 10) reasons.push(`순간풍속 ${r.gust.toFixed(1)}m/s (크레인 작업 제한)`);
    if (r.dust > 150) reasons.push("모래폭풍 수준 먼지");
    // 최근 48시간 현장 반경 300km 안 규모 5.0 이상 지진
    try {
      const since = new Date(Date.now() - 2 * 86400000).toISOString();
      const lat = typeof BISMAYAH_LAT !== "undefined" ? BISMAYAH_LAT : 33.193, lon = typeof BISMAYAH_LON !== "undefined" ? BISMAYAH_LON : 44.618;
      const eq = await fetchJson(`https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&starttime=${since}&latitude=${lat}&longitude=${lon}&maxradiuskm=300&minmagnitude=5`);
      if (eq && eq.features && eq.features.length) reasons.push(`현장 300km 내 규모 ${Math.max(...eq.features.map((f) => f.properties.mag)).toFixed(1)} 지진`);
    } catch (e) { /* 무시 */ }
    if (forced.has("alert") && !reasons.length) reasons.push("경보 미리 보기");
    const on = reasons.length > 0;
    glow.hidden = !on; glowChip.hidden = !on;
    glow.classList.toggle("still", reduce);
    if (on) glowChip.innerHTML = `<b>경보</b> ${reasons.map((x) => `<span>${x}</span>`).join("")}`;
  }

  /* ---------- 4) 첫 화면 인트로 ---------- */
  /* 인트로 사진 슬라이드: assets/intro-1.jpg ~ intro-6.jpg (또는 .webp) 를 넣으면 로고 앞에 순서대로 나온다.
     자막은 아래 목록 순서대로 붙는다 (사진 수보다 적으면 남는 사진은 자막 없이). */
  const INTRO_CAPTIONS = [
    { big: "SAFETY", small: "안전" },
    { big: "HEALTH", small: "보건" },
    { big: "ENVIRONMENT", small: "환경" },
    { big: "FIRE", small: "소방" },
    { big: "BISMAYAH", small: "비스마야 신도시" },
    { big: "ZERO ACCIDENT", small: "무재해" },
  ];
  const SLIDE_MS = 1300;

  /* 위성사진 타임랩스: 착공 후 매년 한 장씩 비스마야를 찍은 위성사진(Esri Wayback 보관본)을 인트로 맨 앞에 보여 준다.
     2014년부터 보관본이 있어 그 해부터 올해까지 나온다. 끄려면 false 로. */
  const INTRO_SATELLITE = true;
  const SAT_CENTER = [33.192, 44.622], SAT_ZOOM = 15, SAT_COLS = 4, SAT_ROWS = 3;
  const CONSTRUCTION_YEAR = 2012;

  function satTileXY(lat, lon, z) {
    const n = 2 ** z, rad = (lat * Math.PI) / 180;
    return [Math.floor(((lon + 180) / 360) * n), Math.floor(((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n)];
  }

  // 받은 위성사진은 여기 쌓인다 (시간 안에 다 못 받아도 받은 만큼은 보여 주기 위해)
  const satDone = [];
  // 직접 넣은 연도별 위성사진: assets/sat-2012.jpg … sat-2026.jpg (.webp 도 가능)
  // 구글 어스 프로의 '과거 이미지'로 캡처한 사진 등을 넣으면 그 해는 이 사진을 우선 쓴다 (2012·2013년도 가능)
  async function loadManualSatYears(onEach) {
    const thisYear = new Date().getFullYear();
    const load = (src) => new Promise((res) => {
      const im = new Image();
      im.onload = () => (im.decode ? im.decode().catch(() => {}) : Promise.resolve()).then(() => res(im));
      im.onerror = () => res(null);
      im.src = src;
    });
    const out = {};
    await Promise.all(Array.from({ length: thisYear - CONSTRUCTION_YEAR + 1 }, (_, k) => CONSTRUCTION_YEAR + k).map(async (y) => {
      // 가벼운 WebP 를 먼저 찾고, 없으면 JPG
      const im = (await load(`assets/sat-${y}.webp`)) || (await load(`assets/sat-${y}.jpg`));
      if (onEach) onEach();
      if (!im) return;
      const cv = document.createElement("canvas");
      cv.width = im.naturalWidth; cv.height = im.naturalHeight;
      cv.getContext("2d").drawImage(im, 0, 0);
      out[y] = { year: y, canvas: cv, manual: true };
    }));
    return out;
  }

  // 위성 타일이 이전 해와 똑같은지(그 사이 새 위성사진이 없었는지) 확인용 지문
  async function tileFingerprint(url) {
    try {
      const buf = new Uint8Array(await (await fetch(url)).arrayBuffer());
      let h = 2166136261;
      for (let i = 0; i < buf.length; i += 7) { h ^= buf[i]; h = Math.imul(h, 16777619); }
      return `${buf.length}:${h >>> 0}`;
    } catch (e) { return null; } // 확인이 안 되면 그냥 보여 준다
  }

  async function loadSatelliteYears(onProgress) {
    if (!INTRO_SATELLITE) return [];
    const yearsNeeded = new Date().getFullYear() - CONSTRUCTION_YEAR + 1;
    const manual = await loadManualSatYears(onProgress);
    if (Object.keys(manual).length) console.info("[인트로] 직접 넣은 위성사진 연도:", Object.keys(manual).join(", "));
    Object.values(manual).forEach((f) => satDone.push(f)); // 시간이 모자라도 직접 넣은 사진은 꼭 나오게
    // 모든 해의 사진이 저장소에 있으면 외부 위성 서버에 접속하지 않는다 (회사망이 느리거나 막혀도 인트로가 온전히 나오게)
    if (Object.keys(manual).length >= yearsNeeded) return Object.values(manual).sort((a, b) => a.year - b.year);
    let cfg;
    try {
      cfg = await (await fetch("https://s3-us-west-2.amazonaws.com/config.maptiles.arcgis.com/waybackconfig.json")).json();
      console.info("[인트로] 위성 보관본 목록 받음:", Object.keys(cfg).length, "개");
    } catch (e) {
      console.warn("[인트로] 위성 보관본 목록을 못 받음 (네트워크/보안 차단 가능)", e);
      return Object.values(manual).sort((a, b) => a.year - b.year);
    }
    // 해마다 7월 1일에 가장 가까운 보관본 하나씩
    const rel = Object.entries(cfg).map(([num, v]) => {
      const m = String(v.itemTitle || "").match(/(\d{4})-(\d{2})-(\d{2})/);
      return m ? { num, date: new Date(`${m[1]}-${m[2]}-${m[3]}`), year: +m[1], url: v.itemURL } : null;
    }).filter(Boolean);
    const thisYear = new Date().getFullYear();
    let picks = [];
    for (let y = CONSTRUCTION_YEAR; y <= thisYear; y++) {
      if (manual[y]) continue; // 직접 넣은 사진이 있는 해는 건너뜀
      const c = rel.filter((r) => r.year === y);
      if (!c.length) continue;
      const target = new Date(`${y}-07-01`).getTime();
      picks.push(c.sort((a, b) => Math.abs(a.date - target) - Math.abs(b.date - target))[0]);
    }
    const [cx, cy] = satTileXY(SAT_CENTER[0], SAT_CENTER[1], SAT_ZOOM);
    const x0 = cx - Math.floor(SAT_COLS / 2), y0 = cy - Math.floor(SAT_ROWS / 2);
    // 보관본이 해마다 있어도 현장 위성사진은 몇 년에 한 번만 바뀌는 경우가 많다.
    // 가운데 타일의 지문을 비교해서, 앞 해와 똑같은 사진인 해는 뺀다 (같은 장면 반복 방지)
    const fps = await Promise.all(picks.map((p) => tileFingerprint(p.url.replace("{level}", SAT_ZOOM).replace("{row}", cy).replace("{col}", cx))));
    let lastFp = null;
    picks = picks.filter((p, i) => {
      if (fps[i] && fps[i] === lastFp) { console.info(`[인트로] ${p.year}년은 앞 해와 같은 위성사진이라 건너뜀`); return false; }
      if (fps[i]) lastFp = fps[i];
      return true;
    });
    const loadImg = (src) => new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
    console.info("[인트로] 사용할 연도:", picks.map((p) => p.year).join(", "));
    const frames = await Promise.all(picks.map(async (p) => {
      const tiles = [];
      for (let r = 0; r < SAT_ROWS; r++) for (let c = 0; c < SAT_COLS; c++) {
        const url = p.url.replace("{level}", SAT_ZOOM).replace("{row}", y0 + r).replace("{col}", x0 + c);
        tiles.push(loadImg(url).then((im) => ({ im, r, c })));
      }
      const got = await Promise.all(tiles);
      if (got.some((t) => !t.im)) return null;
      const cv = document.createElement("canvas");
      cv.width = SAT_COLS * 256; cv.height = SAT_ROWS * 256;
      const g = cv.getContext("2d");
      got.forEach((t) => g.drawImage(t.im, t.c * 256, t.r * 256));
      const fr = { year: p.year, canvas: cv };
      satDone.push(fr);
      return fr;
    }));
    const all = frames.filter(Boolean).concat(Object.values(manual)).sort((a, b) => a.year - b.year);
    console.info("[인트로] 위성사진 준비 완료:", all.map((f) => f.year + (f.manual ? "(직접)" : "")).join(", "));
    return all;
  }

  function loadIntroImages() {
    // 사진을 미리 받아서 '디코딩'까지 끝내 둔다 (슬라이드 도중 버벅이지 않게)
    const tryLoad = (src) => new Promise((res) => {
      const im = new Image();
      im.onload = () => (im.decode ? im.decode().catch(() => {}) : Promise.resolve()).then(() => res(src));
      im.onerror = () => res(null);
      im.src = src;
    });
    return Promise.all([1, 2, 3, 4, 5, 6].map(async (n) =>
      (await tryLoad(`assets/intro-${n}.jpg`)) || (await tryLoad(`assets/intro-${n}.webp`))))
      .then((list) => list.filter(Boolean));
  }

  function intro() {
    // index.html 머리말이 첫 화면을 가려 둔 표시(intro-pending)를 인트로가 뜨는 순간(또는 안 뜨면 바로) 지운다
    const unhide = () => document.documentElement.classList.remove("intro-pending");
    let seen = false;
    try { seen = sessionStorage.getItem("hseIntroSeen") === "1"; } catch (e) {}
    const NEWI = { boot: "hseBootIntro", build: "hseBuildIntro", board: "hseBoardIntro", drone: "hseDroneIntro", crane: "hseCraneIntro", sky: "hseSkyIntro", pledge: "hsePledgeIntro", kinetic: "hseKineticIntro" };   // intro2.js · intro3.js
    const forced = ["1", "day", "city", "film", "classic"].concat(Object.keys(NEWI)).includes(params.get("intro") || "");
    let pick = "auto"; try { pick = localStorage.getItem("hseIntroPick") || "auto"; } catch (e) {}   // ⚙ 설정 › 인트로 (intro2.js)
    if ((seen && !forced) || reduce || (pick === "off" && !forced)) { unhide(); return; }
    // '봤음' 표시는 인트로가 끝난 뒤에 남긴다 (준비 중에 새로고침하면 다시 처음부터 보이게)
    const el = document.createElement("div");
    el.className = "hse-intro";
    el.innerHTML = `<div class="hse-intro-slides"></div><div class="hse-intro-capbox"></div><div class="hse-intro-flash"></div>
    <div class="hse-intro-inner">
      <div class="hse-intro-logo hse-intro-word">한화</div>
      <div class="hse-intro-title">비스마야 안전보건환경 상황실</div>
      <div class="hse-intro-sub">BISMAYAH NEW CITY PROJECT · HSE SITUATION ROOM</div>
      <div class="hse-intro-line"></div>
    </div>`;
    document.body.appendChild(el);
    unhide();
    let finished = false, timers = [];
    const done = () => {
      if (finished) return;
      finished = true;
      try { sessionStorage.setItem("hseIntroSeen", "1"); } catch (e) {}
      timers.forEach(clearTimeout);
      try { if (el.__onDone) el.__onDone(); } catch (e) {}
      el.classList.add("out");
      setTimeout(() => el.remove(), 1100);
      // 숫자를 0부터 다시 올린다 (인트로에 가려 처음 올라가는 걸 못 봤으므로)
      ["incidentFreeDays", "constructionDays"].forEach((id) => {
        const n = document.getElementById(id);
        const target = n ? parseInt(String(n.textContent).replace(/[^\d]/g, ""), 10) : 0;
        if (n && target > 0 && typeof animateCount === "function") animateCount(n, target);
      });
      if (window.hsePlayEnter) window.hsePlayEnter();
    };
    el.addEventListener("click", done, { once: true });
    // 오른쪽 아래 '인트로 생략' 버튼 (준비 막대가 도는 동안부터 보인다)
    const skip = document.createElement("button");
    skip.type = "button"; skip.className = "hse-intro-skip";
    skip.innerHTML = `인트로 생략 <span aria-hidden="true">›</span>`;
    skip.addEventListener("click", (e) => { e.stopPropagation(); done(); });
    el.appendChild(skip);
    // 인트로 고르기: ?intro=city → '도시가 지어지는 미니어처', ?intro=classic → 기존 인트로, 그 밖에는 날짜에 따라 번갈아
    // 기본 인트로 = 키네틱 타이포 (⚙ 설정 › 인트로 에서 다른 것 고르기, 예전 인트로는 ?intro=classic / film / city / build 로만)
    const im = (params.get("intro") && params.get("intro") !== "1") ? params.get("intro") : (NEWI[pick] ? pick : "kinetic");
    const doy = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0)) / 864e5);
    const mode = im === "film" ? "film" : (im === "city" || im === "day") ? "city" : im === "classic" ? "classic" : (doy % 2 === 0 ? "film" : "classic");
    // 새 인트로 (intro2.js — script.js 다음에 읽히므로, 아직이면 페이지 읽기가 끝난 뒤 시작)
    if (NEWI[im]) {
      const fn = NEWI[im];
      const go = () => { if (typeof window[fn] === "function") window[fn](el, done, timers); else done(); };
      if (typeof window[fn] === "function") go(); else if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", go, { once: true }); else setTimeout(go, 0);
      return;
    }
    if (mode === "film" && typeof hseFilmIntro === "function") { hseFilmIntro(el, done, timers); return; }
    if (mode === "city" && typeof hseCityIntro === "function") { hseCityIntro(el, done, timers); return; }
    // 로고 장면: '한화'를 용접으로 새긴 뒤 → 글자·제목이 나타나고 → 2.3초 뒤 끝
    const showLogo = () => {
      const word = el.querySelector(".hse-intro-word");
      let shown = false;
      const reveal = () => { if (shown) return; shown = true; el.classList.add("show-logo"); timers.push(setTimeout(done, 3200)); };
      if (!word || typeof hseWeldWord !== "function") return reveal();
      // 사진·연도 글자가 완전히 어두워진 뒤에 용접을 시작한다 (겹쳐 보이지 않게)
      el.classList.add("logo-stage");
      el.querySelector(".hse-intro-capbox").innerHTML = "";
      timers.push(setTimeout(() => { try { hseWeldWord(el, word, reveal); } catch (e) { reveal(); } }, 750));
      timers.push(setTimeout(reveal, 8500)); // 혹시 멈춰도 넘어가게
    };

    // ---- 인트로 준비: 필요한 사진·지구본을 '다' 받을 때까지 진행 막대를 보여 주고, 다 받으면 처음부터 끝까지 재생 ----
    // (회사망이 느려도 인트로가 중간중간 빠지지 않게. 그래도 90초가 넘으면 받은 것만으로 시작)
    const MAX_WAIT = 90000;
    const load = document.createElement("div");
    load.className = "hse-intro-load";
    load.innerHTML = `<div class="hil-bar"><i></i></div><div class="hil-txt">최적화 중… <b>0%</b></div>`;
    el.appendChild(load);
    const yearsN = Math.max(1, new Date().getFullYear() - CONSTRUCTION_YEAR + 1);
    const total = (INTRO_SATELLITE ? yearsN : 0) + 3;   // 위성사진 해마다 + 지구본 + 인트로 사진 + 페이지
    let doneN = 0;
    const tick = () => {
      doneN = Math.min(total, doneN + 1);
      const pct = Math.round((doneN / total) * 100);
      load.querySelector("i").style.width = pct + "%";
      load.querySelector("b").textContent = pct + "%";
    };
    const capWait = (pr) => Promise.race([pr, new Promise((r) => setTimeout(() => r(null), MAX_WAIT))]);
    const pageReady = new Promise((res) => {
      if (document.readyState === "complete") res(); else window.addEventListener("load", res, { once: true });
      setTimeout(res, 8000); // 페이지 자체는 8초까지만 기다린다 (인트로가 화면을 덮고 있으므로)
    }).then(() => tick());
    const satReady = capWait(loadSatelliteYears(() => tick())).then((res) => {
      const list = (res || satDone).filter(Boolean).sort((a, b) => a.year - b.year);
      if (!res) console.warn("[인트로] 시간 안에 다 못 받아서 받은 것만 사용:", list.length, "장");
      return list.length >= 2 ? list : [];
    });
    // 3D 지구본 준비 (지도 그리기 도구 + 세계 지도)
    // (지구본 코드는 파일 뒤쪽에 있어서, 이 줄이 실행된 '다음 순간'에 찾아야 한다)
    const globeReady = capWait(Promise.resolve().then(() => (window.hseLoadGlobe ? window.hseLoadGlobe() : null))).then((g) => { tick(); return g; });
    const photosReady = loadIntroImages().then((x) => { tick(); return x; });
    Promise.all([photosReady, satReady, pageReady, globeReady]).then(([imgs, sats, , globe]) => new Promise((r) => setTimeout(() => r([imgs, sats, globe]), 350))).then(([imgs, sats, globe]) => {
      load.classList.add("done");
      setTimeout(() => load.remove(), 500);
      if (finished) return;
      const goPhotos = () => runPhotoSlides(imgs);
      const goSat = () => { if (sats && sats.length) runSatellite(sats, goPhotos); else goPhotos(); };
      if (globe && window.hseRunGlobe) window.hseRunGlobe(el, globe, goSat, () => finished); else goSat();
    });

    // 위성사진 타임랩스: 해마다 0.9초씩, 연도를 크게
    function runSatellite(sats, next) {
      const box = el.querySelector(".hse-intro-slides");
      const capbox = el.querySelector(".hse-intro-capbox");
      const credit = document.createElement("div");
      credit.className = "sat-credit";
      credit.textContent = sats.some((f) => f.manual)
        ? "위성사진: Google Earth (Airbus·Maxar 등) · 비스마야 신도시"
        : "위성사진: Esri World Imagery Wayback (Maxar 등) · 비스마야 신도시";
      el.appendChild(credit);
      let i = 0;
      const step = () => {
        if (finished) return;
        if (i >= sats.length) { credit.remove(); next(); return; }
        const s = sats[i];
        const wrap = document.createElement("div");
        wrap.className = "sat-frame";
        wrap.appendChild(s.canvas);
        box.appendChild(wrap);
        while (box.children.length > 2) box.removeChild(box.firstChild);
        const yrs = s.year - CONSTRUCTION_YEAR;
        capbox.innerHTML = `<div class="hse-intro-cap sat"><b>${s.year}</b><span>${yrs <= 0 ? "착공" : `착공 ${yrs}년차`}</span></div>`;
        i++;
        // 장 수가 많으면 한 장을 짧게 (전체가 8초 안팎이 되도록, 한 장 0.45~0.9초)
        const per = Math.max(450, Math.min(900, Math.round(8000 / sats.length)));
        timers.push(setTimeout(step, i === sats.length ? 1500 : per));
      };
      step();
    }

    function runPhotoSlides(imgs) {
      if (finished) return;
      if (!imgs.length) {
        el.querySelector(".hse-intro-slides").classList.add("fade");
        el.querySelector(".hse-intro-capbox").innerHTML = "";
        return showLogo();
      }
      const box = el.querySelector(".hse-intro-slides");
      const flash = el.querySelector(".hse-intro-flash");
      const dirs = ["dir-l", "dir-r", "dir-u", "dir-d"]; // 슬라이드마다 다른 방향으로 확대·이동
      // 슬라이드를 하나씩 이어서 보여 준다. 다음 장은 '이번 장 화면 전환이 실제로 시작된 때'부터 시간을 잰다
      // (컴퓨터가 바쁠 때 전환이 늦게 시작돼도 장면이 겹치거나 건너뛰지 않게)
      const capbox = el.querySelector(".hse-intro-capbox");
      const showSlide = (i) => {
        if (finished) return;
        if (i >= imgs.length) {
          box.classList.add("fade"); capbox.innerHTML = ""; showLogo();
          return;
        }
        const cap = INTRO_CAPTIONS[i];
        const sl = document.createElement("div");
        sl.className = `hse-intro-slide ${dirs[i % dirs.length]}`;
        sl.style.backgroundImage = `url('${imgs[i]}')`;
        box.appendChild(sl);
        capbox.innerHTML = cap ? `<div class="hse-intro-cap"><b>${cap.big}</b><span>${cap.small}</span></div>` : "";
        flash.classList.remove("on"); void flash.offsetWidth; flash.classList.add("on");
        while (box.children.length > 2) box.removeChild(box.firstChild);
        let scheduled = false;
        const next = () => { if (scheduled) return; scheduled = true; timers.push(setTimeout(() => showSlide(i + 1), SLIDE_MS)); };
        sl.addEventListener("animationstart", next, { once: true });
        timers.push(setTimeout(next, 800)); // 만일을 위해
      };
      showSlide(0);
    }
  }

  /* ---------- 2) 상황실 순환 모드 ---------- */
  const caption = document.createElement("div");
  caption.className = "kiosk-caption";
  caption.hidden = true;
  document.body.appendChild(caption);
  const $t = (id) => { const el = document.getElementById(id); return el ? el.textContent.trim() : "–"; };
  let kdcaCache = null, saCache = null, fireCache = null;
  const SLIDES = [
    { cls: "bg-dashboard", label: "종합현황", text: () => `무재해 <b>${$t("incidentFreeDays")}</b>일 · 착공 <b>${$t("constructionDays")}</b>일째` },
    { cls: "bg-safety", label: "오늘 작업", text: () => `작업 <b>${$t("twTotal")}</b>건 · 투입 <b>${$t("twCrew")}</b>명 · 위험작업 <b>${$t("twRisk")}</b>건` },
    { cls: "bg-env", label: "현장 날씨", text: () => { const r = wx.raw || {}; return r.temp != null ? `현재 <b>${Math.round(r.temp)}℃</b> · 바람 <b>${(r.wind || 0).toFixed(1)}</b>m/s · 순간 <b>${(r.gust || 0).toFixed(1)}</b>m/s${r.dust != null ? ` · 모래먼지 <b>${Math.round(r.dust)}</b>㎍/㎥` : ""}` : "현장 날씨 확인 중"; } },
    { cls: "bg-safety", label: "국내 중대재해", text: () => saCache ? `${saCache.period} 사고사망자 <b>${(saCache.byIndustry || []).reduce((a, x) => a + (x.total || 0), 0)}</b>명` : "국내 중대재해 현황" },
    { cls: "bg-health", label: "국내 감염병", text: () => kdcaCache ? `${kdcaCache.baseWeek.label} 법정감염병 <b>${kdcaCache.totalBase.toLocaleString()}</b>건 · 제1급 <b>${kdcaCache.grades["제1급"].base}</b>건` : "국내 감염병 현황" },
    { cls: "bg-fire", label: "화재 현황", text: () => fireCache && fireCache.fires ? `현장 ${FIRE_ALERT_KM}km 내 최근 24시간 신규 화재 <b>${fireCache.fires.filter((f) => !f.persistent && f.hoursAgo <= 24 && f.distanceKm <= FIRE_ALERT_KM).length}</b>건` : "이라크 화재 현황" },
    { cls: "bg-etc", label: "해상·항공", text: () => "중동 상공 항공기 · 걸프만 선박 실시간 모니터링" },
  ];
  const kiosk = {
    running: false, idx: 0, timer: null, prevClass: "",
    async start() {
      if (this.running) return;
      this.running = true;
      this.prevClass = document.body.className;
      [kdcaCache, saCache, fireCache] = await Promise.all([fetchJson("kdca-infectious.json"), fetchJson("serious-accidents.json"), fetchJson("fires.json")]);
      if (!this.running) return;
      if (window.hseSetReveal) window.hseSetReveal(true, false);
      caption.hidden = false;
      this.idx = 0; this.show();
      this.timer = setInterval(() => { this.idx = (this.idx + 1) % SLIDES.length; this.show(); }, 12000);
    },
    show() {
      const s = SLIDES[this.idx];
      crossfadeSnapshot();
      document.body.className = `${s.cls} bg-reveal kiosk-on`;
      caption.classList.remove("in"); void caption.offsetWidth;
      caption.innerHTML = `<div class="kiosk-label">${s.label}</div><div class="kiosk-text">${s.text()}</div>
        <div class="kiosk-dots">${SLIDES.map((_, i) => `<i class="${i === this.idx ? "on" : ""}"></i>`).join("")}</div>`;
      caption.classList.add("in");
    },
    stop() {
      if (!this.running) return;
      this.running = false;
      clearInterval(this.timer);
      caption.hidden = true;
      crossfadeSnapshot();
      document.body.className = this.prevClass.replace(/\s*(bg-reveal|kiosk-on)\b/g, "");
      if (window.hseSetReveal) window.hseSetReveal(false, false);
    },
  };
  window.hseKiosk = kiosk;
  window.hseFx = { set: (k) => { forced.add(k); applyForced(); resize(); start(); updateChip(); checkAlerts(); }, kiosk };
  if (params.get("kiosk") === "1") setTimeout(() => kiosk.start(), 1500);

  // 시작
  resize();
  intro();
  loadWeather();
  setInterval(loadWeather, 10 * 60 * 1000);
})();

/* 스크롤을 내리면 배경 사진도 따라 내려가 아래쪽이 보이도록 (맨 위 0% → 맨 아래 100%) */
(function scrollBackground() {
  const root = document.documentElement;
  let ticking = false;
  function update() {
    ticking = false;
    const max = root.scrollHeight - window.innerHeight;
    const y = max > 0 ? Math.min(100, Math.max(0, (window.scrollY / max) * 100)) : 0;
    root.style.setProperty("--bg-y", y.toFixed(2) + "%");
  }
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  // 탭을 바꾸면 페이지 길이가 달라지므로 다시 계산
  document.querySelectorAll(".tab-btn").forEach((b) => b.addEventListener("click", () => setTimeout(update, 50)));
  update();
})();


/* ---------------- 탭별 관련 뉴스 (topic-news.json) ---------------- */
let topicNewsData = null;
async function loadTopicNews(key) {
  const list = document.querySelector(`.topic-news-list[data-topic="${key}"]`);
  if (!list) return;
  if (!topicNewsData) {
    try {
      const r = await fetch("topic-news.json", { cache: "no-store" });
      if (!r.ok) throw new Error();
      topicNewsData = await r.json();
    } catch (e) {
      list.innerHTML = '<li class="skeleton">아직 뉴스가 없습니다. GitHub Actions에서 "Update topic news"를 한 번 실행하면 표시됩니다.</li>';
      return;
    }
  }
  const items = (topicNewsData[key] && topicNewsData[key].items) || [];
  const ago = (iso) => {
    if (!iso) return "";
    const m = Math.round((Date.now() - new Date(iso)) / 60000);
    return m < 60 ? `${Math.max(1, m)}분 전` : m < 1440 ? `${Math.round(m / 60)}시간 전` : `${Math.round(m / 1440)}일 전`;
  };
  list.innerHTML = items.length ? items.map((n) => `
    <li><a href="${escapeHtml(n.link)}" target="_blank" rel="noopener noreferrer">
      <span class="tn-title">${escapeHtml(n.title)}</span>
      <span class="tn-meta">${escapeHtml(n.source || "")}${n.source ? " · " : ""}${escapeHtml(ago(n.date))}</span>
    </a></li>`).join("") : '<li class="skeleton">최근 관련 뉴스가 없습니다.</li>';
  const meta = list.parentElement.querySelector(".topic-news-meta");
  if (meta && topicNewsData.generatedAt) {
    meta.textContent = "구글 뉴스 검색 연동 · 기사를 누르면 언론사 원문으로 이동 · 마지막 수집: " +
      new Intl.DateTimeFormat("ko-KR", { timeZone: TIMEZONE, month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(topicNewsData.generatedAt));
  }
}
document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    if (btn.dataset.view === "view-sa") loadTopicNews("sa");
    if (btn.dataset.view === "view-health-kdca") loadTopicNews("infect");
    if (btn.dataset.view === "view-embassy") loadTopicNews("embassy");
  });
});


/* ==========================================================
   환경 > 모래폭풍 예보 (Open-Meteo 시간별 5일 예보)
   ========================================================== */
let dustLoadedAt = 0;
const DUST_BANDS = [[80, "보통"], [150, "나쁨"], [300, "매우 나쁨"], [Infinity, "모래폭풍"]];
function dustLevel(v) {
  if (v == null) return { name: "–", cls: "" };
  if (v < 80) return { name: "보통 이하", cls: "ok" };
  if (v < 150) return { name: "나쁨", cls: "warn" };
  if (v < 300) return { name: "매우 나쁨", cls: "bad" };
  return { name: "모래폭풍", cls: "storm" };
}

async function loadDustForecast() {
  if (Date.now() - dustLoadedAt < 30 * 60 * 1000) return;
  const q = `latitude=${BISMAYAH_LAT}&longitude=${BISMAYAH_LON}&timezone=${encodeURIComponent(TIMEZONE)}`;
  let aq, wx;
  try {
    [aq, wx] = await Promise.all([
      fetch(`https://air-quality-api.open-meteo.com/v1/air-quality?${q}&hourly=dust,pm10&forecast_days=5`).then((r) => r.json()),
      fetch(`https://api.open-meteo.com/v1/forecast?${q}&wind_speed_unit=ms&hourly=wind_gusts_10m,visibility&forecast_days=5`).then((r) => r.json()),
    ]);
  } catch (e) {
    document.getElementById("dustAlert").textContent = "예보를 불러오지 못했습니다.";
    return;
  }
  dustLoadedAt = Date.now();
  const times = (aq.hourly && aq.hourly.time) || [];
  const dust = (aq.hourly && aq.hourly.dust) || [];
  const gustMap = {};
  ((wx.hourly && wx.hourly.time) || []).forEach((t, i) => { gustMap[t] = wx.hourly.wind_gusts_10m[i]; });
  const pts = times.map((t, i) => ({ t, d: dust[i], g: gustMap[t] })).filter((p) => p.d != null);
  if (!pts.length) { document.getElementById("dustAlert").textContent = "예보 자료가 없습니다."; return; }

  // 날짜별 요약
  const byDay = {};
  pts.forEach((p) => {
    const day = p.t.slice(0, 10);
    const o = byDay[day] || (byDay[day] = { max: 0, at: "", gust: 0 });
    if (p.d > o.max) { o.max = p.d; o.at = p.t.slice(11, 13); }
    if ((p.g || 0) > o.gust) o.gust = p.g;
  });
  const wd = ["일", "월", "화", "수", "목", "금", "토"];
  document.getElementById("dustDays").innerHTML = Object.entries(byDay).map(([day, o]) => {
    const lv = dustLevel(o.max);
    const d = new Date(day + "T00:00:00");
    return `<div class="dust-day ${lv.cls}">
      <div class="dd-date">${d.getMonth() + 1}/${d.getDate()} (${wd[d.getDay()]})</div>
      <div class="dd-val">${Math.round(o.max)}<small>㎍/㎥</small></div>
      <div class="dd-lv">${lv.name}</div>
      <div class="dd-sub">최고 ${o.at}시경 · 순간풍속 최대 ${o.gust.toFixed(1)}m/s</div>
    </div>`;
  }).join("");

  // 다음 모래폭풍(매우 나쁨 이상) 구간 찾기
  const nowKey = new Intl.DateTimeFormat("sv-SE", { timeZone: TIMEZONE, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date()).replace(" ", "T");
  const future = pts.filter((p) => p.t >= nowKey.slice(0, 13));
  let alertTxt = "", alertCls = "ok";
  const startIdx = future.findIndex((p) => p.d >= 150);
  if (startIdx >= 0) {
    let endIdx = startIdx;
    while (endIdx + 1 < future.length && future[endIdx + 1].d >= 150) endIdx++;
    const s = future[startIdx], e = future[endIdx];
    const peak = Math.max(...future.slice(startIdx, endIdx + 1).map((p) => p.d));
    const f = (t) => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()}(${wd[d.getDay()]}) ${t.slice(11, 13)}시`; };
    alertCls = peak >= 300 ? "storm" : "bad";
    alertTxt = `${peak >= 300 ? "🌪 모래폭풍" : "😷 먼지 매우 나쁨"} 예상: ${f(s.t)} ~ ${f(e.t)} · 최고 ${Math.round(peak)}㎍/㎥ · 옥외작업 계획 조정, 방진마스크 준비`;
  } else {
    alertTxt = "앞으로 5일 동안 '매우 나쁨'(150㎍/㎥) 이상의 모래먼지는 예보되지 않았습니다";
  }
  const al = document.getElementById("dustAlert");
  al.className = `dust-alert ${alertCls}`;
  al.textContent = alertTxt;

  drawDustChart(pts, nowKey);
  document.getElementById("dustMeta").textContent =
    `Open-Meteo 대기질(CAMS)·날씨 예보 · 비스마야 현장 좌표 기준 시간별 예보 · 예보는 실제와 다를 수 있습니다 · 30분마다 갱신`;
}

function drawDustChart(pts, nowKey) {
  const svg = document.getElementById("dustChart");
  const W = 1000, H = 300, L = 46, R = 46, T = 14, B = 34;
  const maxD = Math.max(320, ...pts.map((p) => p.d)) * 1.05;
  const maxG = Math.max(15, ...pts.map((p) => p.g || 0)) * 1.1;
  const x = (i) => L + (i / (pts.length - 1)) * (W - L - R);
  const yD = (v) => T + (1 - v / maxD) * (H - T - B);
  const yG = (v) => T + (1 - v / maxG) * (H - T - B);
  let g = "";
  // 기준선
  [[80, "#8bd35f"], [150, "#f2a93b"], [300, "#e5484d"]].forEach(([v, c]) => {
    g += `<line x1="${L}" x2="${W - R}" y1="${yD(v)}" y2="${yD(v)}" stroke="${c}" stroke-dasharray="6 6" stroke-width="1" opacity="0.7"/>
      <text x="${L - 6}" y="${yD(v) + 4}" text-anchor="end" class="ax">${v}</text>`;
  });
  // 날짜 구분선
  pts.forEach((p, i) => {
    if (p.t.endsWith("T00:00") && i > 0) {
      const d = new Date(p.t);
      g += `<line x1="${x(i)}" x2="${x(i)}" y1="${T}" y2="${H - B}" stroke="rgba(255,255,255,0.08)"/>
        <text x="${x(i) + 4}" y="${H - B + 18}" class="ax">${d.getMonth() + 1}/${d.getDate()}</text>`;
    }
  });
  // 먼지 면적
  const line = pts.map((p, i) => `${x(i).toFixed(1)},${yD(p.d).toFixed(1)}`).join(" ");
  g += `<defs><linearGradient id="dustGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c9964f" stop-opacity="0.75"/><stop offset="1" stop-color="#c9964f" stop-opacity="0.05"/></linearGradient></defs>
    <polygon points="${x(0)},${H - B} ${line} ${x(pts.length - 1)},${H - B}" fill="url(#dustGrad)"/>
    <polyline points="${line}" fill="none" stroke="#e0b070" stroke-width="2"/>`;
  // 순간풍속 선
  const gl = pts.map((p, i) => (p.g == null ? null : `${x(i).toFixed(1)},${yG(p.g).toFixed(1)}`)).filter(Boolean).join(" ");
  g += `<polyline points="${gl}" fill="none" stroke="#4fb4ff" stroke-width="1.5" opacity="0.85"/>`;
  [0, 5, 10, 15, 20].filter((v) => v <= maxG).forEach((v) => { g += `<text x="${W - R + 6}" y="${yG(v) + 4}" class="ax">${v}</text>`; });
  // 지금 시각
  const ni = pts.findIndex((p) => p.t >= nowKey.slice(0, 13));
  if (ni >= 0) g += `<line x1="${x(ni)}" x2="${x(ni)}" y1="${T}" y2="${H - B}" stroke="#35d0c0" stroke-width="1.5"/><text x="${x(ni) + 4}" y="${T + 10}" class="ax now">지금</text>`;
  svg.innerHTML = g;
}

/* ==========================================================
   환경 > 중동 지진 현황 (USGS)
   ========================================================== */
let quakeMap = null, quakeLayer = null, quakeLoadedAt = 0;
function kmBetween(a, b, c, d) {
  const R = 6371, rad = Math.PI / 180;
  const x = Math.sin(((c - a) * rad) / 2) ** 2 + Math.cos(a * rad) * Math.cos(c * rad) * Math.sin(((d - b) * rad) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}
async function loadQuakes() {
  if (!quakeMap) {
    quakeMap = L.map("quakeMap", { zoomSnap: 0.5 }).setView([31, 47], 4.5);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors", maxZoom: 10,
    }).addTo(quakeMap);
    L.marker([BISMAYAH_LAT, BISMAYAH_LON], { icon: L.divIcon({ className: "map-label-wrap", html: '<span class="site-star">★</span>', iconSize: [0, 0] }) })
      .bindPopup("비스마야 현장").addTo(quakeMap);
    L.circle([BISMAYAH_LAT, BISMAYAH_LON], { radius: 300000, color: "#35d0c0", weight: 1, dashArray: "6 6", fill: false }).addTo(quakeMap);
    quakeLayer = L.layerGroup().addTo(quakeMap);
  }
  setTimeout(() => quakeMap.invalidateSize(), 100);
  if (Date.now() - quakeLoadedAt < 10 * 60 * 1000) return;
  const start = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
  const box = "minlatitude=12&maxlatitude=42&minlongitude=30&maxlongitude=63&minmagnitude=2.5";
  let feats = null, src = "";
  try {
    const d = await (await fetch(`https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&starttime=${start}&${box}&orderby=time&limit=300`)).json();
    feats = d.features || []; src = "미국지질조사국(USGS)";
  } catch (e) {
    console.warn("[지진] USGS 실패 → EMSC로 다시 시도", e);
    try {
      const d = await (await fetch(`https://www.seismicportal.eu/fdsnws/event/1/query?format=json&starttime=${start}&${box}&orderby=time&limit=300`)).json();
      feats = d.features || []; src = "유럽지중해지진센터(EMSC)";
    } catch (e2) { console.warn("[지진] EMSC도 실패", e2); }
  }
  if (!feats) {
    document.getElementById("quakeSummary").textContent = "지진 정보를 불러오지 못했습니다. (USGS·EMSC 모두 접속 실패)";
    return;
  }
  quakeLoadedAt = Date.now();
  const now = Date.now();
  const qs = feats.map((f) => {
    const p = f.properties || {}, c = f.geometry.coordinates;
    return {
      mag: Number(p.mag), place: p.place || p.flynn_region || "", time: typeof p.time === "number" ? p.time : Date.parse(p.time),
      lon: c[0], lat: c[1], depth: Math.abs(c[2] != null ? c[2] : p.depth || 0),
      dist: kmBetween(BISMAYAH_LAT, BISMAYAH_LON, c[1], c[0]),
    };
  }).filter((q) => isFinite(q.mag) && isFinite(q.time));
  quakeLayer.clearLayers();
  const fmt = (t) => new Intl.DateTimeFormat("ko-KR", { timeZone: TIMEZONE, month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(t));
  qs.slice().reverse().forEach((q) => {
    const age = now - q.time;
    const color = age < 86400000 ? "#e5484d" : age < 7 * 86400000 ? "#f2a93b" : "#8a94a3";
    L.circleMarker([q.lat, q.lon], {
      radius: Math.max(3, (q.mag - 2) * 4), color, weight: 1, fillColor: color, fillOpacity: age < 86400000 ? 0.7 : 0.4,
    }).bindPopup(`<b>규모 ${q.mag.toFixed(1)}</b><br>${escapeHtml(q.place)}<br>${fmt(q.time)} (바그다드) · 깊이 ${Math.round(q.depth)}km<br>현장에서 ${Math.round(q.dist)}km`).addTo(quakeLayer);
  });
  const near = qs.filter((q) => q.dist <= 300);
  const big = qs.reduce((m, q) => (!m || q.mag > m.mag ? q : m), null);
  const day = qs.filter((q) => now - q.time < 86400000).length;
  document.getElementById("quakeSummary").innerHTML = `최근 30일 <b>${qs.length}</b>회 · 24시간 <b>${day}</b>회 · 현장 반경 300km <b>${near.length}</b>회` +
    (big ? ` · 최대 <b>규모 ${big.mag.toFixed(1)}</b> (${escapeHtml(big.place)}, ${fmt(big.time)})` : "");
  document.getElementById("quakeTable").innerHTML = `
    <thead><tr><th>발생 시각 (바그다드)</th><th>규모</th><th>위치</th><th>깊이</th><th>현장까지</th></tr></thead>
    <tbody>${qs.slice(0, 15).map((q) => `<tr class="${q.mag >= 5 ? "big" : ""}">
      <td>${fmt(q.time)}</td><td class="mag">${q.mag.toFixed(1)}</td><td>${escapeHtml(q.place)}</td>
      <td>${Math.round(q.depth)}km</td><td>${Math.round(q.dist).toLocaleString()}km</td></tr>`).join("") || '<tr><td colspan="5">최근 지진 없음</td></tr>'}</tbody>`;
  document.getElementById("quakeMeta").textContent = `${src} 실시간 지진 정보 · 위치는 영문 원문 · 10분마다 갱신 · 점선 원 = 현장 반경 300km`;
}

/* ==========================================================
   기타 정보 > 주변국 여행경보 (travel-alarm.json)
   ========================================================== */
let travelMap = null;
const TRAVEL_COLORS = { 0: "#2a3442", 1: "#4fb4ff", 2: "#ffd166", 3: "#f2a93b", 4: "#e5484d" };
const TRAVEL_FOCUS = ["IQ", "IR", "SY", "JO", "SA", "KW", "TR", "LB", "IL", "PS", "EG", "AE", "QA", "BH", "OM", "YE", "AF", "PK", "AZ", "AM", "GE", "CY", "LY", "SD", "IN", "BD"];
// 한 나라 안에서 '나라 대부분'에 걸린 단계(base)와 '가장 높은 단계'(top)를 나눈다.
// 예) 일본: 후쿠시마 원전 30km만 3단계 → base 0(경보 없음), top 3 → 지도에 빗금으로 표시
function travelShape(c) {
  if (!c || !c.level) return { base: 0, top: 0, partial: false };
  const regs = (c.regions || []).filter((r) => r.level);
  const whole = regs.find((r) => r.region === "전체" && /^전\s?지역$/.test(String(r.remark || "").trim()));
  if (whole && whole.level === c.level) return { base: c.level, top: c.level, partial: false };
  // '…을 제외한 지역', '…이외 지역', '…외 전 지역'처럼 나머지 땅 전체를 가리키는 줄
  const rest = regs.filter((r) => r.region === "전체" || /제외한|제외\s*전|이외|외\s?전\s?지역|발령 지역 외/.test(String(r.remark || "")));
  let base;
  if (rest.length) base = Math.min(...rest.map((r) => r.level));
  else if (new Set(regs.map((r) => r.level)).size > 1) base = Math.min(...regs.map((r) => r.level));
  else base = 0; // 일부 지역에만 경보가 있고 나머지는 경보 없음
  return { base, top: c.level, partial: c.level > base };
}

function travelStateText(c) {
  if (!c || !c.level) return "경보 없음";
  const sh = travelShape(c);
  if (!sh.partial) return `${c.level}단계 ${c.levelName}`;
  const LV = { 1: "여행유의", 2: "여행자제", 3: "출국권고", 4: "여행금지" };
  return `일부 지역 ${sh.top}단계 ${LV[sh.top] || c.levelName} · 그 외 ${sh.base ? `${sh.base}단계 ${LV[sh.base]}` : "경보 없음"}`;
}

// 빗금 무늬: 바탕 = 나라 대부분의 단계, 빗금 = 일부 지역의 높은 단계
function travelAddPatterns(map) {
  const svg = map.getPanes().overlayPane.querySelector("svg");
  if (!svg || svg.querySelector("#trp-defs")) return;
  const ns = "http://www.w3.org/2000/svg";
  const defs = document.createElementNS(ns, "defs");
  defs.id = "trp-defs";
  for (let b = 0; b <= 3; b++) for (let t = b + 1; t <= 4; t++) {
    const pat = document.createElementNS(ns, "pattern");
    pat.setAttribute("id", `trp-${b}-${t}`);
    pat.setAttribute("patternUnits", "userSpaceOnUse");
    pat.setAttribute("width", "7"); pat.setAttribute("height", "7");
    pat.setAttribute("patternTransform", "rotate(45)");
    pat.innerHTML = `<rect width="7" height="7" fill="${TRAVEL_COLORS[b]}"/><rect width="3" height="7" fill="${TRAVEL_COLORS[t]}"/>`;
    defs.appendChild(pat);
  }
  svg.insertBefore(defs, svg.firstChild);
}

async function loadTravel() {
  if (travelMap) { setTimeout(() => travelMap.invalidateSize(), 100); return; }
  let alarm = null, world = null;
  try {
    [alarm, world] = await Promise.all([
      fetch("travel-alarm.json", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
      // 브라우저에 남아 있는 예전 지도 파일(나라 코드 없는 판)을 쓰지 않도록 항상 새로 확인
      fetch("world-map.json?v=iso2", { cache: "no-cache" }).then((r) => r.json()),
    ]);
  } catch (e) { /* 아래에서 처리 */ }
  travelMap = L.map("travelMap", { zoomSnap: 0.5, minZoom: 3, maxZoom: 7, attributionControl: true }).setView([29, 47], 4);
  travelMap.attributionControl.setPrefix(false);
  travelMap.attributionControl.addAttribution("지도: Natural Earth · 여행경보: 외교부");
  const C = (alarm && alarm.countries) || {};
  if (world) {
    L.geoJSON(world, {
      style: (f) => {
        const c = C[f.properties.iso2];
        const sh = travelShape(c);
        const fill = sh.partial ? `url(#trp-${sh.base}-${sh.top})` : TRAVEL_COLORS[sh.top];
        return { color: "#0f1720", weight: 0.8, fillColor: fill, fillOpacity: sh.top ? (sh.partial ? 0.85 : 0.75) : 0.9 };
      },
      onEachFeature: (f, lyr) => {
        const c = C[f.properties.iso2];
        const sh = travelShape(c);
        const where = sh.partial
          ? (c.regions || []).filter((r) => r.level === sh.top).map((r) => r.remark).filter(Boolean).join(" / ")
          : "";
        lyr.bindTooltip(`<b>${escapeHtml(f.properties.ko)}</b> · ${escapeHtml(travelStateText(c))}` +
          (where ? `<br><span style="opacity:.75">${sh.top}단계 지역: ${escapeHtml(where.slice(0, 120))}${where.length > 120 ? "…" : ""}</span>` : ""), { sticky: true });
      },
    }).addTo(travelMap);
    travelAddPatterns(travelMap);   // 지도 SVG가 생긴 뒤에 빗금 무늬 정의를 넣는다
  }
  setTimeout(() => travelMap.invalidateSize(), 100);
  const list = document.getElementById("travelList");
  if (!alarm || !Object.keys(alarm.countries || {}).length) {
    list.innerHTML = '<p class="skeleton">아직 여행경보 자료가 없습니다. 외교부 여행경보 API 활용신청 후 GitHub Actions에서 "Update travel alarm"을 실행하면 표시됩니다.</p>';
    return;
  }
  const rows = TRAVEL_FOCUS.map((k) => C[k]).filter(Boolean).sort((a, b) => b.level - a.level);
  list.innerHTML = rows.map((c) => `
    <div class="travel-row" style="--c:${TRAVEL_COLORS[c.level]}">
      <span class="tr-lv">${c.level ? c.level + "단계" : "–"}</span>
      <span class="tr-name">${escapeHtml(c.name)}</span>
      <span class="tr-state">${escapeHtml(travelStateText(c))}</span>
      ${c.regions.length ? `<details><summary>지역별</summary>${c.regions.map((r) => `<p><b>${r.level}단계</b> ${escapeHtml(r.region || "")} ${escapeHtml(r.remark || "")}</p>`).join("")}</details>` : ""}
    </div>`).join("");
  document.getElementById("travelMeta").textContent = "출처: 외교부 해외안전여행(0404.go.kr) 국가·지역별 여행경보 · 나라 대부분에 걸린 단계로 칠하고, 일부 지역에만 더 높은 단계가 있으면 그 색을 빗금으로 표시 · 마지막 수집: " +
    new Intl.DateTimeFormat("ko-KR", { timeZone: TIMEZONE, month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(alarm.generatedAt));
}


/* ---------------- 환경 > 세계 대기질 순위 (aqi-rank.json, GitHub Actions가 3시간마다 갱신) ---------------- */
let aqiData = null, aqiMode = "country", aqiRegion = "ALL", aqiShown = 30;
const AQI_ME = ["IQ", "IR", "SA", "KW", "AE", "QA", "BH", "OM", "YE", "JO", "SY", "LB", "IL", "PS", "TR", "EG"];
function aqiColor(v) {
  if (v == null) return "#8a94a3";
  return v <= 50 ? "#3ecf8e" : v <= 100 ? "#e8d33f" : v <= 150 ? "#f2a93b" : v <= 200 ? "#e5484d" : v <= 300 ? "#a35ad8" : "#8a2b3a";
}
async function loadAqiRank() {
  if (aqiData) return renderAqiRank();
  const sum = document.getElementById("aqiSummary");
  try {
    const res = await fetch("aqi-rank.json", { cache: "no-store" });
    if (!res.ok) throw new Error("aqi-rank.json 로드 실패");
    aqiData = await res.json();
    renderAqiRank();
  } catch (err) {
    console.error(err);
    if (sum) sum.textContent = "아직 aqi-rank.json이 없습니다. GitHub Actions(Update World AQI Ranking)가 처음 한 번 실행된 뒤 표시됩니다.";
  }
}
function renderAqiRank() {
  const d = aqiData; if (!d) return;
  const countries = d.countries || [], cities = d.cities || [];
  const iq = countries.find((c) => c.iso2 === "IQ");
  const bag = cities.find((c) => c.city === "바그다드");
  const site = d.site;
  const card = (title, big, sub, v) => `
    <div class="aqi-card" style="--c:${aqiColor(v)}">
      <span class="aqi-card-t">${title}</span>
      <b>${big}</b>
      <span class="aqi-card-s">${sub}</span>
    </div>`;
  document.getElementById("aqiSummary").innerHTML =
    (iq ? card("이라크 나라 순위", `${iq.rank}<small>위 / ${countries.length}개국</small>`, `평균 AQI ${iq.aqi} · ${iq.grade}`, iq.aqi) : "") +
    (bag ? card("바그다드 도시 순위", `${bag.rank}<small>위 / ${cities.length}개 도시</small>`, `AQI ${bag.aqi} · ${bag.grade}`, bag.aqi) : "") +
    (site && site.aqi != null ? card("비스마야 현장", `${site.aqi}<small> AQI · ${escapeHtml(site.src || "모델")}</small>`, `${site.grade} · 도시들과 비교하면 ${site.rankAmongCities}위 수준`, site.aqi) : "") +
    (countries[0] ? card("지금 가장 나쁜 나라", `${escapeHtml(countries[0].country)}`, `평균 AQI ${countries[0].aqi} · ${countries[0].grade}`, countries[0].aqi) : "");

  const rows = (aqiMode === "country" ? countries : cities).filter((r) => aqiRegion === "ALL" || AQI_ME.includes(r.iso2));
  const max = Math.max(200, ...rows.map((r) => r.aqi || 0));
  const flag = (iso) => `<img src="https://flagcdn.com/w40/${iso.toLowerCase()}.png" alt="" loading="lazy">`;
  const list = document.getElementById("aqiList");
  list.innerHTML = rows.slice(0, aqiShown).map((r) => `
    <li class="aqi-row${r.iso2 === "IQ" ? " is-iq" : ""}" style="--c:${aqiColor(r.aqi)}">
      <span class="aqi-rank">${r.rank}</span>
      <span class="aqi-name">${flag(r.iso2)}<b>${escapeHtml(aqiMode === "country" ? r.country : r.city)}</b>${aqiMode === "city" ? `<em>${escapeHtml(r.country)}</em>` : `<em>${r.cities}개 도시 평균 · 최악 ${escapeHtml(r.worstCity)} ${r.worstAqi}</em>`}</span>
      <span class="aqi-bar"><i style="width:${Math.min(100, (r.aqi / max) * 100)}%"></i></span>
      <span class="aqi-val">${r.aqi}${aqiMode === "city" ? `<small class="aqi-src ${r.src === "실측" ? "is-m" : ""}" title="${escapeHtml(r.src === "실측" ? `측정소: ${r.station || ""} (${r.stationKm}km)${r.range ? ` · 범위 ${r.range[0]}~${r.range[1]}` : ""}${r.dropped ? ` · 고장 의심 ${r.dropped}곳 제외` : ""}` : `위성·대기 모델 값${r.why ? " (실측 못 쓴 이유: " + r.why + ")" : ""}`)}">${escapeHtml(r.src || "모델")}</small>` : `<small class="aqi-src ${r.measured ? "is-m" : ""}">실측 ${r.measured || 0}/${r.cities}</small>`}</span>
      <span class="aqi-grade">${escapeHtml(r.grade || "")}</span>
      <span class="aqi-pm">PM2.5 ${r.pm25_24h != null ? r.pm25_24h : "-"}<small>㎍/㎥ (24시간)</small></span>
    </li>`).join("") +
    (rows.length > aqiShown ? `<li><button type="button" class="emb-more aqi-more">더 보기 (${rows.length - aqiShown}곳)</button></li>` : "");
  const more = list.querySelector(".aqi-more");
  if (more) more.onclick = () => { aqiShown += 30; renderAqiRank(); };
  if (d.generatedAt) {
    document.getElementById("aqiMeta").textContent =
      `WAQI(aqicn.org) 측정소 실측 ${d.measuredCount || 0}곳 + Open-Meteo(CAMS 모델) 보충 · 미국 EPA 기준 AQI · 3시간마다 갱신 · 마지막 수집: ` +
      new Intl.DateTimeFormat("ko-KR", { timeZone: TIMEZONE, month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(d.generatedAt));
  }
}
document.querySelectorAll("#aqiMode button").forEach((b) => b.addEventListener("click", () => {
  aqiMode = b.dataset.m; aqiShown = 30;
  document.querySelectorAll("#aqiMode button").forEach((x) => x.classList.toggle("active", x === b));
  renderAqiRank();
}));
document.querySelectorAll("#aqiRegion button").forEach((b) => b.addEventListener("click", () => {
  aqiRegion = b.dataset.r; aqiShown = 30;
  document.querySelectorAll("#aqiRegion button").forEach((x) => x.classList.toggle("active", x === b));
  renderAqiRank();
}));

document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    if (btn.dataset.view === "view-env-dust") loadDustForecast();
    if (btn.dataset.view === "view-env-aqi") loadAqiRank();
    if (btn.dataset.view === "view-env-quake") loadQuakes();
    if (btn.dataset.view === "view-travel") loadTravel();
  });
});


/* ==========================================================
   보여 주기용 효과 묶음
   A) 인트로 3D 지구본: 서울 → 비스마야 비행선 + 현장으로 확대
   B) 날씨에 반응하는 마스코트 (폭염 땀, 모래먼지 마스크, 강풍)
   C) 공항 전광판식 숫자판 (무재해·착공 일수)
   D) 무재해 기념일 축하 (폭죽·꽃가루)
   E) 실시간 하늘색 배너 (해·달이 배너를 가로지름)
   미리 보기: ?mascot=heat|dust|wind|night  ?celebrate=1  ?sky=dawn|day|dusk|night
   ========================================================== */
(function hseWow() {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const params = new URLSearchParams(location.search);
  const SITE = [44.618, 33.193];   // [경도, 위도] 비스마야
  const SEOUL = [126.978, 37.566];

  /* ---------------- A) 인트로 3D 지구본 ---------------- */
  function loadScript(src) {
    return new Promise((res, rej) => {
      const s = document.createElement("script");
      s.src = src; s.onload = res; s.onerror = rej;
      document.head.appendChild(s);
    });
  }
  window.hseLoadGlobe = async function () {
    try {
      if (!(window.d3 && window.d3.geoOrthographic)) {
        // 저장소에 넣어 둔 파일을 먼저 쓰고(외부 CDN이 느리거나 막힌 회사망 대비), 없으면 CDN
        try {
          await loadScript("assets/vendor/d3-array.min.js");
          await loadScript("assets/vendor/d3-geo.min.js");
        } catch (e) {
          await loadScript("https://cdn.jsdelivr.net/npm/d3-array@3/dist/d3-array.min.js");
          await loadScript("https://cdn.jsdelivr.net/npm/d3-geo@3/dist/d3-geo.min.js");
        }
      }
      const world = await (await fetch("world-map.json?v=iso2")).json();
      // 비행기 창문 속 헌수호 영상 (없거나 못 받으면 이 장면만 건너뛴다)
      let planeVid = null;
      try {
        const probe = document.createElement("video");
        const src = probe.canPlayType('video/webm; codecs="vp9"') ? "assets/intro-plane.webm?v=1" : probe.canPlayType("video/mp4") ? "assets/intro-plane.mp4?v=1" : "";
        const r = src ? await fetch(src) : { ok: false };
        if (r.ok) {
          const url = URL.createObjectURL(await r.blob());
          planeVid = await new Promise((res) => {
            const v = document.createElement("video");
            v.muted = true; v.playsInline = true; v.preload = "auto"; v.src = url;
            const ok = () => res(v), bad = () => res(null);
            v.addEventListener("canplaythrough", ok, { once: true });
            v.addEventListener("error", bad, { once: true });
            setTimeout(() => res(v.readyState >= 3 ? v : null), 15000);
            v.load();
          });
        }
      } catch (e) { planeVid = null; }
      return { d3: window.d3, world, planeVid };
    } catch (e) {
      console.warn("[인트로] 지구본 준비 실패, 건너뜀", e);
      return null;
    }
  };

  window.hseRunGlobe = function (el, globe, next, isFinished) {
    const { d3, world } = globe;
    const box = el.querySelector(".hse-intro-slides");
    const capbox = el.querySelector(".hse-intro-capbox");
    const cv = document.createElement("canvas");
    cv.className = "globe-canvas";
    box.appendChild(cv);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = window.innerWidth, H = window.innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    const ctx = cv.getContext("2d");
    ctx.scale(dpr, dpr);
    const R0 = Math.min(W, H) * 0.4;
    const proj = d3.geoOrthographic().translate([W / 2, H / 2]).scale(R0).clipAngle(90).precision(0.6);
    const path = d3.geoPath(proj, ctx);
    const grat = d3.geoGraticule10();
    const iraq = world.features.find((f) => f.properties.iso === "IRQ");
    const korea = world.features.find((f) => f.properties.iso === "KOR");
    const interp = d3.geoInterpolate(SEOUL, SITE);
    const distKm = Math.round(d3.geoDistance(SEOUL, SITE) * 6371);
    const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

    const T1 = 3200, T2 = 1900; // 1단계: 서울→비스마야 비행 / 2단계: 현장으로 확대
    let start = 0, handed = false;
    // 비행 중간에 비행기로 확대 → 창문 속 헌수호 영상 → 하얗게 넘어와 다시 지구본 (영상이 있을 때만)
    const vid = globe.planeVid;
    const CUT = T1 * 0.5, TZ = 1100, TB = 900, VID_END = 7.95;
    let mode = "fly", zoomAt = 0, backAt = 0, paused = 0, closeDone = !vid;
    const whiteEl = document.createElement("div");
    whiteEl.className = "globe-white";
    box.appendChild(whiteEl);
    if (vid) { vid.className = "globe-plane-vid"; box.appendChild(vid); }
    const zEase = (x) => x * x * (3 - 2 * x);
    function startVideo(now) {
      mode = "video";
      whiteEl.style.transition = "none"; whiteEl.style.opacity = "1";
      let fading = false, ended = false;
      const finish = () => {
        if (ended) return; ended = true;
        try { vid.pause(); } catch (e) {}
        vid.style.opacity = "0"; setTimeout(() => vid.remove(), 400);
        paused += performance.now() - zoomAt;
        mode = "back"; backAt = performance.now();
        whiteEl.style.transition = "opacity .7s ease"; whiteEl.style.opacity = "0";
        capbox.style.opacity = "1";
        requestAnimationFrame(frame);
      };
      const watch = () => {
        if (isFinished()) { try { vid.pause(); } catch (e) {} return; }
        if (!fading && vid.currentTime >= VID_END - 0.5) { fading = true; whiteEl.style.transition = "opacity .45s ease-in"; whiteEl.style.opacity = "1"; }
        if (vid.currentTime >= VID_END || vid.ended) return finish();
        requestAnimationFrame(watch);
      };
      try { vid.currentTime = 0; } catch (e) {}
      const p = vid.play();
      requestAnimationFrame(() => { vid.style.opacity = "1"; whiteEl.style.transition = "opacity .5s ease"; whiteEl.style.opacity = "0"; });
      if (p && p.catch) p.catch(finish);
      setTimeout(finish, 12000);                    // 혹시 멈춰도 넘어가게
      requestAnimationFrame(watch);
    }
    capbox.innerHTML = `<div class="hse-intro-cap globe"><b id="globeKm">0 km</b><span>SEOUL → BISMAYAH · 서울에서 비스마야까지</span></div>`;
    const kmEl = capbox.querySelector("#globeKm");

    function label(lonlat, text, color) {
      if (d3.geoDistance(lonlat, proj.invert([W / 2, H / 2])) > Math.PI / 2 - 0.05) return;
      const [x, y] = proj(lonlat);
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill();
      ctx.font = "700 14px 'JetBrains Mono', 'Noto Sans KR', sans-serif";
      ctx.fillStyle = "#fff";
      ctx.fillText(text, x + 10, y - 8);
    }

    // 비행기 (위에서 본 모양, 오른쪽을 보고 있는 그림을 진행 방향으로 돌려서 그린다)
    function planeShape() {
      ctx.beginPath();
      ctx.moveTo(15, 0); ctx.quadraticCurveTo(13, -2.4, 9, -2.4);               // 기수
      ctx.lineTo(3, -2.4); ctx.lineTo(-4, -14); ctx.lineTo(-7.5, -14); ctx.lineTo(-3.5, -2.4);   // 왼쪽 날개
      ctx.lineTo(-10, -2.2); ctx.lineTo(-13.5, -7); ctx.lineTo(-15.5, -7); ctx.lineTo(-13.5, -1.6); // 왼쪽 꼬리날개
      ctx.lineTo(-14.5, 0);
      ctx.lineTo(-13.5, 1.6); ctx.lineTo(-15.5, 7); ctx.lineTo(-13.5, 7); ctx.lineTo(-10, 2.2);
      ctx.lineTo(-3.5, 2.4); ctx.lineTo(-7.5, 14); ctx.lineTo(-4, 14); ctx.lineTo(3, 2.4);
      ctx.lineTo(9, 2.4); ctx.quadraticCurveTo(13, 2.4, 15, 0);
      ctx.closePath();
    }
    function drawPlane(x, y, ang, sc, alpha, lift) {
      if (alpha <= 0.01) return;
      ctx.save();
      ctx.globalAlpha = alpha;
      // 땅에 비친 그림자 (높이 날수록 멀리·흐리게)
      ctx.save();
      ctx.translate(x + lift * 0.9, y + lift * 1.3); ctx.rotate(ang); ctx.scale(sc * 0.9, sc * 0.9);
      ctx.fillStyle = `rgba(0,0,0,${0.35 - lift * 0.012})`; ctx.filter = "blur(2px)";
      planeShape(); ctx.fill();
      ctx.restore();
      // 몸체
      ctx.translate(x, y); ctx.rotate(ang); ctx.scale(sc, sc);
      ctx.shadowColor = "rgba(255,209,102,0.9)"; ctx.shadowBlur = 14;
      ctx.fillStyle = "#ffffff"; planeShape(); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "rgba(20,40,60,0.55)"; ctx.lineWidth = 0.8 / sc; ctx.stroke();
      ctx.fillStyle = "#35d0c0"; ctx.fillRect(-12, -0.7, 20, 1.4);           // 몸통 줄무늬
      ctx.restore();
    }

    function frame(now) {
      if (isFinished()) return;
      if (mode === "video") return;
      if (!start) start = now;
      let t = now - start - paused;
      if (mode === "fly" && !closeDone && t >= CUT) { mode = "zoom"; zoomAt = now; closeDone = true; capbox.style.transition = "opacity .5s"; capbox.style.opacity = "0"; }
      let zk = 0;                                       // 비행기 쪽 확대 정도 (0~1)
      if (mode === "zoom") { t = CUT; zk = zEase(Math.min(1, (now - zoomAt) / TZ)); }
      else if (mode === "back") { const b = Math.min(1, (now - backAt) / TB); zk = 1 - zEase(b); if (b >= 1) mode = "fly"; }
      let center, k = 1, arcT = 1;
      if (t < T1) {
        const e = ease(Math.min(1, t / T1));
        arcT = e;
        center = interp(Math.min(1, e * (1.05 - 0.05 * zk))); // 비행기 머리를 따라 지구가 돈다 (확대할 땐 비행기 한가운데로)
        k = 1 + 5 * zk * zk;
      } else {
        center = SITE;
        const e = ease(Math.min(1, (t - T1) / T2));
        k = Math.pow(22, e); // 현장으로 22배 확대 (더 키우면 지도가 각져 보임)
      }
      proj.rotate([-center[0], -center[1]]).scale(R0 * k);

      ctx.clearRect(0, 0, W, H);
      // 바다 + 대기 빛
      const R = proj.scale();
      const g = ctx.createRadialGradient(W / 2 - R * 0.3, H / 2 - R * 0.3, R * 0.1, W / 2, H / 2, R);
      g.addColorStop(0, "#0e2238"); g.addColorStop(1, "#040c16");
      ctx.save();
      ctx.shadowColor = "rgba(53,208,192,0.55)"; ctx.shadowBlur = 40;
      ctx.beginPath(); path({ type: "Sphere" }); ctx.fillStyle = g; ctx.fill();
      ctx.restore();
      ctx.beginPath(); path(grat); ctx.strokeStyle = "rgba(255,255,255,0.06)"; ctx.lineWidth = 0.6; ctx.stroke();
      ctx.beginPath(); path(world); ctx.fillStyle = "#3a5068"; ctx.fill();
      ctx.strokeStyle = "rgba(53,208,192,0.35)"; ctx.lineWidth = 0.5; ctx.stroke();
      if (korea) { ctx.beginPath(); path(korea); ctx.fillStyle = "rgba(53,208,192,0.55)"; ctx.fill(); }
      if (iraq) { ctx.beginPath(); path(iraq); ctx.fillStyle = "rgba(242,169,59,0.55)"; ctx.fill(); }

      // 갈 길(흐린 점선) + 지나온 길(비행운) + 맨 앞의 비행기
      const n = 80, pts = [], all = [];
      for (let i = 0; i <= n; i++) all.push(interp(i / n));
      ctx.save();
      ctx.beginPath(); path({ type: "LineString", coordinates: all });
      ctx.setLineDash([3, 6]); ctx.strokeStyle = "rgba(255,209,102,0.28)"; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.restore();
      for (let i = 0; i <= n * arcT; i++) pts.push(interp(i / n));
      pts.push(interp(arcT));
      if (pts.length > 1) {
        ctx.save();
        ctx.beginPath(); path({ type: "LineString", coordinates: pts });
        ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 2.5; ctx.shadowColor = "#ffd166"; ctx.shadowBlur = 12; ctx.stroke();
        ctx.restore();
      }
      const head = interp(arcT);
      if (d3.geoDistance(head, center) < Math.PI / 2) {
        const [hx, hy] = proj(head);
        // 진행 방향: 조금 앞(도착 뒤에는 조금 뒤)의 점을 보고 정한다
        const a = arcT < 0.99 ? proj(interp(Math.min(1, arcT + 0.01))) : proj(interp(0.98));
        const ang = arcT < 0.99 ? Math.atan2(a[1] - hy, a[0] - hx) : Math.atan2(hy - a[1], hx - a[0]);
        const land = t < T1 ? 0 : Math.min(1, (t - T1) / 700);          // 도착하면 내려앉으며 사라진다
        const lift = Math.sin(Math.PI * Math.min(1, arcT)) * 12 * (1 - land);   // 가운데쯤 가장 높이
        drawPlane(hx, hy, ang, (1.3 + lift / 30) * (1 - land * 0.45) * (1 + 7 * zk * zk), 1 - land, lift * (1 - zk));
      }
      // 비행기로 확대하는 끝무렵 하얗게 (구름 속으로 들어가는 느낌) → 영상 시작
      if (mode === "zoom") {
        const w = Math.max(0, (zk - 0.55) / 0.45);
        if (w > 0) { ctx.fillStyle = `rgba(255,255,255,${(w * w).toFixed(3)})`; ctx.fillRect(0, 0, W, H); }
        if (now - zoomAt >= TZ) { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, W, H); startVideo(now); return; }
      }
      label(SEOUL, "SEOUL", "#35d0c0");
      if (arcT > 0.95) {
        const pulse = 6 + 4 * Math.sin(now / 150);
        if (d3.geoDistance(SITE, center) < Math.PI / 2) {
          const [sx, sy] = proj(SITE);
          ctx.strokeStyle = "rgba(242,169,59,0.9)"; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(sx, sy, pulse + 6, 0, Math.PI * 2); ctx.stroke();
        }
        label(SITE, "BISMAYAH", "#f2a93b");
      }
      kmEl.textContent = `${Math.round(distKm * arcT).toLocaleString()} km`;

      // 확대 막바지에 위성사진으로 넘겨 준다 (지구본은 서서히 사라짐)
      if (!handed && t > T1 + T2 * 0.6) {
        handed = true;
        cv.classList.add("fade");
        setTimeout(() => cv.remove(), 900);
        next();
        return;
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  };

  /* ---------------- B) 날씨에 반응하는 마스코트 ---------------- */
  function setupMascotMood() {
    const runner = document.querySelector(".mascot-runner");
    const step = runner && runner.querySelector(".mascot-step");
    if (!step) return false;
    if (!step.querySelector(".mx-mask")) {
      step.insertAdjacentHTML("beforeend",
        '<div class="mx-mask"></div><div class="mx-sweat"><i></i><i></i></div><div class="mx-wind"><i></i><i></i><i></i></div>');
    }
    let lastMood = "";
    function apply(w) {
      const forced = params.get("mascot");
      const heat = forced === "heat" || (w && ((w.feel != null && w.feel >= 40) || (w.temp != null && w.temp >= 40)));
      const dust = forced === "dust" || (w && ((w.dust != null && w.dust > 150) || (w.pm10 != null && w.pm10 > 250)));
      const wind = forced === "wind" || (w && w.gust != null && w.gust > 10);
      const night = forced === "night" || (w && w.isDay === 0);
      runner.classList.toggle("mood-heat", !!heat);
      runner.classList.toggle("mood-dust", !!dust);
      runner.classList.toggle("mood-wind", !!wind);
      const feel = w && w.feel != null ? Math.round(w.feel) : null;
      const gust = w && w.gust != null ? w.gust.toFixed(1) : null;
      const lines = [];
      if (dust) lines.push("모래먼지 많아요! 마스크 착용!", "시야 확보 주의!", "장비 운전 천천히!");
      if (heat) lines.push(feel ? `체감 ${feel}℃! 물 꼭 드세요` : "폭염! 물 꼭 드세요", "그늘에서 쉬어 가요!", "무리하지 않기!");
      if (wind) lines.push(gust ? `순간풍속 ${gust}m/s! 턱끈 꽉!` : "강풍! 턱끈 꽉!", "고소작업 주의!", "자재 날림 주의!");
      if (night) lines.push("야간작업 조명 확인!", "피곤하면 쉬어 가요!");
      window.hseMascotLines = lines;
      const mood = [heat && "heat", dust && "dust", wind && "wind"].filter(Boolean).join(",");
      if (mood && mood !== lastMood && window.hseMascotSay) window.hseMascotSay(lines[0]); // 상태가 바뀌면 바로 한마디
      lastMood = mood;
    }
    window.addEventListener("hse-weather", (e) => apply(e.detail));
    apply(window.hseWx || null);
    return true;
  }
  // 마스코트는 페이지가 뜬 뒤에 만들어지므로 잠시 기다렸다 연결
  (function waitMascot(n) { if (!setupMascotMood() && n < 40) setTimeout(() => waitMascot(n + 1), 250); })(0);

  /* ---------------- C) 공항 전광판식 숫자판 ---------------- */
  const FLAP_IDS = new Set(["incidentFreeDays", "constructionDays"]);
  function flapTo(el, target, onDone) {
    const text = Number(target).toLocaleString("ko-KR");
    el.dataset.value = target;
    el.setAttribute("aria-label", text);
    el.classList.add("flapboard");
    el.innerHTML = [...text].map((ch) => (/\d/.test(ch) ? `<span class="flap">0</span>` : `<span class="flap-sep">${ch}</span>`)).join("");
    const tiles = [...el.querySelectorAll(".flap")];
    const digits = [...text].filter((c) => /\d/.test(c));
    const t0 = performance.now();
    const settleAt = tiles.map((_, i) => 500 + i * 140);
    const done = new Array(tiles.length).fill(false);
    const timer = setInterval(() => {
      const t = performance.now() - t0;
      tiles.forEach((tile, i) => {
        if (done[i]) return;
        const v = t >= settleAt[i] ? digits[i] : String(Math.floor(Math.random() * 10));
        if (tile.textContent !== v) {
          tile.textContent = v;
          tile.classList.remove("flip"); void tile.offsetWidth; tile.classList.add("flip");
        }
        if (t >= settleAt[i]) done[i] = true;
      });
      if (done.every(Boolean)) { clearInterval(timer); if (onDone) onDone(target); }
    }, 70);
  }
  if (!reduce && typeof animateCount === "function") {
    const original = animateCount;
    // eslint-disable-next-line no-global-assign
    animateCount = function (el, target) {
      if (el && FLAP_IDS.has(el.id)) return flapTo(el, target, el.id === "incidentFreeDays" ? checkMilestone : null);
      return original(el, target);
    };
  }
  // 바그다드 자정이 지나면 두 숫자를 하루씩 올린다 (전광판이 넘어가는 장면)
  const dayKey = () => new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE }).format(new Date());
  let today = dayKey();
  setInterval(() => {
    const k = dayKey();
    if (k === today) return;
    today = k;
    FLAP_IDS.forEach((id) => {
      const el = document.getElementById(id);
      const v = el && parseInt(el.dataset.value || String(el.textContent).replace(/[^\d]/g, ""), 10);
      if (v > 0) flapTo(el, v + 1, id === "incidentFreeDays" ? checkMilestone : null);
    });
  }, 60 * 1000);

  /* ---------------- D) 무재해 기념일 축하 ---------------- */
  let celebrated = false;
  function isMilestone(d) { return d > 0 && (d % 100 === 0 || d % 365 === 0 || d === 30 || d === 50); }
  function checkMilestone(days) {
    if (celebrated) return;
    const forced = params.get("celebrate") === "1";
    if (!forced && !isMilestone(days)) return;
    celebrated = true;
    // 인트로가 끝난 뒤에 터뜨린다
    (function wait() {
      if (document.querySelector(".hse-intro")) return setTimeout(wait, 400);
      celebrate(days);
    })();
  }
  function celebrate(days) {
    const yearsTxt = days % 365 === 0 ? ` (${days / 365}년)` : "";
    const banner = document.createElement("div");
    banner.className = "celebrate-banner";
    banner.innerHTML = `<b>무재해 ${days.toLocaleString()}일 달성${yearsTxt}</b><span>함께 지켜 주신 모든 분께 감사드립니다</span><button type="button" aria-label="닫기">×</button>`;
    document.body.appendChild(banner);
    banner.querySelector("button").onclick = () => banner.remove();
    if (reduce) return;
    const cv = document.createElement("canvas");
    cv.className = "confetti-canvas";
    document.body.appendChild(cv);
    const ctx = cv.getContext("2d");
    const W = (cv.width = window.innerWidth), H = (cv.height = window.innerHeight);
    const colors = ["#35d0c0", "#f2a93b", "#ffd166", "#ff7e79", "#4fb4ff", "#ffffff"];
    const parts = [];
    const burst = (x, y, n) => {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, sp = 4 + Math.random() * 9;
        parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 4, r: 3 + Math.random() * 4, c: colors[i % colors.length], rot: Math.random() * 6, life: 1 });
      }
    };
    // 폭죽 몇 발 + 위에서 꽃가루
    [[0.2, 0.35], [0.8, 0.3], [0.5, 0.22], [0.35, 0.45], [0.65, 0.42]].forEach(([fx, fy], i) => setTimeout(() => burst(W * fx, H * fy, 70), i * 450));
    for (let i = 0; i < 160; i++) parts.push({ x: Math.random() * W, y: -Math.random() * H, vx: (Math.random() - 0.5) * 1.5, vy: 1.5 + Math.random() * 2.5, r: 3 + Math.random() * 4, c: colors[i % colors.length], rot: Math.random() * 6, life: 1, flake: true });
    const t0 = performance.now();
    (function tick(now) {
      const t = now - t0;
      ctx.clearRect(0, 0, W, H);
      parts.forEach((p) => {
        p.x += p.vx; p.y += p.vy; p.rot += 0.1;
        if (!p.flake) { p.vy += 0.18; p.vx *= 0.985; p.life -= 0.008; } else { p.x += Math.sin(now / 300 + p.r) * 0.6; }
        ctx.save(); ctx.globalAlpha = Math.max(0, p.life) * (t > 6000 ? Math.max(0, 1 - (t - 6000) / 1500) : 1);
        ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.c;
        ctx.fillRect(-p.r, -p.r / 2, p.r * 2, p.r); ctx.restore();
      });
      if (t < 7500) requestAnimationFrame(tick); else cv.remove();
    })(t0);
  }
  if (params.get("celebrate") === "1") {
    // 미리 보기: 숫자가 늦게 오더라도 축하가 나오게
    setTimeout(() => { const el = document.getElementById("incidentFreeDays"); checkMilestone(parseInt((el && el.dataset.value) || (el && el.textContent.replace(/[^\d]/g, "")) || "100", 10) || 100); }, 3000);
  }

  /* ---------------- E) 실시간 하늘색 배너 ---------------- */
  const bar = document.querySelector(".topbar");
  if (bar) {
    const sky = document.createElement("div");
    sky.className = "sky-layer";
    sky.innerHTML = '<div class="sky-body"></div>';
    bar.prepend(sky);
    const body = sky.querySelector(".sky-body");
    const rad = Math.PI / 180;
    // 간단한 태양 위치 계산 (NOAA 근사식)
    function sunInfo(date, lat, lon) {
      const start = Date.UTC(date.getUTCFullYear(), 0, 0);
      const doy = (date - start) / 86400000;
      const g = (2 * Math.PI / 365) * (doy - 1);
      const eqt = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
      const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
      const utcMin = date.getUTCHours() * 60 + date.getUTCMinutes() + date.getUTCSeconds() / 60;
      const ha = ((utcMin + eqt + 4 * lon) / 4 - 180) * rad;
      const alt = Math.asin(Math.sin(lat * rad) * Math.sin(decl) + Math.cos(lat * rad) * Math.cos(decl) * Math.cos(ha)) / rad;
      const h0 = Math.acos(Math.min(1, Math.max(-1, Math.cos(90.833 * rad) / (Math.cos(lat * rad) * Math.cos(decl)) - Math.tan(lat * rad) * Math.tan(decl)))) / rad;
      const noon = 720 - 4 * lon - eqt; // UTC 분
      return { alt, rise: noon - 4 * h0, set: noon + 4 * h0, utcMin };
    }
    const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
    const hex = (c) => `rgb(${c.join(",")})`;
    const STOPS = [ // [고도, 위쪽색, 아래쪽색]
      [-18, [6, 10, 26], [12, 20, 46]],
      [-8, [22, 24, 64], [70, 42, 92]],
      [-2, [52, 40, 96], [196, 96, 64]],
      [4, [40, 70, 120], [232, 150, 80]],
      [15, [28, 88, 148], [120, 170, 210]],
      [40, [22, 96, 160], [80, 160, 220]],
    ];
    function colorsAt(alt) {
      if (alt <= STOPS[0][0]) return [STOPS[0][1], STOPS[0][2]];
      for (let i = 1; i < STOPS.length; i++) {
        if (alt <= STOPS[i][0]) {
          const t = (alt - STOPS[i - 1][0]) / (STOPS[i][0] - STOPS[i - 1][0]);
          return [mix(STOPS[i - 1][1], STOPS[i][1], t), mix(STOPS[i - 1][2], STOPS[i][2], t)];
        }
      }
      const last = STOPS[STOPS.length - 1];
      return [last[1], last[2]];
    }
    function update() {
      const forced = params.get("sky");
      let info = sunInfo(new Date(), SITE[1], SITE[0]);
      if (forced) info = { ...info, alt: { dawn: -3, day: 45, dusk: 2, night: -25 }[forced] ?? info.alt,
        utcMin: forced === "night" ? info.set + 180 : forced === "dawn" ? info.rise + 5 : forced === "dusk" ? info.set - 20 : (info.rise + info.set) / 2 };
      const [top, bottom] = colorsAt(info.alt);
      sky.style.background = `linear-gradient(180deg, ${hex(top)}, ${hex(bottom)})`;
      // 해: 해 뜰 때 왼쪽 → 질 때 오른쪽 / 달: 밤 동안 같은 방향으로
      const day = info.utcMin >= info.rise && info.utcMin <= info.set;
      let p;
      if (day) p = (info.utcMin - info.rise) / (info.set - info.rise);
      else {
        const nightLen = 1440 - (info.set - info.rise);
        const since = (info.utcMin - info.set + 1440) % 1440;
        p = since / nightLen;
      }
      body.className = `sky-body ${day ? "sun" : "moon"}`;
      body.style.left = `${4 + p * 92}%`;
      body.style.top = `${70 - Math.sin(Math.PI * p) * 55}%`;
    }
    update();
    setInterval(update, 60 * 1000);
  }
})();


/* ==========================================================
   첫 화면 깜빡임 막기
   - 달력·환율·언어 버튼은 위치 계산이 끝나기 전엔 숨겨 두었다가, 제자리에 놓인 뒤 서서히 보인다
   - 카드 영역도 글꼴과 기본 자료(무재해 일수 등)가 준비된 뒤 한 번에 나타난다 (최대 1.5초)
   ========================================================== */
(function antiFlicker() {
  const root = document.documentElement;
  const fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  const pageLoaded = new Promise((r) => (document.readyState === "complete" ? r() : window.addEventListener("load", r, { once: true })));
  const dataReady = new Promise((r) => {
    const t0 = Date.now();
    (function check() {
      const el = document.getElementById("incidentFreeDays");
      const v = el && (el.dataset.value || el.textContent.replace(/[^\d]/g, ""));
      if ((v && v !== "0") || Date.now() - t0 > 1500) return r();
      setTimeout(check, 50);
    })();
  });
  // 옆 위젯: 글꼴이 정해진 뒤 위치를 한 번 더 잡고 보여 준다 (최대 1.2초)
  Promise.race([fontsReady, new Promise((r) => setTimeout(r, 1200))]).then(() => {
    requestAnimationFrame(() => {
      if (typeof alignSideWidgets === "function") alignSideWidgets();
      requestAnimationFrame(() => root.classList.add("side-ready"));
    });
  });
  // 카드 영역
  Promise.race([Promise.all([fontsReady, dataReady]), new Promise((r) => setTimeout(r, 1500))]).then(() => {
    root.classList.add("page-ready");
    if (window.hsePlayEnter) window.hsePlayEnter();
  });
  pageLoaded.then(() => { if (typeof alignSideWidgets === "function") alignSideWidgets(); });
})();


/* ==========================================================
   보건 > 클리닉 진료현황 (구글 시트 '클리닉' 탭 → Apps Script action=clinic)
   - 이름·사번은 Apps Script에서 이미 가려서 보내 준다
   ========================================================== */
// 화면 언어: 오른쪽 위 ENG·아랍어 버튼을 누르면 구글 번역 쿠키가 생긴다.
// 구글 번역은 나중에 그려지는 내용(클리닉 기록 등)을 놓치는 경우가 있어서, 이런 부분은 직접 영어로 그린다.
const UI_LANG = (document.cookie.match(/googtrans=\/[^/]*\/([a-zA-Z-]+)/) || [])[1] || "ko";
const UI_EN = UI_LANG !== "ko";
// 주의: 이름을 L 로 하면 지도 도구(Leaflet)의 L 을 가려서 모든 지도가 멈춘다
const TT = (ko, en) => (UI_EN ? en : ko);
const CLINIC_EN = {
  "질병": "Illness", "부상(업무 중)": "Injury (on duty)", "부상(업무 외)": "Injury (off duty)", "온열질환": "Heat illness",
  "건강상담": "Consultation", "기타": "Other", "투약": "Medication", "경과 관찰": "Observation", "처치": "Treatment",
  "휴식 후 복귀": "Rest & return", "외부 병원 후송": "Hospital transfer",
  "두통": "Headache", "근육통": "Muscle pain", "요통": "Back pain", "소화불량": "Indigestion", "감기": "Cold", "발열": "Fever",
  "찰과상": "Abrasion", "열상": "Laceration", "열사병 의심": "Suspected heatstroke", "탈수": "Dehydration",
  "눈 이물질": "Foreign body in eye", "복통": "Stomachache", "설사": "Diarrhea", "어지러움": "Dizziness", "기침": "Cough",
  "한화": "Hanwha", "협력사": "Subcontractor",
  "외부 병원 진료": "Outside hospital visit", "피부 상처": "Skin / wound", "눈": "Eye", "이비인후 치과": "ENT / dental", "열 관련": "Heat-related", "알레르기": "Allergy",
};
// BNCP Clinic EMR 주소 (진료 기록 원본) — 패밀리사이트와 같은 주소
// EMR 주소는 공개 저장소에 두지 않는다 (2026-10-21: 봇 접속·노출 방지 — 클리닉 담당자는 즐겨찾기로 연다)
// 값 번역: 사전에 있으면 영어로, 쉼표로 나뉜 증상은 하나씩, 없으면 원문 그대로
const clinicTr = (v) => {
  if (!UI_EN || !v) return v || "";
  return String(v).split(/\s*,\s*/).map((t) => CLINIC_EN[t] || t.replace(/^협력사/, "Subcontractor ").replace(/^한화/, "Hanwha")).join(", ");
};

// 클리닉 안내: 운영 시간·연락처는 여기서 고치면 됩니다 (영어 화면용 문구도 함께)
const CLINIC_INFO = {
  hours: "매일 00:00 ~ 00:00 (24시간)",
  place: "BNCP 캠프 클리닉",
  contact: "0780-926-2446",
};
const CLINIC_INFO_EN = {
  hours: "Daily 00:00 – 00:00 (24 hours)",
  place: "BNCP Camp Clinic",
  contact: "0780-926-2446",
};
const CLINIC_CAT_COLOR = { "질병": "#4fb4ff", "부상(업무 중)": "#e5484d", "부상(업무 외)": "#ff7e79", "온열질환": "#f2a93b", "건강상담": "#35d0c0", "기타": "#8996a6" };
let clinicLoadedAt = 0;
const clinicPass = {
  get() { try { return localStorage.getItem("clinicPass") || ""; } catch (e) { return ""; } },
  set(v) { try { v ? localStorage.setItem("clinicPass", v) : localStorage.removeItem("clinicPass"); } catch (e) {} },
};
// 증상 분류 (신체 계통 8가지). 한 사람이 여러 계통일 수 있어(예: 고혈압+당뇨) 여러 개를 쉼표로 저장한다
const SYMCATS = [
  ["호흡기계", "Respiratory", "#4fb4ff", /감기|기침|가래|콧물|코막힘|인후|목\s*아|편도|호흡|천식|폐렴|독감|인플루엔자|비염|cold|cough|flu|sore throat/i],
  ["근골격계", "Musculoskeletal", "#c792ea", /근육|요통|허리|어깨|무릎|관절|염좌|삠|담\s*결|근골|통풍|back pain|muscle|joint|sprain/i],
  ["소화기계", "Digestive", "#a3d977", /복통|배\s*아|설사|변비|소화|구토|구역|메스꺼|속쓰림|위염|장염|복부|식중독|역류|diarrh|vomit|stomach|nausea/i],
  ["신경계", "Neurological", "#ffcf5c", /두통|머리\s*아|편두통|어지러|현기증|실신|저림|마비|headache|dizz|faint/i],
  ["심혈관계", "Cardiovascular", "#ff6b6b", /고혈압|혈압|흉통|가슴|두근|부정맥|심장|협심|chest|blood pressure|hypertens|palpit/i],
  ["내분비계", "Endocrine", "#f2a93b", /당뇨|혈당|인슐린|갑상선|고지혈|콜레스테롤|diabet|glucose|thyroid/i],
  ["비뇨기계", "Urinary", "#5ad1e0", /소변|배뇨|빈뇨|혈뇨|요로|방광|신장|결석|전립선|urin|kidney|bladder/i],
  ["기타", "Other", "#8996a6", /./],
];
// 예전에 쓰던 분류 이름 → 지금 이름
const SYMCAT_OLD = { "호흡기": "호흡기계", "소화기": "소화기계", "신경계(두통·어지럼)": "신경계", "심혈관(흉통·혈압)": "심혈관계" };
// 기록 하나의 분류 목록 (저장된 값이 있으면 그것, 없으면 증상 글자로 자동 판단 — 여러 개 나올 수 있음)
function symCatsOf(x) {
  const saved = String(x.symCat || "").split(/\s*,\s*/).map((v) => SYMCAT_OLD[v] || v)
    .filter((v) => SYMCATS.some((c) => c[0] === v));
  if (saved.length) return [...new Set(saved)];
  const t = String(x.symptom || "");
  const hit = SYMCATS.slice(0, -1).filter((c) => c[3].test(t)).map((c) => c[0]);
  return hit.length ? hit : ["기타"];
}
const symCatOf = (x) => symCatsOf(x)[0];
// 부상 분류 (산업재해 통계 기준): 상해 종류(여러 개) · 발생 형태(하나)
const INJ_TYPES = [["찰과상","Abrasion"],["열상·베임","Laceration/cut"],["찔림","Puncture"],["타박상","Contusion"],["염좌·좌상","Sprain/strain"],["골절·탈구","Fracture/dislocation"],["화상","Burn"],["눈 손상","Eye injury"],["압궤·끼임 손상","Crush injury"],["절단","Amputation"],["기타","Other"]];
const INJ_CAUSES = [["떨어짐","Fall from height"],["넘어짐","Slip/trip"],["부딪힘","Collision"],["물체에 맞음","Struck by object"],["끼임","Caught in/between"],["깔림·뒤집힘","Crushed/overturned"],["절단·베임·찔림","Cut/stab"],["무너짐","Collapse"],["감전","Electric shock"],["화재·폭발","Fire/explosion"],["이상온도 접촉","Hot/cold contact"],["화학물질 접촉","Chemical contact"],["무리한 동작","Overexertion"],["교통사고","Vehicle accident"],["기타","Other"]];
const symCatInfo = (name) => SYMCATS.find((c) => c[0] === name) || SYMCATS[SYMCATS.length - 1];

async function loadClinic(force) {
  if (!force && Date.now() - clinicLoadedAt < 5 * 60 * 1000) return;
  const fcnBox = document.getElementById("clinicFcn");
  if (fcnBox) fcnBox.innerHTML = fcnHtml();
  document.getElementById("clinicInfo").innerHTML =
    (() => { const I = UI_EN ? CLINIC_INFO_EN : CLINIC_INFO;
      return `<span><b>${TT("운영", "Hours")}</b> ${escapeHtml(I.hours)}</span><span><b>${TT("위치", "Location")}</b> ${escapeHtml(I.place)}</span><span><b>${TT("연락", "Contact")}</b> ${escapeHtml(I.contact)}</span>`; })();
  const cards = document.getElementById("clinicCards");
  let rows, emr = null;
  try {
    const url = await getAppsScriptUrl();
    if (!url) throw new Error("Apps Script 주소가 없습니다");
    const pass = clinicPass.get();
    const base = url + (url.includes("?") ? "&" : "?");
    // EMR 통계(건수만)가 들어와 있으면 그것을 쓰고, 없으면 예전처럼 '클리닉' 시트를 쓴다
    const [r, em] = await Promise.all([
      fetch(base + "action=clinic" + (pass ? "&pass=" + encodeURIComponent(pass) : "") + "&t=" + Date.now()).then((x) => x.json()).catch((e) => ({ ok: false, error: e.message })),
      fetch(base + "action=emrStats&t=" + Date.now()).then((x) => x.json()).catch(() => null),
    ]);
    if (em && em.ok && em.data && Array.isArray(em.data.rows)) emr = em.data;
    if (emr) {
      rows = [];
      emr.rows.forEach((t) => { for (let i = 0; i < (Number(t[7]) || 1); i++) rows.push({ date: t[0], cat: t[1], symCat: t[2], symptom: t[3], action: t[4], injType: t[5], injCause: t[6] }); });
    } else if (!r.ok) throw new Error(r.error || "불러오기 실패");
    else rows = r.rows || [];
    var locked = emr ? true : !!r.locked;
    if (!emr && locked && pass) {   // 저장된 암호가 틀렸거나 바뀜
      clinicPass.set("");
      const m = document.getElementById("clinicUnlockMsg");
      if (m) m.textContent = TT("암호가 맞지 않습니다", "Wrong passcode");
    }
  } catch (e) {
    cards.innerHTML = `<p class="skeleton">${TT("진료 현황을 불러오지 못했습니다", "Could not load clinic data")} (${escapeHtml(e.message)})</p>`;
    return;
  }
  clinicLoadedAt = Date.now();
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE }).format(new Date());
  const dayMs = 86400000, tD = new Date(today + "T00:00:00Z");
  const daysAgo = (d) => Math.round((tD - new Date(d + "T00:00:00Z")) / dayMs);
  const inRange = (a, b) => rows.filter((x) => { const n = daysAgo(x.date); return n >= a && n <= b; });
  const todayRows = inRange(0, 0), week = inRange(0, 6), prevWeek = inRange(7, 13), month = inRange(0, 29);
  const referred = week.filter((x) => /후송/.test(x.action || "")).length;
  const heat = week.filter((x) => /온열/.test(x.cat || "")).length;
  const injury = week.filter((x) => /부상/.test(x.cat || "")).length;
  const diff = week.length - prevWeek.length;

  cards.innerHTML = `
    <div class="clinic-card"><span>${TT("오늘 진료", "Visits today")}</span><b>${todayRows.length}</b><small>${TT("건", "")}</small></div>
    <div class="clinic-card"><span>${TT("최근 7일", "Last 7 days")}</span><b>${week.length}</b><small>${TT("건", "")}</small>
      <em class="${diff > 0 ? "up" : diff < 0 ? "down" : ""}">${TT("전주 대비", "vs prev. week")} ${diff > 0 ? "▲" : diff < 0 ? "▼" : ""} ${Math.abs(diff)}</em></div>
    <div class="clinic-card ${injury ? "warn" : ""}"><span>${TT("부상 (7일)", "Injuries (7d)")}</span><b>${injury}</b><small>${TT("건", "")}</small></div>
    <div class="clinic-card ${heat ? "heat" : ""}"><span>${TT("온열질환 (7일)", "Heat illness (7d)")}</span><b>${heat}</b><small>${TT("건", "")}</small></div>
    <div class="clinic-card ${referred ? "danger" : ""}"><span>${TT("외부 병원 후송 (7일)", "Hospital transfers (7d)")}</span><b>${referred}</b><small>${TT("건", "")}</small></div>`;

  // 주별 추이 (구분별로 쌓기)
  const weeks = [3, 2, 1, 0].map((w) => ({ label: w === 0 ? TT("이번 주", "This week") : TT(`${w}주 전`, `${w}w ago`), rows: inRange(w * 7, w * 7 + 6) }));
  const max = Math.max(1, ...weeks.map((w) => w.rows.length));
  document.getElementById("clinicTrend").innerHTML = weeks.map((w) => {
    const byCat = {};
    w.rows.forEach((x) => { byCat[x.cat || "기타"] = (byCat[x.cat || "기타"] || 0) + 1; });
    return `<div class="ct-col"><div class="ct-bar" style="height:${(w.rows.length / max) * 100}%">${Object.entries(byCat).map(([c, n]) =>
      `<i style="flex:${n};background:${CLINIC_CAT_COLOR[c] || "#8996a6"}" title="${escapeHtml(clinicTr(c))} ${n}"></i>`).join("")}</div>
      <b>${w.rows.length}</b><span>${w.label}</span></div>`;
  }).join("") + `<div class="ct-legend">${Object.entries(CLINIC_CAT_COLOR).map(([c, col]) => `<span><i style="background:${col}"></i>${escapeHtml(clinicTr(c))}</span>`).join("")}</div>`;

  // 증상 분류별 (최근 30일): 막대 + 각 분류에서 많이 나온 세부 증상
  const byCat = {}, sym = {};
  month.forEach((x) => {
    const parts = String(x.symptom || "").split(/[,·/]/).map((t) => t.trim()).filter(Boolean);
    symCatsOf(x).forEach((c) => {
      (byCat[c] = byCat[c] || { n: 0, sub: {} }).n++;
      parts.forEach((t) => { byCat[c].sub[t] = (byCat[c].sub[t] || 0) + 1; });
    });
    parts.forEach((t) => { sym[t] = (sym[t] || 0) + 1; });
  });
  const catRows = Object.entries(byCat).sort((a, b) => b[1].n - a[1].n);
  const catMax = Math.max(1, ...catRows.map(([, v]) => v.n));
  document.getElementById("clinicTop").innerHTML = catRows.length
    ? catRows.map(([c, v]) => {
        const info = symCatInfo(c);
        const subs = Object.entries(v.sub).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([t]) => escapeHtml(clinicTr(t))).join(", ");
        const pct = Math.round((v.n / month.length) * 100);
        return `<li class="sc-row"><span class="sc-name"><i style="background:${info[2]}"></i>${escapeHtml(UI_EN ? info[1] : info[0])}</span>
          <span class="sc-bar"><b style="width:${(v.n / catMax) * 100}%;background:${info[2]}"></b></span>
          <span class="sc-n">${v.n}${TT("건", "")} <small>${pct}%</small></span>
          ${subs ? `<span class="sc-sub">${subs}</span>` : ""}</li>`;
      }).join("")
    : `<li>${TT("최근 30일 기록 없음", "No records in the last 30 days")}</li>`;

  // 부상 분석 (최근 30일): 상해 종류·발생 형태별 건수
  (function injuryStats() {
    const box = document.getElementById("clinicInjStats");
    if (!box) return;
    const inj = month.filter((x) => /부상/.test(x.cat || ""));
    if (!inj.length) { box.innerHTML = `<p class="cis-empty">${TT("최근 30일 부상 기록이 없습니다", "No injuries in the last 30 days")}</p>`; return; }
    const count = (getter) => { const m = {}; inj.forEach((x) => getter(x).forEach((v) => { m[v] = (m[v] || 0) + 1; })); return Object.entries(m).sort((a, b) => b[1] - a[1]); };
    const types = count((x) => String(x.injType || "").split(/\s*,\s*/).filter(Boolean));
    const causes = count((x) => (x.injCause ? [x.injCause] : []));
    const onDuty = inj.filter((x) => /업무 중/.test(x.cat || "")).length;
    const tr = (list, v) => { const f = list.find((r) => r[0] === v); return UI_EN && f ? f[1] : v; };
    const bars = (rows, list, color) => rows.length ? rows.slice(0, 6).map(([v, n]) => `
      <li class="sc-row"><span class="sc-name"><i style="background:${color}"></i>${escapeHtml(tr(list, v))}</span>
      <span class="sc-n">${n}${TT("건", "")}</span>
      <span class="sc-bar"><b style="width:${(n / rows[0][1]) * 100}%;background:${color}"></b></span></li>`).join("")
      : `<li class="cis-none">${TT("입력된 내용 없음", "Not entered")}</li>`;
    box.innerHTML = `<p class="cis-sum">${TT("부상", "Injuries")} <b>${inj.length}</b>${TT("건", "")} · ${TT("업무 중", "on duty")} <b>${onDuty}</b> · ${TT("업무 외", "off duty")} <b>${inj.length - onDuty}</b></p>
      <div class="cis-cols"><div><div class="cis-h">${TT("상해 종류", "Injury type")}</div><ul class="clinic-top">${bars(types, INJ_TYPES, "#ff7e79")}</ul></div>
      <div><div class="cis-h">${TT("발생 형태", "Accident type")}</div><ul class="clinic-top">${bars(causes, INJ_CAUSES, "#f2a93b")}</ul></div></div>`;
  })();

  // EMR 통계 모드: 개별 기록 대신 조치별 건수와 EMR 안내를 보여 준다
  const panel = document.querySelector(".clinic-panel");
  let emrBox = document.getElementById("clinicEmrBox");
  if (emr) {
    if (!emrBox) { emrBox = document.createElement("div"); emrBox.id = "clinicEmrBox"; document.querySelector(".clinic-table-wrap").parentElement.appendChild(emrBox); }
    const acts = {}; week.forEach((x) => { acts[x.action || "기타"] = (acts[x.action || "기타"] || 0) + 1; });
    const actRows = Object.entries(acts).sort((a, b) => b[1] - a[1]);
    const aMax = Math.max(1, ...actRows.map((a) => a[1]));
    emrBox.innerHTML = `<div class="clinic-sub">${TT("조치별 (최근 7일)", "By action (last 7 days)")}</div>
      <ul class="clinic-top">${actRows.length ? actRows.map(([a, n]) => `<li class="sc-row"><span class="sc-name"><i style="background:${/후송/.test(a) ? "#e5484d" : /외부/.test(a) ? "#f2a93b" : "#35d0c0"}"></i>${escapeHtml(clinicTr(a))}</span>
        <span class="sc-bar"><b style="width:${(n / aMax) * 100}%;background:${/후송/.test(a) ? "#e5484d" : /외부/.test(a) ? "#f2a93b" : "#35d0c0"}"></b></span><span class="sc-n">${n}${TT("건", "")}</span></li>`).join("") : `<li>${TT("최근 7일 진료 없음", "No visits in the last 7 days")}</li>`}</ul>
      <div class="clinic-emr-note">🔒 ${TT("개별 진료 기록은 <b>BNCP Clinic EMR</b>에서 관리합니다 (등록된 클리닉 담당자만 열람). 이 화면에는 개인정보 없이 건수만 표시됩니다.", "Individual records are kept in <b>BNCP Clinic EMR</b> (registered clinic staff only). This page shows counts only, without personal data.")}</div>` + clinicExtraHtml(month);
    emrBox.hidden = false;
    clinicFillEr();
  } else if (emrBox) emrBox.hidden = true;
  if (panel) panel.classList.toggle("emr-mode", !!emr);
  // 잠금: 암호 없으면 목록·추가 버튼을 숨기고 암호 입력 칸만
  document.getElementById("clinicUnlock").hidden = !locked || !!emr;
  document.getElementById("clinicAddBtn").hidden = locked;
  document.getElementById("clinicLockBtn").hidden = locked;
  document.querySelector(".clinic-table-wrap").hidden = locked;
  if (locked) document.getElementById("clinicForm").hidden = true;

  // 최근 기록 (이름은 성만)
  const recent = locked ? [] : rows.slice().sort((a, b) => (b.date + (b.time || "")).localeCompare(a.date + (a.time || ""))).slice(0, 25);
  document.getElementById("clinicTable").innerHTML = `
    <thead><tr><th>${TT("날짜", "Date")}</th><th>${TT("시간", "Time")}</th><th>${TT("이름", "Name")}</th><th>${TT("소속", "Company")}</th><th>${TT("구분", "Type")}</th><th>${TT("증상", "Symptoms")}</th><th>${TT("조치", "Action")}</th><th></th></tr></thead>
    <tbody>${recent.map((x) => `<tr>
      <td>${escapeHtml(x.date.slice(5).replace("-", "/"))}</td><td>${escapeHtml(x.time || "")}</td>
      <td>${escapeHtml(x.name || "")}</td><td>${escapeHtml(clinicTr(x.dept))}</td>
      <td><span class="clinic-cat" style="--c:${CLINIC_CAT_COLOR[x.cat] || "#8996a6"}">${escapeHtml(clinicTr(x.cat))}</span></td>
      <td>${/부상/.test(x.cat || "") && (x.injType || x.injCause)
        ? String(x.injType || "").split(/\s*,\s*/).filter(Boolean).map((v) => `<span class="sc-tag" style="--c:#ff7e79">${escapeHtml(UI_EN ? ((INJ_TYPES.find((r) => r[0] === v) || [])[1] || v) : v)}</span>`).join("")
          + (x.injCause ? `<span class="sc-tag" style="--c:#f2a93b">${escapeHtml(UI_EN ? ((INJ_CAUSES.find((r) => r[0] === x.injCause) || [])[1] || x.injCause) : x.injCause)}</span>` : "")
        : ""}${symCatsOf(x).map((c) => `<span class="sc-tag" style="--c:${symCatInfo(c)[2]}">${escapeHtml(UI_EN ? symCatInfo(c)[1] : c)}</span>`).join("")} ${escapeHtml(clinicTr(x.symptom))}</td><td class="${/후송/.test(x.action || "") ? "ref" : ""}">${escapeHtml(clinicTr(x.action))}</td>
      <td><button type="button" class="clinic-del" data-row="${x.row}" data-date="${escapeHtml(x.date)}" title="이 기록 삭제">×</button></td></tr>`).join("") ||
      `<tr><td colspan="8">${TT("아직 진료 기록이 없습니다. '+ 진료 기록 추가'로 입력해 주세요.", "No clinic records yet. Use '+ Add record' to enter one.")}</td></tr>`}</tbody>`;
  // 입력 도우미: 지금까지 쓴 소속·증상을 자동완성 목록으로
  const uniq = (arr) => [...new Set(arr.filter(Boolean))].slice(0, 30);
  document.getElementById("clinicDeptList").innerHTML = uniq(rows.map((x) => x.dept)).map((v) => `<option value="${escapeHtml(v)}">`).join("");
  document.getElementById("clinicSymList").innerHTML = uniq(["두통", "근육통", "요통", "소화불량", "감기", "발열", "찰과상", "열상", "열사병 의심", "탈수", "눈 이물질", ...Object.keys(sym)])
    .map((v) => `<option value="${escapeHtml(v)}">`).join("");
  document.querySelectorAll(".clinic-del").forEach((b) => b.onclick = async () => {
    if (!confirm(TT("이 진료 기록을 삭제할까요? (시트에서도 지워집니다)", "Delete this record? (It will also be removed from the sheet)"))) return;
    b.disabled = true;
    try { await clinicCall("clinicDel", { row: Number(b.dataset.row), date: b.dataset.date }); await loadClinic(true); }
    catch (e) { alert(TT("삭제하지 못했습니다: ", "Could not delete: ") + e.message); b.disabled = false; }
  });
  if (emr) {
    document.getElementById("clinicMeta").textContent = TT(`BNCP Clinic EMR에서 자동 집계 (개인정보 없이 건수만 · 30분마다 갱신 · 최근 63일) · EMR 집계 시각 ${emr.updated}`,
      `Aggregated automatically from BNCP Clinic EMR (counts only, no personal data · every 30 min · last 63 days) · EMR updated ${emr.updated}`);
    return;
  }
  document.getElementById("clinicMeta").textContent =
    (locked
      ? TT(`구글 시트 '클리닉' 탭에서 불러옵니다 (최근 60일) · 개인 기록은 암호를 넣은 담당자만 볼 수 있고, 지금은 통계만 표시합니다 · 불러온 시각 `, `From the 'Clinic' Google Sheet (last 60 days) · Individual records require the clinic passcode; showing statistics only · Updated `)
      : TT(`구글 시트 '클리닉' 탭에서 불러옵니다 (최근 60일) · 이름은 성만, 사번은 표시하지 않습니다 · 불러온 시각 `, `From the 'Clinic' Google Sheet (last 60 days) · Surname initial only, no employee IDs · Updated `)) + `${new Intl.DateTimeFormat(UI_EN ? "en-GB" : "ko-KR", { timeZone: TIMEZONE, hour: "2-digit", minute: "2-digit" }).format(new Date())}`;
}
document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => { if (btn.dataset.view === "view-health-clinic") loadClinic(false); });
});
(function clinicLock() {
  const f = document.getElementById("clinicUnlock");
  if (!f) return;
  f.addEventListener("submit", async (e) => {
    e.preventDefault();
    const inp = document.getElementById("clinicPassInput");
    const v = inp.value.trim();
    if (!v) return;
    document.getElementById("clinicUnlockMsg").textContent = TT("확인 중…", "Checking…");
    clinicPass.set(v);
    inp.value = "";
    await loadClinic(true);
    if (!clinicPass.get()) return; // 틀리면 loadClinic 이 메시지를 띄움
    document.getElementById("clinicUnlockMsg").textContent = "";
  });
  document.getElementById("clinicLockBtn").addEventListener("click", () => {
    clinicPass.set("");
    document.getElementById("clinicUnlockMsg").textContent = "";
    loadClinic(true);
  });
})();

/* 클리닉: 사이트에서 바로 진료 기록 넣기 */
async function clinicCall(action, payload) {
  const url = await getAppsScriptUrl();
  if (!url) throw new Error("Apps Script 주소가 없습니다");
  const q = `action=${action}&payload=${encodeURIComponent(JSON.stringify({ ...payload, passcode: clinicPass.get() }))}&t=${Date.now()}`;
  const r = await (await fetch(url + (url.includes("?") ? "&" : "?") + q)).json();
  if (!r.ok) {
    if (/암호/.test(r.error || "")) { clinicPass.set(""); loadClinic(true); }
    throw new Error(r.error || "실패");
  }
  return r;
}
(function clinicForm() {
  const form = document.getElementById("clinicForm");
  const btn = document.getElementById("clinicAddBtn");
  if (!form || !btn) return;
  const msg = document.getElementById("clinicFormMsg");
  const reset = () => {
    const now = new Date();
    form.reset();
    form.querySelectorAll(".cf-cat.on").forEach((b) => b.classList.remove("on"));
    const ib = document.getElementById("clinicInj"); if (ib) ib.hidden = true;
    form.date.value = new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE }).format(now);
    form.time.value = new Intl.DateTimeFormat("en-GB", { timeZone: TIMEZONE, hour: "2-digit", minute: "2-digit", hour12: false }).format(now);
  };
  btn.onclick = () => { form.hidden = !form.hidden; if (!form.hidden) { reset(); form.name.focus(); } msg.textContent = ""; };
  form.querySelectorAll(".cf-cat").forEach((b) => b.addEventListener("click", () => b.classList.toggle("on")));
  const injBox = document.getElementById("clinicInj");
  const syncInj = () => { if (injBox) injBox.hidden = !/부상/.test(form.cat.value); };
  form.cat.addEventListener("change", syncInj);
  // 시간 입력 쉽게: 숫자만 쳐도 되고(0930, 930, 14), 자동으로 '09:30' 꼴로 맞춘다. 24시간 기준
  const t = form.elements.time;
  const fmtTime = (raw) => {
    const d = String(raw).replace(/[^0-9]/g, "").slice(0, 4);
    if (!d) return "";
    let h, m;
    if (d.length <= 2) { h = +d; m = 0; }
    else if (d.length === 3) { h = +d[0]; m = +d.slice(1); }
    else { h = +d.slice(0, 2); m = +d.slice(2); }
    if (h > 23 || m > 59) return null;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  };
  t.addEventListener("input", () => {
    // 치는 동안: 숫자 4개가 되면 가운데 ':' 를 넣어 보여 준다
    const d = t.value.replace(/[^0-9]/g, "").slice(0, 4);
    t.value = d.length > 2 ? d.slice(0, d.length - 2) + ":" + d.slice(-2) : d;
    t.classList.remove("bad");
  });
  t.addEventListener("blur", () => {
    if (!t.value) return;
    const v = fmtTime(t.value);
    if (v === null) t.classList.add("bad"); else t.value = v;
  });
  const nowTime = () => new Intl.DateTimeFormat("en-GB", { timeZone: TIMEZONE, hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date());
  form.querySelectorAll(".cf-chip").forEach((c) => c.addEventListener("click", () => {
    if (c.hasAttribute("data-now")) { t.value = nowTime(); t.classList.remove("bad"); return; }
    const day = new Date(Date.now() + Number(c.dataset.day) * 86400000);
    form.date.value = new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE }).format(day);
  }));
  document.getElementById("clinicCancel").onclick = () => { form.hidden = true; };
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (form.time.value) {
      const v = (function (raw) { const d = String(raw).replace(/[^0-9]/g, "").slice(0, 4); if (!d) return ""; let h, m;
        if (d.length <= 2) { h = +d; m = 0; } else if (d.length === 3) { h = +d[0]; m = +d.slice(1); } else { h = +d.slice(0, 2); m = +d.slice(2); }
        return h > 23 || m > 59 ? null : `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`; })(form.time.value);
      if (v === null) { msg.textContent = TT("시간을 확인해 주세요 (예: 0930, 14:20)", "Check the time (e.g. 0930, 14:20)"); msg.className = "err"; form.time.focus(); return; }
      form.time.value = v;
    }
    const data = Object.fromEntries(new FormData(form).entries());
    const picked = [...form.querySelectorAll(".cf-cat.on:not(.cf-injt)")].map((b) => b.dataset.v);
    data.symCat = (picked.length ? picked : symCatsOf({ symptom: data.symptom })).join(", ");
    if (/부상/.test(data.cat || "")) {
      data.injType = [...form.querySelectorAll(".cf-injt.on")].map((b) => b.dataset.v).join(", ");
    } else { data.injType = ""; data.injCause = ""; }
    const save = form.querySelector('button[type="submit"]');
    save.disabled = true; msg.textContent = TT("저장 중…", "Saving…"); msg.className = "";
    try {
      await clinicCall("clinicAdd", data);
      msg.textContent = TT(`저장했습니다 (${data.name.slice(0, 1)}*)`, `Saved (${data.name.slice(0, 1)}*)`); msg.className = "ok";
      reset(); form.name.focus();          // 이어서 다음 사람 입력
      await loadClinic(true);
    } catch (err) {
      msg.textContent = TT("저장하지 못했습니다: ", "Could not save: ") + err.message; msg.className = "err";
    } finally { save.disabled = false; }
  };
})();

/* 클리닉 화면의 고정 글자를 영어 화면에서 영어로 (입력칸 안내 글자는 구글 번역이 못 바꿈) */
(function clinicStaticEnglish() {
  if (!UI_EN) return;
  const panel = document.querySelector(".clinic-panel");
  if (!panel) return;
  panel.classList.add("notranslate"); // 직접 영어로 그리므로 구글 번역이 다시 손대지 않게
  const set = (sel, txt) => { const el = panel.querySelector(sel); if (el) el.textContent = txt; };
  set(".panel-label", "SITE CLINIC · Clinic visits");
  const subs = panel.querySelectorAll(".clinic-sub");
  if (subs[0]) subs[0].textContent = "Visits by week (last 4 weeks)";
  if (subs[1]) subs[1].textContent = "By body system (last 30 days, multiple counted)";
  if (subs[2] && subs[2].textContent.includes("부상")) subs[2].textContent = "Injury analysis (last 30 days)";
  if (subs[2]) subs[2].firstChild.nodeValue = "Recent records ";
  set("#clinicAddBtn", "+ Add record");
  const form = panel.querySelector("#clinicForm");
  const labels = { date: "Date", time: "Time", name: "Name", id: "Employee ID", dept: "Company", cat: "Type", symptom: "Symptoms (detail)", action: "Action", note: "Note (not shown on site)" };
  SYMCATS.forEach(([ko, en]) => { CLINIC_EN[ko] = en; });
  INJ_TYPES.forEach(([k, e]) => form.querySelectorAll(`.cf-injt[data-v="${k}"]`).forEach((b) => { b.textContent = e; }));
  form.querySelectorAll(".cf-cat:not(.cf-injt)").forEach((b) => { b.textContent = CLINIC_EN[b.dataset.v] || b.dataset.v; });
  form.querySelectorAll('select[name="injCause"] option').forEach((o) => { if (o.value) { const f = INJ_CAUSES.find((r) => r[0] === o.value); if (f) o.textContent = f[1]; } else o.textContent = "Not selected"; });
  const injLab = form.querySelector("#clinicInj .cf-cats-label"); if (injLab) injLab.innerHTML = "Injury type <small>multiple allowed</small>";
  const causeLab = form.querySelector(".cf-cause"); if (causeLab && causeLab.firstChild.nodeType === 3) causeLab.firstChild.nodeValue = "Accident type";
  const catLabel = form.querySelector(".cf-cats-label");
  if (catLabel) catLabel.innerHTML = "Symptom group <small>multiple allowed · auto if none selected</small>";
  const ph = { name: "e.g. Mohammed Ali", id: "e.g. 1234567", dept: "e.g. Hanwha, Subcontractor", symptom: "e.g. Headache, Muscle pain (comma-separated)", note: "Internal memo" };
  Object.entries(labels).forEach(([k, v]) => {
    const input = form.elements[k];
    if (!input) return;
    const lab = input.closest("label");
    if (lab && lab.firstChild && lab.firstChild.nodeType === 3) lab.firstChild.nodeValue = v;
    if (ph[k]) input.placeholder = ph[k];
  });
  // 고르기 목록: 시트에는 한국어 값으로 저장되도록 value 는 그대로, 보이는 글자만 영어로
  form.querySelectorAll("select option").forEach((o) => { o.value = o.hasAttribute("value") ? o.value : o.textContent; o.textContent = CLINIC_EN[o.value] ?? o.value; });
  form.querySelectorAll(".cf-chip").forEach((c) => { c.textContent = c.hasAttribute("data-now") ? "Now" : c.dataset.day === "0" ? "Today" : "Yesterday"; });
  if (form.elements.time) form.elements.time.placeholder = "e.g. 0930 → 09:30";
  const btns = form.querySelectorAll(".clinic-form-actions button");
  if (btns[0]) btns[0].textContent = "Save";
  if (btns[1]) btns[1].textContent = "Close";
})();


/* ==========================================================
   AI 법령 도우미 (오른쪽 아래 💬)
   질문·현장 사진 → 구글 Apps Script(doPost, action=chat) → 관련 조문 검색 + Gemini 답변
   한국 산업안전보건법령(kr-laws.json)과 이라크 법령(Apps Script 안의 자료)을 근거로 답한다.
   ========================================================== */
(function hseAssistant() {
  let scriptUrl = "";
  const history = [];          // {role, text}
  let pendingImage = null;     // {mime, data, url}
  let busy = false;

  const esc = (v) => String(v == null ? "" : v)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

  // 간단한 마크다운 → HTML (### 제목, - 목록, **굵게**, [조문] 표시)
  function md(text) {
    const lines = esc(text).split(/\n/);
    let html = "", inList = false;
    const inline = (t) => t
      .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
      .replace(/\[([^\]\n]{2,40}?(?:제\d+조|별표\s*\d+)[^\]\n]{0,20})\]/g, '<span class="ai-cite">$1</span>');
    for (const raw of lines) {
      const ln = raw.trim();
      const h = ln.match(/^#{2,4}\s*(.+)$/);
      const li = ln.match(/^[-*•]\s+(.+)$/) || ln.match(/^\d+[.)]\s+(.+)$/);
      if (li) { if (!inList) { html += "<ul>"; inList = true; } html += `<li>${inline(li[1])}</li>`; continue; }
      if (inList) { html += "</ul>"; inList = false; }
      if (h) html += /AI 검색 보충|참고:/.test(h[1]) ? `<h5 class="ai-h-ref">${inline(h[1])}</h5>` : `<h5>${inline(h[1])}</h5>`;
      else if (ln) html += `<p>${inline(ln)}</p>`;
    }
    if (inList) html += "</ul>";
    return html;
  }

  // 질문 예시: 이 중에서 5개씩 골라 보여 주고, 창이 열려 있는 동안 주기적으로 바꾼다
  const SUGGEST = [
    "고소작업 안전난간 설치 기준", "밀폐공간 작업 전에 할 일", "현장 클리닉에 의사가 몇 명 필요해?", "이라크 연장근로 한도는?", "건설 분진 날림 방지 의무",
    "비계 작업발판 폭 기준은?", "안전대 부착설비 설치 기준", "개구부 덮개 기준", "사다리 사용 시 지켜야 할 것", "고소작업대 안전수칙",
    "크레인 인양작업 신호수 배치 기준", "줄걸이 와이어로프 폐기 기준", "지게차 운전 자격과 안전수칙", "굴착 깊이별 흙막이 기준", "굴착기로 인양작업 해도 돼?",
    "용접 작업 화재감시자 배치 기준", "가스 용기 보관 기준", "전기작업 정전 잠금(LOTO) 절차", "임시 분전반 누전차단기 기준", "감전 예방 접지 기준",
    "밀폐공간 산소농도 적정 기준", "황화수소 노출 기준", "폭염 시 옥외작업 휴식 기준", "이라크 여름철 옥외작업 금지 시간", "보호구 지급 의무 범위",
    "안전보건교육 시간 기준", "신규 채용자 교육 내용", "TBM 기록 남겨야 해?", "위험성평가 실시 시기", "작업중지 요건은?",
    "중대재해 발생 시 보고 절차", "이라크 산업재해 신고 기한", "이라크 근로자 연차휴가 일수", "이라크 노동법 야간근로 규정", "이라크 외국인 근로자 고용 규정",
    "소화기 설치 기준", "비상대피로 확보 기준", "임시소방시설 설치 대상", "화재안전조사란?", "소방안전관리자 선임 기준", "위험물 지정수량이란?", "옥내소화전 설치 대상", "화기취급 작업 감독 기준", "소방대상물 뜻", "자동화재탐지설비 설치 대상", "건설폐기물 보관 기준", "소음 노출 기준과 청력보호구", "근골격계 부담작업 유해요인 조사",
  ];
  const pickSugs = (n) => { const a = SUGGEST.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, n); };

  const root = document.createElement("div");
  root.className = "ai-assist";
  root.innerHTML = `
    <button type="button" class="ai-fab" aria-label="AI 법령 도우미 열기">
      <img src="assets/mascot.png?v=3" alt="" draggable="false"><span>법령 도우미</span>
    </button>
    <section class="ai-panel" role="dialog" aria-label="AI 법령 도우미" hidden>
      <header class="ai-head">
        <div>
          <b>HSE 법령 도우미</b>
          <small>한국 안전보건·소방 법령 · 이라크 법 근거로 답해요</small>
        </div>
        <span class="ai-head-btns"><button type="button" class="ai-size" title="창 크기 바꾸기 (작게·중간·크게)" aria-label="창 크기 바꾸기">⤢</button><button type="button" class="ai-close" aria-label="닫기">✕</button></span>
      </header>
      <div class="ai-grip" title="끌어서 창 크기 조절" aria-hidden="true"></div>
      <div class="ai-log" aria-live="polite">
        <div class="ai-msg ai-bot ai-hello">
          <p>질문하거나 📷 현장 사진을 올려 보세요. 관련 조문을 찾아 <b>한국 법</b>과 <b>이라크 법</b>을 나란히 알려 드려요.</p>
          <div class="ai-sugs"></div>
        </div>
      </div>
      <div class="ai-preview" hidden><img alt="첨부한 사진"><button type="button" aria-label="사진 빼기">✕</button></div>
      <form class="ai-form">
        <label class="ai-photo" title="현장 사진 올리기">📷<input type="file" accept="image/*" hidden></label>
        <textarea rows="1" placeholder="예) 비계 작업발판 폭 기준은?" maxlength="800"></textarea>
        <button type="submit" class="ai-send" aria-label="보내기">➤</button>
      </form>
      <p class="ai-foot">참고용 답변이에요. 법적 판단은 원문을 확인하세요 · 사진에 얼굴·이름표·간판·도면이 크게 나오지 않게 해 주세요</p>
    </section>`;
  document.body.appendChild(root);

  const $ = (sel) => root.querySelector(sel);
  const panel = $(".ai-panel"), log = $(".ai-log"), ta = $("textarea"), form = $(".ai-form");
  log.addEventListener("click", (e) => {
    const c = e.target.closest(".ai-cite, .ai-src.kr[data-cite]");
    if (!c) return;
    e.preventDefault();          // 한국 조문 칩도 새 창 대신 바로 아래에 원문을 펼친다 (원문 상자 안에 법령정보센터 링크가 있음)
    toggleCite(c);
  });   // 조문 표시 → 원문 펼치기
  const fileIn = $(".ai-photo input"), preview = $(".ai-preview");

  function open(v) {
    panel.hidden = !v;
    root.classList.toggle("is-open", v);
    if (v) setTimeout(() => ta.focus(), 50);
  }
  $(".ai-fab").onclick = () => open(panel.hidden);
  $(".ai-close").onclick = () => open(false);

  // 창 크기: 왼쪽 위 모서리를 끌거나 ⤢ 버튼으로 작게·중간·크게 (이 기기에 기억)
  const SIZE_KEY = "aiPanelSize";
  const PRESETS = [[420, 640], [640, 760], [900, 9999]];
  const clampSize = (w, h) => [Math.max(340, Math.min(w, innerWidth - 36)), Math.max(380, Math.min(h, innerHeight - 40))];
  function setSize(w, h, save) {
    if (innerWidth <= 700) { panel.style.width = panel.style.height = ""; return; }
    [w, h] = clampSize(w, h);
    panel.style.width = w + "px"; panel.style.height = h + "px";
    if (save) { try { localStorage.setItem(SIZE_KEY, JSON.stringify([w, h])); } catch (e) {} }
  }
  try { const v = JSON.parse(localStorage.getItem(SIZE_KEY) || "null"); if (Array.isArray(v)) setSize(v[0], v[1], false); } catch (e) {}
  $(".ai-size").onclick = () => {
    const r = panel.getBoundingClientRect();
    const i = PRESETS.findIndex(([w]) => w > r.width + 10);
    const [w, h] = PRESETS[i < 0 ? 0 : i];
    setSize(w, h, true);
  };
  $(".ai-grip").addEventListener("pointerdown", (e) => {
    if (innerWidth <= 700) return;
    e.preventDefault();
    const r0 = panel.getBoundingClientRect(), x0 = e.clientX, y0 = e.clientY;
    const grip = e.currentTarget; grip.setPointerCapture(e.pointerId);
    root.classList.add("ai-resizing");
    const move = (ev) => setSize(r0.width + (x0 - ev.clientX), r0.height + (y0 - ev.clientY), false); // 오른쪽 아래가 고정이라 왼쪽·위로 끌면 커진다
    const up = () => {
      grip.removeEventListener("pointermove", move); grip.removeEventListener("pointerup", up); grip.removeEventListener("pointercancel", up);
      root.classList.remove("ai-resizing");
      const r = panel.getBoundingClientRect(); setSize(r.width, r.height, true);
    };
    grip.addEventListener("pointermove", move); grip.addEventListener("pointerup", up); grip.addEventListener("pointercancel", up);
  });
  addEventListener("resize", () => { if (panel.style.width) { const r = panel.getBoundingClientRect(); setSize(r.width, r.height, false); } });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !panel.hidden) open(false); });

  // 질문 예시: 열 때마다 새로 섞고, 열려 있는 동안 15초마다 바꾼다 (마우스를 올려 두면 멈춤)
  const sugBox = $(".ai-sugs");
  function drawSugs() {
    if (!sugBox) return;
    sugBox.classList.add("swap");
    setTimeout(() => {
      sugBox.innerHTML = pickSugs(5).map((q) => `<button type="button">${esc(q)}</button>`).join("") +
        `<button type="button" class="ai-sug-more" title="다른 예시 보기" aria-label="다른 예시 보기">↻</button>`;
      sugBox.classList.remove("swap");
    }, sugBox.childElementCount ? 220 : 0);
  }
  if (sugBox) {
    sugBox.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.classList.contains("ai-sug-more")) { drawSugs(); return; }
      ta.value = b.textContent; send();
    });
    drawSugs();
    setInterval(() => { if (!panel.hidden && !sugBox.matches(":hover") && sugBox.isConnected) drawSugs(); }, 15000);
    $(".ai-fab").addEventListener("click", () => { if (!panel.hidden) drawSugs(); });
  }
  ta.addEventListener("input", () => { ta.style.height = "auto"; ta.style.height = Math.min(120, ta.scrollHeight) + "px"; });
  ta.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); } });
  form.addEventListener("submit", (e) => { e.preventDefault(); send(); });

  // 사진: 긴 변 1280px JPEG로 줄여 보낸다 (다시 그리면 위치정보 등 사진 속 정보도 지워짐)
  fileIn.addEventListener("change", async () => {
    const f = fileIn.files && fileIn.files[0];
    fileIn.value = "";
    if (!f) return;
    try {
      const url = URL.createObjectURL(f);
      const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
      const k = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement("canvas");
      c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      const dataUrl = c.toDataURL("image/jpeg", 0.82);
      pendingImage = { mime: "image/jpeg", data: dataUrl.split(",")[1], url: dataUrl };
      preview.querySelector("img").src = dataUrl;
      preview.hidden = false;
      ta.placeholder = "사진에 대해 물어보세요 (비워 두면 위험요소를 찾아 드려요)";
    } catch (e) {
      alert("사진을 읽지 못했습니다. 다른 사진으로 해 주세요.");
    }
  });
  preview.querySelector("button").onclick = () => { pendingImage = null; preview.hidden = true; ta.placeholder = "예) 비계 작업발판 폭 기준은?"; };

  function bubble(role, html) {
    const d = document.createElement("div");
    d.className = `ai-msg ai-${role}`;
    d.innerHTML = html;
    log.appendChild(d);
    log.scrollTop = log.scrollHeight;
    return d;
  }

  async function getUrl() {
    if (scriptUrl) return scriptUrl;
    const r = await fetch("work-zones.json", { cache: "no-store" });
    const j = await r.json();
    scriptUrl = String(j.appsScriptUrl || "").trim();
    if (!scriptUrl) throw new Error("work-zones.json 에 appsScriptUrl 이 없습니다");
    return scriptUrl;
  }

  async function send() {
    const q = ta.value.trim();
    if (busy || (!q && !pendingImage)) return;
    const img = pendingImage;
    bubble("user", (img ? `<img class="ai-thumb" src="${img.url}" alt="첨부 사진">` : "") + (q ? `<p>${esc(q)}</p>` : ""));
    ta.value = ""; ta.style.height = "auto";
    pendingImage = null; preview.hidden = true;
    ask(q, img, null);
  }

  // ---- 답변 속 [조문] 표시를 누르면 그 조문 원문을 바로 아래에 펼쳐 보여 준다 (kr-laws.json, 처음 누를 때 한 번만 받음) ----
  let lawsP = null;
  const loadLaws = () => (lawsP = lawsP || fetch("kr-laws.json").then((r) => r.json()).catch(() => { lawsP = null; return null; }));
  const norm = (t) => String(t || "").replace(/[\s「」『』·ㆍ]/g, "");
  function findArticle(db, cite) {
    const m = cite.match(/^(.*?)\s*(제\d+조(?:의\d+)?|별표\s*\d+(?:의\d+)?)/);
    if (!m) return null;
    const lawTxt = norm(m[1]), no = m[2].replace(/^별표\s*/, "별표 ");
    let best = null, bestLen = 0;
    db.laws.forEach((L, i) => {
      [L.name, L.short].forEach((nm) => {
        const n = norm(nm);
        if (!n) return;
        // 정확히 같은 이름 > 끝이 같은 이름 > 앞부분만 같은 이름 순 (예: '산업안전보건법'이 '…법 시행규칙'으로 가지 않게)
        const sc = lawTxt === n ? 3000 : lawTxt.endsWith(n) ? 2000 : (lawTxt.length >= 3 && n.startsWith(lawTxt) ? 1000 - n.length
          : (lawTxt.length >= 3 && n.endsWith(lawTxt) ? 500 - i : 0));   // '시행령 별표 3'처럼 법 이름 없이 오면 산안법 쪽을 먼저
        const score = sc >= 2000 ? sc + n.length : sc;
        if (sc && score > bestLen) { best = i; bestLen = score; }
      });
    });
    if (best === null) return null;
    // 별표는 길어서 여러 조각으로 나뉘어 있으므로 이어 붙인다
    const parts = db.articles.filter((x) => x.l === best && x.no === no);
    if (!parts.length) return { law: db.laws[best], art: null, no };
    const a = parts.length === 1 ? parts[0] : { ...parts[0], t: String(parts[0].t || "").replace(/\s*\(\d+\/\d+\)\s*$/, ""), x: parts.map((p) => p.x).join("\n") };
    return { law: db.laws[best], art: a, annex: /^별표/.test(no) };
  }
  // 별표의 글자 표(┌─┬─┐ │ │)를 진짜 표(HTML)로 바꾼다 — 한글·영문 폭이 달라 글자 그대로는 칸이 어긋나 보이므로
  function annexHtml(text) {
    const lines = String(text).split(/\n/);
    let html = "", rows = null, cur = null;
    const flushRow = () => { if (cur && cur.some((c) => c.some((t) => t))) rows.push(cur); cur = null; };
    const flushTable = () => {
      flushRow();
      if (rows && rows.length) html += `<table class="ai-annex-t">${rows.map((r) => `<tr>${r.map((c) => `<td>${c.filter((t, i) => t || i < c.length - 1).map(esc).join("<br>")}</td>`).join("")}</tr>`).join("")}</table>`;
      rows = null;
    };
    for (const ln of lines) {
      const t = ln.replace(/\s+$/, "");
      if (/^[┌├└]/.test(t)) {                 // 표 시작·가로줄·끝
        if (!rows) rows = [];
        flushRow();
        if (/^└/.test(t)) flushTable();
        continue;
      }
      if (rows && /^│/.test(t)) {             // 표 안의 한 줄: 칸마다 글자를 모은다 (한 칸이 여러 줄이면 줄바꿈 유지)
        const cells = t.replace(/^│|│$/g, "").split("│").map((c) => c.trim());
        if (!cur) cur = cells.map(() => []);
        while (cur.length < cells.length) cur.push([]);
        cells.forEach((c, i) => cur[i].push(c));
        continue;
      }
      if (rows) flushTable();
      html += t.trim() ? `<p>${esc(t.trim())}</p>` : "";
    }
    if (rows) flushTable();
    return html;
  }

  async function toggleCite(el) {
    // 본문 속 [조문]은 그 문단 아래에, '근거 조문' 칩은 칩 줄 아래에 펼친다
    const host = el.closest(".ai-srcs, details") || el.closest("p, li") || el;
    const key = (el.dataset.cite || el.textContent).trim();
    const open = host.nextElementSibling && host.nextElementSibling.classList.contains("ai-art") && host.nextElementSibling.dataset.key === key;
    if (open) { host.nextElementSibling.remove(); el.classList.remove("on"); return; }
    if (host.nextElementSibling && host.nextElementSibling.classList.contains("ai-art")) host.nextElementSibling.remove();
    el.closest(".ai-msg").querySelectorAll(".ai-cite.on, .ai-src.on").forEach((x) => x.classList.remove("on"));
    const box = document.createElement("div");
    box.className = "ai-art"; box.dataset.key = key;
    box.innerHTML = `<p class="ai-art-wait">원문을 불러오는 중…</p>`;
    host.after(box); el.classList.add("on");
    const db = await loadLaws();
    const f = db && findArticle(db, key);
    if (!f) { box.innerHTML = `<p class="ai-art-none">이 조문은 사이트에 원문이 없어요 (이라크 법령 등). 아래 근거 조문 링크로 확인해 주세요.</p>`; return; }
    const link = /^별표/.test(f.art ? f.art.no : f.no) ? f.law.link : `${f.law.link}/${f.art ? f.art.no : f.no}`;   // 별표는 법령 본문 페이지로
    box.innerHTML = f.art
      ? `<div class="ai-art-h"><b>${esc(f.law.name)} ${esc(f.art.no)}</b>${f.art.t ? `<span>${esc(f.art.t)}</span>` : ""}<button type="button" class="ai-art-x" aria-label="닫기">✕</button></div>` +
        (f.annex ? `<div class="ai-art-x-body ai-art-annex">${annexHtml(f.art.x)}</div>`
                 : `<div class="ai-art-x-body">${esc(f.art.x).replace(/\n/g, "<br>")}</div>`) +
        `<a class="ai-art-link" href="${esc(link)}" target="_blank" rel="noopener noreferrer">국가법령정보센터에서 보기 ↗</a>` +
        (f.law.efYd ? `<span class="ai-art-ef">시행 ${esc(f.law.efYd.replace(/(\d{4})(\d{2})(\d{2})/, "$1.$2.$3"))}</span>` : "")
      : `<p class="ai-art-none">${esc(f.law.name)} ${esc(f.no)}는 저장된 조문 목록에 없어요.</p><a class="ai-art-link" href="${esc(link)}" target="_blank" rel="noopener noreferrer">국가법령정보센터에서 찾아보기 ↗</a>`;
    const x = box.querySelector(".ai-art-x");
    if (x) x.onclick = () => { box.remove(); el.classList.remove("on"); };
    box.scrollIntoView({ block: "nearest", behavior: "smooth" });   // 펼친 원문이 대화창 아래로 숨지 않게
  }

  // ---- 답변 평가 (👍/👎 + 아쉬운 점) → Apps Script action=aiRate → 구글 시트 '법령도우미평가' 탭 ----
  function addRate(msg, q, answer) {
    const row = document.createElement("div");
    row.className = "ai-rate";
    row.innerHTML = `<span>답이 도움이 됐나요?</span><button type="button" data-r="1" aria-label="도움이 됐어요">👍</button><button type="button" data-r="-1" aria-label="아쉬워요">👎</button>`;
    msg.appendChild(row);
    const send = async (r, c) => {
      row.innerHTML = `<span class="ai-rate-done">${r > 0 ? "고마워요! 👍" : "의견 고마워요. 더 좋아지게 할게요."}</span>`;
      try {
        const url = await getUrl();
        const enc = (o) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replace(/\+/g, "-").replace(/\//g, "_");
        let a = String(answer || "").replace(/\s+/g, " ");
        let b64 = enc({ r, q: String(q || "").slice(0, 300), a: a.slice(0, 500), c: String(c || "").slice(0, 300) });
        if (b64.length > 1800) b64 = enc({ r, q: String(q || "").slice(0, 200), a: a.slice(0, 200), c: String(c || "").slice(0, 200) });
        await fetch(url + (url.includes("?") ? "&" : "?") + "action=aiRate&p=" + encodeURIComponent(b64) + "&t=" + Date.now());
      } catch (e) { /* 평가는 못 보내도 대화는 계속 */ }
    };
    row.querySelector('[data-r="1"]').onclick = () => send(1, "");
    row.querySelector('[data-r="-1"]').onclick = () => {
      row.innerHTML = `<input type="text" maxlength="300" placeholder="어떤 점이 아쉬웠나요? (선택)"><button type="button" class="ai-rate-send">보내기</button>`;
      const inp = row.querySelector("input");
      inp.focus();
      const go = () => send(-1, inp.value.trim());
      row.querySelector(".ai-rate-send").onclick = go;
      inp.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); go(); } });
      log.scrollTop = log.scrollHeight;
    };
  }

  // 질문을 보내고 답을 그린다. 붐빌 때는 조금 기다렸다가 자동으로 한 번 더 시도하고,
  // 그래도 조문만 받았으면 "AI 답변 다시 받기" 버튼을 붙인다.
  async function ask(q, img, target) {
    if (busy) return;
    busy = true;
    const waitHtml = (t) => `<p><span class="ai-dots"><i></i><i></i><i></i></span> ${t}</p>`;
    const wait = target || bubble("bot ai-wait", "");
    wait.className = "ai-msg ai-bot ai-wait";
    wait.innerHTML = waitHtml(img ? "사진을 살펴보고 관련 조문을 찾는 중…" : "관련 조문을 찾는 중…");
    // 기다리는 동안 지금 무슨 단계인지 바꿔 보여 준다 (Apps Script는 답을 한 번에만 보낼 수 있어서)
    const steps = img
      ? [[6000, "위험요소에 맞는 한국·이라크 조문을 고르는 중…"], [14000, "AI가 답변을 정리하는 중…"], [28000, "거의 다 됐어요. 조금만 기다려 주세요…"]]
      : [[2500, "한국·이라크 조문을 AI가 읽는 중…"], [7000, "AI가 답변을 정리하는 중…"], [18000, "조문에 없는 내용을 검색해 보충하는 중일 수 있어요…"]];
    const stepTimers = steps.map(([ms, t]) => setTimeout(() => { if (wait.classList.contains("ai-wait")) wait.innerHTML = waitHtml(t); }, ms));
    const call = async () => {
      const url = await getUrl();
      let pass = "";
      try { pass = localStorage.getItem("wzPass") || ""; } catch (e) {}
      let res;
      if (!img) {
        // 글 질문은 GET 으로 보낸다 (작업구역·클리닉과 같은 방식이라 가장 안정적).
        // 주소 길이를 줄이려고 내용을 base64(웹 안전)로 바꿔 넣는다.
        // 주소가 너무 길면 구글이 "Page Not Found"를 돌려준다 → 이전 대화는 주소 길이 안에 들어갈 만큼만 넣는다
        const enc = (o) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replace(/\+/g, "-").replace(/\//g, "_");
        let hist = history.slice(-4).map((h) => ({ role: h.role, text: String(h.text).replace(/[#*\[\]]/g, "").replace(/\s+/g, " ").slice(0, h.role === "user" ? 150 : 200) }));
        let b64 = enc({ q, history: hist, passcode: pass });
        while (b64.length > 1500 && hist.length) { hist.shift(); b64 = enc({ q, history: hist, passcode: pass }); }
        res = await fetch(url + (url.includes("?") ? "&" : "?") + "action=chat&p=" + encodeURIComponent(b64) + "&t=" + Date.now());
      } else {
        res = await fetch(url, {
          method: "POST",
          body: JSON.stringify({ action: "chat", q, history: history.slice(-6), image: { mime: img.mime, data: img.data }, passcode: pass }),
        });
      }
      const raw = await res.text();
      let j;
      try { j = JSON.parse(raw); } catch (e) {
        // Apps Script가 JSON 대신 오류 화면(HTML)을 보낸 경우: 화면 속 오류 문장을 꺼내 보여 준다
        const msg = (raw.match(/<div[^>]*>([^<]{8,200})<\/div>/) || raw.match(/<title>([^<]+)<\/title>/) || [])[1] || "";
        throw new Error("Apps Script가 오류 화면을 보냈습니다" + (msg ? ` (${msg.trim()})` : "") +
          (img ? ". 사진 질문 연결에 문제가 있어요. 글로 질문하면 답을 받을 수 있어요."
               : ". 질문을 조금 짧게 줄이거나 '새 대화'로 다시 물어봐 주세요. 계속되면 Apps Script 배포 상태를 확인해 주세요."));
      }
      return j;
    };
    try {
      let j = await call();
      // 붐빔: 8초 쉬고 자동으로 한 번 더
      if ((j.ok && j.degraded) || (!j.ok && /붐빕니다/.test(j.error || ""))) {
        stepTimers.forEach(clearTimeout);
        wait.innerHTML = waitHtml("AI 서버가 붐벼서 잠시 후 다시 시도하는 중…");
        await new Promise((r) => setTimeout(r, 8000));
        const j2 = await call();
        if (j2.ok || !j.ok) j = j2;
      }
      if (!j.ok) throw new Error(j.error || "답을 받지 못했습니다");
      const src = (j.sources || []);
      const cited = src.slice(0, Math.max(j.citedCount || 0, 0));
      const others = src.slice(cited.length);
      const chip = (s) => `<a class="ai-src ${s.kr ? "kr" : "iq"}"${s.kr ? ` data-cite="${esc(s.law)} ${esc(s.no)}"` : ""} href="${esc(s.link)}" target="_blank" rel="noopener noreferrer" title="${esc(s.name)}${s.t ? " · " + esc(s.t) : ""}"><i>${s.kr ? "한국" : "이라크"}</i>${esc(s.law.replace(/^이라크\s*/, ""))} ${esc(s.no)}</a>`;
      wait.className = "ai-msg ai-bot" + (j.degraded ? " ai-degraded" : "");
      wait.innerHTML = md(j.answer) +
        (cited.length ? `<div class="ai-srcs"><span>근거 조문</span>${cited.map(chip).join("")}</div>` : "") +
        ((j.web || []).length ? `<div class="ai-srcs ai-web"><span>웹 출처</span>${j.web.map((w) => `<a class="ai-src web" href="${esc(w.uri)}" target="_blank" rel="noopener noreferrer"><i>웹</i>${esc(String(w.title).slice(0, 40))}</a>`).join("")}</div>` : "") +
        (others.length ? `<details class="ai-more"><summary>${j.degraded ? "찾은 조문 전체" : "함께 찾은 조문"} ${others.length}개</summary><div class="ai-srcs">${others.map(chip).join("")}</div></details>` : "") +
        (j.degraded ? `<button type="button" class="ai-retry">AI 답변 다시 받기</button>` : "");
      if (j.degraded) {
        wait.querySelector(".ai-retry").onclick = () => ask(q, img, wait);
      } else {
        history.push({ role: "user", text: q || "(사진 점검)" }, { role: "bot", text: j.answer });
        addRate(wait, q || "(사진 점검)", j.answer);
      }
    } catch (err) {
      wait.className = "ai-msg ai-bot ai-err";
      wait.innerHTML = `<p>답을 받지 못했어요. ${esc(err.message || err)}</p><button type="button" class="ai-retry">다시 시도</button>`;
      wait.querySelector(".ai-retry").onclick = () => ask(q, img, wait);
    } finally {
      stepTimers.forEach(clearTimeout);
      busy = false;
      log.scrollTop = log.scrollHeight;
    }
  }
})();


/* ==========================================================
   탭 배경 사진 미리 받기
   첫 화면이 다 뜬 뒤 다른 탭 사진도 미리 받아 '디코딩'까지 해 둔다.
   그래야 탭을 눌렀을 때 사진이 한참 뒤에 바뀌지 않고 바로 부드럽게 넘어간다.
   ========================================================== */
(function preloadTabBackgrounds() {
  const names = ["dashboard", "safety", "health", "env", "fire", "etc"];
  const keep = [];   // 받은 사진을 잡아 두어 브라우저가 버리지 않게
  const run = () => names.forEach((n, i) => setTimeout(() => {
    const im = new Image();
    im.decoding = "async";
    im.src = `assets/bg-${n}-opt.webp`;
    if (im.decode) im.decode().catch(() => {});
    keep.push(im);
  }, i * 300));
  // 첫 화면과 다투지 않게 10초 뒤부터 (2026-10-15)
  const start = () => setTimeout(() => (window.requestIdleCallback ? requestIdleCallback(run, { timeout: 3000 }) : run()), 10000);
  if (document.readyState === "complete") start(); else window.addEventListener("load", start, { once: true });
})();

/* ==========================================================
   헌수호 사용 안내 (오른쪽 아래 '사용 안내' 버튼을 눌렀을 때만 · 자동으로 뜨지 않음)
   - 장(章)별로 실제 탭을 열어 가며 화면 요소를 하나씩 짚어 준다
   - '처음부터 전체' 또는 '골라서 보기' · 이전/다음 · 키보드 ← → Esc
   ========================================================== */
(function hseGuide() {
  const KEY = "hseGuideSeen_v2";
  const NAME = "헌수호";
  const IMG = "assets/guide-mascot.webp?v=2";
  const $ = (s) => document.querySelector(s);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const visible = (el) => { if (!el) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };

  // go: 먼저 열 소분류 화면 · sel: 반짝 표시할 곳 (없거나 안 보이면 글만 보여 줌)
  const CH = [
    { id: "basic", title: "기본 화면과 도구", icon: "🧭", steps: [
      { go: "view-dashboard", sel: null, text: `이 장에서는 화면 맨 위와 어디서나 쓰는 도구들을 알려 드릴게요.<br>안내 중에는 <b>다음 · 이전</b> 버튼이나 키보드 <b>← →</b> 로 넘기고, <b>Esc</b> 나 오른쪽 위 <b>✕</b> 로 언제든 끝낼 수 있어요.` },
      { sel: ".topbar", text: `맨 위 <b>배너</b>예요. 가끔 제가 이 위를 달려가요. 오른쪽 시계 앞에 도착하면 <b>경례</b>를 하고, 안전 한마디를 해요. 가끔은 안전모를 베개 삼아 <b>잠깐 낮잠</b>도 자요 💤<br>달리는 저를 <b>눌러 보면</b> 말을 걸고, 자고 있을 때 누르면 깨어나요!` },
      { sel: ".clock-block", text: `<b>시계</b>예요. 큰 글씨가 <b>바그다드 현지 시각</b>, 아래 작은 글씨가 <b>한국 시각</b>(6시간 빠름)이에요. 본사와 통화할 때 참고하세요.` },
      { sel: "#visitCounter", opt: true, text: `제목 아래 <b>TODAY | TOTAL</b> 은 싸이월드 미니홈피처럼 이 상황판을 <b>오늘 / 지금까지 연 기기 수</b>예요. 초록 점 <b>NOW</b> 는 <b>지금 이 화면을 열어 둔 기기 수</b>예요(몇 분 단위로 갱신). 옆의 💻·📱 는 그중 <b>컴퓨터 / 휴대폰</b> 수예요. 같은 PC·폰은 새로고침해도 <b>하루 한 번만</b> 세고, 이름 같은 정보는 받지 않아요. 마우스를 올리면 <b>최근 방문자 추이 그래프</b>와 <b>이번 달 많이 본 탭</b>이 살짝 떠요.` },
      { sel: "#vcGift", opt: true, text: `방문자 숫자 아래 🎁 줄은 <b>100번째 · 1,000번째 방문자 선물</b> 안내예요. 행운의 번호에 걸리면 축하 창이 뜨니, 그 화면을 <b>캡처해서 HSE팀</b>에 보내 주세요.` },
      { sel: "#netPill", text: `시계 오른쪽 국기 아래는 <b>인터넷 속도</b>예요. 마우스를 올리면 <b>오늘 측정 기록·끊김 횟수·화상회의 가능 여부</b>가 떠요. 이 PC에서 잰 <b>다운로드 속도(Mbps)</b>와 <b>응답 시간(ms)</b>을 보여 줘요.<br>🟢 좋음(5Mbps 이상) · 🟡 보통(1~5) · 🔴 느림(1 미만)이고, 끊기면 <b>'인터넷 끊김'</b>이 떠요. 15분마다 자동으로 재고, <b>누르면 바로</b> 더 정확하게 다시 재요. fast.com 처럼 가까운 측정 서버(Cloudflare)에서 받아서 재요.<br>화면이 비어 보이거나 지도가 안 뜰 때 여기가 빨간색이면 인터넷 탓이니 잠시 뒤 새로고침하세요.` },
      { sel: "#iqAlert", opt: true, text: `메뉴 위 띠에는 <b>🆕 새 기능 소개</b>와 <b>이라크 공휴일·휴무 발표</b>가 떠요. 새 기능은 7초마다 넘어가고 <b>보기 ›</b>를 누르면 그 화면으로 바로 가요. <b>전체</b>로 한눈에 보고, <b>✕</b>로 닫으면 다시 안 떠요.` },
      { sel: ".group-bar", text: `여기가 <b>대분류 메뉴</b>예요: 종합현황 · 안전 · 보건 · 환경 · 소방 · 기타.<br>하나를 누르면 바로 아래에 <b>소분류 탭</b> 줄이 나타나고, 마지막으로 보던 소분류를 기억해요.` },
      { sel: ".sa-alert", opt: true, text: `화면 아래 빨간 띠는 <b>중대재해 보도 알림</b>이에요. 최근 3일 안에 국내 산업현장 사망사고 기사가 나오면 <b>회사명과 기사 제목</b>이 떠요. 같은 사고 기사는 하나로 묶어 '보도 n건'으로 보여 주고, 누르면 상황실 안에서 기사 앞부분 미리보기가 떠요.<br>첫 보도는 사실과 다를 수 있으니 원문과 고용노동부 발표를 확인하세요. ✕ 로 닫으면 새 사고 기사가 올 때까지 숨어요.` },
      { sel: "#langSwitcher", text: `<b>언어 선택</b>이에요. <b>ENG</b> 나 <b>العربية</b> 를 누르면 화면 글자가 자동 번역돼요. 영어·아랍어를 쓰는 동료에게 보여 줄 때 좋아요.<br>자동 번역이라 어색한 말이 있을 수 있으니 중요한 내용은 한국어로 한 번 더 확인하세요.` },
      { sel: "#familySiteSelect", text: `<b>패밀리사이트</b> 바로가기예요. 목록에서 <b>BNCP AI Assistant</b>, <b>BNCP Clinic EMR</b>(현장 클리닉 진료기록), <b>BNCP HSE Workbench</b>(HSE 업무·폐기물·일보, 등록된 담당자만 사용), <b>BNCP Camp Maintenance Portal</b>(캠프 유지보수), <b>BNCP Equipment</b>(장비 수리 관리), <b>IRIS</b>(이라크 규제·수입·조달시장 모니터) 같은 관련 사이트를 고르면 새 창으로 열려요.` },
      { sel: "#setBtn", opt: true, text: `메뉴줄 오른쪽 <b>⚙ 설정</b>을 누르면 세 가지가 있어요.<br>• <b>화면 모드</b> — 🌙 다크 / ☀️ 라이트 (밝은 사무실에선 라이트가 편해요. PC마다 기억해요)<br>• <b>📌 바탕화면 바로가기</b> — PC 바탕화면에 무재해 아이콘으로 상황실 바로가기 만드는 법<br>• <b>🖼 배경 보기</b> — 카드를 잠시 숨기고 배경 사진 보기 (다시 누르거나 <b>Esc</b> 로 복귀). 한동안 화면을 안 만지면 상황실 화면처럼 자동으로 배경이 보이기도 해요.` },
      { sel: ".talk-fab", opt: true, text: `<b>💬 1:1 상담</b>이에요. 안전·보건·환경 관련 궁금한 점이나 현장에서 본 위험을 남기면 <b>HSE 담당자</b>가 이 창에 바로 답해 드려요. 위에 <b>🟢 담당자 접속 중</b>이면 금방 답이 와요.<br>창을 닫아도 대화는 이 PC에 이어지고, 답장이 오면 버튼에 빨간 숫자가 떠요.` },
      { sel: ".ai-fab", text: `오른쪽 아래 <b>법령 도우미</b>예요. "고소작업 안전대 기준은?", "임시소방시설 설치 대상은?", "이라크 노동법 근로시간은?" 처럼 <b>평소 말투로 물어보면</b> <b>한국 산업안전보건법·소방 법령</b>과 <b>이라크 법</b>을 함께 찾아서 답해 줘요.<br>📷 <b>현장 사진</b>을 올리면 위험요소도 짚어 줘요. 답 속 <b>[조문]</b>을 누르면 조문·<b>별표</b> 원문이 그 자리에서 바로 펼쳐지고, 👍/👎로 답을 평가할 수 있어요. 답은 참고용이니 중요한 판단은 원문으로 확인하세요.` },
      { sel: null, text: `안내를 다시 보고 싶으면 화면 <b>오른쪽 아래 '사용 안내'</b> 버튼을 누르세요. 거기서 필요한 장만 골라 볼 수도 있어요.` },
    ]},
    { id: "home", title: "종합현황", icon: "📊", steps: [
      { go: "view-dashboard", sel: ".hero-panel", text: `<b>무재해 연속일수</b>예요. 마지막 사고 이후 며칠째 무재해인지, 그리고 <b>착공 후 경과일</b>을 함께 보여 줘요. 숫자는 매일 자동으로 올라가요.` },
      { sel: ".hero-notices", text: `같은 카드 아래쪽은 <b>공지사항 / 알림</b>이에요. HSE 팀이 올린 공지가 <b>긴급</b>(빨강) · <b>주의</b>(노랑) · <b>안내</b>(청록)로 구분돼 떠요. <b>중요한 공지일수록 위</b>에 오고, 많아지면 스크롤 없이 카드가 그만큼 길어져요.` },
      { sel: ".heat-panel .heat-status", text: `<b>옥외작업 환경 상태</b>예요. 현장 체감온도를 기준으로 <b>정상 · 주의 · 경고 · 위험</b> 네 단계 중 어디인지와 작업 권고사항을 알려 줘요.` },
      { sel: ".heat-wx", text: `같은 카드 아래쪽은 <b>현장 날씨·대기환경</b>이에요. 기온·체감온도·습도·바람, 미세먼지(PM10·PM2.5)·자외선·오존, 일출·일몰·강수확률을 보여 줘요. 바람이 세면 <b>양중·고소작업</b> 전에 꼭 확인하세요.` },
      { sel: ".today-work-panel", text: `<b>오늘 작업 현황</b>이에요. 작업구역 일정(구글 시트)에서 오늘 날짜만 모아 <b>작업 건수 · 투입 인원 · 위험작업 수</b>를 보여 줘요.<br>아래 <b>'작업구역 탭에서 보기 →'</b> 를 누르면 지도로 바로 넘어가요.` },
      { sel: ".today-list-panel", text: `옆 카드는 <b>오늘 작업 목록</b>이에요. 오늘 작업을 하나씩 보여 주고, <b>위험작업이 맨 위</b>에 빨간 표시로 와요. 구역·세부위치, 인원, 담당자, <b>사용장비</b>까지 한눈에 볼 수 있어요.` },
      
      { sel: ".holiday-panel", opt: true, text: `<b>달력</b>이에요. ‹ › 로 달을 옮기고, <b>한국 공휴일</b>(빨강) · <b>이라크 공휴일</b>(청록) · <b>현장 일정</b>(금색)을 점으로 구분해요. 얼음물 배부 종료, 안전보건교육 같은 현장 일정은 아래 목록에 📌로 나와요. 매달 <b>1~5일</b>은 <b>🧯 소화기 일제 점검 기간</b>으로 날짜 아래 주황 띠가 그어져요. 이슬람력 휴일은 달 관측에 따라 하루쯤 바뀔 수 있어요.` },
      { sel: "#fxWidget", opt: true, text: `<b>환율</b>이에요. 달러→이라크 디나르(<b>공식 고시</b>와 <b>시장 환율</b>), 달러→원, 엔·위안→원을 보여 줘요.` },
    ]},
    { id: "safety", title: "안전", icon: "⛑️", steps: [
      { go: "view-sa", sel: "#saStage", text: `<b>안전 › 국내 중대재해 현황</b>이에요. 최근 국내 중대재해를 카드로 넘겨 보여 줘요.<br>아래 <b>‹ ›</b> 로 넘기고, <b>❚❚</b> 로 자동 넘김을 멈출 수 있어요.` },
      { sel: "#saSide", text: `오른쪽은 <b>고용노동부 통계 요약</b>이에요. 전체 사고사망자, 발생유형별·규모별 사망자 수와 <b>전년 대비 증감</b>을 ‹ › 로 넘겨 볼 수 있어요.` },
      { go: "view-accidents", sel: "#accidentContainer", text: `<b>사고사례</b>예요. 한국산업안전보건공단의 국내 산업재해 사례를 모아 두었고, <b>건설업은 따로 표시</b>해요.<br>업종·사고 유형 버튼으로 걸러 보고, 아래 <b>더 보기</b>로 더 불러와요. 📄 버튼은 공단 원문 자료로 연결돼요.` },
      { go: "view-procedures", sel: "#kgQuery", text: `<b>KOSHA GUIDE</b> 탭이에요. 안전보건공단 기술지침을 찾아서 절차서·작업계획을 만들 때 참고해요.<br>검색칸에 "비계", "밀폐공간", "C-30" 처럼 <b>이름이나 번호</b>를 넣어 보세요.` },
      { sel: "#kgWorks", text: `자주 찾는 작업(작업허가, 위험성평가, 비계, 크레인, 굴착, 용접·화기 등)은 <b>버튼 한 번</b>으로 걸러져요. 목록을 누르면 공단 <b>공식 최신본</b>이 열려요.<br>KOSHA GUIDE 는 법적 의무가 아닌 <b>권고 지침</b>이에요.` },
      { go: "view-workzone", sel: ".workzone-panel", text: `<b>작업구역</b>이에요. 공사팀·관리재경팀이 같이 쓰는 <b>구글 시트 작업일정</b>을 지도에 표시해요.<br>작업 등록 방법은 목차의 <b>'작업구역 작업 등록'</b> 장에서 자세히 알려 드려요.` },
    ]},
    { id: "wz", title: "작업구역 작업 등록", icon: "🗺️", wz: true, steps: [
      { go: "view-workzone", act: () => window.wzShowHome && window.wzShowHome(false), sel: "#wzHome", text: `여기가 <b>작업구역</b>이에요. 처음엔 <b>이라크 지도</b>와 함께 BNCP 현장의 세 구역(<b>캠프 · Site 북부 · Site 남부</b>)이 나오고, 구역마다 <b>오늘 작업 건수·위험작업·인원</b>이 보여요. 보고 싶은 구역을 누르세요.` },
      { act: () => window.wzOpenZone && window.wzOpenZone(0), sel: ".wz-zone-tabs", text: `구역에 들어오면 위쪽 버튼으로 다른 구역으로 바로 옮길 수 있고, <b>🗺 구역 선택</b>을 누르면 지도 화면으로 돌아가요.` },
      { sel: "#wzScheduleCol", text: `오른쪽은 <b>주간 작업일정</b>이에요. ‹ › 로 주를 옮기고, 요일을 누르면 그날 작업 위치가 지도에 표시돼요.` },
      { sel: "#wzFilterBar", text: `위쪽 숫자 줄에서 <b>오늘 작업·인원·위험·동시작업·내일 입력 건수</b>를 한눈에 보고, 오른쪽 <b>팀 버튼과 '파트' 선택</b>으로 그 팀·파트 작업만 걸러 볼 수 있어요.` },
      { sel: "#wzCopyWeek", opt: true, text: `<b>📋 지난주 작업 그대로 가져오기</b>를 누르면 지난주 같은 요일 작업이 이번 주로 한꺼번에 복사돼요. 작업마다 있는 <b>복사</b> 버튼은 같은 작업을 날짜만 바꿔 다시 넣을 때 써요.<br>같은 날 가까운 자리에 위험한 작업이 겹치면(용접 옆 도장, 크레인 인양 아래 작업 등) <b>🚧 동시작업 주의</b>가 뜨고, 바람·더위가 심한 날은 크레인·고소작업에 <b>🌬 경고</b>가 붙어요.` },
      { sel: "#wzPickToggle", text: `작업을 새로 넣으려면 <b>➕ 지도에 작업 추가</b>를 누르고, 지도에서 작업 위치를 클릭하세요.` },
      { sel: "#wzViewport", text: `그러면 입력창이 떠요. <b>날짜 · 작업시간(몇 시~몇 시) · 파트 · 작업내용(필수)</b>을 넣고, <b>사용장비</b>(종류 → 규격 → 대수 → 추가), 세부위치, <b>위험작업 체크</b>, 작업인원, 담당자를 채운 뒤 <b>저장</b>을 누르면 구글 시트에 바로 저장돼요.<br>위험작업으로 체크하면 종합현황 '오늘 작업'에 ⚠ 로 따로 세어져요.` },
      { sel: "#wzCoToggle", opt: true, text: `<b>🎯 상황도</b>가 켜져 있으면 지도 위·아래에 작업 위치마다 <b>확대 사진 상자</b>가 붙고 선으로 이어져요. 끄면 핀만 보여요.<br>마우스 휠로 확대하면 지도 칸 안에 스크롤이 생겨서 <b>드래그나 스크롤로</b> 움직일 수 있어요. 가까운 자리에 위험한 작업이 겹치면 지도에 빨간 점선과 <b>⚠</b> 가 떠요.` },
      { sel: "#wzUnplaced", text: `시트에만 있고 <b>지도 위치가 없는 작업</b>은 여기에 모여요. 작업을 누른 다음 지도에서 위치를 클릭하면 저장돼요.` },
      { sel: ".wz-edit", text: `등록한 작업은 일정 목록의 <b>수정 · 삭제</b> 버튼으로 고칠 수 있어요. 수정창에서 <b>위치 다시 찍기</b>도 돼요.` },
      { sel: null, text: `시트에서 직접 고친 내용은 <b>새로고침</b>하면 반영돼요. 사이트에서 추가한 건 바로 보여요.` },
    ]},
    { id: "health", title: "보건", icon: "🩺", steps: [
      { go: "view-health-medical", sel: "#medCards", text: `<b>보건 › 주변 의료기관</b>이에요. 맨 위 카드에 <b>가장 가까운 병원 · 응급실 · 공립 병원</b>과 차로 거리·시간을 요약해요. 카드를 누르면 지도에서 그 병원으로 이동해요.` },
      { sel: "#medMap", text: `<b>지도</b>예요. 현장을 중심으로 <b>10 · 20 · 40 km</b> 원이 그려져 있어요. 점을 누르면 병원 이름과 거리가 나와요.` },
      { sel: "#medFilter", text: `위 버튼으로 <b>병원 · 응급실 · 공립 · 의원·보건소</b>만 골라 볼 수 있고, 옆 <b>진료과</b> 목록에서 정형외과·화상·안과 등을 고르면 그 과가 있는 곳만 남아요.<br>진료과는 병원 이름과 지도 정보로 <b>추정</b>한 것이라 방문 전 전화로 확인하세요.` },
      { sel: "#medList", text: `<b>목록</b>은 가까운 순이에요. 이름은 <b>영어</b>를 먼저, 아래에 <b>아랍어</b>를 함께 적어서 현지 기사님께 그대로 보여 줄 수 있어요.<br><b>길찾기</b>를 누르면 구글 지도 경로가 열려요. 거리·시간은 <b>교통 상황이 반영되지 않은</b> 값이에요.` },
      { go: "view-health-clinic", sel: ".clinic-panel", text: `<b>보건 › 클리닉 진료현황</b>이에요. 진료 건수, 많이 온 증상, 부상 통계와 추이를 보여 줘요. 누가 왔는지가 아니라 <b>현장 건강 경향</b>을 보는 곳이에요.` },
      { sel: "#clinicMeta", text: `이 카드의 통계는 <b>BNCP Clinic EMR</b>(클리닉 전자 진료기록)에서 <b>30분마다 자동으로</b> 들어와요. 이름·사번·회사 같은 개인정보 없이 <b>건수만</b> 받아요. 개별 진료 기록은 EMR에서 등록된 클리닉 담당자만 볼 수 있어요.` },
      { go: "view-health-kdca", sel: ".kdca-panel", text: `<b>국내 감염병 현황</b>이에요. 질병관리청 주간 신고 통계로 <b>등급별 건수</b>, 많이 늘어난 감염병, <b>해외 유입</b> 사례를 보여 줘요. 휴가 복귀자 관리에 참고하세요.` },
      { go: "view-health-world", sel: "#hwMetric", text: `<b>세계 의료 수준</b>이에요. 세계은행·WHO 지표 8개로 <b>나라마다 의료 인프라 점수(0~100)</b>를 매겨 지도와 순위로 보여 줘요. 위 버튼으로 <b>의사 수·병상·기대수명</b>처럼 지표 하나만 골라 볼 수 있고, 지역을 고르면 지도가 그 지역으로 확대돼요. 나라를 누르면 <b>이라크·한국과 나란히 비교</b>해요. 파견·출장지 의료 수준을 가늠할 때 쓰세요.` },
      { go: "view-iraq-moh", sel: "#view-iraq-moh .iraq-news-panel", text: `<b>이라크 보건부 소식</b>이에요. 현지 감염병·예방접종·보건 공지를 모아 한국어로 보여 줘요.` },
      { go: "view-health-issues", sel: "#view-health-issues .bnews-panel", text: `<b>세계 보건 이슈</b>예요. 페스트·에볼라·조류인플루엔자처럼 <b>세계적으로 화제가 되는 감염병 소식</b>을 국내 보도와 해외·이라크 보도로 나눠 모았어요. 해외 기사는 한국어로 번역돼 있고, <b>기사를 누르면 본문이 펼쳐져요.</b> 6시간마다 새로 모아요.` },
      { go: "view-health-confined", sel: ".cs-panel", text: `<b>밀폐공간 작업</b> 탭의 <b>환기 계산기</b>예요. 공간 크기, 송풍기 풍량·대수, 덕트 길이·꺾임을 넣으면 <b>작업 전 환기 시간</b>과 작업 중 필요 풍량을 계산해 줘요.<br>아래로 내리면 <b>적정공기 기준</b>(산소 18~23.5% 등)과 <b>가스측정기 사용법</b>도 있어요.` },
    ]},
    { id: "env", title: "환경", icon: "🌤️", steps: [
      { go: "view-env-weather", sel: ".hsewx-panel", text: `<b>환경 › 날씨·대기환경</b>이에요. 체감온도·바람·자외선 같은 <b>작업 안전 기상 지표</b>를 <b>비스마야와 서울</b>로 나란히 비교해요.` },
      { go: "view-env-dust", sel: "#dustAlert", text: `<b>모래폭풍 예보</b>예요. 앞으로 <b>5일</b> 동안 먼지 농도를 예보해서, 심한 날이면 맨 위에 경고가 떠요.` },
      { sel: "#view-env-dust .dust-chart-wrap", text: `날짜별 카드와 아래 <b>시간별 그래프</b>로 언제 가장 심한지 볼 수 있어요. 심한 시간대에는 <b>방진마스크·보안경</b>을 챙기고 양중작업은 미루는 게 좋아요.` },
      { go: "view-env-aqi", sel: "#aqiMode", text: `<b>세계 대기질 순위</b>예요. 위 버튼으로 <b>나라 / 도시</b>, <b>전 세계 / 중동만</b>을 바꿔 가며 순위를 볼 수 있어요. 미국 EPA 기준 AQI 이고 3시간마다 갱신돼요.` },
      { go: "view-env-quake", sel: "#quakeMap", text: `<b>중동 지진 현황</b>이에요. 최근 30일 동안 규모 2.5 이상 지진을 지도에 표시해요. 원이 클수록 규모가 커요.` },
      { go: "view-iraq-moen", sel: "#view-iraq-moen .iraq-news-panel", text: `<b>이라크 환경부 소식</b>이에요. 모래폭풍·대기오염·환경 규정 관련 현지 공지를 모아요.` },
    ]},
    { id: "fire", title: "소방", icon: "🚒", steps: [
      { go: "view-fires", sel: "#fireAlert", text: `<b>소방 › 화재 현황</b>이에요. NASA 위성이 감지한 이라크 화재를 보여 줘요. 현장 <b>10 km 안</b>에서 새 화재가 잡히면 여기 <b>경보</b>가 떠요.` },
      { sel: "#fireMap", text: `<b>지도</b>에서 <b>빨간 점</b>은 24시간 안, <b>주황</b>은 24~48시간, <b>회색</b>은 <b>가스 플레어</b> 같은 상시 열원이에요. ★ 가 현장이에요.<br>위성이 지나간 시각 기준이라 보통 <b>몇 시간 전</b> 상황이고, 작은 화재나 구름 낀 날은 안 잡힐 수 있어요.` },
      { go: "view-iraq-cd", sel: ".cd-intro-panel", text: `<b>이라크 민방위(소방) 소식</b>이에요. 위에는 민방위총국 소개와 연락처, 아래에는 현지 화재·구조 소식이 있어요.` },
      { go: "view-fire-news", sel: "#fnewsTags", text: `<b>화재 사례</b>예요. 왼쪽은 <b>국내 건설현장·공장·창고·숙소 화재</b>, 오른쪽은 <b>중동 대형 화재</b>(한국어 번역)를 3시간마다 모아요. 위 버튼으로 <b>용접·불티, 단열재, 전기·배터리</b>처럼 원인별로 골라 볼 수 있어 아침 TBM 사례 공유에 좋아요.` },
    ]},
    { id: "etc", title: "기타", icon: "🧩", steps: [
      { go: "view-iraq-issues", sel: "#view-iraq-issues .bnews-panel", text: `<b>기타 › 이라크 주요 이슈</b>예요. 치안·시위·정치·공휴일·정전·유가처럼 <b>현장 생활과 출퇴근에 영향을 줄 수 있는 이라크 소식</b>을 3시간마다 모아요. 위의 <b>분류 버튼</b>으로 골라 볼 수 있고, 기사를 누르면 본문이 펼쳐져요.` },
      { go: "view-bismayah", sel: "#bnewsList", text: `<b>기타 › 비스마야 소식</b>이에요. <b>비스마야</b>가 나온 뉴스를 3시간마다 모아서 왼쪽은 <b>국내 뉴스</b>(한국 언론), 오른쪽은 <b>이라크 뉴스</b>(현지 아랍어·영어 기사, 제목 한국어 번역)로 나눠 보여 줘요. 기사를 누르면 그 자리에서 <b>본문 미리보기</b>가 펼쳐지고, 맨 아래 링크로 전체 기사를 볼 수 있어요. 그 아래에는 <b>비스마야 유튜브 영상</b>도 썸네일로 모아 두었어요.` },
      { go: "view-ships", sel: ".air-switch", text: `<b>해상·항공 현황</b>이에요. 중동 상공 항공기와 이라크 공항이 1분마다 갱신되고, 비행기를 누르면 편명·고도가 나와요. 아래로 내리면 <b>걸프만 선박 현황</b>도 있어요. 출장·자재 운송 일정 볼 때 참고하세요.` },
      { go: "view-global", sel: "#globalFilter", text: `<b>건설사 해외현장</b>이에요. 국내 건설사의 해외 현장을 지도와 표로 보여 줘요. 위 버튼으로 회사를 골라 볼 수 있어요.<br>표와 지도 팝업의 <b>기간 · 공정</b> 막대 두 줄은 계약기간이 얼마나 지났는지와 <b>DART 공시 공정률</b>을 나란히 보여 줘요. 공정이 기간보다 많이 뒤처지면 <b>주황색</b>이에요.` },
      { go: "view-embassy", sel: "#view-embassy .embassy-panel", text: `<b>중동 각국 대사관 공지</b>예요. 이라크와 주변국 <b>대한민국 대사관의 안전공지</b>를 매일 모아요. 버튼으로 나라와 공지 종류를 고르고, 제목을 누르면 원문이 열려요.` },
      { go: "view-travel", sel: "#travelMap", text: `<b>주변국 여행경보</b>예요. 외교부 여행경보 단계(여행유의 · 자제 · 출국권고 · 금지)를 지도에 색으로 보여 줘요. 휴가·출장 경유지 확인할 때 보세요.` },
      { go: "view-suggest", sel: "#sugForm", text: `<b>개선 건의·제안</b>이에요. 현장 안전이나 이 사이트에 바라는 점을 남겨 주세요.<br><b>분류</b>를 고르고 <b>제목 · 내용</b>(필수)을 쓰고, 위치와 이름은 원하면 적어요. 이름은 목록에 <b>성만</b> 보여요.` },
      { sel: "#sugList", text: `남긴 건의는 아래 목록에 쌓여요. 담당자가 확인하면 상태가 <b>접수 → 검토중 → 반영 / 보류</b>로 바뀌고, <b>담당자 답변</b>도 여기서 볼 수 있어요.` },
    ]},
  ];
  // 작업구역 숨김 중이면 안내에서도 뺀다 (window.WZ_OFF)
  if (window.WZ_OFF) {
    for (let i = CH.length - 1; i >= 0; i--) {
      if (CH[i].wz) { CH.splice(i, 1); continue; }
      CH[i].steps = CH[i].steps.filter((st) => st.go !== "view-workzone");
    }
  }

  let root, ring, bubble, running = false, stopFlag = false;
  function build() {
    if (root) return;
    root = document.createElement("div");
    root.className = "hse-guide";
    root.innerHTML = `
      <div class="hg-ring" hidden></div>
      <div class="hg-char"><img src="${IMG}" alt="${NAME}"><span class="hg-tag">${NAME}</span></div>
      <div class="hg-bubble" role="dialog" aria-live="polite" aria-label="${NAME} 사용 안내">
        <div class="hg-head"><span class="hg-who">${NAME}</span><span class="hg-chap"></span><button type="button" class="hg-x" data-v="close" aria-label="안내 닫기">✕</button></div>
        <div class="hg-text"></div>
        <div class="hg-bar"><i></i></div>
        <div class="hg-actions"></div>
      </div>`;
    document.body.appendChild(root);
    ring = root.querySelector(".hg-ring");
    bubble = root.querySelector(".hg-bubble");
  }
  // 위에 붙어 있는 배너(상단 바) 아래 끝: 표시 영역이 배너에 가려지지 않게 기준으로 쓴다
  const hdrBottom = () => { const t = document.querySelector(".topbar"); return t ? Math.max(0, t.getBoundingClientRect().bottom) : 0; };
  function place(el) {
    bubble.classList.remove("hg-top");
    bubble.style.top = "";
    if (!el || !visible(el)) { ring.hidden = true; followChar(null); return; }
    const r = el.getBoundingClientRect();
    const inHdr = !!el.closest(".topbar"); // 배너 안에 있는 것(시계·제목)은 배너 기준으로 자르지 않는다
    const pad = 6, hdr = inHdr ? 0 : hdrBottom();
    const top = Math.max(r.top - pad, hdr + 4), bottom = Math.min(r.bottom + pad, innerHeight - 4);
    const left = Math.max(r.left - pad, 4), right = Math.min(r.right + pad, innerWidth - 4);
    Object.assign(ring.style, { left: left + "px", top: top + "px", width: Math.max(right - left, 20) + "px", height: Math.max(bottom - top, 20) + "px" });
    ring.hidden = false;
    // 말풍선이 표시한 곳을 가리면 위쪽으로 옮긴다
    // 말풍선이 표시한 곳을 가리면 위쪽으로 옮긴다. 단, 긴 영역은 윗부분이 보여야 하므로 아래에 둔다
    const tall = bottom - top > (innerHeight - hdr) * 0.55;
    const b = bubble.getBoundingClientRect();
    if (!tall && b.width && !(b.right < r.left || b.left > r.right || b.bottom < top || b.top > bottom)) {
      bubble.classList.add("hg-top");
      if (innerWidth > 700) bubble.style.top = hdr + 14 + "px";
    }
    followChar({ left, top, right, bottom });
  }
  // 말풍선이 위로 올라가면 헌수호도 말풍선 옆으로 따라 올라간다 (표시한 곳을 가리면 제자리)
  function followChar(t) {
    const ch = root.querySelector(".hg-char");
    let dy = 0, side = false;
    if (bubble.classList.contains("hg-top") && innerWidth > 700) {
      const b = bubble.getBoundingClientRect(), h = ch.offsetHeight, w = ch.offsetWidth, cl = ch.offsetLeft;
      dy = Math.round(b.top + 238 - innerHeight);   // 평소(꼬리가 발끝에서 194px 위)와 같은 자리에 말풍선 꼬리(위에서 44px)가 오게
      dy = Math.min(0, Math.max(dy, 4 - (innerHeight - h)));                    // 화면 위로 넘치지 않게
      const cTop = innerHeight - h + dy, cBot = cTop + h;
      // 그림 둘레 여백은 빼고, 40px 넘게 겹칠 때만 '가린다'고 본다
      const ox = t ? Math.min(cl + w * 0.85, t.right) - Math.max(cl + w * 0.15, t.left) : 0;
      const oy = t ? Math.min(cBot - 20, t.bottom) - Math.max(cTop, t.top) : 0;
      const hit = t && ox > 40 && oy > 40;
      if (hit) dy = 0; else side = true;
    }
    ch.style.setProperty("--hg-dy", dy + "px");
    bubble.classList.toggle("hg-side", side);
  }
  async function goView(id) {
    const cur = document.querySelector(".view.active");
    if (cur && cur.id === id) return;
    const t = document.querySelector(`.tab-btn[data-view="${id}"]`);
    if (t) t.click();
    window.scrollTo({ top: 0 });
    await wait(350);
  }
  // 버튼 한 줄을 그리고 누른 값(data-v)을 돌려준다
  let keyHandler = null;
  function ask(html, actsHtml, keys) {
    return new Promise((resolve) => {
      bubble.classList.remove("pop"); void bubble.offsetWidth; bubble.classList.add("pop");
      root.querySelector(".hg-text").innerHTML = html;
      const acts = root.querySelector(".hg-actions");
      acts.innerHTML = actsHtml;
      const done = (v) => { removeEventListener("keydown", keyHandler); keyHandler = null; bubble.onclick = null; resolve(v); };
      bubble.onclick = (e) => { const b = e.target.closest("button[data-v]"); if (b) done(b.dataset.v); };
      if (keyHandler) removeEventListener("keydown", keyHandler);
      keyHandler = (e) => {
        if (e.target.closest && e.target.closest("input,textarea,select")) return;
        if (e.key === "Escape") done("close");
        else if (keys && e.key === "ArrowRight") done("next");
        else if (keys && e.key === "ArrowLeft") done("prev");
      };
      addEventListener("keydown", keyHandler);
      const p = acts.querySelector(".hg-primary"); if (p) p.focus({ preventScroll: true });
    });
  }
  function setHead(chap, frac) {
    root.querySelector(".hg-chap").textContent = chap || "";
    const bar = root.querySelector(".hg-bar");
    bar.hidden = frac == null;
    if (frac != null) bar.firstElementChild.style.width = Math.round(frac * 100) + "%";
  }
  async function showStep(ch, i, pos) {
    const step = ch.steps[i];
    if (step.go) await goView(step.go);
    if (step.act) { try { step.act(); } catch (e) {} await wait(300); }
    let el = step.sel ? $(step.sel) : null;
    // 늦게 그려지는 화면은 잠깐 기다린다 (최대 2초)
    for (let k = 0; step.sel && k < 10 && !visible(el); k++) { await wait(200); el = $(step.sel); }
    if (el && visible(el) && el.closest(".topbar")) {
      window.scrollTo({ top: 0, behavior: "smooth" }); await wait(300); // 배너는 늘 보이므로 맨 위로만
    } else if (el && visible(el)) {
      // 긴 영역은 윗부분이 배너 바로 아래에 오게, 짧은 영역은 화면 가운데에 오게 스크롤
      const r = el.getBoundingClientRect(), hdr = hdrBottom();
      const room = innerHeight - hdr - 230;
      const tall = r.height > room;
      if (tall) {
        if (Math.abs(r.top - (hdr + 16)) > 8) { window.scrollTo({ top: scrollY + r.top - hdr - 16, behavior: "smooth" }); await wait(550); }
      } else if (r.top < hdr + 10 || r.bottom > innerHeight - 200) {
        window.scrollTo({ top: scrollY + r.top - hdr - Math.max(16, (room - r.height) / 2), behavior: "smooth" }); await wait(550);
      }
    } else el = null;
    if (step.opt && !el) return "auto"; // 화면이 좁아 안 보이는 위젯은 건너뛴다
    setHead(`${ch.icon} ${ch.title} · ${i + 1}/${ch.steps.length}`, pos);
    ring.hidden = true;
    const p = ask(step.text,
      `<button type="button" data-v="menu" class="hg-ghost">목차</button>` +
      `<button type="button" data-v="prev"${pos === 0 ? " disabled" : ""}>이전</button>` +
      `<button type="button" data-v="next" class="hg-primary">다음</button>`, true);
    place(el);
    const onMove = () => place(el);
    addEventListener("resize", onMove); addEventListener("scroll", onMove, true);
    const v = await p;
    removeEventListener("resize", onMove); removeEventListener("scroll", onMove, true);
    return v;
  }
  // 장 목록(chs)을 차례로 보여 준다. 'menu'·'close' 면 그 값을 돌려준다
  async function runChapters(chs) {
    let dir = 1;
    const flat = [];
    chs.forEach((ch) => ch.steps.forEach((_, i) => flat.push([ch, i])));
    let k = 0;
    while (k < flat.length) {
      const [ch, i] = flat[k];
      if (ch.wz && i === 0) {
        ring.hidden = true; setHead(`${ch.icon} ${ch.title}`, null);
        root.querySelector(".hg-text").innerHTML = "작업구역 화면으로 이동할게요…";
        root.querySelector(".hg-actions").innerHTML = "";
        await goView("view-workzone");
        for (let t = 0; t < 30 && !visible($(".wz-zone-tabs")); t++) await wait(200);
      }
      const v = await showStep(ch, i, flat.length > 1 ? k / (flat.length - 1) : 1);
      if (v === "auto") { k = Math.max(0, k + dir); if (k === 0 && dir < 0) dir = 1; }
      else if (v === "next") { dir = 1; k++; }
      else if (v === "prev") { dir = -1; k = Math.max(0, k - 1); }
      else return v;
    }
    return "done";
  }
  function menuHtml() {
    return `<div class="hg-menu">${CH.map((c) => `<button type="button" data-v="ch:${c.id}"><span>${c.icon}</span>${c.title}<em>${c.steps.length}단계</em></button>`).join("")}</div>`;
  }
  async function menu() {
    ring.hidden = true; setHead("목차", null);
    return ask(`어떤 부분이 궁금하세요? <b>장</b>을 고르면 그 화면을 열어서 하나씩 짚어 드려요.${menuHtml()}`,
      `<button type="button" data-v="all" class="hg-primary">처음부터 전체 보기</button><button type="button" data-v="close">닫기</button>`, false);
  }
  async function finish() {
    ring.hidden = true; setHead("끝", 1);
    await goView("view-dashboard");
    return ask(`안내 끝! 수고하셨어요 🙌<br>다시 보고 싶으면 <b>오른쪽 아래 '사용 안내'</b>를 누르세요. 저는 배너 위에서 순찰하고 있을게요. <b>오늘도 무재해!</b>`,
      `<button type="button" data-v="menu">목차로</button><button type="button" data-v="close" class="hg-primary">닫기</button>`, false);
  }

  async function start(opts) {
    if (running) return;
    running = true;
    document.body.classList.add("hg-running");
    if (window.hseSetReveal && document.body.classList.contains("bg-reveal")) window.hseSetReveal(false);
    build();
    root.classList.remove("out");
    requestAnimationFrame(() => root.classList.add("in"));
    await wait(650);
    const total = CH.reduce((s, c) => s + c.steps.length, 0);
    setHead("반가워요", null);
    let v = (opts && opts.menu) ? "pick" : await ask(
      `안녕하세요! 저는 비스마야 현장 안전 지킴이 <b>${NAME}</b>예요. 🫡<br>이 상황실은 <b>안전 · 보건 · 환경 · 소방</b> 정보를 한곳에 모아 둔 곳이에요. 메뉴를 하나씩 직접 열어 가며 자세히 알려 드릴게요.<br><small>전체 ${CH.length}장 · ${total}단계 · 약 5분</small>`,
      `<button type="button" data-v="all" class="hg-primary">처음부터 전체 안내</button><button type="button" data-v="pick">골라서 보기</button><button type="button" data-v="close">다음에 볼게요</button>`, false);
    while (v !== "close") {
      if (v === "pick" || v === "menu") v = await menu();
      else if (v === "all") { v = await runChapters(CH); if (v === "done") v = await finish(); }
      else if (v.startsWith("ch:")) {
        const ch = CH.find((c) => c.id === v.slice(3));
        v = await runChapters([ch]);
        if (v === "done") {
          ring.hidden = true; setHead(`${ch.icon} ${ch.title} · 끝`, 1);
          v = await ask(`<b>${ch.title}</b> 안내를 마쳤어요. 다른 장도 볼까요?`,
            `<button type="button" data-v="menu" class="hg-primary">목차로</button><button type="button" data-v="close">닫기</button>`, false);
        }
      } else v = "close";
    }
    try { localStorage.setItem(KEY, "1"); } catch (e) {}
    ring.hidden = true;
    root.classList.remove("in");
    root.classList.add("out");
    await wait(600);
    document.body.classList.remove("hg-running");
    running = false;
  }
  window.hseGuideStart = start;

  // 다시 보기 버튼 (오른쪽 아래, 1:1 상담·법령 도우미 위)
  const again = document.createElement("button");
  again.type = "button";
  again.className = "hg-again";
  again.title = `${NAME}의 사용 안내`;
  again.innerHTML = `<img src="${IMG}" alt="">사용 안내`;
  again.onclick = () => start();
  document.body.appendChild(again);

  // 자동으로 띄우지 않는다 (오른쪽 아래 '사용 안내' 버튼을 눌렀을 때만). 주소 끝에 ?guide=1 을 붙이면 바로 시작
  if (new URLSearchParams(location.search).get("guide") !== "1") return;
  const kick = () => setTimeout(() => { if (!document.querySelector(".hse-intro")) start(); else kick(); }, 1200);
  if (document.readyState === "complete") kick(); else addEventListener("load", kick);
})();

/* ---------------- 안전작업절차서 > 관련 KOSHA GUIDE (kosha-guides.json, 주 1회 자동 갱신) ---------------- */
(function koshaGuides() {
  const list = document.getElementById("kgList");
  if (!list) return;
  // 현장에서 자주 찾는 작업 → 검색어
  const WORKS = [
    ["작업허가", "작업허가"], ["위험성평가", "위험성평가"], ["작업안전분석(JSA)", "작업안전분석"], ["비계", "비계"], ["거푸집·동바리", "거푸집|동바리"],
    ["추락방지", "추락|안전난간|개구부"], ["사다리", "사다리"], ["고소작업대", "고소작업대"], ["크레인·양중", "크레인|양중|인양"],
    ["굴착·흙막이", "굴착|흙막이"], ["밀폐공간", "밀폐공간"], ["용접·화기", "용접|화기|용단"], ["전기", "전기|감전|정전"],
    ["지게차·차량", "지게차|차량계"], ["해체", "해체"], ["중량물", "중량물"], ["보호구", "보호구"], ["온열·폭염", "온열|고열|폭염"],
  ];
  let data = null, work = "", cat = "건설안전", q = "", shown = 30, loaded = false;
  const esc = (s) => String(s || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function render() {
    if (!data) return;
    const g = data.guides || [];
    const workRe = work ? new RegExp(work) : null;
    const qq = q.trim().toLowerCase();
    // 작업 버튼이나 검색어를 쓰면 분야 제한 없이 전체에서 찾는다
    const rows = g.filter((x) =>
      (workRe || qq ? true : (cat === "ALL" || x.cat === cat)) &&
      (!workRe || workRe.test(x.nm)) &&
      (!qq || x.nm.toLowerCase().includes(qq) || x.no.toLowerCase().includes(qq)));
    document.getElementById("kgWorks").innerHTML = WORKS.map(([label, re]) =>
      `<button type="button" data-w="${esc(re)}" class="${work === re ? "active" : ""}">${esc(label)}</button>`).join("");
    const cats = Object.entries(data.cats || {}).sort((a, b) => b[1] - a[1]);
    document.getElementById("kgCats").innerHTML = (workRe || qq) ? "" :
      [["ALL", g.length], ...cats].map(([c, n]) => `<button type="button" data-c="${esc(c)}" class="${cat === c ? "active" : ""}">${c === "ALL" ? "전체" : esc(c)} <b>${n}</b></button>`).join("");
    document.getElementById("kgCount").textContent = `${rows.length}건` + (workRe || qq ? " (전체 분야에서 찾음)" : "") + " · 최근 공표순";
    list.innerHTML = rows.slice(0, shown).map((x) => `
      <li class="kg-row">
        <span class="kg-no">${esc(x.no)}</span>
        <span class="kg-nm">${esc(x.nm)}<small>${esc(x.cat)} · ${esc(x.ymd)} 공표</small></span>
        ${x.url ? `<a class="kg-dl" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">지침 받기 ↗</a>` : ""}
      </li>`).join("") +
      (rows.length > shown ? `<li><button type="button" class="emb-more kg-more">더 보기 (${rows.length - shown}건)</button></li>` : "") +
      (!rows.length ? `<li class="embassy-row skeleton">찾는 지침이 없어요. 다른 말로 검색해 보세요.</li>` : "");
    const more = list.querySelector(".kg-more");
    if (more) more.onclick = () => { shown += 30; render(); };
    if (data.generatedAt) document.getElementById("kgMeta").textContent =
      `출처: 한국산업안전보건공단 기술지원규정(KOSHA GUIDE) 조회 서비스 · 전체 ${data.total}건 · 공단 공식 다운로드 링크로 연결 (항상 최신본) · 주 1회 갱신 · KOSHA GUIDE는 법적 의무가 아닌 권고 기술지침입니다.`;
  }
  document.getElementById("kgWorks").onclick = (e) => { const b = e.target.closest("button[data-w]"); if (!b) return; work = work === b.dataset.w ? "" : b.dataset.w; shown = 30; render(); };
  document.getElementById("kgCats").onclick = (e) => { const b = e.target.closest("button[data-c]"); if (!b) return; cat = b.dataset.c; shown = 30; render(); };
  let tmr;
  document.getElementById("kgQuery").oninput = (e) => { clearTimeout(tmr); tmr = setTimeout(() => { q = e.target.value; work = ""; shown = 30; render(); }, 200); };

  async function load() {
    if (loaded) return;
    loaded = true;
    try {
      const r = await fetch("kosha-guides.json", { cache: "no-store" });
      if (!r.ok) throw new Error(r.status);
      data = await r.json();
      render();
    } catch (e) {
      loaded = false;
      document.getElementById("kgCount").textContent = "아직 kosha-guides.json이 없습니다. GitHub Actions(Update KOSHA GUIDE List)가 처음 한 번 실행된 뒤 표시됩니다.";
    }
  }
  document.querySelectorAll('.tab-btn[data-view="view-procedures"]').forEach((b) => b.addEventListener("click", load));
  if (document.getElementById("view-procedures").classList.contains("active")) load();
})();


/* ==========================================================
   보건 > 밀폐공간 작업: 환기 계산기 · 적정공기 기준 · 가스측정기 안내
   - 가스측정기 실제 설명서(PDF)를 manuals/gas-detector.pdf 로 올리면 버튼이 자동으로 나타난다
   ========================================================== */
(function confinedSpace() {
  const form = document.querySelector(".cs-form");
  if (!form) return;
  const $ = (id) => document.getElementById(id);
  const DIMS = {
    box: [["csL", "가로", 3, "m"], ["csW", "세로", 2, "m"], ["csH", "높이(깊이)", 2.5, "m"]],
    cyl: [["csD", "지름", 2, "m"], ["csH", "높이(깊이·길이)", 3, "m"]],
    vol: [["csV", "체적", 15, "m³"]],
  };
  const saved = {};
  function drawDims() {
    const shape = form.querySelector('input[name="csShape"]:checked').value;
    $("csDims").querySelectorAll("input").forEach((i) => { saved[i.id] = i.value; });
    $("csDims").innerHTML = DIMS[shape].map(([id, label, def, unit]) =>
      `<label>${label}<span><input type="number" id="${id}" value="${saved[id] ?? def}" min="0" step="any"><em>${unit}</em></span></label>`).join("");
    calc();
  }
  const num = (id) => { const e = $(id); const v = e ? parseFloat(e.value) : NaN; return isFinite(v) && v >= 0 ? v : 0; };
  const fmtMin = (m) => {
    if (!isFinite(m)) return "–";
    if (m < 1) return `${Math.max(1, Math.round(m * 60))}초`;
    const h = Math.floor(m / 60), mm = Math.ceil(m % 60);
    return h ? `${h}시간 ${mm}분` : `${Math.ceil(m)}분`;
  };
  function calc() {
    const shape = form.querySelector('input[name="csShape"]:checked').value;
    const V = shape === "box" ? num("csL") * num("csW") * num("csH")
      : shape === "cyl" ? Math.PI * (num("csD") / 2) ** 2 * num("csH") : num("csV");
    const loss = Math.max(0.3, 1 - 0.05 * (num("csDuct") / 10) - 0.1 * num("csBend"));
    const mode = $("csMode").value;
    const Q = num("csFan") * Math.max(1, num("csFanN")) * loss;
    const K = parseFloat($("csMix").value) || 1.5;
    const N = Math.max(1, num("csPurge"));
    const ach = Math.max(1, num("csAch"));
    const box = $("csResult");
    if (!(V > 0)) { box.innerHTML = `<p class="cs-empty">공간 크기를 입력하세요</p>`; return; }
    if (!(Q > 0)) { box.innerHTML = `<p class="cs-empty">송풍기 풍량을 입력하세요</p>`; return; }
    const tPurge = (N * V * K) / Q;             // 분
    const needQ = (V * ach) / 60;               // m³/분
    const achNow = (Q / V) * 60;                // 지금 송풍기로 시간당 교환 횟수
    const ok = Q >= needQ;
    const fan1 = num("csFan") * loss;
    const needFans = fan1 > 0 ? Math.ceil(needQ / fan1) : 0;
    const remain = (t) => Math.exp(-(Q * t) / (V * K)) * 100;
    const pct = (v) => (v < 0.1 ? "0.1% 미만" : `${v < 10 ? v.toFixed(1) : Math.round(v)}%`);
    box.innerHTML = `
      <div class="cs-r-row"><span>공간 체적</span><b>${V.toFixed(1)} m³</b></div>
      <div class="cs-r-row"><span>실제 풍량 <small>(덕트 손실 ${Math.round((1 - loss) * 100)}% 반영)</small></span><b>${Q.toFixed(1)} m³/분</b></div>
      <div class="cs-r-big"><span>작업 전 최소 환기 시간</span><b>${fmtMin(tPurge)}</b>
        <small>공기 ${N}회 교환 · 섞임 계수 ${K} · 처음 오염 농도의 약 ${pct(remain(tPurge))}까지 희석</small></div>
      <div class="cs-r-steps">${[5, 10, 20, 30].map((t) => `<span>${t}분 후 <b>${pct(remain(t))}</b></span>`).join("")}</div>
      <div class="cs-r-big ${ok ? "ok" : "bad"}"><span>작업 중 필요 풍량 (시간당 ${ach}회)</span><b>${needQ.toFixed(1)} m³/분</b>
        <small>지금 송풍기로는 시간당 <b>${achNow.toFixed(0)}회</b> 교환 → ${ok ? "충분합니다" : `<b>부족합니다</b> · 같은 송풍기 <b>${needFans}대</b> 이상 필요`}</small></div>
      <ul class="cs-r-tips">
        ${mode === "push" ? "<li>급기 덕트 끝은 <b>작업자가 있는 바닥 가까이</b> 두고, 입구 반대편으로 공기가 빠져나가게 하세요.</li>" : ""}
        ${mode === "pull" ? "<li>배기는 <b>오염원 가까이</b>에서 빨아내고, 빨아낸 공기가 다시 입구로 들어오지 않게 멀리 내보내세요.</li>" : ""}
        ${mode === "both" ? "<li>급기와 배기 덕트를 <b>공간의 서로 반대편</b>에 두어야 공기가 고이지 않습니다.</li>" : ""}
        <li>송풍기 흡입구는 <b>발전기·차량 배기가스가 없는 깨끗한 곳</b>에 두세요.</li>
        <li><b>순수 산소로 환기하지 마세요.</b> 화재·폭발 위험이 커집니다.</li>
        <li>계산 시간만큼 환기한 뒤에도 <b>가스측정기로 확인</b>하고, 작업 중에는 환기를 멈추지 마세요.</li>
      </ul>`;
  }
  form.addEventListener("input", calc);
  form.addEventListener("change", (e) => { if (e.target.name === "csShape") drawDims(); else calc(); });
  drawDims();

  // 실제 측정기 설명서가 저장소에 있으면 버튼 표시
  fetch("manuals/gas-detector.pdf", { method: "HEAD", cache: "no-cache" }).then((r) => {
    const el = $("csManualLink");
    if (r.ok && el) el.innerHTML = `<a class="cs-pdf" href="${typeof docUrl === "function" ? docUrl("manuals/gas-detector.pdf") : "manuals/gas-detector.pdf"}" target="_blank" rel="noopener noreferrer">📄 현장 가스측정기 제조사 설명서 (PDF) 열기</a>`;
  }).catch(() => {});
})();

/* ==========================================================
   인트로 '한화' 용접 연출 (v3: 레이저 윤곽 → 점화 → 강철)
   1) 어둠 속에서 용접 불꽃 두 개가 켜진다 (한 글자에 하나씩)
   2) 두 불꽃이 글자 '윤곽선'을 따라 레이저처럼 그어 나간다 (지나간 자리는 하얗게 달았다 주황 선으로 식음)
   3) 윤곽이 다 닫히면 '쾅' — 글자 전체가 하얗게 점화, 화면 번쩍·살짝 흔들림·불티가 사방으로
   4) 하얀빛이 식으며 은빛 강철 글자로, 가장자리엔 주황 잔열, 빛줄기가 한 번 쓸고 지나감
   5) 잔불이 천천히 위로 날린다
   ========================================================== */
function hseWeldWord(host, wordEl, onDone) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = host.clientWidth, H = host.clientHeight;
  const mk = (w, h) => { const c = document.createElement("canvas"); c.width = Math.ceil(w * dpr); c.height = Math.ceil(h * dpr); const x = c.getContext("2d"); x.setTransform(dpr, 0, 0, dpr, 0, 0); return [c, x]; };
  const [cv, ctx] = mk(W, H);
  cv.className = "hse-weld";
  host.appendChild(cv);
  host.classList.add("welding");

  const r = wordEl.getBoundingClientRect(), hr = host.getBoundingClientRect();
  const cs = getComputedStyle(wordEl);
  const fs = parseFloat(cs.fontSize);
  const text = wordEl.textContent.trim();
  const cx = r.left - hr.left + r.width / 2, cy = r.top - hr.top + r.height / 2;
  const font = `900 ${fs}px ${cs.fontFamily}`;
  const bw = Math.ceil(fs * 3.4), bh = Math.ceil(fs * 1.7);
  const bx = cx - bw / 2, by = cy - bh / 2;
  const setText = (x) => { x.font = font; x.textAlign = "center"; x.textBaseline = "middle"; try { x.letterSpacing = cs.letterSpacing; } catch (e) {} };

  // ---- 글자 그림들 ----
  const [steel, sc] = mk(bw, bh);            // 완성: 솔질한 강철 + 모서리가 깎인 입체 글자
  setText(sc);
  const gs = sc.createLinearGradient(0, bh * 0.2, 0, bh * 0.8);
  gs.addColorStop(0, "#f7f9fb"); gs.addColorStop(0.42, "#cfd6de"); gs.addColorStop(0.5, "#9aa5b2"); gs.addColorStop(0.58, "#c3cbd4"); gs.addColorStop(1, "#eef2f6");
  sc.fillStyle = gs; sc.fillText(text, bw / 2, bh / 2);
  {
    // 가로 솔질 결 (글자 안에만)
    sc.save(); sc.globalCompositeOperation = "source-atop";
    for (let y = 0; y < bh; y += 1) {
      const a = Math.random() * 0.09;
      sc.fillStyle = Math.random() < 0.5 ? `rgba(255,255,255,${a})` : `rgba(40,50,60,${a})`;
      sc.fillRect(0, y, bw, Math.random() < 0.3 ? 2 : 1);
    }
    // 베벨: 왼쪽 위 모서리는 밝게, 오른쪽 아래는 어둡게
    const bev = Math.max(1.5, fs / 38);
    const edgeOf = (dx, dy, color, blur) => {
      const [m, mc] = mk(bw, bh); setText(mc);
      mc.fillStyle = "#000"; mc.fillText(text, bw / 2, bh / 2);
      mc.globalCompositeOperation = "destination-out"; mc.fillText(text, bw / 2 + dx, bh / 2 + dy);
      mc.globalCompositeOperation = "source-in"; mc.fillStyle = color; mc.fillRect(0, 0, bw, bh);
      sc.filter = `blur(${blur}px)`; sc.drawImage(m, 0, 0, bw, bh); sc.filter = "none";
    };
    edgeOf(bev, bev, "rgba(255,255,255,0.95)", bev * 0.35);
    edgeOf(-bev, -bev, "rgba(30,38,48,0.75)", bev * 0.35);
    sc.restore();
  }
  const [white, wc] = mk(bw, bh);            // 점화 순간: 하얀 글자
  setText(wc); wc.fillStyle = "#fff"; wc.fillText(text, bw / 2, bh / 2);
  const [edge, ec] = mk(bw, bh);             // 가장자리 잔열(주황 테두리)
  setText(ec); ec.lineJoin = "round"; ec.lineWidth = Math.max(1.5, fs / 55); ec.strokeStyle = "#ff8a2a"; ec.strokeText(text, bw / 2, bh / 2);

  // ---- 윤곽선 따기: 글자 테두리 점들을 이어 선으로 ----
  const S = 1;                                 // 1px 단위 (CSS 픽셀)
  const pc = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  pc.canvas.width = bw; pc.canvas.height = bh;
  setText(pc); pc.fillStyle = "#fff"; pc.fillText(text, bw / 2, bh / 2);
  const d = pc.getImageData(0, 0, bw, bh).data;
  const inside = (x, y) => x >= 0 && y >= 0 && x < bw && y < bh && d[(y * bw + x) * 4 + 3] > 127;
  const key = (x, y) => y * bw + x;
  const edgePts = new Map();
  for (let y = 1; y < bh - 1; y += S) for (let x = 1; x < bw - 1; x += S) {
    if (inside(x, y) && (!inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1))) edgePts.set(key(x, y), [x, y]);
  }
  const chains = [];
  const NB = []; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (dx || dy) NB.push([dx, dy, dx * dx + dy * dy]);
  NB.sort((a, b) => a[2] - b[2]);
  while (edgePts.size) {
    const [k0, p0] = edgePts.entries().next().value;
    edgePts.delete(k0);
    const ch = [p0];
    let cur = p0;
    for (;;) {
      let nxt = null;
      for (const [dx, dy] of NB) { const k = key(cur[0] + dx, cur[1] + dy); if (edgePts.has(k)) { nxt = edgePts.get(k); edgePts.delete(k); break; } }
      if (!nxt) break;
      ch.push(nxt); cur = nxt;
    }
    if (ch.length > 6) chains.push(ch);
  }
  if (!chains.length) { cv.remove(); host.classList.remove("welding"); onDone(); return; }
  // 한 글자에 불꽃 하나: 왼쪽 반 / 오른쪽 반
  const torches = [{ chains: [] }, { chains: [] }];
  chains.forEach((c) => { const mx = c.reduce((s, p) => s + p[0], 0) / c.length; torches[mx < bw / 2 ? 0 : 1].chains.push(c); });
  torches.forEach((t) => {
    t.chains.sort((a, b) => b.length - a.length);       // 큰 윤곽부터
    t.path = []; t.chains.forEach((c, i) => { c.forEach((p, j) => t.path.push({ x: p[0], y: p[1], jump: j === 0 && i > 0 })); });
    t.i = 0;
  });

  const [trail, tc] = mk(bw, bh);   // 식은 윤곽선 (쌓임)
  const [hotL, hc] = mk(bw, bh);    // 뜨거운 윤곽 (점점 식음)
  const [tmp, tx] = mk(bw, bh);

  const T_ARC = 700, T_TRACE = 4300, T_COOL = 1600, T_SHEEN = 1400; // 천천히: 불꽃 켜짐 0.7초 → 윤곽 4.3초 → 식기 1.6초
  const T_IGN = T_ARC + T_TRACE;
  const sparks = [], embers = [], smokes = [];
  const floorY = Math.min(H - 8, cy + fs * 1.5);
  let start = 0, last = 0, ignited = false, called = false, shook = false;
  const canFilter = "filter" in ctx;
  const host2 = host.querySelector(".hse-intro-inner");

  const spark = (x, y, n, spread, vmin, vmax, up) => {
    for (let i = 0; i < n; i++) {
      const a = (up ? -Math.PI / 2 : 0) + (Math.random() - 0.5) * spread;
      const v = vmin + Math.random() * (vmax - vmin);
      sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.3 + Math.random() * 0.9, age: 0, w: 0.6 + Math.random() * 0.9 });
    }
  };

  function frame(now) {
    if (!cv.isConnected) return;
    if (!start) start = last = now;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const t = now - start;
    ctx.clearRect(0, 0, W, H);

    // 뜨거운 윤곽은 매 장면 조금씩 식는다
    hc.globalCompositeOperation = "destination-out";
    hc.fillStyle = `rgba(0,0,0,${Math.min(1, dt * 3)})`; hc.fillRect(0, 0, bw, bh);
    hc.globalCompositeOperation = "source-over";

    // ---- 2) 윤곽 따라 긋기 ----
    const trace = Math.max(0, Math.min(1, (t - T_ARC) / T_TRACE));
    const tips = [];
    torches.forEach((tr) => {
      if (!tr.path.length) return;
      const target = Math.floor(tr.path.length * trace);
      tc.lineWidth = Math.max(2, fs / 30); tc.strokeStyle = "rgba(140,50,20,0.85)"; tc.lineCap = "round"; tc.lineJoin = "round";
      hc.lineWidth = Math.max(2.5, fs / 34); hc.strokeStyle = "rgba(255,250,230,1)"; hc.lineCap = "round";
      if (tr.i < target) {
        tc.beginPath(); hc.beginPath();
        let first = true;
        for (let i = Math.max(0, tr.i - 1); i < target; i++) {
          const p = tr.path[i];
          if (first || p.jump) { tc.moveTo(p.x, p.y); hc.moveTo(p.x, p.y); first = false; } else { tc.lineTo(p.x, p.y); hc.lineTo(p.x, p.y); }
        }
        tc.stroke(); hc.stroke();
        // 비드 가운데의 밝은 줄 + 물결 무늬(일정 간격의 작은 점)
        tc.save(); tc.lineWidth = Math.max(1, fs / 80); tc.strokeStyle = "rgba(255,150,70,0.9)"; tc.stroke(); tc.restore();
        for (let i = Math.max(0, tr.i); i < target; i += 3) {
          const q = tr.path[i]; tc.fillStyle = "rgba(255,190,120,0.55)"; tc.beginPath(); tc.arc(q.x, q.y, Math.max(0.8, fs / 120), 0, 6.2832); tc.fill();
        }
        tr.i = target;
      }
      if (t < T_IGN) { const p = tr.path[Math.min(tr.path.length - 1, Math.max(0, tr.i - 1))]; tips.push([bx + p.x, by + p.y]); }
    });

    // ---- 3) 점화 ----
    if (!ignited && t >= T_IGN) {
      ignited = true;
      tc.clearRect(0, 0, bw, bh); hc.clearRect(0, 0, bw, bh);   // 그은 윤곽선은 지운다 (채운 글자와 두 겹으로 보이지 않게)
      spark(cx, cy, 140, Math.PI * 2, 250, 1100, false);
      if (host2 && !shook) { shook = true; host2.classList.add("weld-shake"); setTimeout(() => host2.classList.remove("weld-shake"), 420); }
    }
    const ig = ignited ? Math.min(1, (t - T_IGN) / T_COOL) : 0;      // 0(막 점화) → 1(다 식음)
    if (ignited && !called && t - T_IGN > 600) { called = true; onDone(); }

    // 화면 번쩍 (점화 직후)
    if (ignited && t - T_IGN < 260) {
      const k = 1 - (t - T_IGN) / 260;
      ctx.fillStyle = `rgba(255,236,210,${0.32 * k})`; ctx.fillRect(0, 0, W, H);
    }

    // 주변을 비추는 불빛 (긋는 동안)
    ctx.globalCompositeOperation = "lighter";
    tips.forEach(([lx, ly]) => {
      const f = 0.7 + Math.random() * 0.6;
      const g = ctx.createRadialGradient(lx, ly, 0, lx, ly, fs * 3);
      g.addColorStop(0, `rgba(140,180,255,${0.09 * f})`); g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    });
    ctx.globalCompositeOperation = "source-over";

    // 글자 몸통
    if (ignited) {
      // 강철 글자 + 은은한 빛
      if (canFilter) {
        ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.filter = `blur(${Math.round(fs * 0.22)}px)`;
        ctx.globalAlpha = 0.35 + 0.65 * (1 - ig); ctx.drawImage(ig < 1 ? white : steel, bx, by, bw, bh); ctx.restore();
      }
      // 강철 몸통 (그림자로 살짝 떠 보이게)
      ctx.save(); ctx.shadowColor = "rgba(0,0,0,0.55)"; ctx.shadowBlur = fs * 0.12; ctx.shadowOffsetY = fs * 0.04;
      ctx.globalAlpha = Math.min(1, ig * 1.4); ctx.drawImage(steel, bx, by, bw, bh); ctx.restore();
      // 달궈진 색: 식는 정도(ig)에 따라 색과 진하기
      const STOPS = [[0, 255, 255, 255, 1], [0.16, 255, 244, 190, 1], [0.36, 255, 176, 72, 0.95], [0.58, 255, 96, 28, 0.72], [0.8, 186, 38, 14, 0.35], [1, 120, 20, 10, 0]];
      let hcol = STOPS[STOPS.length - 1];
      for (let i = 1; i < STOPS.length; i++) if (ig <= STOPS[i][0]) {
        const a = STOPS[i - 1], b2 = STOPS[i], u = (ig - a[0]) / (b2[0] - a[0]);
        hcol = a.map((v, j) => v + (b2[j] - v) * u); break;
      }
      if (hcol[4] > 0.01) {
        tx.clearRect(0, 0, bw, bh); tx.drawImage(white, 0, 0, bw, bh);
        tx.globalCompositeOperation = "source-in";
        tx.fillStyle = `rgba(${hcol[1] | 0},${hcol[2] | 0},${hcol[3] | 0},${hcol[4].toFixed(3)})`; tx.fillRect(0, 0, bw, bh);
        tx.globalCompositeOperation = "source-over";
        ctx.drawImage(tmp, bx, by, bw, bh);
      }
      ctx.globalAlpha = 1;
      // 가장자리 잔열: 점화 직후 강하고 천천히 은은하게
      const heatEdge = 0.35 + 0.65 * (1 - ig);
      if (canFilter) { ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.filter = `blur(${Math.max(3, Math.round(fs * 0.07))}px)`; ctx.globalAlpha = heatEdge * 0.8; ctx.drawImage(edge, bx, by, bw, bh); ctx.restore(); }
      // (주황 테두리는 번진 빛으로만 — 선으로 그리면 글자 가장자리와 두 겹으로 보임)
      // 빛줄기 한 번 쓸고 지나가기
      const sp = (t - T_IGN - T_COOL * 0.55) / T_SHEEN;
      if (sp > 0 && sp < 1) {
        tx.clearRect(0, 0, bw, bh);
        tx.drawImage(white, 0, 0, bw, bh);
        tx.globalCompositeOperation = "source-in";
        const sx = -bw * 0.3 + sp * bw * 1.6;
        const gl = tx.createLinearGradient(sx - fs * 0.6, 0, sx + fs * 0.6, bh);
        gl.addColorStop(0, "rgba(255,255,255,0)"); gl.addColorStop(0.5, "rgba(255,255,255,0.85)"); gl.addColorStop(1, "rgba(255,255,255,0)");
        tx.fillStyle = gl; tx.fillRect(0, 0, bw, bh);
        tx.globalCompositeOperation = "source-over";
        ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.drawImage(tmp, bx, by, bw, bh); ctx.restore();
      }
    } else {
      // 긋는 중: 식은 윤곽 + 뜨거운 윤곽
      if (canFilter) { ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.filter = `blur(${Math.round(fs * 0.04)}px)`; ctx.drawImage(trail, bx, by, bw, bh); ctx.restore(); }
      ctx.drawImage(trail, bx, by, bw, bh);
    }
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    if (canFilter) { ctx.filter = `blur(${Math.round(fs * 0.06)}px)`; ctx.drawImage(hotL, bx, by, bw, bh); ctx.filter = "none"; }
    ctx.drawImage(hotL, bx, by, bw, bh);
    ctx.restore();

    // ---- 1·2) 불꽃 끝: 하얀 심 + 가로 광선 + 불티 ----
    ctx.globalCompositeOperation = "lighter";
    const arcIn = Math.min(1, t / T_ARC);
    tips.forEach(([lx, ly]) => {
      const f = (0.75 + Math.random() * 0.5) * arcIn;
      let g = ctx.createRadialGradient(lx, ly, 0, lx, ly, fs * 0.28 * f);
      g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.25, "rgba(210,230,255,0.8)"); g.addColorStop(1, "rgba(120,170,255,0)");
      ctx.fillStyle = g; ctx.fillRect(lx - fs, ly - fs, fs * 2, fs * 2);
      g = ctx.createLinearGradient(lx - fs * 1.8, 0, lx + fs * 1.8, 0);
      g.addColorStop(0, "rgba(150,190,255,0)"); g.addColorStop(0.5, `rgba(235,242,255,${0.9 * f})`); g.addColorStop(1, "rgba(150,190,255,0)");
      ctx.fillStyle = g; ctx.fillRect(lx - fs * 1.8, ly - 1, fs * 3.6, 2);
      spark(lx, ly, 7, Math.PI * 1.6, 120, 620, true);
    });

    // 불티 (두 겹: 번짐 + 심)
    ctx.lineCap = "round";
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.age += dt;
      if (s.age > s.life) { sparks.splice(i, 1); continue; }
      s.vy += 1500 * dt; s.vx *= 1 - 0.8 * dt;
      s.x += s.vx * dt; s.y += s.vy * dt;
      if (s.y > floorY) { s.y = floorY; s.vy *= -0.3; s.vx *= 0.5; }
      const k = 1 - s.age / s.life;
      const x0 = s.x - s.vx * 0.026, y0 = s.y - s.vy * 0.026;
      const col = k > 0.6 ? "255,246,215" : `255,${Math.round(110 + 140 * k)},${Math.round(30 + 70 * k)}`;
      ctx.strokeStyle = `rgba(255,150,50,${0.2 * k})`; ctx.lineWidth = 4 * s.w;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(s.x, s.y); ctx.stroke();
      ctx.strokeStyle = `rgba(${col},${Math.min(1, 0.35 + k)})`; ctx.lineWidth = 1 * s.w + 0.6 * k;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(s.x, s.y); ctx.stroke();
    }

    // ---- 연기: 점화 직후 몽글몽글 피어올라 흩어진다 ----
    if (ignited && t - T_IGN < 1800 && smokes.length < 26 && Math.random() < 0.45) {
      smokes.push({ x: bx + bw * (0.22 + Math.random() * 0.56), y: by + bh * (0.3 + Math.random() * 0.35), r: fs * 0.08, vr: fs * (0.18 + Math.random() * 0.2), vx: (Math.random() - 0.5) * 14, vy: -18 - Math.random() * 26, life: 2.4 + Math.random() * 1.6, age: 0 });
    }
    for (let i = smokes.length - 1; i >= 0; i--) {
      const m = smokes[i]; m.age += dt;
      if (m.age > m.life) { smokes.splice(i, 1); continue; }
      m.x += (m.vx + Math.sin(now / 700 + i) * 6) * dt; m.y += m.vy * dt; m.r += m.vr * dt;
      const k = Math.sin(Math.PI * m.age / m.life);
      const g = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, m.r);
      g.addColorStop(0, `rgba(170,180,192,${0.07 * k})`); g.addColorStop(1, "rgba(170,180,192,0)");
      ctx.fillStyle = g; ctx.fillRect(m.x - m.r, m.y - m.r, m.r * 2, m.r * 2);
    }

    // ---- 5) 잔불: 점화 뒤 천천히 위로 ----
    if (ignited && embers.length < 40 && Math.random() < 0.5) {
      embers.push({ x: bx + Math.random() * bw, y: by + bh * (0.35 + Math.random() * 0.4), vx: (Math.random() - 0.5) * 20, vy: -25 - Math.random() * 45, life: 1.5 + Math.random() * 2, age: 0, s: 0.8 + Math.random() * 1.6 });
    }
    for (let i = embers.length - 1; i >= 0; i--) {
      const e = embers[i]; e.age += dt;
      if (e.age > e.life) { embers.splice(i, 1); continue; }
      e.x += (e.vx + Math.sin((now / 400) + i) * 12) * dt; e.y += e.vy * dt;
      const k = Math.sin(Math.PI * e.age / e.life);
      ctx.fillStyle = `rgba(255,${Math.round(120 + 80 * k)},50,${0.75 * k})`;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.s, 0, 6.2832); ctx.fill();
    }
    ctx.globalCompositeOperation = "source-over";
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}


/* ==========================================================
   기타 > 개선 건의·제안
   - 보내기: Apps Script action=sugAdd (내용은 주소 길이를 줄이려고 base64로)
   - 목록: action=sugList (최근 120일, 이름은 성만)
   - 처리 상태(접수/검토중/반영/보류)·답변은 담당자가 구글 시트 '건의' 탭에서 적는다
   ========================================================== */
(function suggestBox() {
  const form = document.getElementById("sugForm");
  if (!form) return;
  const listBox = document.getElementById("sugList");
  const msg = document.getElementById("sugMsg");
  let cat = "안전", filter = "", rows = null, loading = false;
  const STATUS_COLOR = { "접수": "#8fa3b8", "검토중": "#f2a93b", "반영": "#35d0c0", "보류": "#8a94a3" };
  const b64 = (o) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const call = async (q) => {
    const url = await getAppsScriptUrl();
    if (!url) throw new Error("Apps Script 주소가 없습니다");
    const res = await fetch(url + (url.includes("?") ? "&" : "?") + q + "&t=" + Date.now());
    const j = await res.json();
    if (!j.ok) throw new Error(j.error || "실패");
    return j;
  };

  document.getElementById("sugCats").addEventListener("click", (e) => {
    const b = e.target.closest(".sug-cat"); if (!b) return;
    cat = b.dataset.v;
    form.querySelectorAll(".sug-cat").forEach((x) => x.classList.toggle("active", x === b));
  });
  const body = form.elements.body, count = document.getElementById("sugCount");
  body.addEventListener("input", () => { count.textContent = body.value.length; });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const d = { cat, title: form.elements.title.value.trim(), body: body.value.trim(), place: form.elements.place.value.trim(), name: form.elements.name.value.trim() };
    if (!d.title || !d.body) { msg.className = "err"; msg.textContent = "제목과 내용을 적어 주세요"; return; }
    const btn = form.querySelector("button[type=submit]");
    btn.disabled = true; msg.className = ""; msg.textContent = "보내는 중…";
    try {
      await call("action=sugAdd&p=" + encodeURIComponent(b64(d)));
      msg.className = "ok"; msg.textContent = "건의가 접수됐어요. 감사합니다!";
      form.reset(); count.textContent = "0";
      rows = null; load(true);
    } catch (err) {
      msg.className = "err"; msg.textContent = "보내지 못했어요: " + err.message;
    } finally { btn.disabled = false; }
  });

  document.getElementById("sugFilter").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    filter = b.dataset.s;
    document.querySelectorAll("#sugFilter button").forEach((x) => x.classList.toggle("active", x === b));
    render();
  });

  function render() {
    if (!rows) return;
    const list = filter ? rows.filter((r) => (r.status || "접수") === filter) : rows;
    if (!list.length) { listBox.innerHTML = `<p class="sug-empty">${filter ? `'${escapeHtml(filter)}' 상태인 건의가 없어요` : "아직 건의가 없어요. 첫 의견을 남겨 주세요!"}</p>`; return; }
    listBox.innerHTML = list.map((r) => {
      const st = r.status || "접수";
      return `<details class="sug-item">
        <summary>
          <span class="sug-st" style="--c:${STATUS_COLOR[st] || "#8fa3b8"}">${escapeHtml(st)}</span>
          <span class="sug-c">${escapeHtml(r.cat || "기타")}</span>
          <span class="sug-t">${escapeHtml(r.title)}</span>
          <span class="sug-d">${escapeHtml((r.date || "").slice(5).replace("-", "/"))}</span>
        </summary>
        <div class="sug-body">${escapeHtml(r.body).replace(/\n/g, "<br>")}
          <div class="sug-meta">${r.place ? `📍 ${escapeHtml(r.place)} · ` : ""}${escapeHtml(r.name || "익명")}</div>
          ${r.answer ? `<div class="sug-answer"><b>담당자 답변</b>${escapeHtml(r.answer).replace(/\n/g, "<br>")}</div>` : ""}
        </div>
      </details>`;
    }).join("");
  }

  async function load(force) {
    if (loading || (rows && !force)) return;
    loading = true;
    try {
      const j = await call("action=sugList");
      rows = j.rows || [];
      render();
    } catch (err) {
      listBox.innerHTML = `<p class="sug-empty">목록을 불러오지 못했어요 (${escapeHtml(err.message)}) · Apps Script에 건의함 코드를 넣었는지 확인해 주세요</p>`;
    } finally { loading = false; }
  }
  // 탭을 열 때마다 시트에서 새로 불러온다 (담당자가 시트에서 상태·답변을 고치면 바로 보이게)
  document.querySelectorAll('.tab-btn[data-view="view-suggest"]').forEach((b) => b.addEventListener("click", () => load(true)));
  if (document.getElementById("view-suggest").classList.contains("active")) load(false);
})();


/* ==========================================================
   보건 > 주변 의료기관 (medical-facilities.json: OSM 병원·의원 + OSRM 도로 거리)
   ========================================================== */
(function medicalNearby() {
  let map = null, layer = null, data = null, filter = "hospital", spec = "", marks = {};
  const KIND = { hospital: "병원", clinic: "의원·보건소", doctors: "개인 의원" };
  const OWN = { public: "공립", private: "사립" };
  const dirUrl = (x) => `https://www.google.com/maps/dir/?api=1&origin=${BISMAYAH_LAT},${BISMAYAH_LON}&destination=${x.lat},${x.lon}&travelmode=driving`;
  // 이름: 영어가 있으면 영어를 크게, 아랍어는 작게 (아랍어만 있으면 그대로)
  const ar = (x) => x.nameAr || (/[\u0600-\u06FF]/.test(x.name) ? x.name : "");
  const main = (x) => x.nameEn || x.name;
  const nm = (x) => { const a = ar(x); return escapeHtml(main(x)) + (a && a !== main(x) ? `<small dir="rtl">${escapeHtml(a)}</small>` : ""); };
  const dist = (x) => x.roadKm != null ? `${x.roadKm}km · 차로 약 ${x.min}분` : `직선 ${x.km}km`;

  function cards() {
    const H = data.items.filter((x) => x.kind === "hospital");
    const byTime = H.filter((x) => x.min != null).sort((a, b) => a.min - b.min);
    const near = byTime[0] || H[0];
    const er = H.filter((x) => x.emergency).sort((a, b) => (a.min ?? 999) - (b.min ?? 999) || a.km - b.km)[0];
    const pub = H.filter((x) => x.own === "public").sort((a, b) => (a.min ?? 999) - (b.min ?? 999) || a.km - b.km)[0];
    const card = (lab, x, cls) => x ? `<div class="med-card ${cls || ""}" data-id="${escapeHtml(x.id)}" data-f="${{ near: "hospital", er: "emergency", pub: "public" }[cls]}"><span>${lab}</span><b>${escapeHtml(main(x))}</b><em>${dist(x)}</em></div>` : "";
    document.getElementById("medCards").innerHTML =
      card("가장 가까운 병원", near, "near") + card("가장 가까운 응급실", er, "er") + card("가장 가까운 공립 병원", pub, "pub") +
      `<div class="med-card cnt"><span>현장 주변 (반경 ${data.radiusKm}km)</span><b>병원 ${H.length}곳</b><em>20km 안 ${H.filter((x) => x.km <= 20).length}곳 · 의원 등 ${data.items.length - H.length}곳</em></div>`;
    document.querySelectorAll("#medCards .med-card[data-id]").forEach((c) => c.addEventListener("click", () => focus(c.dataset.id, c.dataset.f)));
  }

  const SHOW_MAX = 80; // 목록·지도에 함께 보여 줄 최대 개수 (가까운 순)
  function current() {
    let L2 = data.items.slice();
    if (filter === "hospital") L2 = L2.filter((x) => x.kind === "hospital");
    else if (filter === "emergency") L2 = L2.filter((x) => x.emergency);
    else if (filter === "public") L2 = L2.filter((x) => x.own === "public");
    else if (filter === "clinic") L2 = L2.filter((x) => x.kind !== "hospital");
    if (spec) L2 = data.items.filter((x) => (x.spec || []).includes(spec));   // 진료과를 고르면 병원·의원 모두에서
    L2.sort((a, b) => (a.min ?? 9999) - (b.min ?? 9999) || a.km - b.km);
    return L2;
  }

  // 목록과 지도 표시를 같은 기준(버튼·진료과)으로 함께 바꾼다
  function list() {
    const L2 = current();
    const shown = L2.slice(0, SHOW_MAX);
    document.getElementById("medList").innerHTML = shown.map((x) => `
      <div class="med-item" data-id="${escapeHtml(x.id)}">
        <div class="mi-top"><span class="mi-k ${x.kind === "hospital" ? "h" : "c"}">${KIND[x.kind] || "의료"}</span>
          ${x.emergency ? '<span class="mi-e">응급실</span>' : ""}${x.own ? `<span class="mi-o">${OWN[x.own]}</span>` : ""}
          <span class="mi-d">${dist(x)}</span></div>
        <div class="mi-n">${nm(x)}</div>
        ${(x.spec || []).length ? `<div class="mi-s">${x.spec.map((s) => `<span>${escapeHtml(s)}</span>`).join("")}</div>` : ""}
        <div class="mi-x">${x.phone ? `☎ <a href="tel:${escapeHtml(x.phone.replace(/\s/g, ""))}">${escapeHtml(x.phone)}</a> · ` : ""}${x.beds ? `병상 ${escapeHtml(x.beds)} · ` : ""}<a href="${dirUrl(x)}" target="_blank" rel="noopener">길찾기 ↗</a></div>
      </div>`).join("") + (L2.length > SHOW_MAX ? `<p class="med-empty">가까운 ${SHOW_MAX}곳만 보여 줘요 (전체 ${L2.length}곳)</p>` : "") || `<p class="med-empty">해당하는 시설이 없어요</p>`;
    if (map) draw(shown);
    document.querySelectorAll("#medList .med-item").forEach((el) => el.addEventListener("click", (e) => { if (!e.target.closest("a")) focus(el.dataset.id); }));
  }

  function setFilter(f) {
    filter = f; spec = "";
    const sel = document.getElementById("medSpec"); if (sel) sel.value = "";
    document.querySelectorAll("#medFilter button").forEach((x) => x.classList.toggle("active", x.dataset.f === f));
    list();
  }
  function focus(id, f) {
    if (!marks[id] && f) setFilter(f);
    if (!marks[id]) setFilter("all");
    const m = marks[id]; if (!m) return;
    map.setView(m.getLatLng(), Math.max(map.getZoom(), 13), { animate: true });
    m.openPopup();
    document.querySelectorAll("#medList .med-item").forEach((el) => el.classList.toggle("on", el.dataset.id === id));
  }

  function draw(items) {
    if (!map) {
      map = L.map("medMap", { zoomSnap: 0.5 }).setView([BISMAYAH_LAT, BISMAYAH_LON], 10);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "&copy; OpenStreetMap contributors", maxZoom: 18 }).addTo(map);
      [10, 20, 40].forEach((k) => L.circle([BISMAYAH_LAT, BISMAYAH_LON], { radius: k * 1000, color: "#35d0c0", weight: 1, dashArray: "5 6", fill: false, interactive: false }).addTo(map));
      L.marker([BISMAYAH_LAT, BISMAYAH_LON], { icon: L.divIcon({ className: "map-label-wrap", html: '<span class="site-star">★</span>', iconSize: [0, 0] }), zIndexOffset: 1000 })
        .bindPopup("<b>비스마야 현장</b>").addTo(map);
      layer = L.layerGroup().addTo(map);
    }
    layer.clearLayers(); marks = {};
    (items || []).forEach((x) => {
      const h = x.kind === "hospital";
      const cls = h ? (x.emergency ? "mk e" : "mk h") : "mk c";
      const m = L.marker([x.lat, x.lon], { icon: L.divIcon({ className: "med-mk-wrap", html: `<i class="${cls}">${h ? "+" : ""}</i>`, iconSize: [h ? 20 : 12, h ? 20 : 12], iconAnchor: [h ? 10 : 6, h ? 10 : 6] }), zIndexOffset: h ? 500 : 0 })
        .bindPopup(`<b>${escapeHtml(main(x))}</b>${ar(x) && ar(x) !== main(x) ? `<br><span style="opacity:.75" dir="rtl">${escapeHtml(ar(x))}</span>` : ""}
          <br>${KIND[x.kind] || ""}${x.emergency ? " · 응급실" : ""}${x.own ? " · " + OWN[x.own] : ""}${(x.spec || []).filter((s) => s !== "응급").length ? `<br>진료: ${escapeHtml(x.spec.filter((s) => s !== "응급").join(", "))}` : ""}
          <br>${dist(x)}${x.phone ? `<br>☎ ${escapeHtml(x.phone)}` : ""}
          <br><a href="${dirUrl(x)}" target="_blank" rel="noopener">구글 지도 길찾기 ↗</a>`);
      m.addTo(layer); marks[x.id] = m;
    });
    setTimeout(() => map.invalidateSize(), 120);
  }

  async function load() {
    if (data) { setTimeout(() => map && map.invalidateSize(), 120); return; }
    try {
      const r = await fetch("medical-facilities.json", { cache: "no-store" });
      if (!r.ok) throw new Error("아직 자료가 없습니다 (자동 수집 대기 중)");
      data = await r.json();
    } catch (e) {
      document.getElementById("medCards").innerHTML = `<p class="skeleton">의료기관 정보를 불러오지 못했습니다. ${escapeHtml(e.message)}</p>`;
      return;
    }
    // 진료과 고르기 (자료에 나온 과목만)
    const cnt = {}; data.items.forEach((x) => (x.spec || []).forEach((s) => { cnt[s] = (cnt[s] || 0) + 1; }));
    const sel = document.getElementById("medSpec");
    if (sel) {
      sel.innerHTML = `<option value="">진료과 전체</option>` + Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a]).map((s) => `<option value="${escapeHtml(s)}">${escapeHtml(s)} (${cnt[s]})</option>`).join("");
      sel.onchange = () => { spec = sel.value; list(); };
    }
    draw([]); cards(); list();
    const d = new Date(data.updatedAt);
    document.getElementById("medMeta").textContent = `출처: OpenStreetMap(© OpenStreetMap contributors) · 도로 거리·시간: OSRM (교통 상황 미반영) · 매주 갱신 · 마지막 수집 ${d.toLocaleDateString("ko-KR")}`;
  }
  document.getElementById("medFilter")?.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b || !data) return;
    setFilter(b.dataset.f);
  });
  document.querySelectorAll('.tab-btn[data-view="view-health-medical"]').forEach((b) => b.addEventListener("click", load));
})();

/* ==========================================================
   기타 > 비스마야 소식 (bismayah-news.json · GitHub Actions가 3시간마다 구글 뉴스에서 수집)
   ========================================================== */
// 같은 모양의 뉴스 탭(국내 / 해외 두 칸, 누르면 본문 펼침)을 만든다: 비스마야 소식 · 세계 보건 이슈
function makeNewsView(o) {
  const iqBox = document.getElementById(o.iq), koBox = o.ko ? document.getElementById(o.ko) : null;
  if (!iqBox || (o.ko && !koBox)) return;
  let items = null;
  const LANG = { ar: "아랍어", en: "영어" };
  const TAGC = { "용접·불티": "red", "단열재·자재": "amb", "전기·배터리": "vio", "숙소·창고": "blu", "고층·건물": "cy", "공장·플랜트": "grn", "시장·상가": "amb", "치안·테러": "red", "시위·통제": "amb", "휴일·행사": "vio", "정치·선거": "blu", "전력·생활": "cy", "날씨·재난": "amb", "경제·유가": "grn", "한국·외교": "blu" };
  let tagF = "전체";
  const fmt = (iso) => {
    const d = new Date(iso); if (isNaN(d)) return "";
    return new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Baghdad", year: "numeric", month: "2-digit", day: "2-digit" }).format(d).replace(/\.\s?/g, ".").replace(/\.$/, "");
  };
  // 기사 카드: 누르면 그 자리에서 본문 미리보기가 펼쳐진다 (원문 링크는 맨 아래 작게)
  const paras = (t) => String(t || "").split("\n").filter(Boolean).map((p) => `<p>${escapeHtml(p)}</p>`).join("");
  const card = (n) => {
    const orig = n.lang !== "ko" && n.titleKo && n.titleKo !== n.title;
    const ar = n.lang === "ar" ? 'dir="rtl" lang="ar"' : "";
    const body = koBody(n);
    return `<div class="bnews-item" tabindex="0" role="button" aria-expanded="false">
      <div class="bnews-meta">${n.tag ? `<span class="bnews-tag t-${escapeHtml(TAGC[n.tag] || "etc")}">${escapeHtml(n.tag)}</span>` : ""}${LANG[n.lang] ? `<span class="bnews-lang l-${escapeHtml(n.lang)}">${LANG[n.lang]}</span>` : ""}<span class="bnews-date">${escapeHtml(fmt(n.date))}</span><span class="bnews-src">${escapeHtml(n.source || "")}</span><span class="bnews-caret">▾</span></div>
      <div class="bnews-title">${escapeHtml(n.titleKo || n.title)}</div>
      <div class="bnews-body">
        ${body ? `<div class="bnews-text">${paras(body)}</div>` : `<p class="bnews-none">본문 미리보기를 가져오지 못한 기사예요.</p>`}
        ${orig ? `<details class="bnews-src-text"><summary>원문(${LANG[n.lang] || "외국어"}) 보기</summary><div ${ar}><p><b>${escapeHtml(n.title)}</b></p>${paras(n.body)}</div></details>` : ""}
        <a class="bnews-link" href="${escapeHtml(n.link)}" target="_blank" rel="noopener noreferrer">${body ? "기사 전체 보기" : "원문 기사 열기"} ↗</a>
      </div>
    </div>`;
  };
  // 한 줄 목록 (이라크 주요 이슈): 날짜별로 묶고, 같은 사건 여러 보도는 하나로
  const hm = (iso) => { const d = new Date(iso); return isNaN(d) ? "" : d.toLocaleTimeString("ko-KR", { timeZone: "Asia/Baghdad", hour: "2-digit", minute: "2-digit", hour12: false }); };
  const dayKey = (iso) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Baghdad" });
  const dayName = (k) => {
    const today = dayKey(new Date().toISOString()), y = dayKey(new Date(Date.now() - 864e5).toISOString());
    const d = new Date(k + "T12:00:00"), lab = `${d.getMonth() + 1}.${d.getDate()} (${"일월화수목금토"[d.getDay()]})`;
    return k === today ? `오늘 · ${lab}` : k === y ? `어제 · ${lab}` : lab;
  };
  // 🏗 현장 영향 한 줄 (이라크 주요 이슈): 🔴 즉시 주의 · 🟡 지켜볼 것 · ⚪ 참고
  const IMP = { r: ["🔴", "즉시 주의"], y: ["🟡", "지켜볼 것"], g: ["⚪", "참고"] };
  const impLine = (n) => {
    const m = n.impact; if (!m || !o.impact) return "";
    return `<div class="imp imp-${m.lv}"><span class="imp-lv">${IMP[m.lv][0]} ${IMP[m.lv][1]}</span><span class="imp-t">🏗 ${escapeHtml(m.line)}</span>${m.km != null && m.lv !== "g" ? `<span class="imp-km">📍 ${m.km}km</span>` : ""}</div>`;
  };
  const row = (n) => {
    const body = koBody(n), rel = (n.related || []).filter((r) => r.titleKo && !arHeavy(r.titleKo));
    return `<div class="inews-row bnews-item" tabindex="0" role="button" aria-expanded="false">
      <div class="inews-line"><span class="bnews-tag t-${escapeHtml(TAGC[n.tag] || "etc")}">${escapeHtml(n.tag || "기타")}</span>
        <span class="inews-title">${escapeHtml(n.titleKo || n.title)}</span>
        <span class="inews-meta">${n.count > 1 ? `<b>보도 ${n.count}건</b> · ` : ""}${escapeHtml((n.sources && n.sources[0]) || n.source || "")} · ${hm(n.date)}</span></div>
      ${impLine(n)}
      <div class="bnews-body">
        ${n.impact && n.impact.act && o.impact ? `<p class="imp-act">▶ 권장: ${escapeHtml(n.impact.act)}</p>` : ""}
        ${body ? `<div class="bnews-text">${paras(body)}</div>` : ""}
        ${n.lang !== "ko" && n.titleKo && n.titleKo !== n.title ? `<details class="bnews-src-text"><summary>원문(${LANG[n.lang] || "외국어"}) 보기</summary><div ${n.lang === "ar" ? 'dir="rtl" lang="ar"' : ""}><p><b>${escapeHtml(n.title)}</b></p>${paras(n.body)}</div></details>` : ""}
        ${rel.length ? `<div class="inews-rel"><b>같은 소식 다른 보도</b>${rel.map((r) => `<a href="${escapeHtml(r.link)}" target="_blank" rel="noopener noreferrer">${escapeHtml(r.titleKo)} <small>${escapeHtml(r.source || "")}</small></a>`).join("")}</div>` : ""}
        <a class="bnews-link" href="${escapeHtml(n.link)}" target="_blank" rel="noopener noreferrer">원문 기사 열기 ↗</a>
      </div>
    </div>`;
  };
  function fill(box, countEl, L) {
    L = L.filter(koReady);
    document.getElementById(countEl).textContent = `${L.length}건`;
    if (!L.length) { box.innerHTML = `<p class="skeleton">최근 ${o.days}일 동안 기사가 없어요</p>`; return; }
    if (!o.compact) { box.innerHTML = L.map(card).join(""); return; }
    let html = "", cur = "";
    L.forEach((n) => { const k = dayKey(n.date); if (k !== cur) { cur = k; html += `<div class="inews-day">${escapeHtml(dayName(k))}</div>`; } html += row(n); });
    box.innerHTML = html;
  }
  const toggle = (it) => { const o = it.classList.toggle("open"); it.setAttribute("aria-expanded", o); };
  [koBox, iqBox].filter(Boolean).forEach((box) => {
    box.addEventListener("click", (e) => {
      if (e.target.closest("a, details, .bnews-body")) return; // 링크·원문 펼치기는 그대로
      const it = e.target.closest(".bnews-item"); if (it) toggle(it);
    });
    box.addEventListener("keydown", (e) => {
      if ((e.key === "Enter" || e.key === " ") && e.target.classList.contains("bnews-item")) { e.preventDefault(); toggle(e.target); }
    });
  });
  async function load() {
    if (items) return;
    try {
      const r = await fetch(o.json, { cache: "no-store" });
      if (!r.ok) throw new Error("아직 자료가 없습니다");
      const j = await r.json();
      items = j.items || [];
      if (o.impact) drawBrief(j.brief || []);
      const d = new Date(j.generatedAt);
      if (!isNaN(d)) document.getElementById(o.meta).textContent += ` · 마지막 수집 ${d.toLocaleString("ko-KR", { timeZone: "Asia/Baghdad", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false })}`;
    } catch (e) {
      [koBox, iqBox].filter(Boolean).forEach((b) => { b.innerHTML = `<p class="skeleton">기사를 불러오지 못했습니다 (${escapeHtml(e.message)})</p>`; });
      return;
    }
    draw();
    document.getElementById(o.count).textContent = `· ${items.length}건`;
    if (o.subN) { const sn = document.getElementById(o.subN); if (sn) sn.textContent = items.length; }
  }
  // 국내 = 한국 언론(한국어 기사), 이라크 = 그 밖(아랍어·영어 기사) · 분류 버튼이 있으면 그 분류만
  function draw() {
    const L = items.filter((n) => tagF === "전체" || (tagF === "🏗 현장 관련" ? n.impact && n.impact.lv !== "g" : n.tag === tagF));
    if (koBox) { fill(koBox, o.koN, L.filter((n) => n.lang === "ko")); fill(iqBox, o.iqN, L.filter((n) => n.lang !== "ko")); }
    else fill(iqBox, o.iqN, L);   // 한 칸짜리: 모든 기사를 최신순으로
    const tb = o.tags && document.getElementById(o.tags);
    if (tb) {
      const cnt = {}; items.forEach((n) => { if (n.tag) cnt[n.tag] = (cnt[n.tag] || 0) + 1; });
      const order = (o.tagOrder || ["치안·테러", "시위·통제", "휴일·행사", "정치·선거", "전력·생활", "날씨·재난", "경제·유가", "한국·외교"]).concat("기타").filter((t) => cnt[t]);
      const siteN = items.filter((n) => n.impact && n.impact.lv !== "g").length;
      const first = ["전체"].concat(o.impact ? ["🏗 현장 관련"] : []);
      tb.innerHTML = first.concat(order).map((t) => `<button type="button" class="bnews-f${t === tagF ? " on" : ""}${t === "🏗 현장 관련" ? " site" : ""}" data-t="${escapeHtml(t)}">${escapeHtml(t)} <small>${t === "전체" ? items.length : t === "🏗 현장 관련" ? siteN : cnt[t]}</small></button>`).join("");
      tb.onclick = (e) => { const b = e.target.closest("[data-t]"); if (b) { tagF = b.dataset.t; draw(); } };
    }
  }
  // 오늘의 현장 브리핑 (최근 24시간, 현장 관련 상위 3건)
  function drawBrief(B) {
    const box = document.getElementById("inewsBrief"); if (!box) return;
    box.hidden = false;
    box.innerHTML = `<div class="ibrief-h"><b>🏗 오늘의 현장 브리핑</b><small>최근 24시간 이라크 소식 중 비스마야 현장에 영향이 있을 만한 것</small></div>` +
      (B.length ? `<ol class="ibrief-l">${B.map((b) => `<li class="imp-${b.lv}"><span class="imp-lv">${IMP[b.lv][0]}</span><div><b>${escapeHtml(b.line)}${b.km != null ? ` <span class="imp-km">📍 ${b.km}km</span>` : ""}</b>${b.act ? `<span class="ibrief-act">▶ ${escapeHtml(b.act)}</span>` : ""}<a href="${escapeHtml(b.link)}" target="_blank" rel="noopener noreferrer">${escapeHtml(b.titleKo)}${b.more ? ` <small>외 관련 ${b.more}건</small>` : ""} ↗</a></div></li>`).join("")}</ol>`
        : `<p class="ibrief-none">✅ 최근 24시간 동안 현장에 영향 줄 만한 이라크 소식은 없어요.</p>`);
  }
  document.querySelectorAll(`.tab-btn[data-view="${o.view}"]`).forEach((b) => b.addEventListener("click", load));
  if (document.querySelector(`#${o.view}.active`)) load();
}
makeNewsView({ view: "view-bismayah", json: "bismayah-news.json", days: 60, subN: "bsubNewsN", ko: "bnewsKo", iq: "bnewsIq", koN: "bnewsKoN", iqN: "bnewsIqN", count: "bnewsCount", meta: "bnewsMeta" });
/* 기타 > 비스마야 소식 아래: 비스마야 유튜브 영상 (bismayah-videos.json · 6시간마다 수집)
   썸네일 + 제목 + 채널·날짜, 누르면 유튜브 새 창. 처음엔 8개, '더 보기'로 8개씩 */
(function bismayahVideos() {
  const grid = document.getElementById("bvidGrid"); if (!grid) return;
  const more = document.getElementById("bvidMore"), fl = document.getElementById("bvidFilter");
  let items = null, shown = 8, f = "전체";
  const LANG = { ko: "한국어", ar: "아랍어", en: "영어" };
  const ago = (iso) => {
    const d = new Date(iso); if (isNaN(d)) return "";
    const days = Math.floor((Date.now() - d) / 864e5);
    if (days < 1) return "오늘"; if (days < 7) return days + "일 전"; if (days < 31) return Math.floor(days / 7) + "주 전";
    if (days < 365) return Math.floor(days / 30) + "개월 전"; return Math.floor(days / 365) + "년 전";
  };
  const card = (v) => {
    const id = encodeURIComponent(v.id);
    const ar = v.lang === "ar" ? ' dir="rtl" lang="ar"' : "";
    return `<a class="bvid" href="https://www.youtube.com/watch?v=${id}" target="_blank" rel="noopener noreferrer" title="${escapeHtml(v.title)}">
      <span class="bvid-th"><img loading="lazy" src="https://i.ytimg.com/vi/${id}/mqdefault.jpg" alt="" onerror="this.parentNode.classList.add('noimg')"><i class="bvid-play" aria-hidden="true">▶</i>${v.length ? `<b class="bvid-len">${escapeHtml(v.length)}</b>` : ""}</span>
      <span class="bvid-t">${escapeHtml(v.titleKo || v.title)}</span>

      <span class="bvid-m">${v.lang !== "ko" ? `<em class="bnews-lang l-${escapeHtml(v.lang || "en")}">${LANG[v.lang] || "영어"}</em>` : ""}${escapeHtml(v.channel || "")}${v.date ? ` · ${ago(v.date)}` : ""}</span>
    </a>`;
  };
  const render = () => {
    const list = (items || []).filter((v) => koReady(v) && (f === "전체" || (f === "한국어" ? v.lang === "ko" : v.lang !== "ko")));
    if (sub !== "video") return;   // 영상 탭이 열려 있을 때만 썸네일을 그린다
    grid.innerHTML = list.length ? list.slice(0, shown).map(card).join("") : `<p class="bnews-empty">아직 모인 영상이 없어요.</p>`;
    more.hidden = list.length <= shown;
  };
  more.onclick = () => { shown += 8; render(); };
  let started = false;
  const load = () => {
    if (started) return; started = true;
    fetch("bismayah-videos.json?t=" + Math.floor(Date.now() / 6e5)).then((r) => r.ok ? r.json() : null).then((d) => {
      items = (d && d.items) || [];
      const c = document.getElementById("bvidCount"); if (c) c.textContent = items.length ? items.length + "개" : "";
      const sn = document.getElementById("bsubVidN"); if (sn) sn.textContent = items.length ? items.length : "";
      const ko = items.filter((v) => v.lang === "ko").length;
      fl.innerHTML = items.length ? ["전체", "한국어", "현지·해외"].map((x) => `<button type="button" class="${x === f ? "active" : ""}" data-f="${x}">${x} <small>${x === "전체" ? items.length : x === "한국어" ? ko : items.length - ko}</small></button>`).join("") : "";
      fl.querySelectorAll("button").forEach((b) => b.onclick = () => { f = b.dataset.f; shown = 8; fl.querySelectorAll("button").forEach((x) => x.classList.toggle("active", x === b)); render(); });
      render();
    }).catch(() => { grid.innerHTML = `<p class="bnews-empty">영상 목록을 불러오지 못했어요.</p>`; });
  };
  // 소소분류: 📰 뉴스 기사 / ▶ 유튜브 영상 (마지막에 본 쪽을 기억)
  const view = document.getElementById("view-bismayah");
  const panels = { news: document.querySelector("#view-bismayah .bnews-panel"), video: document.querySelector("#view-bismayah .bvid-panel") };
  const subBtns = document.querySelectorAll("#view-bismayah .bsub-btn");
  let sub = "news";
  try { if (localStorage.getItem("bsub") === "video") sub = "video"; } catch (e) {}
  const setSub = (p) => {
    sub = p;
    subBtns.forEach((b) => { const on = b.dataset.p === p; b.classList.toggle("active", on); b.setAttribute("aria-selected", on ? "true" : "false"); });
    Object.keys(panels).forEach((k) => { if (panels[k]) panels[k].hidden = k !== p; });
    try { localStorage.setItem("bsub", p); } catch (e) {}
    if (p === "video") { if (items) render(); else load(); }
  };
  subBtns.forEach((b) => b.addEventListener("click", () => setSub(b.dataset.p)));
  setSub(sub);
  // 탭 이름 옆 개수: 탭을 열면 영상 목록도 받아 개수만 먼저 보여 준다 (썸네일은 영상 탭을 열 때만)
  const check = () => { if (view && view.classList.contains("active")) load(); };
  if (view) new MutationObserver(check).observe(view, { attributes: true, attributeFilter: ["class"] });
  check();
})();
/* 메뉴 위 띠: ① 🆕 새 기능 소개 (정해 둔 날까지, ✕로 닫으면 이 브라우저에선 다시 안 뜸)
              ② 이라크 갑작스러운 공휴일·휴무 발표 (iraq-issues.json 의 alerts) — 통행금지·도로 통제 알림은 2026-10-13 부터 뺌 */
(function topStrip() {
  const box = document.getElementById("iqAlert"); if (!box) return;
  const LS = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Baghdad" }).format(new Date());
  const tab = (g, v, then) => () => {
    const gb = document.querySelector(`.group-btn[data-group="${g}"]`); if (gb) gb.click();
    const t = document.querySelector(`.tab-btn[data-view="${v}"]`); if (t) t.click();
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (then) setTimeout(then, 400);
  };
  const press = (sel) => () => { const b = document.querySelector(sel); if (b) b.click(); };
  const glow = (sel) => () => { const el = document.querySelector(sel); if (!el) return; window.scrollTo({ top: 0, behavior: "smooth" }); el.classList.remove("wn-glow"); void el.offsetWidth; el.classList.add("wn-glow"); setTimeout(() => el.classList.remove("wn-glow"), 4200); };
  // ---- 새 기능 소개 (바꿀 때: id·start·items 만 고치면 됨) ----
  // 띄우는 기간: start 부터 SHOW_DAYS 일 (2026-10-22: 너무 오래 떠 있지 않게 5일로)
  const SHOW_DAYS = 5;
  const NEW = { id: "wn-20261013", date: "10월 13일", start: "2026-10-13", items: [
    { ic: "💬", t: "1:1 상담", d: "오른쪽 아래 <b>💬 1:1 상담</b> — 궁금한 점·현장 위험을 남기면 HSE 담당자가 바로 답해요", go: press(".talk-fab"), btn: "열기" },
    { ic: "🌍", t: "세계 의료 수준", d: "<b>보건 → 세계 의료 수준</b> — 193개 나라 의료 인프라 점수·지도, 이라크·한국과 나란히 비교", go: tab("health", "view-health-world") },
    { ic: "⚖️", t: "법령 도우미 + 소방", d: "<b>법령 도우미</b>에 소방 법령·화재안전기준 추가 — \"소화기 몇 m마다?\" \"중대재해란?\"처럼 물어보세요", go: press(".ai-fab"), btn: "물어보기" },
    { ic: "🔥", t: "화재 사례", d: "<b>소방 → 화재 사례</b> — 국내 현장·중동 대형 화재를 용접·전기 등 원인별로 (TBM 사례 공유용)", go: tab("fire", "view-fire-news") },
    { ic: "▶️", t: "비스마야 유튜브", d: "<b>기타 → 비스마야 소식</b>에 ▶ 유튜브 영상 탭이 생겼어요", go: tab("etc", "view-bismayah", press('.bsub-btn[data-p="video"]')) },
    { ic: "📊", t: "숫자에 마우스", d: "위쪽 <b>방문자 수</b>·<b>인터넷 속도</b>에 마우스를 올리면 방문 추이·끊김 기록이 떠요", go: glow("#visitCounter"), btn: "위치 보기" },
    { ic: "📱", t: "휴대폰 화면", d: "휴대폰으로 열면 <b>1:1 상담·유튜브·화재 사례·세계 의료</b>까지 · 휴대폰 뒤로 버튼도 자연스럽게" },
  ] };
  NEW.until = new Date(Date.parse(NEW.start + "T00:00:00Z") + (SHOW_DAYS - 1) * 864e5).toISOString().slice(0, 10);
  const showNew = today >= NEW.start && today <= NEW.until && LS.get("wnHide") !== NEW.id;
  const rows = [];
  if (showNew) rows.push(`<div class="iq-al k-new" data-new="1">
      <span class="wn-badge">🆕 새 기능 <small>${NEW.date}</small></span>
      <span class="wn-ic" id="wnIc"></span><span class="iq-t wn-t" id="wnT"></span>
      <span class="wn-dots" id="wnDots">${NEW.items.map((_, i) => `<i data-i="${i}"></i>`).join("")}</span>
      <button type="button" class="iq-more" id="wnGo">보기 ›</button>
      <button type="button" class="iq-more" id="wnAll">전체 ${NEW.items.length}가지</button>
      <button type="button" class="iq-x" id="wnX" title="새 기능 안내 닫기" aria-label="닫기">✕</button>
      <div class="wn-list" id="wnList" hidden>${NEW.items.map((it, i) => `<button type="button" data-i="${i}"><span>${it.ic}</span><b>${it.t}</b><small>${it.d.replace(/<[^>]+>/g, "")}</small></button>`).join("")}</div></div>`);
  const KEY = "iqAlertHide";
  const hidden = () => { try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch (e) { return []; } };
  const ago = (iso) => { const m = Math.round((Date.now() - Date.parse(iso)) / 60000); return m < 60 ? `${Math.max(1, m)}분 전` : m < 1440 ? `${Math.round(m / 60)}시간 전` : `${Math.round(m / 1440)}일 전`; };
  let L = [];
  const render = () => {
    const hol = L.map((a, i) => !koReady(a) ? "" : `<div class="iq-al k-${a.kind}" data-i="${i}">
      <span class="iq-ic">🗓️</span><span class="iq-k">이라크 공휴일·휴무 발표</span>
      <a class="iq-t" href="${escapeHtml(a.link)}" target="_blank" rel="noopener noreferrer">${escapeHtml(a.titleKo || a.title)}</a>
      <span class="iq-m">${escapeHtml(a.source || "")}${a.count > 1 ? ` 외 ${a.count - 1}곳` : ""} · ${ago(a.date)}</span>
      <button type="button" class="iq-more">이라크 이슈 ›</button>
      <button type="button" class="iq-x" title="이 알림 닫기" aria-label="닫기">✕</button></div>`);
    box.innerHTML = hol.concat(rows).join("");
    box.hidden = !box.children.length;
    if (showNew && box.querySelector("[data-new]")) startNew();
  };
  // 새 기능 띠: 7초마다 다음 항목, 마우스를 올리면 멈춤
  let cur = 0, timer = 0, paused = false;
  function startNew() {
    const row = box.querySelector("[data-new]");
    const set = (i) => {
      cur = (i + NEW.items.length) % NEW.items.length; const it = NEW.items[cur];
      const t = document.getElementById("wnT"); t.classList.remove("in"); void t.offsetWidth; t.classList.add("in");
      document.getElementById("wnIc").textContent = it.ic; t.innerHTML = it.d;
      const go = document.getElementById("wnGo"); go.hidden = !it.go; go.textContent = (it.btn || "보기") + " ›";
      row.querySelectorAll("#wnDots i").forEach((d, k) => d.classList.toggle("on", k === cur));
    };
    const tick = () => { clearTimeout(timer); timer = setTimeout(() => { if (!paused && !document.hidden) set(cur + 1); tick(); }, 7000); };
    set(0); tick();
    row.addEventListener("mouseenter", () => { paused = true; }); row.addEventListener("mouseleave", () => { paused = false; });
    row.addEventListener("click", (e) => {
      const d = e.target.closest("#wnDots i"); if (d) { set(+d.dataset.i); tick(); return; }
      if (e.target.closest("#wnGo")) { const it = NEW.items[cur]; if (it.go) it.go(); return; }
      if (e.target.closest("#wnAll")) { const l = document.getElementById("wnList"); l.hidden = !l.hidden; e.target.closest("#wnAll").classList.toggle("on", !l.hidden); return; }
      const li = e.target.closest("#wnList button"); if (li) { const it = NEW.items[+li.dataset.i]; set(+li.dataset.i); tick(); if (it.go) it.go(); return; }
      if (e.target.closest("#wnX")) { LS.set("wnHide", NEW.id); clearTimeout(timer); row.remove(); if (!box.children.length) box.hidden = true; }
    });
  }
  box.addEventListener("click", (e) => {
    const row = e.target.closest(".iq-al:not([data-new])"); if (!row) return;
    if (e.target.closest(".iq-x")) {
      const a = L[+row.dataset.i]; try { localStorage.setItem(KEY, JSON.stringify(hidden().concat(a.link).slice(-40))); } catch (er) { /* 저장 안 돼도 닫기만 */ }
      row.remove(); if (!box.children.length) box.hidden = true;
    } else if (e.target.closest(".iq-more")) tab("etc", "view-iraq-issues")();
  });
  render();
  let all = [];
  const load = () => fetch("iraq-issues.json", { cache: "no-store" }).then((r) => r.ok ? r.json() : null).then((j) => {
    const hid = hidden();
    all = ((j && j.alerts) || []).filter((a) => a.kind === "holiday" && Date.now() - Date.parse(a.date) < 36 * 3600000);
    L = all.filter((a) => !hid.includes(a.link));
    render();
    const sub = document.getElementById("alertResetSub");
    if (sub) { const n = all.length - L.length + (LS.get("wnHide") === NEW.id && today <= NEW.until ? 1 : 0); sub.textContent = n ? `이 PC에서 닫아 둔 알림 ${n}건 — 누르면 다시 떠요` : "지금은 이 PC에서 닫아 둔 알림이 없어요"; }
  }).catch(() => {});
  load();
  // ⚙ 설정 › 닫은 알림 다시 보기: 이 PC(브라우저)에 저장된 '닫음' 기록을 지우고 다시 그린다
  const rb = document.getElementById("alertReset");
  if (rb) rb.addEventListener("click", () => {
    try { localStorage.removeItem(KEY); localStorage.removeItem("wnHide"); localStorage.removeItem("hseHolPop"); } catch (e) {}
    location.reload();
  });
})();
/* 위쪽 띠(새 기능·이라크 공휴일 안내)·머리·메뉴줄의 높이가 바뀌면 (✕로 닫기, 소분류 줄 열림 등)
   카드가 위아래로 움직이므로 오른쪽 달력·환율 위젯 위치를 다시 맞춘다 */
(function keepSideWidgetsAligned() {
  if (!window.ResizeObserver) return;
  let raf = 0;
  const ro = new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { try { alignSideWidgets(); } catch (e) { /* */ } }); });
  ["iqAlert"].forEach((id) => { const el = document.getElementById(id); if (el) ro.observe(el); });
  document.querySelectorAll(".topbar, .tab-bar, header").forEach((el) => ro.observe(el));
})();
makeNewsView({ view: "view-iraq-issues", json: "iraq-issues.json", days: 7, compact: true, impact: true, iq: "inewsIq", iqN: "inewsIqN", count: "inewsCount", meta: "inewsMeta", tags: "inewsTags" });
makeNewsView({ view: "view-fire-news", json: "fire-news.json", days: 30, ko: "fnewsKo", iq: "fnewsIq", koN: "fnewsKoN", iqN: "fnewsIqN", count: "fnewsCount", meta: "fnewsMeta", tags: "fnewsTags", tagOrder: ["용접·불티", "단열재·자재", "전기·배터리", "숙소·창고", "고층·건물", "공장·플랜트", "시장·상가"] });
makeNewsView({ view: "view-health-issues", json: "health-issues.json", days: 30, ko: "hnewsKo", iq: "hnewsIq", koN: "hnewsKoN", iqN: "hnewsIqN", count: "hnewsCount", meta: "hnewsMeta" });

/* ==========================================================
   헌수호 '안전대 걸고 줄 타기' 깜짝 장면 (PC 종합현황에서 가끔, 또는 ?rappel=1)
   배너에서 '안전' 탭 아래로 뛰어내려 → 고리를 탭에 딸깍 → 줄 타고 내려가 한마디 → 다시 올라가 배너로
   - 캐릭터 동작은 구글 플로우 영상(초록 배경 제거)으로, 줄·이동은 코드로 그린다
   ========================================================== */
(function mascotRappel() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const SRC = { hook: "assets/mascot-hook.webp", rappel: "assets/mascot-rappel.webp", stand: "assets/mascot-stand.webp", run: "assets/mascot-run.webp", drop: "assets/mascot-drop.webp", hopup: "assets/mascot-hopup.webp" };
  // 뛰어내리기 영상 그림 크기(표시 px)와 캐릭터 위치: 가로 가운데, 머리 위, 발바닥
  const DROP = { h: 140.5, cx0: 46.7, top0: 36.8, foot: 136.4, cxEnd: 33.0, cxLand: 42.9 }, HOPUP = { h: 140.5, cx0: 42.9, cxEnd: 47.4, top1: 36.8, foot: 137.7 };
  const RUN_W = 114 / 220 * 100;
  // 영상마다 캐릭터가 찍힌 크기가 조금씩 달라서, 머리(헬멧) 크기와 키를 기준으로 배너 마스코트와 같아 보이게 맞춘 비율
  const K = { hook: 0.97, rappel: 1.0, drop: 0.93 };   // 키(몸 높이)가 달리기 그림과 같아 보이게
  ["h", "cx0", "top0", "foot", "cxEnd", "top1", "cxLand"].forEach((k) => { if (k in DROP) DROP[k] *= K.drop; if (k in HOPUP) HOPUP[k] *= K.drop; });
  const H = 100;                                   // 배너 마스코트와 같은 키
  const HOOK_PT = { x: 30 / 135 * (135 * H / 220), y: 30 / 220 * H };   // 고리 거는 손 위치 (영상 기준)
  const ROPE_X = 41.2 / 140 * (140 * H / 220);     // 줄 타기 그림에서 줄이 나오는 x
  const LINES = ["고소작업은 안전대 체결부터!", "고리는 머리 위 튼튼한 곳에!", "줄 타기 전, 고리 두 번 당겨 확인!", "안전대는 내 생명줄!"];
  let running = false, lineIdx = Math.floor(Math.random() * LINES.length);
  // 카드가 숨어 있으면(오래 안 만져서 배경 보기·상황실 순환 화면) 장면을 하지 않고, 하던 중이면 바로 접는다
  const cardsHidden = () => document.body.classList.contains("bg-reveal") || document.body.classList.contains("kiosk-on");
  const cardsAway = () => {                                       // 시작할 때만: 카드가 실제로 보이는지까지 확인
    if (cardsHidden()) return true;
    const c = document.querySelector(".view.active .grid > .panel");
    if (!c) return true;
    const cs = getComputedStyle(c);
    return cs.visibility === "hidden" || cs.display === "none" || parseFloat(cs.opacity) < 0.5;
  };
  const STOP = new Error("rappel-stop");
  // 장면 도중 창 크기·화면 배율이 바뀌면 처음에 잰 위치(탭·카드·고리)가 다 어긋나므로 장면을 접고 배너로 돌아간다
  // (다음 장면은 새 크기로 다시 잰다)
  let sizeChanged = false;
  window.addEventListener("resize", () => { if (running) sizeChanged = true; });
  const mustStop = () => cardsHidden() || sizeChanged;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const wait = (ms) => new Promise((r, j) => {                  // 기다리는 동안에도 카드가 숨으면 멈춘다
    const t0 = Date.now();
    const iv = setInterval(() => {
      if (running && mustStop()) { clearInterval(iv); j(STOP); }
      else if (Date.now() - t0 >= ms) { clearInterval(iv); r(); }
    }, 40);
  });
  // 한 번만 도는 그림을 처음부터: 미리 받아 둔 파일로 새 주소(blob)를 만든다
  // (예전처럼 주소 뒤에 ?t= 를 붙이면 매번 새로 내려받느라, 그동안 달리기 그림이 제자리에서 뛰고 있었다)
  const blobs = {};
  const fresh = (src) => blobs[src] ? URL.createObjectURL(blobs[src]) : src + (src.includes("?") ? "&" : "?") + "t=" + Date.now();
  const ease = (t) => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  // 미리 받아 둔다 — 첫 화면을 다 띄운 뒤(20초 뒤)에 받는다. 다 받기 전에는 이 장면을 하지 않는다 (2026-10-15 첫 화면 가볍게)
  const preloadScene = () => Object.values(SRC).forEach((s) => {
    fetch(s).then((r) => (r.ok ? r.blob() : null)).then((b) => { if (b) blobs[s] = b; }).catch(() => {});
  });
  const sceneReady = () => Object.values(SRC).every((s) => blobs[s]);
  if (document.readyState === "complete") setTimeout(preloadScene, 20000); else window.addEventListener("load", () => setTimeout(preloadScene, 20000), { once: true });

  function anim(ms, fn) {
    return new Promise((res, rej) => {
      const t0 = performance.now();
      const step = (now) => {
        if (running && mustStop()) return rej(STOP);
        const t = Math.min(1, (now - t0) / ms); fn(t); if (t < 1) requestAnimationFrame(step); else res();
      };
      requestAnimationFrame(step);
    });
  }

  // 지금 장면을 보여 줄 수 있는지: 종합현황 · 화면 맨 위 · PC 화면 · 안내/인트로 중이 아님 · 탭이 보이는 중
  function can() {
    return !running && sceneReady() && innerWidth >= 1100 && scrollY < 80 && !document.hidden
      && document.querySelector("#view-dashboard.active") && !document.querySelector(".hse-intro")
      && !document.body.classList.contains("hg-running") && !cardsAway();
  }
  window.hseRappelCan = can;
  async function show() {
    if (running) return;
    const runner = document.querySelector(".mascot-runner");
    const tab = document.querySelector('.group-btn[data-group="safety"]');
    if (!runner || !tab || innerWidth < 1100 || document.body.classList.contains("hg-running") || cardsAway()) return;
    let rr = runner.getBoundingClientRect(), tr = tab.getBoundingClientRect();
    const next = tab.nextElementSibling, nr = next ? next.getBoundingClientRect() : null;
    const card = document.querySelector(".view.active .grid > .panel");
    const cardTop = card ? card.getBoundingClientRect().top : tr.bottom + 40;
    if (!rr.width || !tr.width || tr.top < 0) return;
    running = true; sizeChanged = false;
    // 배너 마스코트를 먼저 그 자리에 세운다 (서 있는 정면 그림 = 뛰어내리기 영상 첫 장면)
    window.__mascotHold = true;
    await sleep(120);
    rr = runner.getBoundingClientRect();
    const sx = scrollX, sy = scrollY;
    // 고리 걸 곳: '안전' 탭 오른쪽 옆 (다음 탭과의 틈), 탭 윗부분 높이
    // 단, 서 있는 발이 아래 카드 영역을 넘지 않게 높이를 맞춘다
    const floor = cardTop - 6 + sy;                                     // 발이 닿는 선 (카드 위쪽 바로 위)
    const ax = (nr ? (tr.right + nr.left) / 2 : tr.right + 8) + sx;
    // 고리는 배너 아래 끝(구조물 보) 근처에 건다
    const bar = document.querySelector(".topbar");
    // 크기는 그대로(100px) 두고, 발이 카드 위쪽 선에 오도록 고리 높이를 정한다 (배너 아래 끝 근처)
    // 다른 탭에서는 소분류 줄만큼 카드가 내려가 있으므로, 고리도 그만큼 아래에 건다 (발이 카드 윗선에 닿게)
    const sub = document.getElementById("subBar");
    const subH = sub && !sub.hidden && sub.offsetParent ? Math.max(0, sub.getBoundingClientRect().bottom - tr.bottom) : 0;
    const barB = (bar ? bar.getBoundingClientRect().bottom : tr.top) + sy + subH;
    const Hk = H * K.hook, Hr = H * K.rappel;
    const Hs = H, HP = { x: HOOK_PT.x * K.hook, y: HOOK_PT.y * K.hook }, RX = ROPE_X * K.rappel;
    const ay = Math.min(barB + 2, floor - Hk + HP.y);

    const root = document.createElement("div");
    root.className = "mrap";
    root.innerHTML = `<svg class="mrap-rope" aria-hidden="true"><line /></svg><span class="mrap-ring"></span>
      <div class="mrap-sprite"><img alt="" draggable="false"><div class="mascot-bubble" hidden></div></div>`;
    document.body.appendChild(root);
    const sprite = root.querySelector(".mrap-sprite"), bubble = sprite.querySelector(".mascot-bubble");
    let img = sprite.querySelector("img");
    // 그림 바꾸기: 새 그림을 다 읽어 둔 다음 한 번에 갈아 끼운다 (바뀌는 순간 빈 화면·크기 깜빡임 없게)
    const pose = async (src, h, flip) => {
      const n = new Image();
      n.alt = ""; n.draggable = false; n.src = src; n.style.height = h + "px";
      if (flip) n.style.transform = "scaleX(-1)";
      try { await Promise.race([n.decode(), wait(1500)]); } catch (e) { /* 그래도 바꾼다 */ }
      img.replaceWith(n); img = n;
    };
    const svg = root.querySelector("svg"), line = svg.querySelector("line"), ring = root.querySelector(".mrap-ring");
    const at = (x, y) => { sprite.style.transform = `translate(${x}px, ${y}px)`; };
    const rope = (x1, y1, x2, y2) => {
      const minX = Math.min(x1, x2) - 4, minY = Math.min(y1, y2) - 4;
      Object.assign(svg.style, { left: minX + "px", top: minY + "px", width: Math.abs(x2 - x1) + 8 + "px", height: Math.abs(y2 - y1) + 8 + "px" });
      line.setAttribute("x1", x1 - minX); line.setAttribute("y1", y1 - minY); line.setAttribute("x2", x2 - minX); line.setAttribute("y2", y2 - minY);
      svg.style.display = "block";
    };
    const say = async (text, ms) => {
      bubble.textContent = text; bubble.hidden = false; bubble.classList.remove("bye");
      await wait(ms); bubble.classList.add("bye"); await wait(260); bubble.hidden = true;
    };
    // 달리기: 일정한 속도로, 발걸음에 맞춰 살짝 들썩
    // 카드 사이 틈: 아래 첫 줄 카드(와 오른쪽 달력) 윗변을 바닥 삼아 달리다가, 카드 사이 빈틈은 폴짝 뛰어 건넌다
    // 다른 탭을 누르면 그 탭의 첫 줄 카드 기준으로 다시 계산한다
    let gaps = [], gapsView;
    const calcGaps = () => {
      const v = document.querySelector(".view.active");
      if (v === gapsView) return;
      gapsView = v;
      const els = [...(v ? v.querySelectorAll(".grid > .panel") : []), document.getElementById("holidayPanel")]
        .filter((el) => el && el.offsetParent).map((el) => el.getBoundingClientRect()).filter((r) => r.width > 0);
      const top0 = els.length ? Math.min(...els.map((r) => r.top)) : 0;
      const rows = els.filter((r) => Math.abs(r.top - top0) < 40).map((r) => [r.left + scrollX, r.right + scrollX]).sort((p, q) => p[0] - q[0]);
      gaps = [];
      for (let i = 1; i < rows.length; i++) if (rows[i][0] - rows[i - 1][1] > 4) gaps.push([rows[i - 1][1], rows[i][0]]);
    };
    calcGaps();
    const hopAt = (cx) => {               // 몸 가운데(cx)가 틈 근처일 때 위로 뜨는 높이
      calcGaps();
      for (const [g0, g1] of gaps) {
        const s0 = g0 - 34, s1 = g1 + 34;
        if (cx > s0 && cx < s1) { const p = (cx - s0) / (s1 - s0); return Math.sin(Math.PI * p) * 34; }
      }
      return 0;
    };
    // 배너 위와 같은 속도(초당 55px)로 달리고, 틈을 건너는 폴짝 구간만 빠르게 (느리면 둥둥 떠 보여서)
    const RUN_V = 55, HOP_V = 150;
    const runTo = async (x1, x2, y) => {
      await pose(fresh(SRC.run), H, x2 < x1); at(x1, y);
      const dir = Math.sign(x2 - x1) || 1;
      await new Promise((res, rej) => {
        let x = x1, last = 0, el = 0;
        const step = (ts) => {
          if (mustStop()) return rej(STOP);
          const dt = last ? Math.min(0.1, (ts - last) / 1000) : 0; last = ts; el += dt;
          const hop0 = hopAt(x + RUN_W / 2);
          x += dir * (hop0 > 0 ? HOP_V : RUN_V) * dt;
          if ((x2 - x) * dir <= 0) { at(x2, y); return res(); }
          const hop = hopAt(x + RUN_W / 2);
          at(x, y - (hop > 0 ? hop : Math.abs(Math.sin(el * 1000 / 130)) * 2));   // 뛰는 동안은 발걸음 들썩임 없이
          requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });
    };
    ring.style.left = ax + "px"; ring.style.top = ay + "px";
    const viewTop = () => { const v = document.querySelector(".view.active"); return v ? v.getBoundingClientRect().top + scrollY : 0; };
    const vt0 = viewTop();
    let off = 0, offRaf = 0;
    const follow = () => {
      const tgt = viewTop() - vt0;
      off += (tgt - off) * 0.1;                                       // 툭 떨어지지 않고 스르륵
      if (Math.abs(tgt - off) < 0.3) off = tgt;
      root.style.transform = off ? `translateY(${off.toFixed(1)}px)` : "";
      offRaf = requestAnimationFrame(follow);
    };
    offRaf = requestAnimationFrame(follow);

    try {
      const x0 = rr.left + sx, y0 = rr.top + sy;
      const groundY = floor - Hs;                                       // 아래 줄에 서 있을 때의 위쪽 좌표
      const hx = ax - HP.x, hy = ay - HP.y;                              // 고리 걸 때 서 있을 자리
      const hookW = 135 / 220 * Hk, STAND_W = 196 / 200 * H;            // 그림 폭 (가운데를 맞추려고)
      const runX = hx + (hookW - RUN_W) / 2, standX = hx + (hookW - STAND_W) / 2;

      // 1) 배너에서 아래 탭 줄로 뛰어내리기 (구글 플로우 영상: 돌아서기 → 폴짝 → 착지 → 왼쪽으로 달리기 시작)
      const cl = rr.left + rr.width / 2 + sx - DROP.cx0, ct = y0 + H * 0.985 - DROP.foot;   // 발바닥 높이를 배너 마스코트와 맞춘다
      const D = floor - (ct + DROP.foot);                               // 영상 속 높이에서 더 내려가야 할 거리
      at(cl, ct);
      sprite.style.opacity = "0";
      await pose(fresh(SRC.drop), DROP.h);
      // 배너 마스코트와 장면 그림을 0.35초 동안 겹쳐서 바꾼다 (갑자기 다른 그림으로 바뀌는 이질감 줄이기)
      sprite.style.transition = "opacity .35s ease"; runner.style.transition = "opacity .35s ease";
      requestAnimationFrame(() => { sprite.style.opacity = "1"; runner.style.opacity = "0"; });
      await wait(380);
      runner.style.visibility = "hidden"; runner.style.opacity = ""; runner.style.transition = "";
      // 영상은 착지해서 일어서는 데(2.6초)까지만 쓰고, 달리기부터는 늘 같은 달리기 그림으로 (틈 건너뛸 때 캐릭터가 바뀌지 않게)
      await anim(2600, (t) => {
        const sec = t * 2.6;
        const fall = sec < 1.0 ? 0 : sec > 1.85 ? 1 : Math.pow((sec - 1.0) / 0.85, 1.6);   // 공중에 떠 있는 동안 아래로
        at(cl, ct + D * fall);
      });
      const startX = cl + DROP.cxLand - RUN_W / 2;
      // 2) 탭 줄을 따라 '안전' 옆까지 달려가기
      await runTo(startX, runX, groundY);
      // 3) 제자리에서 고리 걸기 (발은 카드 위쪽 선 위)
      await pose(fresh(SRC.hook), Hk); at(hx, hy);                     // 달리다 바로 고리 걸기 (영상 첫 장면이 서 있는 자세)
      await wait(1650);
      ring.classList.add("on");
      await wait(2350);
      // 4) 줄 타고 내려가기
      await pose(SRC.rappel, Hr);
      const rx = ax - RX, top0 = hy + 4, drop = Math.min(260, Math.max(140, innerHeight - (top0 - sy) - 200));
      at(rx, top0); rope(ax, ay, ax, top0 + 2);
      await anim(3200, (t) => { const y = top0 + drop * ease(t); at(rx, y); rope(ax, ay, ax, y + 2); });
      await say(LINES[lineIdx++ % LINES.length], 2600);
      // 5) 다시 올라가서 고리 풀기
      await anim(2400, (t) => { const y = top0 + drop * (1 - ease(t)); at(rx, y); rope(ax, ay, ax, y + 2); });
      svg.style.display = "none"; ring.classList.remove("on");
      await pose(SRC.stand, H); at(standX, groundY);
      await wait(300);
      // 6) 원래 자리 아래까지 달려가서 배너로 폴짝 (뛰어내리기 영상을 거꾸로)
      const r2 = runner.getBoundingClientRect();
      const bx = r2.left + scrollX, by = r2.top + scrollY;
      const hl = bx + r2.width / 2 - HOPUP.cx0;                          // 폴짝 그림 왼쪽
      await runTo(runX, hl + HOPUP.cx0 - RUN_W / 2, groundY);
      const ht = floor - HOPUP.foot, U = ht - (by - off + H * 0.985 - HOPUP.foot);   // 장면이 내려가 있으면 그만큼 더 올라간다   // 올라가야 할 거리 (발바닥 기준)
      await pose(fresh(SRC.hopup), HOPUP.h); at(hl, ht);
      await anim(1680, (t) => {
        const sec = t * 1.68;
        const up = sec < 0.5 ? 0 : sec > 1.05 ? 1 : 1 - Math.pow(1 - (sec - 0.5) / 0.55, 1.6);
        at(hl + (HOPUP.cxEnd - HOPUP.cx0) * 0, ht - U * up);
      });
    } catch (e) {
      if (e !== STOP) console.warn(e);
    } finally {
      // 끝날 때도 0.3초 겹쳐서 배너 마스코트로 돌아간다
      runner.style.opacity = "0"; runner.style.visibility = "";
      runner.style.transition = "opacity .3s ease"; sprite.style.transition = "opacity .3s ease";
      requestAnimationFrame(() => { runner.style.opacity = "1"; sprite.style.opacity = "0"; });
      await sleep(320);
      runner.style.opacity = ""; runner.style.transition = "";
      cancelAnimationFrame(offRaf);
      root.remove();
      window.__mascotHold = false;
      running = false;
    }
  }
  window.hseRappelShow = show;

  // 자동: 배너를 달리던 헌수호가 오른쪽 끝(시계 앞)에 닿을 때마다 (배너 쪽 코드에서 hseRappelCan 확인 후 호출)
  if (new URLSearchParams(location.search).get("rappel") === "1") setTimeout(show, 4000);
  // 배너의 헌수호를 두 번 누르면 바로 보여 준다
  document.addEventListener("dblclick", (e) => { if (e.target.closest(".mascot-runner")) show(); });
})();

// ---- 인터넷 속도 (이 PC 기준) ----
// 응답 속도: 30초마다 아주 작은 요청 1번
// 다운로드 속도: Cloudflare 속도측정 서버(가까운 지역 서버, speed.cloudflare.com 과 같은 곳)에서 2갈래로 동시에 받아
//   첫 바이트가 온 뒤부터 다 받을 때까지의 속도로 계산 (fast.com 과 같은 원리). 15분마다 2MB(하루 약 200MB), 누르면 8MB 로 더 정확히.
//   Cloudflare 에 못 닿으면 상황판 서버(GitHub, 해외)의 그림 3장으로 대신 잰다 → 이때는 실제보다 낮게 나올 수 있다.
// 버튼을 누르면 바로 다시 잰다. 화면이 숨어 있을 때(다른 창/탭)는 재지 않는다.
(function netMeter() {
  const pill = document.getElementById("netPill");
  if (!pill) return;
  const main = document.getElementById("netMain"), sub = document.getElementById("netSub");
  const TEST_FILES = ["assets/sat-2016.webp", "assets/sat-2017.webp", "assets/sat-2019.webp"];
  const TEST_EVERY = 15 * 60 * 1000;
  const CF = "https://speed.cloudflare.com/__down?bytes=";
  let src = "";
  const pings = [];
  let mbps = null, lastTest = 0, testing = false, failCount = 0, pop = null, popT = 0;
  const median = (a) => { const b = a.slice().sort((x, y) => x - y); return b.length ? b[Math.floor(b.length / 2)] : null; };
  function draw() {
    pill.classList.remove("good", "ok", "bad");
    const isDown = !navigator.onLine || failCount >= 2;
    noteDown(isDown);
    if (pop) drawPop();
    if (isDown) {
      pill.classList.add("bad"); main.textContent = "인터넷 끊김"; sub.textContent = "연결 확인 중…"; return;
    }
    const rtt = median(pings);
    let level = "good";
    if ((mbps != null && mbps < 1) || (rtt != null && rtt > 1500)) level = "bad";
    else if ((mbps != null && mbps < 5) || (rtt != null && rtt > 600)) level = "ok";
    pill.classList.add(level);
    main.textContent = mbps != null ? (mbps >= 10 ? Math.round(mbps) : mbps.toFixed(1)) + " Mbps" : "측정 중…";
    sub.textContent = (rtt != null ? "응답 " + Math.round(rtt) + "ms" : "") + (level === "bad" ? " · 느림" : level === "ok" ? " · 보통" : " · 좋음");
    pill.removeAttribute("title");   // 자세한 내용은 마우스를 올리면 뜨는 창으로
  }
  async function ping() {
    if (document.hidden) return;
    const t0 = performance.now();
    try {
      const r = await fetch("data.json?ping=" + Date.now(), { method: "HEAD", cache: "no-store" });
      if (!r.ok && r.status !== 405) throw new Error("bad");
      pings.push(performance.now() - t0); if (pings.length > 5) pings.shift();
      failCount = 0;
    } catch (e) { failCount++; }
    draw();
  }
  // 여러 주소를 동시에 받아 '첫 바이트 이후' 속도(Mbps)를 돌려준다
  async function measure(urls) {
      let first = null, bytes = 0;
      const ac = new AbortController(), stop = setTimeout(() => ac.abort(), 25000);   // 25초 넘게 걸리면 그만
      try {
      await Promise.all(urls.map(async (f) => {
        const r = await fetch(f + (f.includes("?") ? "&" : "?") + "r=" + Date.now() + Math.random().toString(36).slice(2, 6), { cache: "no-store", signal: ac.signal });
        if (!r.ok) throw new Error("bad");
        if (!r.body || !r.body.getReader) { const b = await r.arrayBuffer(); if (first === null) first = performance.now(); else bytes += b.byteLength; return; }
        const rd = r.body.getReader();
        for (;;) {
          const { done, value } = await rd.read();
          if (done) break;
          if (first === null) first = performance.now();   // 첫 조각까지는 '응답 대기'라 빼고
          else bytes += value.byteLength;
        }
      }));
      } finally { clearTimeout(stop); }
      const sec = (performance.now() - first) / 1000;
      if (!(bytes > 100000 && sec > 0)) throw new Error("too small");
      return (bytes * 8) / sec / 1e6;
  }
  async function speedTest(big) {
    if (testing || document.hidden || !navigator.onLine) return;
    testing = true; pill.classList.add("testing");
    const n = big ? 4000000 : 1000000;
    try {
      try { mbps = await measure([CF + n, CF + n]); src = "Cloudflare"; }
      catch (e) { mbps = await measure(TEST_FILES); src = "상황판 서버"; }
      lastTest = Date.now(); failCount = 0;
      histAdd(mbps, median(pings));
    } catch (e) { failCount++; }
    testing = false; pill.classList.remove("testing");
    draw();
    if (pop) drawPop();
  }

  /* ---- 측정 기록 (이 PC 브라우저에만, 최근 7일) · 끊김 횟수 ---- */
  const dayKey = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Baghdad" }).format(new Date());
  const histGet = () => { try { const h = JSON.parse(localStorage.getItem("netHist") || "{}"); return h && typeof h === "object" ? h : {}; } catch (e) { return {}; } };
  function histAdd(m, r) {
    const h = histGet(), k = dayKey();
    (h[k] = h[k] || []).push([Date.now(), Math.round(m * 10) / 10, r != null ? Math.round(r) : null]);
    if (h[k].length > 120) h[k] = h[k].slice(-120);
    Object.keys(h).sort().slice(0, -7).forEach((x) => delete h[x]);
    try { localStorage.setItem("netHist", JSON.stringify(h)); } catch (e) {}
  }
  let wasDown = false;
  function noteDown(down) {
    if (down && !wasDown) { try { const o = JSON.parse(localStorage.getItem("netDown") || "{}"); const k = dayKey(); o[k] = (o[k] || 0) + 1; Object.keys(o).sort().slice(0, -7).forEach((x) => delete o[x]); localStorage.setItem("netDown", JSON.stringify(o)); } catch (e) {} }
    wasDown = down;
  }

  /* ---- 마우스를 올리면 살짝 뜨는 '인터넷 상태' 창 (방문자 창과 같은 모양) ---- */
  const lv = (m, r) => (m != null && m < 1) || (r != null && r > 1500) ? "bad" : (m != null && m < 5) || (r != null && r > 600) ? "ok" : "good";
  const LV = { good: "좋음", ok: "보통", bad: "느림" };
  const fmtM = (m) => m == null ? "–" : m >= 10 ? Math.round(m) : m.toFixed(1);
  const secs = (mb, m) => { if (!m) return "–"; const t = (mb * 8) / m; return t < 1 ? "1초 안" : t < 60 ? `약 ${Math.round(t)}초` : `약 ${Math.round(t / 60)}분`; };
  function drawPop() {
    const rtt = median(pings);
    const jit = pings.length >= 3 ? Math.round(pings.slice(1).reduce((a, p, i) => a + Math.abs(p - pings[i]), 0) / (pings.length - 1)) : null;
    const down = !navigator.onLine || failCount >= 2;
    const level = down ? "bad" : lv(mbps, rtt);
    const h = histGet(), today = h[dayKey()] || [];
    const ys = Object.keys(h).sort().filter((k) => k !== dayKey()).pop();
    const avg = (a) => a.length ? a.reduce((x, y) => x + y[1], 0) / a.length : null;
    let downN = 0; try { downN = (JSON.parse(localStorage.getItem("netDown") || "{}"))[dayKey()] || 0; } catch (e) {}
    // 오늘 측정 막대 (0시~24시 자리에)
    const W = 300, H = 70, max = Math.max(10, ...today.map((x) => x[1]));
    const d0 = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Baghdad" })); d0.setHours(0, 0, 0, 0);
    const off = Date.now() - new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Baghdad" })).getTime();
    const bars = today.map(([t, m, r], i) => {
      const loc = t - off, x = Math.max(0, Math.min(W - 4, ((loc - d0.getTime()) / 864e5) * W)), hh = Math.max(3, (m / max) * (H - 4));
      return `<g class="ntp-b ${lv(m, r)}" data-i="${i}"><rect class="hit" x="${x - 3}" y="0" width="10" height="${H}"></rect><rect class="bar" x="${x}" y="${H - hh}" width="4" height="${hh}" rx="2"></rect></g>`;
    }).join("");
    const hm = (t) => new Date(t).toLocaleTimeString("ko-KR", { timeZone: "Asia/Baghdad", hour: "2-digit", minute: "2-digit", hour12: false });
    pop.innerHTML = `<div class="vcp-h"><b>인터넷 상태</b><span>이 PC 기준${src ? " · " + src + " 서버로 측정" : ""}</span></div>
      <div class="vcp-kpi"><div><span>다운로드</span><b class="${level}">${down ? "끊김" : fmtM(mbps)}</b><small>Mbps</small></div><div><span>응답</span><b>${rtt != null ? Math.round(rtt) : "–"}</b><small>ms</small></div><div><span>흔들림</span><b>${jit != null ? jit : "–"}</b><small>ms</small></div><div><span>상태</span><b class="${level}">${down ? "끊김" : LV[level]}</b></div></div>
      <div class="vcp-chart"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="오늘 측정한 다운로드 속도">${bars || ""}</svg>
        <div class="vcp-x"><span>0시</span><span class="vcp-tip">${today.length ? `오늘 ${today.length}번 측정 · 막대에 마우스를 올려 보세요` : "오늘 측정 기록이 쌓이는 중이에요"}</span><span>24시</span></div></div>
      <div class="ntp-sum"><span>오늘 평균 <b>${fmtM(avg(today))}</b> · 최저 <b>${today.length ? fmtM(Math.min(...today.map((x) => x[1]))) : "–"}</b> · 최고 <b>${today.length ? fmtM(Math.max(...today.map((x) => x[1]))) : "–"}</b> Mbps</span>${ys ? `<span>어제 평균 <b>${fmtM(avg(h[ys]))}</b> Mbps</span>` : ""}<span>오늘 끊김 <b>${downN}</b>회</span></div>
      <div class="vcp-tabs"><div class="vcp-st">지금 속도라면</div>
        <div class="ntp-can">${[["화상회의(줌·팀즈)", !down && (mbps || 0) >= 3 && (rtt || 0) < 400], ["HD 동영상", !down && (mbps || 0) >= 5], ["현장 사진 10MB 올리기·받기", null, secs(10, down ? 0 : mbps)], ["도면 PDF 100MB 받기", null, secs(100, down ? 0 : mbps)]]
          .map(([k, ok, t]) => `<div><span>${k}</span><b class="${t ? "" : ok ? "good" : "bad"}">${t || (ok ? "✓ 원활" : "✕ 끊길 수 있음")}</b></div>`).join("")}</div></div>
      <div class="vcp-f">${lastTest ? hm(lastTest) + " 측정 · " : ""}15분마다 자동 · <b>누르면 지금 다시 측정</b>${testing ? " · ⏳ 측정 중…" : ""}</div>`;
    const tip = pop.querySelector(".vcp-tip");
    pop.querySelectorAll(".ntp-b").forEach((g) => g.addEventListener("mouseenter", () => {
      const [t, m, r] = today[+g.dataset.i]; tip.textContent = `${hm(t)} · ${fmtM(m)} Mbps${r != null ? ` · 응답 ${r}ms` : ""}`; tip.classList.add("on");
    }));
  }
  function popOpen() {
    clearTimeout(popT);
    if (!pop) {
      pop = document.createElement("div"); pop.className = "vc-pop net-pop notranslate"; pop.setAttribute("translate", "no"); pop.setAttribute("role", "tooltip");
      pop.addEventListener("mouseenter", () => clearTimeout(popT));
      pop.addEventListener("mouseleave", popLater);
      document.body.appendChild(pop);
    }
    drawPop();
    const rc = pill.getBoundingClientRect();
    pop.style.top = (rc.bottom + window.scrollY + 8) + "px";
    pop.style.left = Math.max(10, Math.min(window.innerWidth - 350, rc.right + window.scrollX - 340)) + "px";
    requestAnimationFrame(() => pop && pop.classList.add("on"));
  }
  function popClose() { if (!pop) return; const p = pop; pop = null; p.classList.remove("on"); setTimeout(() => p.remove(), 180); }
  function popLater() { clearTimeout(popT); popT = setTimeout(popClose, 220); }
  pill.addEventListener("mouseenter", () => { clearTimeout(popT); popT = setTimeout(popOpen, 120); });
  pill.addEventListener("mouseleave", popLater);
  window.addEventListener("scroll", () => { if (pop) popClose(); }, { passive: true });
  document.addEventListener("click", (e) => { if (pop && !pop.contains(e.target) && !pill.contains(e.target)) popClose(); });
  pill.addEventListener("click", () => { ping(); speedTest(true); });
  window.addEventListener("online", () => { failCount = 0; ping(); speedTest(); });
  window.addEventListener("offline", draw);
  document.addEventListener("visibilitychange", () => { if (!document.hidden && Date.now() - lastTest > TEST_EVERY) speedTest(); });
  setTimeout(() => { ping(); setTimeout(speedTest, 1500); }, 8000);   // 처음 화면이 다 뜬 뒤에 (첫 로딩과 겹치지 않게)
  setInterval(ping, 30 * 1000);
  setInterval(() => { if (Date.now() - lastTest >= TEST_EVERY - 5000) speedTest(); }, 60 * 1000);
  draw();
})();

// ---- 하단 '중대재해 보도' 알림 (sa-news.json · 3시간마다 수집, 최근 72시간 기사만) ----
// 언론 보도 제목·회사명을 그대로 옮겨 보여 준다. 누르면 상황실 안에서 미리보기(기사 앞부분 몇 줄)가 뜨고,
// 원문은 미리보기 아래 작은 링크로만 연다. ✕ 로 닫으면 새 기사가 올 때까지 숨김.
(function saAlertBar() {
  const HOURS = 72;
  const bar = document.createElement("div");
  bar.className = "sa-alert"; bar.hidden = true;
  bar.innerHTML = `<span class="sa-alert-tag">🚨 중대재해 보도</span><a class="sa-alert-item" target="_blank" rel="noopener"></a>
    <span class="sa-alert-count"></span><button type="button" class="sa-alert-all" title="최근 기사 모두 보기">목록</button><button type="button" class="sa-alert-x" title="닫기">✕</button>
    <div class="sa-alert-list" hidden></div>`;
  document.body.appendChild(bar);
  const itemEl = bar.querySelector(".sa-alert-item"), listEl = bar.querySelector(".sa-alert-list");
  let items = [], idx = 0, timer = null;
  const okCo = (c) => c && !/(에서|에게|으로|에|의)$/.test(c) && !/^\d+대$/.test(c);   // '40대' 같은 나이도 회사명 아님   // '당진공장에서' 처럼 잘못 뽑힌 회사명은 숨김
  const ago = (d) => { const h = Math.max(0, Math.round((Date.now() - Date.parse(d)) / 3600000)); return h < 1 ? "방금" : h < 24 ? h + "시간 전" : Math.floor(h / 24) + "일 전"; };
  const row = (n) => `${okCo(n.company) ? `<b class="sa-co">${escapeHtml(n.company)}</b>` : ""}<span class="sa-t">${escapeHtml(n.titleKo || n.title)}</span><small>${escapeHtml(n.source || "")}${n.count > 1 ? ` 외 · 보도 ${n.count}건` : ""} · ${ago(n.date)}</small>`;
  // 미리보기: 저작권 때문에 기사 전체가 아니라 앞부분(문장 단위, 약 350자)만 보여 준다
  const excerpt = (n) => {
    let raw = String(n.bodyKo || n.body || ""), L = raw.split(/\n+/);
    // 첫 줄이 '…'로 끝나는 예고문(사진 설명+앞부분)이면 빼고 본문부터
    if (L.length > 1 && /(\.\.\.|…)\s*$/.test(L[0])) raw = L.slice(1).join(" ");
    let t = raw.replace(/\s+/g, " ").replace(/\[[^\]]{0,30}(기자|사진|=)[^\]]{0,30}\]/g, "").trim();
    if (!t) return "";
    if (t.length > 350) { const cut = t.slice(0, 350), k = Math.max(cut.lastIndexOf("다. "), cut.lastIndexOf(". ")); t = (k > 120 ? cut.slice(0, k + 2) : cut) .trim() + " …"; }
    return t;
  };
  let pv = null, pvI = 0;
  function preview(i) {
    if (!items.length) return;
    pvI = (i + items.length) % items.length; const n = items[pvI], ex = excerpt(n);
    if (!pv) {
      pv = document.createElement("div"); pv.className = "sa-pv-bg";
      pv.addEventListener("click", (e) => { if (e.target === pv || e.target.closest(".sa-pv-x")) closePv(); else if (e.target.closest("[data-pv]")) preview(pvI + Number(e.target.closest("[data-pv]").dataset.pv)); });
      document.addEventListener("keydown", (e) => { if (!pv || pv.hidden) return; if (e.key === "Escape") closePv(); if (e.key === "ArrowRight") preview(pvI + 1); if (e.key === "ArrowLeft") preview(pvI - 1); });
      document.body.appendChild(pv);
    }
    const when = n.date ? new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(n.date)) : "";
    pv.innerHTML = `<div class="sa-pv" role="dialog" aria-modal="true">
      <div class="sa-pv-h"><span class="sa-alert-tag">🚨 중대재해 보도</span><span class="sa-pv-n">${pvI + 1} / ${items.length}</span><button type="button" class="sa-pv-x" aria-label="닫기">✕</button></div>
      ${okCo(n.company) ? `<div class="sa-pv-co">${escapeHtml(n.company)}</div>` : ""}
      <h3 class="sa-pv-t">${escapeHtml(n.titleKo || n.title)}</h3>
      <div class="sa-pv-m">${escapeHtml(n.source || "")}${n.count > 1 ? ` 외 · 같은 사고 보도 ${n.count}건` : ""} · ${escapeHtml(when)} (${ago(n.date)})</div>
      ${ex ? `<p class="sa-pv-b">${escapeHtml(ex)}</p>` : `<p class="sa-pv-b sa-pv-none">이 기사는 본문 미리보기를 가져오지 못했어요. 제목으로 내용을 확인하거나 아래 원문을 열어 보세요.</p>`}
      <div class="sa-pv-f"><button type="button" data-pv="-1" ${items.length > 1 ? "" : "disabled"}>‹ 이전</button><button type="button" data-pv="1" ${items.length > 1 ? "" : "disabled"}>다음 ›</button>
        <span class="sp"></span><a href="${escapeHtml(n.link)}" target="_blank" rel="noopener">원문 보기 ↗</a></div>
      <p class="sa-pv-note">언론 보도 앞부분 미리보기 · 첫 보도는 사실과 다를 수 있으니 고용노동부 발표를 함께 확인하세요</p></div>`;
    pv.hidden = false; clearInterval(timer);
  }
  function closePv() { if (pv) pv.hidden = true; clearInterval(timer); if (items.length > 1) timer = setInterval(() => { idx++; show(); }, 7000); }
  itemEl.addEventListener("click", (e) => { e.preventDefault(); preview(idx % items.length); });
  listEl.addEventListener("click", (e) => { const a = e.target.closest("a[data-i]"); if (!a) return; e.preventDefault(); listEl.hidden = true; preview(Number(a.dataset.i)); });
  function show() {
    const n = items[idx % items.length];
    itemEl.href = n.link; itemEl.title = "눌러서 미리보기"; itemEl.innerHTML = row(n);
    itemEl.classList.remove("in"); void itemEl.offsetWidth; itemEl.classList.add("in");
  }
  async function load() {
    try {
      const r = await fetch("sa-news.json", { cache: "no-store" });
      if (!r.ok) return;
      const d = await r.json();
      const since = Date.now() - HOURS * 3600000;
      // 국내 사고만 보여 준다 (외국 언론 한국어판·국제면·외국 지명 기사는 뺌 — 수집 단계에서도 거르지만 한 번 더)
      const FOREIGN = /\.(vn|cn|jp|tw|hk|ru|kz|uz|mn|id|th|ph|my|sg|in)(\/|$)|laodong|vietnamplus|xinhua|\/(world|international|global|foreign|overseas|inter)\//i;
      const FOREIGN_T = /대만|타이완|TSMC|홍콩|마카오|싱가포르|말레이|인도네시아|캄보디아|라오스|미얀마|방글라데시|파키스탄|네팔|몽골|카자흐|우즈벡|사우디|이라크|이란|이스라엘|튀르키예|터키|이집트|호주|캐나다|멕시코|브라질|칠레|페루|아르헨|남아공|나이지리아|케냐|스페인|이탈리아|네덜란드|폴란드|스웨덴|노르웨이|핀란드|뉴질랜드|외신|뚜옌꽝|하노이|호찌민|호치민|다낭|베이징|상하이|광둥|도쿄|오사카|해외|중국|미국|일본|베트남|태국|필리핀|인도|영국|프랑스|독일|러시아/;
      items = (d.items || []).filter((n) => n.date && Date.parse(n.date) >= since && !FOREIGN.test(n.link || "") && !FOREIGN_T.test(n.titleKo || n.title || "")).slice(0, 12);
    } catch (e) { items = []; }
    const newest = items[0] ? items[0].link : "";
    let closed = ""; try { closed = sessionStorage.getItem("saAlertClosed") || ""; } catch (e) {}
    if (!items.length || closed === newest) { bar.hidden = true; clearInterval(timer); return; }
    bar.hidden = false;
    bar.querySelector(".sa-alert-count").textContent = items.length > 1 ? `최근 3일 ${items.length}건` : "";
    listEl.innerHTML = items.map((n, i) => `<a href="${escapeHtml(n.link)}" data-i="${i}">${row(n)}${n.body || n.bodyKo ? '<em class="sa-has">미리보기</em>' : ""}</a>`).join("") +
      `<p>누르면 상황실 안에서 기사 앞부분을 미리 볼 수 있어요 · 첫 보도는 사실과 다를 수 있으니 고용노동부 발표를 함께 확인하세요</p>`;
    idx = 0; show();
    clearInterval(timer); if (items.length > 1) timer = setInterval(() => { idx++; show(); }, 7000);
  }
  bar.querySelector(".sa-alert-x").onclick = () => { try { sessionStorage.setItem("saAlertClosed", items[0] ? items[0].link : ""); } catch (e) {} bar.hidden = true; clearInterval(timer); };
  bar.querySelector(".sa-alert-all").onclick = () => { listEl.hidden = !listEl.hidden; };
  document.addEventListener("click", (e) => { if (!bar.contains(e.target)) listEl.hidden = true; });
  setTimeout(load, 4000);
  setInterval(load, 30 * 60 * 1000);
  window.hseSaAlertTest = (list) => { items = list; bar.hidden = false; listEl.innerHTML = list.map((n, i) => `<a href="#" data-i="${i}">${row(n)}</a>`).join(""); bar.querySelector(".sa-alert-count").textContent = `최근 3일 ${list.length}건`; idx = 0; show(); };
})();


/* ==========================================================
   방문자 카운터 (싸이월드 미니홈피식 TODAY | TOTAL)
   - Apps Script action=visit (h=1 이면 1 올림). 기기마다 바그다드 날짜로 하루 한 번만 올린다
   - 개인 정보는 보내지 않는다. 서버가 아직 준비 안 됐으면 조용히 숨긴다
   ========================================================== */
(function visitCounter() {
  const box = document.getElementById("visitCounter");
  if (!box) return;
  const elT = document.getElementById("vcToday"), elA = document.getElementById("vcTotal");
  const elN = document.getElementById("vcNow"), nowWrap = document.getElementById("vcNowWrap");
  // 지금 접속자용 무작위 기기 번호 (개인 정보 아님)
  let sid = "";
  try { sid = localStorage.getItem("vcSid") || ""; } catch (e) {}
  if (!sid) { sid = Math.random().toString(36).slice(2, 12); try { localStorage.setItem("vcSid", sid); } catch (e) {} }
  const dayNow = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Baghdad" }).format(new Date());
  const getDay = () => { try { return localStorage.getItem("vcDay") || ""; } catch (e) { return ""; } };
  const setDay = (d) => { try { localStorage.setItem("vcDay", d); } catch (e) {} };
  let last = null, lastErr = "", busy = false, retryT = 0;
  let lastR = null;
  // 이 기기가 휴대폰·태블릿인지 (NOW 를 컴퓨터/모바일로 나눠 세는 데만 씀)
  const isMobileDev = /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));
  // 검색 로봇·자동 점검 브라우저는 방문자로 세지 않는다 (열 때마다 새 기기로 보여 숫자가 부풀려짐)
  const UA = navigator.userAgent || "";
  const isBot = navigator.webdriver === true || /bot|crawl|spider|slurp|preview|headless|lighthouse|inspectiontool|facebookexternalhit|bingpreview|google-|mediapartners|phantom|python|curl|wget/i.test(UA);
  // 어떤 종류의 브라우저에서 세어졌는지 (개인 정보 아님, 중복 원인 확인용)
  const uaKind = /KAKAOTALK/i.test(UA) ? "kakao" : /NAVER\(|Whale/i.test(UA) ? "naver" : /Edg\//.test(UA) ? "edge" : /SamsungBrowser/.test(UA) ? "samsung" : /CriOS|Chrome\//.test(UA) ? "chrome" : /Firefox|FxiOS/.test(UA) ? "firefox" : /Safari/.test(UA) ? "safari" : "etc";
  const isApp = (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true;
  box.addEventListener("click", () => { if (lastErr && last === null) alert("방문자 카운터 연결 상태\n\n" + lastErr); else vcPopToggle(); });

  /* ---- 탭 기록: 기기마다 하루 한 번, 처음 연 탭 이름(view-…)만 모아 두었다가 다음 신호 때 같이 보낸다 ---- */
  const tvGet = () => { try { const o = JSON.parse(localStorage.getItem("vcTv") || "null"); if (o && o.day === dayNow()) return o; } catch (e) {} return { day: dayNow(), sent: [], pend: [] }; };
  const tvSet = (o) => { try { localStorage.setItem("vcTv", JSON.stringify(o)); } catch (e) {} };
  const tvMark = (id) => {
    if (!/^view-[a-z0-9-]{1,40}$/.test(id || "")) return;
    const o = tvGet(); if (o.sent.includes(id) || o.pend.includes(id)) return;
    o.pend.push(id); tvSet(o);
  };
  function tvPend() { return tvGet().pend.slice(0, 40); }
  function tvDone(list) { if (!list.length) return; const o = tvGet(); o.pend = o.pend.filter((x) => !list.includes(x)); o.sent = o.sent.concat(list); tvSet(o); }
  document.addEventListener("click", (e) => { const b = e.target.closest && e.target.closest(".tab-btn[data-view]"); if (b) tvMark(b.dataset.view); }, true);
  setTimeout(() => { const v = document.querySelector(".view.active"); if (v) tvMark(v.id); }, 2500);

  /* ---- 마우스를 올리면 살짝 뜨는 '방문자 추이' 창 ---- */
  let pop = null, popT = 0, stats = null, statsAt = 0, statsBusy = false;
  const fmtN = (n) => Number(n || 0).toLocaleString("en-US");
  const md = (d) => `${Number(d.slice(4, 6))}.${Number(d.slice(6, 8))}`;
  const wd = (d) => "일월화수목금토"[new Date(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6, 8)).getDay()];
  const tabName = (id) => {
    const b = document.querySelector(`.tab-btn[data-view="${id}"]`);
    if (!b) return id.replace(/^view-/, "");
    const row = b.closest(".sub-row"), g = row && document.querySelector(`.group-btn[data-group="${row.dataset.group}"]`);
    const t = b.textContent.trim(), gt = g ? g.textContent.trim() : "";
    return gt && gt !== t ? `${gt} › ${t}` : t;
  };
  async function loadStats() {
    if (statsBusy || (stats && Date.now() - statsAt < 300000)) return;
    statsBusy = true;
    try {
      const url = await getAppsScriptUrl();
      const r = await (await fetch(url + (url.includes("?") ? "&" : "?") + "action=visit&stat=1&t=" + Date.now())).json();
      stats = r && Array.isArray(r.days) ? r : { old: true };
      statsAt = Date.now();
    } catch (e) { stats = stats || { err: true }; }
    finally { statsBusy = false; if (pop) drawPop(); }
  }
  function drawPop() {
    const r = lastR || {};
    const head = `<div class="vcp-h"><b>방문자 추이</b><span>기기마다 하루 한 번</span></div>`;
    if (!stats || stats.err || stats.old) {
      pop.innerHTML = head + `<div class="vcp-kpi"><div><span>오늘</span><b>${fmtN(r.today)}</b></div><div><span>어제</span><b>${fmtN(r.yesterday)}</b></div><div><span>지금</span><b>${fmtN(r.online)}</b>${typeof r.onlinePc === "number" ? `<small>💻${r.onlinePc} 📱${r.onlineMobile}</small>` : ""}</div><div><span>누적</span><b>${fmtN(r.total)}</b></div></div>
        <p class="vcp-note">${!stats ? "추이 불러오는 중…" : stats.old ? "날짜별 추이는 방문자카운터 서버를 새 버전으로 바꾸면 보여요." : "추이를 불러오지 못했어요."}</p>`;
      return;
    }
    // 카운터를 켠 날(since) 이전의 빈 날은 빼고 최근 30일까지
    const st = String(stats.since || r.since || "");
    let days = stats.days.slice(-30).map((x) => x.slice());
    if (st) { const k = days.filter((x) => x[0] >= st); if (k.length >= 2) days = k; }
    if (r.today != null && days.length) days[days.length - 1][1] = Math.max(days[days.length - 1][1], Number(r.today));   // 서버 캐시(5분)보다 최신 오늘 숫자
    const vals = days.map((x) => x[1]);
    const max = Math.max(1, ...vals);
    const last7 = vals.slice(-8, -1), avg7 = last7.length ? Math.round(last7.reduce((a, b) => a + b, 0) / last7.length) : 0;
    const bi = vals.indexOf(Math.max(...vals));
    const W = 300, H = 86, n = days.length, gap = n > 20 ? 2 : 4, bw = Math.min(28, (W - gap * (n - 1)) / n);
    const bars = days.map(([d, v], i) => {
      const h = v ? Math.max(3, (v / max) * (H - 4)) : 0, x = i * (bw + gap);
      const cls = i === n - 1 ? "t" : wd(d) === "금" ? "f" : "";
      return `<g class="vcp-b ${cls}" data-i="${i}"><rect class="hit" x="${x - gap / 2}" y="0" width="${bw + gap}" height="${H}"></rect>${h ? `<rect class="bar" x="${x}" y="${H - h}" width="${bw}" height="${h}" rx="${Math.min(2, bw / 2)}"></rect>` : `<rect class="zero" x="${x}" y="${H - 1}" width="${bw}" height="1"></rect>`}</g>`;
    }).join("");
    const T = stats.tabs || {}, top = Object.keys(T).sort((a, b) => T[b] - T[a]).slice(0, 5), tmax = top.length ? T[top[0]] : 1;
    const since = String(stats.since || r.since || "").replace(/(\d{4})(\d\d)(\d\d)/, "$1.$2.$3");
    pop.innerHTML = head + `
      <div class="vcp-kpi"><div><span>오늘</span><b class="o">${fmtN(vals[n - 1])}</b></div><div><span>어제</span><b>${fmtN(vals[n - 2])}</b></div><div><span>7일 평균</span><b>${fmtN(avg7)}</b></div><div><span>최고</span><b>${fmtN(vals[bi])}</b><small>${md(days[bi][0])}</small></div></div>
      <div class="vcp-chart"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="최근 ${n}일 날짜별 방문 기기 수">${bars}</svg>
        <div class="vcp-x"><span>${md(days[0][0])}</span><span class="vcp-tip" aria-live="polite">막대에 마우스를 올려 보세요</span><span>오늘</span></div></div>
      <div class="vcp-tabs"><div class="vcp-st">이번 달 많이 본 탭</div>${top.length ? top.map((id) => `<div class="vcp-tr"><span class="nm">${escapeHtml(tabName(id))}</span><span class="bg"><i style="width:${Math.round((T[id] / tmax) * 100)}%"></i></span><b>${fmtN(T[id])}</b></div>`).join("") : `<p class="vcp-note">탭 기록을 모으는 중이에요 (오늘부터 쌓여요)</p>`}</div>
      <div class="vcp-f">지금 접속 ${fmtN(r.online)}${typeof r.onlinePc === "number" ? ` (컴퓨터 ${fmtN(r.onlinePc)} · 모바일 ${fmtN(r.onlineMobile)})` : ""} · 누적 ${fmtN(r.total)}${since ? ` · ${since}부터` : ""}</div>`;
    const tip = pop.querySelector(".vcp-tip");
    pop.querySelectorAll(".vcp-b").forEach((g) => {
      const show = () => { const [d, v] = days[+g.dataset.i]; tip.textContent = `${md(d)} (${wd(d)}) · ${fmtN(v)}대`; tip.classList.add("on"); pop.querySelectorAll(".vcp-b.h").forEach((x) => x.classList.remove("h")); g.classList.add("h"); };
      g.addEventListener("mouseenter", show); g.addEventListener("click", show);
    });
    pop.querySelector("svg").addEventListener("mouseleave", () => { tip.textContent = "막대에 마우스를 올려 보세요"; tip.classList.remove("on"); pop.querySelectorAll(".vcp-b.h").forEach((x) => x.classList.remove("h")); });
  }
  function vcPopOpen() {
    clearTimeout(popT);
    if (!pop) {
      pop = document.createElement("div"); pop.className = "vc-pop notranslate"; pop.setAttribute("translate", "no"); pop.setAttribute("role", "tooltip");
      pop.addEventListener("mouseenter", () => clearTimeout(popT));
      pop.addEventListener("mouseleave", vcPopLater);
      document.body.appendChild(pop);
    }
    drawPop();
    const rc = box.getBoundingClientRect();
    pop.style.top = (rc.bottom + window.scrollY + 8) + "px";
    pop.style.left = Math.max(10, Math.min(window.innerWidth - 350, rc.left + window.scrollX)) + "px";
    requestAnimationFrame(() => pop && pop.classList.add("on"));
    loadStats();
  }
  function vcPopClose() { if (!pop) return; const p = pop; pop = null; p.classList.remove("on"); setTimeout(() => p.remove(), 180); }
  function vcPopLater() { clearTimeout(popT); popT = setTimeout(vcPopClose, 220); }
  function vcPopToggle() { if (pop) vcPopClose(); else vcPopOpen(); }
  box.addEventListener("mouseenter", () => { clearTimeout(popT); popT = setTimeout(vcPopOpen, 120); });
  box.addEventListener("mouseleave", vcPopLater);
  document.addEventListener("click", (e) => { if (pop && !pop.contains(e.target) && !box.contains(e.target)) vcPopClose(); });
  window.addEventListener("scroll", () => { if (pop) vcPopClose(); }, { passive: true });
  // 서버 답을 기다리는 동안에도 칸은 항상 보이게: 지난번 숫자를 먼저 보여 준다 (날짜가 바뀌었으면 TODAY 는 '…')
  const show = (t, a) => { elT.textContent = t; elA.textContent = a; box.hidden = false; };
  try {
    const c = JSON.parse(localStorage.getItem("vcLast") || "null");
    if (c && c.total != null) show(c.day === dayNow() ? Number(c.today).toLocaleString("en-US") : "…", Number(c.total).toLocaleString("en-US"));
    else show("…", "…");
  } catch (e) { show("…", "…"); }
  box.style.opacity = ".7";
  async function tick() {
    if (busy) return;
    busy = true;
    const ctl = new AbortController();
    const to = setTimeout(() => ctl.abort(), 20000);   // 구글이 느리면 20초에서 끊고 곧 다시 시도
    try {
      const url = await getAppsScriptUrl();
      if (!url) { showErr("Apps Script 주소를 못 읽음 (work-zones.json)"); return; }
      const d = dayNow(), hit = !isBot && getDay() !== d;
      const tvSend = tvPend();
      const res = await fetch(url + (url.includes("?") ? "&" : "?") + "action=visit&h=" + (hit ? 1 : 0) + "&vid=" + sid + "&dv=" + (isMobileDev ? "m" : "p") + (hit ? "&ua=" + uaKind + (isApp ? "-app" : "") : "") + (tvSend.length ? "&tv=" + tvSend.join(".") : "") + "&t=" + Date.now(), { signal: ctl.signal });
      const txt = await res.text();
      let r = null;
      try { r = JSON.parse(txt); } catch (e) {
        const plain = txt.replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/gi, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
        showErr("JSON 아님 (HTTP " + res.status + "): " + plain.slice(0, 160)); return;
      }
      if (!r || !r.ok) { showErr("서버 응답: " + ((r && r.error) || "알 수 없음")); return; }
      if (hit) setDay(d);
      tvDone(tvSend);
      lastR = r;
      elT.textContent = r.today != null ? Number(r.today).toLocaleString("en-US") : "–";
      elA.textContent = r.total != null ? Number(r.total).toLocaleString("en-US") : "–";
      if (typeof r.online === "number" && r.online > 0) {
        elN.textContent = r.online; nowWrap.hidden = false;
        // 새 서버면 컴퓨터/모바일 나눠서: NOW 3 💻2 📱1
        const sp = document.getElementById("vcNowSplit");
        if (sp) { const has = typeof r.onlinePc === "number"; sp.hidden = !has; if (has) sp.innerHTML = `<i>💻</i>${r.onlinePc}<i>📱</i>${r.onlineMobile}`; }
      } else nowWrap.hidden = true;
      box.removeAttribute("title");
      if (last !== null && r.today > last) { elT.classList.remove("bump"); void elT.offsetWidth; elT.classList.add("bump"); }
      last = r.today; lastErr = "";
      vcGift(r, hit, sid);
      try { localStorage.setItem("vcLast", JSON.stringify({ day: d, today: r.today, total: r.total })); } catch (e) {}
      box.style.opacity = "";
      box.hidden = false;
    } catch (e) { showErr(e.name === "AbortError" ? "응답이 20초 넘게 없음 (구글 서버 지연)" : "연결 실패: " + e.message); }
    finally { clearTimeout(to); busy = false; }
  }
  // 🎁 100번째 · 1,000번째 방문자 선물: 안내 한 줄 + 당첨되면 축하 창 (캡처해서 HSE팀에 보내기)
  function vcGift(r, hit, vid) {
    const G = Array.isArray(r.gifts) && r.gifts.length ? r.gifts : [100, 1000];
    const line = document.getElementById("vcGift"), left = document.getElementById("vcGiftLeft");
    const next = G.find((n) => n > r.total);
    if (line) {
      line.hidden = !next && !r.you;
      if (left) left.textContent = next ? ` · 다음 행운 번호까지 ${(next - r.total).toLocaleString("en-US")}명` : "";
    }
    // 당첨 판정: 새 서버는 '몇 번째'(you)를 알려 주고, 예전 서버면 방금 올린 TOTAL 로 판단
    const n = r.you != null ? Number(r.you) : (hit ? Number(r.total) : 0);
    if (!hit || !G.includes(n)) return;
    try { if (localStorage.getItem("vcWin_" + n)) return; localStorage.setItem("vcWin_" + n, "1"); } catch (e) {}
    const at = new Date().toLocaleString("ko-KR", { timeZone: "Asia/Baghdad", hour12: false });
    const bg = document.createElement("div");
    bg.className = "vc-win-bg";
    bg.innerHTML = `<div class="vc-win" role="dialog" aria-label="방문자 선물 당첨">
      <div class="vc-win-burst">🎉</div>
      <div class="vc-win-n">${n.toLocaleString("en-US")}<small>번째</small></div>
      <h2>축하합니다! 행운의 방문자입니다</h2>
      <p>비스마야 안전보건환경 상황실의 <b>${n.toLocaleString("en-US")}번째</b> 방문자가 되셨어요.<br>이 화면을 <b>캡처</b>해서 <b>HSE팀</b>에 보내 주시면 작은 선물을 드립니다 🎁</p>
      <div class="vc-win-code">당첨 확인번호 <b>#${n}-${String(vid || "").slice(0, 6).toUpperCase()}</b><br><span>${at} (바그다드)</span></div>
      <button type="button">확인했어요</button>
    </div>`;
    bg.querySelector("button").onclick = () => bg.remove();
    document.body.appendChild(bg);
    for (let i = 0; i < 40; i++) {
      const c = document.createElement("i"); c.className = "vc-conf";
      c.style.left = Math.random() * 100 + "vw"; c.style.background = ["#f2a93b", "#35d0c0", "#ff6b6b", "#7aa7ff", "#ffd84d"][i % 5];
      c.style.animationDelay = Math.random() * 1.2 + "s"; c.style.animationDuration = 2.4 + Math.random() * 1.6 + "s";
      bg.appendChild(c);
    }
  }
  window.hseGiftTest = (n) => vcGift({ total: n, you: n, gifts: [100, 1000] }, true, sid);
  // 아직 서버 준비 전이면 흐리게 '–' 로 두고, 마우스를 올리면 이유가 보이게 한다
  function showErr(msg) {
    console.warn("[방문자 카운터]", msg);
    lastErr = new Date().toLocaleTimeString("ko-KR") + " · " + msg;
    // 실패하면 1분 뒤 한 번 더 (평소 주기 90초보다 먼저 회복되게)
    clearTimeout(retryT); retryT = setTimeout(tick, 60 * 1000);
    if (last !== null) return;           // 한 번이라도 숫자가 떴으면 그대로 둔다
    if (elT.textContent === "…") elT.textContent = "–";
    if (elA.textContent === "…") elA.textContent = "–";
    box.title = "방문자 카운터 연결 중 · " + msg + " (누르면 자세히)";
    box.style.opacity = ".55";
    box.hidden = false;
  }
  tick();
  // 90초마다 신호 (화면이 가려져 있으면 쉬었다가 다시 보일 때 바로 한 번)
  setInterval(() => { if (!document.hidden) tick(); }, 120 * 1000);   // 2분마다 (접속 중 판정은 4분)
  document.addEventListener("visibilitychange", () => { if (!document.hidden) tick(); });
  window.hseVisitTest = (t, a, n) => { elT.textContent = t; elA.textContent = a; if (n) { elN.textContent = n; nowWrap.hidden = false; } box.hidden = false; elT.classList.add("bump"); };
})();


/* ==========================================================
   휴대폰 전용 화면(m/)과 오가기
   - 휴대폰에서 'PC 화면으로 보기'를 골라 여기 온 경우: 왼쪽 위에 '📱 모바일 화면' 버튼
   - 주소 끝이 #suggest 이면 '개선 건의·제안' 탭을 바로 연다 (모바일 화면의 건의 버튼)
   ========================================================== */
(function mobileBridge() {
  let pcPinned = false;
  try { pcPinned = localStorage.getItem("hsePC") === "1"; } catch (e) {}
  const small = window.matchMedia && matchMedia("(max-width: 760px)").matches;
  if (pcPinned && small) {
    const a = document.createElement("a");
    a.href = "m/"; a.textContent = "📱 모바일 화면";
    a.style.cssText = "position:fixed;top:10px;right:10px;z-index:2000;background:#35d0c0;color:#06231f;font-weight:800;font-size:12px;padding:6px 10px;border-radius:999px;text-decoration:none;box-shadow:0 4px 14px rgba(0,0,0,.4)";
    a.addEventListener("click", () => { try { localStorage.removeItem("hsePC"); } catch (e) {} });
    document.body.appendChild(a);
  }
  if (location.hash === "#suggest") setTimeout(() => { const b = document.querySelector('[data-view="view-suggest"]'); if (b) b.click(); }, 800);
})();


/* 날짜 칸: 연도가 6자리까지 들어가는 문제 → 범위(max)를 정해 두면 연도 4자리를 치면 자동으로 월로 넘어간다
   나중에 만들어지는 날짜 칸(작업 추가 창 등)에도 자동으로 붙인다 */
(function dateYear4() {
  const fix = (root) => (root.querySelectorAll ? root.querySelectorAll('input[type="date"]') : []).forEach((el) => {
    if (!el.max) el.max = "2099-12-31";
    if (!el.min) el.min = "2000-01-01";
  });
  fix(document);
  new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => { if (n.nodeType === 1) { if (n.matches && n.matches('input[type="date"]')) fix(n.parentNode || n); else fix(n); } }))).observe(document.body, { childList: true, subtree: true });
})();


/* 작업구역 저장 속도 진단: 주소 끝에 ?wzdiag=1 → 최근 저장·읽기 걸린 시간 표 (원인 찾기용) */
(function wzDiagPanel() {
  if (!/[?&]wzdiag=1/.test(location.search)) return;
  let L = []; try { L = JSON.parse(localStorage.getItem("wzDiag") || "[]"); } catch (e) {}
  const d = document.createElement("div"); d.className = "wz-diag";
  d.innerHTML = `<b>작업구역 저장 기록 (최근 ${L.length}건)</b> <button type="button">닫기</button><table><tr><th>시각</th><th>종류</th><th>전체(ms)</th><th>서버(ms)</th><th>오류</th></tr>${L.slice().reverse().map((x) => `<tr><td>${x.t}</td><td>${x.op}</td><td>${x.ms}</td><td>${x.s}</td><td>${wzEscapeHtml(x.e || "")}</td></tr>`).join("")}</table>`;
  d.querySelector("button").onclick = () => d.remove();
  document.body.appendChild(d);
})();


/* 📌 바탕화면 아이콘 만들기 (버튼 하나로) — 앱 설치가 아니라 평소처럼 브라우저 탭으로 열리는 '바로가기'
   - 버튼: 브라우저 기능으로 바로가기 만드는 법을 짧게 안내 (크롬: 무재해 아이콘으로 생성 · 엣지: 자물쇠 끌어다 놓기)
   - 처음 온 PC에는 한 번만 작은 말풍선으로 권함 (바로가기로 들어온 PC나 '괜찮아요'를 누른 PC는 다시 안 띄움) */
(function deskShortcut() {
  const btn = document.getElementById("deskInstall");
  if (!btn) return;
  const ls = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
  if (/[?&]from=desk\b/.test(location.search)) ls.set("deskDone", "1");          // 바탕화면 바로가기로 들어옴
  if (/Android|iPhone|iPad/i.test(navigator.userAgent)) { btn.hidden = true; return; }
  if (ls.get("deskDone")) btn.classList.add("done");
  // 브라우저 자체 기능으로 만드는 법만 안내 (파일 내려받기 없음)
  function guide() {
    document.querySelectorAll(".desk-bg").forEach((x) => x.remove());
    const edge = /Edg\//.test(navigator.userAgent);
    const chrome = `<div class="desk-step"><b>크롬</b> 오른쪽 위 <b>⋮ → 저장 및 공유 → 바로가기 만들기…</b><br>→ 이름을 "안전보건환경 상황실"로 → <b>'창으로 열기'는 체크하지 말고</b> → <b>만들기</b><br><small>무재해 아이콘으로 바로 생기고, 평소 크롬 창(주소창·즐겨찾기 그대로)으로 열립니다</small></div>`;
    const edgeHow = `<div class="desk-step"><b>엣지</b> 주소창 왼쪽의 <b>🔒 자물쇠 모양</b>을 마우스로 잡고 <b>바탕화면으로 끌어다 놓기</b><br><small>평소 엣지 창으로 열립니다 · 이름은 오른쪽 클릭 → 이름 바꾸기</small>
      <div class="desk-ico"><b>무재해 아이콘으로 바꾸기</b> (윈도우는 아이콘 파일이 PC 안에 있어야 바꿀 수 있어요)<br>
      ① <a href="assets/icon/favicon.ico" download="Bismayah-HSE.ico">무재해 아이콘 파일 받기</a> → 받은 파일을 <b>문서</b> 폴더로 옮겨 두기 (다운로드 폴더를 비우면 아이콘이 사라져요)<br>
      ② 바탕화면 바로가기 <b>오른쪽 클릭 → 속성 → 웹 문서 탭 → 아이콘 변경 → 찾아보기</b> → 옮겨 둔 파일 선택 → 확인 → 확인</div></div>`;
    const bg = document.createElement("div"); bg.className = "desk-bg";
    bg.innerHTML = `<div class="desk-box" role="dialog" aria-label="바탕화면 바로가기 만들기">
      <div class="desk-h"><img src="assets/icon/icon-192.png" alt=""><div><b>바탕화면에 상황실 바로가기 만들기</b><span>아이콘을 누르면 평소처럼 인터넷 창으로 상황실이 열려요</span></div></div>
      ${edge ? edgeHow + chrome.replace('class="desk-step"', 'class="desk-step desk-alt"') : chrome + edgeHow.replace('class="desk-step"', 'class="desk-step desk-alt"')}
      <div class="desk-act"><button type="button" class="desk-ok">✓ 만들었어요</button><button type="button" class="desk-x">다음에</button></div>
    </div>`;
    bg.addEventListener("click", (e) => { if (e.target === bg || e.target.closest(".desk-x")) bg.remove(); });
    bg.querySelector(".desk-ok").onclick = () => { ls.set("deskDone", "1"); btn.classList.add("done"); bg.remove(); };
    document.body.appendChild(bg);
  }
  btn.addEventListener("click", () => { hideTip(); guide(); });

  // 처음 온 PC에 한 번만: 버튼 아래 작은 말풍선
  let tip = null;
  function hideTip() { if (tip) { tip.remove(); tip = null; } }
  if (!ls.get("deskDone") && !ls.get("deskTipNo")) {
    let tries = 0;
    const showTip = () => {
      if (ls.get("deskDone")) return;
      // 인트로가 도는 중이면 끝난 뒤 10초쯤 지나서 띄운다
      if (document.querySelector(".hse-intro") || document.documentElement.classList.contains("intro-pending")) { setTimeout(showTip, 10000); return; }
      // 다른 안내 창이 떠 있거나 버튼이 안 보이는 순간이면 조금 뒤에 다시 (최대 4번)
      const anchor = document.getElementById("setBtn") || btn;
      if (document.querySelector(".desk-bg, .vc-win-bg, .guide-pop, .guide-overlay") || anchor.offsetParent === null || anchor.getBoundingClientRect().width === 0) { if (++tries < 4) setTimeout(showTip, 12000); return; }
      tip = document.createElement("div"); tip.className = "desk-tip";
      tip.innerHTML = `<b>📌 바탕화면에 상황실 아이콘을 만들어 두세요</b><span>무재해 아이콘 한 번이면 매일 바로 열려요</span><div><button type="button" class="ok">만들기</button><button type="button" class="no">괜찮아요</button></div>`;
      document.body.appendChild(tip);
      const r = anchor.getBoundingClientRect();
      tip.style.top = (r.bottom + window.scrollY + 10) + "px";
      tip.style.left = Math.max(12, Math.min(window.innerWidth - 300, r.left + r.width / 2 - 150)) + "px";
      tip.querySelector(".ok").onclick = () => { hideTip(); guide(); };
      tip.querySelector(".no").onclick = () => { ls.set("deskTipNo", "1"); hideTip(); };
      setTimeout(hideTip, 20000);   // 20초 지나면 조용히 사라짐 (다음 접속 때 다시 한 번)
    };
    setTimeout(showTip, 15000);
  }
})();


/* 예전에 '앱으로 설치'해서 주소창 없는 창으로 열린 경우: 일반 인터넷 창으로 여는 버튼과 앱 지우는 법 안내 */
(function appModeNotice() {
  const app = window.matchMedia("(display-mode: standalone)").matches || window.matchMedia("(display-mode: minimal-ui)").matches || window.navigator.standalone === true;
  if (!app) return;
  const edge = /Edg\//.test(navigator.userAgent);
  const bar = document.createElement("div"); bar.className = "appmode-bar";
  bar.innerHTML = `<span>지금은 <b>앱 창</b>(주소창·즐겨찾기 없음)으로 열려 있어요.</span>
    <a href="${location.origin + location.pathname}?pc=1&from=desk" target="_blank" rel="noopener">🌐 일반 인터넷 창으로 열기</a>
    <button type="button" class="how">앱 지우는 법</button><button type="button" class="x" aria-label="닫기">✕</button>`;
  bar.querySelector(".x").onclick = () => bar.remove();
  bar.querySelector(".how").onclick = () => alert(edge
    ? "이 창 오른쪽 위 ⋯ → '앱 설정' 또는 '제거' (또는 주소창에 edge://apps 입력 → 상황실 ⋯ → 제거)\n\n지운 뒤에는 상황실의 '📌 바탕화면 바로가기' 버튼으로 일반 바로가기를 만드세요."
    : "이 창 오른쪽 위 ⋮ → '…제거' (또는 크롬 주소창에 chrome://apps 입력 → 상황실 오른쪽 클릭 → Chrome에서 삭제)\n\n지운 뒤에는 상황실의 '📌 바탕화면 바로가기' 버튼으로 일반 바로가기를 만드세요.");
  document.body.prepend(bar);
})();

/* ==========================================================
   1:1 실시간 상담 (방문자 ↔ HSE 담당자) — Apps Script action=talk · '상담' 시트
   - 방문자: 오른쪽 아래 '💬 1:1 상담' → 질문을 보내면 담당자 화면에 바로 알림
   - 담당자: 같은 상황실에서 암호를 한 번 넣으면 '받은 상담' 목록이 뜨고 소리·제목줄로 알림
   - 상담창이 열려 있을 때만 3초마다 새 글 확인 (닫혀 있으면 30초마다 답장 여부만)
   ========================================================== */
(function talkWidget() {
  const LS = { get: (k) => { try { return localStorage.getItem(k) || ""; } catch (e) { return ""; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
  let room = LS.get("talkRoom");
  if (!room) { room = "r" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); LS.set("talkRoom", room); }
  let adminPass = LS.get("talkPass");
  const enc = (o) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replace(/\+/g, "-").replace(/\//g, "_");
  async function call(op, d) {
    const url = await getAppsScriptUrl();
    if (!url) throw new Error("서버 주소 없음");
    const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 15000);
    try {
      const r = await fetch(url + (url.includes("?") ? "&" : "?") + "action=talk&op=" + op + "&p=" + encodeURIComponent(enc(Object.assign({ op, room }, d || {}))) + "&t=" + Date.now(), { signal: ctl.signal });
      const j = await r.json();
      if (!j.ok) throw new Error(j.error || "실패");
      return j;
    } finally { clearTimeout(tm); }
  }
  const esc = (v) => String(v == null ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const hm = (t) => new Date(t).toLocaleTimeString("ko-KR", { timeZone: "Asia/Baghdad", hour: "2-digit", minute: "2-digit", hour12: false });
  const ago = (t) => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? "방금" : m < 60 ? m + "분 전" : m < 1440 ? Math.round(m / 60) + "시간 전" : Math.round(m / 1440) + "일 전"; };
  // 알림 소리 (짧은 두 음)
  function ding() {
    try {
      const A = window.__talkAC || (window.__talkAC = new (window.AudioContext || window.webkitAudioContext)());
      [880, 1320].forEach((f, i) => { const o = A.createOscillator(), g = A.createGain(); o.frequency.value = f; o.type = "sine"; g.gain.setValueAtTime(0.0001, A.currentTime + i * 0.16); g.gain.exponentialRampToValueAtTime(0.18, A.currentTime + i * 0.16 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, A.currentTime + i * 0.16 + 0.25); o.connect(g).connect(A.destination); o.start(A.currentTime + i * 0.16); o.stop(A.currentTime + i * 0.16 + 0.3); });
    } catch (e) {}
  }
  // 제목줄 깜빡임 (다른 창을 보고 있을 때)
  let titleT = 0; const baseTitle = document.title;
  function flashTitle(msg) { clearInterval(titleT); let on = false; titleT = setInterval(() => { document.title = (on = !on) ? msg : baseTitle; }, 1000); }
  const stopTitle = () => { clearInterval(titleT); document.title = baseTitle; };
  window.addEventListener("focus", stopTitle); document.addEventListener("visibilitychange", () => { if (!document.hidden) stopTitle(); });

  const root = document.createElement("div");
  root.className = "talk notranslate"; root.setAttribute("translate", "no");
  root.innerHTML = `
    <button type="button" class="talk-fab" aria-label="1:1 상담 열기"><span class="talk-ic">💬</span><span class="talk-lb">1:1 상담</span><b class="talk-badge" hidden></b></button>
    <section class="talk-panel" role="dialog" aria-label="1:1 상담" hidden>
      <header class="talk-h"><div><b>HSE 1:1 상담</b><span class="talk-st">확인 중…</span></div>
        <div class="talk-hbtn"><button type="button" class="talk-mode" title="담당자 화면">🛡</button><button type="button" class="talk-x" aria-label="닫기">✕</button></div></header>
      <div class="talk-user">
        <div class="talk-log" aria-live="polite"><div class="talk-hello">안녕하세요, 비스마야 HSE팀입니다 👷<br>안전·보건·환경 관련해서 궁금한 점이나 현장에서 본 위험을 편하게 남겨 주세요. 담당자가 확인하는 대로 이 창에 답을 드려요.<small>창을 닫아도 대화는 이 PC(브라우저)에 이어집니다 · 개인 건강정보는 꼭 필요한 만큼만 적어 주세요</small></div></div>
        <div class="talk-name"><input type="text" class="talk-nm" maxlength="30" placeholder="이름·소속 (선택, 예: 공사팀 김OO)"></div>
        <form class="talk-in"><textarea rows="1" maxlength="600" placeholder="메시지 입력 (Enter 보내기)"></textarea><button type="submit" aria-label="보내기">➤</button></form>
      </div>
      <div class="talk-admin" hidden>
        <div class="talk-rooms"></div>
        <div class="talk-conv"><div class="talk-conv-h">왼쪽에서 상담을 고르세요</div><div class="talk-log talk-alog"></div>
          <form class="talk-in talk-ain" hidden><textarea rows="1" maxlength="600" placeholder="답장 입력 (Enter 보내기)"></textarea><button type="submit" aria-label="답장 보내기">➤</button></form></div>
      </div>
    </section>`;
  document.body.appendChild(root);
  const $ = (s) => root.querySelector(s);
  const fab = $(".talk-fab"), panel = $(".talk-panel"), badge = $(".talk-badge"), st = $(".talk-st");
  const ulog = $(".talk-user .talk-log"), uin = $(".talk-user .talk-in"), nm = $(".talk-nm");
  nm.value = LS.get("talkName");
  let open = false, admin = false, since = 0, lastSeenAdmin = Number(LS.get("talkSeenA") || 0), unread = 0;
  const bubble = (m, mine) => `<div class="talk-msg ${mine ? "me" : "you"}"><div class="talk-b">${esc(m.text).replace(/\n/g, "<br>")}</div><small>${mine ? "" : esc(m.who === "a" ? "HSE 담당자" : (m.name || "방문자")) + " · "}${hm(m.at)}</small></div>`;
  function setBadge(n) { unread = n; badge.hidden = !n; badge.textContent = n > 9 ? "9+" : n; fab.classList.toggle("ping", n > 0); }

  /* ---- 방문자 ---- */
  let polling = 0, gotAny = false;
  async function upoll(first) {
    try {
      const j = await call("poll", { since });
      st.textContent = j.online ? "🟢 담당자 접속 중 · 바로 답해 드려요" : "⚪ 담당자 부재 · 남겨 주시면 확인 후 답해요";
      st.className = "talk-st " + (j.online ? "on" : "");
      if (j.msgs && j.msgs.length) {
        j.msgs.forEach((m) => { if (!ulog.querySelector(`[data-id="${m.id}"]`)) ulog.insertAdjacentHTML("beforeend", bubble(m, m.who === "u").replace('class="talk-msg', `data-id="${m.id}" class="talk-msg`)); });
        since = Math.max(since, ...j.msgs.map((m) => m.id));
        ulog.scrollTop = ulog.scrollHeight;
        const newA = j.msgs.filter((m) => m.who === "a" && m.id > lastSeenAdmin);
        if (newA.length) {
          if (open && !admin) { lastSeenAdmin = Math.max(...newA.map((m) => m.id)); LS.set("talkSeenA", lastSeenAdmin); }
          else { setBadge(unread + newA.length); ding(); if (document.hidden) flashTitle("💬 HSE 답장이 왔어요"); }
        }
        gotAny = true;
      }
      LS.set("talkHas", gotAny ? "1" : LS.get("talkHas"));
    } catch (e) { if (open && !admin) st.textContent = "연결 확인 중… (" + e.message + ")"; }
  }
  function schedule() {
    clearTimeout(polling);
    const ms = admin ? 0 : open ? 3000 : (LS.get("talkHas") ? 60000 : 0);
    if (ms) polling = setTimeout(async () => { if (!document.hidden || !open) await upoll(); schedule(); }, ms);
  }
  uin.addEventListener("submit", async (e) => {
    e.preventDefault();
    const ta = uin.querySelector("textarea"), text = ta.value.trim();
    if (!text) return;
    LS.set("talkName", nm.value.trim());
    ta.value = ""; ta.style.height = "";
    const tmp = { id: "t" + Date.now(), who: "u", text, at: Date.now() };
    ulog.insertAdjacentHTML("beforeend", bubble(tmp, true).replace('class="talk-msg', `data-tmp="1" class="talk-msg pending`));
    ulog.scrollTop = ulog.scrollHeight;
    try {
      const j = await call("send", { text, name: nm.value.trim(), since });
      ulog.querySelectorAll("[data-tmp]").forEach((x) => x.remove());
      (j.msgs || []).forEach((m) => { if (!ulog.querySelector(`[data-id="${m.id}"]`)) ulog.insertAdjacentHTML("beforeend", bubble(m, m.who === "u").replace('class="talk-msg', `data-id="${m.id}" class="talk-msg`)); });
      since = Math.max(since, ...(j.msgs || []).map((m) => m.id), 0);
      LS.set("talkHas", "1"); gotAny = true;
      ulog.scrollTop = ulog.scrollHeight;
    } catch (err) {
      const p = ulog.querySelector("[data-tmp]"); if (p) { p.classList.add("fail"); p.querySelector("small").textContent = "보내지 못했어요 — " + err.message; }
      ta.value = text;
    }
  });

  /* ---- 담당자 ---- */
  const rlist = $(".talk-rooms"), alog = $(".talk-alog"), ain = $(".talk-ain"), convH = $(".talk-conv-h");
  let curRoom = "", aSince = 0, inboxV = 0, rooms = [], adminT = 0, lastUnread = 0;
  function drawRooms() {
    rlist.innerHTML = rooms.length ? rooms.map((r) => `<button type="button" class="talk-room ${r.room === curRoom ? "on" : ""} ${r.unread ? "new" : ""}" data-r="${esc(r.room)}">
      <b>${esc(r.name || "이름 없음")}</b>${r.unread ? `<em>${r.unread}</em>` : ""}<span>${r.lastWho === "a" ? "↩ " : ""}${esc(r.last || "")}</span><small>${r.lastAt ? ago(r.lastAt) : ""}</small></button>`).join("")
      : `<p class="talk-empty">아직 들어온 상담이 없어요</p>`;
    rlist.querySelectorAll(".talk-room").forEach((b) => b.onclick = () => openRoom(b.dataset.r));
    const n = rooms.reduce((a, r) => a + (r.unread || 0), 0);
    setBadge(n);
    if (n > lastUnread) { ding(); if (document.hidden || !open) flashTitle(`🔔 새 상담 ${n}건`); }
    lastUnread = n;
  }
  async function openRoom(r) {
    curRoom = r; aSince = 0; alog.innerHTML = ""; ain.hidden = false;
    const info = rooms.find((x) => x.room === r) || {};
    convH.innerHTML = `<b>${esc(info.name || "이름 없음")}</b> <small>방 ${esc(r.slice(-5))}</small>`;
    await aRoomPoll();
    drawRooms();
    ain.querySelector("textarea").focus();
  }
  async function aRoomPoll() {
    if (!curRoom) return;
    const j = await call("room", { room: curRoom, since: aSince, pass: adminPass });
    (j.msgs || []).forEach((m) => { if (!alog.querySelector(`[data-id="${m.id}"]`)) alog.insertAdjacentHTML("beforeend", bubble(m, m.who === "a").replace('class="talk-msg', `data-id="${m.id}" class="talk-msg`)); });
    if (j.msgs && j.msgs.length) { aSince = Math.max(aSince, ...j.msgs.map((m) => m.id)); alog.scrollTop = alog.scrollHeight; }
    if (j.rooms) { rooms = j.rooms; }
  }
  async function aPoll() {
    try {
      const j = await call("inbox", { since: inboxV, pass: adminPass });
      if (!j.same) { rooms = j.rooms || []; inboxV = j.v; if (open && curRoom) await aRoomPoll(); drawRooms(); }
      st.textContent = "🛡 담당자 화면 · 상담 " + rooms.length + "건"; st.className = "talk-st on";
    } catch (e) {
      if (/암호/.test(e.message)) { admin = false; adminPass = ""; LS.set("talkPass", ""); setMode(); return; }
      st.textContent = "연결 확인 중…";
    }
  }
  function aSchedule() {
    clearTimeout(adminT);
    if (!admin) return;
    adminT = setTimeout(async () => { await aPoll(); aSchedule(); }, open ? 3000 : document.hidden ? 15000 : 6000);
  }
  ain.addEventListener("submit", async (e) => {
    e.preventDefault();
    const ta = ain.querySelector("textarea"), text = ta.value.trim();
    if (!text || !curRoom) return;
    ta.value = ""; ta.style.height = "";
    try {
      const j = await call("reply", { room: curRoom, text, since: aSince, pass: adminPass });
      (j.msgs || []).forEach((m) => { if (!alog.querySelector(`[data-id="${m.id}"]`)) alog.insertAdjacentHTML("beforeend", bubble(m, m.who === "a").replace('class="talk-msg', `data-id="${m.id}" class="talk-msg`)); });
      if (j.msgs && j.msgs.length) aSince = Math.max(aSince, ...j.msgs.map((m) => m.id));
      if (j.rooms) { rooms = j.rooms; drawRooms(); }
      alog.scrollTop = alog.scrollHeight;
    } catch (err) { ta.value = text; alert("답장을 보내지 못했어요: " + err.message); }
  });

  function setMode() {
    root.classList.toggle("is-admin", admin);
    $(".talk-user").hidden = admin; $(".talk-admin").hidden = !admin;
    $(".talk-lb").textContent = admin ? "받은 상담" : "1:1 상담";
    $(".talk-h b").textContent = admin ? "HSE 1:1 상담 · 담당자" : "HSE 1:1 상담";
    $(".talk-mode").title = admin ? "방문자 화면으로" : "담당자 화면 (암호)";
    if (admin) { aPoll(); aSchedule(); } else { clearTimeout(adminT); upoll(true); schedule(); }
  }
  $(".talk-mode").onclick = async () => {
    if (admin) { admin = false; setMode(); return; }
    const pw = adminPass || prompt("담당자 암호를 입력하세요");
    if (!pw) return;
    try { await call("check", { pass: pw }); adminPass = pw; LS.set("talkPass", pw); admin = true; setMode(); }
    catch (e) { alert("암호가 맞지 않거나 서버에 상담 기능이 아직 없어요 (" + e.message + ")"); }
  };
  function setOpen(v) {
    open = v; panel.hidden = !v; root.classList.toggle("is-open", v);
    if (v) {
      stopTitle();
      if (!admin) { setBadge(0); upoll(true).then(() => { lastSeenAdmin = Math.max(lastSeenAdmin, since); LS.set("talkSeenA", lastSeenAdmin); }); uin.querySelector("textarea").focus(); }
      else aPoll();
    }
    admin ? aSchedule() : schedule();
  }
  fab.onclick = () => setOpen(true);
  $(".talk-x").onclick = () => setOpen(false);
  // 글 입력칸: 내용만큼 늘어나고 Enter 로 보내기
  root.querySelectorAll(".talk-in textarea").forEach((ta) => {
    ta.addEventListener("input", () => { ta.style.height = "auto"; ta.style.height = Math.min(110, ta.scrollHeight) + "px"; });
    ta.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); ta.form.requestSubmit(); } });
  });
  // 담당자 암호가 이 PC에 저장돼 있으면 처음부터 담당자 모드로 (받은 상담 알림이 바로 오게)
  if (adminPass) { admin = true; setTimeout(setMode, 4000); }
  else if (LS.get("talkHas")) setTimeout(() => { upoll(true); schedule(); }, 5000);
  if (new URLSearchParams(location.search).get("talkadmin") === "1") setTimeout(() => $(".talk-mode").click(), 1500);
})();


/* ==========================================================
   인트로 2: '도시가 지어지는 미니어처' — 사진 없이 코드로 그린다
   빈 사막 땅에 측량선 → 설계 윤곽(청사진 선) → 크레인이 돌며 아파트가 한 층씩 올라가고
   연도가 2012 → 올해로 흐른 뒤, 밤이 되며 창문 불이 켜지고 '오늘도 무재해' (약 14초 · 생략 가능)
   ========================================================== */
function hseCityIntro(el, done, timers) {
  el.classList.add("city-mode");
  const num = (id) => { const n = document.getElementById(id); const v = n ? String(n.textContent).replace(/[^\d,]/g, "") : ""; return v && v !== "0" ? v : ""; };
  const box = document.createElement("div");
  box.className = "ci";
  box.innerHTML = `<canvas></canvas>
    <div class="ci-top"><div class="ci-year">2012</div><div class="ci-sub">착공</div></div>
    <div class="ci-cap"><b></b><span></span></div>
    <div class="ci-final"><small>BISMAYAH NEW CITY PROJECT · HSE SITUATION ROOM</small><b>오늘도 무재해</b><span class="ci-nums"></span><i>비스마야 안전보건환경 상황실</i></div>`;
  el.appendChild(box);
  const cv = box.querySelector("canvas"), ctx = cv.getContext("2d");
  const yearEl = box.querySelector(".ci-year"), subEl = box.querySelector(".ci-sub"), cap = box.querySelector(".ci-cap");
  const DPR = Math.min(2, window.devicePixelRatio || 1);
  let W = 0, H = 0;
  const size = () => { W = innerWidth; H = innerHeight; cv.width = W * DPR; cv.height = H * DPR; cv.style.width = W + "px"; cv.style.height = H + "px"; };
  size(); window.addEventListener("resize", size);
  // ---- 단지 배치 (고정된 난수라 매번 같은 모양) ----
  let seed = 20120530; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const N = 12, ROAD = (i) => i === 4 || i === 8;
  const lots = [], trees = [];
  for (let x = 0; x < N; x++) for (let y = 0; y < N; y++) {
    if (ROAD(x) || ROAD(y)) continue;
    const r = rnd();
    if (r < 0.12) { trees.push([x + 0.5, y + 0.5]); continue; }        // 공원·나무
    const floors = 6 + Math.floor(rnd() * 9);                           // 6~14층
    const d = Math.hypot(x - 5.5, y - 5.5);
    lots.push({ x: x + 0.14, y: y + 0.14, w: 0.72, d: 0.72, floors, start: 0.08 + d / 9 * 0.62 + rnd() * 0.12, tone: rnd(),
      lit: Array.from({ length: floors * 6 }, () => rnd()) });
  }
  lots.sort((a, b) => (a.x + a.y) - (b.x + b.y));
  const cranes = [[3.3, 2.6, 0.2], [9.5, 6.4, 2.1], [5.6, 9.5, 4.0], [2.5, 7.4, 1.0]].map(([x, y, a]) => ({ x, y, a, sp: 0.25 + rnd() * 0.25 }));
  const stars = Array.from({ length: 140 }, () => [rnd(), rnd() * 0.55, rnd() * 1.2 + 0.3, rnd() * 6.28]);
  // ---- 투영 (아이소메트릭) ----
  let S = 1, CX = 0, CY = 0;
  const FLOOR = 7;   // 한 층 높이(px, 확대 전)
  const iso = (x, y, z) => [CX + (x - y) * 32 * S, CY + (x + y) * 16 * S - z * S];
  const poly = (pts, fill, stroke, lw) => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1; ctx.stroke(); } };
  const mix = (a, b, f) => a.map((v, i) => Math.round(v + (b[i] - v) * f));
  const rgb = (c, al) => `rgba(${c[0]},${c[1]},${c[2]},${al == null ? 1 : al})`;
  const ease = (t) => t <= 0 ? 0 : t >= 1 ? 1 : 1 - Math.pow(1 - t, 3);
  const CAPS = [[0.02, "2012 · 착공", "사막 위에 첫 측량선을 긋다"], [0.2, "골조 공사", "한 층 한 층, 안전하게"], [0.45, "10만 가구", "하나의 도시가 올라갑니다"],
    [0.7, "오늘", "비스마야 신도시"]];
  const Y0 = 2012, Y1 = new Date().getFullYear();
  const T = 10800, T_FINAL = 3000;
  let t0 = 0, raf = 0, stopped = false, capIdx = -1, finalShown = false;
  function frame(now) {
    if (stopped) return;
    if (!t0) t0 = now;
    const ms = now - t0, p = Math.min(1, ms / T);
    const night = ease((p - 0.72) / 0.22);                 // 끝 무렵 밤이 된다
    const zoom = 1.22 - 0.22 * ease(p / 0.9);
    S = Math.min(W * 0.88 / (N * 64), H * 0.62 / (N * 32 + 90)) * zoom;
    CX = W / 2; CY = H * 0.5 - N * 16 * S + 40 * S * (1 - p * 0.3);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    // 하늘
    const sky1 = mix([22, 44, 66], [5, 9, 22], night), sky2 = mix([196, 150, 102], [16, 24, 52], night);
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, rgb(sky1)); g.addColorStop(1, rgb(sky2));
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    if (night > 0) stars.forEach(([x, y, r, ph]) => { ctx.fillStyle = `rgba(255,255,255,${(night * (0.5 + 0.5 * Math.sin(ms / 500 + ph))).toFixed(3)})`; ctx.fillRect(x * W, y * H, r, r); });
    // 땅
    const sand = mix([214, 180, 128], [52, 46, 44], night);
    poly([iso(0, 0, 0), iso(N, 0, 0), iso(N, N, 0), iso(0, N, 0)], rgb(sand));
    // 도로
    const road = rgb(mix([120, 108, 92], [30, 30, 36], night));
    [4, 8].forEach((k) => { poly([iso(k, 0, 0), iso(k + 1, 0, 0), iso(k + 1, N, 0), iso(k, N, 0)], road); poly([iso(0, k, 0), iso(N, k, 0), iso(N, k + 1, 0), iso(0, k + 1, 0)], road); });
    // 측량선 (처음 1.5초 동안 그려짐)
    const survey = ease(ms / 1500);
    ctx.strokeStyle = `rgba(53,208,192,${(0.55 * (1 - ease((p - 0.35) / 0.2))).toFixed(3)})`; ctx.lineWidth = 1;
    for (let i = 0; i <= N; i++) {
      const L = N * survey;
      let [a, b] = [iso(i, 0, 0), iso(i, L, 0)]; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      [a, b] = [iso(0, i, 0), iso(L, i, 0)]; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    }
    // 가로등 (밤)
    if (night > 0.05) for (let k = 0; k < N; k += 1) [[4.5, k + 0.5], [8.5, k + 0.5], [k + 0.5, 4.5], [k + 0.5, 8.5]].forEach(([x, y]) => {
      const [sx, sy] = iso(x, y, 0); const gr = ctx.createRadialGradient(sx, sy, 0, sx, sy, 14 * S);
      gr.addColorStop(0, `rgba(255,200,120,${(0.55 * night).toFixed(3)})`); gr.addColorStop(1, "rgba(255,200,120,0)"); ctx.fillStyle = gr; ctx.fillRect(sx - 14 * S, sy - 14 * S, 28 * S, 28 * S);
    });
    // 나무
    trees.forEach(([x, y]) => { const [sx, sy] = iso(x, y, 0); const gp = ease((p - 0.5) / 0.2); if (gp <= 0) return; ctx.fillStyle = rgb(mix([74, 132, 84], [24, 46, 36], night)); ctx.beginPath(); ctx.ellipse(sx, sy - 5 * S * gp, 7 * S * gp, 5 * S * gp, 0, 0, 6.283); ctx.fill(); });
    // 건물 (뒤에서 앞으로)
    lots.forEach((b) => {
      const gp = ease((p - b.start) / 0.22);
      const fullH = b.floors * FLOOR, h = fullH * gp;
      const A = [b.x, b.y], B = [b.x + b.w, b.y], C = [b.x + b.w, b.y + b.d], D = [b.x, b.y + b.d];
      // 설계 윤곽 (청사진 선)
      const bp = ease((ms - 600) / 900) * (1 - gp);
      if (bp > 0.02) {
        ctx.setLineDash([3, 3]);
        const st = `rgba(120,220,255,${(0.6 * bp).toFixed(3)})`;
        poly([iso(...A, fullH), iso(...B, fullH), iso(...C, fullH), iso(...D, fullH)], null, st, 0.8);
        [B, C, D].forEach((q) => { const [x1, y1] = iso(...q, 0), [x2, y2] = iso(...q, fullH); ctx.strokeStyle = st; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); });
        ctx.setLineDash([]);
      }
      if (h < 0.5) return;
      const base = mix([236, 226, 208], [228, 214, 196], b.tone);
      const top = mix(base, [40, 44, 58], night * 0.85), left = mix(mix(base, [150, 140, 128], 0.35), [26, 30, 42], night * 0.9), right = mix(mix(base, [110, 100, 92], 0.55), [18, 22, 32], night * 0.9);
      poly([iso(...D, 0), iso(...C, 0), iso(...C, h), iso(...D, h)], rgb(left));
      poly([iso(...B, 0), iso(...C, 0), iso(...C, h), iso(...B, h)], rgb(right));
      poly([iso(...A, h), iso(...B, h), iso(...C, h), iso(...D, h)], rgb(top));
      // 층 줄·창문
      const fl = Math.floor(h / FLOOR);
      for (let f = 0; f < fl; f++) {
        const z = f * FLOOR + FLOOR * 0.55;
        for (let k = 0; k < 3; k++) {
          const u0 = 0.12 + k * 0.29, u1 = u0 + 0.18;
          [[D, C, 0], [B, C, 1]].forEach(([P, Q, side]) => {
            const lerp = (u) => [P[0] + (Q[0] - P[0]) * u, P[1] + (Q[1] - P[1]) * u];
            const [x1, y1] = iso(...lerp(u0), z), [x2, y2] = iso(...lerp(u1), z);
            const lit = b.lit[(f * 6 + k * 2 + side) % b.lit.length] < night * 0.85;
            ctx.strokeStyle = lit ? `rgba(255,${200 + ((f * 7 + k) % 40)},120,0.95)` : rgb(mix([120, 132, 148], [12, 16, 24], night), 0.85);
            ctx.lineWidth = Math.max(1, 2.6 * S); ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
          });
        }
      }
      // 올라가는 중인 층: 노란 안전망
      if (gp > 0 && gp < 1) poly([iso(...D, h), iso(...C, h), iso(...C, h + 4), iso(...D, h + 4)], "rgba(242,169,59,0.75)");
    });
    // 크레인
    const cOp = 1 - ease((p - 0.66) / 0.12);
    if (cOp > 0 && ms > 900) cranes.forEach((c) => {
      const mastH = 120 * Math.min(1, ease((ms - 900) / 900)), a = c.a + ms / 1000 * c.sp;
      const [bx, by] = iso(c.x, c.y, 0), [tx, ty] = iso(c.x, c.y, mastH);
      ctx.globalAlpha = cOp;
      ctx.strokeStyle = "#f2a93b"; ctx.lineWidth = Math.max(1.2, 2.4 * S); ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(tx, ty); ctx.stroke();
      const [jx, jy] = iso(c.x + Math.cos(a) * 2.4, c.y + Math.sin(a) * 2.4, mastH), [kx, ky] = iso(c.x - Math.cos(a) * 0.9, c.y - Math.sin(a) * 0.9, mastH);
      ctx.beginPath(); ctx.moveTo(kx, ky); ctx.lineTo(jx, jy); ctx.stroke();
      const tr = 0.6 + 0.3 * Math.sin(ms / 900 + c.a), [hx, hy] = iso(c.x + Math.cos(a) * 2.4 * tr, c.y + Math.sin(a) * 2.4 * tr, mastH);
      ctx.lineWidth = 1; ctx.strokeStyle = "rgba(255,255,255,0.7)"; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx, hy + 40 * S); ctx.stroke();
      ctx.fillStyle = "#f2a93b"; ctx.fillRect(hx - 3 * S, hy + 40 * S, 6 * S, 4 * S);
      ctx.fillStyle = ms % 1000 < 500 ? "#ff4d4f" : "rgba(255,77,79,0.25)"; ctx.beginPath(); ctx.arc(tx, ty - 2, Math.max(1.5, 2.5 * S), 0, 6.283); ctx.fill();   // 항공 장애등
      ctx.globalAlpha = 1;
    });
    // 연도 · 자막
    const yr = Math.min(Y1, Y0 + Math.floor((Y1 - Y0 + 1) * Math.max(0, Math.min(1, (p - 0.06) / 0.66))));   // 건물이 올라가는 속도에 맞춰 고르게
    yearEl.textContent = yr; subEl.textContent = p < 0.12 ? "착공" : p < 0.72 ? "공사 " + (yr - Y0 + 1) + "년차" : "오늘";
    let ci = -1; CAPS.forEach((c, i) => { if (p >= c[0]) ci = i; });
    if (ci !== capIdx && ci >= 0) { capIdx = ci; cap.classList.remove("in"); void cap.offsetWidth; cap.querySelector("b").textContent = CAPS[ci][1]; cap.querySelector("span").textContent = CAPS[ci][2]; cap.classList.add("in"); }
    if (p >= 1 && !finalShown) {
      finalShown = true;
      const fd = num("incidentFreeDays"), cd = num("constructionDays");
      box.querySelector(".ci-nums").innerHTML = [fd && `무재해 <em>${fd}</em>일`, cd && `착공 <em>${cd}</em>일째`].filter(Boolean).join(" · ");
      box.classList.add("final");
      timers.push(setTimeout(() => { stopped = true; done(); }, T_FINAL));
    }
    raf = requestAnimationFrame(frame);
  }
  requestAnimationFrame(() => box.classList.add("go"));
  raf = requestAnimationFrame(frame);
  const mo = new MutationObserver(() => { if (el.classList.contains("out")) { stopped = true; cancelAnimationFrame(raf); mo.disconnect(); window.removeEventListener("resize", size); } });
  mo.observe(el, { attributes: true, attributeFilter: ["class"] });
}


/* ==========================================================
   인트로 3: 영화 오프닝식 타이포 — 검은 화면, 위아래 영화 띠, 필름 입자, 큰 글자가 박자에 맞춰 바뀐다
   2012. 사막. → 5,249일. → 10만 가구. → 그리고, → 오늘도 무재해. (약 13초 · 생략 가능)
   ========================================================== */
function hseFilmIntro(el, done, timers) {
  el.classList.add("film-mode");
  const domNum = (id) => { const n = document.getElementById(id); const v = n ? String(n.textContent).replace(/[^\d]/g, "") : ""; return v && v !== "0" ? Number(v) : 0; };
  const start = new Date("2012-05-30T00:00:00+03:00");
  const days = Math.floor((Date.now() - start) / 864e5);   // 종합현황 '착공 후 경과일수'와 같은 계산
  let free = 0;
  // 무재해 일수: 종합현황 숫자는 올라가는 중일 수 있어서 원본(data.json)으로 직접 계산
  fetch("data.json").then((r) => r.json()).then((d) => {
    const s0 = d && d.site && d.site.lastIncidentDate; if (!s0) return;
    free = Math.max(0, Math.floor((Date.now() - new Date(s0 + "T00:00:00")) / 864e5));
    const sm = box.querySelector(".fi-last small"); if (sm && free) sm.innerHTML = `<span class="fi-free">0</span>일 연속 · 모두 무사히`;
  }).catch(() => {});
  const box = document.createElement("div");
  box.className = "fi";
  box.innerHTML = `
    <div class="fi-leak"></div><div class="fi-grain"></div>
    <div class="fi-bar top"></div><div class="fi-bar bot"></div>
    <div class="fi-loc">BISMAYAH NEW CITY · BAGHDAD, IRAQ</div>
    <div class="fi-sc" data-i="0"><b>2012.</b><em>사막.</em></div>
    <div class="fi-sc" data-i="1"><b class="fi-count">0</b><em>일.</em><small>하루도 멈추지 않은 현장</small></div>
    <div class="fi-sc" data-i="2"><b>10만</b><em>가구.</em><small>사막 위에 세운 하나의 도시</small></div>
    <div class="fi-sc fi-and" data-i="3"><em>그리고,</em></div>
    <div class="fi-sc fi-last" data-i="4"><b>오늘도 무재해.</b><small>모두 무사히 집으로</small><i>비스마야 안전보건환경 상황실</i></div>
    <div class="fi-sweep"></div><div class="fi-prog"><i></i></div>`;
  el.appendChild(box);
  const sc = [...box.querySelectorAll(".fi-sc")], sweep = box.querySelector(".fi-sweep");
  const at = (ms, fn) => timers.push(setTimeout(fn, ms));
  const show = (i) => {
    sc.forEach((x, j) => { if (j === i) { x.classList.remove("off"); x.classList.add("on"); } else if (x.classList.contains("on")) { x.classList.remove("on"); x.classList.add("off"); } });
    sweep.classList.remove("go"); void sweep.offsetWidth; sweep.classList.add("go");
  };
  const count = (elx, to, ms) => {
    const t0 = performance.now();
    const step = (now) => { const p = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - p, 4); elx.textContent = Math.round(to * e).toLocaleString("en-US"); if (p < 1 && !box.__stop) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  };
  const T = [700, 2900, 5500, 7900, 9200];   // 장면 시작 시각(ms)
  at(80, () => box.classList.add("go"));
  at(T[0], () => show(0));
  at(T[1], () => { show(1); count(box.querySelector(".fi-count"), days, 1500); });
  at(T[2], () => show(2));
  at(T[3], () => show(3));
  at(T[4], () => { show(4); box.classList.add("gold"); const f = box.querySelector(".fi-free"); if (f) count(f, free, 1200); });
  at(12400, () => box.classList.add("open"));        // 위아래 띠가 열리며
  at(13300, () => { box.__stop = true; done(); });
  const mo = new MutationObserver(() => { if (el.classList.contains("out")) { box.__stop = true; mo.disconnect(); } });
  mo.observe(el, { attributes: true, attributeFilter: ["class"] });
}

/* ---------------- 보건 > 세계 의료 수준 (health-infra.json · 매주 세계은행 지표 수집) ----------------
   지도(assets/world-map.json, 미리 그려 둔 SVG 경로) + 순위 + 나라 상세. 종합점수 또는 지표 하나로 색칠한다. */
(function worldHealth() {
  const COL = ["#2a3442", "#c4453f", "#e08a3c", "#d6c25a", "#5fb88a", "#35d0c0"];   // 자료없음 · 1 매우 낮음 … 5 매우 높음
  const esc = (v) => String(v == null ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const $ = (id) => document.getElementById(id);
  let D = null, MAP = null, metric = "score", region = "", sel = "IRQ", started = false;
  const byC = {};
  const fmtV = (ind, v) => v == null ? "–" : Number(v).toLocaleString("en-US", { maximumFractionDigits: ind.dec, minimumFractionDigits: ind.dec });
  const fresh = (vy) => vy && vy[1] >= (D.minYear || 2010);
  // 지표 하나의 백분위(0~100, 높을수록 좋음) → 1~5 등급
  function pctOf(x, k) {
    if (k === "score") return x.score;
    const r = x.r && x.r[k], n = D.world[k] && D.world[k].n;
    if (!r || !n || !fresh(x.v[k])) return null;
    return n > 1 ? (1 - (r - 1) / (n - 1)) * 100 : 100;
  }
  const gradeOf = (p) => p == null ? 0 : p >= 80 ? 5 : p >= 60 ? 4 : p >= 40 ? 3 : p >= 20 ? 2 : 1;
  const indOf = (k) => D.indicators.find((i) => i.k === k);
  const rankOf = (x) => metric === "score" ? x.rank : (fresh(x.v[metric]) ? x.r[metric] : null);
  const totalOf = () => metric === "score" ? D.scoredCount : (D.world[metric] || {}).n;
  const valTxt = (x) => { if (metric === "score") return x.score != null ? x.score.toFixed(1) + "점" : "자료 부족";
    const ind = indOf(metric), vy = x.v[metric]; return vy ? fmtV(ind, vy[0]) + ind.unit : "–"; };

  async function start() {
    if (started) return; started = true;
    try {
      const [d, m] = await Promise.all([
        fetch("health-infra.json?t=" + Math.floor(Date.now() / 36e5)).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }),
        fetch("assets/world-map.json?v=1").then((r) => r.json()),
      ]);
      D = d; MAP = m; D.countries.forEach((x) => { byC[x.c] = x; });
    } catch (e) {
      started = false;
      $("hwKpis").innerHTML = `<p class="skeleton">세계 의료 지표를 아직 불러오지 못했습니다. (자동 수집이 처음 한 번 돌면 표시됩니다)</p>`;
      return;
    }
    $("hwUpd").textContent = "· " + new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Baghdad", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(D.generatedAt)) + " 수집";
    const segs = [{ k: "score", short: "종합점수" }].concat(D.indicators);
    $("hwMetric").innerHTML = segs.map((s) => `<button type="button" data-k="${s.k}" class="${s.k === metric ? "active" : ""}" title="${esc(s.name || "8개 지표 종합 (0~100)")}">${esc(s.short)}</button>`).join("");
    $("hwMetric").onclick = (e) => { const b = e.target.closest("button"); if (!b) return; metric = b.dataset.k; $("hwMetric").querySelectorAll("button").forEach((x) => x.classList.toggle("active", x === b)); draw(); };
    $("hwRegion").onchange = (e) => { region = e.target.value; draw(); zoomRegion(); };
    $("hwSearch").oninput = () => drawList();
    $("hwSearch").onkeydown = (e) => { if (e.key === "Enter") { const f = $("hwList").querySelector("li[data-c]"); if (f) pick(f.dataset.c); } };
    buildMap(); draw();
    // 순위 목록 높이를 지도 높이에 맞춘다
    const fit = () => { const h = document.querySelector(".hw-mapbox").offsetHeight - $("hwRankH").offsetHeight - 2; if (h > 200 && innerWidth > 1100) $("hwList").style.maxHeight = h + "px"; else $("hwList").style.maxHeight = ""; };
    if (window.ResizeObserver) new ResizeObserver(fit).observe(document.querySelector(".hw-mapbox")); fit();
  }
  // 지역을 고르면 지도를 그 지역으로 확대 (작은 섬나라 하나가 멀리 있어도 너무 작아지지 않게 면적 큰 순으로 90%까지만)
  function zoomRegion() {
    const svg = $("hwMap"); let vb = [0, 0, MAP.w, MAP.h];
    if (region) {
      const bs = [...svg.querySelectorAll("path[data-c]")].filter((p) => byC[p.dataset.c] && byC[p.dataset.c].reg === region).map((p) => p.getBBox()).filter((b) => b.width < MAP.w * 0.6);
      if (bs.length) {
        bs.sort((a, b) => b.width * b.height - a.width * a.height);
        const tot = bs.reduce((s, b) => s + b.width * b.height, 0); let acc = 0; const keep = [];
        for (const b of bs) { keep.push(b); acc += b.width * b.height; if (acc >= tot * 0.97 && keep.length >= 3) break; }
        let x0 = Math.min(...keep.map((b) => b.x)), y0 = Math.min(...keep.map((b) => b.y)), x1 = Math.max(...keep.map((b) => b.x + b.width)), y1 = Math.max(...keep.map((b) => b.y + b.height));
        const pad = 14; x0 -= pad; y0 -= pad; x1 += pad; y1 += pad;
        // 화면 비율(가로:세로)을 지도와 같게 맞춘다
        let w = x1 - x0, h = y1 - y0; const r = MAP.w / MAP.h;
        if (w / h > r) { const nh = w / r; y0 -= (nh - h) / 2; h = nh; } else { const nw = h * r; x0 -= (nw - w) / 2; w = nw; }
        vb = [x0, y0, w, h];
      }
    }
    svg.setAttribute("viewBox", vb.map((v) => Math.round(v * 10) / 10).join(" "));
    const k = Math.max(0.5, vb[2] / MAP.w);
    svg.querySelector(".hw-site").setAttribute("transform", `translate(${MAP.site[0]},${MAP.site[1]}) scale(${k.toFixed(3)})`);
    svg.classList.toggle("zoomed", !!region);
  }

  function buildMap() {
    const svg = $("hwMap");
    svg.setAttribute("viewBox", `0 0 ${MAP.w} ${MAP.h}`);
    svg.innerHTML = MAP.paths.map((p) => `<path d="${p.d}" data-c="${p.c}"></path>`).join("") +
      `<g class="hw-site" transform="translate(${MAP.site[0]},${MAP.site[1]})"><circle r="7"></circle><circle r="2.6"></circle></g>`;
    const tip = $("hwTip");
    svg.addEventListener("mousemove", (e) => {
      const p = e.target.closest("path[data-c]"); const x = p && byC[p.dataset.c];
      if (!p) { tip.hidden = true; return; }
      const name = x ? x.ko : (MAP.paths.find((q) => q.c === p.dataset.c) || {}).n || "";
      const rk = x && rankOf(x);
      tip.innerHTML = `<b>${esc(name)}</b>${x ? `<span>${esc(valTxt(x))}${rk ? ` · ${rk}위 / ${totalOf()}` : ""}</span>` : "<span>자료 없음</span>"}`;
      const box = svg.parentNode.getBoundingClientRect();
      tip.hidden = false;
      tip.style.left = Math.min(box.width - tip.offsetWidth - 6, e.clientX - box.left + 14) + "px";
      tip.style.top = (e.clientY - box.top + 14) + "px";
    });
    svg.addEventListener("mouseleave", () => { tip.hidden = true; });
    svg.addEventListener("click", (e) => { const p = e.target.closest("path[data-c]"); if (p && byC[p.dataset.c]) pick(p.dataset.c); });
  }

  function pick(c) { sel = c; draw(); const li = $("hwList").querySelector(`li[data-c="${c}"]`); if (li) li.scrollIntoView({ block: "nearest", behavior: "smooth" }); }

  function draw() {
    // 지도 색
    $("hwMap").querySelectorAll("path[data-c]").forEach((p) => {
      const x = byC[p.dataset.c];
      const g = x ? gradeOf(pctOf(x, metric)) : 0;
      p.style.fill = COL[g];
      p.classList.toggle("dim", !!region && (!x || x.reg !== region));
      p.classList.toggle("sel", p.dataset.c === sel);
    });
    const selP = $("hwMap").querySelector(`path[data-c="${sel}"]`); if (selP) selP.parentNode.insertBefore(selP, $("hwMap").querySelector(".hw-site"));
    const lbl = metric === "score" ? ["매우 낮음", "낮음", "보통", "높음", "매우 높음"] : ["하위 20%", "20~40%", "40~60%", "60~80%", "상위 20%"];
    $("hwLegend").innerHTML = [5, 4, 3, 2, 1].map((g) => `<span><i style="background:${COL[g]}"></i>${lbl[g - 1]}</span>`).join("") + `<span><i style="background:${COL[0]}"></i>자료 없음</span><span class="hw-lg-site"><i></i>비스마야 현장</span>`;
    drawKpis(); drawList(); drawDetail();
  }

  function drawKpis() {
    const tot = D.scoredCount, top = D.countries[0];
    const tile = (x, tag, cls) => { if (!x) return "";
      const g = x.grade || 0;
      return `<button type="button" class="hw-kpi ${cls || ""} ${x.c === sel ? "on" : ""}" data-c="${x.c}"><span class="hw-kpi-t">${tag}</span><b>${esc(x.ko)}</b>
        <span class="hw-kpi-s"><em style="color:${COL[g]}">${x.score != null ? x.score.toFixed(1) : "–"}</em><small>점</small></span>
        <span class="hw-kpi-r">${x.rank ? `세계 <b>${x.rank}</b>위 / ${tot}` : "자료 부족"} · <i style="color:${COL[g]}">${esc(D.grades[g] || "")}</i></span></button>`; };
    const pick2 = byC[sel] && !["IRQ", "KOR"].includes(sel) && sel !== top.c ? byC[sel] : null;
    $("hwKpis").innerHTML = tile(byC.IRQ, "🇮🇶 현장 국가", "iq") + tile(byC.KOR, "🇰🇷 한국") + tile(top, "🥇 세계 1위") +
      (pick2 ? tile(pick2, "📍 선택한 나라", "pk") : `<div class="hw-kpi hw-kpi-hint">지도나 오른쪽 순위에서<br>나라를 누르면 비교됩니다</div>`);
    $("hwKpis").querySelectorAll("button[data-c]").forEach((b) => b.onclick = () => pick(b.dataset.c));
  }

  function drawList() {
    const q = $("hwSearch").value.trim().toLowerCase();
    const list = D.countries.filter((x) => (!region || x.reg === region) && (!q || (x.ko + " " + x.en + " " + x.c).toLowerCase().includes(q)));
    const withV = list.filter((x) => rankOf(x)).sort((a, b) => rankOf(a) - rankOf(b));
    const noV = list.filter((x) => !rankOf(x));
    const ind = metric === "score" ? null : indOf(metric);
    const max = metric === "score" ? 100 : Math.max(...withV.map((x) => x.v[metric][0]), 1);
    $("hwRankH").innerHTML = `<b>${metric === "score" ? "종합점수" : esc(ind.name)}</b> 순위 <span>${region ? esc($("hwRegion").selectedOptions[0].text) + " " : ""}${withV.length}개 나라${ind && !ind.hi ? " · 낮을수록 좋음" : ""}</span>`;
    $("hwList").innerHTML = withV.map((x) => { const g = gradeOf(pctOf(x, metric)); const v = metric === "score" ? x.score : x.v[metric][0];
      return `<li data-c="${x.c}" class="${x.c === sel ? "on" : ""} ${x.c === "IRQ" ? "iq" : ""} ${x.c === "KOR" ? "kr" : ""}"><span class="hw-n">${rankOf(x)}</span><span class="hw-nm">${esc(x.ko)}</span>
        <span class="hw-bar"><i style="width:${Math.max(2, v / max * 100)}%;background:${COL[g]}"></i></span><span class="hw-v">${esc(valTxt(x))}</span></li>`; }).join("") +
      (noV.length ? `<li class="hw-nodata">자료 부족 ${noV.length}개 나라: ${noV.slice(0, 40).map((x) => `<a href="#" data-c="${x.c}">${esc(x.ko)}</a>`).join(", ")}${noV.length > 40 ? " …" : ""}</li>` : "") ||
      `<li class="hw-nodata">찾는 나라가 없습니다.</li>`;
    $("hwList").querySelectorAll("[data-c]").forEach((li) => li.onclick = (e) => { e.preventDefault(); pick(li.dataset.c); });
  }

  function drawDetail() {
    const x = byC[sel]; if (!x) { $("hwDetail").innerHTML = ""; return; }
    const iq = byC.IRQ, kr = byC.KOR;
    const cmp = [x].concat([iq, kr].filter((y) => y && y.c !== x.c));
    const cell = (y, ind) => { const vy = y.v[ind.k]; if (!vy) return `<td class="na">–</td>`;
      const old = !fresh(vy);
      return `<td class="${old ? "old" : ""}"><b>${fmtV(ind, vy[0])}</b><small>${vy[1]}${old ? " · 오래됨" : ""}</small></td>`; };
    const rows = D.indicators.map((ind) => { const vy = x.v[ind.k], w = D.world[ind.k] || {};
      const p = pctOf(x, ind.k), g = gradeOf(p);
      return `<tr><th>${esc(ind.name)}<small>가중치 ${ind.w}${ind.hi ? "" : " · 낮을수록 좋음"}</small></th>
        <td class="hw-pbar"><div><i style="width:${p == null ? 0 : Math.max(3, p)}%;background:${COL[g]}"></i><u style="left:50%" title="세계 중간"></u></div>
          <small>${p == null ? "점수 제외" : `세계 ${x.r[ind.k]}위 / ${w.n} · ${p >= 50 ? "상위 " + Math.max(1, Math.round(100 - p)) : "하위 " + Math.max(1, Math.round(p))}%`}</small></td>
        ${cmp.map((y) => cell(y, ind)).join("")}<td class="wm">${w.median != null ? fmtV(ind, w.median) : "–"}</td></tr>`; }).join("");
    $("hwDetail").innerHTML = `<div class="hw-d-h"><b>${esc(x.ko)}</b><span>${esc(x.en)} · ${esc(x.region)}${x.income ? " · " + esc(x.income) + " 국가" : ""}</span>
        <em style="background:${COL[x.grade || 0]}">${x.score != null ? `종합 ${x.score.toFixed(1)}점 · ${x.rank}위 · ${esc(D.grades[x.grade])}` : "종합점수 자료 부족"}</em></div>
      <table class="hw-table"><thead><tr><th>지표</th><th>세계 안에서 위치 <small>(가운데 선 = 세계 중간)</small></th>${cmp.map((y) => `<th class="${y.c === x.c ? "me" : ""}">${esc(y.ko)}</th>`).join("")}<th>세계 중간값</th></tr></thead><tbody>${rows}</tbody></table>`;
    $("hwMeta").textContent = `출처: ${D.source} · 나라마다 가장 최근 값 (연도 표시) · 매주 월요일 자동 갱신 · 지도에 안 보이는 작은 나라는 오른쪽 순위·검색으로 보세요`;
  }

  document.querySelectorAll('.tab-btn[data-view="view-health-world"]').forEach((b) => b.addEventListener("click", start));
  const v = document.getElementById("view-health-world"); if (v && v.classList.contains("active")) start();
})();


/* 클리닉 진료현황 오른쪽 칸 채우기 (건수만 · 개인정보 없음)
   ① 많이 나온 증상 TOP 6 (최근 30일)  ② 요일별 진료 (최근 30일)  ③ 이번 달 건강 수칙 + 응급 시 가까운 응급실 */
const CLINIC_TIPS = {
  1: [["🧥", "새벽 기온이 크게 떨어져요 — 아침 작업 전 겹쳐 입기"], ["🤧", "감기·독감 유행 — 손 씻기, 기침은 옷소매에"], ["🔥", "숙소 난방기·전기장판 주변 가연물 치우기"]],
  2: [["🤧", "감기·독감이 이어져요 — 증상 있으면 일찍 클리닉으로"], ["🧥", "일교차 커요 — 아침·저녁 보온"], ["💧", "건조해요 — 물 자주 마시기"]],
  3: [["🌪", "모래먼지가 잦아져요 — 바람 불면 마스크·보안경"], ["🌡", "일교차 커요 — 감기 조심"], ["👁", "눈에 먼지 들어가면 비비지 말고 물로 씻기"]],
  4: [["🌪", "모래폭풍 철 — 호흡기·눈 보호"], ["☀️", "더위가 시작돼요 — 물 자주 마시기 시작"], ["🦟", "모기가 늘어요 — 긴소매, 기피제"]],
  5: [["🌡", "온열질환 주의 시작 — 물·그늘·휴식"], ["🌪", "모래먼지 — 마스크·보안경"], ["🦟", "모기·파리 — 방역 시간엔 창문 닫기"]],
  6: [["🔥", "폭염 — 매시간 물 한 컵, 그늘 휴식"], ["🧂", "땀을 많이 흘리면 이온음료도"], ["🆘", "어지럼·두통·구역질은 온열질환 신호 — 즉시 클리닉"]],
  7: [["🔥", "한여름 폭염 — 한낮 옥외작업 줄이기"], ["💧", "목마르기 전에 물 마시기"], ["🆘", "동료가 땀을 안 흘리고 몸이 뜨거우면 열사병 — 바로 신고"]],
  8: [["🔥", "폭염 계속 — 물·그늘·휴식"], ["🍽", "음식이 빨리 상해요 — 식중독 주의"], ["🦟", "모기 — 긴소매, 기피제"]],
  9: [["🌡", "낮엔 아직 더워요 — 수분 섭취 계속"], ["🍽", "식중독 주의 — 남은 음식 바로 버리기"], ["🌪", "모래먼지 — 마스크·보안경"]],
  10: [["🌡", "일교차가 커져요 — 아침·저녁 겉옷 챙기기"], ["🦟", "방역 시간(일~목 15:30 숙소)에는 창문·문 닫기"], ["🐕", "들개·고양이에 물리면 15분 씻고 바로 클리닉"]],
  11: [["🤧", "감기 유행 시작 — 손 씻기·환기"], ["🧥", "새벽 추위 — 보온"], ["🔥", "난방기 켤 때 주변 정리·자리 비우면 끄기"]],
  12: [["🤧", "감기·독감 — 증상 있으면 일찍 클리닉"], ["🔥", "숙소 난방기·전기장판 화재 주의"], ["🧥", "새벽 작업 보온·미끄럼 주의"]],
};
// FCN 진료 신청 (사업 재개 시 운영 예정 — 지금은 입력 막음, 아무 데도 저장 안 함)
function fcnHtml() {
  const f = (k, e, c) => `<input type="text"${c ? ` class="${c}"` : ""} placeholder="${TT(k, e)}" aria-label="${TT(k, e)}" disabled>`;
  return `<div class="cx-fcn-h"><span class="cx-fcn-ic">🩺</span><div><b>${TT("FCN 진료 신청", "FCN appointment request")}</b> <span class="cx-fcn-tag">${TT("준비 중", "Coming soon")}</span>
      <p class="cx-fcn-note">${TT("사업 재개 시 운영 예정입니다.", "Will open when the project resumes.")}</p></div></div>
    <form class="cx-fcn-f" onsubmit="return false" aria-disabled="true">
      ${f("소속", "Company / Dept")}${f("사번", "Employee ID")}${f("이름", "Name")}${f("한국인 담당자", "Korean supervisor")}
      ${f("증상 (예: 두통, 기침 3일째)", "Symptoms (e.g. headache, cough for 3 days)", "cx-fcn-wide")}
      <button type="button" disabled>${TT("신청", "Request")}</button>
    </form>
    <p class="cx-fcn-why">${TT("근무시간 무단이탈 방지 및 작업 공백·인원 파악 혼선 예방을 위한 진료 사전 신청입니다.", "Book clinic visits in advance to prevent unauthorized absence during work hours and avoid gaps in work and headcount confusion.")}</p>`;
}
function clinicExtraHtml(month) {
  // ① 증상 TOP
  const sym = {};
  month.forEach((x) => String(x.symptom || "").split(/\s*[,，、/·]\s*/).map((v) => v.trim()).filter((v) => v && v.length <= 20).forEach((v) => { sym[v] = (sym[v] || 0) + 1; }));
  const top = Object.entries(sym).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const tMax = top.length ? top[0][1] : 1;
  // ② 요일별
  const DN = UI_EN ? ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] : ["일", "월", "화", "수", "목", "금", "토"];
  const wd = [0, 0, 0, 0, 0, 0, 0]; month.forEach((x) => { const d = new Date(x.date + "T00:00:00Z"); if (!isNaN(d)) wd[d.getUTCDay()]++; });
  const wMax = Math.max(1, ...wd), busy = wd.indexOf(Math.max(...wd));
  // ③ 이번 달 건강 수칙
  const mo = Number(new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE, month: "numeric" }).format(new Date()));
  const tips = CLINIC_TIPS[mo] || [];
  return `<div class="clinic-x">
    <div class="clinic-sub">${TT("많이 나온 증상 (최근 30일)", "Top symptoms (last 30 days)")}</div>
    ${top.length ? `<div class="cx-sym">${top.map(([v, n]) => `<span class="cx-chip" style="--w:${Math.round(n / tMax * 100)}%"><b>${escapeHtml(v)}</b><em>${n}</em></span>`).join("")}</div>` : `<p class="cis-empty">${TT("기록된 증상이 없습니다", "No symptoms recorded")}</p>`}
    <div class="clinic-sub" style="margin-top:14px">${TT("요일별 진료 (최근 30일)", "Visits by weekday (last 30 days)")}${month.length ? ` <small class="cx-note">${TT(`${DN[busy]}요일에 가장 많아요`, `busiest on ${DN[busy]}`)}</small>` : ""}</div>
    <div class="cx-wd">${wd.map((n, i) => `<div class="cx-wd-c${i === busy && n ? " on" : ""}${i === 5 ? " fri" : ""}"><span class="cx-wd-n">${n}</span><span class="cx-wd-b"><i style="height:${(n / wMax) * 100}%"></i></span><span class="cx-wd-l">${DN[i]}</span></div>`).join("")}</div>
    <div class="clinic-sub" style="margin-top:14px">${TT(`${mo}월 건강 수칙`, "This month's health tips")}</div>
    <ul class="cx-tips">${tips.map(([ic, t]) => `<li><span>${ic}</span>${escapeHtml(t)}</li>`).join("")}</ul>
    <div class="cx-er" id="clinicEr"><b>🚑 ${TT("응급 시", "Emergency")}</b> ${TT("현장 클리닉", "Site clinic")} <a href="tel:07809262446">0780-926-2446</a> · ${TT("이라크 긴급", "Iraq emergency")} <a href="tel:911">911</a></div>
  </div>`;
}
// 가까운 응급실 2곳 (주변 의료기관 자료 · OpenStreetMap)
function clinicFillEr() {
  fetch("medical-facilities.json?t=" + Math.floor(Date.now() / 36e5)).then((r) => r.ok ? r.json() : null).then((d) => {
    const box = document.getElementById("clinicEr"); if (!box || !d) return;
    const er = (d.items || []).filter((x) => x.emergency === true || x.emergency === "True").sort((a, b) => a.km - b.km).slice(0, 2);
    if (!er.length) return;
    box.insertAdjacentHTML("beforeend", `<div class="cx-er-l">${TT("가까운 응급실", "Nearest ER")}: ${er.map((x) => `<a href="https://www.google.com/maps/dir/?api=1&destination=${x.lat},${x.lon}" target="_blank" rel="noopener noreferrer">${escapeHtml(x.nameEn || x.name)} <small>${x.km}km ↗</small></a>`).join(" · ")}</div>`);
  }).catch(() => {});
}

/* 라이트 모드 글자색 자동 보정: 화면 곳곳에서 JS 가 직접 넣은 밝은 글자색(style="color:#f2a93b", --c)은
   흰 바탕에서 흐리게 보이므로, 라이트 모드일 때만 같은 색상(hue)을 유지한 채 진하게 바꾼다 (원래 값은 data-ltc 에 보관) */
const lightInk = (function () {
  const root = document.documentElement;
  const SKIP = ".topbar, .mascot-bubble, .vc-win, .vc-pop, .desk-tip, .desk-box, .hse-intro, .kiosk-caption, .hse-guide";
  const rgbOf = (s) => {
    s = String(s || "").trim();
    let m = s.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (m) { let h = m[1]; if (h.length === 3) h = h.replace(/./g, "$&$&"); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); }
    m = s.match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i);
    return m ? [+m[1], +m[2], +m[3]] : null;
  };
  const lum = ([r, g, b]) => [r, g, b].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
  // 흰 바탕 대비 4.5:1 (휘도 0.18 이하)가 될 때까지 명도만 낮춘다
  function ink(col) {
    const c = rgbOf(col); if (!c || lum(c) <= 0.18) return null;
    let [r, g, b] = c.map((v) => v / 255);
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l0 = (mx + mn) / 2, d = mx - mn;
    let h = 0, sat = 0;
    if (d) { sat = l0 > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h /= 6; }
    const toRgb = (l) => { if (!sat) return [l, l, l].map((v) => Math.round(v * 255)); const q = l < 0.5 ? l * (1 + sat) : l + sat - l * sat, p = 2 * l - q;
      const f = (t) => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
      return [f(h + 1 / 3), f(h), f(h - 1 / 3)].map((v) => Math.round(v * 255)); };
    let l = Math.min(l0, 0.5), out = toRgb(l);
    while (lum(out) > 0.17 && l > 0.05) { l -= 0.02; out = toRgb(l); }
    return `rgb(${out.join(",")})`;
  }
  function fix(scope) {
    if (root.getAttribute("data-theme") !== "light") return;
    (scope || document).querySelectorAll('[style*="color"], [style*="--c"]').forEach((el) => {
      if (el.dataset.ltc != null || el.closest(SKIP)) return;
      const c = el.style.color, v = el.style.getPropertyValue("--c");
      const nc = c && ink(c), nv = v && ink(v);
      if (!nc && !nv) return;
      el.dataset.ltc = JSON.stringify([c, v]);
      if (nc) el.style.color = nc;
      if (nv) el.style.setProperty("--c", nv);
    });
  }
  function undo() {
    document.querySelectorAll("[data-ltc]").forEach((el) => {
      try { const [c, v] = JSON.parse(el.dataset.ltc); el.style.color = c || ""; if (v) el.style.setProperty("--c", v); } catch (e) {}
      delete el.dataset.ltc;
    });
  }
  let t = 0;
  new MutationObserver(() => { if (t || root.getAttribute("data-theme") !== "light") return; t = requestAnimationFrame(() => { t = 0; fix(); }); })
    .observe(document.body, { childList: true, subtree: true });
  fix();
  return { fix, undo };
})();

/* ⚙ 설정 메뉴 (메뉴줄 오른쪽): 화면 모드(라이트/다크) · 바탕화면 바로가기 · 배경 보기
   화면 모드는 기기마다 기억 (localStorage hseTheme) */
(function settingsMenu() {
  const btn = document.getElementById("setBtn"), menu = document.getElementById("setMenu"); if (!btn || !menu) return;
  const root = document.documentElement;
  const open = (on) => { menu.hidden = !on; btn.setAttribute("aria-expanded", on); btn.classList.toggle("on", on); };
  const drawTheme = () => { const light = root.getAttribute("data-theme") === "light"; menu.querySelectorAll("[data-th]").forEach((b) => b.classList.toggle("on", (b.dataset.th === "light") === light)); };
  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    if (document.body.classList.contains("bg-reveal") && window.hseSetReveal) { window.hseSetReveal(false); return; }   // 배경 보기 중이면 바로 복귀
    open(menu.hidden);
  });
  menu.addEventListener("click", (e) => {
    e.stopPropagation();
    const t = e.target.closest("[data-th]");
    if (t) {
      const light = t.dataset.th === "light";
      if (light) root.setAttribute("data-theme", "light"); else root.removeAttribute("data-theme");
      try { localStorage.setItem("hseTheme", light ? "light" : "dark"); } catch (err) {}
      if (light) lightInk.fix(); else lightInk.undo();
      drawTheme(); return;
    }
  });
  // 바로가기 안내·배경 보기는 누르면 메뉴를 닫는다 (그 버튼들이 클릭 전파를 막아서 '캡처' 단계에서 처리)
  menu.addEventListener("click", (e) => { if (e.target.closest(".set-item")) setTimeout(() => open(false), 0); }, true);
  document.addEventListener("click", () => { if (!menu.hidden) open(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !menu.hidden) open(false); });
  document.addEventListener("hse-reveal", (e) => { btn.textContent = e.detail ? "↩ 정보 보기" : "⚙ 설정"; btn.classList.toggle("reveal", e.detail); });
  drawTheme();
})();

/* ==========================================================
   보건 > 의약품 검색 (drug-db/*.json · GitHub Actions가 매주 식약처 공공데이터에서 수집)
   - 이름·성분: 허가 의약품 전체 (index.json)
   - 생김새: 낱알식별 (pills.json) — 각인·모양·색·제형·분할선
   - 상세: 일반의약품이면 e약은요 효능·용법·주의 (otc-N.json, 품목코드 끝자리로 나눠 필요할 때만 받음)
   ========================================================== */
(() => {
  const view = document.getElementById("view-health-drug");
  if (!view) return;
  const $ = (id) => document.getElementById(id);
  let idx = null, pills = null, pillBySeq = null, idxBySeq = null, mode = "name", kind = "", sel = "";
  const otcCache = {};
  const norm = (t) => String(t || "").toLowerCase().replace(/[\s\-·.,()\[\]/]/g, "");
  // '전문,희귀' · '일반(안전상비)' 같은 값도 전문/일반으로 묶어 표시
  const kindBadge = (k) => { if (!k) return ""; const e = /^전문/.test(k), o = /^일반/.test(k); return `<span class="drug-badge ${o ? "otc" : e ? "etc" : ""}">${escapeHtml(e ? "전문 Rx" + (/희귀/.test(k) ? " · 희귀" : "") : o ? "일반 OTC" + (/상비/.test(k) ? " · 안전상비" : "") : k)}</span>`; };
  const fetchJson2 = async (u) => { const r = await fetch(u, { cache: "no-cache" }); if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); };

  async function loadIndex() {
    if (idx) return idx;
    $("drugResults").innerHTML = '<p class="skeleton">의약품 목록 불러오는 중… (처음 한 번만, 몇 초 걸려요)</p>';
    try {
      const d = await fetchJson2("drug-db/index.json");
      const c = d.cols.reduce((o, k, i) => ((o[k] = i), o), {});
      idx = d.rows.map((r) => ({ seq: r[c.seq], name: r[c.name], eng: r[c.eng], maker: r[c.maker], makerEng: r[c.makerEng], kind: r[c.kind], cat: r[c.cat], ingr: r[c.ingr],
        key: norm(r[c.name] + " " + r[c.eng] + " " + r[c.ingr]), nkey: norm(r[c.name]) }));
      idxBySeq = {}; idx.forEach((x) => { idxBySeq[x.seq] = x; });
      try { const m = await fetchJson2("drug-db/meta.json"); $("drugMeta").textContent = `출처: 식품의약품안전처 (공공데이터포털) · 허가 의약품 ${(m.parts.index || 0).toLocaleString()}개` + (m.parts.pills ? ` · 낱알식별 ${m.parts.pills.toLocaleString()}개` : "") + ` · 매주 갱신 (마지막 ${new Date(m.updatedAt).toLocaleDateString("ko-KR")}) · 참고용이며 복용·처방 판단은 의료진과 상의하세요.`; } catch (e) {}
    } catch (e) {
      idx = null;
      $("drugResults").innerHTML = '<p class="skeleton">아직 의약품 데이터가 없습니다. GitHub Actions에서 "Update drug database"를 실행하면 표시됩니다.</p>';
      throw e;
    }
    return idx;
  }
  let pillsP = null;
  async function loadPills(quiet) {
    if (pills) return pills;
    if (pillsP) return pillsP;
    if (!quiet) $("drugResults").innerHTML = '<p class="skeleton">낱알식별 자료 불러오는 중… (처음 한 번만)</p>';
    pillsP = loadPills_().catch((e) => { pillsP = null; throw e; });
    return pillsP;
  }
  async function loadPills_() {
    const d = await fetchJson2("drug-db/pills.json");
    const c = d.cols.reduce((o, k, i) => ((o[k] = i), o), {});
    pills = d.rows.map((r) => ({ seq: r[c.seq], name: r[c.name], maker: r[c.maker], front: r[c.front], back: r[c.back], shape: r[c.shape], color1: r[c.color1], color2: r[c.color2],
      lineF: r[c.lineF], lineB: r[c.lineB], form: r[c.form], img: r[c.img] ? (/^https?:/.test(r[c.img]) ? r[c.img] : d.imgPrefix + r[c.img]) : "", long: r[c.long], short: r[c.short], thick: r[c.thick],
      cls: r[c.cls], kind: r[c.kind], chart: r[c.chart], pkey: norm(r[c.front] + " " + r[c.back]) }));
    pillBySeq = {}; pills.forEach((p) => { if (!pillBySeq[p.seq]) pillBySeq[p.seq] = p; });
    return pills;
  }

  // ---- 이름·성분 검색 ----
  function nameSearch() {
    const q = norm($("drugQ").value);
    if (!idx) return;
    if (q.length < 2) { $("drugCount").textContent = ""; $("drugResults").innerHTML = '<p class="skeleton">두 글자 이상 입력하세요.</p>'; return; }
    const out = [];
    for (const x of idx) {
      if (kind && x.kind !== kind) continue;
      const p = x.key.indexOf(q);
      if (p < 0) continue;
      out.push({ x, r: x.nkey.indexOf(q) === 0 ? 0 : x.nkey.indexOf(q) > 0 ? 1 : 2 });
    }
    out.sort((a, b) => a.r - b.r || a.x.name.length - b.x.name.length);
    $("drugCount").textContent = out.length ? `${out.length.toLocaleString()}개 찾음` + (out.length > 80 ? " · 앞의 80개만 표시 (더 자세히 입력하세요)" : "") : "";
    $("drugResults").innerHTML = out.length ? out.slice(0, 80).map(({ x }) => `
      <button type="button" class="drug-row${x.seq === sel ? " sel" : ""}" data-seq="${escapeHtml(x.seq)}">
        <span class="dr-top"><b>${escapeHtml(x.name)}</b>${kindBadge(x.kind)}</span>
        <span class="dr-sub">${escapeHtml([x.ingr, x.maker].filter(Boolean).join(" · "))}</span>
      </button>`).join("") : '<p class="skeleton">찾는 약이 없습니다. 철자나 성분명을 바꿔 보세요.</p>';
  }

  // ---- 생김새 검색 ----
  const picked = (id) => Array.from($(id).querySelectorAll("button.active")).map((b) => b.dataset.v);
  function pillSearch() {
    if (!pills) return;
    const q = norm($("pillPrint").value), shapes = picked("pillShape"), colors = picked("pillColor"), forms = picked("pillForm"), lines = picked("pillLine");
    if (!q && !shapes.length && !colors.length && !forms.length && !lines.length) { $("drugCount").textContent = ""; $("drugResults").innerHTML = '<p class="skeleton">알약의 글자, 모양, 색 중 아는 것을 고르세요.</p>'; return; }
    const out = pills.filter((p) => {
      if (q && p.pkey.indexOf(q) < 0) return false;
      if (shapes.length && !shapes.includes(p.shape)) return false;
      if (colors.length && !colors.some((c) => (p.color1 + "," + p.color2).indexOf(c) >= 0)) return false;
      if (forms.length && !forms.some((f) => f === "정" ? /정/.test(p.form) && !/캡슐/.test(p.form) : p.form.indexOf(f) >= 0)) return false;
      if (lines.length) { const l = (p.lineF + p.lineB).replace(/\s/g, ""); const has = (ch) => l.indexOf(ch) >= 0; if (!lines.some((v) => v === "none" ? !has("-") && !has("+") : has(v))) return false; }
      return true;
    });
    out.sort((a, b) => (q ? (norm(a.front) === q || norm(a.back) === q ? 0 : 1) - (norm(b.front) === q || norm(b.back) === q ? 0 : 1) : 0) || (b.img ? 1 : 0) - (a.img ? 1 : 0));
    $("drugCount").textContent = out.length ? `${out.length.toLocaleString()}개 찾음` + (out.length > 60 ? " · 앞의 60개만 표시 (조건을 더 고르세요)" : "") : "";
    $("drugResults").innerHTML = out.length ? `<div class="pill-grid">` + out.slice(0, 60).map((p) => `
      <button type="button" class="pill-card${p.seq === sel ? " sel" : ""}" data-seq="${escapeHtml(p.seq)}">
        <span class="pc-img">${p.img ? `<img src="${escapeHtml(p.img)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ""}</span>
        <b>${escapeHtml(p.name)}</b>
        <span class="pc-sub">${escapeHtml([p.front && "앞 " + p.front, p.back && "뒤 " + p.back].filter(Boolean).join(" / ") || "각인 없음")}</span>
        <span class="pc-sub">${escapeHtml([p.color1, p.shape].filter(Boolean).join(" · "))} ${kindBadge(p.kind)}</span>
      </button>`).join("") + `</div>` : '<p class="skeleton">조건에 맞는 알약이 없습니다. 조건을 하나씩 빼 보세요.</p>';
  }

  // ---- 상세 ----
  async function detail(seq) {
    sel = seq;
    view.querySelectorAll("[data-seq]").forEach((b) => b.classList.toggle("sel", b.dataset.seq === seq));
    const x = (idxBySeq && idxBySeq[seq]) || {};
    let p = pillBySeq && pillBySeq[seq];
    const box = $("drugDetail");
    const row = (k, v) => v ? `<tr><th>${k}</th><td>${escapeHtml(v)}</td></tr>` : "";
    const render = (otc) => {
      const name = x.name || (p && p.name) || (otc && otc.name) || seq;
      box.innerHTML = `
        ${p && p.img ? `<div class="dd-img"><img src="${escapeHtml(p.img)}" alt="${escapeHtml(name)} 사진" referrerpolicy="no-referrer" onerror="this.parentNode.remove()"></div>` : ""}
        <h3>${escapeHtml(name)} ${kindBadge(x.kind || (p && p.kind))}</h3>
        ${x.eng ? `<div class="dd-eng">${escapeHtml(x.eng)}</div>` : ""}
        <table class="dd-tbl">
          ${row("성분 (영문)", x.ingr)}
          ${row("분류", x.cat || (p && p.cls))}
          ${row("업체", [x.maker || (p && p.maker), x.makerEng].filter(Boolean).join(" · "))}
          ${p ? row("생김새", [p.chart].filter(Boolean).join("")) + row("각인", [p.front && "앞 " + p.front, p.back && "뒤 " + p.back].filter(Boolean).join(" / ")) + row("모양·색", [p.shape, p.color1, p.color2, p.form].filter(Boolean).join(" · ")) + row("크기", p.long ? `${p.long} × ${p.short} mm` + (p.thick ? ` · 두께 ${p.thick} mm` : "") : "") : ""}
        </table>
        ${otc === undefined ? '<p class="skeleton">효능·용법 확인 중…</p>' : otc ? `
          <div class="dd-sec"><h4>효능</h4><p>${escapeHtml(otc.efcy)}</p></div>
          ${otc.use ? `<div class="dd-sec"><h4>용법·용량</h4><p>${escapeHtml(otc.use)}</p></div>` : ""}
          ${otc.warn ? `<div class="dd-sec warn"><h4>⚠ 경고</h4><p>${escapeHtml(otc.warn)}</p></div>` : ""}
          ${otc.atpn ? `<div class="dd-sec"><h4>주의사항</h4><p>${escapeHtml(otc.atpn)}</p></div>` : ""}
          ${otc.intrc ? `<div class="dd-sec"><h4>상호작용</h4><p>${escapeHtml(otc.intrc)}</p></div>` : ""}
          ${otc.se ? `<div class="dd-sec"><h4>부작용</h4><p>${escapeHtml(otc.se)}</p></div>` : ""}
          ${otc.store ? `<div class="dd-sec"><h4>보관</h4><p>${escapeHtml(otc.store)}</p></div>` : ""}` : `<p class="dd-note">${x.kind === "전문의약품" ? "전문의약품은 의사 처방이 필요한 약입니다. 효능·용법은 아래 의약품안전나라에서 허가사항을 확인하세요." : "이 약의 효능·용법 요약은 e약은요 자료에 없습니다."}</p>`}
        <a class="dd-link" href="https://nedrug.mfds.go.kr/pbp/CCBBB01/getItemDetail?itemSeq=${encodeURIComponent(seq)}" target="_blank" rel="noopener">의약품안전나라에서 허가사항 전체 보기 ↗</a>`;
    };
    render(undefined);
    if (!pills) loadPills(true).then(() => { if (sel === seq && pillBySeq[seq]) detail(seq); }).catch(() => {});   // 사진·생김새는 낱알식별 자료에서
    let otc = null;
    try {
      const sh = String(seq).slice(-1);
      if (!otcCache[sh]) otcCache[sh] = fetchJson2(`drug-db/otc-${sh}.json`).catch(() => ({}));
      otc = (await otcCache[sh])[seq] || null;
    } catch (e) { otc = null; }
    if (sel === seq) render(otc);
  }

  // ---- 이벤트 ----
  let tmr;
  $("drugQ").addEventListener("input", () => { clearTimeout(tmr); tmr = setTimeout(nameSearch, 180); });
  $("drugKind").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; kind = b.dataset.k; $("drugKind").querySelectorAll("button").forEach((x) => x.classList.toggle("active", x === b)); nameSearch(); });
  ["pillShape", "pillColor", "pillForm", "pillLine"].forEach((id) => $(id).addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; b.classList.toggle("active"); pillSearch(); }));
  $("pillPrint").addEventListener("input", () => { clearTimeout(tmr); tmr = setTimeout(pillSearch, 180); });
  $("pillReset").addEventListener("click", () => { $("pillPrint").value = ""; view.querySelectorAll("#drugPillBox button.active").forEach((b) => b.classList.remove("active")); pillSearch(); });
  $("drugResults").addEventListener("click", (e) => { const b = e.target.closest("[data-seq]"); if (b) detail(b.dataset.seq); });
  $("drugModes").addEventListener("click", async (e) => {
    const b = e.target.closest("button"); if (!b || b.dataset.m === mode) return;
    mode = b.dataset.m; $("drugModes").querySelectorAll("button").forEach((x) => x.classList.toggle("active", x === b));
    $("drugNameBox").hidden = mode !== "name"; $("drugPillBox").hidden = mode !== "pill";
    if (mode === "pill") {
      try { await loadPills(); pillSearch(); } catch (err) { $("drugResults").innerHTML = '<p class="skeleton">낱알식별 자료가 아직 없습니다. 공공데이터포털에서 "식품의약품안전처_의약품 낱알식별 정보"를 활용신청하면 다음 갱신 때 표시됩니다.</p>'; }
    } else nameSearch();
  });
  const open = () => { loadIndex().then(() => { if (mode === "name") nameSearch(); }).catch(() => {}); };
  document.querySelectorAll('.tab-btn[data-view="view-health-drug"]').forEach((b) => b.addEventListener("click", open));
})();

/* ===================== 안전 계산기 (안전 > 안전 계산기) =====================
   줄걸이 장력 · 크레인 정격하중 사용률 · 사다리 각도 · 풍속별 작업중지 · 폭염 체감온도
   입력값은 저장하지 않는다. 기준은 산업안전보건기준에 관한 규칙·고용노동부 가이드 (참고용) */
(function safetyCalc() {
  const grid = document.getElementById("scGrid"); if (!grid) return;
  let built = false;
  const f1 = (x, d = 1) => (isFinite(x) ? Number(x).toLocaleString("ko-KR", { maximumFractionDigits: d, minimumFractionDigits: d }) : "–");
  const num = (id) => { const v = parseFloat(String(document.getElementById(id).value).replace(",", ".")); return isFinite(v) ? v : NaN; };
  const lvl = (k, t) => `<span class="kc-lv kc-${k}">${t}</span>`;
  const card = (id, ic, title, sub, body) => `<div class="kc-card" id="${id}"><div class="kc-h"><span class="kc-ic">${ic}</span><div><b>${title}</b><small>${sub}</small></div></div>${body}<div class="kc-out" id="${id}Out"></div></div>`;
  const inp = (id, label, val, unit, attrs = "") => `<label class="kc-in"><span>${label}</span><span class="kc-f"><input id="${id}" type="number" inputmode="decimal" value="${val}" ${attrs}><em>${unit}</em></span></label>`;

  function build() {
    built = true;
    grid.innerHTML =
      card("scSling", '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="#f2a93b" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2v3"/><circle cx="12" cy="6.5" r="1.6"/><path d="M12 8.2v4.3"/><path d="M12 12.5c0 0 4.5 0 4.5 4.3a4.5 4.5 0 0 1-9 0V15"/><path d="M6 15.6l1.5-1.5 1.5 1.5"/></svg>', "줄걸이 장력", "매다는 각도에 따라 한 줄에 걸리는 힘",
        `<div class="kc-row">${inp("slW", "짐 무게", 5, "t", 'min="0" step="0.1"')}${inp("slA", "두 줄 사이 각도", 60, "°", 'min="0" max="170" step="5"')}</div>
         <div class="kc-row"><label class="kc-in"><span>줄 수</span><span class="kc-f"><select id="slN"><option value="1">1줄</option><option value="2" selected>2줄</option><option value="3">3줄</option><option value="4">4줄</option></select></span></label>${inp("slWll", "줄 1개 사용하중 (선택)", "", "t", 'min="0" step="0.1" placeholder="예: 3.2"')}</div>
         <input type="range" id="slR" min="0" max="150" step="5" value="60" class="kc-range" aria-label="각도">`) +
      card("scCrane", "🏗️", "크레인 정격하중 사용률", "작업반경의 정격하중 대비 실제 들어 올리는 무게",
        `<div class="kc-row">${inp("crR", "정격하중 (그 반경에서)", 20, "t", 'min="0" step="0.1"')}${inp("crL", "짐 무게", 12, "t", 'min="0" step="0.1"')}</div>
         <div class="kc-row">${inp("crH", "훅·줄걸이 용구 무게", 0.8, "t", 'min="0" step="0.1"')}<div class="kc-hint">정격하중은 <b>붐 길이·작업반경</b>에 맞는 값을 하중표에서 읽어 넣으세요.</div></div>`) +
      card("scLadder", '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="#f2a93b" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M7 2v20M17 2v20M7 6h10M7 10.5h10M7 15h10M7 19.5h10"/></svg>', "사다리 설치 각도", "75° (밑에서 4 : 1) 기준 — 벽에서 얼마나 띄울까",
        `<div class="kc-row">${inp("ldH", "기대는 높이 (바닥 → 걸치는 곳)", 4, "m", 'min="0" step="0.1"')}${inp("ldL", "또는 사다리 길이", "", "m", 'min="0" step="0.1" placeholder="길이로 계산"')}</div>`) +
      card("scWind", "🌬️", "풍속별 작업중지", "순간풍속(돌풍)을 넣으면 멈춰야 할 작업을 보여 줘요",
        `<div class="kc-row">${inp("wdV", "순간풍속", 8, "m/s", 'min="0" step="0.5"')}<div class="kc-btns"><button type="button" class="kc-btn" id="wdNow">📍 비스마야 지금</button><button type="button" class="kc-btn" id="wdMax">24시간 최대 돌풍</button></div></div>`) +
      card("scHeat", "🌡️", "폭염 체감온도 · 휴식", "기온과 습도로 체감온도를 계산해 휴식 기준을 알려 줘요",
        `<div class="kc-row">${inp("htT", "기온", 38, "°C", 'step="0.5"')}${inp("htH", "상대습도", 25, "%", 'min="1" max="100" step="1"')}</div>
         <div class="kc-row"><div class="kc-btns"><button type="button" class="kc-btn" id="htNow">📍 비스마야 지금 날씨 넣기</button></div></div>`);
    ["slW", "slA", "slN", "slWll"].forEach((id) => document.getElementById(id).addEventListener("input", sling));
    document.getElementById("slR").addEventListener("input", (e) => { document.getElementById("slA").value = e.target.value; sling(); });
    document.getElementById("slA").addEventListener("input", (e) => { document.getElementById("slR").value = e.target.value; });
    ["crR", "crL", "crH"].forEach((id) => document.getElementById(id).addEventListener("input", crane));
    ["ldH", "ldL"].forEach((id) => document.getElementById(id).addEventListener("input", (e) => { if (e.target.value) document.getElementById(id === "ldH" ? "ldL" : "ldH").value = ""; ladder(); }));
    document.getElementById("wdV").addEventListener("input", wind);
    ["htT", "htH"].forEach((id) => document.getElementById(id).addEventListener("input", heat));
    document.getElementById("wdNow").onclick = () => fill("now");
    document.getElementById("wdMax").onclick = () => fill("max");
    document.getElementById("htNow").onclick = () => fill("heat");
    sling(); crane(); ladder(); wind(); heat();
  }

  // ---- 줄걸이: 한 줄 장력 = 무게 ÷ (부담하는 줄 수 × cos(각도/2)) · 3·4줄은 보수적으로 2줄이 받는다고 본다
  function sling() {
    const W = num("slW"), A = Math.min(170, Math.max(0, num("slA") || 0)), n = Number(document.getElementById("slN").value), wll = num("slWll");
    const ne = n === 1 ? 1 : 2, k = n === 1 ? 1 : 1 / Math.cos((A / 2) * Math.PI / 180), T = (W / ne) * k;
    const st = n === 1 ? lvl("ok", "1줄 걸이") : A <= 60 ? lvl("ok", "양호 · 60° 이하") : A <= 90 ? lvl("warn", "주의 · 60~90°") : A < 120 ? lvl("bad", "위험 · 90° 넘음 — 각도를 줄이세요") : lvl("stop", "금지 수준 · 장력 2배 이상");
    const use = isFinite(wll) && wll > 0 ? T / wll * 100 : NaN;
    // 그림: 훅에서 두 줄이 벌어져 짐을 매단 모습
    const h = 70, half = n === 1 ? 0 : Math.min(95, Math.tan((A / 2) * Math.PI / 180) * h);
    const svg = `<svg viewBox="0 0 220 120" class="kc-svg" aria-hidden="true"><circle cx="110" cy="14" r="7" fill="none" stroke="currentColor" stroke-width="3"/>
      ${n === 1 ? `<line x1="110" y1="21" x2="110" y2="${21 + h}" stroke="var(--amber)" stroke-width="3"/>` : `<line x1="110" y1="21" x2="${110 - half}" y2="${21 + h}" stroke="var(--amber)" stroke-width="3"/><line x1="110" y1="21" x2="${110 + half}" y2="${21 + h}" stroke="var(--amber)" stroke-width="3"/>
      <path d="M ${110 - 14 * Math.sin(A / 2 * Math.PI / 180)} ${21 + 14 * Math.cos(A / 2 * Math.PI / 180)} A 14 14 0 0 0 ${110 + 14 * Math.sin(A / 2 * Math.PI / 180)} ${21 + 14 * Math.cos(A / 2 * Math.PI / 180)}" fill="none" stroke="var(--cyan)" stroke-width="2"/><text x="110" y="50" text-anchor="middle" font-size="11" fill="var(--cyan)">${A}°</text>`}
      <rect x="${Math.max(8, 110 - half - 12)}" y="${21 + h}" width="${Math.min(204, 2 * half + 24)}" height="22" rx="3" fill="var(--panel-2)" stroke="currentColor" stroke-width="2"/><text x="110" y="${36 + h}" text-anchor="middle" font-size="11" fill="currentColor">${f1(W)} t</text></svg>`;
    document.getElementById("scSlingOut").innerHTML = !(W > 0) ? `<p class="kc-dim">짐 무게를 넣어 주세요.</p>` :
      `<div class="kc-res">${svg}<div><div class="kc-big">${f1(T, 2)} <small>t / 줄</small></div>${st}
        <p class="kc-dim">각도 계수 ×${f1(k, 2)} (0° 대비 ${f1((k - 1) * 100, 0)}% 더 걸림)${n > 2 ? " · 3·4줄 걸이는 하중이 고르게 나뉘지 않을 수 있어 2줄이 받는 것으로 보수적으로 계산" : ""}</p>
        ${isFinite(use) ? `<p>줄 사용하중 대비 <b class="${use > 100 ? "kc-t-bad" : use > 80 ? "kc-t-warn" : ""}">${f1(use, 0)}%</b>${use > 100 ? " — <b>줄이 약해요. 더 굵은 줄·줄 수 늘리기</b>" : ""}</p>` : ""}</div></div>
       <div class="kc-tbl">${[0, 30, 60, 90, 120].map((a) => `<span class="${Math.abs(a - A) < 15 && n > 1 ? "on" : ""}">${a}° <b>×${f1(1 / Math.cos(a / 2 * Math.PI / 180), 2)}</b></span>`).join("")}</div>`;
  }
  // ---- 크레인 사용률
  function crane() {
    const R = num("crR"), L = num("crL"), H = num("crH") || 0, tot = L + H, u = tot / R * 100;
    const st = u > 100 ? lvl("stop", "인양 금지 — 정격하중 초과") : u > 90 ? lvl("bad", "매우 높음 — 인양계획 재검토") : u > 75 ? lvl("warn", "중량물 인양 — 작업계획서·신호수·감독자 입회") : lvl("ok", "보통");
    document.getElementById("scCraneOut").innerHTML = !(R > 0 && L >= 0) ? `<p class="kc-dim">정격하중과 짐 무게를 넣어 주세요.</p>` :
      `<div class="kc-big">${f1(u, 0)}<small>%</small></div><div class="kc-bar"><b style="width:${Math.min(100, u)}%" class="${u > 90 ? "bad" : u > 75 ? "warn" : "ok"}"></b><i style="left:75%"></i><i style="left:90%"></i></div>${st}
       <p class="kc-dim">들어 올리는 총 무게 ${f1(tot, 2)} t (짐 ${f1(L, 2)} + 훅·용구 ${f1(H, 2)}) · 정격하중 ${f1(R, 2)} t · 75%·90% 구분선은 일반적인 현장 기준이에요.</p>`;
  }
  // ---- 사다리: 75° → 밑 거리 = 높이 ÷ 4 (정확히는 높이 × cot75° = 0.268) · 걸치는 곳 위로 60cm 이상
  function ladder() {
    const H0 = num("ldH"), L0 = num("ldL"), r = 75 * Math.PI / 180;
    let H, base, L;
    if (H0 > 0) { H = H0; base = H / Math.tan(r); L = H / Math.sin(r) + 0.6; }
    else if (L0 > 0) { L = L0; H = (L - 0.6) * Math.sin(r); base = (L - 0.6) * Math.cos(r); }
    const out = document.getElementById("scLadderOut");
    if (!(H > 0)) { out.innerHTML = `<p class="kc-dim">높이나 사다리 길이를 넣어 주세요.</p>`; return; }
    const s = 80 / Math.max(H, 1), bx = 40, by = 100, tx = bx, ty = by - H * s, lx = bx + base * s;
    out.innerHTML = `<div class="kc-res"><svg viewBox="0 0 200 122" class="kc-svg" aria-hidden="true"><line x1="${bx}" y1="6" x2="${bx}" y2="${by}" stroke="currentColor" stroke-width="4"/><line x1="10" y1="${by}" x2="190" y2="${by}" stroke="currentColor" stroke-width="2"/>
        <line x1="${lx}" y1="${by}" x2="${tx}" y2="${ty - 0.6 * s * 0.96}" stroke="var(--amber)" stroke-width="4"/><line x1="${bx}" y1="${by + 6}" x2="${lx}" y2="${by + 6}" stroke="var(--cyan)" stroke-width="2"/>
        <text x="${(bx + lx) / 2}" y="${by + 18}" font-size="10" text-anchor="middle" fill="var(--cyan)">${f1(base, 2)} m</text><text x="${lx + 6}" y="${by - 6}" font-size="10" fill="currentColor">75°</text></svg>
      <div><div class="kc-big">${f1(base, 2)} <small>m 띄우기</small></div>${lvl("ok", "벽에서 사다리 발까지")}
      <p>필요한 사다리 길이 <b>${f1(L, 1)} m 이상</b> (걸치는 곳 위로 60cm 더)<br>닿는 높이 ${f1(H, 2)} m</p></div></div>
      <p class="kc-dim">어림셈: <b>높이 4m마다 1m</b> 띄우기 · 기울기는 75° 이하 (산업안전보건기준에 관한 규칙 제24조) · 미끄럼 방지 발판·상단 고정 확인</p>`;
  }
  // ---- 풍속 (순간풍속 m/s)
  const WIND = [
    [10, "철골 세우기·해체 작업", "풍속 10m/s 이상이면 중지 (기준규칙 제383조)", ">="],
    [10, "타워크레인 설치·수리·점검·해체", "순간풍속 10m/s 넘으면 중지 (제37조)", ">"],
    [12.5, "고소작업대 (MEWP)", "보통 12.5m/s 넘으면 사용 중지 — 장비 명판·매뉴얼 기준 확인", ">"],
    [20, "타워크레인 운전 작업", "순간풍속 20m/s 넘으면 중지 (제37조)", ">"],
    [30, "옥외 주행 크레인", "순간풍속 30m/s 넘는 바람 예상 시 이탈방지 조치, 분 뒤에는 점검 (제140·143조)", ">"],
    [35, "건설용 리프트·승강기", "순간풍속 35m/s 넘는 바람 예상 시 받침 늘리는 등 붕괴 방지 (제154조)", ">"],
  ];
  function wind() {
    const v = num("wdV"), out = document.getElementById("scWindOut");
    if (!(v >= 0)) { out.innerHTML = `<p class="kc-dim">순간풍속을 넣어 주세요.</p>`; return; }
    const feel = v < 5 ? "나뭇잎이 흔들리는 정도" : v < 10 ? "작은 나무가 흔들리고 먼지가 날림" : v < 14 ? "큰 나뭇가지가 흔들리고 우산 쓰기 어려움" : v < 20 ? "걷기 어렵고 작은 가지가 부러짐" : "지붕·간판이 날아갈 수 있는 강풍";
    const hit = WIND.filter(([t, , , op]) => (op === ">=" ? v >= t : v > t));
    out.innerHTML = `<div class="kc-big">${f1(v, 1)} <small>m/s · ${f1(v * 3.6, 0)} km/h</small></div><p class="kc-dim">${feel}</p>
      <ul class="kc-list">${WIND.map(([t, n, d, op]) => { const on = op === ">=" ? v >= t : v > t; return `<li class="${on ? "stop" : ""}">${on ? "⛔" : "✅"} <b>${n}</b> <small>${d}</small></li>`; }).join("")}</ul>
      ${hit.length ? "" : `<p class="kc-dim">법정 중지 기준에는 안 걸려요. 그래도 <b>이동식 크레인·고소작업</b>은 장비 매뉴얼의 허용 풍속을 확인하세요.</p>`}
      <p class="kc-dim">비·눈·바람 등 악천후로 위험이 예상되면 기준 풍속 아래라도 작업을 멈출 수 있어요 (제37조).</p>`;
  }
  // ---- 폭염: 기상청 여름철 체감온도 (Stull 습구온도) · 고용노동부 단계
  function heat() {
    const Ta = num("htT"), RH = Math.min(100, Math.max(1, num("htH"))), out = document.getElementById("scHeatOut");
    if (!isFinite(Ta) || !isFinite(RH)) { out.innerHTML = `<p class="kc-dim">기온과 습도를 넣어 주세요.</p>`; return; }
    const at = Math.atan;
    const Tw = Ta * at(0.151977 * Math.sqrt(RH + 8.313659)) + at(Ta + RH) - at(RH - 1.67633) + 0.00391838 * Math.pow(RH, 1.5) * at(0.023101 * RH) - 4.686035;
    const F = -0.2442 + 0.55399 * Tw + 0.45535 * Ta - 0.0022 * Tw * Tw + 0.00278 * Tw * Ta + 3.0;
    const L = F >= 38 ? ["stop", "위험", "매시간 15분 이상 휴식 · 14~17시 옥외작업 중지 (긴급작업 제외)"] : F >= 35 ? ["bad", "경고", "매시간 10~15분 휴식 · 14~17시 무더위 시간대 작업시간 조정"] : F >= 33 ? ["warn", "주의", "2시간마다 20분 이상 휴식 (법정 의무) · 가능하면 매시간 10분"] : F >= 31 ? ["note", "관심", "물·그늘·휴식 준비 · 작업자 건강 상태 확인"] : ["ok", "정상", "평소처럼 물 자주 마시기"];
    out.innerHTML = `<div class="kc-big">${f1(F, 1)}<small>°C 체감</small></div>${lvl(L[0], "폭염 " + L[1])}<p><b>${L[2]}</b></p>
      <div class="kc-bar heat"><b style="width:${Math.max(0, Math.min(100, (F - 25) / 20 * 100))}%"></b>${[31, 33, 35, 38].map((x) => `<i style="left:${(x - 25) / 20 * 100}%" title="${x}°C"></i>`).join("")}</div>
      <p class="kc-dim">단계: 관심 31 · 주의 33 · 경고 35 · 위험 38℃ (체감온도) · 물·그늘·휴식 3대 수칙 · 체감온도 33℃ 이상이면 2시간마다 20분 이상 휴식이 법정 의무예요 (2025.7 시행). 이라크처럼 건조하면 체감온도가 실제 기온보다 낮게 나올 수 있으니 햇볕 아래 작업은 한 단계 높여 보세요.</p>`;
  }
  // ---- 비스마야 현재 날씨 넣기 (open-meteo)
  let wxCache = null;
  async function fill(kind) {
    try {
      if (!wxCache || Date.now() - wxCache.at > 10 * 60000) {
        const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${BISMAYAH_LAT}&longitude=${BISMAYAH_LON}&wind_speed_unit=ms&current=temperature_2m,relative_humidity_2m,wind_gusts_10m&hourly=wind_gusts_10m&forecast_hours=24&timezone=Asia%2FBaghdad`);
        const d = await r.json(); const hs = ((d.hourly && d.hourly.wind_gusts_10m) || []).filter((x) => x != null);
        wxCache = { at: Date.now(), t: d.current.temperature_2m, h: d.current.relative_humidity_2m, g: d.current.wind_gusts_10m, gmax: hs.length ? Math.max(...hs) : null };
      }
      const w = wxCache;
      if (kind === "heat") { document.getElementById("htT").value = w.t; document.getElementById("htH").value = w.h; heat(); }
      else { const v = kind === "max" ? w.gmax : w.g; if (v == null) throw new Error("no data"); document.getElementById("wdV").value = Math.round(v * 10) / 10; wind(); }
    } catch (e) { alert("지금 날씨를 불러오지 못했어요. 숫자를 직접 넣어 주세요."); }
  }
  const open = () => { if (!built) build(); };
  document.querySelectorAll('.tab-btn[data-view="view-calc"]').forEach((b) => b.addEventListener("click", open));
  if (document.getElementById("view-calc").classList.contains("active")) open();
})();

/* ===================== 안전표지 사전 (안전 > 안전표지 사전) =====================
   산업안전보건법 시행규칙 [별표 6] 안전보건표지 (그림: 별표 6 원본을 다듬은 assets/signs/번호.webp)
   용도·사용장소 예시: 구 산업안전보건기준 [별표 2] · 한국어·English·العربية */
(function safetySigns() {
  const gridEl = document.getElementById("sgGrid"); if (!gridEl) return;
  const K = { no: "금지표지", warn: "경고표지", must: "지시표지", info: "안내표지", staff: "관계자외 출입금지", ghs: "GHS 그림문자 (화학물질)" };
  const KD = {
    no: "흰 바탕 · 빨간 원과 사선 · 검은 그림 — 하면 안 되는 행동",
    warn: "노란 바탕 · 검은 삼각형 테두리 (화학물질은 흰 바탕 · 빨간 마름모) — 위험이 있는 곳·물질",
    must: "파란 바탕 · 흰 그림 — 반드시 해야 하는 것 (보호구 착용)",
    info: "녹색 바탕 · 흰 그림 (녹십자는 흰 바탕 · 녹색) — 안전·응급 시설 위치",
    staff: "흰 바탕 · 검은 글씨 — 허가받은 사람만 들어가는 곳",
    ghs: "흰 바탕 · 빨간 마름모 테두리 · 검은 그림 — 화학물질 용기·MSDS·경고표지에 쓰는 국제 공통 그림 (GHS)",
  };
  // [번호, 종류, 한국어, English, العربية, 용도·사용장소, 사용장소 예시]
  const S = [
    ["101", "no", "출입금지", "No entry", "ممنوع الدخول", "출입을 통제해야 할 장소", "조립·해체 작업장 입구"],
    ["102", "no", "보행금지", "No pedestrians", "ممنوع مرور المشاة", "사람이 걸어 다녀서는 안 될 장소", "중장비 운전 작업장"],
    ["103", "no", "차량통행금지", "No vehicles", "ممنوع مرور المركبات", "운반기기·차량의 통행을 금지해야 할 장소", "집단 보행 장소"],
    ["104", "no", "사용금지", "Do not use", "ممنوع الاستخدام", "수리·고장 등으로 만지거나 작동시키면 안 되는 기계·기구·설비", "고장 난 기계"],
    ["105", "no", "탑승금지", "No riding", "ممنوع الركوب", "엘리베이터 등에 타거나 어떤 장소에 올라가는 것을 금지", "고장 난 엘리베이터"],
    ["106", "no", "금연", "No smoking", "ممنوع التدخين", "담배를 피워서는 안 될 장소", "사무실·숙소·위험물 근처"],
    ["107", "no", "화기금지", "No open flames", "ممنوع استخدام اللهب المكشوف", "화재 염려가 있어 불을 다루면 안 되는 장소", "화학물질 취급 장소"],
    ["108", "no", "물체이동금지", "Do not move", "ممنوع تحريك الأشياء", "정리정돈된 물체나 움직이면 안 되는 물체를 지켜야 할 장소", "절전 스위치 옆"],
    ["201", "warn", "인화성물질 경고", "Flammable material", "خطر: مواد قابلة للاشتعال", "불을 극히 주의해야 하는 물질이 있는 장소", "휘발유 저장탱크"],
    ["202", "warn", "산화성물질 경고", "Oxidizing material", "خطر: مواد مؤكسدة", "가열·압축하거나 강산·알칼리를 더하면 강한 산화성을 띠는 물질이 있는 장소", "질산 저장탱크"],
    ["203", "warn", "폭발성물질 경고", "Explosive material", "خطر: مواد متفجرة", "폭발성 물질이 있는 장소", "폭발물 저장실"],
    ["204", "warn", "급성독성물질 경고", "Acute toxic material", "خطر: مواد سامة", "급성 독성 물질이 있는 장소", "농약 제조·보관소"],
    ["205", "warn", "부식성물질 경고", "Corrosive material", "خطر: مواد أكّالة", "몸이나 물체에 닿으면 부식시키는 물질이 있는 장소", "황산 저장소"],
    ["206", "warn", "방사성물질 경고", "Radioactive material", "خطر: مواد مشعة", "방사능 물질이 있는 장소", "방사성 동위원소 사용실"],
    ["207", "warn", "고압전기 경고", "High voltage", "خطر: جهد كهربائي عالٍ", "고전압이 흐르는 장소", "감전 염려 지역 입구"],
    ["208", "warn", "매달린 물체 경고", "Overhead / suspended load", "خطر: حمولة معلّقة", "머리 위에 크레인 등으로 매달린 물체가 있는 장소", "크레인이 있는 작업장 입구"],
    ["209", "warn", "낙하물 경고", "Falling objects", "خطر: سقوط أجسام", "돌·블록 등 떨어질 염려가 있는 물체가 있는 장소", "비계 설치 장소 입구"],
    ["210", "warn", "고온 경고", "High temperature", "خطر: درجة حرارة عالية", "높은 열을 내는 물체나 온도가 아주 높은 장소", "주물 작업장 입구"],
    ["211", "warn", "저온 경고", "Low temperature", "خطر: درجة حرارة منخفضة", "아주 차가운 물체나 온도가 아주 낮은 장소", "냉동 작업장 입구"],
    ["212", "warn", "몸균형상실 경고", "Loss of balance (slip / trip)", "خطر: فقدان التوازن", "미끄러운 곳 등 넘어지기 쉬운 장소", "경사진 통로 입구"],
    ["213", "warn", "레이저광선 경고", "Laser beam", "خطر: أشعة ليزر", "레이저 광선에 노출될 우려가 있는 장소", "레이저 실험실 입구"],
    ["214", "warn", "발암성·변이원성·생식독성·전신독성·호흡기과민성 물질 경고", "Health hazard (carcinogen, mutagen etc.)", "خطر: مواد مسرطنة وضارة بالصحة", "몸에 오래 해로운 물질이 있는 장소", "납 분진 발생 장소"],
    ["215", "warn", "위험장소 경고", "Danger area", "خطر: منطقة خطرة", "그 밖의 위험한 물체가 있는 장소", "맨홀 앞 · 고열 금속찌꺼기 폐기 장소"],
    ["301", "must", "보안경 착용", "Wear safety goggles", "يجب ارتداء نظارات السلامة", "보안경을 써야만 작업·출입할 수 있는 장소", "그라인더 작업장 입구"],
    ["302", "must", "방독마스크 착용", "Wear gas mask", "يجب ارتداء قناع الغاز", "방독마스크를 써야만 작업·출입할 수 있는 장소", "유해물질 작업장 입구"],
    ["303", "must", "방진마스크 착용", "Wear dust mask", "يجب ارتداء قناع الغبار", "방진마스크를 써야만 작업·출입할 수 있는 장소", "분진이 많은 곳"],
    ["304", "must", "보안면 착용", "Wear face shield", "يجب ارتداء واقي الوجه", "보안면을 써야만 작업·출입할 수 있는 장소", "용접실 입구"],
    ["305", "must", "안전모 착용", "Wear safety helmet", "يجب ارتداء خوذة السلامة", "안전모를 써야만 작업·출입할 수 있는 장소", "갱도 입구 · 건설현장"],
    ["306", "must", "귀마개 착용", "Wear ear protection", "يجب ارتداء واقيات الأذن", "소음 장소 등 귀마개를 해야만 작업·출입할 수 있는 장소", "판금 작업장 입구"],
    ["307", "must", "안전화 착용", "Wear safety shoes", "يجب ارتداء حذاء السلامة", "안전화를 신어야만 작업·출입할 수 있는 장소", "채탄 작업장 입구 · 건설현장"],
    ["308", "must", "안전장갑 착용", "Wear safety gloves", "يجب ارتداء قفازات السلامة", "안전장갑을 껴야만 작업·출입할 수 있는 장소", "고온·저온 취급 작업장 입구"],
    ["309", "must", "안전복 착용", "Wear protective clothing", "يجب ارتداء ملابس واقية", "방열복·방한복 등 안전복을 입어야만 작업·출입할 수 있는 장소", "단조 작업장 입구"],
    ["401", "info", "녹십자표지", "Safety first (green cross)", "شعار السلامة (الصليب الأخضر)", "안전 의식을 높이기 위해 필요한 장소", "공사장 등 사람이 많이 보는 장소"],
    ["402", "info", "응급구호표지", "First aid", "الإسعافات الأولية", "응급구호 설비가 있는 장소", "위생구호실 앞"],
    ["403", "info", "들것", "Stretcher", "نقالة", "구호를 위한 들것이 있는 장소", "위생구호실 앞"],
    ["404", "info", "세안장치", "Eyewash station", "محطة غسل العيون", "세안장치가 있는 장소", "위생구호실 앞 · 약품 취급 장소"],
    ["405", "info", "비상용기구", "Emergency equipment", "معدات الطوارئ", "비상용 기구가 있는 장소", "비상용 기구 보관 장소"],
    ["406", "info", "비상구", "Emergency exit", "مخرج الطوارئ", "비상 출입구", "비상구 위"],
    ["407", "info", "좌측비상구", "Emergency exit (left)", "مخرج الطوارئ (يسار)", "비상구가 왼쪽에 있음을 알려야 하는 장소", "통로·복도"],
    ["408", "info", "우측비상구", "Emergency exit (right)", "مخرج الطوارئ (يمين)", "비상구가 오른쪽에 있음을 알려야 하는 장소", "통로·복도"],
    ["GHS01", "ghs", "폭발성 · 자기반응성 · 유기과산화물", "Explosives", "متفجرات", "폭발하거나 열·충격·마찰로 폭발적으로 분해될 수 있는 물질", "화약·발파 자재, 일부 유기과산화물"],
    ["GHS02", "ghs", "인화성 · 물반응성 · 자연발화성 · 자기발열성", "Flammables", "مواد قابلة للاشتعال", "불이 잘 붙거나 물·공기와 닿으면 불이 나는 물질", "휘발유·시너·LPG·아세틸렌·페인트"],
    ["GHS03", "ghs", "산화성", "Oxidizers", "مواد مؤكسدة", "다른 물질을 더 잘 타게 만들거나 불을 키우는 물질", "산소, 과산화수소, 질산"],
    ["GHS04", "ghs", "고압가스", "Gases under pressure", "غازات مضغوطة", "용기 안에 압축·액화된 가스 — 가열하면 터지거나 차가운 가스로 동상", "산소·질소·아르곤·CO₂ 실린더"],
    ["GHS05", "ghs", "금속부식성 · 피부부식성 · 심한 눈 손상성", "Corrosives", "مواد أكّالة", "피부·눈에 화상을 입히거나 금속을 녹이는 물질", "황산·염산·가성소다, 배터리액"],
    ["GHS06", "ghs", "급성독성", "Acute toxicity (severe)", "سمية حادة", "조금만 먹거나 들이마시거나 피부에 닿아도 생명이 위험한 물질", "농약, 시안화물, 일부 살충제"],
    ["GHS07", "ghs", "경고 (자극성 · 유해성)", "Irritant / harmful", "تحذير: مهيّج / ضار", "피부·눈 자극, 졸음·어지러움 등 비교적 덜 심한 유해성", "세제, 일부 용제·접착제"],
    ["GHS08", "ghs", "호흡기과민성 · 발암성 · 생식세포변이원성 · 생식독성 · 특정표적장기독성", "Health hazard", "خطر على الصحة", "오래 노출되면 암·장기 손상·생식 독성 등을 일으킬 수 있는 물질", "벤젠, 석면, 납, 일부 용제"],
    ["GHS09", "ghs", "수생환경유해성", "Hazardous to the aquatic environment", "خطر على البيئة المائية", "물에 흘러들면 물고기·수생 생물에 해로운 물질", "폐유, 일부 살충제·방부제"],
    ["501", "staff", "허가대상물질 작업장", "Authorized persons only — permitted substance work area", "للمصرّح لهم فقط — منطقة عمل بمواد خاضعة للترخيص", "허가대상물질을 제조·사용·보관하는 작업장", "관계자외 출입금지 · (허가물질 명칭) 제조/사용/보관 중 · 보호구/보호복 착용 · 흡연 및 음식물 섭취 금지"],
    ["502", "staff", "석면취급/해체 작업장", "Authorized persons only — asbestos work area", "للمصرّح لهم فقط — منطقة أعمال الأسبستوس", "석면을 취급하거나 해체하는 작업장", "관계자외 출입금지 · 석면 취급/해체 중 · 보호구/보호복 착용 · 흡연 및 음식물 섭취 금지"],
    ["503", "staff", "금지대상물질의 취급 실험실 등", "Authorized persons only — prohibited substance laboratory", "للمصرّح لهم فقط — مختبر المواد المحظورة", "금지대상물질을 취급하는 실험실 등", "관계자외 출입금지 · 발암물질 취급 중 · 보호구/보호복 착용 · 흡연 및 음식물 섭취 금지"],
  ];
  const signHtml = (s, big) => `<div class="sg-plate${big ? " big" : ""}${s[1] === "staff" ? " tall" : ""}"><img src="assets/signs/${s[0].toLowerCase()}.webp?v=2" alt="${escapeHtml(s[2])} 표지" loading="lazy" decoding="async"></div>`;
  let kind = "all", q = "", built = false, list = S, cur = 0, pv = null;
  function draw() {
    const t = q.trim().toLowerCase();
    list = S.filter((s) => (kind === "all" || s[1] === kind) && (!t || (s[0] + " " + s[2] + " " + s[3] + " " + s[4] + " " + s[5] + " " + s[6]).toLowerCase().includes(t)));
    gridEl.innerHTML = list.length ? list.map((s, i) => `<button type="button" class="sg-card k-${s[1]}" data-i="${i}"><span class="sg-no">${s[0]}</span>${signHtml(s)}<b>${escapeHtml(s[2])}</b><span class="sg-en">${escapeHtml(s[3])}</span><span class="sg-ar" lang="ar" dir="rtl">${escapeHtml(s[4])}</span></button>`).join("") : `<p class="kc-dim">찾는 표지가 없어요.</p>`;
  }
  function show(i) {
    if (!list.length) return; cur = (i + list.length) % list.length; const s = list[cur];
    if (!pv) {
      pv = document.createElement("div"); pv.className = "sa-pv-bg sg-pv-bg";
      pv.addEventListener("click", (e) => { if (e.target === pv || e.target.closest(".sa-pv-x")) pv.hidden = true; else if (e.target.closest("[data-sg]")) show(cur + Number(e.target.closest("[data-sg]").dataset.sg)); });
      document.addEventListener("keydown", (e) => { if (!pv || pv.hidden) return; if (e.key === "Escape") pv.hidden = true; if (e.key === "ArrowRight") show(cur + 1); if (e.key === "ArrowLeft") show(cur - 1); });
      document.body.appendChild(pv);
    }
    pv.innerHTML = `<div class="sa-pv sg-pv" role="dialog" aria-modal="true"><div class="sa-pv-h"><span class="sg-k k-${s[1]}">${K[s[1]]} · ${s[0]}</span><span class="sa-pv-n">${cur + 1} / ${list.length}</span><button type="button" class="sa-pv-x" aria-label="닫기">✕</button></div>
      <div class="sg-pv-body">${signHtml(s, true)}<div class="sg-pv-t"><div class="sg-pv-ko">${escapeHtml(s[2])}</div><div class="sg-pv-en">${escapeHtml(s[3])}</div><div class="sg-pv-ar" lang="ar" dir="rtl">${escapeHtml(s[4])}</div></div></div>
      <dl class="sg-pv-dl"><dt>용도·사용장소</dt><dd>${escapeHtml(s[5])}</dd><dt>${s[1] === "staff" ? "표지 문구" : "사용장소 예시"}</dt><dd>${escapeHtml(s[6])}</dd><dt>색채</dt><dd>${escapeHtml(KD[s[1]])}</dd></dl>
      <div class="sa-pv-f"><button type="button" data-sg="-1">‹ 이전</button><button type="button" data-sg="1">다음 ›</button></div></div>`;
    pv.hidden = false;
  }
  function build() {
    built = true;
    document.getElementById("sgChips").innerHTML = [["all", "전체"]].concat(Object.entries(K)).map(([k, n]) => `<button type="button" class="sg-chip${k === kind ? " on" : ""}" data-k="${k}">${n} <small>${k === "all" ? S.length : S.filter((s) => s[1] === k).length}</small></button>`).join("");
    document.getElementById("sgChips").addEventListener("click", (e) => { const b = e.target.closest("[data-k]"); if (!b) return; kind = b.dataset.k; document.querySelectorAll("#sgChips .sg-chip").forEach((x) => x.classList.toggle("on", x === b)); draw(); });
    document.getElementById("sgQ").addEventListener("input", (e) => { q = e.target.value; draw(); });
    gridEl.addEventListener("click", (e) => { const c = e.target.closest(".sg-card"); if (c) show(Number(c.dataset.i)); });
    // 표지 크기 계산 (기본모형 규격: L = 표지를 알아봐야 하는 거리)
    const sz = () => {
      const L = parseFloat(document.getElementById("sgL").value) * 100; const o = document.getElementById("sgSizeOut");
      if (!(L > 0)) { o.innerHTML = ""; return; }
      const c = (x) => (Math.ceil(x * 10) / 10).toLocaleString("ko-KR") + " cm";
      o.innerHTML = [["k-no", "금지표지 (원)", "지름 d ≥ 0.025L", c(0.025 * L)], ["k-warn", "경고표지 (삼각형)", "한 변 a ≥ 0.034L", c(0.034 * L)], ["k-warn", "경고표지 (화학물질 마름모)", "한 변 a ≥ 0.025L", c(0.025 * L)], ["k-must", "지시표지 (원)", "지름 d ≥ 0.025L", c(0.025 * L)], ["k-info", "안내표지 (정사각형)", "한 변 b ≥ 0.0224L", c(0.0224 * L)], ["k-info", "안내표지 (직사각형)", "가로×세로 ≥ 0.0005L²", (Math.ceil(0.0005 * L * L)).toLocaleString("ko-KR") + " cm²"]]
        .map(([k, n, f, v]) => `<div class="sg-sz ${k}"><span>${n}</span><small>${f}</small><b>${v}</b></div>`).join("");
    };
    document.getElementById("sgL").addEventListener("input", sz); sz();
    draw();
  }
  const open = () => { if (!built) build(); };
  document.querySelectorAll('.tab-btn[data-view="view-signs"]').forEach((b) => b.addEventListener("click", open));
  if (document.getElementById("view-signs").classList.contains("active")) open();
})();

/* ===================== 안전 한영사전 (안전 > 안전 한영사전) =====================
   안전보건공단 「산업안전보건 한영사전」(2021) 3,218개 용어 · safety-dict.json
   한국어(띄어쓰기 무시)·영어 모두 검색 · 영어 뜻 누르면 복사 · 🔊 발음 (브라우저 음성) */
(function safetyDict() {
  const listEl = document.getElementById("kdList"); if (!listEl) return;
  let T = null, loading = null, q = "", idx = "", shown = 60;
  const INDEX = ["가", "나", "다", "라", "마", "바", "사", "아", "자", "차", "카", "타", "파", "하", "A–Z"];
  const FEAT = ["비계", "안전대", "추락", "개구부", "작업발판", "안전난간", "밀폐공간", "감전", "접지", "크레인", "지게차", "고소작업대", "위험성평가", "작업허가", "보호구", "안전모", "안전화", "중대재해", "작업중지", "소화기", "응급처치", "열사병", "근골격계질환", "잠금장치"];
  const nk = (s) => String(s).replace(/\s+/g, "").toLowerCase();
  // 한글 첫 글자의 초성 묶음 (가~하) · 영문·숫자는 A–Z
  const CHO = ["가", "가", "나", "다", "다", "라", "마", "바", "바", "사", "사", "아", "자", "자", "차", "카", "타", "파", "하"];
  const group = (k) => { const c = k.charCodeAt(0); return c >= 0xac00 && c <= 0xd7a3 ? CHO[Math.floor((c - 0xac00) / 588)] : "A–Z"; };
  const hl = (t, w) => { if (!w) return escapeHtml(t); const i = t.toLowerCase().indexOf(w.toLowerCase()); return i < 0 ? escapeHtml(t) : escapeHtml(t.slice(0, i)) + "<mark>" + escapeHtml(t.slice(i, i + w.length)) + "</mark>" + escapeHtml(t.slice(i + w.length)); };
  function load() {
    if (T) return Promise.resolve(T);
    return loading || (loading = fetch("safety-dict.json").then((r) => r.json()).then((d) => {
      T = d.terms.map(([k, e]) => ({ k, e, kn: nk(k), el: e.toLowerCase(), g: group(k) }));
      document.getElementById("kdN").textContent = T.length.toLocaleString();
      return T;
    }));
  }
  function search() {
    const w = q.trim(), wn = nk(w), wl = w.toLowerCase();
    let rows;
    if (w) {
      rows = T.map((t) => {
        let r = 9;
        if (t.kn === wn || t.el === wl) r = 0;
        else if (t.kn.startsWith(wn)) r = 1;
        else if (new RegExp("(^|[^a-z])" + wl.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).test(t.el)) r = 2;
        else if (t.kn.includes(wn)) r = 3;
        else if (t.el.includes(wl)) r = 4;
        return r < 9 ? { t, r } : null;
      }).filter(Boolean).sort((a, b) => a.r - b.r || a.t.k.length - b.t.k.length || a.t.k.localeCompare(b.t.k, "ko")).map((x) => x.t);
    } else rows = idx ? T.filter((t) => t.g === idx) : [];
    return rows;
  }
  function draw() {
    if (!T) return;
    const rows = search(), w = q.trim();
    document.getElementById("kdFeat").hidden = !!(w || idx);
    document.getElementById("kdMeta").innerHTML = w ? `<b>"${escapeHtml(w)}"</b> 검색 결과 ${rows.length.toLocaleString()}개` : idx ? `<b>${idx}</b> 로 시작하는 용어 ${rows.length.toLocaleString()}개` : "";
    if (!w && !idx) { listEl.innerHTML = ""; document.getElementById("kdMore").hidden = true; return; }
    listEl.innerHTML = rows.length ? rows.slice(0, shown).map((t) => `<div class="kd-row"><div class="kd-ko">${hl(t.k, w)}</div>
        <button type="button" class="kd-en" data-copy="${escapeHtml(t.e)}" title="눌러서 복사">${hl(t.e, w)}</button>
        <button type="button" class="kd-say" data-say="${escapeHtml(t.e)}" title="영어 발음 듣기" aria-label="발음">🔊</button></div>`).join("")
      : `<p class="kd-dim">찾는 용어가 없어요. 띄어쓰기를 빼거나 더 짧게 (예: "안전난간" → "난간") 찾아보세요.</p>`;
    document.getElementById("kdMore").hidden = rows.length <= shown;
    document.getElementById("kdMore").textContent = `더 보기 (${(rows.length - shown).toLocaleString()}개 남음)`;
  }
  function featured() {
    const m = {}; T.forEach((t) => { if (!m[t.kn]) m[t.kn] = t; });
    document.getElementById("kdFeat").innerHTML = `<div class="kd-feat-h">⭐ 현장에서 자주 쓰는 말</div><div class="kd-cards">` +
      FEAT.map((f) => m[nk(f)]).filter(Boolean).map((t) => `<button type="button" class="kd-card" data-copy="${escapeHtml(t.e)}" title="눌러서 영어 복사"><b>${escapeHtml(t.k)}</b><span>${escapeHtml(t.e)}</span></button>`).join("") + `</div>`;
  }
  function toast(msg) {
    let el = document.getElementById("kdToast");
    if (!el) { el = document.createElement("div"); el.id = "kdToast"; el.className = "kd-toast"; document.body.appendChild(el); }
    el.textContent = msg; el.classList.add("on"); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove("on"), 1600);
  }
  function build() {
    document.getElementById("kdIdx").innerHTML = INDEX.map((g) => `<button type="button" data-g="${g}">${g}</button>`).join("");
    document.getElementById("kdIdx").addEventListener("click", (e) => {
      const b = e.target.closest("[data-g]"); if (!b) return;
      idx = idx === b.dataset.g ? "" : b.dataset.g; q = ""; document.getElementById("kdQ").value = ""; shown = 60;
      document.querySelectorAll("#kdIdx button").forEach((x) => x.classList.toggle("on", x.dataset.g === idx)); draw();
    });
    let tm = null;
    document.getElementById("kdQ").addEventListener("input", (e) => { clearTimeout(tm); tm = setTimeout(() => { q = e.target.value; if (q.trim()) { idx = ""; document.querySelectorAll("#kdIdx button").forEach((x) => x.classList.remove("on")); } shown = 60; draw(); }, 120); });
    document.getElementById("kdMore").onclick = () => { shown += 120; draw(); };
    document.getElementById("view-dict").addEventListener("click", (e) => {
      const c = e.target.closest("[data-copy]"), s = e.target.closest("[data-say]");
      if (s) { try { const u = new SpeechSynthesisUtterance(s.dataset.say.replace(/:.*$/, "")); u.lang = "en-US"; u.rate = 0.9; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (er) { toast("이 브라우저는 발음 듣기를 지원하지 않아요"); } return; }
      if (c) { const v = c.dataset.copy; (navigator.clipboard ? navigator.clipboard.writeText(v) : Promise.reject()).then(() => toast("복사했어요 · " + v)).catch(() => toast(v)); }
    });
    // '/' 키로 검색칸 바로 가기 (사전 탭을 보고 있을 때만)
    document.addEventListener("keydown", (e) => { if (e.key === "/" && document.getElementById("view-dict").classList.contains("active") && document.activeElement.tagName !== "INPUT") { e.preventDefault(); document.getElementById("kdQ").focus(); } });
    featured(); draw();
  }
  let built = false;
  const open = () => { load().then(() => { if (!built) { built = true; build(); } setTimeout(() => document.getElementById("kdQ").focus(), 50); }).catch(() => { listEl.innerHTML = `<p class="kd-dim">사전을 불러오지 못했어요. 새로고침해 주세요.</p>`; }); };
  document.querySelectorAll('.tab-btn[data-view="view-dict"]').forEach((b) => b.addEventListener("click", open));
  if (document.getElementById("view-dict").classList.contains("active")) open();
})();
