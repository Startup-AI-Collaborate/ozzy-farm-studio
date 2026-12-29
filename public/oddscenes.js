"use strict";
/* "Spot the odd one": six little places Ozzy knows (kitchen, park, beach, barnyard, pond, garden).
   Each place is drawn in the same thick-ink, flat-colour style as the paintings. Three things belong there,
   and one or two things are in the wrong place. The pictures are the same friendly emoji he already
   knows from the word games, set on round stickers so they read clearly on the scene.
   Slots are [x%, y%] of the scene box. */
(function (root) {
  const INK = "#2A2D4A", S = ' stroke="' + INK + '" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"';
  const svg = (inner) => '<svg viewBox="0 0 400 300" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' + inner + "</svg>";

  const BARN = svg(
    '<rect width="400" height="300" fill="#CDEBF7"/>' +
    '<circle cx="340" cy="48" r="30" fill="#F6C445"' + S + "/>" +
    '<g fill="#fff"' + S + '><ellipse cx="90" cy="46" rx="34" ry="14"/><ellipse cx="116" cy="38" rx="20" ry="12"/></g>' +
    '<path d="M0 170Q100 120 220 160T400 150V300H0Z" fill="#8FCB73"' + S + "/>" +
    '<path d="M0 230Q140 200 400 225V300H0Z" fill="#7CBF5E"' + S + "/>" +
    '<g' + S + '><path d="M64 96H214V190H64Z" fill="#D4503A"/><path d="M50 100L139 42L228 100Z" fill="#8A5A44"/>' +
    '<rect x="108" y="124" width="62" height="66" fill="#F6D78A"/><path d="M108 124L170 190M170 124L108 190" fill="none"/>' +
    '<circle cx="139" cy="84" r="10" fill="#F6D78A"/></g>' +
    '<g fill="#B98B5E"' + S + '><rect x="262" y="140" width="130" height="9"/><rect x="262" y="160" width="130" height="9"/><rect x="270" y="130" width="10" height="50"/><rect x="320" y="130" width="10" height="50"/><rect x="370" y="130" width="10" height="50"/></g>'
  );

  const KITCHEN = svg(
    '<rect width="400" height="300" fill="#FDE9C9"/>' +
    '<rect y="226" width="400" height="74" fill="#E9C58E"' + S + "/>" +
    '<g' + S + '><rect x="26" y="34" width="132" height="92" fill="#CDEBF7"/><path d="M92 34V126M26 80H158" fill="none"/>' +
    '<rect x="186" y="26" width="78" height="76" rx="6" fill="#F2A33A"/><rect x="186" y="26" width="78" height="76" rx="6" fill="none"/><circle cx="238" cy="64" r="5" fill="#fff"/>' +
    '<rect x="0" y="168" width="290" height="62" fill="#B98B5E"/><rect x="0" y="156" width="290" height="16" fill="#8A5A44"/>' +
    '<rect x="302" y="46" width="86" height="190" rx="8" fill="#DDE7EE"/><path d="M302 112H388" fill="none"/><path d="M374 76V98M374 126V158" stroke-width="6" fill="none"/></g>'
  );

  const BEACH = svg(
    '<rect width="400" height="300" fill="#BFE6F7"/>' +
    '<circle cx="330" cy="52" r="30" fill="#F6C445"' + S + "/>" +
    '<rect y="108" width="400" height="66" fill="#4FA3E0"' + S + "/>" +
    '<path d="M20 134q14-10 28 0t28 0M180 148q14-10 28 0t28 0M290 128q14-10 28 0t28 0" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>' +
    '<path d="M0 176Q120 150 250 172T400 168V300H0Z" fill="#F3D9A0"' + S + "/>" +
    '<g' + S + '><path d="M60 150V76" fill="none" stroke-width="6"/><path d="M14 92Q60 36 106 92Z" fill="#E23D3D"/><path d="M37 92Q60 36 60 92ZM83 92Q60 36 60 92Z" fill="#fff"/></g>'
  );

  const POND = svg(
    '<rect width="400" height="300" fill="#CDEBF7"/>' +
    '<g fill="#fff"' + S + '><ellipse cx="300" cy="44" rx="38" ry="15"/><ellipse cx="326" cy="36" rx="22" ry="12"/></g>' +
    '<path d="M0 150Q120 118 240 146T400 140V300H0Z" fill="#8FCB73"' + S + "/>" +
    '<ellipse cx="190" cy="214" rx="168" ry="62" fill="#5BB5E8"' + S + "/>" +
    '<path d="M110 206q12-8 24 0t24 0M210 226q12-8 24 0t24 0" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>' +
    '<g' + S + '><rect x="338" y="82" width="16" height="70" fill="#8A5A44"/><circle cx="346" cy="66" r="40" fill="#4E9A4E"/></g>' +
    '<g stroke="#4E9A4E" stroke-width="5" stroke-linecap="round" fill="none"><path d="M30 170V130M42 172V138M54 170V126"/></g>'
  );

  const GARDEN = svg(
    '<rect width="400" height="300" fill="#CDEBF7"/>' +
    '<circle cx="64" cy="48" r="28" fill="#F6C445"' + S + "/>" +
    '<path d="M0 140Q130 110 260 138T400 130V300H0Z" fill="#8FCB73"' + S + "/>" +
    '<g fill="#B98B5E"' + S + '><rect x="0" y="116" width="400" height="9"/><rect x="0" y="136" width="400" height="9"/><rect x="40" y="104" width="10" height="52"/><rect x="150" y="104" width="10" height="52"/><rect x="260" y="104" width="10" height="52"/><rect x="360" y="104" width="10" height="52"/></g>' +
    '<g' + S + '><path d="M18 250Q110 206 214 246Z" fill="#9A6B4A"/><path d="M230 262Q320 226 396 258Z" fill="#9A6B4A"/></g>' +
    '<g' + S + '><rect x="318" y="46" width="16" height="64" fill="#8A5A44"/><circle cx="326" cy="38" r="36" fill="#4E9A4E"/></g>'
  );

  const PARK = svg(
    '<rect width="400" height="300" fill="#CDEBF7"/>' +
    '<g fill="#fff"' + S + '><ellipse cx="60" cy="40" rx="34" ry="13"/><ellipse cx="84" cy="33" rx="20" ry="11"/></g>' +
    '<path d="M0 150Q120 122 240 146T400 138V300H0Z" fill="#8FCB73"' + S + "/>" +
    '<path d="M0 262Q150 216 400 250V286Q170 252 0 298Z" fill="#F3D9A0"' + S + "/>" +
    /* swing */
    '<g fill="none"' + S + '><path d="M22 196L46 78L70 196M130 196L154 78L178 196" stroke-width="7"/><path d="M46 78H154" stroke-width="7"/><path d="M84 78V158M116 78V158"/></g>' +
    '<rect x="76" y="156" width="48" height="10" rx="4" fill="#E23D3D"' + S + "/>" +
    /* slide */
    '<g' + S + '><path d="M268 190V84M296 190V84M268 108H296M268 132H296M268 156H296" fill="none" stroke-width="6"/><path d="M264 84H304Q322 150 384 184L374 198Q306 168 290 96H264Z" fill="#F6C445"/></g>'
  );

  /* belong: three things that fit here. odd: what can be in the wrong place. place: said after he finds it. */
  const SCENES = [
    { id: "kitchen", title: "The kitchen", bg: KITCHEN, place: "Not in the kitchen.",
      belong: [{ k: "apple", e: "🍎", x: 16, y: 50 }, { k: "milk", e: "🥛", x: 46, y: 50 }, { k: "bread", e: "🍞", x: 70, y: 82 }],
      slots: [[26, 84], [82, 52]], odd: [{ k: "cow", e: "🐄" }, { k: "sheep", e: "🐑" }, { k: "boat", e: "⛵" }, { k: "crab", e: "🦀" }] },
    { id: "park", title: "The park", bg: PARK, place: "Not in the park.",
      belong: [{ k: "dog", e: "🐕", x: 24, y: 82 }, { k: "ball", e: "⚽", x: 52, y: 84 }, { k: "tree", e: "🌳", x: 56, y: 38 }],
      slots: [[80, 78], [38, 60]], odd: [{ k: "fish", e: "🐟" }, { k: "milk", e: "🥛" }, { k: "crab", e: "🦀" }, { k: "boat", e: "⛵" }] },
    { id: "beach", title: "The beach", bg: BEACH, place: "Not at the beach.",
      belong: [{ k: "shell", e: "🐚", x: 22, y: 78 }, { k: "crab", e: "🦀", x: 50, y: 88 }, { k: "boat", e: "⛵", x: 72, y: 40 }],
      slots: [[82, 76], [46, 58]], odd: [{ k: "cow", e: "🐄" }, { k: "hen", e: "🐔" }, { k: "sheep", e: "🐑" }, { k: "apple", e: "🍎" }] },
    { id: "barn", title: "The barnyard", bg: BARN, place: "Not on the farm.",
      belong: [{ k: "cow", e: "🐄", x: 22, y: 76 }, { k: "hen", e: "🐔", x: 48, y: 84 }, { k: "sheep", e: "🐑", x: 74, y: 76 }],
      slots: [[80, 40], [14, 50]], odd: [{ k: "boat", e: "⛵" }, { k: "fish", e: "🐟" }, { k: "crab", e: "🦀" }, { k: "shell", e: "🐚" }] },
    { id: "pond", title: "The pond", bg: POND, place: "Not in the pond.",
      belong: [{ k: "duck", e: "🦆", x: 34, y: 66 }, { k: "fish", e: "🐟", x: 62, y: 76 }, { k: "flower", e: "🌸", x: 12, y: 54 }],
      slots: [[80, 52], [48, 30]], odd: [{ k: "dog", e: "🐕" }, { k: "cat", e: "🐈" }, { k: "cow", e: "🐄" }, { k: "bread", e: "🍞" }] },
    { id: "garden", title: "The garden", bg: GARDEN, place: "Not in the garden.",
      belong: [{ k: "flower", e: "🌸", x: 26, y: 82 }, { k: "tree", e: "🌳", x: 56, y: 40 }, { k: "cat", e: "🐈", x: 74, y: 84 }],
      slots: [[14, 52], [80, 60]], odd: [{ k: "fish", e: "🐟" }, { k: "boat", e: "⛵" }, { k: "crab", e: "🦀" }, { k: "milk", e: "🥛" }] },
  ];

  const API = { SCENES };
  if (typeof module !== "undefined" && module.exports) module.exports = API; else root.ODD_SCENES = API;
})(typeof window !== "undefined" ? window : globalThis);
