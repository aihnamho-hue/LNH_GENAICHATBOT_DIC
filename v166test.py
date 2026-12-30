# -*- coding: utf-8 -*-
"""v166test.py — 도움말: 다시 누르면 새 제안 · 번역 언어는 지금 화면 언어 (v166)

★ 무엇을 지키나
  ① 도움말 번역은 **지금** 화면 언어로 만든다. 한국어 화면으로 시작해 영어로 바꾸면
     다음 도움말부터 영어 번역이 붙는다(v165는 끝까지 비어 있었다). 번역 언어(trLang)를 함께 보낸다.
  ② 다시 누르면(again) 재워 둔 것을 돌려주지 않고 새로 만든다.
     이 차례에 이미 보여 준 제안을 프롬프트에 넣어 피하게 하고, 조금 더 다르게(온도 0.95) 만든다.
     차례가 바뀌면 「이미 보여 준 것」은 비운다.
  ③ 만드는 중에 다시 눌리면 버리지 않고, 끝나자마자 하나 더 만든다.
  ④ /translate 가 「학습자가 할 말」(who=learner)을 따로 옮긴다. 호아랑 말풍선 번역과 섞이지 않는다.

send_hints 는 웹소켓 처리기 안에 있는 함수다. 소스에서 그 함수만 떼어 내어,
바깥 이름(대화 기록·상태·모델 호출)을 흉내 낸 이름공간에서 실제로 돌린다.
"""
import ast
import asyncio
import json
import re
import time

SRC = open("main.py", encoding="utf-8").read()
TREE = ast.parse(SRC)
bad = 0


def ok(name, cond, extra=""):
    global bad
    print(("  ✅ " if cond else "  ❌ ") + name + ("" if cond else f"   {extra}"))
    if not cond:
        bad += 1


def grab(*names):
    out = []
    for node in TREE.body:
        nm = None
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
            nm = node.name
        elif isinstance(node, (ast.Assign, ast.AnnAssign)):
            t = node.targets[0] if isinstance(node, ast.Assign) else node.target
            nm = getattr(t, "id", None)
        if nm in names:
            out.append(ast.get_source_segment(SRC, node))
    return "\n\n".join(out)


def nested(name):
    """처리기 안쪽에 들어 있는 함수의 소스를 꺼낸다.
    프롬프트 문자열 안에 0칸에서 시작하는 줄이 있어 들여쓰기를 걷을 수 없으므로
    「if True:」 아래에 그대로 앉힌다(블록은 새 스코프를 만들지 않는다)."""
    for node in ast.walk(TREE):
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)) and node.name == name:
            seg = ast.get_source_segment(SRC, node, padded=True)
            return "if True:\n" + seg if seg[:1] == " " else seg
    raise SystemExit(f"{name} 를 찾지 못했다")


base = {"re": re, "Request": object}
exec(grab("_clean_str", "_clamp_int", "_hint_trim", "LANG_NAMES", "_DEAD_END", "_is_dead_end", "_hint_pick",
          # v170 — 굳은 표현 · 제안의 탈 찾기 · 연습 표현 고르기
          "IDIOM_RULE", "_IDIOM_END", "_IDIOM_FIX", "_FORMULA", "_fix_idiom", "_ONE_WORD", "_last_sent", "_is_formula",
          "_speech_level", "_ASK_BACK", "_HELLO", "_ASK_QID", "_hint_flaw", "_best_practiced", "_HINT_PAUSE",
          "_TR_CACHE", "_TR_CACHE_MAX", "_tr_head", "_TR_QUOTE_RULE", "_tr_prompt", "_tr_lines_prompt",
          "_clean_keep_nl", "_tr_cache_put", "_translate_lines", "translate_line"), base)

# ════════════════════════════════════════════════════════════
# send_hints 를 실제로 돌릴 무대
TURN = [3]
GEN = []          # (prompt, temperature)
SENT = []         # 화면으로 보낸 것
REPLY = [{"hint": "그냥 좀 짜증 나서 그랬어. 그리고 호아랑은 오늘 뭐 해?",
          "tr": "I was just a bit annoyed. And what are you doing today, Hoarang?"}]


async def fake_gen(prompt, timeout_s=0, temperature=0):
    GEN.append((prompt, temperature))
    r = REPLY[0]
    if len(REPLY) > 1:
        REPLY.pop(0)
    return dict(r)


class WS:
    async def send_text(self, s):
        SENT.append(json.loads(s))


ns = dict(base)
ns.update({
    "asyncio": asyncio, "json": json, "time": time,
    "_gen_json": fake_gen, "websocket": WS(),
    "_user_turns": lambda: TURN[0],
    "rp_plan": None, "rp_progress": {"done": set()},
    "convo": [{"role": "user", "text": "Fuck you."},
              {"role": "ai", "text": "헐! 진짜? 왜? 무슨 일 있어?"}],
    "user_name": "남호", "want_level": "banmal",   # v170 — 말투는 한 곳(want_level)에서 정한다
    "LV_KO": {"banmal": "반말을 쓴다", "polite": "해요체를 쓴다", "formal": "합쇼체를 쓴다"},
    "_speech_of": lambda d, p: "polite", "d": 50, "p": 50,
    "scaf_level": 0, "QUEST_LLM": [], "_fit_intervention": lambda: None, "FOCUS_EG": {},
    "_fit_list": lambda: [], "_lost_signs": lambda t: False, "_hard_words": lambda t: False,   # v170
    "LV_CAP": "중급(3급 이하)",
    "IDC_TRAINABLE": [{"key": "turn", "name": "차례 관리", "sub": "되묻기"}],
    "IDC_LEVEL_MODEL": 3, "IDC_LEVEL_SOLO": 1,
    "idc_state": {"levels": {}, "counts": {}, "hint_focus": None},
    "hint_state": {"running": False},
    "hint_lang": {"code": ""},                       # 한국어 화면으로 접속했다
    "hint_seen": {"turn": -9, "items": []},
    "hint_cache": {"items": [], "tr": [], "tr_lang": "", "qid": "", "stage": "", "turn": -9, "at": 0.0},
    "_hint_dx": {"ok": 0, "fail": 0, "empty": 0, "last": ""},
})
exec(nested("send_hints"), ns)
send_hints = ns["send_hints"]


async def run(coro, settle=0.05):
    await coro
    await asyncio.sleep(settle)       # 뒤따라 만든 것(queued)이 끝나기를 기다린다


print("\n── ① 번역 언어는 지금 화면 언어")
asyncio.run(run(send_hints(prefetch=True)))
p, temp = GEN[-1]
ok("한국어 화면으로 시작 → 번역을 비우라고 한다", "- tr: 빈 문자열로 둔다." in p)
ok("→ 번역 없이 보낸다(trLang 도 빈 값)", SENT[-1]["tr"] == [""] and SENT[-1]["trLang"] == "", SENT[-1])
ok("미리 만든 것은 again 이 아니다", SENT[-1]["ready"] is True and SENT[-1]["again"] is False)

ns["hint_lang"]["code"] = "en"                      # 대화 도중 🌐로 영어로 바꿨다
TURN[0] = 4
asyncio.run(run(send_hints(prefetch=True)))
p, temp = GEN[-1]
ok("영어로 바꾼 뒤에는 영어 번역을 달라고 한다", "- tr: 그 제안의 영어 번역." in p, p[-400:])
ok("→ 번역과 그 언어(en)를 함께 보낸다", SENT[-1]["tr"] == ["I was just a bit annoyed. And what are you doing today, Hoarang?"]
   and SENT[-1]["trLang"] == "en", SENT[-1])
ok("재워 둔 것에도 언어를 적는다", ns["hint_cache"]["tr_lang"] == "en")

print("\n── ② 다시 누르면 — 이미 보여 준 것과 다른 제안")
REPLY[:] = [{"hint": "별일 아니야. 너는 오늘 기분 어때?", "tr": "It's nothing. How are you feeling today?"}]
asyncio.run(run(send_hints(again=True)))
p, temp = GEN[-1]
ok("이미 보여 준 제안을 프롬프트에 넣는다", "이미 보여 준 제안:" in p and "- 그냥 좀 짜증 나서 그랬어. 그리고 호아랑은 오늘 뭐 해?" in p, p[:300])
ok("다른 제안을 내라고 한다(낱말 몇 개만 바꾼 것은 안 됨)", "**다른** 제안을 하나 내라" in p and "낱말 몇 개만 바꾼 것은 안 된다" in p)
ok("조금 더 다르게 — 온도 0.95", temp == 0.95, temp)
ok("again 이라고 표시해 보낸다", SENT[-1]["again"] is True and SENT[-1]["ready"] is False)
ok("새 제안이 나갔다", SENT[-1]["items"] == ["별일 아니야. 너는 오늘 기분 어때?"])
REPLY[:] = [{"hint": "음, 그냥 피곤했어. 호아랑은 주말에 뭐 할 거야?", "tr": "Hmm, I was just tired."}]
asyncio.run(run(send_hints(again=True)))
p, _ = GEN[-1]
ok("한 번 더 누르면 앞의 두 제안을 모두 피한다", "- 그냥 좀 짜증 나서 그랬어." in p and "- 별일 아니야. 너는 오늘 기분 어때?" in p)

asyncio.run(run(send_hints(prefetch=True)))      # 같은 차례에 미리 만든 것(보통 길)
p, temp = GEN[-1]
ok("보통으로 만들 때는 피하라는 말이 없다", "이미 보여 준 제안" not in p and temp == 0.7, temp)

TURN[0] = 5                                        # 새 차례
REPLY[:] = [{"hint": "아, 그렇구나. 그럼 내일은 뭐 해?", "tr": "Oh, I see. Then what are you doing tomorrow?"}]
asyncio.run(run(send_hints(again=True)))
p, _ = GEN[-1]
ok("차례가 바뀌면 지난 차례의 제안은 잊는다", "이미 보여 준 제안" not in p and ns["hint_seen"]["turn"] == 5
   and ns["hint_seen"]["items"] == ["아, 그렇구나. 그럼 내일은 뭐 해?"], ns["hint_seen"])

print("\n── ③ 만드는 중에 다시 눌리면 — 끝나자마자 하나 더")
n0 = len(GEN)
REPLY[:] = [{"hint": "첫째 것이야. 너는 어때?", "tr": "first"}, {"hint": "둘째 것이야. 그럼 같이 할래?", "tr": "second"}]
ns["hint_state"]["queued"] = True                 # 처리기가 「만드는 중」에 again 을 받아 세워 둔 깃발
asyncio.run(run(send_hints(prefetch=True), settle=0.1))
ok("두 번 만들었다", len(GEN) - n0 == 2, len(GEN) - n0)
ok("뒤의 것은 again — 앞의 것을 피한다", "- 첫째 것이야. 너는 어때?" in GEN[-1][0] and GEN[-1][1] == 0.95)
ok("깃발은 한 번 쓰고 내린다", "queued" not in ns["hint_state"] and ns["hint_state"]["running"] is False)

print("\n── ③-2 처리기 (소스)")
h = SRC[SRC.index('elif event.get("type") == "ui_lang":'):SRC.index('elif event.get("type") == "text" and event.get("text"):')]
ok("대화 도중 화면 언어를 바꾸면 받아 둔다(ui_lang)", 'hint_lang["code"] = "" if _lg == "ko" else _lg' in h)
ok("도움말을 청할 때도 화면 언어를 받는다", h.count('hint_lang["code"] = "" if _lg == "ko" else _lg') == 2)
ok("모르는 언어 코드는 받지 않는다", h.count('if _lg == "ko" or _lg in LANG_NAMES:') == 2)
ok("again 이면 재워 둔 것을 돌려주지 않는다", 'if (not _again and _c["items"]' in h)
ok("again 이면 새로 만든다", "asyncio.create_task(send_hints(again=_again))" in h)
ok("만드는 중이면 깃발을 세운다(버리지 않는다)", 'elif _again:\n                                    hint_state["queued"] = True' in h)
ok("화면에 떠 있던 것도 「이미 보여 준 것」에 넣는다", 'hint_seen["items"].append(_shown)' in h)
ok("재워 둔 것을 보낼 때도 번역 언어를 싣는다", '"trLang": _c.get("tr_lang", "")' in h)
ok("접속할 때의 화면 언어로 시작한다", 'hint_lang = {"code": ui_lang if ui_lang in LANG_NAMES else ""}' in SRC)
_m = re.search(r'^APP_VERSION = "v(\d+)"$', SRC, re.M)
ok("서버 버전 v166 이상", bool(_m) and int(_m.group(1)) >= 166)

# ════════════════════════════════════════════════════════════
print("\n── ④ /translate — 학습자가 할 말(who=learner)")
calls = []


async def tr_gen(prompt, timeout_s=0, temperature=0):
    calls.append(prompt)
    return {"tr": "What are you doing today, Hoarang?"}


class Req:
    def __init__(self, body):
        self.body = body

    async def json(self):
        return self.body


base["_gen_json"] = tr_gen
tl = base["translate_line"]
go = lambda body: asyncio.run(tl(Req(body)))
r = go({"text": "호아랑은 오늘 뭐 해?", "lang": "en", "who": "learner"})
ok("학습자가 할 말로 옮긴다", r["ok"] and "학습자가 챗봇 「호아랑」에게 할 말" in calls[-1] and "「호아랑」은 말을 듣는 상대다" in calls[-1])
ok("따로 재워 둔다 (lang, text, who)", ("en", "호아랑은 오늘 뭐 해?", "learner") in base["_TR_CACHE"])
r = go({"text": "호아랑은 오늘 뭐 해?", "lang": "en"})
ok("같은 문장이라도 호아랑 말풍선 번역과는 섞지 않는다", len(calls) == 2 and "챗봇 「호아랑」이 한 말" in calls[-1])
ok("말풍선 쪽 열쇠는 예전 그대로 (lang, text)", ("en", "호아랑은 오늘 뭐 해?") in base["_TR_CACHE"])
r = go({"text": "호아랑은 오늘 뭐 해?", "lang": "en", "who": "learner"})
ok("학습자 쪽도 두 번째는 다시 부르지 않는다", r.get("cached") and len(calls) == 2)
r = go({"text": "다른 말", "lang": "en", "who": "누구?"})
ok("모르는 who 는 말풍선(ai)으로 본다", "챗봇 「호아랑」이 한 말" in calls[-1])

print("\n" + ("💥 " + str(bad) + "건 실패" if bad else "✅ 모두 통과"))
raise SystemExit(1 if bad else 0)
