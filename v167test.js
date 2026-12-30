// v167test.js — 브라우저 기본 알림창(alert·confirm·prompt)을 호아랑 안내창으로
//
// ★ 지킬 것
//   ① 앱 어디에도 기본 알림창이 남아 있지 않다(머리에 「korean-dic.onrender.com 내용:」이 붙는 창).
//   ② 안내창: 제목·할 일·기술 정보(작게). 「확인」을 누르면 닫히고 "ok" 로 끝난다. 겹치면 줄을 선다.
//   ③ 확인창(hoaConfirm): 「확인」→ true · 「취소」·Esc → false.
//   ④ 다시 시도: 「다시 시도」「닫기」 두 단추. 「다시 시도」→ "retry".
//   ⑤ 까닭을 나눈다 — 마이크 허용 안 함 / 다른 앱이 사용 중 / 그 밖 · 인터넷 끊김 / 연결 실패.
//   ⑥ 18개 언어 모두 문구가 있다. 화면 언어를 따라 단추 글도 바뀐다.
//   ⑦ 실제 길: 마이크를 못 켜면(예전엔 「연결에 실패했어요」) 마이크 안내창이 뜬다.
const fs = require("fs"); const { JSDOM, VirtualConsole } = require("jsdom");
const SRC = "app.html";
const vc = new VirtualConsole(); let err = 0;
vc.on("jsdomError", e => { err++; console.log("  ✗ JS 사망:", String(e).slice(0, 190)); });
let nativeCalls = 0;
const dom = new JSDOM(fs.readFileSync(SRC, "utf8"), { runScripts: "dangerously", pretendToBeVisual: true, url: "http://localhost/", virtualConsole: vc,
  beforeParse(w) {
    w.fetch = () => Promise.resolve({ ok: false, status: 0, json: () => Promise.resolve({}) });
    w.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
    w.scrollTo = () => {}; w.HTMLElement.prototype.scrollIntoView = () => {};
    w.HTMLMediaElement.prototype.play = () => Promise.resolve(); w.HTMLMediaElement.prototype.pause = () => {}; w.HTMLMediaElement.prototype.load = () => {};
    w.alert = w.confirm = w.prompt = () => { nativeCalls++; return true; };
    w.AudioContext = w.webkitAudioContext = function () {
      const g = { gain: { value: 0, cancelScheduledValues() {}, setValueAtTime() {}, linearRampToValueAtTime() {} }, connect: x => x, disconnect() {} };
      return { state: "running", currentTime: 0, sampleRate: 16000, destination: {}, createGain: () => g, createMediaElementSource: () => g, createMediaStreamSource: () => g,
               createAnalyser: () => Object.assign({}, g, { fftSize: 512, getFloatTimeDomainData() {} }), resume: () => Promise.resolve(), close: () => Promise.resolve() };
    };
  } });
const w = dom.window, D = w.document;
const tap = el => el.dispatchEvent(new w.MouseEvent("click", { bubbles: true, cancelable: true, view: w }));
const wait = ms => new Promise(r => setTimeout(r, ms));
let bad = 0;
const ok = (m, c, x) => { console.log((c ? "  ✅ " : "  ❌ ") + m + (c ? "" : "   " + (x === undefined ? "" : x))); if (!c) bad++; };
const html = fs.readFileSync(SRC, "utf8");
const ov = () => D.getElementById("hoaNotice");
const btns = () => Array.from(D.querySelectorAll("#hoaNfActions button"));
const shown = () => !ov().classList.contains("hidden");

setTimeout(async () => {
  if (err) { console.log("\n💥 화면이 죽었다"); process.exit(1); }

  console.log("── ① 기본 알림창이 남아 있지 않다");
  const left = html.split("\n").map((l, i) => [i + 1, l]).filter(([, l]) =>
    /(?<![\w.])(alert|confirm)\(|(?<![\w.])prompt\(/.test(l) && !/hoaConfirm|function hoa/.test(l));
  ok("alert·confirm·prompt 호출이 하나도 없다", left.length === 0, JSON.stringify(left.slice(0, 3)));
  ok("안내창 자리가 있다(호아랑 얼굴·제목·할 일·기술 정보·단추)", !!ov() && !!D.getElementById("hoaNfHam") && !!D.getElementById("hoaNfTitle")
     && !!D.getElementById("hoaNfMsg") && !!D.getElementById("hoaNfDetail") && !!D.getElementById("hoaNfActions"));
  ok("처음에는 닫혀 있다", !shown());

  console.log("\n── ② 안내창");
  w.eval('uiLang = "ko"');
  let r1; w.eval('window.__p1 = hoaNotice({ title: "제목 하나", msg: "할 일 하나", detail: "close 1006" })');
  w.__p1.then(v => { r1 = v; });
  ok("뜬다", shown());
  ok("제목·할 일", D.getElementById("hoaNfTitle").textContent === "제목 하나" && D.getElementById("hoaNfMsg").textContent === "할 일 하나");
  ok("기술 정보는 괄호에 작게", !D.getElementById("hoaNfDetail").hidden && D.getElementById("hoaNfDetail").textContent === "(close 1006)",
     D.getElementById("hoaNfDetail").textContent);
  ok("단추는 「확인」 하나", btns().length === 1 && btns()[0].textContent === "확인", btns().map(b => b.textContent).join("/"));
  let r2; w.eval('window.__p2 = hoaNotice("둘째 안내")'); w.__p2.then(v => { r2 = v; });
  ok("겹치면 줄을 선다(첫째가 그대로 떠 있다)", D.getElementById("hoaNfMsg").textContent === "할 일 하나");
  tap(btns()[0]); await wait(120);
  ok("「확인」→ ok 로 끝난다", r1 === "ok", r1);
  ok("이어서 둘째가 뜬다(글자만 받아도 된다)", shown() && D.getElementById("hoaNfMsg").textContent === "둘째 안내");
  ok("제목이 없으면 제목 줄을 비운다", D.getElementById("hoaNfTitle").textContent === "");
  ok("기술 정보가 없으면 숨긴다", D.getElementById("hoaNfDetail").hidden);
  tap(btns()[0]); await wait(120);
  ok("둘째도 닫힌다", r2 === "ok" && !shown());

  console.log("\n── ③ 확인창");
  let c1; w.eval('window.__c1 = hoaConfirm("대화를 끝낼까요?")'); w.__c1.then(v => { c1 = v; });
  ok("단추 둘: 확인·취소", btns().map(b => b.textContent).join("/") === "확인/취소", btns().map(b => b.textContent).join("/"));
  tap(btns()[1]); await wait(80);
  ok("「취소」→ false", c1 === false, c1);
  let c2; w.eval('window.__c2 = hoaConfirm("대화를 끝낼까요?")'); w.__c2.then(v => { c2 = v; });
  tap(btns()[0]); await wait(80);
  ok("「확인」→ true", c2 === true, c2);
  let c3; w.eval('window.__c3 = hoaConfirm("나갈까요?")'); w.__c3.then(v => { c3 = v; });
  D.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Escape", bubbles: true })); await wait(80);
  ok("Esc → 취소(false)", c3 === false && !shown(), c3);

  console.log("\n── ④ 다시 시도");
  let rr; w.eval('window.__r = hoaNotice(Object.assign(connFailInfo(), { retry: true, detail: "close 1006" }))'); w.__r.then(v => { rr = v; });
  ok("단추 둘: 다시 시도·닫기", btns().map(b => b.textContent).join("/") === "다시 시도/닫기", btns().map(b => b.textContent).join("/"));
  ok("연결 실패 문구", D.getElementById("hoaNfTitle").textContent === "호아랑과 연결하지 못했어요");
  tap(btns()[0]); await wait(80);
  ok("「다시 시도」→ retry", rr === "retry", rr);

  console.log("\n── ⑤ 까닭을 나눈다");
  const mf = n => JSON.parse(w.eval(`JSON.stringify(micFailInfo({ name: ${JSON.stringify(n)} }))`)).title;
  ok("NotAllowedError → 마이크를 쓸 수 없어요(허용)", mf("NotAllowedError") === "마이크를 쓸 수 없어요");
  ok("SecurityError → 같은 안내", mf("SecurityError") === "마이크를 쓸 수 없어요");
  ok("NotReadableError → 다른 앱이 마이크를 쓰고 있어요", mf("NotReadableError") === "다른 앱이 마이크를 쓰고 있어요");
  ok("AbortError → 같은 안내", mf("AbortError") === "다른 앱이 마이크를 쓰고 있어요");
  ok("NotFoundError → 마이크를 켜지 못했어요", mf("NotFoundError") === "마이크를 켜지 못했어요");
  ok("이름 없는 오류도 터지지 않는다", JSON.parse(w.eval("JSON.stringify(micFailInfo(null))")).title === "마이크를 켜지 못했어요");
  Object.defineProperty(w.navigator, "onLine", { configurable: true, get: () => false });
  ok("오프라인이면 「인터넷이 끊겨 있어요」", JSON.parse(w.eval("JSON.stringify(connFailInfo())")).title === "인터넷이 끊겨 있어요");
  Object.defineProperty(w.navigator, "onLine", { configurable: true, get: () => true });
  ok("온라인이면 「호아랑과 연결하지 못했어요」", JSON.parse(w.eval("JSON.stringify(connFailInfo())")).title === "호아랑과 연결하지 못했어요");

  console.log("\n── ⑥ 18개 언어");
  const KEYS = ["nfConnT","nfConnB","nfOffT","nfOffB","nfMicDenyT","nfMicDenyB","nfMicBusyT","nfMicBusyB","nfMicOtherT","nfMicOtherB","nfRetry","nfOk","nfClose","nfCancel"];
  const LANGS = ["ko","en","zh","ja","vi","th","id","mn","uz","ru","es","fr","ne","lo","my","km","uk","ky"];
  const miss = [];
  for (const L of LANGS) for (const K of KEYS) {
    const v = w.eval(`(I18N[${JSON.stringify(L)}]||{})[${JSON.stringify(K)}]`);
    if (!v || typeof v !== "string") miss.push(L + "." + K);
    else if (L !== "ko" && K !== "nfOk" && v === w.eval(`I18N.ko[${JSON.stringify(K)}]`)) miss.push(L + "." + K + "(한국어 그대로)");
  }
  ok("열네 문구 × 18개 언어 모두 있다", miss.length === 0, miss.slice(0, 6).join(", "));
  w.eval('uiLang = "vi"');
  let rv; w.eval('window.__v = hoaNotice(Object.assign(micFailInfo({ name: "NotReadableError" }), {}))'); w.__v.then(v => { rv = v; });
  ok("화면 언어가 베트남어면 베트남어로", D.getElementById("hoaNfTitle").textContent === "Ứng dụng khác đang dùng micro" && btns()[0].textContent === "OK",
     D.getElementById("hoaNfTitle").textContent);
  tap(btns()[0]); await wait(80);
  w.eval('uiLang = "ru"');
  let rc; w.eval('window.__rc = hoaConfirm("?")'); w.__rc.then(v => { rc = v; });
  ok("러시아어 확인창 단추", btns().map(b => b.textContent).join("/") === "ОК/Отмена", btns().map(b => b.textContent).join("/"));
  tap(btns()[1]); await wait(80);
  w.eval('uiLang = "ko"');

  console.log("\n── ⑦ 손으로 복사할 칸");
  w.eval('hoaNotice({ msg: "주소를 복사해 주세요", copyText: "https://korean-dic.onrender.com/" })');
  const cp = D.getElementById("hoaNfCopy");
  ok("주소 칸이 보이고 값이 들어 있다", !cp.hidden && cp.value === "https://korean-dic.onrender.com/");
  tap(btns()[0]); await wait(80);
  w.eval('hoaNotice("다음 안내")');
  ok("다음 안내에서는 주소 칸이 사라진다", cp.hidden);
  tap(btns()[0]); await wait(80);

  console.log("\n── ⑧ 실제 길 — 마이크를 못 켜면");
  ok("마이크 실패 자리가 micFailInfo 를 쓴다(예전엔 「연결에 실패했어요」)",
     /stopSession\(\);\s*\n\s*hoaNotice\(Object\.assign\(micFailInfo\(e\), \{ detail: \(e && e\.name\) \|\| "" \}\)\);/.test(html));
  ok("한 번도 못 붙으면 connFailInfo + 기술 정보", (html.match(/hoaNotice\(Object\.assign\(connFailInfo\(\), \{ detail: lastCloseInfo \}\)\);/g) || []).length === 2);
  ok("시간 초과는 「다시 시도」로 깨워서 다시 붙는다",
     /hoaNotice\(Object\.assign\(connFailInfo\(\), \{ retry: true, detail: lastCloseInfo \}\)\)\s*\n\s*\.then\(r => \{ if \(r === "retry"\) wakeServer\(true\)\.then\(\(\) => startSession\(\)\); \}\);/.test(html));
  // ★ v170 — 셋에서 둘로. 뒤로 가기를 받는 곳이 둘이라 같은 물음이 두 번 떴다 → 홈 단추 길 하나로 모았다
  ok("대화 끝내기 확인 두 곳(홈 단추·영상통화)이 hoaConfirm", (html.match(/hoaConfirm\(t\("backConfirm"\)\)/g) || []).length === 2);
  ok("결과 보는 중 나가기 확인도 hoaConfirm", /hoaConfirm\(t\("quitConfirm"\)\)\.then\(ok => \{ if \(ok\) goHome\(\); \}\);/.test(html));
  // 실제 길을 돌려 본다 — 소켓은 붙었는데 마이크가 막힌 경우(교실에서 본 바로 그 화면)
  w.eval(`initAudioCapture = async function () { const e = new Error("denied"); e.name = "NotAllowedError"; throw e; };
    window.__FakeWS = class { constructor(u) { this.url = u; this.readyState = 0; window.__lastWS = this; } send() {} close() { this.readyState = 3; } };
    Object.assign(window.__FakeWS, { CONNECTING: 0, OPEN: 1, CLOSING: 2, CLOSED: 3 });
    WebSocket = window.__FakeWS;`);
  let flowErr = "";
  try {
    w.eval('mode = "free"; startSession();');
    const sock = w.__lastWS;
    sock.readyState = 1;
    await sock.onopen();
    await wait(200);
  } catch (e) { flowErr = String(e).slice(0, 160); }
  ok("(실제 길) 대화를 열다 마이크가 막히면 마이크 안내창이 뜬다", !flowErr && shown()
     && D.getElementById("hoaNfTitle").textContent === "마이크를 쓸 수 없어요"
     && D.getElementById("hoaNfDetail").textContent === "(NotAllowedError)",
     flowErr || D.getElementById("hoaNfTitle").textContent + " / " + D.getElementById("hoaNfDetail").textContent);
  ok("「연결에 실패했어요」는 뜨지 않는다", D.getElementById("hoaNfMsg").textContent.indexOf("연결에 실패") < 0);
  if (shown()) { tap(btns()[0]); await wait(80); }
  ok("브라우저 기본 알림창은 한 번도 안 불렸다", nativeCalls === 0, nativeCalls);
  // 판 번호는 v167 이상이면 된다(뒤 판에서도 이 검사가 그대로 돌게)
  const verOf = (s, re) => { const m = s.match(re); return m ? +m[1] : 0; };
  ok("화면 버전 v167 이상", verOf(html, /const APP_VERSION = "v(\d+) \(/) >= 167);
  ok("캐시 이름 hoarang-v167 이상", verOf(fs.readFileSync("static/sw.js", "utf8"), /const CACHE_NAME = 'hoarang-v(\d+)';/) >= 167);

  console.log("\n" + (bad ? "💥 " + bad + "건 실패" : "✅ 모두 통과"));
  process.exit(bad ? 1 : 0);
}, 400);
