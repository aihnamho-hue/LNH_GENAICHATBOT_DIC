// v170test.js — 화면 쪽: 끝내기 단추 자리 · 도움 카드 · 점수 크기 · 물음의 앞뒤 대화 · 좌우 정렬 · 단추의 오방색
//
// ★ 지킬 것 (저자의 지적에서 온 것들)
//   ① 「앤드컨버세이션 버튼이 너무 아래에 있어」 → 끝내기 단추는 아래 단추 묶음 안, 기기 안전 영역 위
//      도움 카드는 말하기 단추를 덮지 않는다(흐름 안). 읽는 동안 저절로 들어가지 않는다.
//   ② 「점수 50pts만 너무 크다」 → 세 칸·글자 크기가 같다. 단위만 작게.
//   ③ 「저 하나의 발화만으로 상황을 추론하기 힘들다」 → 물음 위에 앞뒤 대화. 근거 줄은 고른 뒤에만.
//   ④ 「호아랑은 왼쪽, 사용자 턴은 오른쪽」 → 글자 정렬까지. 지난 대화·발화 연습도 같다.
//   ⑤ 「오방색을 바탕으로 세련되게」 → 한 색에 한 뜻. 말하기(적)와 끝내기(흑)가 다르다.
//   ⑦ 갤럭시의 뒤로 가기 — 모든 창에서 한 단계씩. 받는 곳은 하나.
const fs = require("fs"); const { JSDOM, VirtualConsole } = require("jsdom");
const vc = new VirtualConsole(); let err = 0;
vc.on("jsdomError", e => { err++; console.log("  ✗ JS 사망:", String(e).slice(0, 190)); });
const html = fs.readFileSync("app.html", "utf8");
const LES = JSON.parse(fs.readFileSync("idc_corpus/turn.json", "utf8")).items.find(x => x.id === "turn-3");
const LESSON = { from: "corpus", id: LES.id, place: LES.place, place_n: "Talking about vacation", script: LES.script.map(l => ({ speaker: l.speaker, text: l.text, native: "(tr)" })), mark: LES.mark,
  quiz: { q: LES.quiz.q, q_n: "What did it do?", hint: LES.quiz.hint, hint_n: "", n: 3, ans: "b", a: LES.quiz.wrong1, b: LES.quiz.right, c: LES.quiz.wrong2, a_n: "", b_n: "", c_n: "", ctx: LES.quiz.ctx, ev: LES.quiz.ev },
  forms: LES.forms, drills: LES.drills, forms_filled: LES.forms_filled, meaning: LES.meaning.map(ko => ({ ko, native: "" })), el: "turn", easy: "말할 차례 주고받기", acad: "차례 관리", emoji: "🎙️", pool: 5 };
const dom = new JSDOM(html, { runScripts: "dangerously", pretendToBeVisual: true, url: "http://localhost/", virtualConsole: vc,
  beforeParse(w) {
    w.fetch = (u) => Promise.resolve(u === "/idc-lesson" ? { ok: true, json: () => Promise.resolve(JSON.parse(JSON.stringify(LESSON))) }
      : u === "/idc-drill" ? { ok: true, json: () => Promise.resolve({ drills: LES.drills }) } : { ok: false, status: 0, json: () => Promise.resolve({}) });
    w.__phone = false;      // 폰 폭인가 — 아래에서 바꿔 가며 본다
    w.matchMedia = (q) => ({ get matches() { return /max-width: 820px/.test(q) ? w.__phone : false; }, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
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
const css = html.match(/<style>([\s\S]*?)<\/style>/)[1].replace(/\/\*[\s\S]*?\*\//g, "");
// 선택자가 정확히 이것인 규칙의 몸통(맨 마지막 것)
const rule = (sel) => { const r = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(m => m[1].split(",").some(s => s.trim() === sel)); return r.length ? r.map(m => m[2]).join(";") : ""; };
const LANGS = ["ko","en","zh","ja","vi","th","id","mn","uz","ru","es","fr","ne","lo","my","km","uk","ky"];

setTimeout(async () => {
  if (err) { console.log("\n💥 화면이 죽었다"); process.exit(1); }
  w.eval("window.__tts = []; ttsPlay = function (x) { window.__tts.push(x); return Promise.resolve(); };");

  console.log("── ① 끝내기 단추와 도움 카드");
  const end = D.getElementById("hvEndBtn"), foot = D.getElementById("hvFoot"), ctl = D.getElementById("hvControls"), card = D.getElementById("hvScaffold");
  ok("끝내기 단추가 아래 단추 묶음 안에 있다(예전에는 묶음 밖, 화면 끝)", end && ctl.contains(end) && end.parentElement === foot);
  ok("도움 단추와 한 줄에 나란히", foot && foot.children.length === 2 && foot.children[0].id === "hvScfBtn");
  ok("아래를 기기 안전 영역만큼 비우고, 없어도 18px 은 띄운다", /padding: 0 14px max\(18px, calc\(env\(safe-area-inset-bottom, 0px\) \+ 12px\)\)/.test(rule(".hv-controls")), rule(".hv-controls"));
  ok("끝내기 단추를 못 박아 띄우지 않는다", !/position:\s*(absolute|fixed)/.test(rule(".hv-end")));
  w.eval("openHamView()");
  const order = [...ctl.children].map(e => e.id || e.className);
  ok("위에서부터 말하기 → 빠른 단추 → 도움·끝내기", order[0] === "pttBtn" && /quick-bar/.test(order[1]) && order[2] === "hvFoot", order.join(" / "));
  ok("도움 카드는 화면 흐름 안 — 말하기 단추 묶음 바로 위", card.nextElementSibling === ctl && /position: relative/.test(rule(".hv-scaffold")) && !/bottom:/.test(rule(".hv-scaffold")), rule(".hv-scaffold"));
  ok("호아랑 무대가 남는 자리만큼 커지고 줄어든다", /flex: 0 1 calc\(/.test(rule(".hv-stage-slot .stage")) && /min-height: 0/.test(rule(".hv-stage-slot .stage")) && /116cqh/.test(css));      // v172 — 모자라면 줄고(0 1), 크기는 칸의 높이를 따른다(cqh)
  w.eval('uiLang = "en"; hvScfWanted = true; renderScaffoldItems(["시청역에 어떻게 가요?"], "", ["How do I get to City Hall?"], "en");');
  ok("표현이 오면 카드가 나온다", card.classList.contains("show"));
  ok("표현이 있으면 저절로 들어가지 않는다(빈손일 때만 4.5초)", /hvScaffoldPeek\(arr\.length \? 0 : 4500\)/.test(html) && /if \(ms\) hvScfHideTimer = setTimeout\(hvScaffoldHide, ms\)/.test(html));
  // 저자: 「예전 홈화면처럼 하나의 칸에 한국어 표현이 하나 그리고 그 아래에 얇은 폰트로 모국어 하나」
  const chip = D.querySelector("#hvsList .scf-chip");
  ok("도움 카드는 한 칸 — 굵은 한국어(16px), 바로 아래 얇은 모국어(13px)", D.querySelectorAll("#hvsList > *").length === 1 && chip.querySelector(".sc-ko").textContent === "시청역에 어떻게 가요?" && chip.querySelector(".sc-tr").textContent === "How do I get to City Hall?"
     && /font-size: var\(--t-ko-s\); font-weight: 700/.test(rule(".sc-ko")) && /font-size: 13px; font-weight: 400/.test(rule(".sc-tr")) && !/dashed/.test(rule(".scf-chip")));
  tap(D.getElementById("hvsCloseBtn"));
  ok("✕ 를 누르면 들어가고, 차례가 바뀌어도 저절로 나오지 않는다", !card.classList.contains("show") && w.eval("hvScfWanted") === false);
  ok("호아랑이 대답을 시작하면 지난 자리의 카드는 들어간다", /appendTranscript\("ai", msg\.text\);\s*if \(hvScfWanted\) \{ hvScfWanted = false; hvScaffoldHide\(\); \}/.test(html.replace(/\/\/[^\n]*/g, "")));
  w.eval('hvSetCaption("가".repeat(30))'); const c0 = D.getElementById("hvCaption").className;
  w.eval('hvSetCaption("가".repeat(60))'); const c1 = D.getElementById("hvCaption").className;
  w.eval('hvSetCaption("가".repeat(120))'); const c2 = D.getElementById("hvCaption").className;
  ok("말이 길면 말풍선 글씨를 한두 단계 줄인다", !/long/.test(c0) && /\blong/.test(c1) && /vlong/.test(c2), [c0, c1, c2].join(" | "));
  w.eval("closeHamView()");

  console.log("── ①-2 빠른 단추 · 도움 — 18개 언어");
  let two = [];
  for (const l of LANGS) {
    w.eval(`uiLang = "${l}"; applyLang();`);
    const q = [...D.querySelectorAll(".quick-btn")], nm = q.map(b => b.getAttribute("aria-label") || "");
    if (q.length !== 4 || q.some(b => /[\p{L}\p{N}]/u.test(b.textContent)) || q.some(b => !b.querySelector(".qb-ic"))) two.push(l + " 글자가 남음");
    if (nm.some(x => !x.trim()) || new Set(nm).size !== 4 || (l !== "ko" && nm[0] === "천천히")) two.push(l + " 읽어 주는 이름 " + nm.join("/"));
    if (!D.getElementById("hvScfLbl").textContent.trim() || (l !== "en" && D.getElementById("hvScfLbl").textContent === "Help")) two.push(l + " 도움");
  }
  ok("빠른 단추는 그림만 — 글자 없음, 읽어 주는 이름은 남음 — 열여덟 언어 모두", !two.length, two.join(" · "));
  w.eval('uiLang = "en"; applyLang();');
  ok("읽어 주는 이름 — 영어 Slower · Faster · Again · Simpler", [...D.querySelectorAll(".quick-btn")].map(e => e.getAttribute("aria-label")).join() === "Slower,Faster,Again,Simpler");
  ok("도움 단추는 사다리 — 「쉽게」의 전구와 겹치지 않는다", D.querySelector('#hvScfBtn use[href="#ic-ladder"]') && D.querySelector('#scfBtn use[href="#ic-ladder"]') && !D.querySelector('#hvScfBtn use[href="#ic-hint"], #scfBtn use[href="#ic-hint"]'));
  const hc = [...D.querySelectorAll(".home-card")];
  ok("첫 화면 카드 셋은 이름만 — 아래 설명 줄이 없다", hc.length === 3 && !D.querySelector(".hc-desc") && hc.every(c => c.querySelector(".hc-txt").children.length === 1 && c.querySelector(".hc-title").textContent.trim()));

  console.log("── ② 점수 — 다른 칸과 같은 크기");
  ok("세 칸의 폭이 같다", /grid-template-columns: repeat\(3, 1fr\)/.test(rule(".result-cards")));
  ok("점수 칸만 글자를 키우던 규칙이 없다", !/\.r-card\.score/.test(css));
  D.getElementById("rcScoreVal").textContent = "50 pts"; w.eval("scoreUnitSmall()");
  const sv = D.getElementById("rcScoreVal");
  ok("숫자는 그대로, 단위만 작게 — 글은 「50 pts」 그대로", sv.textContent === "50 pts" && sv.firstChild.textContent === "50" && sv.querySelector(".r-unit").textContent === " pts", sv.innerHTML);
  ok("한 줄에 담는다", /white-space: nowrap/.test(rule(".r-card .r-inner")));
  ok("판정 이름표를 42px 로 못 박지 않는다(Great 가 꺾였다)", !/width: 42px/.test(rule(".idc-grade")) && /overflow-wrap: normal/.test(rule(".idc-grade")));

  console.log("── ③ 요소 배우기 물음 — 앞뒤 대화");
  w.eval('idlOpen({key:"turn", easy:"말할 차례 주고받기", acad:"차례 관리", emoji:"🎙️", gist:""})'); await wait(120);
  w.eval("idl.step = 2; idlPaint();"); await wait(20);
  const B = D.getElementById("idlBody"), L = () => [...B.querySelectorAll(".idl-ctx .idl-line")];
  const [a, b] = LES.quiz.ctx;
  ok(`정해 둔 앞뒤 대화 ${b - a + 1}줄이 함께 보인다`, L().length === b - a + 1, L().length);
  ok("어디서 나눈 말인지 한 줄", B.querySelector(".idl-place") && B.querySelector(".idl-place").textContent.includes(LES.place));
  ok("표시한 줄 하나에만 불이 켜진다", L().filter(x => x.classList.contains("lit")).length === 1 && L().find(x => x.classList.contains("lit")).textContent.includes("너는?"));
  ok("호아랑은 왼쪽, 나는 오른쪽(mine)", L().every(x => x.classList.contains("mine") === (LES.script[+x.dataset.i].speaker === "user")));
  ok("고르기 전에는 근거를 알려 주지 않는다", !B.querySelector(".ev"));
  ok("대화가 물음보다 먼저 나온다", B.querySelector(".idl-ctx").compareDocumentPosition(B.querySelector(".idl-ask")) & 4);
  const more = B.querySelector(".idl-more"); ok("나머지 대화는 ⋯ 로 펴 볼 수 있다", !!more);
  tap(more); ok("누르면 대화 전체가 보인다", L().length === LES.script.length, L().length);
  w.eval("idl.ctxAll = false; idlPaint();");
  tap(B.querySelectorAll(".idl-opt")[0]); await wait(20);
  ok("고른 뒤에는 근거가 되는 줄에 표시한다", L().filter(x => x.classList.contains("ev")).map(x => +x.dataset.i).join() === LES.quiz.ev.join());
  await wait(1100);
  ok("되돌아온 뒤에도 근거와 짚어 준 말이 남아 있다", !!B.querySelector(".ev") && !!B.querySelector(".idl-miss"));
  w.eval("idlHi(2)"); ok("재생 표시는 줄 번호로 찾는다(일부만 보여도 맞다)", L().find(x => x.classList.contains("on")) && L().find(x => x.classList.contains("on")).dataset.i === "2");
  w.eval("idlHi(-1); idlClose();");

  console.log("── ④ 좌우 정렬");
  ok("호아랑의 줄은 글자도 왼쪽", /text-align: left/.test(rule(".sc-line")) && /margin-right: auto/.test(rule(".sc-line")));
  ok("학습자의 줄은 글자도 오른쪽", /text-align: right/.test(rule(".sc-line.mine")) && /margin-left: auto/.test(rule(".sc-line.mine")));
  ok("줄 사이를 띄운다", /gap: 7px/.test(rule(".idl-talk")));
  ok("발화 연습의 「내가 할 말」은 오른쪽", /text-align: right/.test(rule(".pr-target")) && /margin: 14px 0 10px auto/.test(rule(".pr-target")) && !/pr-target";\s*tgt\.style\.cssText = "text-align:left"/.test(html));
  w.localStorage.setItem("masamasaHistory", JSON.stringify([{ ts: new Date().toISOString(), mode: "rp", title: "길 묻기", preview: "p", text: "호아랑: 어서 오십시오.\n나: 안녕하세요.", turns: [{ r: "ham", t: "어서 오십시오." }, { r: "me", t: "안녕하세요. 시청역에 어떻게 가요?" }] },
    { ts: new Date().toISOString(), mode: "free", title: "옛 기록", preview: "p", text: "호아랑: 옛날 말" }]));
  w.eval("openHistory()");
  const hi = [...D.querySelectorAll(".hist-item")]; tap(hi[0]);
  const hl = [...hi[0].querySelectorAll(".hi-talk .sc-line")];
  ok("지난 대화도 호아랑 왼쪽 · 나 오른쪽", hl.length === 2 && !hl[0].classList.contains("mine") && hl[1].classList.contains("mine"), hi[0].querySelector(".hi-body").innerHTML.slice(0, 160));
  tap(hi[1]); ok("차례가 안 쌓인 옛 기록은 글로 그대로 보인다", /옛날 말/.test(hi[1].querySelector(".hi-body").textContent));

  console.log("── ⑤ 단추의 오방색 — 한 색에 한 뜻");
  ok("청 = 시작·다음", /background-color: var\(--cheong\)/.test(rule(".action-btn")));
  ok("적 = 말하기 — 대화·연습 단추가 같다", /background(-color)?: var\(--jeok\)/.test(rule(".ptt-btn")) && /background(-color)?: var\(--jeok\)/.test(rule(".pr-mic")));
  ok("주제 대화라고 색이 바뀌지 않는다", !/body\[data-mode="rp"\] \.(ptt-btn|pr-mic)/.test(css));
  ok("황 = 도움", /background-color: var\(--hwang\)/.test(rule(".hv-scf-btn")) && /background-color: var\(--hwang\)/.test(rule(".scf-btn")));
  ok("흑 = 끝내기 — 말하기와 색이 다르다", /background-color: var\(--heuk\)/.test(rule(".hv-end")) && /background-color: var\(--heuk\)/.test(rule(".action-btn.recording")) && !/jeok|danger|B4543A/.test(rule(".hv-end")));
  ok("백 = 곁가지(뒤로·빠른 단추·내보내기)", [".action-btn.ghost", ".quick-btn", ".export-btn", ".idl-btn"].every(x => /background(-color)?: var\(--baek\)/.test(rule(x))));
  // 무늬 — 저자: 「버튼에 무늬가 다 빠진 건 아쉬워」「오방색도 더 살리고 … 한국의 전통 문양이나 그런 것들 찾아서 가미해봐」
  const MUN = { cheong: [".action-btn", ".home-card"], jeok: [".ptt-btn", ".pr-mic", ".home-card.hc-rp"], hwang: [".scf-btn", ".hv-scf-btn", ".home-card.hc-free"], baek: [".action-btn.ghost", ".idl-btn", ".export-btn"], heuk: [".action-btn.recording", ".hv-end"] };
  ok("색마다 무늬가 하나씩 — 청 구름 · 적 연꽃 · 황 빛살 · 백 빗금 · 흑 국화", Object.keys(MUN).every(k => MUN[k].every(x => rule(x).includes("var(--mun-" + k + ")"))), Object.keys(MUN).filter(k => !MUN[k].every(x => rule(x).includes("var(--mun-" + k + ")"))).join());
  // 뒤에 오는 규칙이 background: 로 덮으면 무늬가 지워진다 — 차례까지 본다(발화 연습 단추가 그렇게 민무늬가 됐다)
  const wiped = [".action-btn", ".ptt-btn", ".pr-mic", ".scf-btn", ".hv-scf-btn", ".idl-btn", ".export-btn", ".action-btn.ghost", ".hv-end"].filter(x => { const r = rule(x); return r.lastIndexOf("background-image:") < 0 || /(^|[;\s])background:/.test(r.slice(r.lastIndexOf("background-image:"))); });
  ok("뒤의 규칙이 무늬를 지우지 않는다", !wiped.length, wiped.join());
  ok("무늬는 양 끝에만 — 반쪽씩 걸쳐 글씨 자리를 비운다", /left calc\(var\(--ms, 84px\) \/ -2\) center, right calc\(var\(--ms, 84px\) \/ -2\) center/.test(rule(".action-btn")));
  ok("색이 바뀔 때 무늬가 지워지지 않는다(background 가 아니라 background-color)", ![...css.matchAll(/([^{}]*\.(?:action-btn|ptt-btn|pr-mic|scf-btn|hv-scf-btn|hv-end|idl-btn|export-btn)[^{},]*:hover[^{}]*|[^{}]*\.(?:ptt-btn\.talking|pr-mic\.rec) )\{([^{}]*)\}/g)].some(m => /(^|[;\s])background:/.test(m[2])));
  const pics = Object.keys(MUN).map(k => "static/munyang/" + k + ".webp");
  ok("무늬 그림 다섯이 있고 가볍다(합쳐 80KB 아래)", pics.every(f => fs.existsSync(f) && fs.readFileSync(f).slice(8, 12).toString() === "WEBP") && pics.reduce((n, f) => n + fs.statSync(f).size, 0) < 80000);
  ok("단추 바탕에 SVG 를 바로 깔지 않는다(크로뮴이 조각을 다른 단추 위에 찍었다)", !/url\([^)]*\.svg/.test(css) && !/url\("data:image\/svg/.test(css));
  const src = fs.existsSync("static/munyang/SOURCE.txt") ? fs.readFileSync("static/munyang/SOURCE.txt", "utf8") : "";
  ok("출처를 밝힌다 — 문화포털 · 한국문화정보원 · 공공누리 제1유형 · 문양 번호", /문화포털/.test(src) && /한국문화정보원/.test(src) && /제1유형/.test(src) && ["4748", "5939", "5538", "5052", "5171"].every(n => src.includes(n)) && /문화포털 전통문양/.test(D.getElementById("srcOverlay").textContent) && /제1유형/.test(D.getElementById("srcOverlay").textContent));
  // 글씨 대비 — 흰 글씨(청·적), 짙은 글씨(황)
  const v = n => (css.match(new RegExp("--" + n + ":\\s*(#[0-9A-Fa-f]{6})")) || [])[1];
  const lum = h => { const c = [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16) / 255).map(x => x <= .03928 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4)); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
  const cr = (x, y) => { const p = [lum(x), lum(y)].sort((m, n) => n - m); return (p[0] + .05) / (p[1] + .05); };
  const con = [["청·흰 글씨", v("cheong"), "#FFFFFF"], ["적·흰 글씨", v("jeok"), "#FFFFFF"], ["황·짙은 글씨", v("hwang"), v("hwang-ink")], ["흑·흰 글씨", v("heuk"), "#FFFFFF"]].map(([n, x, y]) => [n, +cr(x, y).toFixed(1)]);
  ok("글씨가 잘 읽힌다(대비 4.5 넘게): " + con.map(x => x.join(" ")).join(" · "), con.every(x => x[1] >= 4.5));
  ok("못 누르는 단추는 흐리게 보인다", /opacity: 0\.38/.test(rule(".action-btn:disabled")));

  console.log("── ⑥ 갤럭시·아이폰");
  const phone = css.slice(css.lastIndexOf("@media (max-width: 560px)"));
  ok("배우기·듣기·연습·결과·지난 대화는 화면 하나를 다 쓴다", /:is\(#idcOverlay, #idlOverlay, #rpScriptOverlay, #rpBriefOverlay, #prOverlay, #rpResultOverlay, #freeFbOverlay, #histOverlay\) > \.lang-box \{[^}]*height: 100%/.test(phone));
  ok("그 화면들도 아래 안전 영역을 비운다", /max\(18px, calc\(env\(safe-area-inset-bottom, 0px\) \+ 12px\)\)/.test(phone));
  ok("폰 규칙이 맨 뒤에 있다(앞에 두면 뒤 규칙에 진다)", css.lastIndexOf("@media (max-width: 560px)") > css.indexOf(".hist-item .hi-body { display: none"));
  // 저자: 「챗버전이랑 비디오콜 버전의 UI 위치들이 달라지는 건 아쉽군. 위치가 동일하면 학생들이 고르기 더 좋을 텐데」 → 폰에서는 두 화면이 하나
  const log = D.getElementById("chatLog"), sl = D.getElementById("styleLine"), hv = D.getElementById("hamView"), where = () => [log.parentElement.className, sl.parentElement.className, D.getElementById("pttBtn").parentElement.className, D.getElementById("stage").parentElement.className].join("|");
  const home0 = where(), sib0 = [...log.parentElement.children].indexOf(log);
  w.__phone = true; w.eval("isConnected = true; talkTab = 'chat'; openHamView();");
  ok("폰: 대화 화면이 채팅으로 열린다 — 말풍선 목록과 말하기 단추가 한 화면에", hv.classList.contains("one") && hv.classList.contains("as-chat") && log.parentElement.id === "hvLogSlot" && D.getElementById("hvControls").contains(D.getElementById("pttBtn")));
  ok("폰: 높임법 안내 줄은 대화 화면에 없다(대화창을 좁힌다 — 어겼을 때 넛지로)", !hv.contains(sl) && !/hv-style-slot|hvStyleSlot/.test(html) && /\.character-panel :is\([^)]*\.style-line\) \{ display: none; \}/.test(css));
  const nodes = ["hvHomeBtn", "hvLangBtn", "hvStages", "hvScaffold", "pttBtn", "hvScfBtn", "hvEndBtn"].map(i => D.getElementById(i)), par = nodes.map(n => n.parentElement);
  tap(D.getElementById("hvTabVideo"));
  ok("영상통화를 고르면 가운데만 바뀐다 — 나머지는 같은 자리의 같은 것", !hv.classList.contains("as-chat") && hv.classList.contains("show") && nodes.every((n, i) => n.parentElement === par[i]) && D.getElementById("hvTabVideo").classList.contains("on") && !D.getElementById("hvTabChat").classList.contains("on"));
  ok("가운데 말고 두 화면을 가르는 규칙이 없다", [...css.matchAll(/([^{}]*\.as-chat[^{}]*)\{/g)].every(m => /hv-stage-slot|hv-log-slot/.test(m[1])));
  tap(D.getElementById("hvTabChat")); ok("채팅으로 돌아온다", hv.classList.contains("as-chat"));
  D.getElementById("scfPanel").classList.add("hidden");
  w.eval('uiLang = "en"; hvScfWanted = true; renderScaffoldItems(["왼쪽으로 가요?"], "", ["Left?"], "en");');
  ok("폰: 도움 카드는 하나만 쓴다(안 보이는 채팅 패널의 칸은 열지 않는다)", D.getElementById("hvScaffold").classList.contains("show") && D.getElementById("scfPanel").classList.contains("hidden"));
  w.eval("scfNudge(true)"); ok("넛지가 뜨면 이 화면의 도움 단추가 움직인다", D.getElementById("hvScfBtn").classList.contains("nudge-live")); w.eval("scfNudge(false)");
  w.eval("closeHamView(); isConnected = false; hvScfWanted = false;"); w.__phone = false;
  ok("닫으면 모두 제자리로 돌아간다", where() === home0 && [...log.parentElement.children].indexOf(log) === sib0 && !hv.classList.contains("one"), where());
  w.eval("openHamView()"); ok("넓은 화면(PC)은 예전 그대로 — 채팅은 두 기둥, 영상통화만 크게", !hv.classList.contains("one") && !hv.classList.contains("as-chat") && log.parentElement.classList.contains("chat-panel")); w.eval("closeHamView()"); await wait(560);
  ok("대화가 시작되면 폰에서는 이 화면을 연다", /if \(oneTalk\(\)\) \{ talkTab = "chat"; openHamView\(\); \}/.test(html));
  ok("첫 화면 머리줄이 가장자리에 붙지 않는다", /padding: calc\(4px \+ env\(safe-area-inset-top, 0px\)\) 14px 0/.test(rule(".home-header")));
  D.getElementById("setOverlay").classList.remove("hidden"); await wait(30);
  ok("어느 창이 떠도 퀘스트 단추를 감춘다(설정·지난 대화에서 빠져 있었다)", D.body.classList.contains("ov-open"));
  D.querySelectorAll(".lang-overlay, .inapp-gate").forEach(e => e.classList.add("hidden")); await wait(30);
  ok("창이 다 닫히면 다시 보인다", !D.body.classList.contains("ov-open"));

  console.log("── ⑦ 뒤로 가기 · 퀘스트 말풍선 · 말하기 단추의 그림 (재검토에서 찾은 것)");
  ok("뒤로 가기를 받는 곳은 하나다(둘이라 같은 물음이 두 번 떴다)", (html.match(/addEventListener\("popstate"/g) || []).length === 1);
  const inList = w.eval("BACK_OVERLAYS"), allOv = [...D.querySelectorAll(".lang-overlay")].map(e => e.id);
  ok("모든 창이 뒤로 가기에 반응한다(아홉 개가 빠져 있었다)", allOv.length > 15 && allOv.every(i => inList.includes(i)), allOv.filter(i => !inList.includes(i)).join());
  const shown = id => !D.getElementById(id).classList.contains("hidden"), back = async () => { w.eval("handleBackPress()"); await wait(90); };
  D.querySelectorAll(".splash, #splash").forEach(e => e.classList.add("gone")); w.eval("isConnected = false; closeHamView(); goHome();");
  w.eval("openSettings()"); await back(); ok("설정에서 뒤로 = 설정이 닫힌다", !shown("setOverlay"));
  w.eval('openIdcList(); idlOpen(IDC_LES.find(x => x.key === "turn"))'); await wait(120); w.eval("idl.step = 2; idlPaint();"); await back();
  ok("배우기에서 뒤로 = 앞 걸음", w.eval("idl && idl.step") === 1);
  w.eval("idl.step = 5; idl.drills = [{ cue: '너는?', text: '나는 집에 갈 거야.' }]; idl.di = 0; idlPaint();");
  const mk = D.querySelector("#idlBody .pr-mic");
  ok("배우기의 말하기 단추도 같은 마이크 그림", mk && mk.querySelector(".ptt-mic use").getAttribute("href") === "#ic-mic" && !/[\u{1F3A4}]/u.test(mk.textContent), mk && mk.innerHTML);
  w.eval("idl.step = 0;"); await back(); ok("첫 걸음에서 뒤로 = 목록", !shown("idlOverlay") && shown("idcOverlay")); await back(); ok("목록에서 뒤로 = 홈", !shown("idcOverlay"));
  w.eval("window.__r = null; hoaConfirm('?').then(v => { window.__r = v; })"); await wait(30); await back(); ok("물음 창에서 뒤로 = 취소", w.__r === false && !shown("hoaNotice"));
  w.eval("window.__go = 0; openFreeGoal(() => { window.__go = 1; })"); await back(); ok("목표 고르기에서 뒤로 = 대화를 시작하지 않는다", !w.__go && !shown("fgOverlay"));
  w.eval('rpFinal = { stages: [], idc: [], idcTotal: 0 }; D0 = document.getElementById("rpResultOverlay"); D0.classList.remove("hidden"); resGo(2);'); await back(); ok("결과에서 뒤로 = 앞 쪽", w.eval("resPage") === 1 && shown("rpResultOverlay"));
  await back(); await back(); ok("결과 첫 쪽에서 뒤로 = 나갈지 묻는다", shown("hoaNotice") && shown("rpResultOverlay")); await back(); w.eval("goHome()");
  const card1 = D.getElementById("homeIdcCard"), pt = D.getElementById("hamPeekText"); w.innerHeight = 668; w.innerWidth = 360;
  D.getElementById("homeScreen").getBoundingClientRect = () => ({ top: 0, height: 668 }); Object.defineProperty(card1, "offsetTop", { value: 343, configurable: true }); Object.defineProperty(pt, "offsetHeight", { value: 130, configurable: true });
  w.eval("questPeek(100)"); const px = n => parseInt(D.documentElement.style.getPropertyValue(n), 10);
  ok("퀘스트 단추는 첫 카드 위에(짧은 화면)", px("--qz-y") + 23 <= 343, px("--qz-y")); ok("퀘스트 말풍선도 첫 카드를 안 덮는다", px("--qz-by") + 65 - 11 <= 343 && px("--qz-by") > 100, px("--qz-by"));
  ok("아래로 쓸어도 새로고침되지 않는다", /overscroll-behavior-y: none/.test(rule("body")));
  ok("상태막대 색이 설치 정보와 화면에서 같다", JSON.parse(fs.readFileSync("static/manifest.json", "utf8")).theme_color === D.querySelector('meta[name="theme-color"]').content);

  console.log("── ⑧ 첫 화면 카드 · 빠른 단추 · 높임법 넛지 (저자 2026-12-27)");
  // 「HOW TO TALK WELL IN KOREAN에서... 줄바꿈이 될 정도로 길어지면 가시성이 안 좋으니까」
  const HI = w.eval("HOME_IDC"), langs = Object.keys(HI);
  ok("카드 이름은 한 줄 — 꺾지 않고, 셋이 같은 크기로 함께 줄어든다", /white-space: nowrap/.test(rule(".hc-title")) && /font-size: var\(--hc-fs, 22px\)/.test(rule(".hc-title")) && /setProperty\("--hc-fs"/.test(w.eval("fitCards").toString()) && !/style\.fontSize/.test(w.eval("fitCards").toString()));
  ok("18개 언어 모두 이름이 짧다(「한국어」를 뺐다)", langs.length === 18 && langs.every(l => HI[l][0].length <= 26) && !langs.some(l => /한국어|Korean|韩语|韓国語|tiếng Hàn|เกาหลี|Korea|[Сс]олонгос|[Kk]orey|корей|coreano|coréen|कोरियन|ເກົາຫຼີ|ကိုရီးယား|កូរ៉េ|Корей/.test(HI[l][0])), langs.map(l => HI[l][0]).filter(x => x.length > 26).join());
  ok("무늬는 이름이 끝난 자리부터 드러난다", /max\(100% - 132px, var\(--tx, 0px\)\)/.test(rule(".home-card")));
  // 「이 도움칸도 높이를 조금 더 줄여야 함」
  ok("빠른 단추 넷은 낮다(38px) — 눌리는 자리는 위아래로 더 넓다", /min-height: 38px/.test(rule(".quick-btn")) && /inset: -5px 0/.test(rule(".quick-btn::after")) && /\.hv-controls \.quick-btn \{ min-height: 36px; \}/.test(css));
  // 「홈 화면이 사용자의 화면에 딱 들어오면 아래에서 위로 … 딱딱딱하고 올라와야 하며, 이는 0.5초 정도」
  const hs = D.getElementById("homeScreen"), rise = () => hs.classList.contains("rise"), sec = x => +(css.match(x) || [])[1];
  const one = sec(/animation: cardRise ([\d.]+)s/), d2 = sec(/\.home-screen\.rise \.hc-rp \{ animation-delay: calc\(var\(--rise-wait, 0s\) \+ ([\d.]+)s/), d3 = sec(/\.home-screen\.rise \.hc-free \{ animation-delay: calc\(var\(--rise-wait, 0s\) \+ ([\d.]+)s/);
  ok(`카드 셋이 차례로 올라온다 — 0 · ${d2} · ${d3}초에 출발, 모두 ${(d3 + one).toFixed(2)}초`, d2 > 0 && d3 > d2 && Math.abs(d3 + one - 1) < 0.08 && /0% \{ opacity: 0; transform: translateY\(\d+px\); \}/.test(css.match(/@keyframes cardRise \{[^@]*?\} \}/)[0]));
  ok("움직임 줄이기 설정이면 그냥 보인다", /@media \(prefers-reduced-motion: reduce\) \{ \.home-screen\.rise \.home-card \{ animation: none; \} \}/.test(css));
  D.querySelectorAll(".lang-overlay, .inapp-gate").forEach(e => e.classList.add("hidden")); D.querySelectorAll(".splash").forEach(e => e.remove()); await wait(1300);
  D.body.dataset.screen = "chat"; await wait(10); w.eval("goHome()"); await wait(10); ok("대화를 마치고 홈에 오면 올라온다", rise()); await wait(1300); ok("다 올라오면 표시를 뗀다(누를 때의 움직임을 막지 않게)", !rise());
  w.eval("openSettings()"); await wait(10); D.getElementById("setOverlay").classList.add("hidden"); await wait(10); ok("작은 창(설정)을 닫을 때는 다시 돌지 않는다", !rise());
  D.body.dataset.screen = "chat"; await wait(10); D.getElementById("langOverlay").classList.remove("hidden"); w.eval("goHome()"); await wait(10); const held = !rise(); D.getElementById("langOverlay").classList.add("hidden"); await wait(10); ok("첫 설정 창이 떠 있으면 닫힐 때까지 기다렸다 올라온다", held && rise());
  // 「사용자가 이를 어겼을 시에 호아랑이 옆에서 튀어나오는 넛지로 알려주는 걸로 합시다」
  const peek = D.getElementById("hamPeek"), ptx = () => D.getElementById("hamPeekText").textContent; w.eval("hamPeekHide(); isConnected = true; openHamView();");
  ok("서버가 알릴 때만 나온다", !peek.classList.contains("show") && /msg\.type === "style_slip"\) \{\s*try \{ styleNudge\(msg\.want\)/.test(html));
  const NS = w.eval("NZ_STYLE"), say = [];
  langs.forEach(l => { w.uiLang = l; w.eval(`uiLang = ${JSON.stringify(l)}; styleNudge("banmal")`); say.push(ptx()); });
  ok("18개 언어로 — 윗줄 「말끝을 바꿔 볼까요?」, 아랫줄 어떻게 끝낼지", Object.keys(NS).length === 18 && say.every((x, i) => x.startsWith(NS[langs[i]]) && x.includes("~아/어?")) && new Set(say).size === 18 && peek.classList.contains("show") && peek.classList.contains("nz"), say.slice(0, 2).join(" | "));
  const want = { formal: "~습니다/습니까?", polite: "~아요/어요?", banmal: "~아/어?" };
  ok("정한 말투에 맞춰 다르게 알린다", Object.keys(want).every(k => { w.eval(`uiLang = "en"; styleNudge("${k}")`); return ptx().includes(want[k]); }));
  ok("「~아/어?」가 두 줄로 쪼개지지 않는다", [...D.querySelectorAll("#hamPeekText .qz-items span")].some(e => e.textContent.startsWith("~") && e.style.whiteSpace === "nowrap"));
  ok("말투를 어긴 차례와 알려 준 횟수를 연구 자료에 남긴다", /LAST_SLIP = msg\.styleSlip/.test(html) && /styleSlip: LAST_SLIP \|\| \{\}/.test(html) && /말투 어긋난 차례: /.test(html));
  w.eval("hamPeekHide(); closeHamView(); isConnected = false; goHome();");
  // 재검토에서 찾은 것 — 한 낱말 안에서 글꼴이 섞이던 언어
  ok("부호 붙은 글자를 쓰는 여섯 언어는 한글만 지마켓 산스로 둔다(베트남어 다섯 글자에 하나가 딴 글꼴이었다)", /html:is\(:lang\(vi\), :lang\(es\), :lang\(fr\), :lang\(mn\), :lang\(uk\), :lang\(ky\)\) \{\s*--font-ui: "GmarketHangul"/.test(css) && (css.match(/font-family: "GmarketHangul";[^}]*unicode-range: U\+1100-11FF, U\+3130-318F, U\+AC00-D7AF;/g) || []).length === 2);

  // 재검토에서 찾은 것 — 그 밖
  w.eval('uiLang = "en"; openFreeGoal(() => {})'); const fg = D.getElementById("fgList").textContent; w.eval('uiLang = "ko"; openFreeGoal(() => {})'); const fk = D.getElementById("fgList").textContent; D.getElementById("fgOverlay").classList.add("hidden");
  ok("자유 대화 목표 고르기에 논문 용어가 없다(쉬운 이름만)", /말 주고받기/.test(fg) && ![fg, fk].some(x => /대화이동|화제 관리|차례 관리|단절 수정|의사소통 전략|상호작용/.test(x)), fg.slice(0, 80));
  ok("창 제목이 길어도 ✕ 에 닿지 않는다", /padding-left: 22px; padding-right: 22px/.test(rule(".lang-box > .ov-x ~ h2")));
  ok("PC 첫 화면은 좌우로 나뉜다 — 뒤에 오는 기본 규칙에 지지 않게 .home-bg 를 붙였다", /@media \(min-width: 1000px\) \{[\s\S]{0,900}?\.home-bg \.hb-main \{ left: 34%; top: 50%;/.test(css));

  console.log("── ⑨ 첫 화면 영상은 원래 화질 (저자: 「맞으면 원래 화질 원본으로 넣어둘것」)");
  const vids = ["home_loop", "home_loop_gyeonghoeru"].map(n => { const b = fs.readFileSync("static/" + n + ".mp4"), i = b.indexOf("avc1", b.indexOf("stsd")); return { n, kb: b.length >> 10, wd: b.readUInt16BE(i + 28), ht: b.readUInt16BE(i + 30), fast: b.indexOf("moov") < b.indexOf("mdat"), jpg: fs.existsSync("static/" + n + ".jpg"), snd: b.includes("mp4a") }; });
  ok("모두 원본과 같은 720×1280 — " + vids.map(x => (x.kb / 1024).toFixed(1) + "MB").join(" · "), vids.every(x => x.wd === 720 && x.ht === 1280 && x.jpg), JSON.stringify(vids));
  ok("다 받기 전에 틀 수 있다(faststart) · 소리는 없다 · 한 편 8MB 아래", vids.every(x => x.fast && !x.snd && x.kb < 8192), JSON.stringify(vids));
  const hv0 = D.getElementById("homeLoop"), tag = html.match(/<video class="hb-main"[^>]*>/)[0];
  ok("켜자마자 하나만 뽑아 받는다(기본 영상을 받다가 바꾸지 않는다)", !/ src=/.test(tag) && /\/static\/home_loop\w*\.mp4\?v=170$/.test(hv0.src) && hv0.poster.replace(".jpg", ".mp4") === hv0.src, tag + " " + hv0.src);
  ok("주소에 앱 판이 아니라 영상 판을 단다(앱을 고칠 때마다 다시 받지 않게)", /const LOOP_VER = "\?v=\d+"/.test(html) && !/home_loop\.mp4\?v=" \+ encodeURIComponent\(APP_VERSION\)/.test(html));
  w.eval("window.__ps = 0; document.getElementById('homeLoop').pause = () => { window.__ps++; }; setScreen('home'); setScreen('chat');"); ok("대화하는 동안에는 멈춘다", w.__ps === 1); w.eval("setScreen('home')");

  console.log("── ⑩ 저자가 뺀 것 (v171)");
  ok("노들섬 영상을 부르지 않는다 — 홈으로 서른 번 돌아와도", !/home_loop_nodeul/.test(html) && (() => { const s = new Set(); for (let i = 0; i < 30; i++) { w.eval("setScreen('chat'); setScreen('home')"); s.add(hv0.src.replace(/.*\/static\/|\?.*/g, "")); } return s.size === 2 && [...s].every(x => /^home_loop(_gyeonghoeru)?\.mp4$/.test(x)); })(), hv0.src);
  ok("홈 노래는 「단화」 한 곡이고 파일이 있다", /\/static\/bgm_danhwa\.mp3\?v=\d+$/.test(D.getElementById("bgm").src) && fs.existsSync("static/bgm_danhwa.mp3"), D.getElementById("bgm").src);
  ok("뺀 파일이 static/ 에 남아 있지 않다", !["home_loop_nodeul.mp4", "home_loop_nodeul.jpg", "bgm_hanok.mp3", "bgm.mp3", "bgm_bird.mp3", "bgm_spring.mp3", "bgm_rain.mp3"].some(f => fs.existsSync("static/" + f)));
  // 서비스워커를 떼어 와 가짜 창고·가짜 서버로 돌려 본다
  const store = new Map(), on = {}, net = { st: 200, off: false }; let calls = 0;
  const cache = { put: async (q, r) => { store.set(q.url, r); }, addAll: async () => {} };
  const resp = (st) => ({ status: st, clone() { return { status: st, copy: true }; } });
  new Function("self", "caches", "fetch", fs.readFileSync("static/sw.js", "utf8"))({ addEventListener: (k, f) => { on[k] = f; }, skipWaiting() {}, clients: { claim() {} }, registration: {} },
    { open: async () => cache, match: async (q) => store.get(q.url), keys: async () => [], delete: async () => {} }, async () => { calls++; if (net.off) throw new Error("offline"); return resp(net.st); });
  const ask = async (u, st) => { net.st = st; net.off = st === 0; let p; on.fetch({ request: { url: "https://x" + u, method: "GET" }, respondWith(q) { p = q; } }); const r = await p; await new Promise(z => setTimeout(z, 0)); return r && r.status; };
  (async () => {
    const S1 = "/static/bgm_danhwa.mp3?v=133", I1 = "/static/icon-192.png?v=85", got = [];
    got.push(await ask(S1, 502), await ask(S1, 404), await ask(S1, 206), store.size);          // 탈이 난 답·조각은 그대로 돌려주되 담지 않는다
    got.push(await ask(S1, 200), store.size); const c0 = calls; got.push(await ask(S1, 502), calls - c0);      // 제대로 온 뒤로는 창고에서 꺼낸다
    got.push(await ask(I1, 200), await ask(I1, 502), await ask(I1, 0));                          // 그림: 탈이 난 답이 좋은 사본을 덮지 않는다 → 끊겨도 나온다
    ok("기기에는 제대로 온 파일만 담아 둔다 — 서버가 다시 켜지는 사이의 탈(502)을 담아 두지 않는다", JSON.stringify(got) === JSON.stringify([502, 404, 206, 0, 200, 1, 200, 0, 200, 502, 200]), JSON.stringify(got));
    fin();
  })();

  const verOf = (s, re) => { const m = s.match(re); return m ? +m[1] : 0; };
  ok("화면 버전 v170 이상", verOf(html, /const APP_VERSION = "v(\d+) \(/) >= 170);
  ok("캐시 이름 hoarang-v170 이상", verOf(fs.readFileSync("static/sw.js", "utf8"), /const CACHE_NAME = 'hoarang-v(\d+)';/) >= 170);
  function fin() { console.log("\n" + (bad || err ? "💥 " + (bad + err) + "건 실패" : "✅ 모두 통과")); process.exit(bad || err ? 1 : 0); }
}, 500);
