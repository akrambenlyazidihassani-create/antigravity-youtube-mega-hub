// Built-in high-detail SVG path presets for Fourier Epicycles Studio
// Each preset has a clean closed SVG path (`d`) suitable for 1D-separated Fourier DFT.

window.FOURIER_PRESETS = {
  france: {
    name: "France",
    subtitle: "drawn with Fourier epicycles",
    recommendedStyle: "tech",
    // Detailed mainland France silhouette (clockwise from Brittany)
    svg: `<svg viewBox="0 0 400 400" xmlns="http://www.w3.org/2000/svg">
      <path d="M 192,38 L 210,36 L 222,42 L 236,52 L 250,58 L 266,70 L 284,76 L 304,88 L 324,96 L 348,108 L 352,118 L 344,132 L 340,148 L 338,164 L 330,174 L 318,184 L 312,196 L 316,208 L 326,218 L 336,232 L 338,246 L 330,256 L 326,270 L 336,282 L 342,294 L 336,306 L 322,312 L 308,320 L 296,326 L 284,322 L 272,318 L 260,322 L 248,332 L 238,344 L 232,356 L 218,358 L 204,352 L 190,348 L 176,346 L 160,342 L 144,336 L 130,330 L 116,322 L 112,310 L 116,294 L 122,276 L 126,256 L 128,236 L 122,220 L 114,206 L 106,192 L 96,178 L 82,166 L 66,158 L 50,152 L 42,142 L 48,132 L 60,126 L 74,122 L 90,120 L 104,126 L 114,120 L 112,106 L 114,94 L 124,92 L 134,102 L 146,104 L 158,98 L 168,88 L 176,74 L 182,58 L 186,44 Z"/>
    </svg>`
  },
  seahorse: {
    name: "Seahorse",
    subtitle: "drawn with Fourier epicycles",
    recommendedStyle: "bytenesh",
    // Smooth iconic seahorse silhouette inspired by Video 2 (@bytenesh)
    svg: `<svg viewBox="0 0 300 440" xmlns="http://www.w3.org/2000/svg">
      <path d="M 148,28 L 158,18 L 164,30 L 176,22 L 180,36 L 194,34 L 194,48 L 204,56 L 204,68 L 258,66 L 266,64 L 268,78 L 260,80 L 208,82 L 198,94 L 196,112 L 208,128 L 216,152 L 214,180 L 204,208 L 188,236 L 176,262 L 172,286 L 176,308 L 186,328 L 192,350 L 186,374 L 170,394 L 146,404 L 120,400 L 100,384 L 90,362 L 92,338 L 104,320 L 122,312 L 140,316 L 152,328 L 154,344 L 146,356 L 132,358 L 124,348 L 126,336 L 136,334 L 140,342 L 136,348 L 130,346 L 132,340 L 122,338 L 116,350 L 122,366 L 138,374 L 156,368 L 166,352 L 164,332 L 154,312 L 142,292 L 136,268 L 132,244 L 122,226 L 106,204 L 96,184 L 84,174 L 94,162 L 82,150 L 94,138 L 86,124 L 100,114 L 96,98 L 112,92 L 112,74 L 124,62 L 132,46 L 140,34 Z"/>
    </svg>`
  },
  cat: {
    name: "Cat",
    subtitle: "drawn with Fourier epicycles",
    recommendedStyle: "bytenesh",
    svg: `<svg viewBox="0 0 360 400" xmlns="http://www.w3.org/2000/svg">
      <path d="M 148,54 L 132,22 L 162,40 L 196,40 L 226,22 L 210,54 L 224,72 L 226,98 L 214,118 L 204,130 L 224,156 L 236,192 L 238,236 L 232,282 L 246,274 L 266,256 L 284,230 L 294,200 L 292,174 L 280,158 L 292,148 L 308,162 L 316,190 L 310,224 L 294,260 L 268,290 L 236,312 L 232,346 L 238,366 L 216,368 L 208,348 L 206,318 L 178,322 L 154,322 L 148,350 L 154,368 L 130,368 L 126,344 L 122,298 L 114,250 L 118,200 L 134,158 L 154,130 L 144,118 L 132,98 L 134,72 Z"/>
    </svg>`
  },
  butterfly: {
    name: "Butterfly",
    subtitle: "drawn with Fourier epicycles",
    recommendedStyle: "tech",
    svg: `<svg viewBox="0 0 400 360" xmlns="http://www.w3.org/2000/svg">
      <path d="M 200,118 C 194,94 186,74 176,58 C 172,52 178,48 182,54 C 190,68 196,86 200,104 C 204,86 210,68 218,54 C 222,48 228,52 224,58 C 214,74 206,94 200,118 C 222,82 266,46 312,52 C 354,58 376,96 364,138 C 354,172 322,190 290,196 C 322,208 346,236 338,272 C 330,308 292,324 256,308 C 228,296 212,268 206,242 C 204,264 202,282 200,290 C 198,282 196,264 194,242 C 188,268 172,296 144,308 C 108,324 70,308 62,272 C 54,236 78,208 110,196 C 78,190 46,172 36,138 C 24,96 46,58 88,52 C 134,46 178,82 200,118 Z"/>
    </svg>`
  },
  treble: {
    name: "Music Note",
    subtitle: "drawn with Fourier epicycles",
    recommendedStyle: "tech",
    svg: `<svg viewBox="0 0 320 400" xmlns="http://www.w3.org/2000/svg">
      <path d="M 152,66 L 268,36 L 268,264 C 268,294 242,318 210,318 C 182,318 164,300 164,278 C 164,254 188,236 218,236 C 228,236 238,238 246,242 L 246,104 L 174,122 L 174,292 C 174,322 148,346 116,346 C 88,346 70,328 70,306 C 70,282 94,264 124,264 C 134,264 144,266 152,270 Z"/>
    </svg>`
  }
};
