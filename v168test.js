// v168test.js — 결과 화면의 총평·판정 근거: 기본은 학습자 언어, 누르면 한국어 ↔ 다시 학습자 언어
//
// ★ 지킬 것 (저자: 「총평과 판정 근거는 기본이 학습자 언어. 누르면 한국어, 다시 누르면 학습자 언어」)
//   ① 총평: 한국어가 들어오면 곧 학습자 언어로 갈아 끼운다. 누르면 한국어, 다시 누르면 학습자 언어.
//      아래 한 줄 안내(🌐)가 지금 상태에 맞춰 바뀐다. 다시 눌러도 서버에 또 묻지 않는다.
//   ② 판정 근거: 여러 줄을 한 번에 옮긴다(lines). 줄마다 따로 누른다.
//   ③ 한국어 화면이면 아무 일도 없다(서버도 안 부른다). 번역을 못 받으면 한국어 그대로, 누를 수 없다.
//   ④ 자리표시(「쓰는 중」·「못 만들었어요」)는 옮기지 않는다.
//   ⑤ 연구 자료(json)의 총평은 한국어 원문 그대로다.
//   ⑥ 결과를 보는 중에 화면 언어를 바꾸면 새 언어로 다시 옮긴다.
//   ⑦ 지난 기록 카드도 같다. 두 칸(주제·자유)이 같은 글을 동시에 불러도 서버에는 한 번.
const fs = require("fs"); const { JSDOM, VirtualConsole } = require("jsdom");
const SRC = "app.html";
const vc = new VirtualConsole(); let err = 0;
vc.on("jsdomError", e => { err++; console.log("  ✗ JS 사망:", String(e).slice(0, 190)); });
const dom = new JSDOM(fs.readFileSync(SRC, "utf8"), { runScripts: "dangerously", pretendToBeVisual: true, url: "http://localhost/", virtualConsole: vc,
  beforeParse(w) {
    w.fetch = () => Promise.resolve({ ok: false, status: 0, json: () => Promise.resolve({}) });
    w.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
    w.scrollTo = () => {}; w.HTMLElement.prototype.scrollIntoView = () => {};
    w.HTMLMediaElement.prototype.play = () => Promise.resolve(); w.HTMLMediaElement.prototype.pause = () => {}; w.HTMLMediaElement.prototype.load = () => {};
    w.AudioContext = w.webkitAudioContext = function () {
      const g = { gain: { value: 0, cancelScheduledValues() {}, setValueAtTime() {}, linearRampToValueAtTime() {} }, connect: x => x, disconnect() {} };
      return { state: "running", currentTime: 0, destination: {}, createGain: () => g, createMediaElementSource: () => g, createMediaStreamSource: () => g,
               createAnalyser: () => Object.assign({}, g, { fftSize: 512, getFloatTimeDomainData() {} }), resume: () => Promise.resolve(), close: () => Promise.resolve() };
    };
  } });
const w = dom.window, D = w.document;
const tap = el => el.dispatchEvent(new w.MouseEvent("click", { bubbles: true, cancelable: true, view: w }));
const wait = ms => new Promise(r => setTimeout(r, ms));
let bad = 0;
const ok = (m, c, x) => { console.log((c ? "  ✅ " : "  ❌ ") + m + (c ? "" : "   " + (x === undefined ? "" : x))); if (!c) bad++; };
const html = fs.readFileSync(SRC, "utf8");

// /translate 흉내 — 언어 코드를 앞에 붙여 돌려준다. fail 이면 못 옮긴 척.
let calls = [], fail = false;
const tr = (lang, s) => lang.toUpperCase() + ":" + s;
function fakeFetch(url, opt) {
  if (url === "/translate") {
    const b = JSON.parse(opt.body); calls.push(b);
    if (fail) return Promise.resolve({ ok: true, json: () => Promise.resolve(b.lines ? { ok: false, trs: b.lines.map(() => "") } : { ok: false, tr: "" }) });
    const res = b.lines ? { ok: true, trs: b.lines.map(l => tr(b.lang, l)) } : { ok: true, tr: tr(b.lang, b.text) };
    return Promise.resolve({ ok: true, json: () => Promise.resolve(res) });
  }
  return Promise.resolve({ ok: false, status: 0, json: () => Promise.resolve({}) });
}
const KO = "“같이 가자!”라고 먼저 말을 걸어서 좋았어요.\n\n다음에는 끝인사도 해 보세요. 잘했어요!";

setTimeout(async () => {
  if (err) { console.log("\n💥 화면이 죽었다"); process.exit(1); }
  w.fetch = fakeFetch;
  const rp = D.getElementById("rpReviewEl"), fr = D.getElementById("freeReviewEl");

  console.log("── ① 총평 — 기본은 학습자 언어");
  w.eval('uiLang = "en"');
  w.eval(`fbSetText(document.getElementById("rpReviewEl"), ${JSON.stringify(KO)}, false);
          fbSetText(document.getElementById("freeReviewEl"), ${JSON.stringify(KO)}, false);`);
  ok("받는 동안은 한국어를 흐리게 보인다", rp.textContent === KO && rp.classList.contains("fb-tr-busy"));
  await wait(40);
  ok("곧 학습자 언어로 바뀐다(기본)", rp.textContent === tr("en", KO) && rp.classList.contains("fb-tr-on") && !rp.classList.contains("fb-tr-busy"),
     rp.textContent.slice(0, 40));
  ok("문단(줄바꿈)이 살아 있다", rp.textContent.includes("\n\n"));
  ok("피드백이라고 알려서 묻는다(who=feedback)", calls.length === 1 && calls[0].who === "feedback" && calls[0].lang === "en" && calls[0].text === KO,
     JSON.stringify(calls).slice(0, 160));
  ok("주제·자유 두 칸이 동시에 불러도 서버에는 한 번", calls.length === 1 && fr.textContent === tr("en", KO), calls.length);
  const hint = rp.nextElementSibling;
  ok("아래 한 줄 안내 — 학습자 언어로 「누르면 한국어」", hint && hint.classList.contains("fb-hint") && !hint.hidden
     && hint.textContent === "🌐 Tap to see it in Korean", hint && hint.textContent);
  tap(rp); await wait(10);
  ok("누르면 한국어", rp.textContent === KO && !rp.classList.contains("fb-tr-on"));
  ok("안내도 「누르면 번역」으로", hint.textContent === "🌐 Tap to see the translation", hint.textContent);
  tap(rp); await wait(10);
  ok("다시 누르면 학습자 언어", rp.textContent === tr("en", KO) && rp.classList.contains("fb-tr-on"));
  ok("눌러서 바꿀 때는 서버에 다시 묻지 않는다", calls.length === 1, calls.length);

  console.log("\n── ② 판정 근거 — 여러 줄을 한 번에, 줄마다 따로");
  calls = [];
  const items = [
    { key: "stage", grade: "mid", why: "끝인사까지 해 보세요", scored: true },
    { key: "turn", grade: "hi", why: "“너는 어때?”처럼 되물었어요", scored: true },
    { key: "repair", grade: "na", why: "이번에는 쓸 일이 없었어요", scored: false },
    { key: "listen", grade: "lo", why: "", scored: true },
  ];
  w.eval(`renderIdcProfile(${JSON.stringify(items)}, 80, "rpIdcList", "idcHead", false)`);
  await wait(40);
  const whys = Array.from(D.querySelectorAll("#rpIdcList .idc-why"));
  ok("근거가 있는 세 줄만 옮긴다 — 한 번의 요청(lines)", calls.length === 1 && Array.isArray(calls[0].lines) && calls[0].lines.length === 3
     && calls[0].who === "feedback", JSON.stringify(calls));
  ok("세 줄 모두 학습자 언어", whys.length === 3 && whys.every((x, i) => x.textContent === tr("en", items[i].why)),
     whys.map(x => x.textContent).join(" | "));
  tap(whys[1]); await wait(10);
  ok("누른 줄만 한국어로", whys[1].textContent === items[1].why && whys[0].textContent === tr("en", items[0].why));
  tap(whys[1]); await wait(10);
  ok("다시 누르면 그 줄도 학습자 언어로", whys[1].textContent === tr("en", items[1].why));
  ok("근거 줄에는 안내 줄을 달지 않는다(화면이 어수선해지지 않게)", !whys[0].nextElementSibling || !whys[0].nextElementSibling.classList.contains("fb-hint"));
  ok("등급·요소 이름은 예전처럼 화면 사전으로", D.querySelector("#rpIdcList .idc-grade").textContent === w.eval('t("idcMid")'));

  console.log("\n── ③ 한국어 화면 · 번역 실패");
  calls = [];
  w.eval(`uiLang = "ko"; fbSetText(document.getElementById("rpReviewEl"), ${JSON.stringify(KO)}, false);`);
  await wait(30);
  ok("한국어 화면이면 한국어 그대로, 누를 것도 없다", rp.textContent === KO && !rp.classList.contains("fb-tr-able") && calls.length === 0);
  ok("안내 줄도 숨긴다", hint.hidden);
  w.eval('uiLang = "en"'); fail = true;
  w.eval(`fbSetText(document.getElementById("rpReviewEl"), "못 옮길 총평이에요.", false)`);
  await wait(40);
  ok("못 옮기면 한국어 그대로, 누를 수 없다", rp.textContent === "못 옮길 총평이에요." && !rp.classList.contains("fb-tr-able") && hint.hidden);
  tap(rp); await wait(10);
  ok("눌러도 그대로", rp.textContent === "못 옮길 총평이에요.");
  fail = false;

  console.log("\n── ④ 자리표시는 옮기지 않는다");
  calls = [];
  w.eval(`fbSetText(document.getElementById("rpReviewEl"), t("revWait"), true)`);
  await wait(30);
  ok("「쓰는 중이에요」는 그대로, 서버도 안 부른다", rp.textContent === w.eval('t("revWait")') && calls.length === 0 && !rp.classList.contains("fb-tr-able"));
  ok("총평이 늦을 때 접는 길도 그대로 작동(자리표시를 알아본다)", (w.eval("revGiveUp(); document.getElementById('rpReviewEl').textContent")) === w.eval('t("revNone")'));

  console.log("\n── ⑤ 연구 자료는 한국어 원문");
  w.eval(`rpFinal = { percent: 50, score: 50, stages: [], idcTotal: 80, scoreVer: 2, review: ${JSON.stringify(KO)},
           idc: [{ key: "stage", grade: "mid", why: "끝인사까지 해 보세요", scored: true }] };`);
  w.eval(`fbSetText(document.getElementById("rpReviewEl"), ${JSON.stringify(KO)}, false);
          renderIdcProfile(rpFinal.idc, 80, "rpIdcList", "idcHead", false);`);
  await wait(40);
  const meta = JSON.parse(w.eval("JSON.stringify(buildSessionMeta())"));
  ok("화면은 번역을 보여도 json 의 판정 근거(idcWhy)는 한국어",
     rp.textContent === tr("en", KO) && D.querySelector("#rpIdcList .idc-why").textContent === tr("en", "끝인사까지 해 보세요")
     && meta.idcWhy && meta.idcWhy.stage === "끝인사까지 해 보세요", JSON.stringify(meta.idcWhy));
  w.eval('transcriptLog = [{ role: "user", text: "같이 가자!", time: "10:00" }, { role: "ai", text: "좋아!", time: "10:00" }];');
  const txt = w.eval("buildTranscriptText()");
  ok("txt 의 총평은 한국어 원문 — 번역이 섞이지 않는다", txt.indexOf("“같이 가자!”라고 먼저 말을 걸어서 좋았어요.") >= 0 && txt.indexOf("EN:") < 0);
  w.eval("rpFinal = null");

  console.log("\n── ⑥ 결과를 보는 중에 화면 언어를 바꾸면");
  calls = [];
  w.eval('uiLang = "vi"; applyLang();');
  await wait(60);
  ok("총평이 새 언어로", rp.textContent === tr("vi", KO), rp.textContent.slice(0, 30));
  ok("판정 근거도 새 언어로", D.querySelectorAll("#rpIdcList .idc-why")[0].textContent === tr("vi", items[0].why));
  ok("안내 줄도 새 언어로", hint.textContent === "🌐 Chạm để xem bằng tiếng Hàn", hint.textContent);
  w.eval('uiLang = "ko"; applyLang();');
  await wait(30);
  ok("한국어로 바꾸면 모두 한국어 원문", rp.textContent === KO && D.querySelectorAll("#rpIdcList .idc-why")[0].textContent === items[0].why);

  console.log("\n── ⑦ 지난 기록 카드");
  calls = [];
  w.eval('uiLang = "en"');
  const card = w.eval(`buildLearnCard({ learn: { review: ${JSON.stringify(KO)}, idcTotal: 80,
      idc: [{ key: "turn", grade: "hi", why: "되물었어요", scored: true }], phrases: [], recasts: [] } })`);
  D.body.appendChild(card);
  await wait(40);
  const hrv = card.querySelector(".hlrn-rv"), hw = card.querySelector(".idc-why");
  ok("지난 기록의 총평도 학습자 언어 먼저", hrv && hrv.textContent === tr("en", KO), hrv && hrv.textContent.slice(0, 30));
  ok("지난 기록의 판정 근거도", hw && hw.textContent === tr("en", "되물었어요"));
  ok("이미 옮긴 총평은 다시 묻지 않는다(판정 근거 한 줄만 물었다)", calls.length === 1 && calls[0].text === "되물었어요", JSON.stringify(calls));
  tap(hrv); await wait(10);
  ok("눌러서 한국어로", hrv.textContent === KO);

  console.log("\n── ⑧-2 대화 설정 화면의 쉬운 말 (저자 결정)");
  w.eval('uiLang = "ko"; applyLang();');
  const txtOf = id => (D.getElementById(id) || {}).textContent || "";
  ok("제목 「대화 설정」", txtOf("styleTitle") === "🎚️ 대화 설정" && txtOf("csbTitleEl") === "⚙️ 대화 설정", txtOf("styleTitle") + " / " + txtOf("csbTitleEl"));
  ok("친밀도 — 낯선 사이 … 절친(BFF)", txtOf("distLabel") === "친밀도" && txtOf("distLowLbl") === "낯선 사이" && txtOf("distHighLbl") === "절친(BFF)",
     [txtOf("distLabel"), txtOf("distLowLbl"), txtOf("distHighLbl")].join(" / "));
  ok("친밀도 다섯 칸", JSON.stringify(w.eval('t("distLv")')) === JSON.stringify(["낯선 사이","아는 사이","적당한 사이","친한 사이","절친(BFF)"]));
  ok("내 지위 — 아랫사람 … 윗사람", txtOf("powerLabel") === "내 지위" && txtOf("powerLowLbl") === "아랫사람" && txtOf("powerHighLbl") === "윗사람",
     [txtOf("powerLabel"), txtOf("powerLowLbl"), txtOf("powerHighLbl")].join(" / "));
  ok("내 지위 다섯 칸", JSON.stringify(w.eval('t("powerLv")')) === JSON.stringify(["아랫사람","조금 아래","비슷해요","조금 위","윗사람"]));
  ok("호아랑 도움 — 없음 · 조금 · 보통 · 많이", txtOf("scafLabel") === "🪜 호아랑 도움" && txtOf("scafLowLbl") === "없음"
     && ["scaf0","scaf1","scaf2","scaf3"].map(k => w.eval(`t("${k}")`)).join("·") === "없음·조금·보통·많이",
     txtOf("scafLabel") + " / " + ["scaf0","scaf1","scaf2","scaf3"].map(k => w.eval(`t("${k}")`)).join("·"));
  const LANGS18 = ["ko","en","zh","ja","vi","th","id","mn","uz","ru","es","fr","ne","lo","my","km","uk","ky"];
  const leftEn = LANGS18.filter(L => /\((Distance|Power)\)/.test(w.eval(`I18N.${L}.distLabel + I18N.${L}.powerLabel`)));
  ok("18개 언어 모두 연구 용어 괄호(Distance·Power)를 뺐다", leftEn.length === 0, leftEn.join(","));
  const badLv = LANGS18.filter(L => { const v = w.eval(`I18N.${L}.powerLv`); return !Array.isArray(v) || v.length !== 5 || v.some(x => !x); });
  ok("18개 언어 모두 내 지위 다섯 칸", badLv.length === 0, badLv.join(","));
  const oldWords = LANGS18.filter(L => ["하급자","상급자","Junior","Senior (VIP)"].includes(w.eval(`I18N.${L}.powerLow`)) || /VIP/.test(w.eval(`I18N.${L}.powerLv.join("")`)));
  ok("예전 말(하급자·상급자·VIP)이 남지 않았다", oldWords.length === 0, oldWords.join(","));
  w.eval('uiLang = "en"; applyLang();');
  ok("영어 화면 — My position · Lower … Higher · Hoarang's help · None",
     txtOf("powerLabel") === "My position" && txtOf("powerLowLbl") === "Lower" && txtOf("powerHighLbl") === "Higher"
     && txtOf("scafLabel") === "🪜 Hoarang's help" && txtOf("scafLowLbl") === "None",
     [txtOf("powerLabel"), txtOf("powerLowLbl"), txtOf("powerHighLbl"), txtOf("scafLabel"), txtOf("scafLowLbl")].join(" / "));
  w.eval('uiLang = "ko"; applyLang();');
  ok("화면 기본 글자(언어 적용 전)도 새 말", /id="styleTitle">🎚️ 대화 설정</.test(html) && /id="powerLowLbl">아랫사람</.test(html)
     && /id="scafLowLbl">없음</.test(html) && !/사용자 지위 \(Power\)/.test(html.split("const I18N")[0]));

  console.log("\n── ⑧ 손으로 고친 자리 (소스)");
  ok("흘러오는 중에는 옮겨 둔 것을 풀고 한국어로", /if \(el\) \{ fbUnbind\(el\); el\.textContent = txt; el\.classList\.add\("writing"\); \}/.test(html));
  ok("다 쓰이면 번역으로 갈아 끼운다", /el\.classList\.remove\("writing"\); fbSetText\(el, txt, !reviewBuf\.trim\(\)\);/.test(html));
  ok("결과 화면·자유 대화 화면·늦게 온 결과 모두 fbSetText", (html.match(/fbSetText\(document\.getElementById\("(rp|free)ReviewEl"\)/g) || []).length === 4);
  ok("화면 언어를 바꾸면 fbRelang", /try \{ fbRelang\(\); \} catch \(e\) \{\}/.test(html));
  const verOf = (t, re) => { const m = t.match(re); return m ? +m[1] : 0; };
  ok("화면 버전 v168 이상", verOf(html, /const APP_VERSION = "v(\d+) \(/) >= 168);
  ok("캐시 이름 hoarang-v168 이상", verOf(fs.readFileSync("static/sw.js", "utf8"), /const CACHE_NAME = 'hoarang-v(\d+)';/) >= 168);

  console.log("\n" + (bad ? "💥 " + bad + "건 실패" : "✅ 모두 통과"));
  process.exit(bad ? 1 : 0);
}, 400);
