// relistentest.js — 다시 듣기의 화면 쪽 (v170) · 서버 쪽은 relistentest.py
//
// ★ 지킬 것
//   ① 다른 나라 글자로 적힌 말은 보이지 않는다. 점 셋이 뛰다가 한국어로 바뀐다.
//   ② 말풍선만 바뀌면 안 된다 — 대화 기록 · 지난 대화 · 교실 화면 · 연구 자료가 같은 글이어야 한다.
//   ③ 한 말풍선에 두 차례가 들었으면 틀린 차례만 바꾼다. 늦게 와도(대화가 넘어간 뒤에도) 제자리를 찾는다.
//   ④ 처음 적힌 글자는 연구 자료(json)에만 남는다.
//   ⑤ 끼어들어도 기록의 앞뒤가 바뀌지 않는다.
//   ⑥ 구글 쪽이 먼저 끊으면 끝내기를 누른 것과 같은 길로 끝난다.
const fs = require("fs"); const { JSDOM, VirtualConsole } = require("jsdom");
const vc = new VirtualConsole(); let err = 0;
vc.on("jsdomError", e => { err++; console.log("  ✗ JS 사망:", String(e).slice(0, 190)); });
const SOCK = [], POST = [];
const dom = new JSDOM(fs.readFileSync("app.html", "utf8"), { runScripts: "dangerously", pretendToBeVisual: true, url: "http://localhost/", virtualConsole: vc,
  beforeParse(w) {
    w.fetch = (url, o) => { POST.push([url, o]); return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ ok: true }) }); };
    w.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
    w.scrollTo = () => {}; w.HTMLElement.prototype.scrollIntoView = () => {};
    w.HTMLMediaElement.prototype.play = () => Promise.resolve(); w.HTMLMediaElement.prototype.pause = () => {}; w.HTMLMediaElement.prototype.load = () => {};
    w.AudioContext = w.webkitAudioContext = function () {
      const g = { gain: { value: 0, cancelScheduledValues() {}, setValueAtTime() {}, linearRampToValueAtTime() {} }, connect: x => x, disconnect() {} };
      return { state: "running", currentTime: 0, destination: {}, createGain: () => g, createMediaElementSource: () => g, createMediaStreamSource: () => g,
               createAnalyser: () => Object.assign({}, g, { fftSize: 512, getFloatTimeDomainData() {} }), resume: () => Promise.resolve(), close: () => Promise.resolve() };
    };
    w.WebSocket = class { constructor(u) { this.url = u; this.readyState = 0; this.out = []; SOCK.push(this); } send(x) { this.out.push(x); } close() { this.readyState = 3; } };
    Object.assign(w.WebSocket, { CONNECTING: 0, OPEN: 1, CLOSING: 2, CLOSED: 3 });
  } });
const w = dom.window, D = w.document;
const wait = ms => new Promise(r => setTimeout(r, ms));
let bad = 0;
const ok = (m, c, x) => { console.log((c ? "  ✅ " : "  ❌ ") + m + (c ? "" : "   " + (x === undefined ? "" : typeof x === "string" ? x : JSON.stringify(x)))); if (!c) bad++; };
const E = x => w.eval(x), J = x => JSON.parse(w.eval("JSON.stringify(" + x + ")"));
const THAI = "ขอบคุณ ครับ", KANA = "ありがとう";
let S = null;
const rx = m => S.onmessage({ data: JSON.stringify(m) });
const rows = () => Array.from(D.querySelectorAll("#chatLog .msg-row")).map(r => (r.classList.contains("user") ? "나:" : "호:") + r.querySelector(".bubble").textContent);
const last = () => { const b = D.querySelectorAll("#chatLog .msg-row.user .bubble"); return b[b.length - 1]; };
const log = () => J("transcriptLog").map(x => (x.role === "user" ? "나:" : "호:") + x.text.trim());

async function open() {
  E("mode = 'free'; rpId = null; ws = null; isConnected = false; stopping = false; freeEnding = false; startSession()");
  S = SOCK[SOCK.length - 1]; S.readyState = 1; await S.onopen(); await wait(10);
}

setTimeout(async () => {
  if (err) { console.log("\n💥 화면이 죽었다"); process.exit(1); }
  E("uiLang = 'en'; initAudioCapture = async function () {}; wakeServer = function () { return Promise.resolve(); }; closeDoorNow = function () {}; doorSwap = function (f) { f && f(); }; hamPeek = function (x) { window.__peek = x; };");

  console.log("── ① 말풍선");
  await open();
  ok("접속할 때 고친 글을 받을 줄 안다고 알린다", /[?&]fix=1(&|$)/.test(S.url), S.url);
  rx({ type: "user_fix", turn: 1, state: "wait" });
  ok("글자 대신 점 셋이 뛴다", last().textContent === "" && last().querySelectorAll(".rl-dots i").length === 3 && last().hasAttribute("aria-busy"), last().outerHTML);
  rx({ type: "ai_text", text: "산에 가는군요!" });
  rx({ type: "user_fix", turn: 1, state: "ok", text: "저는 산에 가요.", raw: THAI, model: "m1" });
  ok("고친 한국어로 바뀌고 점은 사라진다", last().textContent === "저는 산에 가요." && !last().querySelector(".rl-dots") && !last().hasAttribute("aria-busy"), last().outerHTML);
  ok("처음 적힌 글자는 화면 어디에도 없다", !D.body.textContent.includes(THAI));
  rx({ type: "turn_complete" });
  ok("기록에도 고친 글이 적힌다", JSON.stringify(log()) === JSON.stringify(["나:저는 산에 가요.", "호:산에 가는군요!"]), log());

  console.log("\n── ② 한글로 시작한 말 · 대화가 넘어간 뒤에 온 글");
  rx({ type: "user_text", text: "저는 ", turn: 2 }); rx({ type: "user_text", text: "어제 ", turn: 2 });
  ok("보통 말은 오는 대로 보인다", last().textContent === "저는 어제 ");
  const t0 = J("questStats.userTurns"), c0 = J("questStats.casual"), q0 = J("questStats.questions");
  rx({ type: "user_fix", turn: 2, state: "wait" });
  ok("틀린 글자가 나오면 그 차례를 통째로 감춘다", last().textContent === "" && last().querySelector(".rl-dots"), last().outerHTML);
  rx({ type: "ai_text", text: "영화요?" }); rx({ type: "turn_complete" });
  ok("듣는 중에 차례가 넘어가도 자리를 잡아 둔다", log()[2] === "나:(안 들림)" && log()[3] === "호:영화요?" && J("questStats.userTurns") === t0, [log(), J("questStats.userTurns"), t0]);
  rx({ type: "user_text", text: "네, 좋아요.", turn: 3 });
  rx({ type: "user_fix", turn: 2, state: "ok", text: "저는 어제 영화를 봤어요. 재미있었어요?", raw: "저는 어제 " + KANA, model: "m1" });
  ok("늦게 와도 제 말풍선을 찾아간다 — 지금 하는 말은 건드리지 않는다", rows().slice(-3).join("|") === "나:저는 어제 영화를 봤어요. 재미있었어요?|호:영화요?|나:네, 좋아요.", rows());
  ok("기록의 그 줄도 바뀐다", log()[2] === "나:저는 어제 영화를 봤어요. 재미있었어요?", log());
  ok("퀘스트 집계는 고친 글로 한 번만 센다", J("questStats.userTurns") === t0 + 1 && J("questStats.questions") === q0 + 1, [J("questStats.userTurns"), J("questStats.questions")]);
  rx({ type: "ai_text", text: "그래요!" }); rx({ type: "turn_complete" });

  console.log("\n── ③ 한 말풍선에 두 차례");
  rx({ type: "user_text", text: "첫 번째 말이에요.", turn: 4 });
  rx({ type: "user_fix", turn: 5, state: "wait" });
  ok("앞 차례의 글은 그대로 두고 뒤에 점 셋", last().textContent === "첫 번째 말이에요. " && last().querySelectorAll(".rl-dots i").length === 3, last().outerHTML);
  rx({ type: "user_fix", turn: 5, state: "ok", text: "두 번째 말이에요.", raw: THAI });
  ok("틀린 차례만 바꾼다", last().textContent === "첫 번째 말이에요. 두 번째 말이에요.", last().textContent);
  rx({ type: "user_text", text: " 세 번째.", turn: 6 });
  ok("그 뒤에 이어 말해도 앞의 글이 남는다", last().textContent.replace(/\s+/g, " ") === "첫 번째 말이에요. 두 번째 말이에요. 세 번째.", last().textContent);
  rx({ type: "turn_complete" });

  console.log("\n── ④ 못 적은 말 · 모국어");
  const c1 = J("questStats.casual"), t1 = J("questStats.userTurns");
  rx({ type: "user_fix", turn: 7, state: "wait" }); rx({ type: "user_fix", turn: 7, state: "miss", text: "(안 들림)", raw: THAI }); rx({ type: "turn_complete" });
  ok("못 적으면 「(안 들림)」 — 두 줄로 쪼개지지 않게 붙여 적고, 기록에는 보통 글로", last().textContent === "(안\u00a0들림)" && log().slice(-1)[0] === "나:(안 들림)", log().slice(-1));
  ok("말한 차례로는 세되 반말로 세지 않는다", J("questStats.userTurns") === t1 + 1 && J("questStats.casual") === c1, [J("questStats.userTurns"), J("questStats.casual"), c1]);
  rx({ type: "user_fix", turn: 8, state: "wait" }); rx({ type: "user_fix", turn: 8, state: "native", text: "今天很好", raw: "今天很好" }); rx({ type: "turn_complete" });
  ok("정말 모국어로 말했으면 모국어로 보인다", last().textContent === "今天很好");

  console.log("\n── ⑤ 순서");
  rx({ type: "ai_text", text: "산에 가는군요." });
  rx({ type: "user_text", text: "저는 산에 가요.", turn: 9, late: true });
  ok("받아쓰기가 늦게 와도 내 말이 대답 위에 온다", rows().slice(-2).join("|") === "나:저는 산에 가요.|호:산에 가는군요.", rows().slice(-2));
  rx({ type: "turn_complete" });
  ok("기록에서도 그렇다", log().slice(-2).join("|") === "나:저는 산에 가요.|호:산에 가는군요.", log().slice(-2));
  rx({ type: "ai_text", text: "그럼 다음에는" });
  rx({ type: "user_fix", turn: 10, state: "wait", late: true });
  ok("점 셋도 대답 위에 끼운다", D.querySelector("#chatLog").lastElementChild.classList.contains("ai") && last().querySelector(".rl-dots"));
  rx({ type: "user_fix", turn: 10, state: "ok", text: "저는 바다에 가요.", raw: THAI }); rx({ type: "turn_complete" });
  rx({ type: "user_text", text: "질문이 있어요.", turn: 11 }); rx({ type: "ai_text", text: "네, 물어보세" }); rx({ type: "interrupted" });
  rx({ type: "user_text", text: "잠깐만요.", turn: 12 }); rx({ type: "ai_text", text: "네?" }); rx({ type: "turn_complete" });
  ok("끼어들어도 기록에서 묻고 답한 차례가 뒤집히지 않는다", log().slice(-4).join("|") === "나:질문이 있어요.|호:네, 물어보세|나:잠깐만요.|호:네?", log().slice(-4));

  rx({ type: "user_text", text: "저는 어제 친구를 만났어", turn: 13 }); rx({ type: "ai_text", text: "그래요?" }); rx({ type: "turn_complete" });
  const nr = rows().length; rx({ type: "user_text", text: "요.", turn: 13 });
  ok("끝 조각이 대화가 넘어간 뒤에 와도 제 말풍선에 붙는다", rows().length === nr && rows().slice(-2)[0] === "나:저는 어제 친구를 만났어요." && log().slice(-2)[0] === "나:저는 어제 친구를 만났어요.", [rows().slice(-2), log().slice(-2)]);

  console.log("\n── ⑥ 자료");
  rx({ type: "final_score", percent: 0, score: 0, stages: [], idc: [], idcTotal: 0, scoreVer: 2, models: { live: "live-x", judge: "judge-y" } });
  const txt = E("buildTranscriptText()"), meta = J("buildSessionMeta()");
  ok("대화 기록(txt)에 몇 차례를 다시 들었는지 적힌다", /다시 들은 말: 6차례 \(한국어로 고쳐 적음 4 · 못 적음 1 · 모국어로 말함 1\)/.test(txt), (txt.match(/다시 들은 말.*/) || [])[0]);
  ok("다시 들은 줄에는 표시가 붙는다", /\] 나 \(다시 들음\):\r?\n  저는 산에 가요\./.test(txt));
  ok("학습자가 볼 수 있는 기록에는 처음 적힌 글자를 적지 않는다", !txt.includes(THAI));
  ok("연구 자료(json)에는 처음 적힌 글자와 고친 글이 나란히 남는다", meta.relisten.length === 6 && meta.relisten[0].raw === THAI && meta.relisten[0].text === "저는 산에 가요." && meta.relisten[0].model === "m1", meta.relisten && meta.relisten[0]);
  ok("이 판을 만든 모델 이름이 남는다", meta.models.live === "live-x" && meta.models.judge === "judge-y", meta.models);
  let threw = 0; try { rx({ type: "user_fix", turn: 99, state: "ok", text: "모르는 차례" }); } catch (e) { threw = 1; }
  ok("모르는 차례의 글이 와도 죽지 않는다", !threw);

  console.log("\n── ⑦ 구글 쪽이 먼저 끊었을 때");
  E("rpFinal = null; freeEnding = false; reviewPending = false;");
  S.out.length = 0;
  rx({ type: "live_closed" });
  ok("끝내기를 누른 것과 같은 길로 끝낸다 — 점수를 청한다", S.out.some(x => /end_session/.test(x)) && J("freeEnding") === true, S.out);
  ok("왜 끝났는지 알린다", w.__peek === E("t('stClosed')"), w.__peek);
  const n = S.out.length; rx({ type: "live_closed" });
  ok("두 번 와도 한 번만 끝낸다", S.out.length === n);
  rx({ type: "final_score", percent: 0, score: 0, stages: [], idc: [], idcTotal: 0, scoreVer: 2 }); await wait(30);
  const h = J("loadHistory()")[0];
  ok("지난 대화에도 고친 글이 남는다", h.turns.some(x => x.t === "저는 산에 가요.") && !JSON.stringify(h.turns).includes(THAI), h.turns.slice(0, 3));
  const cl = POST.filter(x => x[0] === "/class-log").map(x => x[1].body).join("");
  ok("교실 화면에도 고친 글이 간다", cl.includes("저는 산에 가요.") && !cl.includes(THAI), cl.slice(0, 120));

  const m0 = SOCK.length, k0 = S.out.length; S.onmessage && rx({ type: "live_closed" });
  ok("벌써 끝난 판에 뒤늦게 와도 다시 끝내지 않는다", J("freeEnding") === false && S.out.length === k0 && SOCK.length === m0);

  console.log("\n── ⑧ 새 판");
  await wait(1600); await open();
  ok("새 판에서는 지난 판의 기록이 비워진다", J("RELISTEN.length") === 0 && E("turnBubble.size") === 0 && !/다시 들은 말/.test(E("buildTranscriptText()")));
  rx({ type: "ai_text", text: "안녕하세요!" }); rx({ type: "turn_complete" });
  rx({ type: "user_text", text: "네, 안녕하세요.", turn: 1 }); rx({ type: "turn_complete" });
  ok("호아랑이 먼저 인사했으면 「먼저 말 걸기」가 아니다", J("questStats.firstIsUser") === false);
  await wait(10); E("stopSession()"); await wait(1600); await open();
  rx({ type: "user_fix", turn: 1, state: "wait" }); rx({ type: "ai_text", text: "네!" }); rx({ type: "turn_complete" }); rx({ type: "user_fix", turn: 1, state: "ok", text: "안녕하세요." });
  ok("내가 먼저 말했으면 「먼저 말 걸기」다(다시 듣는 말이어도)", J("questStats.firstIsUser") === true);

  /* ⑨ 뒤섞어 보기 — 조각이 늦게 오고, 끼어들고, 대답이 없고, 고친 글이 한참 뒤에 오는 대화를 마구 지어내
     「정말 있었던 대화」와 화면·기록·txt 가 같은지 본다. 씨앗이 정해져 있어 언제 돌려도 같은 대화다. */
  console.log("\n── ⑨ 뒤섞어 보기");
  const rnd = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  function story(seed) {
    const r = rnd(seed * 7919 + 13), pickn = (n) => Math.floor(r() * n), out = [], truth = [], due = [], C = [];     // C = 서버의 대화록(누가 말했나) — late 를 서버와 같은 잣대로 매긴다
    const flush = (p) => { for (let i = due.length - 1; i >= 0; i--) if (r() < p) out.push(...due.splice(i, 1)); };
    const say = (o) => { out.push(o); flush(0.25); };
    if (r() < 0.6) { say({ type: "ai_text", text: "인사할게요." }); say({ type: "turn_complete" }); truth.push(["호", "인사할게요."]); C.push("a"); }
    const N = 2 + pickn(6); let carry = [];
    for (let n = 1; n <= N; n++) {
      if (r() < 0.12) { truth.push(["나", "단추" + n + "."]); out.push({ quick: "단추" + n + "." }); say({ type: "ai_text", text: "단추대답" + n + "." }); say({ type: "turn_complete" }); truth.push(["호", "단추대답" + n + "."]); C.push("a"); }
      const parts = Array.from({ length: 1 + pickn(4) }, (_, i) => (i ? " " : "") + "말" + n + "ㄱㄴㄷㄹ"[i]), k = r(), fix = r() < 0.4 ? pickn(parts.length) : -1;
      const reply = r() < 0.85 ? Array.from({ length: 1 + pickn(3) }, (_, i) => (i ? " " : "") + "답" + n + "ㄱㄴㄷ"[i]) : [];
      let entry = null, pos = null, waiting = false;
      const user = (i) => {                                   // 서버의 _user_says 와 같은 차례
        if (waiting) return;
        const late0 = entry === null && pos !== null && pos < C.length;
        if (entry === null) { entry = {}; if (late0) C.splice(pos, 0, "u"); else C.push("u"); }
        if (i === fix) { waiting = true; say({ type: "user_fix", turn: n, state: "wait", late: pos !== null && pos < C.length - 1 });
          const st = ["ok", "ok", "ok", "miss", "native"][pickn(5)], tx = st === "miss" ? "(안 들림)" : "고침" + n + ".";
          due.push({ type: "user_fix", turn: n, state: st, text: tx, raw: "ก", model: "m" }); truth[at][1] = tx; }
        else say(Object.assign({ type: "user_text", text: parts[i], turn: n }, late0 ? { late: true } : {}));
      };
      const at = truth.length; truth.push(["나", parts.join("")]);
      const early = k < 0.55 ? parts.length : k < 0.7 ? pickn(parts.length) + 1 : k < 0.85 ? 0 : -1;       // 대답 앞에 온 조각 수 (-1 = 대답이 다 끝난 뒤에야 온다)
      for (let i = 0; i < Math.max(0, early); i++) user(i);
      pos = C.length; let u = Math.max(0, early);
      carry.forEach(f => f()); carry = [];                     // 앞 대답이 끊긴 것이 이제야 온다
      reply.forEach((x, i) => { if (!i) C.push("a"); say({ type: "ai_text", text: x }); if (early >= 0 && u < parts.length && r() < 0.6) user(u++); });
      if (reply.length) truth.push(["호", reply.join("")]);
      if (early >= 0) while (u < parts.length) user(u++);
      const cut = reply.length && early >= 0 && n < N && r() < 0.3;
      if (cut && r() < 0.5) carry.push(() => { say({ type: "interrupted" }); say({ type: "turn_complete" }); });      // 다음 말이 먼저 도착한다
      else { if (cut) say({ type: "interrupted" }); say({ type: "turn_complete" }); }
      if (early < 0) { u = 0; while (u < parts.length) user(u++); }
    }
    carry.forEach(f => f());
    while (due.length) flush(1);
    return { out, truth };
  }
  const norm = (ls) => { const o = []; ls.forEach(([w2, t]) => { t = t.replace(/\u00a0/g, " ").trim(); if (!t) return; if (o.length && o[o.length - 1][0] === w2) o[o.length - 1][1] += " " + t; else o.push([w2, t]); }); return o.map(x => x[0] + ":" + x[1].replace(/\s+/g, " ")).join(" / "); };
  let miss = 0, ran = 0, first = "", dots = 0, dup = 0;
  E("setTimeout = (function (f) { return function (g, ms) { return ms >= 400 ? 0 : f(g, ms); }; })(setTimeout)");       // 도움말·알림의 기다림은 여기서 볼 것이 아니다
  for (let seed = 1; seed <= 1500; seed++) {
    const { out, truth } = story(seed); ran++;
    E("transcriptLog = []; turnBubble.clear(); RELISTEN = []; lastAiBubble = null; currentUserBubble = currentAiBubble = null; chatLog.innerHTML = ''; emptyState = null; questReset(); isConnected = true;");
    for (const m of out) { if (m.quick) { E("addInstantUserBubble(" + JSON.stringify(m.quick) + ")"); } else rx(m); }
    E("finalizeBubbles()");
    const want = norm(truth), scr = norm(rows().map(x => [x[0], x.slice(2)])), lg = norm(J("transcriptLog").map(x => [x.role === "user" ? "나" : "호", x.text]));
    const tx = norm(Array.from(E("buildTranscriptText()").matchAll(/\] (나|호아랑)(?: \([^)]*\))*:\r\n  (.*)/g)).map(x => [x[1] === "나" ? "나" : "호", x[2]]));
    if (D.querySelector("#chatLog .rl-dots")) dots++;
    const rl = J("buildSessionMeta()").relisten, wants = out.filter(m => m.type === "user_fix" && m.state !== "wait").length;
    if (rl.length !== wants || new Set(rl.map(x => x.turn)).size !== wants) dup++;
    if (scr !== want || lg !== want || tx !== want) { miss++; if (!first) first = "씨앗 " + seed + "\n      있었던 일 " + want + "\n      화면       " + scr + "\n      기록       " + lg + "\n      txt        " + tx + "\n      " + out.map(m => m.quick ? "Q" : m.type + ":" + (m.turn || "") + (m.state || m.text || "") + (m.late ? "L" : "")).join(" | "); }
  }
  ok("지어낸 대화 " + ran + "편 — 화면도 기록도 txt 도 있었던 그대로다", miss === 0, miss + "편 어긋남 · " + first);
  ok("다 끝난 뒤에 점 셋이 남아 있지 않다", dots === 0, dots);
  ok("자료(relisten)에는 다시 들은 차례가 한 번씩만 남는다", dup === 0, dup);

  console.log("\n" + (bad || err ? "💥 " + (bad + err) + "건 실패" : "🎉 다시 들은 말이 화면과 자료 어디서나 같은 글이다"));
  process.exit(bad || err ? 1 : 0);
}, 400);
