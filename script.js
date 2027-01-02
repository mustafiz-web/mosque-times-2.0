/* ══════════════════════════════════════════════════
   FIREBASE — Realtime Database (v12.9.0)
══════════════════════════════════════════════════ */
(async () => {
  const {initializeApp} = await import("https://www.gstatic.com/firebasejs/12.9.0/firebase-app.js");
  const {getAnalytics} = await import("https://www.gstatic.com/firebasejs/12.9.0/firebase-analytics.js");
  const {getDatabase, ref, set, get, onValue, runTransaction} = await import("https://www.gstatic.com/firebasejs/12.9.0/firebase-database.js");

/* ── Firebase project config ── */
const firebaseConfig = {
  apiKey:            "AIzaSyBhG3iYcvfBgNpg1_Ve24AYEPxtovzmdKQ",
  authDomain:        "mosque-times-35917.firebaseapp.com",
  databaseURL:       "https://mosque-times-35917-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId:         "mosque-times-35917",
  storageBucket:     "mosque-times-35917.firebasestorage.app",
  messagingSenderId: "665723133778",
  appId:             "1:665723133778:web:af805cdf1ce39d61f1648b",
  measurementId:     "G-VBLRRLY613"
};

/* ── Initialise app & services ── */
const app       = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);
const db        = getDatabase(app);

/* ── Prayer time keys ── */
const KEYS = ["sehri","fajr","zuhr","asr","iftar","maghrib","isha"];

/* ── Fallback data (shown only if DB has no data yet) ── */
const FALLBACK = {
  mosqueName: "আল-নূর জামে মসজিদ",
  sehri:   "৪:২৮ AM",
  fajr:    "৪:৪৮ AM",
  zuhr:    "১২:১৫ PM",
  asr:     "৪:৩০ PM",
  iftar:   "৬:৪২ PM",
  maghrib: "৬:৪৭ PM",
  isha:    "৮:১৫ PM"
};

/* ── Update DOM with latest data ── */
function apply(data) {
  const d  = data || FALLBACK;
  const nm = d.mosqueName || FALLBACK.mosqueName;

  /* Home-screen mosque name */
  document.getElementById("mosque-name").textContent = nm;
  /* Admin panel pre-fill */
  document.getElementById("i-mosque").value = nm;

  /* Prayer times on home + admin inputs — flash only changed times */
  KEYS.forEach(k => {
    const nextVal = d[k] || "— : —";
    const tEl = document.getElementById("t-" + k);
    if (tEl && tEl.textContent !== nextVal) {
      const hadValue = tEl.textContent && tEl.textContent !== "— : —";
      tEl.textContent = nextVal;
      if (hadValue) {
        tEl.classList.remove("updated");
        void tEl.offsetWidth;
        tEl.classList.add("updated");
        setTimeout(() => tEl.classList.remove("updated"), 700);
      }
    }
    const iEl = document.getElementById("i-" + k);
    if (iEl) {
      iEl.value = d[k] || "";
      iEl.classList.remove("fi-valid", "fi-invalid");
    }
  });
}

/* ── Status indicator ── */
function setStatus(state) {
  const dot = document.getElementById("status-dot");
  const txt = document.getElementById("status-txt");
  dot.className  = "live-dot " + state;
  txt.textContent = state === "live"
    ? "রিয়েল-টাইম সংযুক্ত"
    : "সংযোগ হচ্ছে...";
}

/* ── Listen to Firebase in real-time (onValue fires instantly on any change) ── */
setStatus("connecting");
onValue(
  ref(db, "prayerTimes"),
  (snapshot) => {
    setStatus("live");
    apply(snapshot.val());
  },
  (error) => {
    console.error("Firebase read error:", error);
    setStatus("connecting");
    apply(FALLBACK);
  }
);

/* ── Save handler: writes to DB → onValue fires → home screen updates instantly ── */
let _isSaving = false;
function showErrorToast(msg) {
  const t = document.getElementById("toast");
  if (!t) return;
  const orig = t.textContent;
  t.textContent = msg;
  t.classList.add("show");
  setTimeout(() => { t.classList.remove("show"); t.textContent = orig; }, 3400);
}

window.save = async function () {
  if (_isSaving) return;

  const data = {
    mosqueName: document.getElementById("i-mosque").value.trim() || FALLBACK.mosqueName
  };
  for (const k of KEYS) {
    const val = document.getElementById("i-" + k).value.trim();
    if (!val || toMinutes(val) === null) {
      showErrorToast("সঠিক সময় লিখুন (যেমন: ৫:০০ AM)");
      return;
    }
    data[k] = val;
  }

  _isSaving = true;
  const btns = document.querySelectorAll(".save-btn, .mobile-save-btn");
  btns.forEach(b => {
    b.disabled = true;
    b.dataset.origText = b.textContent;
    b.textContent = "⏳ সংরক্ষণ হচ্ছে...";
    b.style.opacity = "0.8";
  });

  try {
    await set(ref(db, "prayerTimes"), data);
    btns.forEach(b => { b.textContent = "সংরক্ষিত হয়েছে"; });
    window.celebrate();
  } catch (err) {
    console.error("Firebase write error:", err);
    btns.forEach(b => { b.textContent = "সংরক্ষণ ব্যর্থ হয়েছে"; });
    showErrorToast("সংরক্ষণ ব্যর্থ হয়েছে, আবার চেষ্টা করুন");
  } finally {
    setTimeout(() => {
      _isSaving = false;
      btns.forEach(b => {
        b.disabled = false;
        b.style.opacity = "";
        if (b.dataset.origText) b.textContent = b.dataset.origText;
      });
    }, 900);
  }
};

/* ── Visitor counter ──
   Uses a session flag so refreshing the page doesn't double-count.
   Each unique session (tab open) counts as 1 visitor. ── */
(async function trackVisitor(){
  const BN = n => String(n).replace(/\d/g, d => "০১২৩৪৫৬৭৮৯"[d]);
  const el  = document.getElementById("visitor-count");

  /* Listen for live updates (shows count to everyone in real time) */
  onValue(ref(db,"visitorCount"), snap => {
    const v = snap.val() || 0;
    if(el) el.textContent = BN(v);
  });

  /* Only increment once per browser session */
  if(!sessionStorage.getItem("_vCounted")){
    sessionStorage.setItem("_vCounted","1");
    try{
      await runTransaction(ref(db,"visitorCount"), cur => (cur||0)+1);
    } catch(e){ console.warn("Visitor count error:",e); }
  }
})();
})();

/* ══════════════════════════════════════════════════
   UI SCRIPTS
══════════════════════════════════════════════════ */
/* ═══════════════════════════════════════
   TAB + SAVE BAR
═══════════════════════════════════════ */
function sw(id){
  ["s","a"].forEach(x=>{
    document.getElementById("tb-"+x).classList.toggle("on",x===id);
    document.getElementById("tb-"+x).setAttribute("aria-selected",x===id?"true":"false");
    document.getElementById("pn-"+x).classList.toggle("on",x===id);
  });
  const bar=document.getElementById("mobile-bar");
  if(bar) bar.style.display=(id==="a")?"block":"none";
}
window._redirectHome = ()=>{ setTimeout(()=>sw("s"),1600); };
window._flashTimes   = ()=>{
  document.querySelectorAll(".p-time").forEach(el=>{
    el.classList.remove("updated"); void el.offsetWidth;
    el.classList.add("updated");
    setTimeout(()=>el.classList.remove("updated"),700);
  });
};
window.celebrate = function(){
  const t=document.getElementById("toast");
  t.classList.add("show"); setTimeout(()=>t.classList.remove("show"),3400);
  burst(); window._flashTimes(); window._redirectHome();
  /* re-detect active waqt after data refreshes */
  setTimeout(markActiveWaqt, 200);
};

/* ═══════════════════════════════════════
   SHARED HELPERS (TIME & BANGLA DIGITS)
═══════════════════════════════════════ */
const BN = n => String(n).replace(/\d/g, d => "০১২৩৪৫৬৭৮৯"[d]);
const pad2 = n => String(n).padStart(2, "0");

function setTextIfChanged(el, val, animateDigit = false) {
  if (!el || el.textContent === val) return;
  el.textContent = val;
  if (animateDigit) {
    el.classList.remove("digit-tick");
    void el.offsetWidth;
    el.classList.add("digit-tick");
  }
}

/* Convert "৬:৪৫ PM" or "6:45 PM" → minutes since midnight */
function toMinutes(str) {
  if (!str || str.includes("—")) return null;
  const s = str.replace(/[০-৯]/g, d => "০১২৩৪৫৬৭৮৯".indexOf(d).toString());
  const m = s.match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
  if (!m) return null;
  let h = parseInt(m[1], 10);
  const mn = parseInt(m[2], 10);
  const pm = /pm/i.test(m[3]);
  if (pm && h !== 12) h += 12;
  if (!pm && h === 12) h = 0;
  return h * 60 + mn;
}

/* ═══════════════════════════════════════
   ACTIVE WAQT DETECTION
   Reads .p-time text → compares with clock
   Marks correct .p-row with class .now
═══════════════════════════════════════ */
const WAQT_KEYS = ["sehri","fajr","zuhr","asr","iftar","maghrib","isha"];

let _emberTimer=null;

function markActiveWaqt(){
  const now=new Date();
  const cur=now.getHours()*60+now.getMinutes();

  /* Collect valid time entries */
  const entries=WAQT_KEYS.map(k=>{
    const el=document.getElementById("t-"+k);
    return{k, t: el?toMinutes(el.textContent):null};
  }).filter(e=>e.t!==null);

  if(!entries.length) return;

  /* Active = last entry whose start ≤ now (wraps at midnight to last valid entry) */
  let activeKey=entries[entries.length-1].k;
  for(const e of entries){ if(cur>=e.t) activeKey=e.k; }

  /* Apply / remove classes */
  document.querySelectorAll(".p-row").forEach(row=>{
    const key=row.dataset.key;
    const isNow=(key===activeKey);

    if(isNow&&!row.classList.contains("now")){
      row.classList.add("now");

      /* Label */
      if(!row.querySelector(".waqt-lbl")){
        const l=document.createElement("span");
        l.className="waqt-lbl"; l.textContent="ওয়াক্ত চলছে";
        row.appendChild(l);
      }
      /* 2nd ping ring inside badge */
      const badge=row.querySelector(".p-badge");
      if(badge&&!badge.querySelector(".now-ping2")){
        const p=document.createElement("div");
        p.className="now-ping2"; badge.appendChild(p);
      }
    } else if(!isNow){
      row.classList.remove("now");
      row.querySelector(".waqt-lbl")?.remove();
      row.querySelector(".now-ping2")?.remove();
    }
  });

  /* Continuous embers on active card */
  clearInterval(_emberTimer);
  const activeRow=document.querySelector(`.p-row[data-key="${activeKey}"]`);
  /* Embers: desktop only */
  const isMob=('ontouchstart' in window)||window.innerWidth<=600;
  if(activeRow && !isMob){
    _emberTimer=setInterval(()=>spawnEmbers(activeRow),1200);
  }
}

function spawnEmbers(row){
  const cols=["#fdeea0","#f5d870","#fff8d0","#e8bf50","#ffecb3","#fffde7","#ffffff"];
  const isMob='ontouchstart' in window;
  const n=isMob ? 1+Math.floor(Math.random()*2) : 2+Math.floor(Math.random()*3);
  for(let i=0;i<n;i++){
    const e=document.createElement("div"); e.className="ember";
    const sz=3+Math.random()*7;
    const ex=(Math.random()-.5)*90;
    const c=cols[~~(Math.random()*cols.length)];
    e.style.cssText=
      `width:${sz}px;height:${sz}px;background:${c};`+
      `left:${12+Math.random()*76}%;bottom:${58+Math.random()*28}%;`+
      `--ex:${ex}px;`+
      `animation-duration:${.7+Math.random()*.9}s;`+
      `animation-delay:${Math.random()*.25}s;`+
      `box-shadow:0 0 ${sz*2}px ${c};`;
    row.appendChild(e);
    setTimeout(()=>e.remove(),1500);
  }
}

/* Run on load, then every 30s (was 60s but active waqt only changes ~6x/day) */
markActiveWaqt();
setInterval(markActiveWaqt, 30000);

/* Re-detect whenever DOM times change — debounced */
let _mobsTimer=null;
const _timeObs=new MutationObserver(()=>{
  clearTimeout(_mobsTimer);
  _mobsTimer=setTimeout(markActiveWaqt,200);
});
WAQT_KEYS.forEach(k=>{
  const el=document.getElementById("t-"+k);
  if(el) _timeObs.observe(el,{childList:true,characterData:true,subtree:true});
});

/* Dust is now pure CSS — no JS spawn needed */

/* ═══════════════════════════════════════
   EVENT DELEGATION: TOUCH RIPPLE & LIVE INPUT VALIDATION
═══════════════════════════════════════ */
const prayerListEl = document.querySelector(".prayer-list");
if (prayerListEl) {
  prayerListEl.addEventListener("pointerdown", function (e) {
    const row = e.target.closest(".p-row");
    if (!row) return;
    const rect = row.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height) * 0.65;
    const x = e.clientX - rect.left - size / 2;
    const y = e.clientY - rect.top - size / 2;
    const r = document.createElement("div");
    r.className = "ripple-ring";
    r.style.cssText = `width:${size}px;height:${size}px;left:${x}px;top:${y}px;`;
    row.appendChild(r);
    setTimeout(() => r.remove(), 620);
  }, { passive: true });
}

const adminPanelEl = document.getElementById("pn-a");
if (adminPanelEl) {
  adminPanelEl.addEventListener("input", function (e) {
    const input = e.target.closest(".fi");
    if (!input || input.id === "i-mosque") return;
    const val = input.value.trim();
    if (!val) {
      input.classList.remove("fi-valid", "fi-invalid");
      return;
    }
    const valid = toMinutes(val) !== null;
    input.classList.toggle("fi-valid", valid);
    input.classList.toggle("fi-invalid", !valid);
  });
}

/* ═══════════════════════════════════════
   BANGLA & HIJRI DATES
═══════════════════════════════════════ */
const BNM=["জানুয়ারি","ফেব্রুয়ারি","মার্চ","এপ্রিল","মে","জুন","জুলাই","আগস্ট","সেপ্টেম্বর","অক্টোবর","নভেম্বর","ডিসেম্বর"];
const BND=["রবিবার","সোমবার","মঙ্গলবার","বুধবার","বৃহস্পতিবার","শুক্রবার","শনিবার"];
const HJM=["مُحَرَّم","صَفَر","رَبِيع الأوَّل","رَبِيع الثَّانِي","جُمَادَى الأولَى","جُمَادَى الثَّانِيَة","رَجَب","شَعْبَان","رَمَضَان","شَوَّال","ذُو الْقَعْدَة","ذُو الْحِجَّة"];
function toHijri(Y,M,D){
  let jd=Math.floor((14-M)/12),y=Y+4800-jd,m=M+12*jd-3;
  let jdn=D+Math.floor((153*m+2)/5)+365*y+Math.floor(y/4)-Math.floor(y/100)+Math.floor(y/400)-32045;
  let l=jdn-1948440+10632,n=Math.floor((l-1)/10631);l=l-10631*n+354;
  let j=Math.floor((10985-l)/5316)*Math.floor((50*l)/17719)+Math.floor(l/5670)*Math.floor((43*l)/15238);
  l=l-Math.floor((30-j)/15)*Math.floor((17719*j)/50)-Math.floor(j/16)*Math.floor((15238*j)/43)+29;
  let hm=Math.floor((24*l)/709);
  return{d:l-Math.floor(709*hm/24),m:hm,y:30*n+j-30};
}
function refreshDates(){
  const now=new Date(),d=now.getDate(),mo=now.getMonth(),y=now.getFullYear();
  document.getElementById("d-eng").textContent=BND[now.getDay()]+"، "+BN(d)+" "+BNM[mo]+" "+BN(y);
  const h=toHijri(y,mo+1,d);
  document.getElementById("d-hij").textContent=h.d+" "+HJM[h.m-1]+" "+BN(h.y);
}
refreshDates();
setTimeout(()=>{refreshDates();setInterval(refreshDates,86400000);},new Date().setHours(24,0,0,0)-Date.now());

/* ═══════════════════════════════════════
   UNIFIED COUNTDOWN ENGINE
   (Sehri, Iftar & Next Prayer — single loop,
    visibility-aware, minimal DOM writes)
═══════════════════════════════════════ */
(function initUnifiedCountdowns() {
  const PRAYERS = [
    { key: "fajr",    name: "ফজর",    ar: "الفجر",   emoji: "🌄" },
    { key: "zuhr",    name: "যোহর",   ar: "الظهر",   emoji: "☀️" },
    { key: "asr",     name: "আসর",    ar: "العصر",   emoji: "🌤" },
    { key: "maghrib", name: "মাগরিব", ar: "المغرب",  emoji: "🌆" },
    { key: "isha",    name: "এশা",    ar: "العشاء",  emoji: "🌃" }
  ];

  function getTarget(key) {
    const el = document.getElementById("t-" + key);
    if (!el) return null;
    const mins = toMinutes(el.textContent || "");
    if (mins === null) return null;
    const now = new Date();
    const target = new Date(now);
    target.setHours(Math.floor(mins / 60), mins % 60, 0, 0);
    if (target <= now) target.setDate(target.getDate() + 1);
    return target;
  }

  function formatRemaining(diffMs) {
    const totalSec = Math.floor(diffMs / 1000);
    const hh = Math.floor(totalSec / 3600);
    const mm = Math.floor((totalSec % 3600) / 60);
    const ss = totalSec % 60;
    let lbl;
    if (hh > 0)      lbl = BN(hh) + " ঘণ্টা " + BN(mm) + " মিনিট বাকি";
    else if (mm > 0) lbl = BN(mm) + " মিনিট " + BN(ss) + " সেকেন্ড বাকি";
    else             lbl = "মাত্র " + BN(ss) + " সেকেন্ড বাকি!";
    return { h: BN(pad2(hh)), m: BN(pad2(mm)), s: BN(pad2(ss)), lbl };
  }

  function renderSehriIftar(prefix, target) {
    const hEl = document.getElementById("cdp-" + prefix + "-h");
    const mEl = document.getElementById("cdp-" + prefix + "-m");
    const sEl = document.getElementById("cdp-" + prefix + "-s");
    const lEl = document.getElementById("cdp-" + prefix + "-lbl");
    if (!hEl || !mEl || !sEl) return;

    if (!target) {
      setTextIfChanged(hEl, "--");
      setTextIfChanged(mEl, "--");
      setTextIfChanged(sEl, "--");
      setTextIfChanged(lEl, "সময় পাওয়া যায়নি");
      return;
    }

    const diffMs = target.getTime() - Date.now();
    if (diffMs <= 0) {
      const zero = BN("00");
      setTextIfChanged(hEl, zero);
      setTextIfChanged(mEl, zero);
      setTextIfChanged(sEl, zero);
      setTextIfChanged(lEl, prefix === "iftar" ? "🌇 ইফতারের সময় হয়েছে!" : "🌙 সেহরির সময় শেষ!");
      return;
    }

    const f = formatRemaining(diffMs);
    setTextIfChanged(hEl, f.h, true);
    setTextIfChanged(mEl, f.m, true);
    setTextIfChanged(sEl, f.s, true);
    setTextIfChanged(lEl, f.lbl);
  }

  function getNextPrayer() {
    const now = new Date();
    const curMins = now.getHours() * 60 + now.getMinutes();
    for (const p of PRAYERS) {
      const el = document.getElementById("t-" + p.key);
      if (!el) continue;
      const mins = toMinutes(el.textContent || "");
      if (mins === null) continue;
      if (mins > curMins) {
        const target = new Date(now);
        target.setHours(Math.floor(mins / 60), mins % 60, 0, 0);
        return { prayer: p, target, timeStr: el.textContent };
      }
    }
    const p = PRAYERS[0];
    const el = document.getElementById("t-" + p.key);
    const mins = toMinutes(el ? el.textContent : "");
    if (mins === null) return null;
    const target = new Date(now);
    target.setDate(target.getDate() + 1);
    target.setHours(Math.floor(mins / 60), mins % 60, 0, 0);
    return { prayer: p, target, timeStr: el ? el.textContent : "" };
  }

  function renderNextPrayer() {
    const result = getNextPrayer();
    const hEl  = document.getElementById("npp-h");
    const mEl  = document.getElementById("npp-m");
    const sEl  = document.getElementById("npp-s");
    const lEl  = document.getElementById("npp-lbl");
    const nEl  = document.getElementById("npp-name");
    const arEl = document.getElementById("npp-ar");
    const emEl = document.getElementById("npp-emoji");
    const wtEl = document.getElementById("npp-waqt-time");
    if (!hEl || !mEl || !sEl) return;

    if (!result) {
      setTextIfChanged(hEl, "--");
      setTextIfChanged(mEl, "--");
      setTextIfChanged(sEl, "--");
      setTextIfChanged(lEl, "সময় পাওয়া যায়নি");
      return;
    }

    setTextIfChanged(nEl, result.prayer.name);
    setTextIfChanged(arEl, result.prayer.ar);
    setTextIfChanged(emEl, result.prayer.emoji);
    setTextIfChanged(wtEl, "ওয়াক্তের সময়: " + result.timeStr);

    const diffMs = result.target.getTime() - Date.now();
    if (diffMs <= 0) {
      const zero = BN("00");
      setTextIfChanged(hEl, zero);
      setTextIfChanged(mEl, zero);
      setTextIfChanged(sEl, zero);
      setTextIfChanged(lEl, "🕌 " + result.prayer.name + "এর ওয়াক্ত হয়েছে!");
      return;
    }

    const f = formatRemaining(diffMs);
    setTextIfChanged(hEl, f.h, true);
    setTextIfChanged(mEl, f.m, true);
    setTextIfChanged(sEl, f.s, true);
    setTextIfChanged(lEl, f.lbl);
  }

  function tickAll() {
    renderSehriIftar("iftar", getTarget("iftar"));
    renderSehriIftar("sehri", getTarget("sehri"));
    renderNextPrayer();
  }

  let _lastSec = -1;
  let _rafId = null;

  function rafTick() {
    if (document.hidden) {
      _rafId = null;
      return;
    }
    const s = Math.floor(Date.now() / 1000);
    if (s !== _lastSec) {
      _lastSec = s;
      tickAll();
    }
    _rafId = requestAnimationFrame(rafTick);
  }

  function startLoop() {
    if (!_rafId) {
      _lastSec = -1;
      tickAll();
      _rafId = requestAnimationFrame(rafTick);
    }
  }

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) startLoop();
  });

  startLoop();

  /* Re-tick when Firebase updates prayer times */
  let _obsTimer = null;
  const obs = new MutationObserver(() => {
    clearTimeout(_obsTimer);
    _obsTimer = setTimeout(tickAll, 50);
  });
  ["sehri", "fajr", "zuhr", "asr", "iftar", "maghrib", "isha"].forEach(k => {
    const el = document.getElementById("t-" + k);
    if (el) obs.observe(el, { childList: true, characterData: true, subtree: true });
  });
})();

/* ═══════════════════════════════════════
   POINTER-FOLLOWING LIQUID GLASS LIGHT & SUBTLE 3D TILT
   Desktop only: (hover: hover) & !prefers-reduced-motion
═══════════════════════════════════════ */
(function initLiquidGlassPointer() {
  const canHover = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const reduced  = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!canHover || reduced) return;

  const root = document.querySelector(".root");
  if (!root) return;

  let activeCard = null;
  let rafPending = false;
  let lastX = 0, lastY = 0;

  function updateCard() {
    rafPending = false;
    if (!activeCard) return;
    const rect = activeCard.getBoundingClientRect();
    const x = lastX - rect.left;
    const y = lastY - rect.top;
    const rx = ((y / rect.height) - 0.5) * -2.2;
    const ry = ((x / rect.width)  - 0.5) *  2.2;
    activeCard.style.setProperty("--mx", x.toFixed(1) + "px");
    activeCard.style.setProperty("--my", y.toFixed(1) + "px");
    activeCard.style.setProperty("--glow-op", "1");
    activeCard.style.transform = `perspective(800px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-1px)`;
  }

  root.addEventListener("pointermove", (e) => {
    const card = e.target.closest(".p-row, .countdown-panel, .next-prayer-panel, .visitor-card");
    if (activeCard && activeCard !== card) {
      activeCard.style.setProperty("--glow-op", "0");
      activeCard.style.transform = "";
    }
    activeCard = card;
    if (!card) return;
    lastX = e.clientX;
    lastY = e.clientY;
    if (!rafPending) {
      rafPending = true;
      requestAnimationFrame(updateCard);
    }
  }, { passive: true });

  root.addEventListener("pointerleave", () => {
    if (activeCard) {
      activeCard.style.setProperty("--glow-op", "0");
      activeCard.style.transform = "";
      activeCard = null;
    }
  }, { passive: true });
})();

/* ═══════════════════════════════════════
   CELEBRATION BURST
═══════════════════════════════════════ */
function burst(){
  const C=document.getElementById("pcl");
  const cols=["#fdeea0","#f5d870","#e8bf50","#fff8d0","#d4a832","#b9f6ca","#c8f5e8","#ffffff","#ffd54f","#ffecb3","#ffe082"];
  const shapes=["50%","4px","50%","2px","50%","6px","50%"];
  for(let i=0;i<110;i++){
    const p=document.createElement("div"); p.className="pc";
    const sz=3+Math.random()*15, c=cols[~~(Math.random()*cols.length)], sh=shapes[~~(Math.random()*shapes.length)];
    p.style.cssText=`width:${sz}px;height:${sz}px;background:${c};border-radius:${sh};`+
      `left:${2+Math.random()*96}%;bottom:${2+Math.random()*58}%;`+
      `animation-delay:${Math.random()*.85}s;animation-duration:${1.3+Math.random()*1.2}s;`+
      `box-shadow:0 0 ${sz*2.2}px ${c};`;
    C.appendChild(p); setTimeout(()=>p.remove(),3400);
  }
}
