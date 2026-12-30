# -*- coding: utf-8 -*-
"""livetest.py — 진짜 서버를 띄워 처음부터 끝까지 돌려 본다 (v170부터)

  python3 livetest.py

★ 다른 검사는 main.py 에서 함수를 떼어 와 돌린다. 여기서는 **서버를 통째로** 띄운다.
  계획 만들기 → 요소 배우기 24판 → 음성 대화(/ws/live)에 가짜 상대를 붙여 도움말·길이 감시·분석이
  처리기 안에서 실제로 엮여 도는지 본다. (이름 하나가 빠져 조용히 죽던 v124 사고를 막는다)
★ **밖으로 아무것도 나가지 않는다.** 임시 폴더의 사본에서, 가짜 열쇠와 가짜 모델로 돈다. .env 는 읽지 않는다.
★ fastapi · google-genai 가 없으면 건너뛴다(pip install -r requirements.txt).
"""
import asyncio
import contextlib
import json
import os
import shutil
import sys
import tempfile
import time
from types import SimpleNamespace as NS

ROOT = os.path.dirname(os.path.abspath(__file__))
try:
    import fastapi            # noqa: F401
    import google.genai       # noqa: F401
    from fastapi.testclient import TestClient
except Exception as e:
    print(f"⏭ 건너뜀 — 서버 꾸러미가 없다 ({e})")
    raise SystemExit(0)

TMP = tempfile.mkdtemp(prefix="hoa_")
for f in ("main.py", "app.html"):
    shutil.copy(os.path.join(ROOT, f), TMP)
for d in ("idc_corpus", "templates"):
    shutil.copytree(os.path.join(ROOT, d), os.path.join(TMP, d))
shutil.copytree(os.path.join(ROOT, "static"), os.path.join(TMP, "static"))
for x in ("mp4", "jpg"):                              # 저자가 뺀 영상이 깃헙에 남아 있는 때를 흉내 낸다 (v171)
    shutil.copy(os.path.join(TMP, "static", "home_loop." + x), os.path.join(TMP, "static", "home_loop_nodeul." + x))
os.chdir(TMP)
sys.path.insert(0, TMP)
for k in list(os.environ):
    if any(x in k for x in ("GEMINI", "GOOGLE", "GDRIVE", "KEY", "TOKEN")):
        os.environ.pop(k, None)
os.environ["GEMINI_API_KEY"] = "dummy-not-a-key"
os.environ["FIRST_SPEAK_WAIT_S"] = "0.2"
import main                                          # noqa: E402

bad = 0


def ok(name, cond, extra=""):
    global bad
    print(("  ✅ " if cond else "  ❌ ") + name + ("" if cond else f"   {extra}"))
    if not cond:
        bad += 1


SHOT = "저기요, 실례합니다. 어, 그게 무슨 뜻이야? 좀 쉬운 말로 해 줄래?"      # 화면에 실제로 나왔던 말
LONG = "네, 있습니다. 여기서 나가세요. 왼쪽으로 쭉 가세요. 큰길이 나와요. 거기서 건너세요. 바로 보입니다."
prompts, sent, LINES = [], [], []


async def fake_model(prompt, timeout_s=0, temperature=0):
    prompts.append(prompt)
    if "모델 대화문** 10~14줄" in prompt:            # 계획 — 모델이 옛 버릇대로 「실례해요」를 낸다
        ex = lambda t, c="": {"text": t, "cue": c, "follow": "", "idc": "move"}
        return {"topic_ko": "길 묻기", "goal_ko": "지하철역 찾기", "place_ko": "가게", "user_role": "손님", "ai_role": "아르바이트생",
                "stages": [{"name": n, "native": "x", "desc": "d", "expressions": [ex(t, c)]} for n, t, c in
                           (("인사", "저기요, 실례해요.", ""), ("용건", "지하철역이 어디에 있어요?", "무엇을 도와드릴까요?"), ("마무리", "감사합니다.", "네."))],
                "script": [{"speaker": s, "text": t, "native": "x", "stage": g} for s, t, g in
                           (("user", "저기요, 실례해요.", 0), ("ai", "네, 무엇을 도와드릴까요?", 0), ("user", "지하철역이 어디에 있어요?", 1),
                            ("ai", "저쪽이에요.", 1), ("user", "감사합니다.", 2), ("ai", "안녕히 가세요.", 2))]}
    if '"hint":"","tr":"","el":""' in prompt:         # 도움말 — 처음에는 늘 탈이 있는 말을 낸다
        if "방금 낸 제안은 쓸 수 없다" in prompt:
            return {"hint": "안녕하세요. 지하철역이 어디에 있어요?", "tr": "Hello. Where is the station?", "el": ""}
        return {"hint": SHOT, "tr": "x", "el": "qAskEasy"}
    if '"intervene":""' in prompt:                    # 분석
        return {"done": [0], "idc": [], "quest": [], "abc": "A", "chains": {}, "intervene": ""}
    return {}


class FakeLive:
    """제미나이 라이브 자리에 앉는 가짜 상대. 학습자가 말을 마치면 정해 둔 말을 한다."""

    def __init__(self):
        self.q, self.turn = asyncio.Queue(), 0

    async def send(self, input=None, end_of_turn=False):
        sent.append((input, end_of_turn))
        if end_of_turn:
            await self.say("어서 오십시오. 무엇을 도와드릴까요?")

    async def send_realtime_input(self, **kw):
        if "activity_end" in kw and LINES:                # ⑤ 높임법 넛지 — 정해 둔 말(뒤 조각은 호아랑의 첫 소리보다 늦게 온다)
            head, tail, reply = LINES.pop(0)
            await self.put(input_transcription=NS(text=head, language_code="ko-KR"))
            await self.put(output_transcription=NS(text=reply, language_code=None))
            if tail:
                await self.put(input_transcription=NS(text=tail, language_code="ko-KR"))
            await self.put(turn_complete=True)
        elif "activity_end" in kw:
            self.turn += 1
            await self.put(input_transcription=NS(text="지하철역이 어디에 있어요?", language_code="ko-KR"))
            await self.say(LONG if self.turn == 1 else "네, 맞아요. 오 분쯤 걸려요.")

    async def put(self, **kw):
        base = dict(model_turn=None, input_transcription=None, output_transcription=None, interrupted=False, turn_complete=False)
        base.update(kw)
        await self.q.put(NS(server_content=NS(**base)))

    async def say(self, t):
        await self.put(output_transcription=NS(text=t, language_code=None))
        await self.put(turn_complete=True)

    async def receive(self):
        while True:
            r = await self.q.get()
            yield r
            if r.server_content.turn_complete:
                return


@contextlib.asynccontextmanager
async def fake_connect(*a, **k):
    yield FakeLive()


main._gen_json = fake_model
main._live_connect = fake_connect
c = TestClient(main.app)

print("\n── ① 서버가 뜨고 화면·판 번호가 맞는다")
v = c.get("/version").json()
ok(f"서버와 화면의 판이 같다 ({v.get('server')})", v.get("match") is True, v)
ok("첫 화면이 나온다", c.get("/").status_code == 200 and len(c.get("/").content) > 500000)

print("\n── ② 주제 대화 계획")
r = c.post("/roleplay-setup", json={"goal": "Find the subway station", "place": "가게", "lang": "en", "style": "auto", "d": 30, "p": 50}).json()
pl = r["plan"]
ok("모델이 「실례해요」를 내도 「실례합니다」로 나간다", pl["script"][0]["text"] == "저기요, 실례합니다." and pl["stages"][0]["expressions"][0]["text"] == "저기요, 실례합니다.", pl["script"][0])
ok("굳은 표현 때문에 말투 손질을 부르지 않는다", not any("고쳐야 할 줄" in p for p in prompts))

print("\n── ③ 요소 배우기 (모델 호출 0회)")
n0, wrong = len(prompts), []
for el in main.IDC_LESSON_KEYS:
    for tier in ("formal", "polite", "banmal"):
        l = c.post("/idc-lesson", json={"el": el, "lang": "ko", "tier": tier, "seen": []}).json()
        q = l["quiz"]
        if el != "stage" and not (q["ctx"][0] <= l["mark"] <= q["ctx"][1] and q["ev"] and q[q["ans"]] and "no1" not in q):
            wrong.append(l["id"])
        d = c.post("/idc-drill", json={"el": el, "lang": "ko", "tier": tier, "id": l["id"], "script": l["script"], "place": l["place"]}).json()
        if not d.get("drills"):
            wrong.append(l["id"] + " 연습")
ok("여덟 요소 × 세 말투 24판 — 앞뒤 대화·근거·정답·연습이 다 온다(틀린 까닭은 안 내보낸다)", not wrong, wrong)
ok("모델을 부르지 않는다", len(prompts) == n0)

print("\n── ④ 음성 대화 처리기 — 가짜 상대와 두 차례")
got = []
with c.websocket_connect(f"/ws/live?d=30&p=50&lang=en&name=%EB%B0%94%ED%8A%B8&scaf=2&rp={r['id']}") as ws:
    def until(kind, n=80):
        for _ in range(n):
            m = json.loads(ws.receive_text())
            got.append(m)
            if m.get("type") == kind:
                return m
        return {}

    until("turn_complete")
    h1 = until("hint")
    ws.send_text(json.dumps({"type": "hint_request", "lang": "en"}))
    h2 = until("hint")
    ws.send_text(json.dumps({"type": "activity_start"}))
    ws.send_text(json.dumps({"type": "activity_end"}))
    until("turn_complete")
    time.sleep(0.5)
    ws.send_text(json.dumps({"type": "ping", "t": 1}))
    until("pong")
ok("호아랑의 차례가 끝나면 도움말이 미리 온다 — 탈이 있던 말은 걸러졌다", h1.get("items") == ["안녕하세요. 지하철역이 어디에 있어요?"] and h1.get("ready") is True, h1)
ok("누르면 기다림 없이 같은 것이 나온다", h2.get("items") == h1.get("items"))
nudge = [x for x, e in sent if x and "문장이었다" in x and e is False]
v = c.get("/version").json()
ok("여섯 문장을 말하자 「최대 4문장」이라고 조용히 일렀다", len(nudge) == 1 and v["turnlen"]["over"] == 1, v["turnlen"])
ok("도움말이 한 번도 터지지 않았다", v["hint"]["fail"] == 0 and v["hint"]["redo"] >= 1, v["hint"])

print("\n── ⑤ 높임법 넛지 — 세 말투가 같은 규칙인가 (서버의 음성 처리기를 그대로 지나간다)")


def talk(d, p, lines, scaf=2):
    LINES[:] = lines
    out = []
    with c.websocket_connect(f"/ws/live?d={d}&p={p}&lang=en&name=%EB%B0%94%ED%8A%B8&scaf={scaf}") as ws:
        def until(kind, n=80):
            for _ in range(n):
                m = json.loads(ws.receive_text()); out.append(m)
                if m.get("type") == kind:
                    return
        until("turn_complete")
        for _ in lines:
            ws.send_text(json.dumps({"type": "activity_start"})); ws.send_text(json.dumps({"type": "activity_end"}))
            until("turn_complete"); time.sleep(0.15); ws.send_text(json.dumps({"type": "ping", "t": 1})); until("pong")
    LINES.clear()
    return [m["want"] for m in out if m.get("type") == "style_slip"]


OKAY = "네, 그렇군요."
ok("반말 자리(친한 사이): 해요체·합쇼체면 울리고 반말이면 안 울린다", talk(75, 50, [("저는 학생이에요.", "", OKAY)]) == ["banmal"] and talk(75, 50, [("저는 학생입니다.", "", OKAY)]) == ["banmal"] and talk(75, 50, [("나는 학생이야.", "", OKAY)]) == [])
ok("해요체 자리(적당한 사이): 반말·합쇼체면 울리고 해요체면 안 울린다", talk(50, 50, [("나는 학생이야.", "", OKAY)]) == ["polite"] and talk(50, 50, [("어제 영화를 봤습니다.", "", OKAY)]) == ["polite"] and talk(50, 50, [("저는 학생이에요.", "", OKAY)]) == [])
ok("합쇼체 자리(낯선 사이): 반말·해요체면 울리고 합쇼체면 안 울린다", talk(10, 50, [("나는 학생이야.", "", OKAY)]) == ["formal"] and talk(10, 50, [("한국어를 배워요.", "", OKAY)]) == ["formal"] and talk(10, 50, [("한국어를 배웁니다.", "", OKAY)]) == [])
ok("받아쓰기의 끝 조각 「요」가 늦게 와도 잘못 울리지 않는다", talk(50, 50, [("어제 친구를 만났어", "요.", OKAY)]) == [])
ok("호아랑이 말로 짚으면 화면도 같이 알린다", talk(75, 50, [("한국어.", "", "우리 지금 반말로 말하기로 했지? 다시 말해 볼래?")]) == ["banmal"])
ok("첫인사에 「반말」이 나오거나 맞게 말했으면 울리지 않는다", talk(75, 50, [("응, 좋아.", "", "그치? 우리 반말하니까 편하다!")]) == [] and talk(75, 50, [("", "", "안녕! 우리 반말로 얘기하자!")]) == [])
ok("다음 차례에 또 어겨도 바로는 안 울린다(사이를 둔다)", talk(75, 50, [("저는 학생이에요.", "", OKAY), ("네, 좋아요.", "", OKAY)]) == ["banmal"])
ok("「호아랑 도움: 없음」이면 울리지 않는다", talk(75, 50, [("저는 학생이에요.", "", OKAY)], scaf=0) == [])
sl = c.get("/version").json()["slip"]
ok("/version 에서 셀 수 있다", sl["slip"] >= 8 and sl["sent"] >= 8 and sl["ai"] >= 1, sl)

print("\n── ⑥ 첫 화면 영상")
lp = c.get("/home-loops").json()["loops"]
vr = [c.get(x["mp4"] + "?v=170", headers={"Range": "bytes=0-99"}) for x in lp]
ok(f"영상 {len(lp)}편을 조각으로도 내준다(아이폰은 조각으로만 받는다) · 한 달 동안 기기에 남긴다",
   len(lp) >= 2 and all(x.status_code == 206 and len(x.content) == 100 and x.headers["content-type"] == "video/mp4" and "max-age=2592000" in x.headers.get("cache-control", "") for x in vr) and all(x["jpg"] for x in lp),
   [(x.status_code, dict(x.headers)) for x in vr][:1])
ok("저자가 뺀 노들섬 영상은 깃헙에 파일이 남아 있어도 내보내지 않는다", os.path.exists("static/home_loop_nodeul.mp4") and not any("nodeul" in x["mp4"] for x in lp), lp)
ok("다른 파일의 캐시는 건드리지 않는다", "max-age" not in c.get("/static/manifest.json").headers.get("cache-control", ""))

import re                                             # noqa: E402
mun = sorted(set(re.findall(r'/static/munyang/[\w.]+\?v=\d+', c.get("/").text)))
res = [c.get(u) for u in mun]
ok("단추의 전통 문양 다섯을 서버가 그림으로 내준다", len(mun) == 5 and all(x.status_code == 200 and x.headers["content-type"] == "image/webp" for x in res)
   and "제1유형" in c.get("/static/munyang/SOURCE.txt").content.decode("utf-8"), [(u, x.status_code, x.headers.get("content-type")) for u, x in zip(mun, res)])

print("\n── ⑦ 화면이 부르는 파일이 서버에 다 있는가 (/version 의 files)")
f0 = c.get("/version").json()["files"]
ok(f"{f0.get('want')}개가 모두 있다", f0.get("want", 0) >= 30 and f0.get("missing") == [], f0)
assert not os.path.islink("static") and os.path.realpath(".").startswith(os.path.realpath(TMP))      # 임시 폴더의 사본에서만 지운다
os.remove("static/bgm_danhwa.mp3")                    # 깃헙에서 노래를 지웠는데 화면의 목록에는 남은 때
f1 = c.get("/version").json()["files"]
ok("없는 파일은 이름을 대 준다", f1.get("missing") == ["static/bgm_danhwa.mp3"], f1)

os.chdir(ROOT)
shutil.rmtree(TMP, ignore_errors=True)
print("\n" + ("💥 " + str(bad) + "건 실패" if bad else "✅ 모두 통과 — 서버가 처음부터 끝까지 돈다"))
raise SystemExit(1 if bad else 0)
