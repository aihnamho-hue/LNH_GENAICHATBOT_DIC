# -*- coding: utf-8 -*-
"""relistentest.py — 다시 듣기와 대화 API 이음새 (v170부터)

  python3 relistentest.py

학습자의 말이 다른 나라 글자로 적히면 그 소리를 한 번 더 들어 한국어로 고치는가.
진짜 서버를 통째로 띄우고, 구글 자리에는 가짜를 앉힌다. **밖으로 아무것도 나가지 않는다**(.env 도 읽지 않는다).

  ① 어떤 글을 다시 듣고, 돌아온 글을 언제 믿는가
  ② 구글로 나가는 요청 — 진짜 google-genai 로 만들어 가짜 구글(이 컴퓨터 안)에 보내 본다
  ③ 두 귀의 판단 — 고침 · 모국어 · 못 적음 · 부르지 못함
  ④ 대화 처리기 — 화면·분석·도움말·점수가 고친 글을 읽는가
  ⑤ 대화 모델이 사라지면 다음 모델로 잇는가
  ⑥ 오래 조용해도, 구글 쪽이 먼저 끊어도 대화가 날아가지 않는가
  ⑦ 뒤섞어 보기 — 마구 지어낸 대화에서도 대화록이 있었던 그대로인가
"""
import asyncio
import base64
import contextlib
import http.server
import json
import math
import os
import re
import shutil
import struct
import sys
import tempfile
import threading
import time
from types import SimpleNamespace as NS

ROOT = os.path.dirname(os.path.abspath(__file__))
try:
    import fastapi            # noqa: F401
    from google import genai
    from google.genai import types
    from fastapi.testclient import TestClient
except Exception as e:
    print(f"⏭ 건너뜀 — 서버 꾸러미가 없다 ({e})")
    raise SystemExit(0)

TMP = tempfile.mkdtemp(prefix="hoa_")
for f in ("main.py", "app.html"):
    shutil.copy(os.path.join(ROOT, f), TMP)
for d in ("idc_corpus", "templates"):
    shutil.copytree(os.path.join(ROOT, d), os.path.join(TMP, d))
try:
    os.symlink(os.path.join(ROOT, "static"), os.path.join(TMP, "static"))
except OSError:
    shutil.copytree(os.path.join(ROOT, "static"), os.path.join(TMP, "static"))
os.chdir(TMP)
sys.path.insert(0, TMP)
for k in list(os.environ):
    if any(x in k for x in ("GEMINI", "GOOGLE", "GDRIVE", "KEY", "TOKEN", "STT_", "RELISTEN", "LIVE_MODEL")):
        os.environ.pop(k, None)
os.environ["GEMINI_API_KEY"] = "dummy-not-a-key"
os.environ["FIRST_SPEAK_WAIT_S"] = "60"
import main                                          # noqa: E402

bad = 0


def ok(name, cond, extra=""):
    global bad
    print(("  ✅ " if cond else "  ❌ ") + name + ("" if cond else f"   {extra}"))
    if not cond:
        bad += 1


def tone(sec, amp=9000):
    """말소리 자리에 넣을 소리(16kHz·16비트)"""
    return b"".join(struct.pack("<h", int(amp * math.sin(i / 7.0))) for i in range(int(16000 * sec)))


THAI, KANA, HAN, NEPALI, RUS = "ขอบคุณ ครับ", "ありがとう ございます", "今天很好", "धन्यवाद साथी", "добрый день"

print("── ① 어떤 글을 다시 듣고, 돌아온 글을 언제 믿는가")
K = main._foreign_kind
ok("한국어는 그냥 둔다", not any(K(x) for x in ("네, 좋아요.", "ㅋㅋ 진짜?", "3시에 만나요!", "", "(안 들림)", "음… 어…", "TV를 봤어요. OK 좋아요!")))
ok("다른 나라 글자는 한 글자만 섞여도 잡는다", all(K(x) == "script" for x in (THAI, KANA, HAN, NEPALI, RUS, "저는 " + HAN + " 좋아요", "네 ก")))
ok("뜻 모를 로마자만 있으면 잡는다", all(K(x) == "latin" for x in ("Ne kure mali", "Jonun haksen.", "Kamsa hamnida oppa")))
ok("흔한 영어 대답·줄임말·이름 하나는 그냥 둔다", not any(K(x) for x in ("OK.", "Yes, yes.", "No, no.", "Thank you!", "BTS 콘서트에 갔어요", "저는 Netflix 자주 봐요", "제 이름은 Anna예요")))
S = main._script
ok("어느 나라 글자인지 안다", [S(x) for x in (THAI, KANA, HAN, NEPALI, RUS, "hola", "日本の 料理", "네")] == ["THAI", "KANA", "HAN", "DEVANAGARI", "CYRILLIC", "LATIN", "KANA", ""],
   [S(x) for x in (THAI, KANA, HAN, NEPALI, RUS, "hola", "日本の 料理", "네")])
PK = main._relisten_pick
ok("한국어로 돌아오면 쓴다", PK("  네,  토요일에  만나요. ", 2.0) == "네, 토요일에 만나요." and PK("TV 봤어요", 1.0) == "TV 봤어요")
ok("또 다른 나라 글자·로마자·빈 글이면 안 쓴다", not any(PK(x, 3.0) for x in (THAI, "네 " + KANA, "Ne kure mali", "", "…", "(안 들림)")))
ok("그 시간에 말할 수 없을 만큼 길면 지어낸 말로 본다", PK("가" * 60, 3.0) == "" and PK("일이삼사오육칠팔구십" * 3, 3.0) != "" and PK("네, 맞아요.", 0.4) != "")
ok("지시문을 옮겨 적었으면 안 쓴다", PK("녹음에서 들리는 말만 받아쓰라", 10) == "")
ok("[불명]은 「(안 들림)」으로 적는다", PK("저는 [불명] 좋아해요", 3) == "저는 (안 들림) 좋아해요", PK("저는 [불명] 좋아해요", 3))
w = main._wav16k(tone(0.5))
import io, wave                                       # noqa: E402,E401
with wave.open(io.BytesIO(w)) as f:
    ok("소리에 붙인 WAV 머리말이 맞다", (f.getframerate(), f.getsampwidth(), f.getnchannels(), f.getnframes()) == (16000, 2, 1, 8000))
ok("거의 소리가 없으면 들려주지 않는다", main._pcm_quiet(tone(0.5, 60)) and not main._pcm_quiet(tone(0.5)) and main._pcm_quiet(b""))

print("\n── ② 구글로 나가는 요청 (진짜 SDK → 가짜 구글)")
HITS, PLAN = [], []


class Google(http.server.BaseHTTPRequestHandler):
    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers["content-length"])))
        HITS.append((self.path, camel(body), dict(self.headers)))
        code, ans = PLAN.pop(0) if PLAN else (500, {"error": {"code": 500, "message": "no plan", "status": "INTERNAL"}})
        out = json.dumps(ans).encode()
        self.send_response(code); self.send_header("Content-Type", "application/json"); self.send_header("Content-Length", str(len(out))); self.end_headers()
        self.wfile.write(out)

    def log_message(self, *a):
        pass


srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Google)
threading.Thread(target=srv.serve_forever, daemon=True).start()
REAL = genai.Client(api_key="dummy-not-a-key", http_options=types.HttpOptions(api_version="v1beta", base_url=f"http://127.0.0.1:{srv.server_port}"))
main.client = REAL


def ans(parts, model="gemini-3.5-flash-lite"):
    return 200, {"candidates": [{"content": {"role": "model", "parts": parts}, "finishReason": "STOP"}], "modelVersion": model}


def camel(x):
    """SDK 는 안쪽 칸 이름을 밑줄 꼴로도 보낸다(구글은 둘 다 받는다) — 한 꼴로 맞춰 본다"""
    if isinstance(x, dict):
        return {re.sub(r"_(\w)", lambda m: m[1].upper(), k): camel(v) for k, v in x.items()}
    return [camel(v) for v in x] if isinstance(x, list) else x


def err(code, status, msg="x"):
    return code, {"error": {"code": code, "message": msg, "status": status}}


def hear(raw, plan, secs=3.0, lang="en"):
    HITS.clear(); PLAN[:] = plan
    r = asyncio.run(main._relisten(main._wav16k(tone(0.5)), "audio/wav", secs, raw, lang))
    return r


r = hear(THAI, [ans([{"text": "고맙", "audioTranscription": {"text": "고맙습니다.", "languageCode": "ko"}}, {"audioTranscription": {"text": "선생님"}}])])
p, b, h = HITS[0]
part = b["contents"][0]["parts"]
ok("받아쓰기 전용 모델을 부른다", p == "/v1beta/models/gemini-transcribe-1:generateContent", p)
ok("「한국어」라고 알려 준다", b["generationConfig"].get("audioTranscriptionConfig") == {"languageCodes": ["ko-KR"]}, b["generationConfig"])
ok("다듬는 방식(SMART)을 쓰지 않는다 — 틀린 말까지 고쳐 놓으면 자료가 거짓이 된다", "SMART" not in json.dumps(b))
ok("소리만 보낸다 — 앞뒤 대화도, 처음 적힌 글자도 알려 주지 않는다", len(part) == 1 and set(part[0]) == {"inlineData"} and part[0]["inlineData"]["mimeType"] == "audio/wav"
   and base64.b64decode(part[0]["inlineData"]["data"])[:4] == b"RIFF" and "system" not in json.dumps(list(b)).lower(), [list(x) for x in part])
ok("토막으로 와도 이어서 읽는다", r == {"state": "ok", "text": "고맙습니다. 선생님", "model": "gemini-transcribe-1"}, r)

print("\n── ③ 두 귀의 판단")
r = hear(HAN, [ans([{"text": "你好 老师"}])], lang="zh")
ok("다시 들어도 같은 나라 글자면 정말 모국어로 말한 것 — 한 번만 부른다", r["state"] == "native" and r["text"] == "你好 老师" and len(HITS) == 1, r)
J = lambda st, t="": ans([{"text": json.dumps({"status": st, "text": t}, ensure_ascii=False)}])      # noqa: E731
r = hear(THAI, [ans([{"text": ""}]), J("ok", "네, 좋아요.")])
ok("전용 모델이 빈손이면 둘째 귀에 묻는다", r["state"] == "ok" and r["text"] == "네, 좋아요." and "gemini-2.5-flash:" in HITS[1][0], r)
q = HITS[1][1]["contents"][0]["parts"]
ok("둘째 귀에도 앞뒤 대화는 주지 않는다 · 고치지 말고 짐작하지 말라고 이른다", len(q) == 2 and "고치지 마라" in q[1]["text"] and "짐작해서 채우거나" in q[1]["text"] and THAI not in json.dumps(q, ensure_ascii=False))
ok("누가 들었는지 구글이 답한 이름으로 적는다", r["model"] == "gemini-3.5-flash-lite", r)
r = hear(THAI, [ans([{"text": KANA}]), J("unclear")])
ok("들을 때마다 나라가 달라지면 못 적은 것", r["state"] == "miss", r)
r = hear(THAI, [ans([{"text": ""}]), J("not_korean")], lang="en")
ok("한쪽만 「한국어가 아니다」라면 모국어로 단정하지 않는다", r["state"] == "miss", r)
r = hear(THAI, [ans([{"text": ""}]), J("not_korean")], lang="th")
ok("그 글자가 학습자의 화면 언어 글자면 모국어로 본다", r["state"] == "native", r)
r = hear("Jonun haksen imnida", [ans([{"text": "Jonun haksen"}]), J("ok", "저는 학생입니다.")])
ok("로마자는 둘째 귀에도 묻는다 → 한국어로 고친다", r["state"] == "ok" and r["text"] == "저는 학생입니다.", r)
r = hear("I do not know", [ans([{"text": "I don't know."}]), J("not_korean")])
ok("정말 영어로 말했으면 영어로 둔다", r["state"] == "native" and r["text"] == "I don't know.", r)
r = hear("제 이름은 Nguyen Van Minh이에요", [ans([{"text": "제 이름은 Nguyen Van Minh이에요."}]), J("ok", "제 이름은 Nguyen Van Minh이에요.")])
ok("영어 이름이 든 멀쩡한 말을 「안 들림」으로 만들지 않는다", r["state"] == "ok" and r["text"] == "제 이름은 Nguyen Van Minh이에요.", r)
r = hear("I don't know how to say this", [ans([{"text": "I don't know how to say this."}]), J("unclear")])
ok("두 번 들은 글이 같으면 정말 영어다 — 한 번만 부른다", r["state"] == "native" and len(HITS) == 1, (r, len(HITS)))
r = hear("Ku kiyo mali", [ans([{"text": "Guk eul meo geo"}]), J("unclear")])
ok("두 번 다 로마자라도 글이 다르면 소리를 흉내 낸 엉터리다", r["state"] == "miss", r)
r = hear(THAI, [ans([{"text": "ขอบคุณครับ"}]), J("ok", "고맙습니다.")], lang="vi")
ok("베트남 학습자의 말이 두 번 다 태국 글자로 적혀도 둘째 귀에 물어 고친다", r["state"] == "ok" and r["text"] == "고맙습니다.", r)
r = hear(NEPALI, [ans([{"text": NEPALI}]), J("not_korean")], lang="en")
ok("영어 화면을 쓰는 네팔 학습자가 정말 네팔 말을 했으면 그대로 보인다", r["state"] == "native" and r["text"] == NEPALI, r)
r = hear(THAI, [ans([{"text": "오늘 받아쓰기 시험을 봤어요."}])])
ok("「받아쓰기」라는 말을 했다고 버리지 않는다", r["state"] == "ok", r)
r = hear(THAI, [err(429, "RESOURCE_EXHAUSTED"), err(429, "RESOURCE_EXHAUSTED")])
ok("둘 다 못 부르면 err — 까닭을 남긴다", r["state"] == "err" and "429" in r["why"], r)
main._relisten_rest.update(until=0.0, bad=0)
r = hear(THAI, [err(404, "NOT_FOUND", "models/gemini-transcribe-1 is not found"), J("ok", "네.")])
ok("전용 모델이 없으면(404) 둘째 귀로 잇는다", r["state"] == "ok" and r["text"] == "네.", r)
r = hear(THAI, [J("ok", "맞아요.")])
ok("그 뒤 30분은 헛걸음하지 않는다", r["state"] == "ok" and len(HITS) == 1 and "transcribe" not in HITS[0][0], [x[0] for x in HITS])
main._relisten_rest.update(until=0.0, bad=0)

print("\n── ④ 대화 처리기")
prompts, EAR, SCRIPT = [], {}, []


LAST = []


async def fake_model(prompt, timeout_s=0, temperature=0):
    prompts.append(prompt)
    if EAR.get("die") and LAST:
        await LAST[-1].q.put(RuntimeError("1008 None. Session closed due to client inactivity."))
        EAR["die"] = False
        await asyncio.sleep(0.1)
    if '"hint":"","tr":"","el":""' in prompt:
        return {"hint": "네, 저는 주말에 산에 가요.", "tr": "x", "el": ""}
    if '"intervene":""' in prompt:
        return {"done": [], "idc": [], "quest": [], "abc": "", "chains": {}, "intervene": ""}
    return {}


async def ear_stt(data, mime):
    EAR.setdefault("heard", []).append((len(data), mime))
    await asyncio.sleep(EAR.get("delay", 0.05))
    v = EAR["stt"].pop(0) if isinstance(EAR["stt"], list) else EAR["stt"]
    if isinstance(v, Exception):
        raise v
    return v


async def ear_llm(data, mime):
    v = EAR.get("llm", ("unclear", ""))
    if isinstance(v, Exception):
        raise v
    return (*v, "gemini-3.5-flash-lite")


sent = []


class FakeLive:
    """SCRIPT 의 한 줄이 한 차례다: [("pre", 말하는 도중 온 글) · ("in", 받아쓴 글) · ("out", 호아랑의 말) · ("cut",) 끼어듦 · ("done",) · ("die",)]"""

    def __init__(self):
        self.q, self.now = asyncio.Queue(), []
        LAST.append(self)

    broke = False

    async def close(self):
        await self.q.put(RuntimeError("1006 None. Abnormal closure."))

    async def send(self, input=None, end_of_turn=False):
        sent.append(("text", input, end_of_turn))
        if end_of_turn:
            await self.put(output_transcription=NS(text="네, 천천히 말할게요.", language_code=None)); await self.put(turn_complete=True)

    async def send_realtime_input(self, **kw):
        k = next(iter(kw)); sent.append((k, len(kw[k].data) if k == "audio" else 0))
        if FakeLive.broke:
            raise RuntimeError("1006 None. Abnormal closure.")
        if k == "activity_start":
            self.now = SCRIPT.pop(0) if SCRIPT else [("out", "네."), ("done",)]
            for e in self.now:
                if e[0] == "pre":
                    await self.put(input_transcription=NS(text=e[1], language_code=None))
        elif k == "activity_end":
            for e in self.now:
                if e[0] == "in":
                    await self.put(input_transcription=NS(text=e[1], language_code=None))
                elif e[0] == "out":
                    await self.put(output_transcription=NS(text=e[1], language_code=None))
                elif e[0] == "cut":
                    await self.put(interrupted=True)
                elif e[0] == "done":
                    await self.put(turn_complete=True)
                elif e[0] == "die":
                    await self.q.put(RuntimeError("1008 None. Session closed due to client inactivity."))

    async def put(self, **kw):
        base = dict(model_turn=None, input_transcription=None, output_transcription=None, interrupted=False, turn_complete=False)
        base.update(kw)
        await self.q.put(NS(server_content=NS(**base)))

    async def receive(self):
        while True:
            r = await self.q.get()
            if isinstance(r, Exception):
                raise r
            yield r
            if r.server_content.turn_complete:
                return


@contextlib.asynccontextmanager
async def fake_connect(*a, **k):
    yield FakeLive()


real_connect, real_stt, real_llm = main._live_connect, main._hear_stt, main._hear_llm
main._gen_json, main._live_connect, main._hear_stt, main._hear_llm = fake_model, fake_connect, ear_stt, ear_llm
c = TestClient(main.app)


def talk(turns, stt="", llm=("unclear", ""), delay=0.05, q="d=50&p=50&lang=en&scaf=2", fix=True, end=False, sec=1.0, after=0.35, quick=None, broke=None):
    """차례들을 말하고 화면이 받은 것을 모두 돌려준다."""
    SCRIPT[:] = turns; prompts.clear(); sent.clear(); out = []
    EAR.clear(); EAR.update(stt=stt, llm=llm, delay=delay); FakeLive.broke = False
    with c.websocket_connect(f"/ws/live?{q}&name=%EB%B0%94%ED%8A%B8" + ("&fix=1" if fix else "")) as ws:
        def until(kind, n=200):
            for _ in range(n):
                m = json.loads(ws.receive_text()); out.append(m)
                if m.get("type") == kind:
                    return m
            return {}

        def rest(s):
            t0 = time.time()
            while time.time() - t0 < s:
                time.sleep(0.05); ws.send_text(json.dumps({"type": "ping", "t": 1})); until("pong")
        for i, tn in enumerate(turns):
            FakeLive.broke = broke is not None and i == broke
            ws.send_text(json.dumps({"type": "activity_start"}))
            pcm = tone(sec)
            for a in range(0, len(pcm), 4096):
                ws.send_bytes(pcm[a:a + 4096])
            ws.send_text(json.dumps({"type": "activity_end"}))
            if any(e[0] == "done" for e in tn):
                until("turn_complete"); rest(after)
            elif any(e[0] == "die" for e in tn):
                until("live_closed")
            else:
                rest(0.1)
            if quick is not None and i == quick:
                ws.send_text(json.dumps({"type": "text", "text": "천천히 말해 줘"})); until("turn_complete"); rest(after)
        if end:
            if end == "die":                       # 점수를 내는 사이에 구글 쪽이 끊는다
                EAR["die"] = True
            ws.send_text(json.dumps({"type": "end_session"})); until("final_score")
        ws.close(); time.sleep(0.2)                # 서버가 제 손으로 끝내게 한다
    return [m for m in out if m["type"] != "pong"]


def pick(ms, *kinds):
    return [m for m in ms if m["type"] in kinds]


def judge():
    return next((p for p in reversed(prompts) if '"intervene":""' in p), "")


A = "호아랑: 주말에 뭐 해요?"
m = talk([[("in", THAI), ("out", "네, 산에 가는군요!"), ("done",)]], stt="저는 주말에 산에 가요.")
f = pick(m, "user_text", "user_fix")
ok("다른 나라 글자는 화면에 나가지 않는다", THAI not in "".join(x.get("text", "") for x in f) and [x["type"] + ":" + x.get("state", "") for x in f] == ["user_fix:wait", "user_fix:ok"], f)
ok("고친 한국어가 그 차례의 번호를 달고 온다 · 처음 적힌 글자도 함께(자료용)", f[1]["text"] == "저는 주말에 산에 가요." and f[0]["turn"] == f[1]["turn"] == 1 and f[1]["raw"] == THAI and f[1]["model"] == "gemini-transcribe-1", f[1])
ok("그 차례의 소리만, 통째로 들려준다(1초 + 머리말 44바이트)", EAR["heard"] == [(32044, "audio/wav")], EAR["heard"])
ok("분석이 고친 글을 읽는다", "학습자: 저는 주말에 산에 가요." in judge() and "[잘 안 들림]\n" not in judge().split("[대화 기록(전체)")[1][:200], judge().split("[대화 기록(전체)")[1][:200] if judge() else "분석 없음")
hp = next((p for p in prompts if '"hint":"","tr":"","el":""' in p), "")
ok("도움말도 고친 글을 읽는다", ": 저는 주말에 산에 가요." in hp and THAI not in hp, hp[-300:])

m = talk([[("pre", "저는 "), ("in", "어제 "), ("in", KANA), ("in", " 좋아요"), ("out", "그래요?"), ("done",)]], stt="저는 어제 영화를 봤어요. 좋아요.", sec=2.5)
f = pick(m, "user_text", "user_fix")
ok("한글로 시작했다가 다른 글자가 나오면 그때부터 감추고, 고친 글로 통째로 바꾼다", [x.get("text") or x["state"] for x in f] == ["저는 ", "어제 ", "wait", "저는 어제 영화를 봤어요. 좋아요."], f)

m = talk([[("pre", NEPALI), ("out", "네!"), ("done",)]], stt="고맙습니다.")
f = pick(m, "user_text", "user_fix")
ok("말하는 도중에 다른 글자가 보여도 말이 끝난 뒤의 소리를 통째로 듣는다", [x["state"] for x in f] == ["wait", "ok"] and EAR["heard"][0][0] == 32044, (f, EAR["heard"]))

m = talk([[("in", "Jonun haksen imnida."), ("out", "학생이군요."), ("done",)]], stt="저는 학생입니다.")
f = pick(m, "user_text", "user_fix")
ok("뜻 모를 로마자는 말이 끝난 뒤에 알아보고 고친다", [x["type"] for x in f] == ["user_text", "user_fix", "user_fix"] and f[-1]["text"] == "저는 학생입니다.", f)
m = talk([[("in", "OK. "), ("in", "좋아요."), ("out", "네."), ("done",)], [("in", "Yes."), ("out", "네."), ("done",)]])
ok("멀쩡한 말은 다시 듣지 않는다 — 부르는 값이 안 든다", not pick(m, "user_fix") and "heard" not in EAR and [x["text"] for x in pick(m, "user_text")] == ["OK. ", "좋아요.", "Yes."])

m = talk([[("in", HAN), ("out", "중국어로 말했네요!"), ("done",)]], stt="今天天气很好", q="d=50&p=50&lang=zh&scaf=2")
f = pick(m, "user_fix")
ok("정말 모국어로 말했으면 모국어로 보인다", f[-1]["state"] == "native" and f[-1]["text"] == "今天天气很好", f)

m = talk([[("in", "저는 " + THAI + " 갔어요"), ("out", "어디요?"), ("done",)]], stt=RuntimeError("503 down"), llm=RuntimeError("503 down"))
f = pick(m, "user_fix")
ok("끝내 못 적으면 알아들은 한국어는 살리고 나머지만 「(안 들림)」", f[-1]["state"] == "miss" and f[-1]["text"] == "저는 (안 들림) 갔어요", f)
ok("판정에는 「[잘 안 들림]」으로 가서 감점하지 않는다", "저는 [잘 안 들림] 갔어요" in judge() and "감점하지 마라" in judge())
hp = next((p for p in prompts if '"hint":"","tr":"","el":""' in p), "")
ok("도움말이 그것을 「못 알아들었다」로 읽지 않게 일러 준다", "학습자가 못 들었다는 뜻이 아니다" in hp)
m = talk([[("in", "I do not know"), ("out", "괜찮아요."), ("done",)]], stt=RuntimeError("503"), llm=RuntimeError("503"))
ok("부르지 못했을 때 영어 말은 지우지 않는다", pick(m, "user_fix")[-1]["text"] == "I do not know", pick(m, "user_fix"))

m = talk([[("out", "산에 가는군요!"), ("in", THAI), ("done",)], [("out", "좋네요."), ("in", "네, 좋아요."), ("done",)]], stt="저는 산에 가요.", end=True)
f = pick(m, "user_fix", "user_text")
ok("받아쓰기가 대답보다 늦게 오면 그렇다고 알린다(화면이 대답 앞에 끼운다)", f[0].get("late") is True and f[-1].get("late") is True, f)
j = judge().split("[대화 기록(전체)")[1].split("[새로 늘어난")[0]
ok("대화록에서도 내 말이 대답 앞에 온다", j.index("저는 산에 가요.") < j.index("산에 가는군요!") < j.index("네, 좋아요.") < j.index("좋네요."), j)

m = talk([[("in", "첫 번째 말이에요.")], [("in", THAI), ("out", "네."), ("done",)]], stt="두 번째 말이에요.")
j = judge().split("[대화 기록(전체)")[1].split("[새로 늘어난")[0]
ok("대답 없이 잇달아 말해도 틀린 차례만 바꾼다", "첫 번째 말이에요. 두 번째 말이에요." in j and pick(m, "user_fix")[-1]["turn"] == 2, j)

m = talk([[("in", THAI), ("out", "우리 반말로 할까? 네."), ("done",)]], stt="저는 학생이에요.", q="d=75&p=50&lang=en&scaf=3")
ok("다시 들은 말에는 말투 넛지를 울리지 않는다(확실하지 않은 글로 꾸짖지 않는다)", not pick(m, "style_slip"), pick(m, "style_slip"))

m = talk([[("in", THAI), ("out", "네."), ("done",)]], stt="네, 맞아요.", fix=False)
f = pick(m, "user_text", "user_fix")
ok("기기에 남은 옛 화면에는 예전처럼 보낸다(말풍선이 사라지지 않는다)", [x["type"] for x in f] == ["user_text"] and f[0]["text"] == THAI, f)
ok("그래도 분석은 고친 글을 읽는다", "학습자: 네, 맞아요." in judge())
main.RELISTEN_ON = False
m = talk([[("in", THAI), ("out", "네."), ("done",)]], stt="네.")
ok("STT_RELISTEN=off 면 예전 그대로", [x["type"] for x in pick(m, "user_text", "user_fix")] == ["user_text"] and "heard" not in EAR)
main.RELISTEN_ON = True

t0 = time.time()
m = talk([[("in", THAI), ("out", "네."), ("done",)]], stt="주말에 산에 가요.", delay=0.9, end=True, after=0.0)
kinds = [x["type"] + ":" + x.get("state", "") for x in m]
ok("듣는 중에 끝내기를 눌러도 고친 글로 점수를 낸다", "user_fix:ok" in kinds and kinds.index("user_fix:ok") < kinds.index("final_score:") and "학습자: 주말에 산에 가요." in judge(), kinds)
fs = pick(m, "final_score")[0]
ok("이 판을 만든 모델 이름을 결과에 싣는다", fs["models"]["live"] == "gemini-2.5-flash-native-audio-latest" and fs["models"]["judge"], fs.get("models"))

m = talk([[("in", THAI), ("out", "네, 그렇군요."), ("done",)]], stt="저는 산에 가요.", delay=3.4, after=4.2, sec=0.5)
js = [p for p in prompts if '"intervene":""' in p]
ok("아주 늦게 와도(3초 넘게) 분석이 멈추지 않는다", js and "[잘 안 들림]" in js[0].split("[대화 기록(전체)")[1][:200], len(js))
m = talk([[("in", THAI), ("out", "네, 그렇군요."), ("done",)]], stt="저는 산에 가요.", delay=3.4, after=4.2, sec=0.5, end=True)
j = judge().split("[새로 늘어난 부분")[1][:400]
ok("늦게 고쳐진 말은 다음 분석에서 「새로 늘어난 부분」으로 다시 본다", "저는 산에 가요." in j, j)

m = talk([[("in", "네, 좋아요."), ("out", "어디 가요?"), ("done",)]], quick=0, end=True)
j = judge().split("[대화 기록(전체)")[1].split("[새로 늘어난")[0]
ok("빠른 단추(천천히…)로 받은 대답이 앞의 대답에 달라붙지 않는다", j.count("상대: ") == 2, j)

v = c.get("/version").json()
rx = v["stt"]["relisten"]
ok("/version 에서 셀 수 있다", rx["on"] and rx["ok"] >= 8 and rx["native"] >= 1 and rx["miss"] + rx["err"] >= 1 and rx["try"] == rx["ok"] + rx["native"] + rx["miss"] + rx["err"], rx)
ok("/version 에 학습자의 말이 실리지 않는다(누구나 볼 수 있는 쪽이다)", not any(x in json.dumps(v, ensure_ascii=False) for x in ("산에 가", "학생", THAI, "그렇군요")), json.dumps(v, ensure_ascii=False)[:400])
main._stt_dx["last"] = ""; main._stt_clean("비밀 이야기 <noise> 비밀")
ok("잡음 표식도 앞뒤 말 없이 표식만 적는다", main._stt_dx["last"] == "<noise>", main._stt_dx["last"])

print("\n── ⑤ 대화 모델이 사라지면")
main._live_connect = real_connect


class Live:
    def __init__(self, plan):
        self.plan, self.calls = plan, []

    def connect(self, model, config):
        self.calls.append((model, config))
        step = self.plan.get(model.replace("models/", ""), "ok")
        step = step.pop(0) if isinstance(step, list) else step

        @contextlib.asynccontextmanager
        async def cm():
            if isinstance(step, Exception):
                raise step
            yield "세션"
        return cm()


CUR = main._live_model["name"]
GONE = RuntimeError(f"1008 None. models/{CUR} is not found for API version v1beta, or is not supported for bidiGenerateContent. C")


def cfg():
    return types.LiveConnectConfig(response_modalities=["AUDIO"], input_audio_transcription=main._stt_tx_config()[0],
                                   thinking_config=types.ThinkingConfig(thinking_budget=0),
                                   speech_config=types.SpeechConfig(voice_config=types.VoiceConfig(prebuilt_voice_config=types.PrebuiltVoiceConfig(voice_name="Leda"))))


def connect(plan, model=None, new=False):
    live = Live(plan); main.client = NS(aio=NS(live=live))
    main._live_model.update({"name": CUR, "from": "", "why": "", "new": new}); main._stt_lang.update(active=True, fallbacks=0)

    async def go():
        async with main._live_connect("models/" + (model or CUR), cfg(), True) as s:
            return s
    try:
        return asyncio.run(go()), live.calls
    except Exception as e:
        return e, live.calls


s, calls = connect({})
ok("지금 모델이 살아 있으면 그대로 쓴다 — 설정도 그대로", s == "세션" and len(calls) == 1 and calls[0][1].thinking_config.thinking_budget == 0 and calls[0][1].speech_config.language_code is None and main._live_model["from"] == "")
s, calls = connect({CUR: GONE})
ok("「없는 모델」이라는 답이면 gemini-live-1 로 잇는다", s == "세션" and [x[0] for x in calls] == ["models/" + CUR, "models/gemini-live-1"], [x[0] for x in calls])
n = calls[-1][1]
ok("새 모델이 거절하는 칸(생각 예산)은 빼고, 한국어 억양을 적어 준다", n.thinking_config is None and n.speech_config.language_code == "ko-KR"
   and n.speech_config.voice_config.prebuilt_voice_config.voice_name == "Leda" and list(n.input_audio_transcription.language_codes) == ["ko-KR"], n)
ok("다음 대화부터는 처음부터 새 모델로 연다 · /version 에 까닭이 남는다", main._live_model["name"] == "gemini-live-1" and main._live_model["from"] == CUR and "not found" in main._live_model["why"], main._live_model)
s, calls = connect({CUR: GONE, "gemini-live-1": RuntimeError("1008 None. models/gemini-live-1 is not found for API")})
ok("그것도 없으면 그다음 모델", s == "세션" and calls[-1][0] == "models/gemini-4-live")
s, calls = connect({CUR: [RuntimeError("1011 None. Internal error"), RuntimeError("1011 None. Internal error")]})
ok("다른 오류로는 모델을 바꾸지 않는다(대화의 결이 달라지면 안 된다)", isinstance(s, RuntimeError) and all(CUR in x[0] for x in calls) and main._live_model["name"] == CUR, [x[0] for x in calls])
s, calls = connect({"gemini-live-1": [RuntimeError("1007 None. Unknown name languageCodes"), "ok"]}, model="gemini-live-1")
ok("새 모델이 받아쓰기 언어 칸을 거절하면 그것만 빼고 잇는다", s == "세션" and len(calls) == 2 and not calls[1][1].input_audio_transcription.language_codes and calls[1][1].speech_config.language_code == "ko-KR", len(calls))
TB = RuntimeError("1007 None. thinking_budget is not supported by this model")
s, calls = connect({CUR: [TB, "ok"]})
ok("이름은 그대로인데 구글이 새 모델로 돌려보내도(글 모델이 그랬다) 새 설정으로 잇는다", s == "세션" and len(calls) == 2 and calls[1][0] == "models/" + CUR and calls[1][1].thinking_config is None
   and calls[1][1].speech_config.language_code == "ko-KR" and main._live_model["new"] is True and main._live_model["name"] == CUR, [x[0] for x in calls])
s, calls = connect({}, new=True)
ok("다음 대화부터는 헛걸음 없이 새 설정으로 연다", s == "세션" and len(calls) == 1 and calls[0][1].thinking_config is None)
s, calls = connect({CUR: [RuntimeError("1007 None. Request contains an invalid argument.")] * 4})
ok("그래도 안 되면 원래 오류를 올려 보낸다 — 끝없이 두드리지 않는다", isinstance(s, RuntimeError) and len(calls) <= 4 and main._live_model["new"] is False, len(calls))
from google.genai import _live_converters as LC, _common      # noqa: E402


class _Api:
    vertexai = False
    _http_options = type("H", (), {"api_version": "v1beta"})()


wire = _common.convert_to_dict(LC._LiveConnectParameters_to_mldev(api_client=_Api(), from_object=types.LiveConnectParameters(model="models/gemini-live-1", config=n).model_dump(exclude_none=True)))["setup"]
ok("실제로 나가는 글에도 생각 예산이 없고 한국어가 적힌다", "thinking" not in json.dumps(wire).lower() and "ko-KR" in json.dumps(wire.get("generationConfig", {})), json.dumps(wire)[:400])

print("\n── ⑥ 오래 조용해도, 구글 쪽이 먼저 끊어도")
main._live_connect = fake_connect
main._live_model.update({"name": CUR, "from": "", "why": "", "lost": 0})
main.LIVE_IDLE_S, main.LIVE_IDLE_MAX = 0.4, 2
m = talk([[("in", "네, 좋아요."), ("out", "네."), ("done",)]], after=2.4)
quiet = [x for x in sent if x == ("audio", 3200)]
ok("조용하면 소리 없는 0.1초를 보내 이어 둔다 — 정한 횟수까지만", len(quiet) == 2 and sent.index(("activity_end", 0)) < sent.index(("audio", 3200)), (len(quiet), sent[-4:]))
main.LIVE_IDLE_S, main.LIVE_IDLE_MAX = 100.0, 4
ok("120초보다 먼저 보낸다", main.LIVE_IDLE_S * 1.1 < 120)
m = talk([[("in", "저는 학생이에요."), ("out", "그래요?"), ("done",)], [("in", "네, 한국어를 배워요."), ("out", "좋"), ("die",)]], end=True)
ok("대화 도중 구글 쪽이 끊으면 화면에 알린다", len(pick(m, "live_closed")) == 1, [x["type"] for x in m][-6:])
ok("나눈 데까지로 점수를 낸다", len(pick(m, "final_score")) == 1 and "네, 한국어를 배워요." in judge(), [x["type"] for x in m][-6:])
ok("/version 에 센다", c.get("/version").json()["live"]["lost"] == 1 and "inactivity" in c.get("/version").json()["live"]["last"])
m = talk([[("in", "저는 학생이에요."), ("out", "그래요?"), ("done",)]], end="die")
ok("끝내기를 누른 뒤에 끊기면 알리지 않고 점수만 마저 보낸다", len(pick(m, "final_score")) == 1 and not pick(m, "live_closed"), [x["type"] for x in m][-6:])
m = talk([[("in", "저는 학생이에요."), ("out", "그래요?"), ("done",)], [("in", "네."), ("out", "네."), ("done",)], [("die",)]], end=True, broke=2)
ok("소리를 보내다가 끊겨도 같은 길로 끝난다(대답 없는 화면에 갇히지 않는다)", len(pick(m, "live_closed")) == 1 and len(pick(m, "final_score")) == 1, [x["type"] for x in m][-6:])
SCRIPT[:] = [[("in", "네."), ("die",)]]
closed = False
with c.websocket_connect("/ws/live?d=50&p=50&lang=en&fix=1") as ws:
    ws.send_text(json.dumps({"type": "activity_start"})); ws.send_text(json.dumps({"type": "activity_end"}))
    got = []
    try:
        for _ in range(20):
            got.append(json.loads(ws.receive_text())["type"])
    except Exception:
        closed = True
ok("한 마디뿐이면 예전처럼 닫는다(낼 결과가 없다)", closed and "live_closed" not in got, got)

print("\n── ⑦ 뒤섞어 보기 — 받아쓰기가 늦게 오고, 끼어들고, 대답이 없고, 다시 듣기가 실패하는 대화를 마구 지어낸다")
#   씨앗이 정해져 있어 언제 돌려도 같은 대화다. 「정말 있었던 대화」와 대화록이 같은가, 학습자의 말을 분석이 꼭 한 번씩 읽는가.
import collections                                    # noqa: E402
import random                                         # noqa: E402
SEEN, KIND, CUR = [], {}, [None]
RND = random.Random()


async def sim_model(prompt, timeout_s=0, temperature=0):
    if '"intervene":""' not in prompt:
        return {}
    SEEN.append(prompt)
    await asyncio.sleep(RND.random() * 0.02)
    return {"done": [], "idc": [], "quest": [], "abc": "", "chains": {}, "intervene": ""}


async def sim_stt(data, mime):                        # 소리의 길이에 차례 번호를 숨겨 두었다 — 엉뚱한 차례의 소리를 들려주면 드러난다
    n = (len(data) - 44 - 9000) // 100
    await asyncio.sleep(RND.random() * 0.08)
    if KIND[n] == "err":
        raise RuntimeError("503")
    return f"고침{n}." if KIND[n] == "ok" else ""


async def sim_llm(data, mime):
    if KIND[(len(data) - 44 - 9000) // 100] == "err":
        raise RuntimeError("429")
    return "unclear", "", "m2"


class SimLive(FakeLive):
    async def send(self, input=None, end_of_turn=False):
        pass

    async def send_realtime_input(self, **kw):
        pass


@contextlib.asynccontextmanager
async def sim_connect(*a, **k):
    yield CUR[0]


class SimWS:
    def __init__(self, q):
        self.query_params, self.inq, self.out = q, asyncio.Queue(), []

    async def receive(self):
        return await self.inq.get()

    async def send_text(self, t):
        self.out.append(json.loads(t))

    async def send_bytes(self, b):
        pass

    async def close(self, *a):
        pass


async def sim_one(seed):
    RND.seed(seed); KIND.clear(); SEEN.clear(); main._relisten_rest.update(until=0.0, bad=0)
    live = CUR[0] = SimLive(); ws = SimWS({"d": "50", "p": "50", "lang": "en", "scaf": "0", "fix": "1"})
    task = asyncio.create_task(main._handle_session(ws)); await asyncio.sleep(0)

    async def beat():
        await asyncio.sleep(0.0005 if RND.random() < 0.7 else RND.random() * 0.01)

    async def press(o):
        await ws.inq.put({"type": "websocket.receive", **(o if "bytes" in o else {"text": json.dumps(o)})}); await beat()

    async def hear(x):
        await live.put(input_transcription=NS(text=x, language_code=None)); await beat()

    async def say(x):
        await live.put(output_transcription=NS(text=x, language_code=None)); await beat()
    truth, carry, turns = [], [], 2 + RND.randrange(6)
    if RND.random() < 0.6:
        await say("인사할게요."); await live.put(turn_complete=True); await beat(); truth.append(["호", "인사할게요."])
    for n in range(1, turns + 1):
        foreign = RND.random() < 0.4
        parts = [(" " if i else "") + f"말{n}" + "가나다라"[i] for i in range(1 + RND.randrange(4))]
        if foreign:
            parts[RND.randrange(len(parts))] = " " + THAI.split()[0]; KIND[n] = RND.choice(["ok", "ok", "ok", "none", "err"])
        reply = [(" " if i else "") + f"답{n}" + "가나다"[i] for i in range(1 + RND.randrange(3))] if RND.random() < 0.85 else []
        raw = re.sub(r"\s+", " ", "".join(parts)).strip()
        truth.append(["나", raw if not foreign else f"고침{n}." if KIND[n] == "ok" else raw.replace(THAI.split()[0], "[잘 안 들림]")])
        await press({"type": "activity_start"})
        for f in carry:                               # 앞 차례의 나머지 글과 끊김이 다시 누른 뒤에야 온다
            await f()
        carry = []
        await asyncio.sleep(0.055)                    # 이 뒤에 오는 글은 이 차례의 것
        await press({"bytes": b"\x10\x20" * ((9000 + n * 100) // 2)})
        u = RND.randrange(len(parts) + 1) if RND.random() < 0.3 else 0
        for x in parts[:u]:
            await hear(x)
        await press({"type": "activity_end"})
        cross = n < turns and RND.random() < 0.25
        lim = u + RND.randrange(len(parts) - u + 1) if cross else len(parts)
        if RND.random() < 0.6:
            while u < lim:
                await hear(parts[u]); u += 1
        cut = bool(reply) and n < turns and RND.random() < 0.3
        for x in reply:
            await say(x)
            if u < lim and RND.random() < 0.6:
                await hear(parts[u]); u += 1
        while u < lim:
            await hear(parts[u]); u += 1
        if reply:
            truth.append(["호", "".join(reply)])

        async def rest(left=parts[u:]):
            for x in left:
                await hear(x)

        async def end(cut=cut):
            if cut:
                await live.put(interrupted=True); await beat()
            await live.put(turn_complete=True); await beat()
        carry.append(rest)
        if cut and RND.random() < 0.6:
            carry.append(end)
        else:
            await end()
    await asyncio.sleep(0.12); await press({"type": "end_session"})
    for _ in range(400):
        await asyncio.sleep(0.01)
        if any(x["type"] == "final_score" for x in ws.out):
            break
    await ws.inq.put({"type": "websocket.disconnect", "code": 1000}); await asyncio.wait_for(task, 5)
    full = SEEN[-1].split("[대화 기록(전체)")[1].split("\n", 1)[1].split("[새로 늘어난")[0] if SEEN else ""
    got = [["나" if x.startswith("학습자") else "호", x.split(": ", 1)[1]] for x in full.splitlines() if ": " in x]
    fresh = collections.Counter(w for p in SEEN for x in p.split("[새로 늘어난 부분")[1].split("[상호작용 대화 능력 요소]")[0].splitlines()
                                if x.startswith("학습자") for w in re.findall(r"(?:말|고침)\d+[가-힣.]", x))
    return truth, got, fresh


def flat(ls):
    o = []
    for who, t in ls:
        t = re.sub(r"\s+", " ", t).strip()
        if o and o[-1][0] == who:
            o[-1][1] += " " + t
        elif t:
            o.append([who, t])
    return " / ".join(a + ":" + re.sub(r"(\[잘 안 들림\] ?)+", "[잘 안 들림] ", b).strip() for a, b in o)


async def sim_all(n):
    wrong, twice, never = [], [], 0
    for seed in range(1, n + 1):
        truth, got, fresh = await sim_one(seed)
        if flat(truth) != flat(got):
            wrong.append((seed, flat(truth), flat(got)))
        said = [w for who, t in truth if who == "나" for w in re.findall(r"(?:말|고침)\d+[가-힣.]", t)]
        twice += [(seed, w) for w in said if fresh[w] > 1]
        never += any(not any(k.startswith(re.match(r"\D+\d+", w)[0]) or k.startswith("말" + re.search(r"\d+", w)[0]) for k in fresh) for w in said)
    return wrong, twice, never

main._gen_json, main._live_connect, main._hear_stt, main._hear_llm = sim_model, sim_connect, sim_stt, sim_llm
main.client, main._pcm_quiet, main.TURN_CROSS_S = None, lambda p: False, 0.05
wrong, twice, never = asyncio.run(sim_all(80))
ok("지어낸 대화 80편 — 대화록이 있었던 그대로다(차례·순서·고친 글)", not wrong, wrong[:1])
ok("학습자의 말을 두 번 세지 않는다", not twice, twice[:3])
ok("한 번도 세지 않고 지나가는 말이 없다", never == 0, never)

main._live_connect, main._hear_stt, main._hear_llm = real_connect, real_stt, real_llm
srv.shutdown()
os.chdir(ROOT)
shutil.rmtree(TMP, ignore_errors=True)
print("\n" + ("💥 " + str(bad) + "건 실패" if bad else "✅ 모두 통과 — 다른 나라 글자로 적혀도 한국어로 돌아온다"))
raise SystemExit(1 if bad else 0)
