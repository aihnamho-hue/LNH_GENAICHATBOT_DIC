// v166test.js — 화면 쪽: 도움 칸 두 개(추천 발화 + 그 번역) · 다시 누르면 새 추천 발화
//
// ★ 지킬 것 (저자: 「추천 발화 두 칸 중 아래 칸에 추천 발화 1의 번역. 도움 칸을 다시 누르면 새 추천 발화」)
//   ① 위 칸 = 추천 발화(한국어, 누르면 한국어만 들려줌) · 아래 칸 = 학습자 화면 언어 번역(누르는 칸 아님)
//   ② 한국어 화면이면 아래 칸이 없다. 서버에도 묻지 않는다.
//   ③ 서버가 번역을 안 실었거나 다른 언어로 실었으면 화면이 /translate(who=learner)로 받아 채운다.
//      같은 문장은 한 번만 묻는다. 못 받으면 아래 칸만 빠진다. 그사이 제안이 바뀌면 옛 번역을 씌우지 않는다.
//   ④ 펴 둔 채로 도움 단추를 다시 누르면 새 추천 발화를 요청한다(again + 지금 떠 있는 것 + 화면 언어).
//      받는 동안 있던 것을 흐리게 둔다. 연타는 한 번만. 대화가 끝났으면 아무 일도 없다. 접기는 ×.
//   ⑤ 대화 도중 화면 언어를 바꾸면 서버에 알리고, 펴 둔 번역 칸을 새 언어로 다시 받는다.
//   ⑥ 영상통화 카드도 같다.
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
const list = () => Array.from(D.getElementById("scfList").children);
const KO = "그냥 좀 짜증 나서 그랬어. 그리고 호아랑은 오늘 뭐 해?";
const EN = "I was just a bit annoyed. And what are you doing today, Hoarang?";

// /translate 흉내 — 무엇을 물었는지 적어 둔다
let calls = [], answers = {}, hold = null;
function fakeFetch(url, opt) {
  if (url === "/translate") {
    const b = JSON.parse(opt.body); calls.push(b);
    const tr = answers[b.lang + "|" + b.text] || "";
    const res = { ok: true, json: () => Promise.resolve(tr ? { ok: true, tr } : { ok: false, tr: "" }) };
    if (hold) return new Promise(r => { const h = hold; hold = null; h.push(() => r(res)); });
    return Promise.resolve(res);
  }
  return Promise.resolve({ ok: false, status: 0, json: () => Promise.resolve({}) });
}

setTimeout(async () => {
  if (err) { console.log("\n💥 화면이 죽었다"); process.exit(1); }
  w.eval("window.__tts = []; ttsPlay = function (x) { window.__tts.push(x); return Promise.resolve(); };");
  w.fetch = fakeFetch;

  console.log("── ① 두 칸 — 위는 추천 발화, 아래는 그 번역");
  w.eval('uiLang = "en"');
  w.eval(`renderScaffoldItems([${JSON.stringify(KO)}], "", [${JSON.stringify(EN)}], "en")`);
  let L = list();
  ok("칸이 두 개", L.length === 2, L.length);
  ok("위 칸은 추천 발화(한국어)", L[0] && L[0].tagName === "BUTTON" && L[0].classList.contains("scf-chip") && L[0].textContent === "💬 " + KO,
     L[0] && L[0].textContent);
  ok("아래 칸은 그 번역", L[1] && L[1].classList.contains("scf-trbox") && L[1].textContent === "🌐 " + EN, L[1] && L[1].textContent);
  ok("번역 칸은 누르는 칸이 아니다(button 아님)", L[1] && L[1].tagName === "DIV");
  ok("서버가 실어 보낸 번역을 썼다 — 따로 묻지 않았다", calls.length === 0, calls.length);
  tap(L[0]);
  ok("위 칸을 누르면 한국어만 들려준다", w.__tts.length === 1 && w.__tts[0] === KO, JSON.stringify(w.__tts));
  w.__tts.length = 0; tap(L[1]);
  ok("아래 칸을 눌러도 아무 소리도 안 난다", w.__tts.length === 0);
  ok("패널이 펴진다", !D.getElementById("scfPanel").classList.contains("hidden"));
  const hv = Array.from(D.getElementById("hvsList").children);
  ok("영상통화 카드도 두 칸(표현 + 번역)", hv.length === 2 && hv[0].tagName === "BUTTON" && hv[1].classList.contains("hvs-tr")
     && hv[1].textContent === "🌐 " + EN, hv.map(x => x.className + ":" + x.textContent).join(" / "));

  console.log("\n── ② 한국어 화면이면 아래 칸이 없다");
  calls = [];
  w.eval(`uiLang = "ko"; renderScaffoldItems([${JSON.stringify(KO)}], "", [], "")`);
  L = list();
  ok("칸 하나(추천 발화만)", L.length === 1 && L[0].classList.contains("scf-chip"), L.length);
  ok("서버에 번역을 묻지 않는다", calls.length === 0, calls.length);
  w.eval(`renderScaffoldItems([${JSON.stringify(KO)}], "", [${JSON.stringify(EN)}], "en")`);
  ok("서버가 영어 번역을 실어 와도 한국어 화면이면 안 보인다", list().length === 1, list().length);

  console.log("\n── ③ 번역이 비었거나 다른 언어면 화면이 받아 채운다");
  const KO2 = "그럼 나도 같이 가도 돼? 몇 시에 만나?", EN2 = "Then can I come too? What time are we meeting?";
  calls = []; answers["en|" + KO2] = EN2;
  w.eval(`uiLang = "en"; renderScaffoldItems([${JSON.stringify(KO2)}], "", [], "")`);
  L = list();
  ok("받는 동안 아래 칸은 「…」", L.length === 2 && L[1].classList.contains("loading") && L[1].textContent === "🌐 …", L[1] && L[1].textContent);
  await wait(20);
  ok("받으면 번역이 들어간다 (v165는 여기서 비어 있었다)", L[1].textContent === "🌐 " + EN2 && !L[1].classList.contains("loading"), L[1].textContent);
  ok("학습자가 할 말이라고 알려서 묻는다(who=learner)", calls.length === 1 && calls[0].who === "learner" && calls[0].lang === "en" && calls[0].text === KO2,
     JSON.stringify(calls));
  ok("영상통화 카드와 동시에 불러도 한 번만 물었다", calls.length === 1, calls.length);
  const hv2 = Array.from(D.getElementById("hvsList").children);
  ok("영상통화 카드에도 같은 번역", hv2[1] && hv2[1].textContent === "🌐 " + EN2, hv2[1] && hv2[1].textContent);

  w.eval(`renderScaffoldItems([${JSON.stringify(KO2)}], "", [], "")`);
  ok("같은 문장은 다시 묻지 않는다(바로 보인다)", calls.length === 1 && list()[1].textContent === "🌐 " + EN2, calls.length);
  w.eval(`renderScaffoldItems([${JSON.stringify(KO)}], "", [], "")`);
  ok("서버가 실어 보냈던 번역도 기억해 둔다(①의 문장)", calls.length === 1 && list()[1].textContent === "🌐 " + EN, calls.length);

  calls = []; answers["en|좋아요. 같이 가요!"] = "Sounds good. Let's go together!";
  w.eval('renderScaffoldItems(["좋아요. 같이 가요!"], "", ["好的，一起去吧！"], "zh")');
  L = list();
  ok("서버 번역이 중국어인데 화면이 영어면 중국어를 버린다", L[1].textContent === "🌐 …", L[1].textContent);
  await wait(20);
  ok("→ 영어로 받아 채운다", calls.length === 1 && calls[0].lang === "en" && list()[1].textContent === "🌐 Sounds good. Let's go together!",
     list()[1].textContent + " / " + JSON.stringify(calls));

  calls = [];
  w.eval('renderScaffoldItems(["번역이 안 되는 말"], "", [], "")');
  await wait(20);
  L = list();
  ok("번역을 못 받으면 아래 칸만 빠진다(위 칸은 그대로)", L.length === 1 && L[0].textContent === "💬 번역이 안 되는 말", L.map(x => x.textContent).join(" / "));

  // 기다리는 사이 다른 제안으로 바뀌면 옛 번역을 씌우지 않는다
  calls = []; hold = []; const gate = hold; answers["en|느린 문장"] = "Slow sentence";
  w.eval('renderScaffoldItems(["느린 문장"], "", [], "")');
  const oldBox = list()[1];
  w.eval(`renderScaffoldItems([${JSON.stringify(KO)}], "", [], "")`);
  gate.forEach(f => f()); await wait(20);
  ok("그사이 바뀌었으면 옛 번역이 새 칸에 들어가지 않는다", list()[0].textContent === "💬 " + KO && list()[1].textContent === "🌐 " + EN
     && !oldBox.isConnected, list().map(x => x.textContent).join(" / "));

  console.log("\n── ④ 펴 둔 채로 다시 누르면 새 추천 발화");
  const sent = [];
  w.__sent = sent;
  w.eval('isConnected = true; ws = { readyState: WebSocket.OPEN, send: function (s) { window.__sent.push(JSON.parse(s)); }, close: function () {} };');
  w.eval(`renderScaffoldItems([${JSON.stringify(KO)}], "", [${JSON.stringify(EN)}], "en")`);
  const btn = D.getElementById("scfBtn");
  tap(btn);
  const req = sent.filter(m => m.type === "hint_request");
  ok("새 제안을 달라고 한다(again)", req.length === 1 && req[0].again === true, JSON.stringify(sent));
  ok("지금 떠 있는 것을 함께 보낸다(서버가 피하게)", req[0] && req[0].shown === KO, req[0] && req[0].shown);
  ok("지금 화면 언어를 함께 보낸다", req[0] && req[0].lang === "en");
  ok("패널은 접히지 않는다(예전엔 접혔다)", !D.getElementById("scfPanel").classList.contains("hidden"));
  ok("받는 동안 있던 것을 흐리게 남겨 둔다", D.getElementById("scfList").classList.contains("scf-busy") && list().length === 2);
  tap(btn);
  ok("받는 중에 또 눌러도 요청은 한 번", sent.filter(m => m.type === "hint_request").length === 1, sent.length);
  w.eval('renderScaffoldItems(["새 제안이에요. 호아랑은 주말에 뭐 했어?"], "", ["This is new. What did you do on the weekend?"], "en")');
  ok("새것이 오면 갈아 끼우고 흐림을 걷는다", list()[0].textContent === "💬 새 제안이에요. 호아랑은 주말에 뭐 했어?"
     && list()[1].textContent === "🌐 This is new. What did you do on the weekend?"
     && !D.getElementById("scfList").classList.contains("scf-busy"));
  tap(btn);
  const req2 = sent.filter(m => m.type === "hint_request");
  ok("또 누르면 또 새 제안 — 이번엔 방금 것을 피하게", req2.length === 2 && req2[1].again && req2[1].shown === "새 제안이에요. 호아랑은 주말에 뭐 했어?",
     JSON.stringify(req2[1]));
  w.eval("scfUnbusy()");

  console.log("\n── ④-2 접기는 ×");
  const x = D.getElementById("scfCloseBtn");
  ok("패널에 × 단추가 있다", !!x && x.closest("#scfPanel") !== null);
  tap(x);
  ok("×를 누르면 접힌다", D.getElementById("scfPanel").classList.contains("hidden"));
  sent.length = 0; w.eval("scfReady = null");
  tap(btn);
  const req3 = sent.filter(m => m.type === "hint_request");
  ok("접힌 뒤 누르면 예전처럼 편다(again 아님) — 화면 언어는 함께", req3.length === 1 && !req3[0].again && req3[0].lang === "en",
     JSON.stringify(sent));
  ok("펴진다", !D.getElementById("scfPanel").classList.contains("hidden"));
  tap(btn);
  ok("처음 것을 기다리는 동안(불러오는 중) 다시 눌러도 겹쳐 묻지 않는다",
     sent.filter(m => m.type === "hint_request").length === 1, JSON.stringify(sent));
  w.eval(`renderScaffoldItems([${JSON.stringify(KO)}], "", [${JSON.stringify(EN)}], "en")`);

  sent.length = 0;
  w.eval("isConnected = false");
  tap(btn);
  ok("대화가 끝났으면 다시 눌러도 아무 일도 없다(흐려지지도 않는다)", sent.length === 0 && !D.getElementById("scfList").classList.contains("scf-busy")
     && list().length === 2);
  w.eval("isConnected = true");

  console.log("\n── ⑤ 대화 도중 화면 언어를 바꾸면");
  sent.length = 0; calls = []; answers["vi|" + KO] = "Mình chỉ hơi bực thôi. Còn Hoarang hôm nay làm gì?";
  w.eval('uiLang = "vi"; applyLang();');
  ok("서버에 새 언어를 알린다(ui_lang)", sent.some(m => m.type === "ui_lang" && m.lang === "vi"), JSON.stringify(sent));
  await wait(20);
  L = list();
  ok("펴 둔 번역 칸을 새 언어로 다시 받는다", L.length === 2 && L[1].textContent === "🌐 Mình chỉ hơi bực thôi. Còn Hoarang hôm nay làm gì?"
     && calls.length === 1 && calls[0].lang === "vi", L[1] && L[1].textContent);
  ok("위 칸(한국어)은 그대로", L[0].textContent === "💬 " + KO);
  sent.length = 0;
  w.eval('uiLang = "ko"; applyLang();');
  ok("한국어로 바꾸면 아래 칸이 사라진다", list().length === 1 && sent.some(m => m.type === "ui_lang" && m.lang === "ko"), list().length);
  w.eval('uiLang = "en"; applyLang();');
  await wait(20);

  console.log("\n── ⑥ 영상통화 카드");
  sent.length = 0; w.eval("scfUnbusy()");
  const hvBtn = D.getElementById("hvScfBtn"), hvCard = D.getElementById("hvScaffold");
  hvCard.classList.add("show");
  tap(hvBtn);
  ok("카드가 나와 있을 때 다시 누르면 새 제안(again)", sent.some(m => m.type === "hint_request" && m.again), JSON.stringify(sent));
  ok("카드는 들어가지 않는다", hvCard.classList.contains("show"));
  ok("카드도 받는 동안 흐리게", D.getElementById("hvsList").classList.contains("scf-busy"));
  w.eval("scfUnbusy(); hvScaffoldHide();");

  console.log("\n── ⑦ 손으로 고친 자리 (소스)");
  ok("도움 단추에 ↻ 표시(펴 둔 동안만 — :has)", /<span class="scf-again" aria-hidden="true">↻<\/span>/.test(html)
     && /\.scf-dock:has\(\.scf-panel:not\(\.hidden\)\) \.scf-btn \.scf-again \{ display: inline-flex; \}/.test(html));
  ok("받은 hint 의 번역 언어(trLang)를 넘긴다 — 미리 온 것·눌러서 받은 것 둘 다",
     /trLang: msg\.trLang \|\| ""/.test(html) && /renderScaffoldItems\(msg\.items \|\| \[\], msg\.stage \|\| "", msg\.tr \|\| \[\], msg\.trLang \|\| ""\)/.test(html));
  ok("다시 눌러 받은 것이 빈손이면 있던 것을 지우지 않는다", /if \(msg\.again && !\(msg\.items \|\| \[\]\)\.length\) scfUnbusy\(\);/.test(html));
  ok("13초 안에 못 받으면 있던 것을 되살린다", /scfTimer = setTimeout\(scfUnbusy, 13000\);/.test(html));
  ok("서버 번역은 지금 화면 언어일 때만 쓴다", /scfPairs\(items, \(trLang && trLang === uiLang\) \? trs : \[\]\)/.test(html));
  // 판 번호는 v166 이상이면 된다(뒤 판에서도 이 검사가 그대로 돌게)
  const verOf = (s, re) => { const m = s.match(re); return m ? +m[1] : 0; };
  ok("화면 버전 v166 이상", verOf(html, /const APP_VERSION = "v(\d+) \(/) >= 166);
  ok("캐시 이름 hoarang-v166 이상", verOf(fs.readFileSync("static/sw.js", "utf8"), /const CACHE_NAME = 'hoarang-v(\d+)';/) >= 166);

  console.log("\n" + (bad ? "💥 " + bad + "건 실패" : "✅ 모두 통과"));
  process.exit(bad ? 1 : 0);
}, 400);
