// v169test.js — 화면의 이모지 글자를 구글 노토 그림으로 보이게 한다 (+ 홈 「자유 대화」 카드의 로드아이콘)
//
// ★ 지킬 것 (저자: 「노토가 맘에 드는군」 → 「앱 이모지 전부」, 국기는 지금 그대로, 유료·저작권 문제는 절대 없게)
//   ① 이모지 글자는 그대로 두고(span.ne 안) 그 자리에 노토 그림을 깐다 → textContent·복사 글은 원래 이모지.
//   ② 국기·입력칸·SVG·스크립트는 건드리지 않는다.
//   ③ 나중에 들어온 글(대화 말풍선·서버가 보낸 요소 아이콘·안내창)도 바뀐다.
//   ④ 기본이 「글자 모양」인 기호(▶ ⚙ ⬆ …)는 FE0F 가 붙었을 때만 그림으로. ↔ ⏱ 같은 글자 기호는 그대로.
//   ⑤ 다른 이모지와 이어진 묶음(ZWJ)·피부색이 붙은 것은 글자 그대로.
//   ⑥ 여러 번 훑어도 두 번 감싸지 않는다. textContent += 로 덧붙여도 이모지가 사라지지 않는다.
//   ⑦ 연구 자료(대화 기록 글)는 원래 이모지 그대로.
//   ⑧ ?noto=0 이면 끈다.
//   ⑨ 그림 파일·라이선스·출처 표기(노토 OFL, 로드아이콘 「Animated icons by Lordicon.com」)가 다 있다.
const fs = require("fs"); const { JSDOM, VirtualConsole } = require("jsdom");
const SRC = "app.html";
const html = fs.readFileSync(SRC, "utf8");
let err = 0;
function mk(url) {
  const vc = new VirtualConsole();
  vc.on("jsdomError", e => { err++; console.log("  ✗ JS 사망:", String(e).slice(0, 190)); });
  return new JSDOM(html, { runScripts: "dangerously", pretendToBeVisual: true, url, virtualConsole: vc,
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
}
const dom = mk("http://localhost/");
const w = dom.window, D = w.document;
const wait = ms => new Promise(r => setTimeout(r, ms));
let bad = 0;
const ok = (m, c, x) => { console.log((c ? "  ✅ " : "  ❌ ") + m + (c ? "" : "   " + (x === undefined ? "" : x))); if (!c) bad++; };
const nes = el => [...el.querySelectorAll(".ne")];
const keyOfBg = sp => sp.dataset.k;          // 그림 칸 이름(코드포인트) — 격자 한 장에서 칸을 고른다
const KEYS = new Set((html.match(/const NOTO_KEYS = "([^"]+)"/) || [0, ""])[1].split(" "));
const num2 = v => (String(v).match(/-?[\d.]+/g) || []).map(Number);

setTimeout(async () => {
  if (err) { console.log("\n💥 화면이 죽었다"); process.exit(1); }
  const N = w.__noto;
  ok("노토 바꾸기가 켜져 있다", N && !N.off && N.keys.length === KEYS.size, N && N.keys.length);

  console.log("── ① 처음 화면 — 글자는 그대로, 그림만 노토");
  const qb = [...D.querySelectorAll(".quick-btn")];
  ok("빠른 단추 넷(🐢·🐇·🔁·💡)에 노토 그림", qb.length === 4 && qb.every(b => nes(b).length === 1),
     qb.map(b => b.innerHTML).join(" | ").slice(0, 200));
  ok("그림 자리는 코드포인트 이름(1f422 …)", qb.length && keyOfBg(nes(qb[0])[0]) === "1f422", qb.length && nes(qb[0])[0] && nes(qb[0])[0].style.backgroundImage);
  ok("단추 글(textContent)은 원래 이모지 그대로", qb.length && qb[0].textContent.trim() === "🐢", qb.length && qb[0].textContent);
  const bk = D.getElementById("backBtn"), lb = D.getElementById("langBtn");
  // ★ v170 — 대화 화면의 홈·언어 단추는 홈 화면의 단추처럼 선 그림으로 바꿨다(오방색 단추 옆에서 튀지 않게)
  ok("홈·언어 단추는 선 그림", bk && bk.querySelector('use[href="#ic-home"]') && lb && lb.querySelector('use[href="#ic-lang"]'));
  const allNe = nes(D.body);
  ok("화면에 깔린 그림은 모두 격자(noto.webp)의 칸", allNe.length > 20 && allNe.every(sp => KEYS.has(keyOfBg(sp)) && /noto\.webp\?v=169/.test(sp.style.backgroundImage)),
     allNe.filter(sp => !KEYS.has(keyOfBg(sp))).map(sp => sp.textContent).join(" "));
  const tur = qb.length && nes(qb[0])[0];
  const ixT = N.keys.indexOf("1f422");
  const wantPos = [ (ixT % 12) * 100 / 11, Math.floor(ixT / 12) * 100 / (N.rows - 1) ];
  const gotPos = tur ? num2(tur.style.backgroundPosition) : [];
  ok("🐢 는 격자의 제 칸(위치)을 가리킨다", tur && Math.abs(gotPos[0] - wantPos[0]) < 0.01 && Math.abs(gotPos[1] - wantPos[1]) < 0.01
     && num2(tur.style.backgroundSize).join(",") === "1200,1200", tur && (tur.style.backgroundPosition + " / " + tur.style.backgroundSize));

  console.log("── ② 국기·입력칸은 그대로");
  const flags = [...D.querySelectorAll(".lang-item .flag")];
  ok("언어 고르기 국기는 모두 글자 그대로(그림 없음)", flags.length >= 18 && flags.every(f => !f.querySelector(".ne"))
     && flags.every(f => /^[\u{1F1E6}-\u{1F1FF}]{2}$/u.test(f.textContent)) && flags.some(f => f.textContent === "🇰🇷"),
     flags.length + " " + flags.filter(f => f.querySelector(".ne")).length);
  const ta = D.createElement("textarea"); ta.value = "숙제 😊"; ta.textContent = "숙제 😊"; D.body.appendChild(ta);
  const inp = D.createElement("input"); inp.value = "🎉"; D.body.appendChild(inp);
  const ce = D.createElement("div"); ce.setAttribute("contenteditable", "true"); ce.textContent = "메모 👍"; D.body.appendChild(ce);
  const svg = D.createElementNS("http://www.w3.org/2000/svg", "svg"); const tx = D.createElementNS("http://www.w3.org/2000/svg", "text");
  tx.textContent = "🎉"; svg.appendChild(tx); D.body.appendChild(svg);
  await wait(5);
  ok("textarea 는 그대로", !ta.querySelector(".ne") && ta.value === "숙제 😊");
  ok("input 값은 그대로", inp.value === "🎉");
  ok("글을 고칠 수 있는 칸(contenteditable)은 그대로", !ce.querySelector(".ne") && ce.textContent === "메모 👍");
  ok("SVG 글자는 그대로", !svg.querySelector(".ne") && tx.textContent === "🎉");

  console.log("── ③ 나중에 들어온 글도 바뀐다");
  const box = D.createElement("div"); box.className = "msg ai"; D.body.appendChild(box);
  box.textContent = "좋아요 👍 정말 잘했어요 🎉!";
  await wait(5);
  ok("말풍선 글의 이모지 둘이 그림으로", nes(box).length === 2 && keyOfBg(nes(box)[0]) === "1f44d" && keyOfBg(nes(box)[1]) === "1f389",
     box.innerHTML);
  ok("말풍선 textContent 는 원래 글 그대로", box.textContent === "좋아요 👍 정말 잘했어요 🎉!", box.textContent);
  box.innerHTML = '<b>서버 요소</b> <span class="ic">🧭</span> 화제 관리 · <i>🙇 맥락</i>';
  await wait(5);
  ok("innerHTML 로 그린 요소 아이콘(🧭·🙇)도 그림으로", nes(box).length === 2 && keyOfBg(nes(box)[0]) === "1f9ed" && keyOfBg(nes(box)[1]) === "1f647",
     box.innerHTML);
  const t3 = D.createTextNode("기다려요 ⏳"); box.appendChild(t3); await wait(5);
  ok("글 마디(text node)를 덧붙여도 바뀐다", nes(box).some(sp => keyOfBg(sp) === "23f3"));

  console.log("── ④ FE0F 규칙 — 글자 모양 기호는 이모지 모양일 때만");
  const f = D.createElement("p"); D.body.appendChild(f);
  f.textContent = "⚙️ 설정 · ⚙ 톱니 · ▶️ 재개 · ▶ 재생 · 🎙️ 차례 · ⬆︎ 공유 · ↔ 역할 · ⏱ 3초 · ☕ 차";
  await wait(5);
  const ks = nes(f).map(keyOfBg);
  ok("⚙️(FE0F)·▶️·🎙️·☕ 는 그림", ks.join(",") === "2699,25b6,1f399,2615", ks.join(","));
  ok("⚙·▶(FE0F 없음)·⬆︎(FE0E)·↔·⏱ 는 글자 그대로", !ks.includes("2b06") && f.textContent.includes("⚙ 톱니") && f.textContent.includes("▶ 재생")
     && f.textContent.includes("↔") && f.textContent.includes("⏱"));
  ok("🎙️ 그림 안에는 FE0F 까지 함께 남는다(글자 보존)", nes(f).find(sp => keyOfBg(sp) === "1f399").textContent === "🎙️");

  console.log("── ⑤ 이어진 묶음(ZWJ)·피부색은 글자 그대로");
  const z = D.createElement("p"); D.body.appendChild(z);
  z.textContent = "👍🏻 · 👨‍💻 · 👍";
  await wait(5);
  ok("피부색이 붙은 👍🏻·묶음 👨‍💻 은 그대로, 맨 👍 만 그림", nes(z).length === 1 && nes(z)[0].textContent === "👍" && z.textContent === "👍🏻 · 👨‍💻 · 👍",
     z.innerHTML);

  console.log("── ⑥ 여러 번 훑어도 안전");
  N.scan(D.body); N.scan(box); await wait(5);
  ok("다시 훑어도 두 번 감싸지 않는다", !D.querySelector(".ne .ne"));
  const g = D.createElement("div"); g.textContent = "도장 🏅"; D.body.appendChild(g); await wait(5);
  g.textContent += " 받았어요 ✅"; await wait(5);
  ok("textContent += 로 덧붙여도 이모지가 사라지지 않는다", g.textContent === "도장 🏅 받았어요 ✅" && nes(g).length === 2, g.innerHTML);
  g.innerHTML = g.innerHTML; await wait(5);
  ok("innerHTML 을 다시 넣어도 그대로", nes(g).length === 2 && !g.querySelector(".ne .ne") && g.textContent === "도장 🏅 받았어요 ✅", g.innerHTML);
  const big = D.createElement("div"); D.body.appendChild(big);
  const t0 = Date.now();
  big.innerHTML = Array.from({ length: 400 }, (_, i) => `<p>줄 ${i} 🎤 말하기 🔴 듣는 중 💬</p>`).join("");
  await wait(5);
  ok("400줄을 한꺼번에 넣어도 금방 바뀐다", nes(big).length === 1200 && Date.now() - t0 < 3000, (Date.now() - t0) + "ms / " + nes(big).length);

  console.log("── ⑦ 연구 자료는 원래 이모지");
  let txt = "";
  try {
    w.eval(`transcriptLog.length = 0; transcriptLog.push({ role: "ai", text: "만나서 반가워요 😊", t: 0 }, { role: "user", text: "네 👍", t: 1 });`);
    txt = w.eval("buildTranscriptText()") || "";
  } catch (e) { txt = "ERR " + e.message; }
  ok("대화 기록 글(buildTranscriptText)에 😊·👍 가 글자로 남는다", txt.includes("😊") && txt.includes("👍") && !txt.includes("ne\""), String(txt).slice(0, 160));

  console.log("── ⑧ ?noto=0 이면 끈다");
  const dom2 = mk("http://localhost/?noto=0");
  await wait(1200);
  const D2 = dom2.window.document;
  ok("그림 바꾸기를 하지 않는다", dom2.window.__noto && dom2.window.__noto.off === true && !D2.querySelector(".ne"));

  console.log("── ⑨ 파일·출처·CSS");
  const re = /\p{Emoji_Presentation}|\p{Extended_Pictographic}️/gu;
  const want = new Set();
  for (const m of html.replace(/[\u{1F1E6}-\u{1F1FF}]/gu, "").matchAll(re)) {
    const k = [...m[0]].map(c => c.codePointAt(0)).filter(cp => cp !== 0xFE0F).map(cp => cp.toString(16)).join("-");
    if (/^1f3f[b-f]$/.test(k)) continue;              // 피부색 기호
    want.add(k);
  }
  const main = fs.readFileSync("main.py", "utf8");
  for (const m of (main.match(/"emoji":\s*"([^"]+)"/g) || [])) {
    const e = m.replace(/^"emoji":\s*"|"$/g, "");
    want.add([...e].map(c => c.codePointAt(0)).filter(cp => cp !== 0xFE0F).map(cp => cp.toString(16)).join("-"));
  }
  const missing = [...want].filter(k => !KEYS.has(k));
  ok("앱(app.html)과 서버 요소 아이콘에 쓰인 이모지는 모두 그림 파일이 있다", missing.length === 0,
     missing.map(k => String.fromCodePoint(...k.split("-").map(h => parseInt(h, 16)))).join(" "));
  ok("격자 한 장(static/emoji/noto.webp)에 133칸", KEYS.size === 133 && fs.existsSync("static/emoji/noto.webp")
     && fs.readdirSync("static/emoji").filter(f => f.endsWith(".webp")).length === 1, KEYS.size);
  const lic = fs.readFileSync("static/emoji/LICENSE.txt", "utf8");
  ok("노토 라이선스 전문(OFL·Apache)이 함께 있다", lic.includes("SIL OPEN FONT LICENSE Version 1.1") && lic.includes("Apache License") && lic.includes("Copyright 2013 Google LLC"));
  const src = D.getElementById("srcOverlay");
  ok("만드는 데 쓴 것들 — 노토 출처·라이선스 링크", src && src.textContent.includes("Noto Emoji") && src.textContent.includes("SIL Open Font License 1.1")
     && !!src.querySelector('a[href="/static/emoji/LICENSE.txt"]'));
  ok("만드는 데 쓴 것들 — 「Animated icons by Lordicon.com」 링크", src && !!src.querySelector('a[href="https://lordicon.com/"]')
     && src.textContent.includes("Animated icons by Lordicon.com"));
  // 홈 카드 셋 — 로드아이콘(무료) 움직이는 그림, 모두 「계속 움직임」 (남호 결정)
  const LORD = { homeIdcCard: "wired-flat-1730-ladder-hover-pinch.webp",
                 homeRpCard: "doodle-color-981-avatars-chatting-hover-conversation.webp",
                 homeFreeCard: "doodle-color-4084-message-dots-hover-pinch.webp" };
  for (const [id, f] of Object.entries(LORD)) {
    const im = D.querySelector(`#${id} .hc-emoji.hc-lord img`);
    const pth = "static/lordicon/" + f;
    const orig = "호아랑 이모티콘/로드아이콘/" + f;
    const same = !fs.existsSync(orig) || fs.readFileSync(orig).equals(fs.readFileSync(pth));
    ok(`홈 카드 ${id} → ${f.split("-").slice(0, 4).join("-")} (받은 그대로)`, im && im.getAttribute("src") === "/" + pth + "?v=169" && fs.existsSync(pth) && same,
       im && im.getAttribute("src"));
  }
  const rdm = fs.readFileSync("static/lordicon/README.txt", "utf8");
  ok("로드아이콘 안내 — 세 아이콘 모두 무료(FREE) 확인·출처 표기", (rdm.match(/Plan type: FREE/g) || []).length === 3 && rdm.includes("Animated icons by Lordicon.com"));
  ok("static/lordicon 에는 쓰는 그림 셋 + 안내뿐(옛 GIF 없음)", fs.readdirSync("static/lordicon").sort().join(",") ===
     ["README.txt", ...Object.values(LORD)].sort().join(","), fs.readdirSync("static/lordicon").join(","));
  ok(".ne 규칙이 다른 span 규칙에 휩쓸리지 않게 묶였다", /\.ne \{ display: inline-block !important; width: 1\.2em !important;/.test(html)
     && /text-indent: 3em !important;/.test(html) && /font-size: inherit !important;/.test(html));
  // ★ v170 — 카드 머리의 동그란 사다리(::before)를 없앴다. 제목 글자 앞의 🪜 하나면 된다.
  w.eval('hvScaffoldFill(["안녕하세요."], "", "", ["Hello."])');
  await new Promise(r => setTimeout(r, 60));
  const hvT = D.getElementById("hvsTitle");
  ok("도움 카드 제목의 🪜 도 노토 그림", hvT && hvT.textContent.startsWith("🪜") && nes(hvT).length === 1 && keyOfBg(nes(hvT)[0]) === "1fa9c", hvT && hvT.innerHTML.slice(0, 120));
  const sw = fs.readFileSync("static/sw.js", "utf8");
  ok("서비스 워커 — 이모지·로드아이콘은 캐시 우선", sw.includes("fonts\\/|emoji\\/|lordicon\\/|"));
  const verOf = (t, re2) => { const m = t.match(re2); return m ? +m[1] : 0; };
  ok("화면 버전 v169 이상", verOf(html, /const APP_VERSION = "v(\d+) \(/) >= 169);
  ok("캐시 이름 hoarang-v169 이상", verOf(sw, /const CACHE_NAME = 'hoarang-v(\d+)';/) >= 169);
  ok("서버 버전 v169 이상", verOf(main, /^APP_VERSION = "v(\d+)"/m) >= 169);

  if (err) { console.log("\n💥 화면 오류 " + err + "건"); process.exit(1); }
  console.log(bad ? `\n💥 ${bad}건 실패` : "\n✅ 모두 통과");
  process.exit(bad ? 1 : 0);
}, 1500);
