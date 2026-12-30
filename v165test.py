# -*- coding: utf-8 -*-
"""v165test.py — 점수 환산 · 도움 표현 하나+번역 · 말풍선 번역 (v165)

★ 무엇을 지키나
  ① 점수: 판정(상·중·하)은 그대로, 환산만 잘함 100 · 보통 75 · 연습 50 의 평균.
     단절 수정·의사소통 전략은 기회가 없으면 '—'(na)로 두고 평균에서 뺀다.
     그 밖의 요소가 na 를 받으면 보통으로 읽는다.
  ② 도움말: 제안은 하나. 화면 언어 번역을 함께 받는다(한국어 화면이면 번역 없음).
  ③ /translate: 한국어 화면·모르는 언어는 부르지 않는다. 같은 문장은 한 번만 부른다.

main.py 를 통째로 들이지 않는다(FastAPI·구글 SDK가 없어도 돌게).
필요한 함수만 소스에서 잘라 내어 빈 이름공간에서 실행한다.
"""
import ast
import asyncio
import re
import sys

SRC = open("main.py", encoding="utf-8").read()
TREE = ast.parse(SRC)
bad = 0


def ok(name, cond, extra=""):
    global bad
    print(("  ✅ " if cond else "  ❌ ") + name + ("" if cond else f"   {extra}"))
    if not cond:
        bad += 1


def grab(*names):
    """이름이 같은 최상위 함수·대입문의 소스를 순서대로 모은다."""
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


ns = {"re": re, "Request": object}   # Request 는 꼬리표(타입 힌트)로만 쓰인다
exec(grab("_clean_str", "_IDIOM_END", "_IDIOM_FIX", "_fix_idiom", "_hint_trim", "LANG_NAMES",   # v170 — 굳은 표현 바로잡기가 끼었다
          "IDC_GRADE_PTS", "IDC_NA_OK", "IDC_SCORE_VER",
          "_idc_grade_of", "_idc_total", "_hint_pick",
          "_TR_CACHE", "_TR_CACHE_MAX", "_tr_head", "_TR_QUOTE_RULE", "_tr_prompt", "_tr_lines_prompt",
          "_clean_keep_nl", "_tr_cache_put", "_translate_lines", "translate_line"), ns)

# ════════════════════════════════════════════════════════════
print("\n── ① 점수 환산")
G, T = ns["_idc_grade_of"], ns["_idc_total"]
ok("환산표가 잘함 100 · 보통 75 · 연습 50", ns["IDC_GRADE_PTS"] == {"hi": 100, "mid": 75, "lo": 50},
   ns["IDC_GRADE_PTS"])
ok("점수 방식 번호가 2", ns["IDC_SCORE_VER"] == 2)
ok("na 를 받는 요소는 단절 수정·전략 둘뿐", tuple(ns["IDC_NA_OK"]) == ("repair", "strategy"))

KEYS = ["stage", "topic", "move", "turn", "repair", "strategy", "listen", "context"]


def items_of(grades):
    """grades: {key: grade} → run_idc_profile 이 만드는 꼴의 items"""
    out = []
    for k in KEYS:
        g = G(k, grades.get(k, "mid")) or "mid"
        out.append({"key": k, "grade": g, "scored": g != "na"})
    return out


ok("모두 보통 → 75점 (예전 50점)", T(items_of({})) == 75, T(items_of({})))
ok("모두 잘함 → 100점", T(items_of({k: "hi" for k in KEYS})) == 100)
ok("모두 연습 → 50점", T(items_of({k: "lo" for k in KEYS})) == 50)
ex = {"turn": "hi", "context": "hi"}                       # 보통 6 · 잘함 2
ok("보통 6 · 잘함 2 → 81점 (예전 62점)", T(items_of(ex)) == 81, T(items_of(ex)))
ex2 = dict(ex, repair="na", strategy="na")                 # 그중 둘은 기회 없음
ok("…그중 단절 수정·전략이 기회 없음 → 83점", T(items_of(ex2)) == 83, T(items_of(ex2)))
ok("기회 없음은 점수에서 빠진다 (scored=False)",
   [i["scored"] for i in items_of(ex2) if i["key"] in ("repair", "strategy")] == [False, False])
ex3 = {"stage": "na", "turn": "na"}                        # 늘 기회가 있는 요소에 na
ok("다른 요소의 na 는 보통으로 읽는다", [i["grade"] for i in items_of(ex3)][:4] == ["mid", "mid", "mid", "mid"],
   [i["grade"] for i in items_of(ex3)])
ok("엉뚱한 판정(great 등)은 받지 않는다", G("turn", "great") is None and G("turn", None) is None)
ok("점수에 드는 요소가 하나도 없으면 0 (터지지 않는다)", T([]) == 0 and T([{"grade": "na", "scored": False}]) == 0)
ok("사사오입 — 87.5 → 88", T([{"grade": "hi", "scored": True}, {"grade": "mid", "scored": True}]) == 88)

print("\n── ① 점수 — 서버 코드에 실제로 걸렸나")
prof = SRC[SRC.index("async def run_idc_profile"):SRC.index("async def run_review")]
ok("판정 칸에 na 를 허락한다", '"grade":"hi|mid|lo|na"' in prof)
ok("na 는 [repair]·[strategy]에만 쓰라고 일렀다", '[repair]·[strategy]는 "na"로 두어라' in prof)
ok("막혔는데 못 했으면 na 가 아니라 lo 라고 일렀다", '"na"가 아니라 "lo"다' in prof)
ok("판정 기준(상·중·하)은 그대로다", '"hi"(상): 기준의 두 가지를 모두 안정적으로 해냈다.' in prof)
ok("판정을 _idc_grade_of 로 거른다", "_idc_grade_of(k, it.get(\"grade\"))" in prof)
ok("판정을 못 받고 한 번도 안 나온 단절 수정·전략은 '—'", 'if n == 0 and k in IDC_NA_OK:' in prof)
ok("총점은 _idc_total 로 낸다", "total = _idc_total(items)" in prof)
ok("옛 환산(2·1·0)이 남아 있지 않다", '{"hi": 2, "mid": 1, "lo": 0}' not in SRC)
ok("final_score 에 scoreVer 를 싣는다", '"scoreVer": IDC_SCORE_VER' in SRC)

# ════════════════════════════════════════════════════════════
print("\n── ② 도움말 — 하나 + 번역")
P = ns["_hint_pick"]
ok("새 꼴 {hint,tr}", P({"hint": "네, 좋아요. 언제 만날까요?", "tr": "Yes, good. When shall we meet?"}, "영어")
   == ("네, 좋아요. 언제 만날까요?", "Yes, good. When shall we meet?"))
ok("옛 꼴 {hints:[…]} 도 첫째 것을 받는다",
   P({"hints": ["", "그럼 같이 가요. 몇 시가 좋아요?", "둘째"]}, "영어")[0] == "그럼 같이 가요. 몇 시가 좋아요?")
ok("한국어 화면(native 없음)이면 번역을 비운다", P({"hint": "좋아요. 어디서 만날까요?", "tr": "Good."}, "")[1] == "")
ok("번역이 원문과 같으면(베꼈으면) 비운다", P({"hint": "좋아요!", "tr": "좋아요!"}, "영어")[1] == "")
ok("응답이 없거나 이상하면 빈손", P(None, "영어") == ("", "") and P({"hint": 3}, "영어") == ("", ""))
ok("긴 제안은 문장 끝에서 자른다(_hint_trim)", len(P({"hint": "가나다라. " * 40}, "")[0]) <= 150)

hs = SRC[SRC.index("async def send_hints"):SRC.index("async def run_idc_profile")]
ok("프롬프트가 정확히 1개를 요구한다", "**정확히 1개** 제안하라" in hs)
ok("JSON 꼴이 {hint,tr,…}", 'JSON만 출력: {{"hint":"","tr":""' in hs)      # v170 — 담은 요소(el)가 뒤에 붙었다
ok("번역 줄은 화면 언어가 있을 때만", "tr_line = (f\"- tr: 그 제안의 {native} 번역." in hs and '"- tr: 빈 문자열로 둔다."' in hs)
ok("'두 개는 서로 다른 방식' 지시를 뺐다", "두 개는 **서로 다른 방식**" not in hs and "두 제안 모두" not in hs)
ok("대화를 닫는 말은 여전히 거른다", "_is_dead_end(hint)" in hs)
ok("빈손이면 연습 표현 하나로 메운다", "[h for h in fallback if h][:1]" in hs)
ok("화면으로 번역을 함께 보낸다(tr)", '"tr": trs[:len(items)]' in hs)
ok("재워 둔 것에도 번역이 같이 있다", 'hint_cache.update(items=items, tr=payload["tr"]' in hs)
ok("재워 둔 것을 바로 보낼 때도 번역을 싣는다", '"items": _c["items"], "tr": _c.get("tr") or []' in SRC)

# ════════════════════════════════════════════════════════════
print("\n── ③ /translate — 말풍선 번역")
calls = []


async def fake_gen(prompt, timeout_s=0, temperature=0):
    calls.append(prompt)
    return ns["_reply"]


class Req:
    def __init__(self, body):
        self.body = body

    async def json(self):
        if isinstance(self.body, Exception):
            raise self.body
        return self.body


ns["_gen_json"] = fake_gen
tl = ns["translate_line"]
run = lambda body: asyncio.run(tl(Req(body)))

ns["_reply"] = {"tr": "Hi"}
r = run({"text": "안녕", "lang": "ko"})
ok("한국어 화면이면 부르지 않는다", r["ok"] is False and not calls, r)
r = run({"text": "안녕", "lang": "xx"})
ok("모르는 언어 코드도 부르지 않는다", r["ok"] is False and not calls, r)
r = run({"text": "   ", "lang": "en"})
ok("빈 글도 부르지 않는다", r["ok"] is False and not calls, r)
r = run({"text": "안녕", "lang": "en"})
ok("안녕 → Hi", r == {"ok": True, "tr": "Hi"}, r)
ok("프롬프트가 영어로 옮기라고 한다", calls and "영어로 번역하라" in calls[-1])
r = run({"text": "안녕", "lang": "EN"})
ok("같은 문장은 다시 부르지 않는다(대문자 코드도 같다)", r.get("cached") and len(calls) == 1, (r, len(calls)))
ns["_reply"] = {"tr": "반가워"}
r = run({"text": "반가워", "lang": "en"})
ok("번역이 원문과 같으면 실패로 본다", r["ok"] is False)
ns["_reply"] = None
r = run({"text": "고마워", "lang": "vi"})
ok("모델이 답을 못 하면 ok=false (화면은 한국어를 둔다)", r["ok"] is False)
r = run(ValueError("깨진 JSON"))
ok("몸통이 깨져도 터지지 않는다", r["ok"] is False)
r = run(["목록"])
ok("몸통이 사전이 아니어도 터지지 않는다", r["ok"] is False)
ns["_reply"] = {"tr": "x"}
n0 = len(calls)
run({"text": "가" * 2000, "lang": "en"})
ok("600자까지만 보낸다", "가" * 600 in calls[-1] and "가" * 601 not in calls[-1])
ns["_TR_CACHE"].clear()
ns["_TR_CACHE_MAX"] = 3
for i in range(5):
    ns["_reply"] = {"tr": f"t{i}"}
    run({"text": f"문장{i}", "lang": "en"})
ok("재워 두는 수에 상한이 있다(오래된 것부터 버린다)",
   len(ns["_TR_CACHE"]) == 3 and ("en", "문장0") not in ns["_TR_CACHE"] and ("en", "문장4") in ns["_TR_CACHE"],
   list(ns["_TR_CACHE"]))
ok("/translate 경로가 있다", '@app.post("/translate")' in SRC)

# ════════════════════════════════════════════════════════════
print("\n── ④ 부정확한 발화 — 판정은 너그럽게")
ns2 = {"re": re}
exec(grab("JUDGE_UNHEARD", "JUDGE_LENIENT_NOTE", "_is_hangul", "_judge_mask"), ns2)
M, U = ns2["_judge_mask"], ns2["JUDGE_UNHEARD"]
cases = [   # 11월 실제 대화문에서 가져온 줄들
    ("あの 、 すごい 、 재순이요. 시간이 있어요.", f"{U} 재순이요. 시간이 있어요."),
    ("Ku kiyo mali kuoks.", U),
    ("Oh, ma guest, passiamo.", U),
    ("සගිණන් විවේක් මාන චරි ඔස", U),
    ("Talmış'ın modeli asıp", U),
    ("เพื่อ ให้ มี หลาย คน", U),
    ("Ja, mooi.", U),
    ("저기 그 머리 이름이요. 이거 저기 쿠키요.", "저기 그 머리 이름이요. 이거 저기 쿠키요."),
    ("어, 있어요. 올리비에 있어요. 사라드.", "어, 있어요. 올리비에 있어요. 사라드."),
    ("(안 들림)", "(안 들림)"),
    ("TV를 봤어요. OK 좋아요!", "TV를 봤어요. OK 좋아요!"),
    ("네, 비슷한 거 있어요. Точи, м'яч 12월이요", f"네, 비슷한 거 있어요. {U} 12월이요"),
]
for src_, want in cases:
    ok(f"「{src_[:22]}」 → 「{want[:22]}」", M(src_) == want, M(src_))
ok("빈 말은 빈 말", M("") == "" and M(None) == "")
ok("이어진 외국 덩어리는 한 번만 표시", M("А чусок молитву, чо не 12. Точи") .count(U) == 1, M("А чусок молитву, чо не 12. Точи"))

an = SRC[SRC.index("def _fmt(m):"):SRC.index("JSON만 출력: {{\"done\"")]
ok("실시간 분석 — 학습자 말만 가린다", "_judge_mask(m['text'].strip()) if m['role'] == 'user'" in an)
ok("실시간 분석 — 너그럽게 판정하라고 이른다", "{JUDGE_LENIENT_NOTE}" in an)
prof = SRC[SRC.index("async def run_idc_profile"):SRC.index("async def run_review")]
ok("요소 판정(점수) — 학습자 말을 가린다", "f\"학습자: {_judge_mask(m['text'].strip())}\"" in prof)
ok("요소 판정(점수) — 너그럽게 판정하라고 이른다", "{JUDGE_LENIENT_NOTE}" in prof)
rv = SRC[SRC.index("async def run_review"):SRC.index("async def send_final_score")]
ok("총평 — 학습자 말을 가린다", "f\"학습자: {_judge_mask(m['text'].strip())}\"" in rv)
ok("총평 — [잘 안 들림]을 인용하지 말라고 이른다", "인용은 {JUDGE_UNHEARD}이 없는 한국어 말에서만" in rv)
note = ns2["JUDGE_LENIENT_NOTE"]
ok("이르는 말: 모국어로 보지 말 것 · 감점하지 말 것 · 상대의 대답으로 짐작할 것",
   "모국어를 썼다고 보지 마라" in note and "감점하지 마라" in note and "바로 다음에 한 대답을 보고" in note)
ok("기록 파일로 가는 길(업로드)은 건드리지 않았다", "_judge_mask" not in SRC[SRC.index('@app.post("/upload-recording")'):SRC.index('@app.get("/recordings"')])

# ════════════════════════════════════════════════════════════
print("\n── ⑤ 연결 끊김 사고(2026-12-01) — 구글 SDK 판 고정")
REQ = open("requirements.txt", encoding="utf-8").read()
ok("requirements 가 google-genai 를 2.31.0 으로 못 박았다",
   re.search(r"^google-genai==2\.31\.0\s*$", REQ, re.M) is not None, REQ.splitlines()[:6])
ok("google-genai 를 열어 둔 줄(>=)이 남아 있지 않다", re.search(r"^google-genai\s*>=", REQ, re.M) is None)
ok("배포 폴더의 requirements 도 같다",
   open("깃헙_전체_사본/requirements.txt", encoding="utf-8").read() == REQ)
ok("Client 가 접속 판 v1beta 를 명시한다", 'http_options=types.HttpOptions(api_version="v1beta")' in SRC)
ok("명시가 실패해도 기본값으로 연결한다(서버가 안 뜨는 일은 없다)",
   SRC.count('client = genai.Client(api_key=os.environ["GEMINI_API_KEY"]') == 2)

print("\n" + ("✅ 모두 통과" if not bad else f"💥 {bad}건 실패"))
sys.exit(1 if bad else 0)
