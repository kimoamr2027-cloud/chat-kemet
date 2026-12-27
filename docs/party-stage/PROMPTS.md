# برومبتات صور «حفلة المسرح» (اسم مؤقت)

انسخ كل برومبت زي ما هو في أداة الصور (الإنجليزي بيطلع نتايج أحسن).
**مهم علشان الشخصيات تطلع شبه بعض:** ابدأ بأول شخصية، ولما تعجبك ارفعها كمرجع (reference) مع باقي البرومبتات، أو استخدم نفس الـ seed.

## المقاسات والتسليم
- كل شخصية: **مربع 1024×1024، خلفية شفافة (PNG)**، الشخصية في النص وواخدة حوالي ٨٠٪ من الصورة، رجليها قريبة من تحت.
- لكل شخصية صورتين: **واقفة** (idle) و**بترقص** (dance). لو الأداة بتعمل فيديو، فيديو رقص ٣ ثواني بخلفية خضرا صافية (#00FF00) يبقى أحسن.
- الخلفية: **1080×1920 طولي** من غير شخصيات ولا كتابة.
- سمّي الملفات زي الجدول تحت، وابعتهم في zip.

## الستايل المشترك (بيتحط في آخر كل برومبت شخصية)
```
cute chibi 3D cartoon character, big head small body, big shiny eyes, soft rounded shapes, vibrant saturated colors, glossy toy-like materials, soft studio lighting with gentle rim light, mobile casual game art style, full body, centered, standing on invisible ground, isolated on transparent background, no text, no logo, no watermark, no shadow under feet
```

## الشخصيات الـ٨

| الملف | الشخصية | المكسب | البرومبت (+ الستايل المشترك) |
|---|---|---|---|
| `big4` | تنين ذهبي (الأندر) | ×45 | `a small friendly golden dragon with tiny wings, wearing a jeweled crown and a red velvet cape, proud confident pose,` |
| `big3` | دب باندا | ×25 | `a chubby panda wearing big golden headphones and a gold chain, cool smile, thumbs up,` |
| `big2` | فيل | ×15 | `a baby elephant wearing a sparkly purple party jacket and a bow tie, trunk raised happily,` |
| `big1` | قرد دي جي | ×10 | `a playful monkey DJ wearing a backwards cap and sunglasses, holding a small turntable,` |
| `small4` | بطريق | ×5 | `a tiny penguin wearing a red bow tie and a party hat, flapping wings excitedly,` |
| `small3` | بومة | ×5 | `a round little owl wearing big round glasses and a tiny graduation cap, winking,` |
| `small2` | كتكوت | ×5 | `a fluffy yellow baby chick wearing a tiny crown made of flowers, cheerful jumping pose,` |
| `small1` | قطة | ×5 | `a cute orange kitten wearing a pink scarf and holding a little microphone, singing,` |

**صورة الرقص لكل شخصية:** نفس البرومبت + `dancing energetically, one arm up, joyful expression, motion pose` وسمّيها `big4_dance` … إلخ.

## الخلفية والمسرح
- `bg` (الخلفية):
```
vertical mobile game background, magical night party in a fantasy garden, glowing paper lanterns and string lights, colorful confetti in the air, starry purple-blue sky with a big moon, soft hills and trees in the distance, festive and cheerful, empty center area for a stage, no characters, no text, 3D cartoon casual game style, 1080x1920
```
- `stage` (المسرح الدايري في النص، خلفية شفافة):
```
a round wooden party stage seen from slightly above, golden trim, small spotlights around the edge, warm glowing top surface, decorated with tiny flowers and lights, isolated on transparent background, 3D cartoon casual game style, no text
```
- `spotlight` (نور المسرح، خلفية شفافة):
```
a soft cone of white-pink stage spotlight beam from above with sparkles, isolated on transparent background, glow effect, no text
```

## الأيقونة والشعار
- `icon` (أيقونة مركز الألعاب، 512×512):
```
mobile game app icon, a golden dragon and a panda dancing on a glowing round party stage with confetti, rounded square, vibrant colors, 3D cartoon style, no text
```
- `logo` (الشعار): الأحسن نكتبه أنا بخط عربي، فمش لازم صورة. لو حابب صورة: `colorful playful 3D game title lettering, empty banner shape with confetti, no letters, transparent background`.

## الفيش (اختياري، أنا عامل فيش بالكود)
```
set of 4 round casino-style party chips, colors green, blue, purple, gold, glossy 3D, top view, transparent background, no numbers, no text
```

## ملحوظات
- ماتستخدمش صور من لعبتهم ولا تحطها كمرجع.
- لو حابب حيوانات تانية غير اللي فوق، غيّر الوصف بس وخلي الستايل المشترك زي ما هو.
- الأحسن الشخصيات الكبيرة (big) تبان أفخم وأكبر شوية من الصغيرين (small).
