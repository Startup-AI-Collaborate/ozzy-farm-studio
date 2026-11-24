"use strict";
/* The painting scenes. Every lesson paints one of these, ten parts each, so the gallery shows
   different places around the farm: house, barn, pond, beach, hill, garden, tractor field and a night sky.
   Part 0 is always the sky or background; the order is the order the parts get painted. */
(function (root) {
  const CLOUD = '<g><ellipse cx="150" cy="52" rx="36" ry="16"/><ellipse cx="176" cy="44" rx="22" ry="14"/></g>';
  const SCENES = [
    { id: "farm", title: "The farmhouse", regions: [
      { c: "#8ED1F0", s: '<rect x="0" y="0" width="400" height="300"/>' },
      { c: "#F6C445", s: '<circle cx="335" cy="55" r="32"/>' },
      { c: "#7CBF5E", s: '<path d="M0 205Q90 150 200 195T400 175V300H0Z"/>' },
      { c: "#D4503A", s: '<path d="M70 120H170V215H70Z"/>' },
      { c: "#8A5A44", s: '<path d="M58 124L120 78L182 124Z"/>' },
      { c: "#F6C445", s: '<rect x="104" y="160" width="32" height="55"/>' },
      { c: "#4E9A4E", s: '<g><rect x="262" y="172" width="16" height="48"/><circle cx="270" cy="140" r="40"/></g>' },
      { c: "#B98B5E", s: '<g><rect x="10" y="262" width="170" height="8"/><rect x="10" y="278" width="170" height="8"/><rect x="18" y="252" width="9" height="40"/><rect x="58" y="252" width="9" height="40"/><rect x="98" y="252" width="9" height="40"/><rect x="138" y="252" width="9" height="40"/></g>' },
      { c: "#E86FA3", s: '<g><path d="M205 290V268M230 290V258M255 290V270" fill="none"/><circle cx="205" cy="264" r="10"/><circle cx="230" cy="254" r="10"/><circle cx="255" cy="266" r="10"/></g>' },
      { c: "#F2A33A", s: '<g><ellipse cx="320" cy="258" rx="28" ry="21"/><circle cx="344" cy="238" r="12"/></g>' },
    ] },
    { id: "barn", title: "The red barn", regions: [
      { c: "#8ED1F0", s: '<rect x="0" y="0" width="400" height="300"/>' },
      { c: "#F6C445", s: '<circle cx="60" cy="55" r="30"/>' },
      { c: "#7CBF5E", s: '<path d="M0 215Q110 170 220 205T400 190V300H0Z"/>' },
      { c: "#D4503A", s: '<path d="M200 130H365V225H200Z"/>' },
      { c: "#8A5A44", s: '<path d="M190 134L282 72L375 134Z"/>' },
      { c: "#F2D9A0", s: '<g><rect x="255" y="165" width="55" height="60"/><path d="M255 165L310 225M310 165L255 225" fill="none"/></g>' },
      { c: "#E8C35A", s: '<circle cx="165" cy="248" r="22"/>' },
      { c: "#9A6B4B", s: '<g><ellipse cx="80" cy="238" rx="36" ry="21"/><circle cx="122" cy="224" r="14"/><rect x="58" y="252" width="9" height="26"/><rect x="92" y="252" width="9" height="26"/></g>' },
      { c: "#CFE8F7", s: '<g><ellipse cx="160" cy="55" rx="36" ry="16"/><ellipse cx="186" cy="46" rx="22" ry="14"/></g>' },
      { c: "#F6C445", s: '<g><circle cx="330" cy="268" r="9"/><circle cx="350" cy="274" r="9"/><circle cx="370" cy="268" r="9"/></g>' },
    ] },
    { id: "pond", title: "The duck pond", regions: [
      { c: "#8ED1F0", s: '<rect x="0" y="0" width="400" height="300"/>' },
      { c: "#F6C445", s: '<circle cx="335" cy="55" r="30"/>' },
      { c: "#7CBF5E", s: '<path d="M0 190Q100 150 200 180T400 160V300H0Z"/>' },
      { c: "#5BB7E6", s: '<ellipse cx="200" cy="238" rx="125" ry="42"/>' },
      { c: "#F6C445", s: '<g><ellipse cx="170" cy="234" rx="24" ry="15"/><circle cx="196" cy="218" r="11"/><path d="M205 218L220 222L205 226Z"/></g>' },
      { c: "#4E9A4E", s: '<g><ellipse cx="255" cy="250" rx="18" ry="7"/><ellipse cx="130" cy="252" rx="14" ry="6"/></g>' },
      { c: "#8A5A44", s: '<g><rect x="345" y="170" width="6" height="70"/><ellipse cx="348" cy="162" rx="7" ry="16"/><rect x="368" y="185" width="6" height="55"/><ellipse cx="371" cy="178" rx="7" ry="15"/></g>' },
      { c: "#4E9A4E", s: '<g><rect x="55" y="110" width="14" height="75"/><circle cx="62" cy="92" r="38"/></g>' },
      { c: "#CFE8F7", s: '<g><ellipse cx="200" cy="55" rx="40" ry="17"/><ellipse cx="228" cy="46" rx="24" ry="14"/></g>' },
      { c: "#F4F0E8", s: '<g><ellipse cx="285" cy="226" rx="14" ry="9"/><circle cx="298" cy="216" r="6"/></g>' },
    ] },
    { id: "beach", title: "The beach", regions: [
      { c: "#8ED1F0", s: '<rect x="0" y="0" width="400" height="300"/>' },
      { c: "#F6C445", s: '<circle cx="60" cy="55" r="30"/>' },
      { c: "#3FA7D6", s: '<rect x="0" y="150" width="400" height="70"/>' },
      { c: "#F2DDA4", s: '<path d="M0 215Q120 195 230 212T400 205V300H0Z"/>' },
      { c: "#D4503A", s: '<g><path d="M40 215Q90 130 140 215Z"/><rect x="88" y="212" width="5" height="60"/></g>' },
      { c: "#E3B96B", s: '<g><rect x="260" y="240" width="90" height="35"/><rect x="258" y="222" width="20" height="20"/><rect x="298" y="212" width="20" height="30"/><rect x="336" y="222" width="20" height="20"/></g>' },
      { c: "#F6C445", s: '<g><path d="M250 150L250 100L285 150Z"/><path d="M232 150H300L288 166H244Z"/></g>' },
      { c: "#E86FA3", s: '<path d="M190 262l6-14 6 14 14 1-11 9 4 14-13-8-13 8 4-14-11-9z"/>' },
      { c: "#CFE8F7", s: '<g><ellipse cx="180" cy="55" rx="38" ry="16"/><ellipse cx="206" cy="46" rx="22" ry="14"/></g>' },
      { c: "#F2A33A", s: '<g><ellipse cx="130" cy="272" rx="22" ry="9"/><path d="M118 268L108 258M130 266V254M142 268L152 258" fill="none"/></g>' },
    ] },
    { id: "hill", title: "The climbing hill", regions: [
      { c: "#8ED1F0", s: '<rect x="0" y="0" width="400" height="300"/>' },
      { c: "#F6C445", s: '<circle cx="60" cy="55" r="30"/>' },
      { c: "#7CBF5E", s: '<path d="M0 300V200Q110 90 235 130Q320 160 400 170V300Z"/>' },
      { c: "#9AA0A6", s: '<g><ellipse cx="90" cy="250" rx="30" ry="18"/><ellipse cx="300" cy="262" rx="26" ry="14"/></g>' },
      { c: "#B98B5E", s: '<path d="M222 126L236 126L205 280L190 280Z"/>' },
      { c: "#8A5A44", s: '<rect x="228" y="62" width="6" height="68"/>' },
      { c: "#D4503A", s: '<path d="M234 62L276 78L234 94Z"/>' },
      { c: "#F4F0E8", s: '<g><ellipse cx="320" cy="222" rx="26" ry="18"/><circle cx="346" cy="212" r="9"/></g>' },
      { c: "#CFE8F7", s: '<g><ellipse cx="130" cy="62" rx="38" ry="16"/><ellipse cx="156" cy="53" rx="22" ry="14"/></g>' },
      { c: "#E86FA3", s: '<g><circle cx="140" cy="270" r="8"/><circle cx="160" cy="278" r="8"/><circle cx="180" cy="270" r="8"/></g>' },
    ] },
    { id: "garden", title: "The vegetable garden", regions: [
      { c: "#8ED1F0", s: '<rect x="0" y="0" width="400" height="300"/>' },
      { c: "#F6C445", s: '<circle cx="60" cy="55" r="30"/>' },
      { c: "#7CBF5E", s: '<path d="M0 185Q120 150 240 180T400 170V300H0Z"/>' },
      { c: "#8A5A44", s: '<path d="M90 235H300L318 285H72Z"/>' },
      { c: "#F2A33A", s: '<g><path d="M110 238L122 238L116 268Z"/><path d="M140 238L152 238L146 268Z"/><path d="M170 238L182 238L176 268Z"/></g>' },
      { c: "#D4503A", s: '<g><circle cx="215" cy="252" r="12"/><circle cx="245" cy="256" r="12"/><circle cx="275" cy="252" r="12"/></g>' },
      { c: "#4E9A4E", s: '<rect x="336" y="130" width="8" height="110"/>' },
      { c: "#F6C445", s: '<circle cx="340" cy="112" r="28"/>' },
      { c: "#3F88C5", s: '<g><path d="M20 225H62L56 262H26Z"/><path d="M62 232L84 222" fill="none"/></g>' },
      { c: "#E23D3D", s: '<circle cx="200" cy="200" r="9"/>' },
    ] },
    { id: "tractor", title: "The tractor field", regions: [
      { c: "#8ED1F0", s: '<rect x="0" y="0" width="400" height="300"/>' },
      { c: "#F6C445", s: '<circle cx="335" cy="55" r="30"/>' },
      { c: "#E8C35A", s: '<path d="M0 190Q110 160 220 185T400 175V300H0Z"/>' },
      { c: "#4E9A4E", s: '<g><rect x="120" y="170" width="120" height="55" rx="6"/><rect x="132" y="148" width="14" height="24"/></g>' },
      { c: "#3F88C5", s: '<rect x="215" y="130" width="52" height="95" rx="6"/>' },
      { c: "#555B6E", s: '<circle cx="245" cy="240" r="36"/>' },
      { c: "#555B6E", s: '<circle cx="135" cy="254" r="22"/>' },
      { c: "#F6C445", s: '<g><circle cx="65" cy="258" r="22"/><circle cx="25" cy="262" r="18"/></g>' },
      { c: "#CFE8F7", s: '<g><ellipse cx="170" cy="55" rx="38" ry="16"/><ellipse cx="196" cy="46" rx="22" ry="14"/></g>' },
      { c: "#7CBF5E", s: '<g><path d="M300 290V262M320 290V255M340 290V262M360 290V255M380 290V262" fill="none"/><circle cx="300" cy="258" r="8"/><circle cx="320" cy="251" r="8"/><circle cx="340" cy="258" r="8"/><circle cx="360" cy="251" r="8"/><circle cx="380" cy="258" r="8"/></g>' },
    ] },
    { id: "night", title: "The farm at night", regions: [
      { c: "#2A3F7A", s: '<rect x="0" y="0" width="400" height="300"/>' },
      { c: "#F6E7A8", s: '<g><circle cx="320" cy="60" r="32"/></g>' },
      { c: "#F6C445", s: '<g><circle cx="60" cy="50" r="6"/><circle cx="130" cy="85" r="6"/><circle cx="200" cy="40" r="6"/><circle cx="250" cy="95" r="6"/><circle cx="370" cy="130" r="6"/></g>' },
      { c: "#3D7A4A", s: '<path d="M0 215Q110 175 220 205T400 190V300H0Z"/>' },
      { c: "#B04A3A", s: '<path d="M70 150H170V235H70Z"/>' },
      { c: "#6B4A3A", s: '<path d="M58 154L120 108L182 154Z"/>' },
      { c: "#F6C445", s: '<rect x="106" y="185" width="28" height="30"/>' },
      { c: "#2F6B3F", s: '<g><rect x="262" y="180" width="16" height="55"/><circle cx="270" cy="150" r="38"/></g>' },
      { c: "#8A5A44", s: '<g><ellipse cx="340" cy="240" rx="16" ry="22"/><circle cx="332" cy="212" r="3"/><circle cx="348" cy="212" r="3"/></g>' },
      { c: "#F6C445", s: '<path d="M200 130L230 140L206 147L222 158L196 152Z"/>' },
    ] },
  ];
  const byId = (id) => SCENES.find((s) => s.id === id) || SCENES[0];
  /* lesson n paints scene (n-1) mod 8, so lesson 1 is the farmhouse and neighbouring days always look different */
  const forLesson = (n, fallbackCount) => SCENES[(((n > 0 ? n - 1 : fallbackCount || 0)) % SCENES.length + SCENES.length) % SCENES.length];
  const API = { SCENES, byId, forLesson };
  if (typeof module !== "undefined" && module.exports) module.exports = API; else root.SCENES_API = API;
})(typeof window !== "undefined" ? window : globalThis);
