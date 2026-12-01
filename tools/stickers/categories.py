# 🏷 تصنيفات ستيكرات كيمت (اتعملت بالعين من صور الستيكرات) — id: [تصنيفات]
CATS = ['love', 'romance', 'happy', 'laugh', 'friends', 'sad', 'angry', 'celebrate', 'magic', 'pharaohs', 'kings', 'exclusive']
L, R, H, LA, F, S, A, C, M, P, K, X = CATS
SEQ = {
  100: [LA, H, L, L, None, A, None, K, L, LA,  L, H, P, P, P, P, P, P, F, F,
        F, F, L, F, F, L, H, H, H, H,  F, S, LA, K, H, H, F, K, K, F,
        C, C, K, K, X, L, L, M, M, M, M, M,  C, C, C, M, H, F, H, LA, H, H,
        A, S, S, L, C, M, F, F, None, H],
  200: [H, H, LA, K, H, C, L, F, None, H,  S, A, A, None, None, S, LA, S, H, L,
        F, F, H, F, None, H, K, K, K, H,  K, H, L, A, A, F, F, None, LA, None,
        M, F, C, C, None, F, A, S, H, L],
  300: [K, L, LA, H, None, H, L, L, S, S, None, F,  None, A, H, None, S, C,
        P, P, P, P, C, K,  C, C, H, H, L, M,  F, F, H, F, F, F],
  400: [H, LA, L, K, None, A, None, None, H, H, L, L,  LA, L, LA, LA, None, H, H, F, H, F, F, None,
        L, H, M, C, P, L, P, K, P, L, P, H,  LA, L, P, P, P, P, P, P, P, P, C, C,
        M, M, M, M, M, M, M, M, M, P, K, K],
  500: [F, F, F, F, L, F, F, L, H, H, H,  F, F, F, H, F, F, F, C, C, C, C,  L, H, H, X, K, F, F, F, F, F, F],
  800: [F, F, F, F, F, F, F, F, F, F,  H, H, H, H, H, H, H, H, K, K,  L, L, L, K, K, K, R, R, H, H,  F, F, F, F, F, F, F, F, F, H,  H, F, F, H, F, H, H, H, F, H],
  600: [L, L, C, C, F, C, C, C, C, C, C, K, H, H, A, H, F, H, H, F, None, L, F, S, H, H, A, None, None],
}
# الكلام القديم (٥٠٠–٥٣٢) اتشال من اللوحة — ملفاته فاضلة علشان الرسايل القديمة
RETIRED = range(500, 533)
PACK_DEFAULT = {800: F, 100: P, 200: H, 300: P, 400: P, 500: F, 600: C, 700: R}
# الحب: كله حب + رومانسية، ومعاه تصنيفات زيادة
EXTRA = {144: [X, K], 143: [X], 426: [X], 711: [X], 734: [X], 735: [X], 103: [L], 328: [R], 301: [R], 306: [R], 206: [R], 219: [R], 249: [R]}
