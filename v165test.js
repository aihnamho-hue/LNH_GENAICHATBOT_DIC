// v165test.js — 화면 쪽: 도움 표현 하나 + 번역 · 호아랑 말풍선 눌러 번역 · 점수 방식 저장
//
// ★ 지킬 것
//   ① 도움 패널(채팅·영상통화)에 표현은 하나. 그 아래 화면 언어 번역. 누르면 한국어만 들려준다.
//      서버가 옛 꼴로 둘을 보내도 하나만 보인다. 번역이 없으면 번역 줄도 없다.
//   ② 호아랑 말풍선: 누르면 번역, 다시 누르면 한국어. 같은 문장은 한 번만 서버에 묻는다.
//      한국어 화면이면 아무 일도 없다. 실패하면 한국어를 그대로 둔다.
//      번역을 보던 중 호아랑의 말이 이어지면 한국어로 돌아온다.
//   ③ 결과 자료에 점수 방식 번호(scoreVer)를 남긴다.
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

setTimeout(async () => {
  if (err) { console.log("\n💥 화면이 죽었다"); process.exit(1); }
  w.eval("window.__tts = []; ttsPlay = function (x) { window.__tts.push(x); return Promise.resolve(); };");

  /* ★ v170 — 번역은 다시 **같은 칸의 아랫줄(.sc-tr)** 이다(v165 한 칸 → v166 두 칸 → v170 한 칸, 저자 결정).
     번역이 채워지는 과정은 v166test.js 가 맡고, 여기서는 「하나만 · 한국어만 들려준다」를 지킨다. */
  console.log("── ① 도움 패널 — 하나 (번역 줄 → v166test.js)");
  w.eval('uiLang = "en"');
  w.eval('renderScaffoldItems(["네, 좋아요. 몇 시에 만날까요?", "둘째 표현"], "", ["Yes, good. What time shall we meet?", "second"], "en")');
  let chips = D.querySelectorAll("#scfList .scf-chip");
  ok("서버가 둘을 보내도 하나만 보인다", chips.length === 1, chips.length);
  ok("윗줄은 한국어 표현", chips[0] && chips[0].querySelector(".sc-ko").textContent === "네, 좋아요. 몇 시에 만날까요?", chips[0] && chips[0].textContent);
  ok("번역은 같은 칸의 아랫줄(v170)", chips[0] && chips[0].querySelector(".sc-tr").textContent === "Yes, good. What time shall we meet?" && D.querySelectorAll("#scfList > *").length === 1);
  tap(chips[0]);
  ok("누르면 한국어만 들려준다", w.__tts.length === 1 && w.__tts[0] === "네, 좋아요. 몇 시에 만날까요?", JSON.stringify(w.__tts));
  ok("패널이 펴진다", !D.getElementById("scfPanel").classList.contains("hidden"));

  const hv = D.querySelectorAll("#hvsList button");
  ok("영상통화 카드도 표현은 하나", hv.length === 1, hv.length);
  w.__tts.length = 0; tap(hv[0]);
  ok("영상통화 카드를 눌러도 한국어만", w.__tts[0] === "네, 좋아요. 몇 시에 만날까요?", JSON.stringify(w.__tts));

  w.eval('uiLang = "ko"; renderScaffoldItems(["그럼 같이 가요. 어디서 볼까요?"], "", [])');
  ok("한국어 화면이면 번역 줄이 없다", D.querySelectorAll("#scfList .scf-chip").length === 1 && !D.querySelector("#scfList .sc-tr"));

  w.eval('uiLang = "en"; renderScaffoldItems(["", "두 번째만 있음"], "", ["", "only second"], "en")');
  chips = D.querySelectorAll("#scfList .scf-chip");
  const tb0 = D.querySelector("#scfList .sc-tr");
  ok("빈 칸을 거른 뒤에도 표현과 번역의 짝이 맞는다", chips.length === 1 && tb0 && tb0.textContent === "only second",
     tb0 && tb0.textContent);
  w.eval('uiLang = "ko"');

  const qid = w.eval('Object.keys(QUEST_FORM).find(k => questForm(k).includes(" · ")) || Object.keys(QUEST_FORM)[0]');
  w.eval('scfLastQid = ' + JSON.stringify(qid) + '; renderScaffoldItems([], "", [])');
  chips = D.querySelectorAll("#scfList .scf-chip");
  ok("빈손이면 미리 쓴 문형 하나로 메운다 (" + qid + ")", chips.length === 1, chips.length);

  console.log("\n── ② 호아랑 말풍선 — 눌러서 번역");
  let calls = [];
  w.fetch = (url, opt) => {
    if (url === "/translate") {
      const b = JSON.parse(opt.body); calls.push(b);
      const tr = { "안녕": "Hi", "안녕 반가워": "Hi, nice to meet you" }[b.text] || "";
      return Promise.resolve({ ok: true, json: () => Promise.resolve(tr ? { ok: true, tr } : { ok: false, tr: "" }) });
    }
    return Promise.resolve({ ok: false, status: 0, json: () => Promise.resolve({}) });
  };
  w.eval('uiLang = "en"; finalizeBubbles(); appendTranscript("ai", "안녕")');
  const rows = D.querySelectorAll("#chatLog .msg-row.ai .bubble");
  const b = rows[rows.length - 1];
  ok("호아랑 말풍선을 누를 수 있다고 보인다(tr-able)", b.classList.contains("tr-able"));
  tap(b); await wait(30);
  ok("누르면 영어로 바뀐다: 안녕 → Hi", b.textContent === "Hi" && b.classList.contains("tr-on"), b.textContent);
  ok("번역할 글과 언어를 보냈다", calls.length === 1 && calls[0].text === "안녕" && calls[0].lang === "en", JSON.stringify(calls));
  tap(b); await wait(10);
  ok("다시 누르면 한국어로: Hi → 안녕", b.textContent === "안녕" && !b.classList.contains("tr-on"), b.textContent);
  tap(b); await wait(10);
  ok("또 누르면 다시 Hi — 서버에는 한 번만 물었다", b.textContent === "Hi" && calls.length === 1, calls.length);

  w.eval('appendTranscript("ai", " 반가워")');
  ok("번역을 보던 중 말이 이어지면 한국어로 돌아온다", b.textContent === "안녕 반가워" && !b.classList.contains("tr-on"), b.textContent);
  tap(b); await wait(30);
  ok("이어진 말 전체를 다시 번역한다", b.textContent === "Hi, nice to meet you" && calls.length === 2, b.textContent);

  w.eval('finalizeBubbles(); appendTranscript("ai", "모르는 말")');
  const rows2 = D.querySelectorAll("#chatLog .msg-row.ai .bubble"); const b2 = rows2[rows2.length - 1];
  tap(b2); await wait(30);
  ok("번역을 못 받으면 한국어를 그대로 둔다", b2.textContent === "모르는 말" && !b2.classList.contains("tr-on"), b2.textContent);
  ok("살짝 흔들어 알린다(tr-fail)", b2.classList.contains("tr-fail"));

  // 기다리는 사이 말이 이어지면 옛 번역을 씌우지 않는다
  let release; w.fetch = () => new Promise(r => { release = () => r({ ok: true, json: () => Promise.resolve({ ok: true, tr: "Late" }) }); });
  w.eval('finalizeBubbles(); appendTranscript("ai", "잠깐")');
  const rows3 = D.querySelectorAll("#chatLog .msg-row.ai .bubble"); const b3 = rows3[rows3.length - 1];
  tap(b3); await wait(5);
  ok("기다리는 동안 흐리게(tr-busy)", b3.classList.contains("tr-busy"));
  w.eval('appendTranscript("ai", "만요")'); release(); await wait(20);
  ok("그사이 말이 이어졌으면 옛 번역을 씌우지 않는다", b3.textContent === "잠깐만요" && !b3.classList.contains("tr-on"), b3.textContent);

  calls = []; w.fetch = (url, opt) => { calls.push(url); return Promise.resolve({ ok: true, json: () => Promise.resolve({ ok: true, tr: "X" }) }); };
  w.eval('uiLang = "ko"; finalizeBubbles(); appendTranscript("ai", "한국어 화면")');
  const rows4 = D.querySelectorAll("#chatLog .msg-row.ai .bubble"); const b4 = rows4[rows4.length - 1];
  ok("한국어 화면이면 누를 수 있다는 표시가 없다", !b4.classList.contains("tr-able"));
  tap(b4); await wait(20);
  ok("한국어 화면이면 눌러도 그대로 — 서버도 안 부른다", b4.textContent === "한국어 화면" && calls.length === 0, calls.length);

  w.eval('uiLang = "en"; finalizeBubbles(); appendTranscript("user", "제 말")');
  const ub = D.querySelectorAll("#chatLog .msg-row.user .bubble"); const u = ub[ub.length - 1];
  tap(u); await wait(20);
  ok("내 말풍선은 번역하지 않는다", u.textContent === "제 말" && !u.classList.contains("tr-able") && calls.length === 0);

  console.log("\n── ④ 요소별 판정을 연구 자료에 남긴다");
  w.eval(`rpFinal = { percent: 80, score: 80, stages: [], idcTotal: 83, scoreVer: 2, review: "",
    idc: [ { key: "stage", grade: "mid", why: "끝인사까지 해 보세요" },
           { key: "turn", grade: "hi", why: "되물어서 차례를 넘겼어요" },
           { key: "repair", grade: "na", why: "이번에는 쓸 일이 없었어요" },
           { key: "strategy", grade: "lo", why: "" } ] };`);
  const meta = JSON.parse(w.eval("JSON.stringify(buildSessionMeta())"));
  ok("json 에 요소별 판정(idcGrades)", JSON.stringify(meta.idcGrades) === JSON.stringify({ stage: "mid", turn: "hi", repair: "na", strategy: "lo" }),
     JSON.stringify(meta.idcGrades));
  ok("json 에 판정 근거(idcWhy) — 근거가 빈 요소는 싣지 않는다",
     meta.idcWhy.turn === "되물어서 차례를 넘겼어요" && !("strategy" in meta.idcWhy), JSON.stringify(meta.idcWhy));
  ok("json 의 scoreVer 는 2", meta.scoreVer === 2, meta.scoreVer);
  const txt = w.eval("buildTranscriptText()");
  const line = (txt.split(/\r?\n/).find(l => l.indexOf("요소별 판정") >= 0) || "");
  ok("txt 에 요소별 판정 줄 (논문 용어 · 잘함/보통/연습/—)",
     line.trim() === "요소별 판정: 기능 단계의 조직과 흐름 보통, 차례 관리 잘함, 의사소통 단절 수정 —, 의사소통 전략 연습", line);
  w.eval('rpFinal = null');
  const meta0 = JSON.parse(w.eval("JSON.stringify(buildSessionMeta())"));
  ok("점수를 못 받은 판이면 빈 칸으로 (터지지 않는다)", JSON.stringify(meta0.idcGrades) === "{}" && meta0.scoreVer === 0);

  console.log("\n── ③ 점수 방식 번호를 남긴다");
  ok("final_score 의 scoreVer 를 받아 둔다", /scoreVer: msg\.scoreVer \|\| 1/.test(html));
  ok("연구 자료(세션 메타)에 scoreVer", /scoreVer: \(rpFinal && rpFinal\.scoreVer\) \|\| 0,\s+\/\/ 0 = 이번 판은 점수를 못 받음/.test(html));
  ok("지난 기록(배운 것)에도 scoreVer", (html.match(/scoreVer: \(rpFinal && rpFinal\.scoreVer\) \|\| 0,\s+\/\/ ★ v165/g) || []).length === 2);
  ok("'—'(na) 줄을 그리는 꼴이 결과·지난 기록 둘 다 있다",
     /gradeLbl = \{ hi: t\("idcHi"\), mid: t\("idcMid"\), lo: t\("idcLo"\), na: "—" \}/.test(html) && /if \(x\.scored === false\) row\.classList\.add\("na"\);/.test(html));

  console.log("\n" + (bad ? "💥 " + bad + "건 실패" : "✅ 모두 통과"));
  process.exit(bad ? 1 : 0);
}, 400);
