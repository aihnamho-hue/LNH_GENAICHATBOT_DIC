# -*- coding: utf-8 -*-
"""v170test.py — 굳은 표현 · 도움(추천 발화) · 요소 배우기 물음 · 최대 4문장 (서버 쪽)

★ 무엇을 지키나 (저자의 지적에서 온 것들)
  ① 「저기요, 실례해요」는 없는 말이다 → 「저기요, 실례합니다」. 지시문·말투 검사·마지막 손질 세 겹으로 막는다.
  ② 「저기요, 실례합니다. 어, 그게 무슨 뜻이야? 좀 쉬운 말로 해 줄래?」 같은 도움말이 나가지 않는다.
     상대의 말이 먼저, 요소는 어울릴 때만. 탈이 있으면 까닭을 알려 주고 한 번 다시 만든다.
  ③ 요소 배우기 물음은 앞뒤 대화를 함께 보이고, 정답이 하나다. 근거가 화면 안에 있다.
  ④ 호아랑의 말은 한 번에 최대 4문장. 넘으면 세어 다음 차례부터 줄이게 한다.
"""
import ast
import asyncio
import glob
import io
import json
import re
import time

SRC = io.open("main.py", encoding="utf-8").read()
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


def nested(*names):
    segs = [ast.get_source_segment(SRC, n, padded=True) for n in ast.walk(TREE)
            if isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef)) and n.name in names]
    return "if True:\n" + "\n\n".join(segs)


def func(name):
    return next(ast.get_source_segment(SRC, n) for n in ast.walk(TREE)
                if isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef)) and n.name == name)


B = {"re": re, "asyncio": asyncio, "json": json, "time": time}
exec(grab("_clean_str", "_clamp_int", "_hint_trim", "LANG_NAMES", "_DEAD_END", "_is_dead_end", "_hint_pick",
          "IDIOM_RULE", "_IDIOM_END", "_IDIOM_FIX", "_FORMULA", "_fix_idiom", "_ONE_WORD", "_last_sent", "_is_formula",
          "_speech_level", "_style_offenders", "_ASK_BACK", "_HELLO", "_ASK_QID", "_hint_flaw", "_best_practiced",
          "_HINT_PAUSE", "FOCUS_EG", "QUEST_LLM", "INTV_EXCLUDE", "TASK_ONLY", "CHAT_MOVE", "PHASE_BAN", "INTV_ANYTIME",
          "IDC_ELEMENTS", "IDC_TRAINABLE", "IDC_LEVEL_MODEL", "IDC_LEVEL_SOLO", "SPEECH_FAR", "SPEECH_CLOSE",
          "SPEECH_STRANGER", "POWER_LOW", "POWER_HIGH", "_speech_of", "_partner_speech_of", "LV_KO",
          "EXPR_IDC_KEYS", "IDC_SCORED_KEYS", "_normalize_expr", "_validate_script", "_quiz_window", "_sentence_count"), B)
B["LV_CAP"] = "초급(2급 이하)"

print("\n── ① 굳은 표현 — 「저기요, 실례합니다」")
F = B["_fix_idiom"]
for a, b in (("저기요, 실례해요.", "저기요, 실례합니다."), ("저기요, 실례해요. 길 좀 물어봐도 될까요?", "저기요, 실례합니다. 길 좀 물어봐도 될까요?"),
             ("처음 뵙겠어요. 저는 바트예요.", "처음 뵙겠습니다. 저는 바트예요."), ("잘 먹겠어요!", "잘 먹겠습니다!"),
             ("저기, 실례해. 이거 어디서 타?", "저기, 잠깐만. 이거 어디서 타?")):
    ok(f"「{a}」 → 「{b}」", F(a) == b, F(a))
for a in ("실례해도 돼요?", "이런 질문은 실례예요?", "이거 혼자 잘 먹겠어요?", "실례합니다.", "감사해요."):
    ok(f"「{a}」 는 건드리지 않는다", F(a) == a, F(a))
ok("모범 대화 줄에서 바로잡는다", [l["text"] for l in B["_validate_script"](
    [{"speaker": s, "text": t, "stage": 0} for s, t in (("user", "저기요, 실례해요."), ("ai", "네."), ("user", "길 좀 물을게요."), ("ai", "네."), ("user", "고마워요."), ("ai", "네."))], 4)][0]
   == "저기요, 실례합니다.")
ok("연습 표현에서도 바로잡는다", B["_normalize_expr"]({"text": "저기요, 실례해요.", "cue": "", "follow": ""})["text"] == "저기요, 실례합니다.")
scr = [{"speaker": "user", "text": "저기요, 실례합니다."}, {"speaker": "ai", "text": "네, 무슨 일이세요?"}, {"speaker": "user", "text": "길 좀 물을게요."}, {"speaker": "user", "text": "감사합니다."}]
ok("해요체 화자의 「실례합니다」「감사합니다」를 어긋난 줄로 잡지 않는다", B["_style_offenders"](scr, "polite", "polite") == [], B["_style_offenders"](scr, "polite", "polite"))
ok("반말 화자가 쓰면 잡는다", 0 in B["_style_offenders"](scr, "banmal", "polite"))
ok("화계 설명에 예외가 함께 적혀 있다", "굳은 인사말은 그 꼴 그대로" in B["LV_KO"]["polite"] and "반드시 '-아요/-어요" not in B["LV_KO"]["polite"])
for f in ("roleplay_setup", "_fix_style", "_fill_cues", "send_hints"):
    ok(f"{f} 지시문에 굳은 표현 규칙이 들어 있다", "{IDIOM_RULE}" in func(f))
ok("호아랑의 말(실시간)에도 들어 있다", '"실례합니다"(✕ 실례해요)' in SRC[SRC.index("SPOKEN_RULES = f"):SRC.index("SPOKEN_RULES = f") + 4000])

print("\n── ② 도움 — 제안의 탈을 찾는다")
H = B["_hint_flaw"]
SHOT = "저기요, 실례합니다. 어, 그게 무슨 뜻이야? 좀 쉬운 말로 해 줄래?"        # 화면에 실제로 나온 말
fl = H(SHOT, "polite", 0, False)
ok("화면에 나온 그 말 — 탈 셋을 모두 짚는다", all(k in fl for k in ("반말이 섞였다", "한데 붙였다", "흔적이 없는데")), fl)
for h, w, n, a in (("저기요, 실례합니다. 시청역에 어떻게 가요?", "polite", 0, False), ("네, 알겠습니다. 그런데 걸어서 얼마나 걸려요?", "polite", 3, False),
                   ("응, 좋아. 재미있으니까 또 가고 싶어.", "banmal", 3, False), ("음… 저는 김치찌개를 좋아해요. 뭐 좋아하세요?", "polite", 3, False),
                   ("다시 한 번만 부탁드려요. 꼭 필요해요.", "polite", 3, False), ("죄송해요. 천천히 말해 주세요.", "polite", 3, True)):
    ok(f"괜찮은 말은 통과: 「{h}」", H(h, w, n, a) == "", H(h, w, n, a))
for h, w, n, a in (("네, 좋아요. 몇 시에 만날까?", "polite", 3, False), ("응, 나도 좋아요.", "banmal", 3, False), ("아니, 없어.", "banmal", 3, False),
                   ("저기요, 실례합니다. 걸어서 얼마나 걸려요?", "polite", 3, False), ("죄송해요. 천천히 말해 주세요.", "polite", 3, False), ("○○이 무슨 뜻이에요?", "polite", 3, True)):
    ok(f"탈이 있는 말은 물린다: 「{h}」", H(h, w, n, a) != "")

print("\n── ②-2 「어려운 말」 판정 — 엉뚱한 데서 켜지지 않는다")
ns = dict(B)
exec(nested("_hard_words", "_lost_signs"), ns)
HW, LS = ns["_hard_words"], ns["_lost_signs"]
for t in ("어서 오십시오. 무엇을 도와드릴까요?", "지하철역이 어디에 있어요?", "영화를 봤어요.", "전화가 왔어요.", "고등학교 친구예요.", "어제도 갔어요."):
    ok(f"쉬운 말: 「{t}」", not HW(t))
for t in ("그건 환불규정에 따라 처리됩니다.", "예약확인서를 보여 주시겠어요?", "신청 절차가 조금 다릅니다."):
    ok(f"어려운 말: 「{t}」", HW(t))
lines = [l["text"] for p in sorted(glob.glob("idc_corpus/*.json")) for it in json.load(io.open(p, encoding="utf-8"))["items"] for l in it["script"]]
hit = [l for l in lines if HW(l)]
ok(f"검수한 초급 대화문 {len(lines)}줄 가운데 잘못 걸리는 것 {len(hit)}줄(3줄 아래)", len(hit) <= 3, hit)
ok("못 알아들은 흔적을 읽는다", LS("네?") and LS("뭐라고요?") and LS("무슨 뜻이에요?") and not LS("네") and not LS("저는 학생이에요"))

print("\n── ②-3 도움말을 실제로 만들어 본다")
GEN, SENT = [], []


class WS:
    async def send_text(self, s):
        SENT.append(json.loads(s))


PLAN = {"user_role": "관광객", "ai_role": "역무원", "goal_ko": "길 알아내기", "place_ko": "안내소", "topic_ko": "길 묻기",
        "stages": [{"name": "인사", "desc": "인사하고 말을 건다", "expressions": [{"text": "저기요, 실례합니다.", "cue": "", "follow": ""}, {"text": "시청역에 어떻게 가요?", "cue": "무엇을 도와드릴까요?", "follow": ""}]},
                   {"name": "길 알아보기", "desc": "가는 방법을 묻는다", "expressions": [{"text": "걸어서 얼마나 걸려요?", "cue": "저쪽으로 쭉 가시면 돼요.", "follow": ""}]},
                   {"name": "인사", "desc": "헤어진다", "expressions": []}],
        "script": [{"speaker": "user", "text": "저기요, 실례합니다.", "stage": 0}, {"speaker": "ai", "text": "무엇을 도와드릴까요?", "stage": 0}]}


def sim(convo, plan, replies, d=10, p=50, scaf=2, focus=None, done=()):
    GEN.clear(); SENT.clear()
    g, R = dict(B), list(replies)

    async def gen(prompt, timeout_s=0, temperature=0):
        GEN.append(prompt)
        return R.pop(0) if R else None
    g.update({"_gen_json": gen, "websocket": WS(), "convo": convo, "rp_plan": plan, "_user_turns": lambda: sum(1 for m in convo if m["role"] == "user"),
              "rp_progress": {"done": set(done), "total": len(plan["stages"]) if plan else 0, "percent": 0, "quests": set()},
              "user_name": "나모니", "want_level": "polite", "d": d, "p": p, "scaf_level": scaf, "focus_els": frozenset(),
              "idc_state": {"levels": {}, "counts": {}, "hint_focus": focus, "intv_ids": set()}, "hint_state": {"running": False},
              "hint_lang": {"code": "en"}, "hint_seen": {"turn": -9, "items": []},
              "hint_cache": {"items": [], "tr": [], "tr_lang": "", "qid": "", "stage": "", "turn": -9, "at": 0.0}, "_hint_dx": {"ok": 0, "fail": 0, "empty": 0, "last": ""}})
    exec(nested("_stage_phase", "_hard_words", "_lost_signs", "_fit_list", "_fit_intervention", "send_hints"), g)
    asyncio.run(g["send_hints"]())
    return SENT[-1]


OPEN = [{"role": "ai", "text": "어서 오십시오. 무엇을 도와드릴까요?"}]
BADH = {"hint": SHOT, "tr": "Excuse me…", "el": "qAskEasy"}
GOOD = {"hint": "안녕하세요. 시청역에 어떻게 가요?", "tr": "Hello. How do I get to City Hall?", "el": ""}
r = sim(OPEN, PLAN, [BADH, GOOD])
ok("탈이 있으면 까닭을 알려 주고 한 번 다시 만든다", len(GEN) == 2 and "방금 낸 제안은 쓸 수 없다" in GEN[1] and SHOT in GEN[1] and r["items"] == [GOOD["hint"]], r)
r = sim(OPEN, PLAN, [BADH, BADH])
ok("두 번 다 탈이면 상대의 말에 맞는 연습 표현을 낸다(「저기요, 실례합니다」가 아니라)", r["items"] == ["시청역에 어떻게 가요?"], r)
r = sim([{"role": "ai", "text": "오늘 뭐 했어요?"}], None, [BADH, BADH])
ok("자유 대화에서는 어느 자리에나 맞는 시간 벌기로", r["items"] == [B["_HINT_PAUSE"]["polite"]], r)
r = sim(OPEN, PLAN, [None])
ok("응답이 없으면(한도 초과 등) 다시 부르지 않는다", len(GEN) == 1 and r["items"], (len(GEN), r))
sim(OPEN, PLAN, [GOOD])
P0 = GEN[0]
ok("첫마디에는 요소 후보를 얹지 않는다", "연습하기 좋은 것" not in P0)
ok("단계 전체와 모범 대화를 함께 준다", "대화의 단계" in P0 and "길 알아보기" in P0 and "이 자리의 모범 대화" in P0)
ok("상대의 말이 먼저, 고르는 차례가 그다음", P0.index("상대가 방금 한 말") < P0.index("무엇이 먼저인가"))
ok("못 알아들은 흔적이 없으면 되묻는 말을 내지 말라고 한다", "지금은 그런 흔적이 없다. **내지 마라.**" in P0)
MID = OPEN + [{"role": "user", "text": "시청역에 어떻게 가요?"}, {"role": "ai", "text": "저쪽으로 쭉 가시면 돼요."}]
r = sim(MID, PLAN, [{"hint": "걸어서 얼마나 걸려요?", "tr": "How long on foot?", "el": "qExpand"}], done=(0,))
ok("말을 나누는 중이면 후보를 셋까지 보여 준다", 0 < GEN[0].count("\n- q") <= 3 and "저절로 어울리는 것이 있을 때만" in GEN[0], GEN[0].count("\n- q"))
ok("벌써 말을 나누는 중이면 다시 부르지 말라고 한다", "벌써 말을 나누는 중이다" in GEN[0])
sim(MID, PLAN, [GOOD], focus={"qid": "qParaphrase", "el": "listen", "turn": 1}, done=(0,))
ok("넛지가 알린 것이 있으면 그것을 담게 하되, 안 맞으면 접게 한다", "qParaphrase" in GEN[0] and "이 지시를 접어라" in GEN[0])
ok("보기 문장을 베낄 수 있는 예문이 없다", not any("줄래?" in v or "해 줘" in v for v in B["FOCUS_EG"].values()))

print("\n── ③ 요소 배우기 물음 — 앞뒤 대화 · 정답 하나")
n = longest = 0
for f in sorted(glob.glob("idc_corpus/*.json")):
    d = json.load(io.open(f, encoding="utf-8"))
    if d["el"] == "stage":
        continue
    for it in d["items"]:
        q, s = it["quiz"], [l["text"] for l in it["script"]]
        a, b = q["ctx"]
        vis, allt = " / ".join(s[a:b + 1]), " / ".join(s)
        e = []
        if not a <= it["mark"] <= b: e.append("표시한 줄이 창 밖")
        if b - a < 2: e.append("보이는 줄이 셋보다 적다")
        if not q["ev"] or not all(a <= x <= b for x in q["ev"]): e.append("근거 줄이 창 밖")
        e += [f"짚어 주는 말의 인용이 화면에 없다: {x}" for x in re.findall("「([^」]+)」", q["hint"]) if x.strip() not in vis]
        for w in ("no1", "no2"):
            if not q.get(w): e.append(w + " (틀린 까닭) 없음")
            e += [f"{w} 의 인용이 대화에 없다: {x}" for x in re.findall("「([^」]+)」", q.get(w, "")) if x.strip() not in allt]
        if len({q["right"], q["wrong1"], q["wrong2"]}) != 3: e.append("선택지가 겹친다")
        L = [len(q[k]) for k in ("right", "wrong1", "wrong2")]
        longest += (L[0] == max(L) and L.count(max(L)) == 1)
        if max(L) - min(L) > 12: e.append(f"길이가 너무 다르다 {L}")
        n += 1
        if e: ok(it["id"], False, " · ".join(e))
ok(f"물음 {n}개 모두 — 창·근거·인용·틀린 까닭이 맞다", n == 35)
ok(f"정답이 혼자 가장 긴 것이 셋 가운데 하나 꼴을 안 넘는다 ({longest}/{n})", longest * 3 <= n + 2)
W = B["_quiz_window"]
ok("창을 안 정했으면 앞 두 줄·뒤 한 줄", W(8, 4) == {"ctx": [2, 5], "ev": [5]} and W(6, 0) == {"ctx": [0, 1], "ev": [1]} and W(6, 5) == {"ctx": [3, 5], "ev": []}, (W(8, 4), W(6, 0), W(6, 5)))
ok("정한 창이 이상하면(표시한 줄이 밖) 버리고 기본으로", W(8, 4, [5, 7], [6])["ctx"] == [2, 5])
sc = func("_idc_scene")
ok("새로 지을 때도 같은 규칙 — 까닭이 아니라 한 일을 묻는다", "「왜 그랬을까」는 묻지 마라" in sc and "**어긋나야** 한다" in sc and "_quiz_window(len(script), mark)" in sc)
ok("화면으로 창과 근거를 보낸다", 'out.update(_quiz_window(len(script), item.get("mark", 0), q.get("ctx"), q.get("ev")))' in SRC)

print("\n── ④ 호아랑의 말은 한 번에 최대 4문장")
C = B["_sentence_count"]
ok("문장을 센다", C("네, 여기 있습니다. 더 필요하세요?") == 2 and C("아! 네. 저는 떡볶이를 좋아해요.") == 1 and C("하나 했어요. 둘 했어요. 셋 했어요. 넷 했어요. 다섯 했어요.") == 5)
sent = []


class Live:
    async def send(self, input, end_of_turn):
        sent.append((input, end_of_turn))


g = {"re": re, "_sentence_count": C, "LV_N_SENT": 4, "convo": [], "live": {"session": Live()}, "len_state": {"warned": 0}, "_len_dx": {"turns": 0, "over": 0, "max": 0, "last": ""}}
exec(nested("_turn_len_watch"), g)
g["convo"][:] = [{"role": "ai", "text": "네, 여기 있습니다. 더 필요하세요?"}]
asyncio.run(g["_turn_len_watch"]())
ok("4문장 안이면 아무 말도 않는다", not sent and g["_len_dx"]["over"] == 0)
for _ in range(5):
    g["convo"][:] = [{"role": "ai", "text": "하나 했어요. 둘 했어요. 셋 했어요. 넷 했어요. 다섯 했어요."}]
    asyncio.run(g["_turn_len_watch"]())
ok("넘으면 다음 차례부터 줄이라고 조용히 이른다 — 한 판에 세 번까지", len(sent) == 3 and all(e is False for _, e in sent) and "최대 4문장" in sent[0][0], len(sent))
ok("센 것이 /version 에 보인다", g["_len_dx"]["over"] == 5 and '"turnlen": {"limit": LV_N_SENT' in SRC)
ok("호아랑의 차례가 끝날 때마다 잰다", "asyncio.create_task(_turn_len_watch())" in SRC)
_m = re.search(r'^APP_VERSION = "v(\d+)"$', SRC, re.M)
ok("서버 버전 v170 이상", bool(_m) and int(_m.group(1)) >= 170)

print("\n" + ("💥 " + str(bad) + "건 실패" if bad else "✅ 모두 통과"))
raise SystemExit(1 if bad else 0)
