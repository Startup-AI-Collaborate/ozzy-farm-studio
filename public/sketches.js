"use strict";
/* Line sketches to colour with a finger (400 x 300). Each part is one thing he can colour and Pip can name ("pink petals").
   Parts are listed back to front: a later part sits on top of an earlier one, and the first part fills the whole picture.
   A part is a list of closed shapes (SVG path data), so overlapping petals keep their own outlines. `ink` is drawn solid (eyes, a smile). */
(function (root) {
  const E = (x, y, rx, ry, rot) => {
    const a = (rot || 0) * Math.PI / 180, dx = +(rx * Math.cos(a)).toFixed(1), dy = +(rx * Math.sin(a)).toFixed(1), arc = "A" + rx + " " + ry + " " + (rot || 0) + " 1 1 ";
    return "M" + (x - dx) + " " + (y - dy) + arc + (x + dx) + " " + (y + dy) + arc + (x - dx) + " " + (y - dy) + "Z";
  };
  const O = (x, y, r) => E(x, y, r, r);
  const R = (x, y, w, h) => "M" + x + " " + y + "h" + w + "v" + h + "h" + -w + "Z";
  const ALL = R(0, 0, 400, 300);
  const petals = (x, y, d, rx, ry, n) => Array.from({ length: n }, (_, i) => { const a = i * 360 / n - 90, t = a * Math.PI / 180; return E(+(x + d * Math.cos(t)).toFixed(1), +(y + d * Math.sin(t)).toFixed(1), rx, ry, a); });

  const SKETCHES = [
    { id: "flower", title: "Flower", parts: [
      { n: "sky", d: [ALL] },
      { n: "sun", d: [O(62, 60, 34)] },
      { n: "grass", d: ["M-6 236L0 236Q100 205 200 230T400 222H406V306H-6Z"] },
      { n: "leaves", d: ["M208 170H224V272H208Z", "M208 250C172 252 142 232 134 198C172 196 204 214 208 250Z", "M224 250C260 252 290 232 298 198C260 196 228 214 224 250Z"] },
      { n: "petals", d: petals(216, 112, 54, 36, 27, 6) },
      { n: "middle", d: [O(216, 112, 31)] },
    ], ink: [] },
    { id: "butterfly", title: "Butterfly", parts: [
      { n: "sky", d: [ALL] },
      { n: "grass", d: ["M-6 262L0 262Q100 240 200 258T400 250H406V306H-6Z"] },
      { n: "wings", d: ["M192 138C168 62 96 20 60 48C24 78 56 160 192 160Z", "M208 138C232 62 304 20 340 48C376 78 344 160 208 160Z"] },
      { n: "little wings", d: ["M192 156C124 154 76 178 88 216C102 254 172 244 192 184Z", "M208 156C276 154 324 178 312 216C298 254 228 244 208 184Z"] },
      { n: "spots", d: [O(104, 92, 22), O(296, 92, 22), O(134, 200, 15), O(266, 200, 15)] },
      { n: "body", d: [E(200, 162, 15, 62), O(200, 92, 21)] },
    ], ink: [O(193, 90, 3), O(207, 90, 3)], line: ["M192 73Q184 48 168 42", "M208 73Q216 48 232 42", "M193 99Q200 105 207 99"] },
    { id: "fish", title: "Fish", parts: [
      { n: "water", d: [ALL] },
      { n: "sand", d: ["M-6 256L0 256Q90 232 190 252T400 244H406V306H-6Z"] },
      { n: "plant", d: ["M334 270C310 238 352 216 330 184C318 164 336 146 342 128C354 150 368 164 354 190C344 214 376 236 354 270Z"] },
      { n: "tail", d: ["M252 136L318 84C308 120 308 152 318 188Z"] },
      { n: "fins", d: ["M124 90C144 46 194 42 214 86Z", "M140 184C152 220 188 226 202 188Z"] },
      { n: "fish", d: ["M50 138C84 72 200 62 266 136C200 210 84 204 50 138Z"] },
      { n: "stripes", d: ["M144 85Q168 137 144 189L170 191Q194 137 170 83Z", "M204 92Q222 137 204 181L226 169Q240 137 226 105Z"] },
      { n: "bubbles", d: [O(44, 88, 13), O(66, 50, 17), O(34, 26, 10)] },
    ], ink: [O(96, 122, 7)], line: ["M66 152Q80 162 94 154"] },
    { id: "duck", title: "Duck", parts: [
      { n: "sky", d: [ALL] },
      { n: "sun", d: [O(338, 58, 34)] },
      { n: "cloud", d: ["M190 78C166 78 166 50 190 50C194 26 230 26 236 46C262 40 270 78 244 78Z"] },
      { n: "duck", d: ["M76 178C100 190 128 172 132 142C90 128 84 58 138 52C194 48 204 108 180 142C214 158 264 156 318 128C326 196 286 246 200 246C128 246 84 226 76 178Z"] },
      { n: "beak", d: ["M95 88C70 84 48 94 42 108C62 118 84 118 99 110Z"] },
      { n: "wing", d: ["M168 180C196 158 244 164 272 174C262 210 192 224 168 180Z"] },
      { n: "water", d: ["M0 222Q33 206 66 222T132 222T198 222T264 222T330 222T396 222H406V306H-6V222Z"] },
    ], ink: [O(128, 84, 7)] },
    { id: "house", title: "House", parts: [
      { n: "sky", d: [ALL] },
      { n: "sun", d: [O(56, 54, 32)] },
      { n: "grass", d: ["M-6 220L0 220Q100 196 200 214T400 206H406V306H-6Z"] },
      { n: "house", d: [R(104, 134, 150, 124)] },
      { n: "roof", d: ["M84 138L179 52L274 138Z"] },
      { n: "door", d: ["M126 258V190Q147 166 168 190V258Z"] },
      { n: "window", d: [R(190, 164, 44, 44)] },
      { n: "trunk", d: [R(314, 180, 24, 80)] },
      { n: "tree", d: ["M326 196C282 204 264 166 286 146C268 112 300 86 326 94C352 86 384 112 366 146C388 166 370 204 326 196Z"] },
    ], ink: [O(158, 224, 3.5)], line: ["M212 164V208M190 186H234"] },
  ];

  /* The sketch as plain line art, for the picture cards. */
  function sketchSVG(sk) {
    return '<svg viewBox="0 0 400 300" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><g fill="#fff" stroke="#2A2D4A" stroke-width="5" stroke-linejoin="round" stroke-linecap="round">' +
      sk.parts.map((p) => p.d.map((d) => '<path d="' + d + '"/>').join("")).join("") + (sk.line || []).map((d) => '<path fill="none" d="' + d + '"/>').join("") +
      '</g><g fill="#2A2D4A">' + sk.ink.map((d) => '<path d="' + d + '"/>').join("") + "</g></svg>";
  }
  const API = { SKETCHES, sketchSVG };
  if (typeof module !== "undefined" && module.exports) module.exports = API; else root.SKETCH_API = API;
})(typeof window !== "undefined" ? window : globalThis);
