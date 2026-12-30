# -*- coding: utf-8 -*-
"""v169test.py — 노토 이모지 그림 파일·라이선스·로드아이콘·버전 (v169)

  ① 그림 133개는 한 장(static/emoji/noto.webp, 12칸 × 12줄, 칸마다 128px)에 묶여 있다
     — 깃허브 웹 올리기는 한 번에 100개까지라 낱장 133개로는 못 올린다
  ② 화면(app.html)의 NOTO_KEYS 순서대로 칸이 놓였다(원본과 한 점까지 같다)
  ③ 앱과 서버 요소 아이콘에 쓰인 이모지(국기·글자 기호 빼고)는 모두 그림이 있다
  ④ 라이선스 — 노토(OFL·Apache 전문), 로드아이콘(무료 확인·출처 표기)
  ⑤ 서버 버전·캐시 이름 v169 이상, 정적 파일은 /static 으로 나간다
"""
import os, re, sys
from PIL import Image

bad = 0
def ok(msg, cond, extra=""):
    global bad
    print(("  ✅ " if cond else "  ❌ ") + msg + ("" if cond else f"   {extra}"))
    if not cond:
        bad += 1

html = open("app.html", encoding="utf-8").read()
main = open("main.py", encoding="utf-8").read()
sw = open("static/sw.js", encoding="utf-8").read()

print("── ① 그림 한 장")
m = re.search(r'const NOTO_KEYS = "([^"]+)"\.split', html)
keys = m.group(1).split() if m else []
files = keys
sp = Image.open("static/emoji/noto.webp")
ok("noto.webp — 무손실 WebP, 1536×1536(12칸 × 12줄 × 128px)", sp.format == "WEBP" and sp.size == (1536, 1536))
ok("static/emoji 에는 그림 한 장 + 라이선스뿐(낱장 없음)", sorted(os.listdir("static/emoji")) == ["LICENSE.txt", "noto.webp"], os.listdir("static/emoji"))
ok("400KB 아래", os.path.getsize("static/emoji/noto.webp") < 400 * 1024, os.path.getsize("static/emoji/noto.webp"))
ok("NOTO_KEYS 133개, 코드포인트(소문자 16진수) 정렬", len(keys) == 133 and keys == sorted(keys)
   and all(re.fullmatch(r"[0-9a-f]{4,5}(-[0-9a-f]{4,5})*", k) for k in keys))

print("── ② 칸 순서 = NOTO_KEYS 순서")
orig = "호아랑 이모티콘/노토_원본"
if os.path.isdir(orig):
    names = sorted(f[:-4] for f in os.listdir(orig) if f.endswith(".png"))
    ok("원본 이름 = NOTO_KEYS", names == keys, set(names) ^ set(keys))
    spr = sp.convert("RGBA"); diff = []
    for i, k in enumerate(keys):
        cell = spr.crop(((i % 12) * 128, (i // 12) * 128, (i % 12) * 128 + 128, (i // 12) * 128 + 128))
        if cell.tobytes() != Image.open(f"{orig}/{k}.png").convert("RGBA").tobytes():
            diff.append(k)
    ok("133칸 모두 원본과 한 점까지 같다(고치지 않음)", not diff, diff[:5])
else:
    print("  (원본 폴더가 없어 건너뜀 — 배포 폴더에서 돌릴 때)")
m2 = re.search(r'const NOTO_TEXT_DEFAULT = new Set\("([^"]+)"', html)
td = set(m2.group(1).split()) if m2 else set()
ok("글자 모양이 기본인 기호 15개(⚙ ▶ ⬆ ⏸ 🎙 …)는 FE0F 가 있을 때만", td == {"1f399", "1f39a", "1f5c2", "1f5e3", "1f5fa", "2328", "23f8",
   "25b6", "2600", "2699", "26a0", "270c", "270f", "2764", "2b06"}, td)

print("── ③ 앱에 쓰인 이모지는 모두 그림이 있다")
try:
    import regex
    want = set()
    body = re.sub(r"[\U0001F1E6-\U0001F1FF]", "", html)
    for g in regex.findall(r"\p{Emoji_Presentation}|\p{Extended_Pictographic}️", body):
        k = "-".join(f"{ord(c):x}" for c in g if ord(c) != 0xFE0F)
        if re.fullmatch(r"1f3f[b-f]", k):
            continue
        want.add(k)
    for e in re.findall(r'"emoji":\s*"([^"]+)"', main):
        want.add("-".join(f"{ord(c):x}" for c in e if ord(c) != 0xFE0F))
    miss = sorted(want - set(files))
    ok("빠진 그림 없음", not miss, " ".join(chr(int(k, 16)) for k in miss))
except ImportError:
    print("  (regex 모듈이 없어 건너뜀 — pip install regex)")

print("── ④ 라이선스·출처")
lic = open("static/emoji/LICENSE.txt", encoding="utf-8").read()
ok("노토 — 저작권 문구 + OFL 1.1 전문 + Apache 2.0 전문", "Copyright 2013 Google LLC" in lic
   and "SIL OPEN FONT LICENSE Version 1.1" in lic and "TERMS AND CONDITIONS FOR USE, REPRODUCTION, AND DISTRIBUTION" in lic)
ok("노토 — 받은 곳(공식 저장소)과 바꾼 것(한 장으로 묶음·그림은 그대로)을 적었다", "github.com/googlefonts/noto-emoji" in lic
   and "lossless format conversion only" in lic and "images unmodified" in lic)
LORD = ["wired-flat-1730-ladder-hover-pinch.webp", "doodle-color-4084-message-dots-hover-pinch.webp",
        "doodle-color-981-avatars-chatting-hover-conversation.webp"]
bad_l = []
for f in LORD:
    pth = f"static/lordicon/{f}"
    im = Image.open(pth)
    if not (im.format == "WEBP" and im.size == (128, 128) and getattr(im, "n_frames", 1) > 1 and im.info.get("loop") == 0):
        bad_l.append((f, im.format, im.size, getattr(im, "n_frames", 1), im.info.get("loop")))
    orig = f"호아랑 이모티콘/로드아이콘/{f}"
    if os.path.isfile(orig) and open(orig, "rb").read() != open(pth, "rb").read():
        bad_l.append((f, "원본과 다름"))
ok("로드아이콘 셋 — 128px 움직이는 WebP, 계속 반복(loop 0), 받은 그대로", not bad_l, bad_l)
ok("static/lordicon 에 옛 GIF 가 남지 않았다", sorted(os.listdir("static/lordicon")) == sorted(["README.txt"] + LORD), os.listdir("static/lordicon"))
rd = open("static/lordicon/README.txt", encoding="utf-8").read()
ok("로드아이콘 — 세 아이콘 모두 무료(FREE) 확인·출처 표기 안내", rd.count("Plan type: FREE") == 3 and "Animated icons by Lordicon.com" in rd)
ok("만드는 데 쓴 것들에 두 출처", "Noto Emoji — Copyright 2013 Google LLC" in html and ">Animated icons by Lordicon.com</a>" in html)

print("── ⑤ 버전·배포")
v = re.search(r'^APP_VERSION = "v(\d+)"', main, re.M)
ok("서버 버전 v169 이상", bool(v) and int(v.group(1)) >= 169)
c = re.search(r"const CACHE_NAME = 'hoarang-v(\d+)';", sw)
ok("캐시 이름 v169 이상", bool(c) and int(c.group(1)) >= 169)
ok("정적 파일은 /static 으로 나간다(StaticFiles)", 'app.mount("/static", _Static(directory="static")' in main and "class _Static(StaticFiles):" in main)
ok("화면은 /static/emoji/noto.webp?v=169 한 장을 부른다", 'const NOTO_URL = "url(/static/emoji/noto.webp?v=" + NOTO_V + ")";' in html
   and 'const NOTO_V = "169";' in html and "const NOTO_COLS = 12," in html)

print(f"\n💥 {bad}건 실패" if bad else "\n✅ 모두 통과")
sys.exit(1 if bad else 0)
