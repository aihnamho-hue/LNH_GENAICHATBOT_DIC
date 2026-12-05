# -*- coding: utf-8 -*-
"""v168test.py — /translate 가 총평·판정 근거(feedback)와 여러 줄(lines)을 옮긴다 (v168)

★ 무엇을 지키나
  ① who="feedback": 선생님이 학습자에게 쓴 피드백이라고 알린다. 따옴표 안의 한국어(학습자가 한 말·
     연습할 표현)는 옮기지 말라고 이른다. 총평의 문단(줄바꿈)을 살린다. 1200자까지 받는다.
  ② lines=[…]: 여러 줄을 한 번의 호출로. 순서·개수를 지킨다. 이미 옮긴 줄은 다시 묻지 않는다.
     개수가 어긋나면 빈칸으로(화면은 한국어를 둔다). 열두 줄까지.
  ③ 예전 길(호아랑 말풍선·도움말)은 그대로다 — 600자, 따옴표 규칙 없음, 열쇠 (lang, text).
"""
import ast
import asyncio
import re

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


ns = {"re": re, "Request": object}
exec(grab("_clean_str", "LANG_NAMES", "_TR_CACHE", "_TR_CACHE_MAX", "_tr_head", "_TR_QUOTE_RULE",
          "_tr_prompt", "_tr_lines_prompt", "_clean_keep_nl", "_tr_cache_put", "_translate_lines",
          "translate_line"), ns)

calls = []
REPLY = [None]


async def fake_gen(prompt, timeout_s=0, temperature=0):
    calls.append((prompt, timeout_s))
    r = REPLY[0]
    return r(prompt) if callable(r) else r


class Req:
    def __init__(self, body):
        self.body = body

    async def json(self):
        return self.body


ns["_gen_json"] = fake_gen
go = lambda body: asyncio.run(ns["translate_line"](Req(body)))

print("\n── ① 총평(feedback) 한 덩어리")
REV = "“같이 가자!”라고   먼저 말을 걸어서 좋았어요.\n\n\n다음에는 끝인사도 해 보세요.  잘했어요!"
REPLY[0] = {"tr": "You started first by saying “같이 가자!”. Nice!\n\nNext time, try saying goodbye too. Well done!"}
r = go({"text": REV, "lang": "en", "who": "feedback"})
p, to = calls[-1]
ok("선생님이 학습자에게 쓴 피드백이라고 알린다", "선생님이 대화 연습을 마친 학습자에게 써 준 피드백" in p)
ok("따옴표 안의 한국어는 옮기지 말라고 이른다", "따옴표" in p and "한국어 그대로 둬라" in p)
ok("보낼 때 문단을 살린다(빈 줄 셋 → 둘, 겹친 띄어쓰기는 하나로)",
   "“같이 가자!”라고 먼저 말을 걸어서 좋았어요.\n\n다음에는 끝인사도 해 보세요. 잘했어요!" in p, p[-160:])
ok("받은 번역의 문단도 살린다", r["ok"] and "\n\n" in r["tr"], r)
ok("총평은 조금 넉넉히 기다린다(15초)", to == 15.0, to)
ok("따로 재워 둔다 (lang, text, 'feedback')",
   ("en", "“같이 가자!”라고 먼저 말을 걸어서 좋았어요.\n\n다음에는 끝인사도 해 보세요. 잘했어요!", "feedback") in ns["_TR_CACHE"])
n0 = len(calls)
r2 = go({"text": REV, "lang": "en", "who": "feedback"})
ok("같은 총평은 다시 부르지 않는다", r2.get("cached") and len(calls) == n0)
REPLY[0] = {"tr": "x"}
go({"text": "가" * 3000, "lang": "en", "who": "feedback"})
ok("총평은 1200자까지 받는다", "가" * 1200 in calls[-1][0] and "가" * 1201 not in calls[-1][0])

print("\n── ② 여러 줄(lines)")
calls.clear()
WHY = ["끝인사까지 해 보세요", "“너는 어때?”처럼 되물었어요", "이번에는 쓸 일이 없었어요"]
REPLY[0] = lambda prompt: {"trs": ["Try to say goodbye too", "You asked back like “너는 어때?”", "No chance this time"]}
r = go({"lines": WHY, "lang": "en", "who": "feedback"})
p, to = calls[-1]
ok("한 번의 호출로", len(calls) == 1)
ok("세 줄에 번호를 달아 보낸다", "1. 끝인사까지 해 보세요" in p and "3. 이번에는 쓸 일이 없었어요" in p)
ok("순서·개수를 지키라고 이른다(정확히 3개)", "정확히 3개" in p and '{"trs"' in p)
ok("피드백 규칙(따옴표)이 여러 줄에도 붙는다", "따옴표" in p)
ok("순서대로 돌려준다", r == {"ok": True, "trs": ["Try to say goodbye too", "You asked back like “너는 어때?”", "No chance this time"]}, r)
calls.clear()
REPLY[0] = lambda prompt: {"trs": ["Nice listening"]}
r = go({"lines": [WHY[0], "잘 들었어요", WHY[2]], "lang": "en", "who": "feedback"})
ok("이미 옮긴 줄은 다시 묻지 않는다 — 새 줄 하나만 보낸다",
   len(calls) == 1 and "1. 잘 들었어요" in calls[-1][0] and "끝인사까지" not in calls[-1][0], calls[-1][0][-120:] if calls else "")
ok("옛 줄과 새 줄을 섞어 순서대로", r["trs"] == ["Try to say goodbye too", "Nice listening", "No chance this time"], r)
calls.clear()
REPLY[0] = lambda prompt: {"trs": ["only one"]}
r = go({"lines": ["가나다", "라마바"], "lang": "en", "who": "feedback"})
ok("개수가 어긋나면 빈칸 — 화면은 한국어를 둔다", r == {"ok": False, "trs": ["", ""]}, r)
calls.clear()
REPLY[0] = lambda prompt: {"trs": ["A"]}
r = go({"lines": ["같은 줄", "같은 줄"], "lang": "en", "who": "feedback"})
ok("같은 줄이 둘이면 한 번만 묻고 둘 다 채운다", len(calls) == 1 and r["trs"] == ["A", "A"], (len(calls), r))
calls.clear()
r = go({"lines": ["가"] * 20, "lang": "en", "who": "feedback"})
ok("열두 줄까지만", len(r["trs"]) == 12, len(r["trs"]))
calls.clear()
r = go({"lines": WHY, "lang": "ko", "who": "feedback"})
ok("한국어 화면이면 부르지 않는다", r["ok"] is False and not calls)
r = go({"lines": "문자열", "lang": "en", "who": "feedback"})
ok("lines 가 목록이 아니면 예전 한 줄 길로(빈 글 → ok=false)", r == {"ok": False, "tr": ""}, r)

print("\n── ③ 예전 길은 그대로")
calls.clear()
REPLY[0] = {"tr": "Hi"}
r = go({"text": "안녕하세요 반가워요", "lang": "en"})
p, to = calls[-1]
ok("호아랑 말풍선은 예전 문구", "챗봇 「호아랑」이 한 말" in p and "따옴표" not in p and to == 10.0)
ok("열쇠도 예전 그대로 (lang, text)", ("en", "안녕하세요 반가워요") in ns["_TR_CACHE"])
REPLY[0] = {"tr": "x"}
go({"text": "가" * 2000, "lang": "en"})
ok("말풍선은 600자까지", "가" * 600 in calls[-1][0] and "가" * 601 not in calls[-1][0])
r = go({"text": "몰라요", "lang": "en", "who": "누구"})
ok("모르는 who 는 말풍선으로", "챗봇 「호아랑」이 한 말" in calls[-1][0])

m = re.search(r'^APP_VERSION = "v(\d+)"$', SRC, re.M)
ok("서버 버전 v168 이상", bool(m) and int(m.group(1)) >= 168)
print("\n" + ("💥 " + str(bad) + "건 실패" if bad else "✅ 모두 통과"))
raise SystemExit(1 if bad else 0)
