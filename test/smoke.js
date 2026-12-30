"use strict";
// Plays the whole live plan (Months 1-2, 48 lessons, one simulated day each) in a simulated browser, then exercises the grown-ups area.
const { JSDOM, VirtualConsole } = require("jsdom");
const fs = require("fs"), path = require("path");
const server = require("../server");
const C = require("../public/curriculum");

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let errors = [], said = [];
const fail = (m) => { throw new Error(m); };

function paintStroke(window, cv) {
  const ev = (t, x, y) => cv.dispatchEvent(Object.assign(new window.MouseEvent(t, { bubbles: true, cancelable: true, clientX: x, clientY: y })));
  ev("pointerdown", 10, 10); ev("pointermove", 40, 30); ev("pointerup", 40, 30);
  if (cv.dataset.marks !== "1") fail("finger painting did not register a mark");
}

async function playSession(dom, label, skipOnce) {
  const { window } = dom, d = window.document;
  const start = Date.now();
  d.querySelector(".play").click();
  let zoomed = false;
  while (Date.now() - start < 45000) {
    await wait(20);
    if (d.querySelector(".finale.done")) return;
    if (skipOnce && d.querySelector("#thumb svg") && !d.querySelector("#skipBtn").hidden) {
      skipOnce = false; await wait(60); d.querySelector("#skipBtn").dispatchEvent(new window.Event("pointerdown")); await wait(60);
    }
    if (!zoomed && d.querySelector("#thumb svg")) {
      zoomed = true; d.querySelector("#thumb").click();
      if (!d.querySelector("#app > .overlay svg")) fail("zoom overlay did not open");
      d.querySelector("#app > .overlay").click();
      if (d.querySelector("#app > .overlay")) fail("zoom overlay did not close");
    }
    // finger painting: paint one stroke (down, move, up), then press the green tick
    const fp = d.querySelector(".fpcanvas:not([data-marks])");
    if (fp) { paintStroke(window, fp); continue; }
    const el = d.querySelector(".ltile.hint") || d.querySelector(".ltile:not(.placed)") || d.querySelector(".card[data-correct]") || d.querySelector(".odditem[data-odd]:not(.found)") || d.querySelector(".card[data-any]") || d.querySelector(".respond .next") ||
      d.querySelector(".item:not([data-got])") || d.querySelector(".round.up") || d.querySelector(".splashpad") || d.querySelector(".turnpad.mine") || d.querySelector(".fpdone") || d.querySelector(".ftbox:not(.locked):not(.done)") || d.querySelector(".greetbtn");
    if (el) el.click();
  }
  fail(label + ": session did not finish. Stage: " + d.querySelector("#stage").innerHTML.slice(0, 300));
}

// a device already in use keeps its place: lesson 1 stays "done earlier", with practice credited but no invented accuracy, and lesson 5 is next
async function usedDevice(url) {
  const pre = { n: 1, day: "2000-01-01", ts: 0, pre: true }, done = [pre, ...[2, 3, 4].map((n) => ({ n, day: "2026-12-2" + n, ts: 1 }))];
  const cases = [
    [{ sessions: 3, lessons: done, skipFirst: true, preStats: true, stats: { colour: { r: 0, f: 0, pre: 3 }, splash: { r: 0, f: 0, pre: 3 }, phrases: { r: 0, f: 0, pre: 3 } } }, 5],
    [{ sessions: 1 }, 2], // used before lessons were tracked
  ];
  for (const [saved, next] of cases) {
    const dom = await JSDOM.fromURL(url, { runScripts: "dangerously", resources: "usable", pretendToBeVisual: true, virtualConsole: new VirtualConsole(),
      beforeParse(w) { w.__fast = true; w.localStorage.setItem("ofs:prog", JSON.stringify(saved)); } });
    await wait(500);
    const w = dom.window, d = w.document, prog = w.__ozzy.prog;
    if (w.OFS.planNow().lesson.n !== next || !prog.lessons[0].pre || prog.lessons.length !== next - 1) fail("a used device should go on to lesson " + next);
    if (d.querySelector("#wName").value !== "Ozzy") fail("a used device should have its name filled in");
    d.querySelector(".welcome button").click(); await wait(30);
    d.querySelector(".dot").dispatchEvent(new w.Event("pointerdown")); await wait(80);
    const early = [...d.querySelectorAll(".skill")].map((x) => x.textContent);
    if (early.length !== 3 || !early.every((t) => /earlier/.test(t)) || early.some((t) => /straight away/.test(t))) fail("report card should list 3 earlier skills: " + early.join(" | "));
    w.close();
  }
}

(async () => {
  // curriculum sanity
  const TOTAL = C.LESSONS.length; if (TOTAL !== 48 || C.WEEKS.length !== 8) fail("expected 48 lessons in 8 weeks, got " + TOTAL);
  C.LESSONS.forEach((l) => { if (!l.together || !l.contains || !l.why || !l.focus) fail("lesson " + l.n + " is missing text"); if (!C.actsFor(l).length) fail("lesson " + l.n + " has no activities"); });

  // free painting days use the finger painting canvas; colour days keep splash painting
  C.LESSONS.filter((l) => l.theme === "free" && !l.showoff).forEach((l) => { if (!C.actsFor(l).includes("finger")) fail("free painting lesson " + l.n + " should finger-paint"); });
  C.LESSONS.filter((l) => l.theme === "colour" && !l.showoff).forEach((l) => { if (!C.actsFor(l).includes("splash")) fail("colour lesson " + l.n + " should splash-paint"); });
  if (!C.ACT_GUIDE.finger || /colours he chooses/.test(C.ACT_GUIDE.splash.does)) fail("plan text for painting activities is wrong");

  // word building: once in every lesson except Feelings and Friends and Free Painting, with words of three different letters that have a sound clip
  C.LESSONS.forEach((l) => {
    const has = C.actsFor(l).filter((a) => a === "spell").length, want = ["colour", "sounds", "numbers", "adventure"].includes(l.theme) ? 1 : 0;
    if (has !== want) fail("lesson " + l.n + " should have " + want + " word to build, has " + has);
    const { word } = C.spellFor(l); if (!/^[a-z]{3}$/.test(word) || new Set(word).size !== 3) fail("word " + word + " does not fit the three boxes");
    [...word].forEach((c) => { if (!fs.existsSync(path.join(__dirname, "../public/sounds/letter-" + c + ".mp3"))) fail("no letter sound for " + c); });
  });

  // what goes together: a whole game in every week but 5 and 7, and one pair as a warm-up in the other lessons
  [1, 2, 3, 4, 6, 8].forEach((wk) => { if (!C.LESSONS.some((l) => l.week === wk && C.actsFor(l).includes("pairs"))) fail("week " + wk + " should have the matching game"); });
  C.LESSONS.forEach((l) => { const a = C.actsFor(l).filter((x) => x !== "fav"); if (new Set(a).size !== a.length) fail("lesson " + l.n + " repeats an activity"); a.forEach((x) => { if (!C.ACT_GUIDE[x]) fail("no guide text for " + x); }); });

  // show-off weeks (4 and 8) replay favourites and send him to his gallery
  [4, 8].forEach((wk) => C.LESSONS.filter((l) => l.week === wk).forEach((l) => { if (!C.actsFor(l).includes("fav")) fail("show-off lesson " + l.n + " should replay a favourite"); }));
  if (C.actsFor(C.LESSONS.find((l) => l.week === 4 && l.theme === "free")).join() !== "fav,fav") fail("show-off free day should be two favourites");
  await new Promise((r) => server.listen(0, r));
  const url = "http://localhost:" + server.address().port + "/";
  const vc = new VirtualConsole();
  vc.on("jsdomError", (e) => { if (/fonts\.googleapis|ENOTFOUND/.test(String(e.message))) return; errors.push(String(e.stack || e)); });
  vc.on("error", (e) => errors.push(String(e)));
  const dom = await JSDOM.fromURL(url, { runScripts: "dangerously", resources: "usable", pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(w) {
      w.__fast = true; w.confirm = () => true;
      // a pretend voice and microphone, so the test can check what Pip says
      w.SpeechSynthesisUtterance = function (t) { this.text = t; };
      w.speechSynthesis = { getVoices: () => [], cancel() {}, speak(u) { said.push(u.text); setTimeout(() => u.onend && u.onend(), 2); } };
      w.navigator.mediaDevices = { getUserMedia: () => Promise.reject(new Error("no microphone in the test")) }; w.MediaRecorder = function () {};
    } });
  await wait(500);
  const w = dom.window, d = w.document, prog = w.__ozzy.prog;
  // first page: a grown-up records the child's name; an empty name cannot be sent
  const wn = d.querySelector("#wName"), wgo = d.querySelector(".welcome button"); if (!wn || !wgo) fail("welcome page missing");
  if (wn.value || !wgo.disabled) fail("a new device should start with an empty name");
  wn.value = "  Mira "; wn.dispatchEvent(new w.Event("input")); wgo.click(); await wait(30);
  const st = JSON.parse(w.localStorage.getItem("ofs:settings")); if (st.name !== "Mira" || !st.named) fail("name not saved: " + JSON.stringify(st));
  if (!/^Mira’s/.test(d.querySelector(".title").textContent)) fail("home should show the child's name");
  if (!d.querySelector(".play")) fail("home screen missing");
  if (!d.querySelector(".tbadge").textContent) fail("today's badge missing");

  w.__ozzy.PAIRS.forEach((p) => {
    (p.no || []).forEach((x) => { if (!w.__ozzy.PAIRS.some((q) => q.b === x)) fail("pair " + p.a + " rules out an unknown match: " + x); });
    if (w.__ozzy.PAIRS.filter((q) => q !== p && !(p.no || []).includes(q.b)).length < 4) fail("pair " + p.a + " has too few other pictures");
  });
  // a new child starts at lesson 1, with nothing credited
  if (prog.lessons.length || Object.keys(prog.stats).length || w.OFS.planNow().lesson.n !== 1) fail("a new child should start at lesson 1");
  await usedDevice(url);
  await playSession(dom, "lesson 1");
  if (prog.lessons.length !== 1 || prog.lessons[0].n !== 1 || prog.lessons[0].pre) fail("first session should finish lesson 1");
  d.querySelector(".finale .round.next").click(); await wait(30);
  // lessons chain on the same day: lesson 2 then lesson 3
  await playSession(dom, "lesson 2");
  if (prog.lessons.length !== 2 || prog.lessons[1].n !== 2) fail("the next session should finish lesson 2");
  if (!said.includes("Your turn, Mira! Press the red button and say, hello.")) fail("Pip should invite the child by name: " + said.slice(0, 5).join(" | "));
  if (said.filter((t) => /^Your turn, Mira! Press the red button and say, /.test(t)).length < 8) fail("every talking step should have the prompt");
  d.querySelector(".finale .round.next").click(); await wait(30);
  if (!/./.test(d.querySelector(".lname").textContent)) fail("home should name the next lesson");
  await playSession(dom, "lesson 3 same day");
  if (prog.lessons.length !== 3 || prog.lessons[2].n !== 3) fail("the next session the same day should be lesson 3");
  if (prog.sessions !== 3) fail("sessions should be 3");
  // together moment: shows the lesson's text and saves on press-and-hold
  d.querySelector(".finale .round.together").click(); await wait(30);
  if (!d.querySelector(".tgbox p").textContent) fail("together text missing");
  d.querySelector("#tgYes").dispatchEvent(new w.Event("pointerdown")); await wait(60);
  if (prog.together.length !== 1) fail("together moment was not saved");
  if (!d.querySelector(".home .lname")) fail("together moment should go home by itself after saving");

  // hidden skip: holding the faint mark moves past one step, the lesson still finishes and counts
  prog.lessons.forEach((l) => { l.day = "2000-01-01"; });
  const sk0 = prog.skips.length;
  await playSession(dom, "lesson 4 with a skip", true);
  if (prog.skips.length !== sk0 + 1) fail("hidden skip was not recorded");
  if (prog.lessons.length !== 4 || prog.lessons[3].n !== 4) fail("lesson 4 should still count after a skip");
  if (!prog.gallery[prog.gallery.length - 1].fills.length) fail("painting missing after skip");
  d.querySelector(".finale .round.next").click(); await wait(30);
  // swap today: a different lesson is played, the plan does not move, and the planned lesson is still next
  prog.swap = { day: w.OFS.today(), n: 22 };
  await playSession(dom, "swapped lesson");
  if (prog.lessons.length !== 4) fail("swapped lesson must not advance the plan");
  if (prog.swap) fail("swap should clear once played");
  if (prog.gallery[prog.gallery.length - 1].lesson !== 22) fail("swapped lesson was not the one played");
  d.querySelector(".finale .round.next").click(); await wait(30);
  await playSession(dom, "back to plan");
  if (prog.lessons.length !== 5 || prog.lessons[4].n !== 5) fail("after a swap, the planned lesson should be next");
  d.querySelector(".finale .round.next").click(); await wait(30);

  // when the microphone is refused, the red button goes away and Pip stops mentioning it
  said.length = 0; d.querySelector(".play").click();
  for (let i = 0; i < 500 && !d.querySelector(".micbtn"); i++) await wait(1); // in the fast test, talking steps move on after a few ms
  d.querySelector(".micbtn").click(); await wait(1);
  if (d.querySelector(".micbtn")) fail("a refused microphone should remove the button");
  for (let i = 0; i < 300 && !said.some((t) => /^Your turn, Mira! Say, /.test(t)); i++) {
    await wait(20); const el = d.querySelector(".card[data-correct]") || d.querySelector(".respond .next") || d.querySelector(".ltile") || d.querySelector(".splashpad") || d.querySelector(".item:not([data-got])") || d.querySelector(".round.up") || d.querySelector(".card[data-any]"); if (el) el.click();
  }
  if (!said.some((t) => /^Your turn, Mira! Say, /.test(t))) fail("no prompt without a microphone");
  d.querySelector("#homeBtn").dispatchEvent(new w.Event("pointerdown")); await wait(80);

  // the rest of the plan: one simulated day per lesson
  for (let i = 6; i <= TOTAL; i++) {
    prog.lessons.forEach((l) => { l.day = "2000-01-01"; });
    prog.gallery.forEach((g) => { g.ts -= 3 * 864e5; }); // earlier paintings are now a few days old, so recall can use them
    await playSession(dom, "lesson " + i);
    if (prog.lessons.length !== i) fail("lesson " + i + " did not complete (" + prog.lessons.length + ")");
    if (!prog.gallery[prog.gallery.length - 1].fills.every(Boolean)) fail("lesson " + i + " left painting regions empty");
    d.querySelector(".finale .round.next").click(); await wait(10);
  }
  if (prog.lessons.length !== TOTAL) fail("plan should be complete");
  // every lesson paints a scene; neighbouring lessons differ and all eight scenes appear
  const sc = prog.gallery.map((g) => g.scene);
  if (sc.some((x) => !x)) fail("gallery paintings should record their scene");
  if (new Set(sc).size !== 8) fail("all 8 scenes should appear, got " + [...new Set(sc)].join(","));
  for (let i = 1; i < sc.length; i++) if (sc[i] === sc[i - 1]) fail("neighbouring paintings share a scene at " + i);

  prog.lessons.forEach((l, i) => { if (l.n !== i + 1) fail("lessons out of order at " + i); });
  ["pairs", "hungry", "express", "spell", "colour", "sound", "words", "count", "climb", "feelings", "turns", "request", "story", "phrases", "splash", "finger", "yesno", "odd", "crows", "firstthen", "greet", "ask2", "feelstory", "recall"].forEach((k) => {
    if (!prog.stats[k] || !prog.stats[k].r) fail("no progress tracked for " + k);
  });
  // every painting remembers up to three words and a few extras
  if (prog.gallery.some((g) => !Array.isArray(g.words) || g.words.length > 3 || !Array.isArray(g.extras) || g.extras.length > 4)) fail("painting memory data malformed");
  if (prog.gallery.filter((g) => g.words.length === 3).length < prog.gallery.length * 0.6) fail("most paintings should remember three words");
  if (!prog.gallery.some((g) => g.extras.length >= 2)) fail("paintings should gain extras");
  if (!prog.gallery.some((g) => g.words.some((x) => x.e && x.q))) fail("some words should be recallable");
  if (!prog.adaptLog.length) fail("the app should have adapted difficulty after many easy rounds");
  if (Object.values(prog.adapt).some((v) => v > 2 || v < -2)) fail("adaptation out of range");
  if (prog.stats.spell.r < 32) fail("a word should be built in all 32 lessons that have one, got " + prog.stats.spell.r);
  if (prog.stats.pairs.r < 48) fail("every planned lesson should have at least one pair to match, got " + prog.stats.pairs.r);
  // after the plan: still playable as bonus
  await playSession(dom, "after plan"); if (prog.lessons.length !== TOTAL) fail("plan advanced past the end");
  d.querySelector(".finale .round.next").click(); await wait(30);

  // gallery: tap a painting to hear its words; grown-ups panel opens on press-and-hold
  d.querySelector(".row .round").click(); await wait(40);
  if (d.querySelectorAll(".tilewrap .tile").length !== prog.gallery.length) fail("gallery tiles: " + d.querySelectorAll(".tilewrap .tile").length);
  if (!d.querySelector(".cap span, .cap i")) fail("gallery stickers missing");
  d.querySelector(".tilewrap .tile").click(); await wait(40);
  if (!d.querySelector(".pnt .wchip") || !d.querySelector(".pnt .hear")) fail("painting overlay missing words");
  d.querySelector(".pnt .gbtn").dispatchEvent(new w.Event("pointerdown")); await wait(60);
  if (d.querySelector(".pnt .gpanel").hidden) fail("grown-ups panel did not open");
  if (!/What did we paint here/.test(d.querySelector(".pnt .gpanel p").textContent)) fail("grown-up prompt missing");
  d.querySelector(".pnt .pclose").click(); if (d.querySelector(".pnt")) fail("overlay did not close");
  d.querySelector(".gallery .round.next").click(); await wait(30);

  // finger painting from the home screen: paint, press the tick, and it goes home by itself
  const fp0 = prog.stats.finger.r;
  d.querySelector(".fpbtn").click(); await wait(30);
  if (d.querySelectorAll(".fpick .card").length !== 3) fail("picture picker should show three pictures");
  d.querySelector('.fpick .card[aria-label="White page"]').click(); await wait(30);
  if (!d.querySelector(".fpcanvas") || d.querySelectorAll(".fppot").length < 5) fail("finger painting screen missing canvas or pots");
  d.querySelectorAll(".fppot")[1].click();
  if (!d.querySelectorAll(".fppot")[1].classList.contains("on")) fail("tapping a pot should pick it");
  paintStroke(w, d.querySelector(".fpcanvas"));
  d.querySelector(".fpdone").click(); await wait(150);
  if (!d.querySelector(".home")) fail("finger painting should go home after the tick");
  if (prog.stats.finger.r !== fp0 + 1) fail("home finger painting not tracked");
  if (prog.lessons.length !== TOTAL) fail("home finger painting must not move the plan");

  // colouring a sketch: every sketch can be reached with the arrow, opens, takes paint and finishes on the tick
  const SK = w.SKETCH_API.SKETCHES;
  for (const sk of SK) {
    if (!sk.parts.length || sk.parts.some((p) => !p.n || !p.d.length)) fail("sketch " + sk.id + " has a part with no name or shape");
    d.querySelector(".fpbtn").click(); await wait(10);
    const card = () => d.querySelector('.fpick .card[aria-label="' + sk.title + '"]');
    for (let i = 0; i < 5 && !card(); i++) d.querySelector(".scene .round.next").click();
    if (!card()) fail("sketch " + sk.id + " cannot be reached"); card().click(); await wait(10);
    if (!d.querySelector(".fplines")) fail("sketch " + sk.id + " has no line layer");
    paintStroke(w, d.querySelector(".fpcanvas")); d.querySelector(".fpdone").click(); await wait(150);
    if (!d.querySelector(".home")) fail("colouring " + sk.id + " should go home after the tick");
  }
  if (prog.stats.sketch.r !== SK.length) fail("colouring not tracked");

  // grown-ups area
  d.querySelector(".dot").dispatchEvent(new w.Event("pointerdown")); await wait(80);
  if (!d.querySelector(".parent")) fail("grown-ups screen did not open");
  if (!/Week 8 of 8/.test(d.querySelector(".parent").textContent)) fail("progress should show week 8 of 8");
  if (!/48 of 48/.test(d.querySelector(".parent").textContent)) fail("progress should show 48 of 48");
  if (!d.querySelector(".skill")) fail("report card empty");
  const tab = (k) => d.querySelector('.ptabs .tab[data-t="' + k + '"]');
  tab("plan").click(); await wait(30);
  if (d.querySelectorAll("details.ls").length !== TOTAL) fail("plan should list all lessons, got " + d.querySelectorAll("details.ls").length);
  if (d.querySelectorAll("details.ls.done").length !== TOTAL) fail("all lessons should show done");
  // guide: the parent learning plan, with all six kinds of day, all weeks and a link to the printable PDF
  tab("guide").click(); await wait(30);
  if (d.querySelectorAll(".gweek").length !== C.WEEKS.length) fail("guide should list every week");
  if (!d.querySelector('a[href="/learning-plan.pdf"]')) fail("guide should link to the printable plan");
  if (!/Free Painting/.test(d.querySelector(".parent").textContent)) fail("guide should list the six kinds of day");
  tab("notes").click(); await wait(30);
  d.querySelector("#evText").value = "He pointed at the cow and looked at me.";
  d.querySelector("#evTags button").click();
  d.querySelector("#evSave").click(); await wait(60);
  const evs = JSON.parse(w.localStorage.getItem("ofs:events") || "[]");
  if (evs.length !== 1 || evs[0].tags.length !== 1 || evs[0].type !== "good") fail("note not saved: " + JSON.stringify(evs));
  if (!/pointed at the cow/.test(d.querySelector(".parent").textContent)) fail("note not shown");
  tab("progress").click(); await wait(30);
  const startCI = [...d.querySelectorAll(".ci .btn")][0]; if (!startCI) fail("no check-in button"); startCI.click(); await wait(30);
  d.querySelector(".rate .chip2").click(); d.querySelector("#ciBox textarea").value = "Settled in well.";
  [...d.querySelectorAll("#ciBox .btn")].find((b) => /Save/.test(b.textContent)).click(); await wait(30);
  const cis = JSON.parse(w.localStorage.getItem("ofs:checkins") || "{}");
  if (!cis[1] || cis[1].improved !== "Settled in well." || cis[1].ratings[0] !== 0) fail("check-in not saved: " + JSON.stringify(cis));
  tab("review").click(); await wait(30);
  const rv = d.querySelector(".review").textContent;
  ["PROGRESS", "SKILLS IN THE APP", "ADJUSTMENTS THE APP MADE", "MONTHLY CHECK-INS", "NOTES FROM THE FAMILY", "SUGGESTED FOCUS"].forEach((h) => { if (!rv.includes(h)) fail("review missing " + h); });
  if (!/pointed at the cow/.test(rv) || !/Settled in well/.test(rv) || !/Settles into the routine: Not yet/.test(rv)) fail("review missing notes or check-in");
  if (!/Keep building: settles into the routine/.test(rv)) fail("review should suggest focus from a 'Not yet' rating");
  if (!/PAINTINGS AND MEMORIES/.test(rv)) fail("review missing paintings section");
  if (![...d.querySelectorAll(".btn")].some((b) => /Month 1 \(/.test(b.textContent))) fail("gallery book buttons missing");
  const book = await w.OFS.buildBookHTML(1);
  if (!/gallery book: Month 1/.test(book) || !/<svg/.test(book) || !/class="w"/.test(book)) fail("gallery book html wrong");
  tab("settings").click(); await wait(60);
  if (!d.querySelector("#pName") || ![...d.querySelectorAll(".btn")].some((b) => /backup/i.test(b.textContent))) fail("settings missing");
  d.querySelector("#pBack").click(); await wait(30);
  if (!d.querySelector(".home")) fail("back to play failed");

  // leaving mid-session must not break anything
  d.querySelector(".play").click(); await wait(80);
  d.querySelector("#homeBtn").dispatchEvent(new w.Event("pointerdown")); await wait(80);
  if (!d.querySelector(".home")) fail("hold-to-go-home failed");
  await wait(300);

  if (errors.length) fail("Browser errors:\n" + errors.slice(0, 5).join("\n"));
  console.log("OK: all " + TOTAL + " lessons play to a finished painting in order; adaptation, bonus play and plan end handled; together moment, report card, plan, guide, notes, check-in, review and settings all work.");
  w.close(); server.close(); process.exit(0);
})().catch((e) => { console.error("FAIL:", e.message); process.exit(1); });
