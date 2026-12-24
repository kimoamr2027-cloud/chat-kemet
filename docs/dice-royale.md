# 🎲 ملك النرد (Dice Royale) — معاينة محلية

- المسار: `#/lab/dice-royale` (مش مربوط بأي صفحة، ومش محتاج تسجيل دخول).
- **محاكاة على الجهاز بس**: مفيش اتصال بالسيرفر، ولا بالمحفظة، ولا بالهدايا. الرصيد الترفيهي (١٠٠٬٠٠٠) محفوظ على الجهاز في localStorage وبيتعمله إعادة ضبط من الزرار.

## الملفات
- `src/gamecenter/games/diceRoyale/rules.js` — القواعد والمضاعفات والتسوية، والنرد العادل (crypto.getRandomValues + رفض القيم ≥252 علشان مايبقاش فيه تحيّز).
- `src/gamecenter/games/diceRoyale/engine.js` — دورة الجولة: OPEN ٣٥ث → LOCKED ١ث → ROLLING ٣ث → RESULT ٥ث. تسجيل بمفتاح طلب (idempotency)، وإلغاء قبل الإغلاق بس، وتسوية مرة واحدة لكل جولة، واستعادة بعد الغياب.
- `src/gamecenter/games/diceRoyale/DiceRoyale.jsx` + `dice-royale.css` — الواجهة (عربي RTL / إنجليزي LTR، والصوت، والقواعد، وآخر ١٠ نتائج).
- `public/games/dice-royale/` — النرد الستة، والأيقونة، والخلفية، والصينية، والكوين، وصوت الرمي.
- `tests/diceRoyale.test.mjs` — `node tests/diceRoyale.test.mjs`.

## اللي لسه محتاج علشان يبقى أونلاين مركزي (محتاج موافقة)
1. Collections جديدة في PocketBase: جولات (`dice_rounds`)، وتوقعات (`dice_bets`)، و ledger منفصل للكوينز الترفيهية (`fun_ledger` / `fun_wallets`). منفصلة تمامًا عن `wallets` و `coinlog`.
2. Hook على السيرفر: cron بيفتح ويقفل الجولة ويرمي النرد بـ `$security.randomStringWithAlphabet` / crypto، ويسوّي في transaction واحدة، مع idempotency key لكل طلب ومعرّف جولة فريد.
3. Routes: place / cancel / state، والتحقق من الوقت والقيمة على السيرفر بس، و rate limit.
4. لوحة إدارة: تشغيل/إيقاف، والمدة، والقيم، وحدود الرصيد، وسجل الجولات. من غير أي تحكم في النتايج.
