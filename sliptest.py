# -*- coding: utf-8 -*-
"""sliptest.py — 높임법 넛지 (v170)

★ 무엇을 지키나
  저자: 「(말투 안내를) 위에다가 두면 너무 공간을 차지한다. 사용자가 이를 어겼을 시에
         호아랑이 옆에서 튀어나오는 넛지로 알려주는 걸로 합시다.」 「이건 다른 높임법 체계에서도 동일한 규칙임.」
  ① 어겼을 때만 울린다. **맞게 말한 사람을 나무라지 않는다** — 홑낱말 대답·맺지 않은 말·혼잣말에 울리면 안 된다.
  ② 합쇼체·해요체·반말 **셋이 같은 규칙**이다. 어긴 그 차례에 바로 울린다.
  ③ 자꾸 울리지 않는다(한 번 알릴 때마다 사이가 벌어진다 · 「도움 없음」이면 안 울린다).
  ④ 받아쓰기의 끝 조각이 늦게 와도, 말하는 도중에도 잘못 울리지 않는다.
"""
import ast
import asyncio
import collections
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


NS = {"re": re, "asyncio": asyncio, "json": json, "time": time}
exec(grab("_FORMULA", "_SLIP_ALONE", "_SLIP_NOUN", "_SLIP_LANG", "_SLIP_CASUAL", "_SLIP_ADJ_DA", "_STYLE_WORD", "_INTRO", "_jong", "_clear_banmal",
          "_slip_levels", "_speech_slip", "SLIP_GAP", "SLIP_MAX", "_slip_dx", "LV_SHORT"), NS)
slip = NS["_speech_slip"]


def table(title, want, expect, rows):
    exp = (expect,) if isinstance(expect, str) else expect
    miss = [x for x in rows if slip(x, want) not in exp]
    ok(f"{title} — {len(rows)}개", not miss, " | ".join(f"{x} → {slip(x, want) or '(없음)'}" for x in miss[:12]))


def L(t):
    return [x.strip() for x in t.strip().split("\n") if x.strip()]


print("── ① 존댓말 자리(해요체·합쇼체)에서 반말을 하면 울린다")
BANMAL = L("""
저는 어제 친구를 만났어.
밥 먹었어
학교에 갔어. 재미있었어.
네, 있어.
돈이 없어.
이거 얼마야?
이름이 뭐야?
저는 의사야.
나는 베트남 사람이야.
내일 갈 거야.
한국어 공부해.
지금 뭐 해?
저는 커피 좋아해.
너무 비싸.
오늘 좀 바빠.
배고파.
머리가 아파.
김치가 매워.
한국어는 어려워.
고마워.
미안해.
안녕.
안녕, 반가워.
잘 가.
잘 자.
내일 봐.
좀 도와줘.
한번 해 봐.
안 돼.
같이 갈까?
뭐 먹을래?
내가 할게.
이따 전화할게.
같이 가자.
우리 영화 보자.
빨리 와.
학교에 가.
비가 와.
맛있지?
좋지?
지금 시간 있어?
왜 그래?
하지 마.
가지마.
저는 학생이다.
어제 영화를 봤다.
날씨가 좋다.
아침에 빵을 먹는다.
날씨가 춥다.
제가 했거든.
그거 알잖아.
네, 맞아요. 근데 나는 싫어.
잘 몰라.
좀 기다려.
택시가 빨라.
숙제 했니?
밥 먹었냐?
지금 어디야?
저도 그렇게 생각해.
가격이 괜찮아.
저는 여기 살아.
""")
table("분명한 반말", "polite", "slip", BANMAL)
table("분명한 반말(합쇼체 자리)", "formal", "slip", BANMAL)

print("── ② 맞게 말했거나 가릴 수 없으면 울리지 않는다 (존댓말 자리)")
NOUN = L("""
한국어.
영어
중국어하고 영어
일본어
몽골어, 러시아어
언어
피자
과자
의자
여자
혼자
남자 친구
감자
아버지
어머니
할머니하고 할아버지
언니
강아지
편지
바지
휴지
이미지
세 가지
서울
학교
친구
노래
미래
빨래
아래
동네
가게
무게
시계
아시아
러시아
베트남
캐나다
바다
사과
영화
전화
올해
새해
이해
오해
중요
필요
담요
타워
샤워
벌써
호아랑아
네
네.
응
어
아니
맞아
진짜?
정말?
좋다.
뭐지?
글쎄
음...
어...
작가
휴가
친구가
우리 가족
열 시
삼만 원
다음 해
몇 해
""")
CUT = L("""
제가 어제 친구를 만났는데
시간이 없어서
학교에 가고
밥을 먹고 나서
돈이 없으니까
그런데
그래서
비가 오면
한국에 온 지
저는 음 그 뭐
집에 가다가
친구하고 같이
좀 더 길게
너무 힘들게
생각해 보니
그 사람이 누구인지
왜냐하면
저보다
날마다
헤어진 가족을 찾아
한국에 있어
집에서 준비해
영화 볼까
하나 여쭤보고 싶은 게…
그렇지 그렇지. 저는 엄마? 헤어진 가족을 찾아
아, 맞아 맞아.
""")
for w in ("polite", "formal"):
    table(f"홑낱말·짧은 대답 ({w})", w, "", NOUN)
    table(f"맺지 않은 말 ({w})", w, "", CUT)
    table(f"굳은 인사말 ({w})", w, "", L("""
안녕하세요.
감사합니다.
안녕히 계세요.
죄송합니다.
실례합니다.
처음 뵙겠습니다.
저기요, 실례합니다.
어서 오세요.
"""))
    table(f"깨진 받아쓰기·빈 말 ({w})", w, "", ["(안 들림)", "...", "Hello my name is", "ธัญบุรี", "요"])
POLITE = L("""
네, 맞아요.
저는 학생이에요.
안녕하세요. 저는 나모니예요.
근처에 지하철역이 어디에 있어요?
감사합니다. 네, 갈게요.
같이 갈까요?
뭐 먹을래요?
그렇죠.
좋지요?
한국어가 어려워요.
커피 주세요.
필요 없어요.
한번 해 볼게요
아니에요.
""")
FORMAL = L("""
어제 영화를 봤습니다.
이거 얼마입니까?
네, 그렇습니다.
제가 가겠습니다.
여기 앉으십시오.
같이 갑시다.
""")
table("해요체 자리의 해요체", "polite", "ok", POLITE + L("""
저는 나모니입니다. 반가워요.
어제 영화를 봤습니다. 정말 재미있었어요.
아, 맞아. 저는 내일 가요.
진짜? 저도 좋아해요.
친구가 뭐 해? 그랬어요.
그 영화 봤어? 하고 물었어요.
날씨 이야기 하는군요. 어떻게 생각해야 돼요? 관심이 생겼군요. 생각 아니야. 생겼어. 좀 고생이
"""))
table("해요체 자리의 제 소개 「저는 ○○입니다」 — 누구나 이렇게 한다", "polite", "", ["저는 나모니입니다.", "나모니입니다.", "제 이름은 뚜안입니다.", "저는 응우옌 뚜안이라고 합니다."])
table("합쇼체 자리의 합쇼체", "formal", "ok", FORMAL + L("""
저는 학생입니다.
저는 학생입니다. 한국에 온 지 일 년 됐어요.
네, 그렇습니다. 저도 좋아요.
"""))

print("── ③ 셋이 같은 규칙 — 정한 말투가 아니면 그 차례에 바로 (저자: 「다른 높임법 체계에서도 동일한 규칙임」)")
table("반말 자리에서 해요체", "banmal", "slip", L("""
저는 학생이에요.
네, 좋아요.
밥 먹었어요.
어제 친구를 만났어요
학교에 가요.
이거 얼마예요?
같이 갈까요?
안녕하세요. 저는 나모니예요.
응, 알겠어요.
그렇죠.
여기 앉으세요.
그래. 근데 저는 바빠요.
"""))
table("반말 자리에서 합쇼체", "banmal", "slip", FORMAL + ["감사합니다.", "죄송합니다.", "저는 나모니입니다."])
table("합쇼체 자리에서 해요체", "formal", "slip", POLITE)
table("해요체 자리에서 합쇼체", "polite", "slip", FORMAL)
table("반말 자리의 반말, 가릴 수 없는 말", "banmal", ("", "ok"), BANMAL + CUT + L("""
응.
어
네
안녕하세요.
한국어
어제 친구를 만났는데
뭐가 필요
담요
그거 좋더라
어, 좋아요. 어떻게 만들어
"""))

print("── ④ 앱에 실린 대화문(말투가 정해진 온전한 말)에 대고 — 만든 표와 상관없는 자료")
n = 0; hit = []
for f in sorted(glob.glob("idc_corpus/*.json")):
    for it in json.load(io.open(f, encoding="utf-8")).get("items", []):
        by = collections.defaultdict(list)
        for l in it["script"]:
            by[l["speaker"]].append(l["text"])
        for ls in by.values():
            c = collections.Counter(x for t in ls for x in NS["_slip_levels"](t) if x != "set")
            if not c:
                continue
            want = c.most_common(1)[0][0]
            for t in ls:
                n += 1
                lv = [x for x in NS["_slip_levels"](t, want) if x != "set"]
                if lv and slip(t, want) == "slip" and ("banmal" in lv) != (want == "banmal"):
                    hit.append((it["id"], t))
ok(f"대화문 {n}줄 가운데 존대·반말을 잘못 가린 것이 없다", n > 250 and not hit, hit[:4])

print("── ⑤ 대화 속에서 — 언제 울리고 언제 안 울리나 (서버의 그 함수를 그대로 돌린다)")


def session(want, scaf=2):
    """main.py 의 _slip_* 를 꺼내 가짜 연결에 물린다"""
    segs = [ast.get_source_segment(SRC, n, padded=True) for n in ast.walk(TREE)
            if isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef)) and n.name in ("_slip_tell", "_slip_check", "_slip_arm")]
    init = re.search(r'    slip = \{"buf".*?\}[^\n]*\n', SRC, re.S).group(0)

    class WS:
        def __init__(self): self.out = []
        async def send_text(self, x): self.out.append(json.loads(x))
    ns = dict(NS); ws = WS(); st = {"turns": 0}
    ns.update(websocket=ws, scaf_level=scaf, want_level=want, idc_state={"intv_at": 0.0}, _user_turns=lambda: st["turns"], print=lambda *a, **k: None)
    exec("if True:\n" + init + "\n" + "\n\n".join(segs), ns)
    return ns, ws, st


async def say(ns, st, *parts, late=(), ai="네, 그렇군요.", quick=True):
    """학습자가 말하고(조각조각 받아쓰기) 호아랑이 답한다 — gemini_to_client 와 같은 차례로"""
    sl = ns["slip"]; st["turns"] += 1
    sl.update(talking=True, ai_on=False, ai="", said="")
    for x in parts:
        sl["buf"] += x
        if sl["ai_on"]:
            ns["_slip_arm"]()
    sl["talking"] = False
    if not sl["ai_on"] and not sl["talking"]:
        sl["ai_on"] = True; ns["_slip_arm"]()
    for x in late:                       # 끝 조각이 호아랑의 첫 소리보다 늦게 온다
        await asyncio.sleep(0.3); sl["buf"] += x; ns["_slip_arm"]()
    if not ns["_STYLE_WORD"].search(sl["ai"]):
        sl["ai"] += ai
        said = sl["said"] + sl["buf"]
        if said.strip() and ns["_STYLE_WORD"].search(sl["ai"]) and not ns["_STYLE_WORD"].search(said) and ns["_speech_slip"](said, ns["want_level"]) != "ok":
            await ns["_slip_tell"]("호아랑이 말로 짚음")
    if quick:
        if sl["buf"].strip():
            ns["_slip_arm"](0)
        await asyncio.sleep(0); await asyncio.sleep(0)
    else:
        await asyncio.sleep(1.1)
    sl.update(ai="", ai_on=False)


async def run():
    # 세 말투에 같은 이야기를 — 어긴 말 · 지킨 말
    for want, wrong, right in (("banmal", "저는 학생이에요.", "응, 알겠어."), ("polite", "나는 학생이야.", "네, 알겠어요."), ("formal", "한국어를 배워요.", "네, 배우고 있습니다.")):
        ns, ws, st = session(want)
        await say(ns, st, wrong)
        ok(f"{NS['LV_SHORT'][want]}: 어긴 그 차례에 바로 울린다", len(ws.out) == 1 and ws.out[0] == {"type": "style_slip", "want": want}, ws.out)
        await say(ns, st, right); await say(ns, st, right)
        ok(f"{NS['LV_SHORT'][want]}: 지키면 안 울린다", len(ws.out) == 1, ws.out)
        fired = []
        for i in range(30):
            n0 = len(ws.out); await say(ns, st, wrong)
            if len(ws.out) > n0:
                fired.append(st["turns"])
        g = [1] + fired
        ok(f"{NS['LV_SHORT'][want]}: 내내 어겨도 사이가 점점 벌어지고 여섯 번을 넘지 않는다 {g}", len(ws.out) <= 6 and all(b - a <= c - b for a, b, c in zip(g[1:], g[2:], g[3:])), g)
        ok(f"{NS['LV_SHORT'][want]}: 어긴 차례는 모두 센다(연구 자료)", ns["slip"]["seen"] == 31, ns["slip"]["seen"])

    ns, ws, st = session("polite")
    await say(ns, st, "저는 어제 친구를 만났어", late=["요."], quick=False)
    ok("끝 조각 「요」가 늦게 와도 잘못 울리지 않는다", not ws.out, ws.out)
    await say(ns, st, "어제 친구를 만났어.", quick=False)
    ok("진짜 반말이면 울린다", len(ws.out) == 1)

    ns, ws, st = session("polite")
    await say(ns, st, "한국어.", ai="우리 지금 존댓말로 말하기로 했죠? 다시 말해 볼래요?")
    ok("호아랑이 말로 짚으면(소리를 직접 들었다) 화면도 같이 알린다", len(ws.out) == 1)
    await say(ns, st, "반말이 뭐예요?", ai="반말은 친구한테 쓰는 말이에요.")
    ok("학습자가 먼저 꺼낸 이야기면 울리지 않는다", len(ws.out) == 1)
    ns, ws, st = session("banmal")
    await say(ns, st, ai="안녕! 우리 반말로 편하게 얘기하자!")
    ok("학습자가 말하기 전, 호아랑의 첫인사에 「반말」이 있어도 울리지 않는다", not ws.out, ws.out)
    await say(ns, st, "응, 좋아.", ai="그치? 우리 반말하니까 편하다!")
    ok("맞게 말했는데 호아랑이 지나가며 「반말」이라고 해도 울리지 않는다", not ws.out, ws.out)

    ns, ws, st = session("banmal", scaf=0)
    await say(ns, st, "저는 학생이에요."); await say(ns, st, "네, 좋아요.")
    ok("「호아랑 도움: 없음」이면 울리지 않는다(세기는 한다)", not ws.out and ns["slip"]["seen"] == 2, (ws.out, ns["slip"]["seen"]))
    ns, ws, st = session("formal")
    await say(ns, st, "저는 학생이에요.")
    ok("요소 넛지와 겹치지 않게 그쪽 시계를 민다", ns["idc_state"]["intv_at"] > 0)

asyncio.run(run())

print("── ⑥ 이어 붙인 자리")
ok("학습자가 말하는 동안에는 보지 않는다", 'slip.update(talking=True, ai_on=False, ai="", said="")' in SRC and 'and not slip["ai_on"] and not slip["talking"]' in SRC)
ok("도움말과 같은 말투 값을 쓴다", "_mine = want_level" in SRC and SRC.count("want_level = (") == 1)
ok("쓰기로 한 말투는 페이더(또는 주제 대화에서 고른 말투)가 정한다", re.search(r'want_level = \("banmal" if rp_style == "banmal" else\s*"polite" if rp_style == "polite" else _speech_of\(d, p\)\)', SRC))
ok("결과에 실어 보낸다(어긴 차례 · 알린 횟수)", '"styleSlip": {"seen": slip["seen"], "told": slip["n"]}' in SRC)
ok("/version 에서 볼 수 있다(학습자의 말은 싣지 않는다)", '"slip": dict(_slip_dx)' in SRC and "last" not in NS["_slip_dx"])

print("\n" + (f"❌ {bad}개" if bad else "✅ 모두 통과"))
raise SystemExit(1 if bad else 0)
