// v172test.js — 앱 끝내기 안내창 · 마이크(음량 단추) · 말풍선 자리 · 홈 카드 · 배경음 페이더 · 결과와 총평의 디자인
//
// ★ 지킬 것 (저자, 2026-12-30)
//   ① 「앱 종료를 하려면 안내창을 띄워라」            → 홈에서 뒤로 가기 = 안내창. 한 번 더 누르면 휴대폰이 끈다.
//   ② 「말풍선이 너무 위에 떠 있어서 불편함」          → 말풍선과 호아랑이 한 덩어리로 아래에 선다.
//   ③④ 「올라오는 속도 절반」 「세로 폭 줄이고 글자 크게」
//   ⑤ 「페이더 버튼의 색이 없어서 밋밋해」            → 크기만큼 차오르는 색 · 황금 단추
//   ⑥ 「뭔 디자인이 없어서 깔끔한 거임. 디자인을 넣어줘」 → 비단 머리 · 연꽃 · 길 · 편지와 도장. 점수 칸은 여전히 같은 크기
//   ⑦ 「통화 음량이 기본값으로 움직여」               → 안드로이드에서는 에코 제거를 끄고 마이크를 연다. 새는 소리는 네 자리에서 막는다
const fs = require("fs"); const { JSDOM, VirtualConsole, ResourceLoader } = require("jsdom");
const html = fs.readFileSync("app.html", "utf8");
const css = html.match(/<style>([\s\S]*?)<\/style>/)[1].replace(/\/\*[\s\S]*?\*\//g, "");
const rule = (sel) => { const r = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(m => m[1].split(",").some(s => s.trim() === sel)); return r.length ? r.map(m => m[2]).join(";") : ""; };
const LANGS = ["ko","en","zh","ja","vi","th","id","mn","uz","ru","es","fr","ne","lo","my","km","uk","ky"];
const S24 = "Mozilla/5.0 (Linux; Android 16; SM-S921N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36";
const IPH = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1";
const wait = ms => new Promise(r => setTimeout(r, ms));
let bad = 0; const ok = (m, c, x) => { console.log((c ? "  ✅ " : "  ❌ ") + m + (c ? "" : "   " + (x === undefined ? "" : typeof x === "string" ? x : JSON.stringify(x)))); if (!c) bad++; };

async function app(ua, ls = {}, more) {
  const vc = new VirtualConsole(); const errs = []; vc.on("jsdomError", e => { if (!/Not implemented/.test(String(e))) errs.push(String(e).slice(0, 200)); });
  const dom = new JSDOM(html, { runScripts: "dangerously", pretendToBeVisual: true, url: "http://localhost/", virtualConsole: vc, resources: new ResourceLoader({ userAgent: ua }),
    beforeParse(w) {
      for (const k in ls) w.localStorage.setItem(k, ls[k]);
      w.fetch = () => Promise.resolve({ ok: false, status: 0, json: () => Promise.resolve({}) }); w.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
      w.scrollTo = () => {}; w.HTMLElement.prototype.scrollIntoView = () => {}; w.HTMLMediaElement.prototype.play = function () { this._on = 1; return Promise.resolve(); }; w.HTMLMediaElement.prototype.pause = function () { this._on = 0; }; w.HTMLMediaElement.prototype.load = () => {};
      Object.defineProperty(w.HTMLMediaElement.prototype, "paused", { get() { return !this._on; } });
      w.__close = 0; w.close = () => { w.__close++; };
      if (more) more(w); } });
  await wait(420); return { w: dom.window, D: dom.window.document, errs, end: () => dom.window.eval("0") };
}

(async () => {
  console.log("── ① 앱 끝내기 — 여분 항목으로 받는 휴대폰");
  { const { w, D, errs } = await app(S24, { uiLang: "ko", userName: "T" }); const nf = () => !D.getElementById("hoaNotice").classList.contains("hidden");
    D.querySelectorAll(".lang-overlay, .inapp-gate").forEach(e => e.classList.add("hidden")); D.querySelectorAll(".splash, #splash").forEach(e => e.classList.add("gone")); w.eval("goHome()");
    ok("켜면 다음 뒤로 가기를 앱이 받는다", w.eval("backSpare && !backWatch && history.state.hb === 1"));
    w.history.back(); await wait(80);
    ok("홈에서 뒤로 = 안내창 「앱을 끝낼까요?」 [끝내기] [더 할래요]", nf() && D.getElementById("hoaNfTitle").textContent === "앱을 끝낼까요?" && [...D.querySelectorAll("#hoaNfActions button")].map(b => b.textContent).join() === "끝내기,더 할래요", D.getElementById("hoaNotice").textContent.trim());
    ok("이때 한 번 더 누르면 휴대폰이 끈다(히스토리의 첫 자리, 앱이 다시 심지 않는다)", w.eval("history.state.hb === 0 && !backSpare"));
    const b = [...D.querySelectorAll("#hoaNfActions button")]; ok("끝내기는 흑, 계속하기는 청(단추의 색에는 뜻이 있다)", b[0].classList.contains("recording") && !b[1].classList.contains("ghost") && !b[1].classList.contains("recording"));
    b[1].click(); await wait(100); ok("「더 할래요」 = 홈에 남고 다시 받는다", !nf() && w.eval("backSpare && history.state.hb === 1") && w.__close === 0);
    w.history.back(); await wait(80); D.querySelector('#hoaNfActions [data-nf="ok"]').click(); await wait(640);
    ok("[끝내기] = 닫아 본다. 그래도 남아 있으면 「한 번 더 누르면 꺼져요」", w.__close === 1 && nf() && /한 번 더/.test(D.getElementById("hoaNfTitle").textContent) && w.eval("!backSpare"), D.getElementById("hoaNfTitle").textContent);
    D.querySelector("#hoaNfActions button").click(); await wait(100); ok("그 안내를 닫으면 다시 받는다", w.eval("backSpare"));
    const miss = LANGS.filter(l => { w.eval(`uiLang = ${JSON.stringify(l)}`); const v = ["exTitle", "exMsg", "exYes", "exNo"].map(k => w.eval(`t("${k}")`)); return v.some(x => !x) || (l !== "ko" && /[가-힣]/.test(v.join(""))) || (l !== "en" && v[0] === "Close the app?"); });
    ok("안내 글이 18개 언어", !miss.length, miss.join()); ok("오류 없음", !errs.length, errs); }
  console.log("── ① 앱 끝내기 — 새 방식(CloseWatcher)으로 받는 휴대폰");
  { const CW = (w) => { w.__cw = []; w.CloseWatcher = class { constructor() { this.onclose = null; w.__cw.push(this); } destroy() { this.dead = 1; } fire() { this.dead = 1; if (this.onclose) this.onclose(); } }; };
    const a = await app(S24, { uiLang: "en", userName: "T" }, CW), w = a.w; w.document.querySelectorAll(".lang-overlay, .inapp-gate").forEach(e => e.classList.add("hidden")); w.document.querySelectorAll(".splash, #splash").forEach(e => e.classList.add("gone")); w.eval("goHome()");
    const live = () => w.__cw.filter(x => !x.dead); ok("처음에는 둘 다 건다(되는지 아직 모르므로)", live().length === 1 && w.eval("backSpare"));
    w.eval("openSettings()"); live()[0].fire(); await wait(60); ok("설정에서 뒤로 = 설정이 닫히고, 새 방식이 되는 휴대폰임을 적어 둔다", w.document.getElementById("setOverlay").classList.contains("hidden") && w.localStorage.getItem("backCw") === "1" && live().length === 1);
    live()[0].fire(); await wait(90); ok("홈에서 뒤로 = 안내창. 앱은 더 붙잡지 않는다", !w.document.getElementById("hoaNotice").classList.contains("hidden") && live().length === 0 && w.eval("!backSpare && history.state.hb === 0"));
    const c = await app(S24, { uiLang: "en", userName: "T", backCw: "1" }, CW); ok("다음에 켤 때부터는 여분 항목을 심지 않는다(그래야 [끝내기]로 바로 닫힌다)", c.w.eval("backSure && !backSpare && history.length === 1") && c.w.__cw.filter(x => !x.dead).length === 1, c.w.eval("history.length")); }
  { const { w, D } = await app(IPH, { uiLang: "ko", userName: "T" }); D.querySelectorAll(".lang-overlay, .inapp-gate").forEach(e => e.classList.add("hidden")); D.querySelectorAll(".splash, #splash").forEach(e => e.classList.add("gone")); w.eval("goHome()"); w.history.back(); await wait(80);
    ok("아이폰은 예전 그대로(앱을 끄는 뒤로 가기가 없다)", D.getElementById("hoaNotice").classList.contains("hidden") && w.eval("history.state.hb === 1")); }

  console.log("── ⑦ 마이크 — 음량 단추가 미디어 음량을 움직이게");
  ok("마이크를 여는 자리는 openMic 하나뿐이다", (html.match(/mediaDevices\.getUserMedia\(/g) || []).length === 2 && (html.match(/await openMic\(\)/g) || []).length === 3);
  for (const [name, ua, raw] of [["갤럭시", S24, true], ["아이폰", IPH, false]]) {
    const { w } = await app(ua, { uiLang: "ko", userName: "T" }, (w) => { w.__g = []; Object.defineProperty(w.navigator, "mediaDevices", { value: { getUserMedia: (c) => { w.__g.push(c.audio); return Promise.resolve({ getAudioTracks: () => [{ getSettings: () => ({ echoCancellation: c.audio.echoCancellation }) }], getTracks: () => [] }); } } }); });
    await w.eval("openMic()"); const g = w.__g[0]; ok(`${name} — 에코 제거 ${raw ? "끔" : "켬"} · 소음 줄이기와 크기 맞추기는 켬`, g.echoCancellation === !raw && g.noiseSuppression === true && g.autoGainControl === true && w.eval("micRaw") === raw, g);
    const gate = (f) => w.eval(`voiceFloor = ${f}; voiceGate()`);
    if (raw) ok("작은 목소리도 알아듣는다 — 조용한 방 0.012, 시끄러운 방은 예전 문턱(0.030)보다 높아지지 않는다", gate(0.002) === 0.012 && Math.abs(gate(0.008) - 0.02) < 1e-9 && gate(0.05) === 0.03 && gate(1) === 0.03); else ok("문턱은 예전 그대로 0.030", gate(0.002) === 0.03);
    w.eval("isConnected = true; bgmReady = true; bgmMuted = false; splashActive = false; recomputeAudioScene();"); const T = () => w.eval("bgmTarget('chatBgm')"); const t0 = T(); w.eval("setHush(true)"); const t1 = T(); w.eval("setHush(false)");
    ok("말하는 동안 배경음 0, 떼면 제 크기", t0 > 0.1 && t1 === 0 && T() === t0, [t0, t1]);
    ok("연구 자료에 어떤 마이크였는지(mic)", w.eval("buildSessionMeta().mic") === (raw ? "raw" : "ec")); }
  ok("배경음을 멎게 하는 자리 — 대화·발화 연습·요소 배우기", (html.match(/setHush\(true\);/g) || []).length === 3 && (html.match(/setHush\(false\);/g) || []).length >= 5);

  console.log("── ② ③ ④ ⑤ 자리·속도·크기·색");
  ok("말풍선과 호아랑이 한 덩어리로 아래에 선다", /justify-content: flex-end/.test(rule(".hv-stage-slot")) && /align-items: flex-start/.test(rule(".hv-stage-slot .stage")) && /top: calc\(var\(--hw\) \* -0\.125\)/.test(css));
  ok("카드 높이 62px(예전 76) · 글씨 22px 부터(예전 18)", /min-height: 62px/.test(rule(".home-card")) && /for \(let px = 22; px >= 13; px -= 0\.5\)/.test(html));
  { const { w, D } = await app(S24, { uiLang: "ko", userName: "T", bgmVol: "40" }); w.eval("openSettings()"); const v = D.getElementById("setBgmVol");
    ok("설정을 열면 페이더가 지금 크기만큼 차 있다", v.style.getPropertyValue("--p") === "40%" && D.getElementById("setBgmNum").textContent === "40%"); v.value = "75"; v.dispatchEvent(new w.Event("input")); ok("밀면 색도 따라 찬다", v.style.getPropertyValue("--p") === "75%" && D.getElementById("setBgmNum").textContent === "75%");
    ok("단추에 색이 있다", /background: radial-gradient/.test(rule(".set-fader input[type=range]::-webkit-slider-thumb")) && /var\(--cheong\) var\(--p, 100%\)/.test(rule(".set-fader input[type=range]")));
    ok("「단화」의 출처를 밝힌다", /「단화」 — 이수지 작곡/.test(D.getElementById("srcOverlay").textContent) && /기증저작물/.test(D.getElementById("srcOverlay").textContent)); }

  console.log("── ⑥ 결과와 총평");
  { const { w, D, errs } = await app(S24, { uiLang: "en", userName: "T" });
    const K = [["stage", "mid"], ["move", "hi"], ["topic", "mid"], ["turn", "hi"], ["repair", "na"], ["strategy", "na"], ["listen", "lo"], ["context", "mid"], ["nonverbal", "class"]].map(([key, grade]) => ({ key, name: key, grade, why: "좋아요", scored: key !== "nonverbal", media: key === "nonverbal" ? "class" : "ai" }));
    w.__K = K; w.eval(`rpPlan = { topic_ko: "x" }; sessionStartedAt = new Date(Date.now() - 60000); rpFinal = { percent: 75, idcTotal: 50, abc: "B", review: "길을 잘 물어봤어요.", idc: __K, stages: [{ name: "인사", native: "Greeting", done: true }, { name: "마무리", native: "", done: false }] }; showRpResult();`); await wait(60);
    const box = D.getElementById("rpBloom");
    ok("연꽃 — 꽃잎은 여덟(교실에서 배우는 요소는 뺀다). 이번에 쓸 자리가 없던 둘은 테두리만", box.classList.contains("on") && box.querySelectorAll(".bl-way").length === 8 && box.querySelectorAll(".bl-pt").length === 6 && box.querySelectorAll(".bl-ic").length === 8, box.innerHTML.slice(0, 120));
    const len = (g) => Math.max(...[...box.querySelectorAll(".bl-pt." + g)].map(p => Math.max(...p.getAttribute("d").match(/-?[\d.]+/g).map(Number).map(Math.abs))));
    ok("잘할수록 꽃잎이 길다", len("hi") > len("mid") && len("mid") > len("lo") && [box.querySelectorAll(".bl-pt.hi").length, box.querySelectorAll(".bl-pt.mid").length, box.querySelectorAll(".bl-pt.lo").length].join() === "2,3,1", [len("hi"), len("mid"), len("lo")]);
    ok("그림을 못 보는 사람에게도 읽어 준다", /Great/.test(box.querySelector("svg").getAttribute("aria-label")) && box.querySelector("svg").getAttribute("aria-label").split(",").length === 8);
    const row = D.querySelectorAll("#rpIdcList .idc-row"); ok("줄마다 요소 그림과 등급 — 아홉 줄, 색은 등급을 따른다", row.length === 9 && row[1].classList.contains("g-hi") && row[1].querySelector(".idc-seal use").getAttribute("href") === "#ic-idc-move" && row[1].querySelector(".idc-grade").textContent === "Great" && row[4].querySelector(".idc-grade").textContent === "—" && row[8].classList.contains("na"));
    const st = D.querySelectorAll("#rpResultStages > div"); ok("걸어온 길 — 표시 · 이름 · 모국어", st.length === 2 && st[0].className === "ok" && st[0].textContent === "✓인사 · Greeting" && st[1].textContent === "—마무리", [...st].map(x => x.textContent));
    const card = [...D.querySelectorAll(".r-card")]; ok("점수·발화·시간은 같은 꼴(점수만 키우지 않는다)", card.length === 3 && card.every(c => c.querySelector(".r-ico svg") && c.querySelector(".r-inner")) && !/\.r-card\.score/.test(css));
    ok("도장은 「수고했어요」 — 글이 다 왔을 때만 찍힌다", /수고/.test(D.querySelector("#resPage5 .rev-stamp").textContent) && /했어요/.test(D.querySelector("#resPage5 .rev-stamp").textContent) && D.getElementById("rpReviewEl").dataset.fbKo && /\.rev-body\[data-fb-ko\] ~ \.rev-stamp \{ opacity: 0\.9/.test(css) && /opacity: 0;/.test(rule('.rev-stamp')) && !/\.rev-body ~ \.rev-stamp/.test(css));
    w.eval('fbSetText(document.getElementById("rpReviewEl"), t("revWait"), true)'); ok("쓰는 중에는 도장이 없다", !D.getElementById("rpReviewEl").hasAttribute("data-fb-ko"));
    ok("쪽마다 호아랑의 표정이 바뀐다", (() => { const f = []; for (let i = 0; i < 6; i++) { w.eval(`resGo(${i})`); f.push(D.querySelector("#rpResultOverlay .result-ham").getAttribute("src").match(/ham_(\w+)/)[1]); } return f[2] === "giggle" && f[3] === "excited" && f[5] === "greet"; })());
    ok("쪽마다 비단의 색이 바뀐다", ["--rc: var(--hwang)", "--rc: var(--cheong)", "--rc: var(--heuk)", "--rc: var(--jeok)"].every(x => css.includes(x)));
    w.eval("rpFinal.idc = []; rpFinal.stages = []; rpFinal.abc = ''; showRpResult()"); ok("판정이 못 왔으면 꽃도 길도 안 그린다(빈 그림을 두지 않는다)", !box.classList.contains("on") && !box.innerHTML && D.getElementById("resRoad").hidden);
    w.eval("rpFinal = { idcTotal: 75, review: '좋아요.', idc: __K }; showFreeFeedback()"); ok("자유 대화도 같은 꽃·편지", D.getElementById("freeBloom").querySelectorAll(".bl-pt").length === 6 && !!D.querySelector("#freePage4 .rev-stamp")); ok("오류 없음", !errs.length, errs); }
  console.log("\n" + (bad ? "💥 " + bad + "건 실패" : "✅ 모두 통과")); process.exit(bad ? 1 : 0);
})();
