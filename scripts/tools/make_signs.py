"""Render sign, banner and billboard atlases with headless Chrome (correct Urdu/Sindhi shaping).
Shop names come from reference/street-bazaar.md; lettering and layouts are original."""
import random, subprocess, sys, tempfile
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "data"))
from register import FIRST_CELL, load  # noqa: E402
R = Path(__file__).resolve().parents[2]; F = (R / "assets/fonts").as_uri(); T = R / "game/assets/textures"
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"; rng = random.Random(7)
S = [("Madina Shopping Center","مدینہ شاپنگ سینٹر"),("Harmain Super Store","حرمین سپر اسٹور"),("Bilal Book Store","بلال بک اسٹور"),("Babu Paint Store","بابو پینٹ اسٹور"),
("Adil Medical Store","عادل میڈیکل اسٹور"),("Memon Electronics","میمن الیکٹرونکس"),("Bughio Market","ٻگهيو مارڪيٽ"),("Khanzada Mobile Zone","خانزادہ موبائل زون"),
("White Rose Restaurant","وائٹ روز ریسٹورنٹ"),("Al Safe Super Market","السیف سپر مارکیٹ"),("Dawood Super Store","داؤد سپر اسٹور"),("Pansar Store","پنسار اسٹور"),
("Qalandari Medical Store","قلندری میڈیکل اسٹور"),("Zulfiquare Store","ذوالفقار اسٹور"),("Murk General Store","مرڪ جنرل اسٽور"),("Khera Market","کھیڑا مارکیٹ"),
("Soomro Communication","سومرو کمیونیکیشن"),("Hanif M General Store","حنیف جنرل اسٹور"),("Sunny Murgi Wala","سنی مرغی والا"),("Mehboob Samo Market","محبوب سمو مارڪيٽ"),
("Shahzaib Boot House","شاہزیب بوٹ ہاؤس"),("Abrar Market","ابرار مارکیٹ"),("Imtiaz Mobile Zone","امتیاز موبائل زون"),("Sarafa Jewellers","صرافہ جیولرز"),
("Kounj Cosmetics","کونج کاسمیٹکس"),("Gotam Shoes","گوتم شوز"),("Dubai Shopping Center","دبئی شاپنگ سینٹر"),("Danyal General Store","دانیال جنرل اسٹور"),
("Bismillah Motor Workshop","بسم اللہ موٹر ورکشاپ"),("Shah Noorani Autos","شاہ نورانی آٹوز"),("Arham Computers","ارحم کمپیوٹرز"),("Jalbani Market","جلباڻي مارڪيٽ"),
("Sindh Cloth House","سنڌ ڪلاٿ هائوس"),("Ajrak & Topi Center","اجرڪ ۽ ٽوپي سينٽر"),("Sakrand Sweets","سکرنڈ سویٹس"),("Quetta Tea Hotel","کوئٹہ ہوٹل"),
("Station Tailors","اسٹیشن ٹیلرز"),("Shahi Bakery","شاہی بیکری"),("Mehran Tyre Shop","مهراڻ ٽائر شاپ"),("Hyderabad Bangles","حیدرآباد چوڑیاں"),
("Karachi Biryani","کراچی بریانی"),("Kisan Seeds & Fertilizer","ڪسان ٻج ۽ ڀاڻ"),("Al Madina Hardware","المدینہ ہارڈویئر"),("Sindh Photo Studio","سنڌ فوٽو اسٽوڊيو"),
("Lucky Hair Salon","لکی ہیئر سیلون"),("New Star Opticians","نیو اسٹار آپٹیشنز"),("Faisal Crockery","فیصل کراکری"),("Rehman Cycle Works","رحمان سائیکل ورکس"),
("City Gas & Stove","سٹی گیس اینڈ چولہا"),("Sakrand Solar","سکرنڈ سولر"),("Punjab Steel House","پنجاب اسٹیل ہاؤس"),("Chandni Garments","چاندنی گارمنٹس"),
("Bhittai Book Depot","ڀٽائي بوڪ ڊپو"),("Sada Bahar Juice","سدا بہار جوس"),("Dates & Dry Fruit","کھجور اور خشک میوہ"),("Milk & Yogurt Shop","دودھ دہی کی دکان"),
("National Battery House","نیشنل بیٹری ہاؤس"),("Fresh Chicken","تازہ چکن"),("Kids Toys Center","کڈز ٹوائز سینٹر"),("Al Noor Fans","النور فینز"),
("Old Sakrand Kiryana","پراڻو سڪرنڊ ڪرياڻو"),("Paan & Cold Corner","پان اینڈ کولڈ کارنر"),("Sewing Machine Repair","سلائی مشین مرمت"),("Rent-a-Van Sakrand","رینٹ اے وین سکرنڈ")]
assert len(S) == FIRST_CELL
REAL = [e for e in load() if e["new"]]; COLS, ROWS = 8, 24  # keep in step with the atlas size in src/render/shaders.ts
assert len(S) + len(REAL) <= COLS * ROWS, "the sign atlas is full"
PAL = [("#0b4fa8","#0a2f6b","#fff","#ffe14a"),("#c51f1f","#7d0f12","#fff","#ffe14a"),("#0c7a3e","#054a24","#fff","#ffe99a"),("#ffd21e","#ffb400","#b3121a","#123a8c"),
("#f6f3ea","#dcd6c4","#b3121a","#0b4fa8"),("#e85a12","#b33a05","#fff","#fff3b0"),("#7b1f6e","#47103f","#ffe14a","#fff"),("#0aa0b5","#056476","#fff","#fff7b0"),("#1a1a1f","#000","#ffcc33","#ff5a3c"),("#e9f5ff","#a9d8f5","#0b4fa8","#c51f1f")]
CSS = f"""@font-face{{font-family:N;src:url({F}/NotoNastaliqUrdu.ttf);font-weight:400 700}}@font-face{{font-family:A;src:url({F}/NotoSansArabic.ttf);font-weight:100 900}}
@font-face{{font-family:X;src:url({F}/Anton-Regular.ttf)}}@font-face{{font-family:S;src:url({F}/NotoSans.ttf);font-weight:100 900}}
*{{box-sizing:border-box;margin:0}}body{{overflow:hidden}}.g{{display:grid}}.c{{position:relative;overflow:hidden;display:flex;align-items:center;justify-content:center;border:6px solid #0003}}
.ur{{white-space:nowrap}}.en{{font-family:X;letter-spacing:2px;text-transform:uppercase;white-space:nowrap}}
.c:after{{content:'';position:absolute;inset:0;background:linear-gradient(#fff2,transparent 25%,transparent 60%,#6b4a1a55),repeating-linear-gradient(90deg,#0000 0 170px,#00000012 170px 173px)}}"""
FIT = "<script>document.fonts.ready.then(()=>{document.querySelectorAll('[data-w]').forEach(e=>{let s=parseFloat(getComputedStyle(e).fontSize),w=+e.dataset.w;while(e.scrollWidth>w&&s>12){s-=2;e.style.fontSize=s+'px'}})})</script>"
SD = set("ٻڀٺٽڦڄڃڇڏڌڊڍڙڪڳڱڻ۽")
def ur(t, size, col, w):
    sd = any(ch in SD for ch in t)
    return f'<div class=ur data-w={w} dir=rtl style="max-width:{w}px;font:700 {int(size*(1.15 if sd else .8))}px/{1.5 if sd else 2.1} {"A" if sd else "N"};color:{col};text-shadow:3px 3px 0 #0005">{t}</div>'
OFFICE = {"office": ("#0c5a34", "#06351e", "#fff", "#ffe99a"), "bank": ("#f4f4ef", "#d9dbd6", "#1d3b63", "#4a4f58"), "school": ("#143f7a", "#0a2650", "#fff", "#ffe14a"), "medical": ("#f4fbf5", "#cfe9d6", "#0a7a3c", "#c51f1f"), "clinic": ("#f4fbf5", "#cfe9d6", "#0a7a3c", "#c51f1f")}
def sign(i, en, u, kind=""):
    a, b, c1, c2 = PAL[(i * 7 + i // 10) % len(PAL)]; k = i % 4
    if kind in OFFICE: (a, b, c1, c2), k = OFFICE[kind], 0
    deco = f'<div style="position:absolute;{"left" if i%2 else "right"}:-40px;top:-60px;width:220px;height:380px;background:{c2};opacity:.28;transform:rotate(18deg)"></div>'
    phone = f'<div style="position:absolute;bottom:8px;left:14px;font:700 24px S;color:{c1};opacity:.9">Sakrand, Sindh</div>' if k in (0, 3) else ""
    if k == 0: inner = f'<div style="text-align:center">{ur(u,84,c1,900)}<div class=en data-w=900 style="font-size:46px;color:{c2};margin-top:-8px">{en}</div></div>'
    elif k == 1: inner = f'<div style="display:flex;gap:30px;align-items:center"><div class=en data-w=430 style="max-width:430px;font-size:64px;color:{c2}">{en}</div>{ur(u,92,c1,470)}</div>'
    elif k == 2: inner = f'<div style="margin-bottom:62px">{ur(u,100,c1,940)}</div><div class=en style="position:absolute;bottom:0;left:0;right:0;background:{c2};color:{a};text-align:center;font-size:34px;line-height:48px">{en}</div>'
    else: inner = f'<div style="text-align:center"><div class=en data-w=940 style="font-size:104px;line-height:112px;color:{c1};text-shadow:4px 4px 0 #0005">{en}</div>{ur(u,56,c2,900)}</div>'
    return f'<div class=c style="width:1024px;height:256px;background:linear-gradient({a},{b})">{deco}{inner}{phone}</div>'
AJ = "background-color:#7a1420;background-image:radial-gradient(circle at 32px 32px,#fff 0 5px,#0d1d4f 6px 16px,#fff 17px 19px,transparent 20px),repeating-linear-gradient(45deg,#0d1d4f 0 6px,transparent 6px 45px);background-size:64px 64px,auto"
BN = [("سکرنڈ فیسٹیول","SAKRAND FESTIVAL","#c51f1f"),("کرکٹ ٹورنامنٹ","COLONY CRICKET TOURNAMENT","#0c7a3e"),("داخلے جاری ہیں","SCHOOL ADMISSIONS OPEN","#0b4fa8"),("خوش آمدید سکرنڈ","WELCOME TO SAKRAND","#0aa0b5"),
("صاف سکرنڈ، سرسبز سکرنڈ","CLEAN SAKRAND, GREEN SAKRAND","#1d8a3a"),("ڪمند جي موسم","SUGARCANE SEASON","#e8a012"),("ٹریفک قوانین کی پابندی کریں","DRIVE SAFELY","#7b1f6e"),("اجرڪ ڏهاڙو","AJRAK DAY","#7a1420")]
BB = [("سکرنڈ شوگر سیزن","FRESH CANE. SWEET HARVEST.","#2c7a34"),("وائٹ روز ریسٹورنٹ","WHITE ROSE RESTAURANT","#c51f1f"),("بلال بک اسٹور","BACK TO SCHOOL AT BILAL BOOKS","#0b4fa8"),("اجرڪ ميلو","AJRAK MELA","#7a1420"),
("ہیلمٹ پہنیں","WEAR A HELMET","#e85a12"),("سکرنڈ سولر","POWER FROM THE SINDH SUN","#0a6f8a"),("زرعی یونیورسٹی","CARE FOR YOUR LIVESTOCK","#1d6a4a"),("کیلا منڈی","BANANA & FRUIT MARKET","#d29a00")]
def banner(u, e, c): return f'<div class=c style="width:2048px;height:256px;background:{c}"><div style="position:absolute;left:0;top:0;bottom:0;width:190px;{AJ}"></div><div style="position:absolute;right:0;top:0;bottom:0;width:190px;{AJ}"></div><div style="display:flex;gap:70px;align-items:center"><div class=en data-w=800 style="max-width:800px;font-size:96px;color:#fff">{e}</div>{ur(u,120,"#ffe99a",760)}</div></div>'
def bill(u, e, c): return f'<div class=c style="width:1024px;height:512px;background:radial-gradient(circle at 80% 20%,#fff5,transparent 45%),linear-gradient(160deg,{c},#101820)"><div style="position:absolute;left:0;right:0;bottom:0;height:64px;{AJ}"></div><div style="text-align:center;margin-top:-50px">{ur(u,150,"#fff",960)}<div class=en data-w=960 style="font-size:78px;color:#ffe14a">{e}</div></div></div>'
def shot(name, cols, w, h, cells, scale=1):
    html = f"<meta charset=utf-8><style>{CSS}</style><div class=g style='grid-template-columns:repeat({cols},max-content)'>{''.join(cells)}</div>{FIT}"
    with tempfile.TemporaryDirectory() as d:
        p = Path(d, "a.html"); p.write_text(html, encoding="utf8")
        subprocess.run([CHROME, "--headless=new", f"--user-data-dir={d}/u", "--hide-scrollbars", f"--force-device-scale-factor={scale}", "--virtual-time-budget=8000", f"--window-size={w},{h}", f"--screenshot={T/name}", p.as_uri()], check=True, stderr=subprocess.DEVNULL, timeout=120)
    print(name, (T / name).stat().st_size // 1024, "KB")
T.mkdir(parents=True, exist_ok=True)
cells = [sign(i, *s) for i, s in enumerate(S)] + [sign(FIRST_CELL + i, e["name"], e["name_sd"] if i % 3 == 1 else e["name_ur"], e["kind"]) for i, e in enumerate(REAL)]
cells += ['<div class=c style="width:1024px;height:256px;background:#777"></div>'] * (COLS * ROWS - len(cells))
shot("sign_atlas.png", COLS, COLS * 1024, ROWS * 256, cells, .5)
shot("banner_atlas.png", 1, 2048, 2048, [banner(*b) for b in BN])
shot("billboard_atlas.png", 2, 2048, 2048, [bill(*b) for b in BB])
