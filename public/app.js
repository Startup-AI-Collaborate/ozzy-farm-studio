"use strict";
(() => {
  /* ---------- small helpers ---------- */
  const fast = () => !!window.__fast; // test hook only
  const $ = (s, r = document) => r.querySelector(s);
  const h = (tag, cls, content) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (content != null) { if (typeof content === "string") e.innerHTML = content; else e.append(content); }
    return e;
  };
  const rnd = (n) => Math.floor(Math.random() * n);
  const shuffle = (a) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = rnd(i + 1); [b[i], b[j]] = [b[j], b[i]]; } return b; };
  const pickN = (a, n) => shuffle(a).slice(0, n);
  const reduced = () => !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  /* A "run" is one session or screen. Leaving it bumps `cur`, and every awaited helper
     then throws Cancel so stale flows stop quietly. */
  let cur = 0;
  class Cancel extends Error {}
  window.addEventListener("unhandledrejection", (e) => { if (e.reason instanceof Cancel) e.preventDefault(); });

  const sleep = (ms) => { const me = cur; return new Promise((r) => setTimeout(r, fast() ? 2 : ms)).then(() => { if (me !== cur) throw new Cancel(); }); };
  const timers = new Set();
  const later = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); fn(); }, fast() ? 5 : ms); timers.add(id); return id; };
  const every = (fn, ms) => { const id = setInterval(fn, fast() ? 40 : ms); timers.add(id); return id; };
  const clearTimers = () => { timers.forEach((id) => { clearTimeout(id); clearInterval(id); }); timers.clear(); };

  /* ---------- storage ---------- */
  const store = {
    get(k, d) { try { const v = localStorage.getItem("ofs:" + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem("ofs:" + k, JSON.stringify(v)); } catch (e) { /* private mode */ } },
  };
  const settings = Object.assign({ name: "Ozzy", phraseMode: "plan", rate: 0.8, voice: "", sfx: true }, store.get("settings", {}));
  const prog = Object.assign({ sessions: 0, days: [], attempts: 0, gallery: [], lessons: [], together: [], stats: {}, adapt: {}, adaptLog: [], skips: [], swap: null }, store.get("prog", {}));
  const saveSettings = () => store.set("settings", settings);
  const saveProg = () => store.set("prog", prog);
  /* A new child starts at lesson 1. A device that was already in use before the app tracked lessons keeps lesson 1 as "done earlier";
     devices that already have that credit keep it, because their saved progress is never changed here. */
  if (!prog.skipFirst) {
    prog.skipFirst = true;
    if (!prog.lessons.length && prog.sessions) prog.lessons.push({ n: 1, day: "2000-01-01", ts: 0, pre: true });
    saveProg();
  }
  /* Where lesson 1 counts as done earlier, its practice is credited in the report card too (colours, free painting, phrases),
     marked as "earlier". Only practice is credited, never accuracy, because that first session was not measured. */
  if (!prog.preStats) {
    prog.preStats = true;
    if (prog.lessons.some((l) => l.pre)) {
      ["colour", "splash", "phrases"].forEach((k) => { const st = prog.stats[k] || (prog.stats[k] = { r: 0, f: 0 }); st.pre = Math.max(st.pre || 0, 3); });
      saveProg();
    }
  }

  const idb = {
    db: null,
    open() {
      if (!this.db) {
        this.db = new Promise((res, rej) => {
          if (!window.indexedDB) return rej(new Error("no idb"));
          const r = indexedDB.open("ozzy", 2);
          r.onupgradeneeded = () => {
            ["recs", "media"].forEach((n) => { if (!r.result.objectStoreNames.contains(n)) r.result.createObjectStore(n, { keyPath: "id", autoIncrement: true }); });
          };
          r.onsuccess = () => res(r.result);
          r.onerror = () => rej(r.error);
        });
      }
      return this.db;
    },
    async tx(mode, fn, name) {
      const db = await this.open(); name = name || "recs";
      return new Promise((res, rej) => {
        const t = db.transaction(name, mode); const s = t.objectStore(name); const req = fn(s);
        t.oncomplete = () => res(req && req.result); t.onerror = () => rej(t.error);
      });
    },
    add(rec) { return this.tx("readwrite", (s) => s.add(rec)); },
    all() { return this.tx("readonly", (s) => s.getAll()); },
    del(id) { return this.tx("readwrite", (s) => s.delete(id)); },
    clear() { return this.tx("readwrite", (s) => s.clear()); },
  };

  /* ---------- optional farm photos and sounds ---------- */
  let assets = { sounds: [], photos: [] };
  if (typeof fetch === "function") fetch("/api/assets").then((r) => r.json()).then((a) => { assets = a; }).catch(() => {});
  const assetFile = (kind, key) => {
    const f = (assets[kind] || []).find((n) => n.toLowerCase().startsWith(key + "."));
    return f ? "/" + kind + "/" + encodeURIComponent(f) : null;
  };
  const pic = (key, emoji) => { const f = assetFile("photos", key); return f ? '<img alt="" src="' + f + '">' : '<span class="emo">' + emoji + "</span>"; };

  /* ---------- sound effects (soft, synthesised) ---------- */
  let ac = null, master = null;
  function audio() {
    if (!ac) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      ac = new C(); master = ac.createGain(); master.gain.value = 0.5; master.connect(ac.destination);
    }
    if (ac.state === "suspended") ac.resume();
    return ac;
  }
  function tone(freq, t0, dur, type, vol) {
    const a = audio(); if (!a || !settings.sfx) return;
    const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + t0;
    o.type = type || "sine"; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol || 0.18, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
  }
  const sfx = {
    chime() { [523, 659, 784].forEach((f, i) => tone(f, i * 0.12, 0.55, "sine", 0.17)); },
    fanfare() { [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.14, 0.7, "sine", 0.16)); },
    tick() { tone(660, 0, 0.12, "sine", 0.14); },
    bell() { tone(880, 0, 1.1, "sine", 0.18); tone(1320, 0, 0.8, "sine", 0.08); },
    splat() {
      const a = audio(); if (!a || !settings.sfx) return;
      const len = Math.floor(a.sampleRate * 0.22), buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
      f.type = "lowpass"; f.frequency.value = 700; g.gain.value = 0.25; s.buffer = buf; s.connect(f); f.connect(g); g.connect(master); s.start();
    },
  };

  /* ---------- letter sounds: "h" as in hen, never "aitch" ----------
     Played from public/sounds/letter-<letter>.*, because a device's voice tends to say the letter's name. The clips there now are a computer
     voice standing in until someone records them; a recording with the same name replaces it. The spellings below are only a fallback. */
  const LETTER_SAY = { a: "ah", b: "buh", c: "kuh", d: "duh", e: "eh", g: "guh", h: "huh", i: "ih", n: "nuh", o: "aw", p: "puh", r: "ruh", s: "suh", t: "tuh", u: "uh" };
  const letterBuf = {};
  let letterSrc = null;
  function stopLetter() { if (letterSrc) { const s = letterSrc; letterSrc = null; try { s.stop(); } catch (e) { /* already over */ } } }
  function loadLetter(l) {
    const a = audio(), f = assetFile("sounds", "letter-" + l);
    if (!a || !f) return Promise.resolve(null);
    return letterBuf[l] || (letterBuf[l] = fetch(f).then((r) => r.arrayBuffer()).then((b) => a.decodeAudioData(b)).catch(() => { delete letterBuf[l]; return null; }));
  }
  async function letterSound(l) {
    const me = cur, buf = await loadLetter(l);
    if (me !== cur) throw new Cancel();
    if (!buf) return say(LETTER_SAY[l] || l, { rate: 0.7 });
    stopSpeech();
    await new Promise((res) => {
      const s = ac.createBufferSource(); letterSrc = s; s.buffer = buf; s.connect(ac.destination);
      s.onended = res; setTimeout(res, buf.duration * 1000 + 400); s.start();
    });
    if (me !== cur) throw new Cancel();
  }

  /* ---------- speech (the app's voice) ---------- */
  const hasTTS = "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
  const stopSpeech = () => { stopLetter(); if (hasTTS) try { speechSynthesis.cancel(); } catch (e) { /* ignore */ } };
  /* Ozzy's teachers have women's voices, so the app prefers a pleasant, clear female voice.
     Browsers don't report gender, so we go by well-known voice names, then by quality. */
  const FEMALE = /\b(female|woman|veena|neerja|heera|lekha|kalpana|samantha|karen|moira|tessa|serena|fiona|kate|susan|zira|hazel|jenny|aria|natasha|libby|sonia|catherine|victoria|allison|ava|nicky|joanna|salli|ivy|kendra|kimberly|emma|amy|olivia|clara|michelle|sara|eva|jane|linda)\b/i;
  const MALE = /\b(male|man|rishi|prabhat|ravi|hemant|daniel|alex|fred|oliver|david|mark|george|ryan|thomas|aaron|arthur|guy|james|matthew|gordon|rocko|eddy|reed|brian|russell|liam|joey|justin|kevin|ralph|albert)\b/i;
  function voiceScore(v) {
    const n = v.name || "", l = v.lang || "";
    let sc = 0;
    if (MALE.test(n) && !/\bfemale\b/i.test(n)) sc -= 100;
    if (FEMALE.test(n)) sc += 50;
    if (/en[-_]IN/i.test(l)) sc += 12; else if (/en[-_](GB|AU)/i.test(l)) sc += 8; else if (/en[-_]US/i.test(l)) sc += 6; else if (/^en/i.test(l)) sc += 2; else sc -= 200;
    if (/premium|enhanced|natural|neural|online/i.test(n)) sc += 10;
    if (/novelty|whisper|bad |good |bells|boing|organ|zarvox|trinoids|cellos|albert|bubbles|superstar/i.test(n)) sc -= 300;
    return sc;
  }
  function pickVoice() {
    if (!hasTTS) return null;
    const vs = speechSynthesis.getVoices();
    if (settings.voice) { const v = vs.find((x) => x.voiceURI === settings.voice); if (v) return v; }
    const en = vs.filter((v) => /^en/i.test(v.lang));
    return en.length ? en.slice().sort((a, b) => voiceScore(b) - voiceScore(a))[0] : null;
  }
  function say(text, opt) {
    const me = cur; opt = opt || {};
    return new Promise((res) => {
      if (!hasTTS) return setTimeout(res, fast() ? 2 : 500 + text.length * 60);
      stopSpeech();
      const u = new SpeechSynthesisUtterance(text), v = pickVoice();
      if (v) { u.voice = v; u.lang = v.lang; } else u.lang = "en-IN";
      u.rate = opt.rate != null ? opt.rate : settings.rate; u.pitch = opt.pitch != null ? opt.pitch : 1.05;
      let done = false, to = 0;
      const fin = () => { if (done) return; done = true; clearTimeout(to); res(); };
      u.onend = fin; u.onerror = fin; to = setTimeout(fin, 1500 + text.length * 260);
      speechSynthesis.speak(u);
    }).then(() => { if (me !== cur) throw new Cancel(); });
  }
  function playFile(url) {
    const me = cur;
    return new Promise((res) => { const a = new Audio(url); a.onended = res; a.onerror = res; setTimeout(res, 6000); a.play().catch(res); })
      .then(() => { if (me !== cur) throw new Cancel(); });
  }

  /* ---------- microphone: optional, never required ---------- */
  let micStream = null, micDenied = false;
  const micOK = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
  async function getMic() {
    if (micStream) return micStream;
    try {
      micStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: true } });
      return micStream;
    } catch (e) { micDenied = true; throw e; }
  }
  async function record(maxMs, onLevel) {
    const stream = await getMic(), a = audio();
    let src = null, an = null, raf = 0;
    if (a) {
      src = a.createMediaStreamSource(stream); an = a.createAnalyser(); an.fftSize = 512; src.connect(an);
      const data = new Uint8Array(an.fftSize);
      const loop = () => { an.getByteTimeDomainData(data); let s = 0; for (const v of data) { const d = (v - 128) / 128; s += d * d; } onLevel && onLevel(Math.sqrt(s / data.length)); raf = requestAnimationFrame(loop); };
      loop();
    }
    const chunks = [], mr = new MediaRecorder(stream);
    mr.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
    const stopped = new Promise((res) => { mr.onstop = () => res(new Blob(chunks, { type: mr.mimeType || "audio/mp4" })); });
    mr.start();
    const timer = setTimeout(() => { if (mr.state === "recording") mr.stop(); }, maxMs);
    return {
      stop() { if (mr.state === "recording") mr.stop(); },
      done: stopped.then((b) => { cancelAnimationFrame(raf); clearTimeout(timer); try { src && src.disconnect(); } catch (e) { /* ignore */ } return b; }),
    };
  }
  /* Quiet voices are normalised up, so a whisper plays back clearly. */
  async function playBoosted(blob) {
    const a = audio(); if (!a) return;
    try {
      const buf = await a.decodeAudioData(await blob.arrayBuffer());
      let peak = 0;
      for (let c = 0; c < buf.numberOfChannels; c++) { const d = buf.getChannelData(c); for (let i = 0; i < d.length; i++) { const v = Math.abs(d[i]); if (v > peak) peak = v; } }
      const g = a.createGain(); g.gain.value = Math.min(10, 0.7 / Math.max(peak, 0.01));
      const s = a.createBufferSource(); s.buffer = buf; s.connect(g); g.connect(a.destination); s.start();
      await new Promise((r) => setTimeout(r, buf.duration * 1000 + 150));
    } catch (e) { /* playback is a bonus */ }
  }
  async function saveRec(word, blob) { try { return await idb.add({ word, ts: Date.now(), blob, type: blob.type }); } catch (e) { return null; } }

  /* ---------- icons ---------- */
  const W = 'fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"';
  const ICON = {
    arrow: '<svg viewBox="0 0 48 48"><path d="M10 24h26M26 12l12 12-12 12" ' + W + "/></svg>",
    up: '<svg viewBox="0 0 48 48"><path d="M24 40V10M11 23l13-13 13 13" ' + W + "/></svg>",
    mic: '<svg viewBox="0 0 48 48"><rect x="17" y="5" width="14" height="26" rx="7" fill="#fff"/><path d="M10 22v2a14 14 0 0 0 28 0v-2M24 38v6" ' + W + "/></svg>",
    speaker: '<svg viewBox="0 0 48 48"><path d="M8 19h8l10-8v26l-10-8H8z" fill="#fff" stroke="#fff" stroke-width="2" stroke-linejoin="round"/><path d="M32 17a10 10 0 0 1 0 14M37 12a17 17 0 0 1 0 24" ' + W + "/></svg>",
    home: '<svg viewBox="0 0 48 48"><path d="M7 24L24 9l17 15M13 21v18h22V21" ' + W + "/></svg>",
    gallery: '<svg viewBox="0 0 48 48"><rect x="7" y="9" width="34" height="30" rx="4" ' + W + '/><path d="M11 34l10-12 7 8 4-5 7 9" ' + W + '/><circle cx="32" cy="18" r="3" fill="#fff"/></svg>',
    tick: '<svg viewBox="0 0 48 48"><path d="M11 25l9 9 17-19" ' + W + "/></svg>",
    brush: '<svg viewBox="0 0 100 100"><path d="M72 12l16 16-38 38-16-16z" fill="#fff"/><path d="M34 50c-11 0-18 8-18 17 0 8-5 13-10 15 15 7 38 3 45-14z" fill="#F6C445"/></svg>',
  };

  /* ---------- the painting that fills in as he plays ---------- */
  const INK = "#2A2D4A";
  const SC = window.SCENES_API;
  let REGIONS = SC.byId("farm").regions;
  /* Little extras join the painting as he learns: the animal he met, the number story, the face he matched. */
  const EXSLOTS = [[330, 214, 36], [212, 236, 34], [118, 48, 38], [232, 62, 36]];
  function paintingSVG(fills, newIdx, extras, scene) {
    const regions = scene ? SC.byId(scene).regions : REGIONS;
    const parts = regions.map((r, i) => '<g class="rg' + (i === newIdx ? " new" : "") + '" fill="' + (fills[i] || "#fff") + '" stroke="' + INK + '" stroke-width="3" stroke-linejoin="round">' + r.s + "</g>").join("");
    const ex = (extras || []).slice(0, EXSLOTS.length).map((x, i) => {
      const [cx, cy, sz] = EXSLOTS[i];
      return x.c ? '<circle class="ex" cx="' + cx + '" cy="' + cy + '" r="15" fill="' + x.c + '" stroke="' + INK + '" stroke-width="3"/>'
        : '<text class="ex" x="' + cx + '" y="' + cy + '" font-size="' + sz + '" text-anchor="middle" dominant-baseline="central">' + x.e + "</text>";
    }).join("");
    return '<svg viewBox="0 0 400 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Painting">' + parts + "<g>" + ex + "</g></svg>";
  }

  /* ---------- screen plumbing ---------- */
  const stage = $("#stage"), thumb = $("#thumb"), homeBtn = $("#homeBtn"), skipBtn = $("#skipBtn");
  homeBtn.innerHTML = ICON.home;
  let fills = Array(REGIONS.length).fill(null);
  const zoom = () => {
    if ($("#app > .overlay")) return;
    const o = h("div", "overlay", '<div class="bigart">' + paintingSVG(fills, -1, session.extras) + "</div>");
    o.onclick = () => o.remove(); $("#app").append(o);
  };
  thumb.setAttribute("role", "button"); thumb.tabIndex = 0; thumb.setAttribute("aria-label", "Zoom in on the painting");
  thumb.onclick = zoom; thumb.onkeydown = (e) => { if (e.key === "Enter") zoom(); };

  function show(node) { document.querySelectorAll("#app > .overlay").forEach((o) => o.remove()); clearTimers(); stopSpeech(); stage.replaceChildren(node); node.classList.add("enter"); }
  function paintNext(color) {
    const i = fills.findIndex((f) => !f); if (i < 0) return;
    fills[i] = color || REGIONS[i].c;
    thumb.innerHTML = paintingSVG(fills, i, session.extras);
    thumb.classList.remove("bump"); void thumb.offsetWidth; thumb.classList.add("bump");
  }
  function confetti() {
    if (reduced()) return;
    const box = h("div", "confetti"), cols = ["#E23D3D", "#F6C21B", "#2F6FDE", "#3BA55D", "#F06FA8", "#F28A1E"];
    for (let i = 0; i < 16; i++) {
      const d = h("i"); d.style.cssText = "left:" + (5 + rnd(90)) + "%;background:" + cols[i % 6] + ";animation-delay:" + rnd(300) + "ms;--dx:" + (rnd(60) - 30) + "px";
      box.append(d);
    }
    stage.append(box); later(() => box.remove(), 1900);
  }
  async function rewardPaint(color) {
    paintNext(color); sfx.chime(); confetti();
    await say("Well done!", { rate: 0.8 });
    await sleep(500);
  }
  function holdButton(el, ms, fn) {
    let t = 0;
    const stop = () => { clearTimeout(t); el.classList.remove("holding"); };
    el.style.setProperty("--hold", ms + "ms"); // lets CSS fill the button over exactly the hold time
    el.addEventListener("pointerdown", () => { el.classList.add("holding"); t = setTimeout(() => { stop(); fn(); }, fast() ? 5 : ms); });
    ["pointerup", "pointerleave", "pointercancel"].forEach((ev) => el.addEventListener(ev, stop));
    el.addEventListener("keydown", (e) => { if (e.key === "Enter") fn(); });
  }

  /* ---------- reusable: optional "say it" + next ---------- */
  function makeMic(word) {
    const wrap = h("div", "mic"), ring = h("i", "ring"), b = h("button", "round micbtn", ICON.mic);
    b.setAttribute("aria-label", "Say it"); wrap.append(ring, b);
    const api = { el: wrap, attempts: 0, onStart() {}, onAttempt() {} };
    let rec = null;
    b.onclick = async () => {
      if (rec) { rec.stop(); return; }
      try {
        stopSpeech(); // Pip stops talking, so the recording holds only the child's voice
        api.onStart(); b.classList.add("rec");
        rec = await record(4500, (l) => { ring.style.transform = "scale(" + (1 + Math.min(1.4, l * 18)) + ")"; });
        const blob = await rec.done; rec = null;
        b.classList.remove("rec"); ring.style.transform = "";
        api.attempts++; prog.attempts++; saveProg();
        if (blob && blob.size > 0) { saveRec(word, blob).then((id) => { if (id != null) session.recs[word] = id; }); await playBoosted(blob); }
        api.onAttempt();
      } catch (e) { rec = null; b.classList.remove("rec"); wrap.remove(); api.onAttempt(); } // no microphone: the screen still moves on by itself
    };
    return api;
  }
  /* The one place the child is asked to talk, so every activity invites him the same way: his name, what to press, and the words to say.
     Without a microphone there is no red button on the screen, so that part is left out. */
  const turnLine = (word, hasMic) => "Your turn, " + settings.name + "! " + (hasMic ? "Press the red button and say, " : "Say, ") + word + ".";
  function respond(parent, opt) {
    const me = cur;
    return new Promise((res) => {
      const bar = h("div", "respond"), next = h("button", "round next", ICON.arrow);
      next.setAttribute("aria-label", "Next");
      let tm = 0;
      const fin = () => { clearTimeout(tm); if (me === cur) res(); };
      const arm = () => { clearTimeout(tm); tm = later(fin, opt.idleMs || 45000); };
      const hasMic = micOK() && !micDenied;
      if (hasMic) {
        const m = makeMic(opt.word); m.el.classList.add("ready"); m.onStart = () => { clearTimeout(tm); m.el.classList.remove("ready"); }; m.onAttempt = arm; bar.append(m.el);
      }
      bar.append(next); next.onclick = fin; parent.append(bar); arm();
      say(turnLine(opt.word, hasMic), { rate: 0.75 }).catch(() => {});
    });
  }

  /* ---------- reusable: pick the right picture (errorless: wrong taps just wobble) ---------- */
  function choiceRound(parent, o) {
    return new Promise((resolve) => {
      const me = cur; let wrong = 0, done = false;
      const row = h("div", "choices " + (o.cls || "")), rep = h("button", "replay", ICON.speaker);
      rep.setAttribute("aria-label", "Hear it again");
      const cards = o.options.map((opt, i) => {
        const b = h("button", "card", opt.node); if (i === o.target) b.dataset.correct = "1";
        b.onclick = async () => {
          if (done) return;
          if (i === o.target) { done = true; clearTimers(); const first = wrong === 0 && !cards[o.target].classList.contains("hint"); if (o.skill) track(o.skill, first); b.classList.add("win"); sfx.tick(); resolve({ i, first }); return; }
          wrong++; b.classList.remove("wobble"); void b.offsetWidth; b.classList.add("wobble");
          if (wrong >= 2) cards[o.target].classList.add("hint");
          try { await (opt.say ? opt.say() : null); } catch (e) { /* cancelled */ }
        };
        return b;
      });
      row.append(...cards); parent.append(rep, row);
      rep.onclick = () => { o.prompt().catch(() => {}); };
      if (o.hintFirst) cards[o.target].classList.add("hint");
      let n = 0;
      every(() => { if (done || me !== cur) return; n++; o.prompt().catch(() => {}); if (n >= 2) cards[o.target].classList.add("hint"); }, 9000);
    });
  }

  /* ---------- the plan: which lesson is next, and what it asks of him ---------- */
  const C = window.CURRICULUM;
  const today = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  /* Every finished lesson unlocks the next one, so a keen day can hold two or three. After the plan ends, play is free bonus play.
     A grown-up can "swap today": a different lesson is played today without moving the plan, and the planned one is still next. */
  function planNow() {
    const done = prog.lessons.length, total = C.LESSONS.length;
    if (done >= total) return { lesson: C.freeLesson(C.WEEKS.length), bonus: true, complete: true };
    const sw = prog.swap && prog.swap.day === today() ? C.LESSONS.find((l) => l.n === prog.swap.n) : null;
    if (sw) return { lesson: sw, bonus: false, swap: true };
    return { lesson: C.LESSONS[done], bonus: false };
  }
  let session = { lesson: C.freeLesson(1), bonus: true, swap: false, mem: [], extras: [], recs: {} };
  const refreshThumb = () => { if (!thumb.hidden) thumb.innerHTML = paintingSVG(fills, -1, session.extras); };
  /* Every painting remembers up to three words from the day, and gets a little extra drawn in. */
  function remember(m) {
    const x = m.k === "phrase" ? (m.first ? 2 : 1) : (m.first ? 3 : 1), old = session.mem.find((y) => y.w === m.w);
    if (old) { old.x = Math.max(old.x, x); return; }
    session.mem.push({ w: m.w, k: m.k, e: m.e || null, q: m.q || null, vw: m.vw || m.w, x });
    if (m.extra && m.e && session.extras.length < EXSLOTS.length) { session.extras.push(m.e.charAt(0) === "#" ? { c: m.e } : { e: m.e }); refreshThumb(); }
  }
  function pickMemory() {
    const c = session.mem.map((m) => Object.assign({}, m, { sc: m.x + (session.recs[m.vw] ? 2 : 0) + Math.random() * 0.5 })).sort((a, b) => b.sc - a.sc);
    const out = [], kinds = new Set();
    c.forEach((m) => { if (out.length < 3 && !kinds.has(m.k)) { out.push(m); kinds.add(m.k); } });
    c.forEach((m) => { if (out.length < 3 && !out.includes(m)) out.push(m); });
    return out.map(({ w, k, e, q, vw }) => ({ w, k, e, q, vw }));
  }
  /* The week's settings, nudged by what the app has learned about him (see adaptAfterSession). */
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const cfg = () => {
    const b = session.lesson.cfg, a = prog.adapt || {};
    return Object.assign({}, b, { colours: clamp(b.colours + (a.colours || 0), 3, 7), animals: clamp(b.animals + (a.animals || 0), 3, 6),
      faces: clamp(b.faces + (a.faces || 0), 2, 4), crows: b.crows ? clamp(b.crows + (a.crows || 0), 2, 5) : b.crows });
  };
  const track = (skill, first) => {
    const s = prog.stats[skill] || (prog.stats[skill] = { r: 0, f: 0 });
    s.r++; if (first) s.f++;
    s.recent = (s.recent || []).concat(first ? 1 : 0).slice(-10);
    saveProg();
  };
  /* Self-learning, kept gentle: when he finds the right picture straight away on almost every one of the last 10 rounds of a skill,
     that skill gets a little harder (one more picture to choose from). When he mostly needs help, it gets a little easier.
     Each change is logged so the grown-ups can see it, and needs fresh evidence before the next change. */
  const LEVERS = { colour: ["colours", "Colours", "colour to choose from"], sound: ["animals", "Animal sounds", "animal to choose from"],
    feelings: ["faces", "Feelings", "face to choose from"], crows: ["crows", "Number stories", "crow in the biggest story"] };
  function adaptAfterSession() {
    Object.keys(LEVERS).forEach((skill) => {
      const s = prog.stats[skill], rec = s && s.recent; if (!rec || rec.length < 9) return;
      const ratio = rec.reduce((a, b) => a + b, 0) / rec.length, key = LEVERS[skill][0], cur0 = prog.adapt[key] || 0;
      let dir = 0; if (ratio >= 0.85 && cur0 < 2) dir = 1; else if (ratio <= 0.35 && cur0 > -2) dir = -1;
      if (!dir) return;
      prog.adapt[key] = cur0 + dir; s.recent = [];
      prog.adaptLog.push({ ts: Date.now(), skill, label: LEVERS[skill][1], dir, ratio: Math.round(ratio * 100), offset: prog.adapt[key], what: (dir > 0 ? "one more " : "one fewer ") + LEVERS[skill][2] });
      if (prog.adaptLog.length > 40) prog.adaptLog.shift();
    });
    saveProg();
  }
  const firstTime = (skill) => ((prog.stats[skill] || {}).r || 0) < 3;
  const askWhere = (w) => (cfg().questions ? "Where is the " + w + "?" : w);
  const askColour = (w) => (cfg().questions ? "Where is " + w + "?" : w);
  const askFace = (w) => (cfg().questions ? "Which face is " + w + "?" : w);
  const phraseLen = () => (settings.phraseMode === "2" ? 2 : settings.phraseMode === "3" ? 3 : cfg().phraseLen);
  /* Three counted rounds that build up to the week's limit: 3 -> 1,2,3; 5 -> 3,4,5; 10 -> 6,8,10 */
  const countFor = (r) => { const m = cfg().count, step = m > 5 ? 2 : 1; return Math.max(1, m - (2 - r) * step); };

  /* ---------- activities ---------- */
  const COLORS = [
    { n: "red", hex: "#E23D3D" }, { n: "blue", hex: "#2F6FDE" }, { n: "yellow", hex: "#F6C21B" }, { n: "green", hex: "#3BA55D" },
    { n: "orange", hex: "#F28A1E" }, { n: "pink", hex: "#F06FA8" }, { n: "purple", hex: "#8A4FD0" },
  ];
  const potSVG = (hex) => '<svg viewBox="0 0 100 100"><path d="M14 32V78Q14 93 50 93T86 78V32Z" fill="' + hex + '" stroke="' + INK + '" stroke-width="4"/><ellipse cx="50" cy="32" rx="36" ry="11" fill="' + hex + '" stroke="' + INK + '" stroke-width="4"/><ellipse cx="50" cy="32" rx="36" ry="11" fill="#fff" opacity=".4"/><path d="M32 22Q50 4 68 22" fill="none" stroke="' + INK + '" stroke-width="4"/></svg>';
  const BLOB = "M100 18C130 10 168 30 178 62C192 98 170 140 138 160C108 182 64 176 40 150C14 122 18 78 42 52C58 32 78 22 100 18Z";

  /* one splash of paint on a pad (used by free painting and turn-taking) */
  function dab(pad, color, e) {
    const r = pad.getBoundingClientRect();
    const x = e && e.clientX ? e.clientX - r.left : r.width * (0.2 + Math.random() * 0.6);
    const y = e && e.clientY ? e.clientY - r.top : r.height * (0.2 + Math.random() * 0.6);
    const d = h("i", "dab"); d.style.cssText = "left:" + x + "px;top:" + y + "px;background:" + color; pad.append(d);
  }

  async function actColour() {
    const set = COLORS.slice(0, cfg().colours), used = [];
    for (let r = 0; r < 3; r++) {
      const target = shuffle(set.filter((c) => !used.includes(c)))[0] || set[0]; used.push(target);
      const opts = shuffle([target, ...pickN(set.filter((c) => c !== target), 2)]);
      const n = h("div", "scene"), board = h("div", "board"); n.append(board); show(n);
      const prompt = () => say(askColour(target.n), { rate: 0.7 });
      prompt().catch(() => {});
      const cr = await choiceRound(n, {
        cls: "pots", skill: "colour", options: opts.map((c) => ({ node: potSVG(c.hex), say: () => say(c.n, { rate: 0.7 }) })),
        target: opts.indexOf(target), prompt, hintFirst: firstTime("colour") && r === 0,
      });
      remember({ w: target.n, k: "colour", e: target.hex, q: target.n, first: cr.first, extra: true });
      board.innerHTML = '<svg class="splat" viewBox="0 0 200 200"><path d="' + BLOB + '" fill="' + target.hex + '"/></svg><div class="bword">' + target.n + "</div>";
      sfx.splat(); await say(target.n + "!", { rate: 0.75 });
      $(".pots", n).style.visibility = "hidden"; // so "the red button" can't be mistaken for a red paint pot
      await respond(n, { word: target.n });
      await rewardPaint(target.hex);
    }
  }

  async function actSplash() {
    const set = COLORS.slice(0, Math.max(3, cfg().colours));
    let k = 0;
    for (let r = 0; r < 3; r++) {
      const n = h("div", "scene"), pad = h("button", "splashpad"); pad.setAttribute("aria-label", "Paint here"); n.append(pad); show(n);
      say(r === 0 ? "Tap to paint!" : "More paint!", { rate: 0.8 }).catch(() => {});
      await new Promise((res) => {
        let t = 0; const me = cur;
        pad.onclick = (e) => {
          const c = set[k++ % set.length]; dab(pad, c.hex, e); sfx.splat(); say(c.n, { rate: 0.8 }).catch(() => {});
          if (++t >= 2) res();
        };
        every(() => { if (me === cur && t === 0) pad.classList.toggle("nudge"); }, 2500);
      });
      track("splash", true); await sleep(500); await rewardPaint();
    }
  }

  /* ---------- colouring a sketch: the paint stays inside the part where his finger went down, so covering the sky never spoils the flower.
     Any colour is right anywhere. Once a part is nearly covered, the last little gaps fill themselves and Pip names what he made ("pink petals"). ---------- */
  function sketchPainter(sk) {
    if (!window.Path2D) return null;
    const probe = document.createElement("canvas").getContext("2d"); if (!probe) return null;
    const parts = sk.parts.map((p) => ({ n: p.n, shapes: p.d.map((d) => new Path2D(d)), pts: [], left: 0, full: false }));
    const hit = (x, y) => { for (let i = parts.length - 1; i >= 0; i--) if (parts[i].shapes.some((s) => probe.isPointInPath(s, x, y))) return parts[i]; return null; };
    /* A grid of sample points shows how much of each part he has covered. */
    for (let y = 2.5; y < 300; y += 5) for (let x = 2.5; x < 400; x += 5) { const p = hit(x, y); if (p) p.pts.push({ x, y, c: null }); }
    parts.forEach((p) => { p.left = p.pts.length; });
    const scaled = (w, hh) => { const c = document.createElement("canvas"); c.width = w; c.height = hh; const g = c.getContext("2d"); g.scale(w / 400, hh / 300); return [c, g]; };
    return {
      hit,
      /* The part as a flat sheet of one colour, with everything in front of it cut out. */
      sheet(part, hex, w, hh) {
        const [c, g] = scaled(w, hh); g.fillStyle = hex; part.shapes.forEach((s) => g.fill(s));
        g.globalCompositeOperation = "destination-out"; parts.slice(parts.indexOf(part) + 1).forEach((p) => p.shapes.forEach((s) => g.fill(s)));
        return c;
      },
      lines(g, w, hh) {
        g.setTransform(w / 400, 0, 0, hh / 300, 0, 0); g.clearRect(0, 0, 400, 300);
        g.lineWidth = 4; g.lineJoin = g.lineCap = "round"; g.strokeStyle = g.fillStyle = INK;
        parts.slice(1).forEach((p) => p.shapes.forEach((s) => { g.globalCompositeOperation = "destination-out"; g.fill(s); g.globalCompositeOperation = "source-over"; g.stroke(s); }));
        sk.ink.forEach((d) => g.fill(new Path2D(d))); (sk.line || []).forEach((d) => g.stroke(new Path2D(d)));
      },
      /* Note what a stroke from a to b covered. Returns the part's main colour when that stroke finishes it. */
      cover(part, a, b, rad, color) {
        const dx = b[0] - a[0], dy = b[1] - a[1], len = dx * dx + dy * dy;
        part.pts.forEach((q) => {
          const t = len ? Math.max(0, Math.min(1, ((q.x - a[0]) * dx + (q.y - a[1]) * dy) / len)) : 0, ex = q.x - a[0] - t * dx, ey = q.y - a[1] - t * dy;
          if (ex * ex + ey * ey <= rad * rad) { if (!q.c) part.left--; q.c = color; }
        });
        if (part.full || part.left > Math.max(part.pts.length * 0.15, Math.min(12, part.pts.length * 0.4))) return null; // small parts are fiddly, so they need less
        part.full = true;
        const tally = new Map(); part.pts.forEach((q) => { const c = q.c || color; tally.set(c, (tally.get(c) || 0) + 1); });
        return [...tally].sort((m, n) => n[1] - m[1])[0][0];
      },
    };
  }

  /* ---------- finger painting: a big white canvas. He drags a finger (or the mouse) to paint, or just taps for a dot.
     Big paint pots change the colour, and he presses the green tick when he decides it is finished. No timer ends it.
     With a sketch, the same canvas becomes a picture to colour. ---------- */
  function fingerCanvas(parent, sketch) {
    return new Promise((resolve) => {
      const me = cur, wrap = h("div", "fp"), pots = h("div", "fppots"), board = h("div", "fpboard"), cv = h("canvas", "fpcanvas"), done = h("button", "round next fpdone", ICON.tick);
      cv.setAttribute("role", "img"); cv.setAttribute("aria-label", sketch ? sketch.title + " to colour" : "Painting canvas"); done.setAttribute("aria-label", "All done");
      let col = COLORS[0], used = new Set(), marks = 0, ctx = null, last = null, down = false, finished = false, part = null, ink = null, inkCol = null, sheet = null;
      const art = sketch ? sketchPainter(sketch) : null, top = sketch ? h("canvas", "fplines") : null;
      const potBtns = COLORS.map((c) => {
        const b = h("button", "fppot", potSVG(c.hex)); b.setAttribute("aria-label", c.n);
        b.onclick = () => { col = c; potBtns.forEach((x) => x.classList.toggle("on", x === b)); sfx.tick(); say(c.n, { rate: 0.8 }).catch(() => {}); };
        return b;
      });
      potBtns[0].classList.add("on");
      pots.append(...potBtns); board.append(cv); if (top) board.append(top); wrap.append(pots, board, done); parent.append(wrap);
      /* Size the canvas to its box (sharp on retina). On a rotate, the painting so far is kept and stretched to the new box. */
      const size = () => {
        if (finished || me !== cur) return;
        const r = cv.getBoundingClientRect(); if (!r.width || !r.height) return;
        const dpr = Math.min(window.devicePixelRatio || 1, 2), w = Math.round(r.width * dpr), hh = Math.round(r.height * dpr);
        if (cv.width === w && cv.height === hh && ctx) return;
        let old = null;
        if (ctx) { old = document.createElement("canvas"); old.width = cv.width; old.height = cv.height; const oc = old.getContext("2d"); if (oc) oc.drawImage(cv, 0, 0); else old = null; }
        cv.width = w; cv.height = hh; ctx = cv.getContext("2d"); if (!ctx) return;
        up(); // a stroke in progress belongs to the old size
        if (art) { top.width = w; top.height = hh; art.lines(top.getContext("2d"), w, hh); } // the paint layer stays see-through, so gaps can fill underneath
        else { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, hh); }
        if (old) ctx.drawImage(old, 0, 0, w, hh);
      };
      const up = () => { down = false; last = null; };
      size(); requestAnimationFrame(size); window.addEventListener("resize", size);
      const pt = (e) => { const r = cv.getBoundingClientRect(); return [((e.clientX || 0) - r.left) * cv.width / (r.width || 1), ((e.clientY || 0) - r.top) * cv.height / (r.height || 1)]; };
      const brush = () => Math.max(8, cv.width * (art ? 0.08 : 0.045)); // a fatter brush for colouring, so the sky is not hard work
      const dot = (p) => { if (!ctx) return; ctx.fillStyle = ink; ctx.beginPath(); ctx.arc(p[0], p[1], brush() / 2, 0, Math.PI * 2); ctx.fill(); };
      const line = (a, b) => {
        if (!ctx) return;
        ctx.strokeStyle = ink; ctx.lineWidth = brush(); ctx.lineCap = "round"; ctx.lineJoin = "round";
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      };
      const units = (p) => [p[0] * 400 / cv.width, p[1] * 300 / cv.height];
      const covered = (a, b) => {
        if (!part) return;
        const main = art.cover(part, units(a), units(b), brush() / 2 * 400 / cv.width, inkCol); if (!main) return;
        ctx.globalCompositeOperation = "destination-over"; ctx.drawImage(sheet, 0, 0); ctx.globalCompositeOperation = "source-over";
        cv.dataset.full = (cv.dataset.full ? cv.dataset.full + "," : "") + part.n;
        sfx.chime(); say(main.n + " " + part.n + "!", { rate: 0.75 }).catch(() => {});
      };
      cv.addEventListener("pointerdown", (e) => {
        if (finished || down) return; e.preventDefault(); down = true;
        try { cv.setPointerCapture(e.pointerId); } catch (er) { /* not supported */ }
        if (!ctx) size();
        last = pt(e); ink = col.hex; inkCol = col;
        if (art && ctx) { part = art.hit(...units(last)); if (!part) { up(); return; } sheet = art.sheet(part, col.hex, cv.width, cv.height); ink = ctx.createPattern(sheet, "no-repeat"); }
        dot(last); covered(last, last); marks++; used.delete(col); used.add(col); cv.dataset.marks = marks; sfx.splat();
      });
      cv.addEventListener("pointermove", (e) => {
        if (!down || finished) return; e.preventDefault();
        const evs = (e.getCoalescedEvents && e.getCoalescedEvents()) || []; (evs.length ? evs : [e]).forEach((ev) => { const p = pt(ev); line(last, p); covered(last, p); last = p; });
      });
      ["pointerup", "pointercancel", "lostpointercapture"].forEach((ev) => cv.addEventListener(ev, up));
      cv.addEventListener("contextmenu", (e) => e.preventDefault());
      /* A gentle invitation if the canvas is still empty, twice at most. Never a push to finish. */
      let nudges = 0;
      every(() => { if (me !== cur || finished || marks || nudges >= 2) return; nudges++; board.classList.remove("nudge"); void board.offsetWidth; board.classList.add("nudge"); say("Paint with your finger!", { rate: 0.8 }).catch(() => {}); }, 20000);
      done.onclick = () => {
        if (finished || me !== cur) return;
        finished = true; window.removeEventListener("resize", size); sfx.tick(); done.classList.add("win");
        resolve({ marks, col, used: [...used] });
      };
    });
  }
  async function actFinger() {
    const n = h("div", "scene fpscene"); thumb.hidden = true; show(n);
    say("Paint with your finger!", { rate: 0.8 }).catch(() => {});
    const r = await fingerCanvas(n);
    track("finger", true);
    if (r.marks) remember({ w: r.col.n, k: "colour", e: r.col.hex, q: r.col.n, first: false, extra: true });
    await say(r.marks ? "What a lovely painting!" : "All done!", { rate: 0.8 });
    /* Like every activity, it fills three parts of the day's painting, in the colours he painted with most recently. */
    thumb.hidden = false; thumb.innerHTML = paintingSVG(fills, -1, session.extras);
    const cols = r.used.slice(-3).reverse().map((c) => c.hex);
    paintNext(cols[2]); paintNext(cols[1]); await sleep(300);
    await rewardPaint(cols[0]);
  }
  /* Painting straight from the home screen, any time, outside the lesson plan. First he picks a picture: a sketch to colour, or the blank page.
     Three big pictures at a time; the arrow brings the next three and comes round again. */
  const SK = window.SKETCH_API;
  const BLANK = { title: "White page", svg: '<svg viewBox="0 0 400 300" aria-hidden="true"><path d="M70 190C110 60 170 60 190 150S270 250 330 110" fill="none" stroke="#E23D3D" stroke-width="34" stroke-linecap="round"/></svg>' };
  const PICKS = [...SK.SKETCHES.slice(0, 2), null, ...SK.SKETCHES.slice(2)];
  function pickPainting() {
    cur++; thumb.hidden = true; homeBtn.hidden = false; skipBtn.hidden = true;
    let at = 0;
    const n = h("div", "scene"), row = h("div", "choices fpick"), more = h("button", "round next", ICON.arrow); more.setAttribute("aria-label", "More pictures");
    const deal = () => row.replaceChildren(...PICKS.slice(at, at + 3).map((sk) => {
      const b = h("button", "card", sk ? SK.sketchSVG(sk) : BLANK.svg); b.setAttribute("aria-label", (sk || BLANK).title);
      b.onclick = () => { sfx.tick(); freePaint(sk); };
      return b;
    }));
    more.onclick = () => { at = at + 3 < PICKS.length ? at + 3 : 0; sfx.tick(); deal(); };
    deal(); n.append(row, more); show(n);
    say("Pick a picture!", { rate: 0.8 }).catch(() => {});
  }
  function freePaint(sketch) {
    cur++; const me = cur; thumb.hidden = true; homeBtn.hidden = false; skipBtn.hidden = true;
    const n = h("div", "scene fpscene"); show(n);
    say(sketch ? sketch.title + "! Paint with your finger!" : "Paint with your finger!", { rate: 0.8 }).catch(() => {});
    fingerCanvas(n, sketch).then(async (r) => {
      if (me !== cur) return;
      track(sketch ? "sketch" : "finger", true); sfx.chime(); confetti();
      try { await say(r.marks ? "What a lovely painting!" : "All done!", { rate: 0.8 }); await sleep(600); } catch (e) { return; }
      if (me === cur) goHome();
    });
  }

  const ANIMALS = {
    dog: { e: "🐕", s: "Woof woof!", p: 0.8, w: "woof" }, cat: { e: "🐈", s: "Meow!", p: 1.6, w: "meow" },
    hen: { e: "🐔", s: "Cluck cluck!", p: 1.5, w: "cluck" }, hamster: { e: "🐹", s: "Squeak squeak!", p: 2, w: "squeak" },
    cow: { e: "🐄", s: "Moo!", p: 0.4, w: "moo" }, sheep: { e: "🐑", s: "Baa!", p: 1.2, w: "baa" },
  };
  const animalSound = (k) => { const f = assetFile("sounds", k); return f ? playFile(f) : say(ANIMALS[k].s, { pitch: ANIMALS[k].p, rate: 0.85 }); };

  async function actSound() {
    const keys = Object.keys(ANIMALS).slice(0, cfg().animals), used = [];
    for (let r = 0; r < 3; r++) {
      const target = shuffle(keys.filter((k) => !used.includes(k)))[0] || keys[0]; used.push(target);
      const opts = shuffle([target, ...pickN(keys.filter((k) => k !== target), 2)]);
      const n = h("div", "scene"); show(n);
      const prompt = () => animalSound(target);
      prompt().catch(() => {});
      const cr = await choiceRound(n, {
        skill: "sound", options: opts.map((k) => ({ node: pic(k, ANIMALS[k].e), say: () => animalSound(k) })),
        target: opts.indexOf(target), prompt, hintFirst: firstTime("sound") && r === 0,
      });
      remember({ w: target, k: "animal", e: ANIMALS[target].e, q: target, vw: ANIMALS[target].w, first: cr.first, extra: true });
      await animalSound(target);
      await respond(n, { word: ANIMALS[target].w });
      await rewardPaint();
    }
  }

  const WORDS = { dog: "🐕", cat: "🐈", hen: "🐔", egg: "🥚", milk: "🥛", apple: "🍎", ball: "⚽", shell: "🐚", wave: "🌊", crab: "🦀", fish: "🐟", boat: "⛵", sun: "☀️", pig: "🐖", bus: "🚌", banana: "🍌", bread: "🍞", water: "💧", cow: "🐄", tree: "🌳", duck: "🦆", flower: "🌸" };
  const THEMES = [["dog", "cat", "hen", "egg", "cow", "tree"], ["shell", "wave", "crab", "fish", "boat", "sun"], ["apple", "banana", "milk", "bread", "egg", "water"]];

  async function actWords() {
    const theme = THEMES[(session.lesson.n + session.lesson.week) % 3], used = [];
    for (let r = 0; r < 3; r++) {
      const target = shuffle(theme.filter((k) => !used.includes(k)))[0]; used.push(target);
      const opts = shuffle([target, ...pickN(theme.filter((k) => k !== target), 2)]);
      const n = h("div", "scene"); show(n);
      const prompt = () => say(askWhere(target), { rate: 0.7 });
      prompt().catch(() => {});
      const cr = await choiceRound(n, {
        skill: "words", options: opts.map((k) => ({ node: pic(k, WORDS[k]), say: () => say(k, { rate: 0.7 }) })),
        target: opts.indexOf(target), prompt, hintFirst: firstTime("words") && r === 0,
      });
      remember({ w: target, k: ANIMALS[target] ? "animal" : "thing", e: WORDS[target], q: target, first: cr.first, extra: true });
      await say(target + "!", { rate: 0.7 });
      await respond(n, { word: target });
      await rewardPaint();
    }
  }

  const NUM = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
  function fly(it, basket) {
    const a = it.getBoundingClientRect(), b = basket.getBoundingClientRect();
    const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
    it.style.transition = "transform .55s cubic-bezier(.4,0,.2,1), opacity .55s";
    it.style.transform = "translate(" + dx + "px," + dy + "px) scale(.35)"; it.style.opacity = "0";
  }
  async function actCount() {
    const kinds = ["pebble", "egg", "shell"], greys = ["#9AA0A6", "#B7A99A", "#8C8F9A", "#C2B8A3"];
    for (let r = 0; r < 3; r++) {
      const kind = kinds[(session.lesson.n + r) % 3], N = countFor(r);
      const scene = h("div", "scene"), field = h("div", "field"), basket = h("div", "basket", '<span class="bn">0</span><span class="bi">🧺</span>');
      scene.append(field, basket); show(scene);
      const cells = pickN([...Array(15).keys()], N), items = [];
      cells.forEach((c) => {
        const it = h("button", "item", kind === "pebble"
          ? '<svg viewBox="0 0 60 50"><ellipse cx="30" cy="27" rx="26" ry="20" fill="' + greys[rnd(4)] + '" stroke="' + INK + '" stroke-width="3"/><ellipse cx="22" cy="20" rx="9" ry="5" fill="#fff" opacity=".35"/></svg>'
          : '<span class="emo">' + (kind === "egg" ? "🥚" : "🐚") + "</span>");
        it.style.left = ((c % 5) + 0.5) / 5 * 100 + (rnd(9) - 4) + "%"; it.style.top = (Math.floor(c / 5) + 0.5) / 3 * 100 + (rnd(11) - 5) + "%";
        it.setAttribute("aria-label", kind); field.append(it); items.push(it);
      });
      say({ pebble: "Pebbles!", egg: "Eggs!", shell: "Shells!" }[kind], { rate: 0.8 }).catch(() => {});
      await new Promise((res) => {
        let count = 0;
        items.forEach((it) => {
          it.onclick = () => {
            if (it.dataset.got) return; it.dataset.got = "1"; count++;
            fly(it, basket); basket.querySelector(".bn").textContent = count; sfx.tick();
            if (count < N) say(NUM[count], { rate: 0.8 }).catch(() => {}); else res();
          };
        });
        const me = cur;
        every(() => { if (me !== cur) return; const left = items.filter((i) => !i.dataset.got); if (left.length) left[0].classList.add("hint"); }, 9000);
      });
      track("count", true);
      if (r === 2) remember({ w: NUM[N] + " " + kind + "s", k: "number", e: { pebble: "🪨", egg: "🥚", shell: "🐚" }[kind], q: kind, vw: NUM[N], first: true, extra: true });
      await sleep(500); await say(NUM[N] + "!", { rate: 0.8 });
      await rewardPaint();
    }
  }

  async function actClimb() {
    for (let r = 0; r < 3; r++) {
      const N = countFor(r), pos = (i) => 3 + i * (80 / N);
      const wrap = h("div", "scene"), row = h("div", "climbwrap"), climb = h("div", "climb");
      climb.append(h("div", "rope"));
      const knots = [];
      for (let i = 1; i <= N; i++) { const k = h("div", "knot", "<span>" + i + "</span>"); k.style.bottom = pos(i) + "%"; climb.append(k); knots.push(k); }
      const bell = h("div", "bell", "🔔"), who = h("div", "climber", "🧗"); who.style.bottom = pos(0) + "%";
      climb.append(bell, who);
      const btn = h("button", "round up", ICON.up); btn.setAttribute("aria-label", "Climb");
      row.append(climb, btn); wrap.append(row); show(wrap);
      say("Up we go!", { rate: 0.8 }).catch(() => {});
      await new Promise((res) => {
        let L = 0;
        btn.onclick = () => {
          if (L >= N) return; L++; who.style.bottom = pos(L) + "%"; knots[L - 1].classList.add("got"); sfx.tick();
          if (L < N) say(NUM[L], { rate: 0.8 }).catch(() => {}); else { bell.classList.add("ring"); sfx.bell(); res(); }
        };
        const me = cur; every(() => { if (me === cur && L < N) btn.style.transform = "scale(1.08)", setTimeout(() => (btn.style.transform = ""), 400); }, 7000);
      });
      track("climb", true); await sleep(700); await say(NUM[N] + "!", { rate: 0.8 });
      await rewardPaint();
    }
  }

  const FACES = [{ k: "happy", e: "😊" }, { k: "sad", e: "😢" }, { k: "cross", e: "😠" }, { k: "sleepy", e: "😴" }];
  async function actFeelings() {
    const set = FACES.slice(0, cfg().faces), used = [];
    for (let r = 0; r < 3; r++) {
      const target = shuffle(set.filter((f) => !used.includes(f)))[0] || shuffle(set)[0]; used.push(target);
      const opts = shuffle([target, ...pickN(set.filter((f) => f !== target), 2)]);
      const n = h("div", "scene"); show(n);
      const prompt = () => say(askFace(target.k), { rate: 0.7 });
      prompt().catch(() => {});
      const cr = await choiceRound(n, {
        skill: "feelings", options: opts.map((f) => ({ node: '<span class="emo">' + f.e + "</span>", say: () => say(f.k, { rate: 0.7 }) })),
        target: opts.indexOf(target), prompt, hintFirst: firstTime("feelings") && r === 0,
      });
      remember({ w: target.k, k: "feeling", e: target.e, q: target.k, first: cr.first, extra: true });
      await say(target.k + "!", { rate: 0.7 });
      await respond(n, { word: target.k });
      await rewardPaint();
    }
  }

  /* Pip paints, then it is his turn. Waiting for the tap is the whole point: no timer, no pressure. */
  async function actTurns() {
    const set = COLORS.slice(0, 5);
    for (let r = 0; r < 3; r++) {
      const n = h("div", "scene"), who = h("div", "turnwho", "🐶"), pad = h("button", "turnpad"); pad.setAttribute("aria-label", "Paint pad");
      n.append(who, pad); show(n);
      await say("Pip’s turn", { rate: 0.75 }); await sleep(300);
      dab(pad, set[(r * 2) % 5].hex); sfx.splat(); await sleep(800);
      who.textContent = "🙋"; await say(settings.name + "’s turn", { rate: 0.75 });
      pad.classList.add("mine");
      await new Promise((res) => {
        pad.onclick = (e) => { if (!pad.classList.contains("mine")) return; pad.classList.remove("mine"); dab(pad, set[(r * 2 + 1) % 5].hex, e); sfx.splat(); res(); };
        const me = cur; every(() => { if (me === cur) say(settings.name + "’s turn", { rate: 0.75 }).catch(() => {}); }, 12000);
      });
      track("turns", true); await sleep(500); await rewardPaint();
    }
  }

  /* Asking by tapping a picture: either answer is right, and the word is spoken back. */
  const REQ = { more: { pic: ["🎨", "➕"], say: "More paint!", word: "more" }, help: { pic: ["🙋", "🤝"], say: "Help please!", word: "help" } };
  async function actRequest() {
    const plan = [["more", "Oh no! No more paint. Can you ask?"], ["help", "Oh no! The lid is stuck. Can you ask?"], ["more", "Pip wants more paint. Can you ask?"]];
    for (let r = 0; r < 3; r++) {
      const [want, line] = plan[r], n = h("div", "scene"), pip = h("div", "guide wave", "🐶"), row = h("div", "choices");
      const cards = shuffle(["more", "help"]).map((k) => {
        const b = h("button", "card pair", REQ[k].pic.map((e) => "<span>" + e + "</span>").join("")); b.dataset.any = "1"; b.dataset.k = k; return b;
      });
      row.append(...cards); n.append(pip, row); show(n);
      say(line, { rate: 0.75 }).catch(() => {});
      const k = await new Promise((res) => {
        cards.forEach((b) => { b.onclick = () => { clearTimers(); b.classList.add("win"); sfx.tick(); res(b.dataset.k); }; });
        const me = cur; every(() => { if (me !== cur) return; cards.find((b) => b.dataset.k === want).classList.add("hint"); say(line, { rate: 0.75 }).catch(() => {}); }, 9000);
      });
      track("request", true); remember({ w: REQ[k].word, k: "phrase", first: true });
      await say(REQ[k].say, { rate: 0.75 });
      await respond(n, { word: REQ[k].word });
      await rewardPaint();
    }
  }

  const STORIES = [
    { id: "beach", scenes: [
      { e: "🐶🏖️", t: "Pip goes to the beach." },
      { e: "🐚", t: "Pip sees something on the sand.", find: "shell", opts: ["shell", "crab", "boat"], q: "Can you find the shell?" },
      { e: "🌊", t: "Splash! The waves come in." },
      { e: "🦀", t: "Pip sees something with big claws.", find: "crab", opts: ["crab", "fish", "shell"], q: "Can you find the crab?" },
      { e: "🐶😴", t: "Pip is tired. Bye bye beach!" } ] },
    { id: "farm", scenes: [
      { e: "🐶🌅", t: "Good morning, Pip!" },
      { e: "🐔", t: "The hen has a surprise.", find: "egg", opts: ["egg", "apple", "ball"], q: "Can you find the egg?" },
      { e: "🐄", t: "The cow says moo." },
      { e: "🥛", t: "Pip is thirsty.", find: "milk", opts: ["milk", "water", "bread"], q: "Can you find the milk?" },
      { e: "🐶🌳", t: "Time to play. Bye bye farm!" } ] },
    { id: "walk", scenes: [
      { e: "🐶🌳", t: "Pip goes for a walk." },
      { e: "🌳", t: "Pip sees something very tall.", find: "tree", opts: ["tree", "ball", "sun"], q: "Can you find the tree?" },
      { e: "🌊", t: "Pip comes to the pond." },
      { e: "🦆", t: "Pip hears quack, quack.", find: "duck", opts: ["duck", "fish", "cat"], q: "Can you find the duck?" },
      { e: "🐶🏠", t: "Pip goes home. Bye bye pond!" } ] },
    { id: "paint", scenes: [
      { e: "🐶🎨", t: "Pip loves to paint." },
      { e: "☀️", t: "Pip paints something bright and warm.", find: "sun", opts: ["sun", "apple", "ball"], q: "Can you find the sun?" },
      { e: "🖌️", t: "Pip paints some more." },
      { e: "🌸", t: "Pip paints something that smells nice.", find: "flower", opts: ["flower", "tree", "dog"], q: "Can you find the flower?" },
      { e: "🐶😊", t: "What a lovely painting!" } ] },
  ];
  async function actStory() {
    const story = STORIES[session.lesson.week % STORIES.length];
    for (const sc of story.scenes) {
      const n = h("div", "scene"); n.append(h("div", "storypic", sc.e)); show(n);
      await say(sc.t, { rate: 0.75 });
      if (sc.find) {
        const rest = pickN(sc.opts.filter((k) => k !== sc.find), 2), opts = shuffle([sc.find, ...rest]);
        const prompt = () => say(sc.q, { rate: 0.75 });
        n.firstChild.classList.add("small"); await prompt().catch(() => {});
        const cr = await choiceRound(n, { skill: "story", options: opts.map((k) => ({ node: pic(k, WORDS[k]), say: () => say(k, { rate: 0.7 }) })), target: opts.indexOf(sc.find), prompt, hintFirst: false });
        remember({ w: sc.find, k: "thing", e: WORDS[sc.find], q: sc.find, first: cr.first, extra: true });
        await say(sc.find + "!", { rate: 0.7 });
        await rewardPaint();
      } else if (sc === story.scenes[story.scenes.length - 1]) {
        track("story", true); remember({ w: { beach: "the beach", farm: "the farm", walk: "a walk", paint: "painting" }[story.id], k: "story", e: { beach: "🏖️", farm: "🌾", walk: "🦆", paint: "🎨" }[story.id], first: true });
        await nextOnly(n); await rewardPaint();
      } else await nextOnly(n);
    }
  }
  function nextOnly(parent) {
    const me = cur;
    return new Promise((res) => {
      const bar = h("div", "respond"), next = h("button", "round next", ICON.arrow); next.setAttribute("aria-label", "Next");
      const fin = () => { clearTimeout(tm); if (me === cur) res(); };
      const tm = later(fin, 45000); next.onclick = fin; bar.append(next); parent.append(bar);
    });
  }

  const P2 = [
    { w: "go there", pic: ["🏃", "➡️", "🏠"] }, { w: "eat food", pic: ["😋", "🍽️"] }, { w: "more paint", pic: ["🎨", "➕"] },
    { w: "want ball", pic: ["🙋", "⚽"] }, { w: "go up", pic: ["🧗", "⬆️"] }, { w: "help me", pic: ["🙋", "🤝"] },
    { w: "see dog", pic: ["👀", "🐕"] }, { w: "open door", pic: ["🚪", "👐"] }, { w: "drink water", pic: ["🥤", "💧"] }, { w: "my turn", pic: ["👉", "🙋"] },
  ];
  const P3 = [
    { w: "I want ball", pic: ["🙋", "⚽"] }, { w: "I want paint", pic: ["🙋", "🎨"] }, { w: "I go up", pic: ["🧗", "⬆️"] },
    { w: "I eat food", pic: ["😋", "🍽️"] }, { w: "I see dog", pic: ["👀", "🐕"] }, { w: "go to beach", pic: ["🏃", "🏖️"] },
    { w: "I want water", pic: ["🙋", "💧"] }, { w: "help me please", pic: ["🙋", "🤝"] },
  ];
  async function actPhrases() {
    const list = phraseLen() === 3 ? P3 : P2;
    for (let r = 0; r < 3; r++) {
      const p = list[(prog.sessions * 3 + r) % list.length], ws = p.w.split(" ");
      const n = h("div", "scene"), pc = h("button", "pic", p.pic.map((e) => "<span>" + e + "</span>").join("")), chips = h("div", "chips", ws.map((w) => '<span class="chip">' + w + "</span>").join(""));
      pc.setAttribute("aria-label", p.w); n.append(pc, chips); show(n);
      const speak = async () => {
        const cs = [...chips.children];
        for (let i = 0; i < cs.length; i++) { cs.forEach((c) => c.classList.remove("on")); cs[i].classList.add("on"); await say(ws[i], { rate: 0.65 }); await sleep(250); }
        cs.forEach((c) => c.classList.remove("on")); chips.classList.add("all"); await say(p.w, { rate: 0.7 }); chips.classList.remove("all");
      };
      pc.onclick = () => { speak().catch(() => {}); };
      await speak();
      await respond(n, { word: p.w, idleMs: 45000 });
      track("phrases", true); remember({ w: p.w, k: "phrase", first: true });
      await rewardPaint();
    }
  }

  /* ---------- Phase 2: Month 2 activities ---------- */
  const CROW = '<svg viewBox="0 0 64 60"><ellipse cx="28" cy="34" rx="18" ry="13" fill="#2A2D4A"/><circle cx="44" cy="22" r="9" fill="#2A2D4A"/><path d="M52 21l10 3-10 4z" fill="#F6C445"/><path d="M12 36L1 46l14-4z" fill="#2A2D4A"/><circle cx="46.5" cy="20" r="2.2" fill="#fff"/><path d="M24 46v9M32 46v9" stroke="#8A5A44" stroke-width="3" stroke-linecap="round"/></svg>';
  const numCard = (v) => '<div class="numcard"><b>' + v + "</b><i>" + "●".repeat(Math.min(v, 10)) + "</i></div>";
  const crowWord = (n) => NUM[n] + (n === 1 ? " crow" : " crows");

  /* Picture story-maths: N crows sit, some fly away, how many are left? The answer is chosen from number cards with dots. */
  async function actCrows() {
    const maxN = cfg().crows || 5;
    for (let r = 0; r < 3; r++) {
      const total = Math.max(2, maxN - (2 - r)), gone = total >= 4 && r === 2 ? 2 : 1, left = total - gone;
      const n = h("div", "scene"), fence = h("div", "fence");
      const crows = [...Array(total)].map(() => h("div", "crow", CROW)); fence.append(...crows); n.append(fence); show(n);
      await say(crowWord(total) + " sit on the fence.", { rate: 0.75 });
      for (let i = 0; i < total; i++) { crows[i].classList.add("hop"); await say(NUM[i + 1], { rate: 0.8 }); }
      await say(gone === 1 ? "Oh! One crow flies away." : "Oh! Two crows fly away.", { rate: 0.75 });
      crows.slice(left).forEach((c) => c.classList.add("gone")); sfx.tick(); await sleep(900);
      const wrong = shuffle([...new Set([left + 1, left - 1, total].filter((x) => x >= 1 && x !== left))]).slice(0, 2);
      const opts = shuffle([left, ...wrong]);
      const prompt = () => say("How many crows are on the fence?", { rate: 0.75 });
      prompt().catch(() => {});
      const cr = await choiceRound(n, {
        skill: "crows", cls: "nums", options: opts.map((v) => ({ node: numCard(v), say: () => say(NUM[v], { rate: 0.7 }) })),
        target: opts.indexOf(left), prompt, hintFirst: firstTime("crows") && r === 0,
      });
      remember({ w: crowWord(left), k: "number", e: "🐦", vw: NUM[left], first: cr.first, extra: true });
      await say(crowWord(left) + "!", { rate: 0.75 });
      await respond(n, { word: NUM[left] });
      await rewardPaint();
    }
  }

  const YN_POOL = ["dog", "cat", "hen", "cow", "fish", "egg", "apple", "ball", "boat", "crab"];
  const an = (w) => (/^[aeiou]/.test(w) ? "an " : "a ") + w;
  async function actYesNo() {
    const answers = shuffle([true, false, Math.random() < 0.5]);
    for (let r = 0; r < 3; r++) {
      const yes = answers[r], thing = YN_POOL[rnd(YN_POOL.length)], label = yes ? thing : shuffle(YN_POOL.filter((k) => k !== thing))[0];
      const n = h("div", "scene"); n.append(h("div", "ynpic", pic(thing, WORDS[thing]))); show(n);
      const prompt = () => say("Is this " + an(label) + "?", { rate: 0.75 });
      prompt().catch(() => {});
      const opts = shuffle([{ k: "yes", e: "👍" }, { k: "no", e: "👎" }]);
      const cr = await choiceRound(n, {
        skill: "yesno", options: opts.map((o) => ({ node: '<span class="emo">' + o.e + "</span>", say: () => say(o.k, { rate: 0.7 }) })),
        target: opts.findIndex((o) => o.k === (yes ? "yes" : "no")), prompt, hintFirst: firstTime("yesno") && r === 0,
      });
      if (yes) remember({ w: thing, k: ANIMALS[thing] ? "animal" : "thing", e: WORDS[thing], q: thing, first: cr.first, extra: true });
      await say((yes ? "Yes" : "No") + "! This is " + an(thing) + ".", { rate: 0.75 });
      await respond(n, { word: yes ? "yes" : "no" });
      await rewardPaint();
    }
  }

  /* "First paint, then ball": tap the first picture, then the second unlocks. */
  const FT = [["paint", "🎨", "ball", "⚽"], ["wash hands", "🧼", "eat", "🍽️"], ["shoes", "👟", "go out", "🚪"], ["climb", "🧗", "drink", "🥤"], ["tidy up", "🧹", "story", "📖"]];
  async function actFirstThen() {
    for (let r = 0; r < 3; r++) {
      const [a, ae, b, be] = FT[(session.lesson.n + r) % FT.length];
      const n = h("div", "scene"), row = h("div", "ftrow");
      const f = h("button", "ftbox first hint", "<small>first</small><span>" + ae + "</span>"), t = h("button", "ftbox then locked", "<small>then</small><span>" + be + "</span>");
      f.setAttribute("aria-label", "First " + a); t.setAttribute("aria-label", "Then " + b);
      row.append(f, h("div", "ftarrow", "➜"), t); n.append(row); show(n);
      await say("First " + a + ", then " + b + ".", { rate: 0.75 });
      await new Promise((res) => {
        f.onclick = () => { if (f.classList.contains("done")) return; f.classList.add("done"); f.classList.remove("hint"); t.classList.remove("locked"); t.classList.add("hint"); sfx.tick(); say("First " + a + "!", { rate: 0.75 }).catch(() => {}); };
        t.onclick = () => { if (t.classList.contains("locked") || t.classList.contains("done")) return; t.classList.add("done"); t.classList.remove("hint"); sfx.tick(); res(); };
      });
      track("firstthen", true);
      await say("Then " + b + "!", { rate: 0.75 });
      await rewardPaint();
    }
  }

  /* Social routines: hi, thank you, bye bye. Tapping is the wave; saying it back is optional. */
  async function actGreet() {
    const S = [
      { pip: "🐶", big: "👋", line: "Pip says hi! Can you wave hi?", reply: "Hi!", word: "hi" },
      { pip: "🐶🎁", big: "🙏", line: "Pip has a present for you. Can you say thank you?", reply: "Thank you!", word: "thank you" },
      { pip: "🐶🌙", big: "👋", line: "Time to go. Can you wave bye bye?", reply: "Bye bye!", word: "bye bye" },
    ];
    for (const s of S) {
      const n = h("div", "scene"), b = h("button", "greetbtn", s.big); b.setAttribute("aria-label", s.word);
      n.append(h("div", "storypic small", s.pip), b); show(n);
      say(s.line, { rate: 0.75 }).catch(() => {});
      await new Promise((res) => {
        b.onclick = () => { clearTimers(); b.classList.add("waving"); sfx.tick(); res(); };
        const me = cur; every(() => { if (me === cur) say(s.line, { rate: 0.75 }).catch(() => {}); }, 12000);
      });
      track("greet", true);
      await say(s.reply, { rate: 0.75 });
      await respond(n, { word: s.word });
      await rewardPaint();
    }
  }

  /* Two-word requests built by tapping two pictures: "more" + "paint". Any choice is fine; the phrase is spoken back. */
  const ASK_A = [{ k: "more", e: "➕" }, { k: "want", e: "🙋" }];
  const ASK_B = [{ k: "paint", e: "🎨" }, { k: "ball", e: "⚽" }, { k: "water", e: "💧" }, { k: "food", e: "🍽️" }];
  async function actAsk2() {
    for (let r = 0; r < 3; r++) {
      const n = h("div", "scene"), slots = h("div", "slots"), row = h("div", "choices");
      const s1 = h("span", "slot", "?"), s2 = h("span", "slot", "?"); slots.append(s1, s2);
      n.append(h("div", "guide wave small", "🐶"), slots, row); show(n);
      const pick = (items, slot, line) => new Promise((res) => {
        row.replaceChildren(); say(line, { rate: 0.75 }).catch(() => {});
        const cards = items.map((it) => {
          const b = h("button", "card pair", "<span>" + it.e + "</span>"); b.dataset.any = "1"; b.setAttribute("aria-label", it.k);
          b.onclick = () => { clearTimers(); b.classList.add("win"); sfx.tick(); slot.textContent = it.k; slot.classList.add("on"); res(it); }; return b;
        });
        row.append(...cards); const me = cur; every(() => { if (me === cur) cards[0].classList.add("hint"); }, 9000);
      });
      const a = await pick(shuffle(ASK_A), s1, "Tell Pip with two words. Pick the first word.");
      const b = await pick(pickN(ASK_B, 2), s2, a.k + "… what?");
      row.remove(); slots.classList.add("all"); track("ask2", true); remember({ w: a.k + " " + b.k, k: "phrase", first: true });
      await say(a.k + " " + b.k + "!", { rate: 0.7 });
      await respond(n, { word: a.k + " " + b.k, idleMs: 45000 });
      await rewardPaint();
    }
  }

  /* How does Pip feel? A tiny story, then the matching face. */
  const FEEL_SCENES = [
    { e: "🎂", t: "It is Pip’s birthday!", face: "happy" }, { e: "🎁", t: "Pip got a present!", face: "happy" },
    { e: "🍦", t: "Pip dropped his ice cream.", face: "sad" }, { e: "🌧️", t: "It is raining and Pip cannot go out.", face: "sad" },
    { e: "⚽", t: "Someone took Pip’s ball.", face: "cross" }, { e: "🌙", t: "It is late and Pip is very tired.", face: "sleepy" },
  ];
  async function actFeelStory() {
    const faces = FACES.slice(0, cfg().faces), ok = FEEL_SCENES.filter((s) => faces.some((f) => f.k === s.face)), used = [];
    for (let r = 0; r < 3; r++) {
      const sc = shuffle(ok.filter((s) => !used.includes(s)))[0] || shuffle(ok)[0]; used.push(sc);
      const target = faces.find((f) => f.k === sc.face), opts = shuffle([target, ...pickN(faces.filter((f) => f !== target), 2)]);
      const n = h("div", "scene"); n.append(h("div", "storypic small", sc.e)); show(n);
      await say(sc.t, { rate: 0.75 });
      const prompt = () => say("How does Pip feel?", { rate: 0.75 });
      prompt().catch(() => {});
      const cr = await choiceRound(n, {
        skill: "feelstory", options: opts.map((f) => ({ node: '<span class="emo">' + f.e + "</span>", say: () => say(f.k, { rate: 0.7 }) })),
        target: opts.indexOf(target), prompt, hintFirst: firstTime("feelstory") && r === 0,
      });
      remember({ w: target.k, k: "feeling", e: target.e, q: target.k, first: cr.first, extra: false });
      await say(target.k + "!", { rate: 0.7 });
      await respond(n, { word: target.k });
      await rewardPaint();
    }
  }


  /* Spot the odd one: a familiar place with something in the wrong spot. Tap-only; a wrong tap names the thing and wobbles;
     after two wrong taps (or a pause) the odd one glows. Later weeks hide two odd ones in the same place. */
  async function actOdd() {
    const OS = window.ODD_SCENES.SCENES, k = session.lesson.week >= 7 ? 2 : 1;
    for (let r = 0; r < 3; r++) {
      const sc = OS[((prog.stats.odd || {}).r || 0) % OS.length], odd = pickN(sc.odd, k);
      const items = sc.belong.map((b) => Object.assign({}, b, { odd: false })).concat(odd.map((o, i) => ({ k: o.k, e: o.e, x: sc.slots[i][0], y: sc.slots[i][1], odd: true })));
      const n = h("div", "scene"), box = h("div", "oddscene", sc.bg), rep = h("button", "replay", ICON.speaker);
      rep.setAttribute("aria-label", "Hear it again");
      const prompt = () => say(k === 1 ? "Which one doesn’t belong?" : "Find two that don’t belong!", { rate: 0.75 });
      let wrong = 0, found = 0, hinted = false, firstFind = null;
      const btns = items.map((it) => {
        const b = h("button", "odditem", '<span class="emo">' + it.e + "</span>");
        b.style.left = it.x + "%"; b.style.top = it.y + "%"; b.setAttribute("aria-label", it.k); if (it.odd) b.dataset.odd = "1";
        box.append(b); return b;
      });
      n.append(rep, box); show(n); prompt().catch(() => {});
      rep.onclick = () => { prompt().catch(() => {}); };
      const hint = () => { const t = btns.find((b) => b.dataset.odd && !b.classList.contains("found")); if (t) { t.classList.add("hint"); hinted = true; } };
      await new Promise((res) => {
        const me = cur;
        btns.forEach((b, i) => {
          b.onclick = async () => {
            if (b.classList.contains("found")) return;
            if (b.dataset.odd) {
              b.classList.remove("hint"); b.classList.add("found"); sfx.tick(); found++;
              if (firstFind == null) firstFind = { it: items[i], first: wrong === 0 && !hinted };
              say(items[i].k + "!", { rate: 0.7 }).catch(() => {});
              if (found >= k) { clearTimers(); res(); }
              return;
            }
            wrong++; b.classList.remove("wobble"); void b.offsetWidth; b.classList.add("wobble");
            if (wrong >= 2) hint();
            try { await say(items[i].k, { rate: 0.7 }); } catch (e) { /* cancelled */ }
          };
        });
        let idle = 0;
        every(() => { if (me !== cur || found >= k) return; idle++; prompt().catch(() => {}); if (idle >= 2) hint(); }, 9000);
      });
      track("odd", firstFind.first); const f = firstFind.it;
      remember({ w: f.k, k: "odd", e: f.e, q: f.k, vw: f.k, first: firstFind.first, extra: true });
      await sleep(600);
      await say(odd.map((o) => o.k).join(" and ") + "! " + sc.place, { rate: 0.75 });
      await respond(n, { word: f.k });
      await rewardPaint();
    }
  }

  /* What goes together: a lock, and he finds the key. Tap-only and errorless like every picture choice. The pairs come round in order,
     carrying on from the last one he did. `no` lists matches from other pairs that could also be right, so they are never offered beside it. */
  const PAIRS = [
    { a: "lock", ae: "🔒", b: "key", be: "🔑" }, { a: "sock", ae: "🧦", b: "shoe", be: "👟" },
    { a: "rain", ae: "🌧️", b: "umbrella", be: "☂️", no: ["shoe", "wave", "flower"] }, { a: "bowl", ae: "🥣", b: "spoon", be: "🥄", no: ["egg", "milk", "carrot", "butter"] },
    { a: "hen", ae: "🐔", b: "egg", be: "🥚", no: ["carrot", "butter", "spoon"] }, { a: "dog", ae: "🐕", b: "bone", be: "🦴", no: ["shoe", "milk", "egg", "carrot", "butter"] },
    { a: "bee", ae: "🐝", b: "flower", be: "🌸" }, { a: "cow", ae: "🐄", b: "milk", be: "🥛", no: ["butter", "flower", "carrot"] },
    { a: "rabbit", ae: "🐇", b: "carrot", be: "🥕", no: ["flower", "milk"] }, { a: "paint", ae: "🎨", b: "brush", be: "🖌️", no: ["egg", "flower"] },
    { a: "bread", ae: "🍞", b: "butter", be: "🧈", no: ["egg", "milk", "spoon", "carrot"] }, { a: "boat", ae: "⛵", b: "wave", be: "🌊", no: ["umbrella"] },
  ];
  async function pairRound() {
    const p = PAIRS[((prog.stats.pairs || {}).r || 0) % PAIRS.length], both = p.a + " and " + p.b;
    const opts = shuffle([p, ...pickN(PAIRS.filter((q) => q !== p && !(p.no || []).includes(q.b)), 2)]);
    const n = h("div", "scene"), row = h("div", "pairrow"), left = h("button", "spellpic", pic(p.a, p.ae)), right = h("div", "spellpic gap", "?");
    left.setAttribute("aria-label", p.a); left.onclick = () => { say(p.a, { rate: 0.7 }).catch(() => {}); };
    row.append(left, right); n.append(row); show(n);
    const prompt = () => say("What goes with the " + p.a + "?", { rate: 0.75 });
    prompt().catch(() => {});
    const cr = await choiceRound(n, {
      skill: "pairs", options: opts.map((o) => ({ node: pic(o.b, o.be), say: () => say(o.b, { rate: 0.7 }) })),
      target: opts.indexOf(p), prompt, hintFirst: firstTime("pairs"),
    });
    remember({ w: both, k: "pair", e: p.be, q: p.b, first: cr.first, extra: true });
    await sleep(500);
    right.classList.remove("gap"); right.innerHTML = pic(p.b, p.be); row.classList.add("joined");
    n.querySelectorAll(".choices, .replay").forEach((x) => x.remove());
    await say(both + "!", { rate: 0.7 });
    await respond(n, { word: both });
  }
  async function actPairs() { for (let r = 0; r < 3; r++) { await pairRound(); await rewardPaint(); } }

  /* Hungry Pip: he chooses what Pip eats. Every food is right; the short phrase is said back. */
  const FOODS = [["banana", "🍌"], ["strawberry", "🍓"], ["pizza", "🍕"], ["broccoli", "🥦"], ["apple", "🍎"], ["carrot", "🥕"], ["bread", "🍞"], ["cheese", "🧀"], ["egg", "🥚"]];
  async function actHungry() {
    const foods = shuffle(FOODS), lines = ["Pip is hungry! What can Pip eat?", "Pip is still hungry! What next?", "One more, please!"];
    for (let r = 0; r < 3; r++) {
      const n = h("div", "scene"), pip = h("div", "guide small", "🐶"), row = h("div", "choices");
      const prompt = () => say(lines[r], { rate: 0.75 });
      const cards = foods.slice(r * 3, r * 3 + 3).map(([w, e]) => { const b = h("button", "card", pic(w, e)); b.dataset.any = "1"; b.setAttribute("aria-label", w); return b; });
      row.append(...cards); n.append(pip, row); show(n); prompt().catch(() => {});
      const i = await new Promise((res) => {
        cards.forEach((b, j) => { b.onclick = () => { clearTimers(); cards.forEach((c) => { c.onclick = null; }); sfx.tick(); res(j); }; });
        let idle = 0; const me = cur;
        every(() => { if (me !== cur) return; prompt().catch(() => {}); if (++idle >= 2) cards[0].classList.add("hint"); }, 9000);
      });
      const [w, e] = foods[r * 3 + i], phrase = (phraseLen() === 3 ? "I eat " : "eat ") + w;
      track("hungry", true); remember({ w: phrase, k: "food", e, q: w, first: true, extra: true });
      cards[i].classList.remove("hint"); fly(cards[i], pip); await sleep(600);
      row.remove(); pip.classList.add("munch"); n.append(h("div", "chips all", '<span class="chip">' + phrase + "</span>"));
      await say("Yum yum!", { rate: 0.85 }); await say(phrase, { rate: 0.7 });
      await respond(n, { word: phrase });
      await rewardPaint();
    }
  }

  /* Say it with feeling: the same words in a happy, a sad and a cross way, in the order he picks. A device voice can only change speed and
     pitch, so Pip's face carries most of the feeling, and the guide asks a grown-up to do it with their own voice too. */
  const MOODS = { happy: { rate: 0.95, pitch: 1.5 }, sad: { rate: 0.5, pitch: 0.75 }, cross: { rate: 1.05, pitch: 0.6 } };
  async function actExpress() {
    const list = phraseLen() === 3 ? ["I want ball", "I go home"] : ["my turn", "want ball", "go home"];
    const phrase = list[prog.sessions % list.length], left = FACES.slice(0, 3);
    for (let r = 0; r < 3; r++) {
      const n = h("div", "scene"), pip = h("button", "guide small", "🐶"), row = h("div", "choices"), chip = h("div", "chips", '<span class="chip">' + phrase + "</span>");
      const prompt = async () => { await say(r === 0 ? "Pip can say: " + phrase + ". Pick a face!" : "Now pick another face!", { rate: 0.75 }); };
      const cards = left.map((f) => { const b = h("button", "card", '<span class="emo">' + f.e + "</span>"); b.dataset.any = "1"; b.setAttribute("aria-label", f.k); return b; });
      pip.setAttribute("aria-label", "Pip the dog"); pip.onclick = () => { prompt().catch(() => {}); };
      row.append(...cards); n.append(pip, chip, row); show(n); prompt().catch(() => {});
      const i = await new Promise((res) => {
        cards.forEach((b, j) => { b.onclick = () => { clearTimers(); cards.forEach((c) => { c.onclick = null; }); b.classList.add("win"); sfx.tick(); res(j); }; });
        let idle = 0; const me = cur;
        every(() => { if (me !== cur) return; prompt().catch(() => {}); if (++idle >= 2) cards[0].classList.add("hint"); }, 9000);
      });
      const f = left.splice(i, 1)[0], speak = () => say(phrase, MOODS[f.k]);
      track("express", true); remember({ w: f.k, k: "feeling", e: f.e, q: f.k, first: true, extra: true });
      row.remove(); const face = h("button", "storypic mood-" + f.k, f.e); face.setAttribute("aria-label", "Hear it again"); face.onclick = () => { speak().catch(() => {}); };
      pip.replaceWith(face); chip.classList.add("all");
      await say(f.k + "!", { rate: 0.7 }); await speak(); await sleep(400); await speak();
      await respond(n, { word: phrase });
      await rewardPaint();
    }
  }

  /* Build a word: a picture, three boxes and its three letters. He drags a letter up (or just taps it), it drops into its box and says its
     sound, and when all three are in, the sounds join into the word. No wrong answers: a letter in the wrong box says its sound and floats
     back while its own box glows. Boxes start with the letters showing faintly; every eight words he has built (about two weeks), one more box starts empty. */
  const SPELL_EMPTY = [[], [0], [0, 2], [0, 1, 2]];
  const spellLevel = () => Math.min(3, Math.floor(((prog.stats.spell || {}).r || 0) / 8));
  /* Two words are not things with an emoji: red is the red paint pot, ten is the number card with ten dots. */
  const SPELL_ART = { red: { node: potSVG("#E23D3D"), k: "colour", e: "#E23D3D", q: "red" }, ten: { node: numCard(10), k: "number", e: "🔟" } };
  const SPELL_CHEER = { pig: "Oink oink!", bus: "Beep beep!" };
  async function actSpell() {
    const { word, line } = C.spellFor(session.lesson), letters = word.split(""), empty = SPELL_EMPTY[spellLevel()];
    const own = SPELL_ART[word] || { node: pic(word, WORDS[word]), k: ANIMALS[word] || word === "pig" ? "animal" : "thing", e: WORDS[word], q: word };
    letters.forEach(loadLetter);
    const n = h("div", "scene spell"), art = h("button", "spellpic", own.node), row = h("div", "lboxes"), tray = h("div", "ltray");
    art.setAttribute("aria-label", word);
    const boxes = letters.map((l, i) => { const b = h("div", "lbox", empty.includes(i) ? "" : "<i>" + l + "</i>"); row.append(b); return b; });
    let order = shuffle([0, 1, 2]); if (order.join() === "0,1,2") order = [1, 2, 0]; // never already in order
    const tiles = []; order.forEach((i) => { const t = h("button", "ltile", letters[i]); t.setAttribute("aria-label", "Letter " + letters[i]); tiles[i] = t; tray.append(t); });
    n.append(art, row, tray); show(n);
    const placed = [false, false, false], nextBox = () => placed.indexOf(false);
    let wrong = 0, hinted = false;
    const mark = () => boxes.forEach((b, i) => b.classList.toggle("next", i === nextBox()));
    const hint = (i) => { hinted = true; tiles[i].classList.add("hint"); boxes[i].classList.add("hint"); };
    const prompt = () => say("Let’s make " + word + "!", { rate: 0.7 });
    art.onclick = () => { say(word, { rate: 0.7 }).catch(() => {}); };
    mark();
    await new Promise((res, rej) => {
      const me = cur;
      const place = (i) => {
        const t = tiles[i], b = boxes[i]; placed[i] = true;
        t.classList.remove("hint", "drag"); t.classList.add("placed"); t.disabled = true;
        b.classList.remove("hint"); b.classList.add("on"); b.textContent = letters[i]; mark();
        const heard = letterSound(letters[i]);
        if (nextBox() < 0) { clearTimers(); heard.then(res, rej); } else heard.catch(() => {});
      };
      const miss = (i) => {
        wrong++; const t = tiles[i]; t.classList.remove("wobble"); void t.offsetWidth; t.classList.add("wobble");
        letterSound(letters[i]).catch(() => {});
      };
      /* A tap sends the letter home if its box shows it, or if it is the next one. */
      const tap = (i) => {
        if (placed[i]) return;
        if (!empty.includes(i) || i === nextBox()) return place(i);
        miss(i); if (wrong >= 2) hint(nextBox());
      };
      /* A drop anywhere near the boxes counts as the closest open box: small hands do not need to be exact. */
      const drop = (i) => {
        const r = tiles[i].getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
        const top = row.getBoundingClientRect(), mid = (top.bottom + tray.getBoundingClientRect().top) / 2;
        const back = () => { tiles[i].classList.remove("drag"); tiles[i].style.transform = ""; };
        if (y > mid + r.height * 0.15 || y < top.top - r.height) return back();
        const gap = (k) => { const q = boxes[k].getBoundingClientRect(); return Math.abs(q.left + q.width / 2 - x); };
        const k = [0, 1, 2].filter((j) => !placed[j]).sort((a, b) => gap(a) - gap(b))[0];
        if (k === i) return place(i);
        back(); miss(i); hint(i);
      };
      tiles.forEach((t, i) => {
        let from = null, dragged = false;
        t.onpointerdown = (e) => { if (placed[i]) return; dragged = false; from = [e.clientX, e.clientY]; try { t.setPointerCapture(e.pointerId); } catch (er) { /* synthetic event */ } };
        t.onpointermove = (e) => {
          if (!from) return;
          const dx = e.clientX - from[0], dy = e.clientY - from[1];
          if (!dragged && Math.hypot(dx, dy) < 10) return;
          dragged = true; t.classList.add("drag"); t.style.transform = "translate(" + dx + "px," + dy + "px) scale(1.08)";
        };
        t.onpointerup = () => { if (!from) return; from = null; if (dragged) drop(i); };
        t.onpointercancel = () => { from = null; t.classList.remove("drag"); t.style.transform = ""; };
        t.onclick = () => { if (dragged) { dragged = false; return; } tap(i); };
      });
      (async () => { if (line) await say(line, { rate: 0.75 }); await prompt(); })().catch(() => {});
      let idle = 0;
      every(() => { if (me !== cur || nextBox() < 0) return; idle++; prompt().catch(() => {}); if (idle >= 2) hint(nextBox()); }, 9000);
    });
    track("spell", wrong === 0 && !hinted);
    await sleep(500);
    for (let i = 0; i < 3; i++) { boxes[i].classList.add("say"); await letterSound(letters[i]); await sleep(120); boxes[i].classList.remove("say"); }
    row.classList.add("all"); art.classList.add("win"); sfx.chime(); confetti();
    await say(word + "!", { rate: 0.7 });
    if (ANIMALS[word]) await animalSound(word); else if (SPELL_CHEER[word]) await say(SPELL_CHEER[word], { rate: 0.85 });
    /* The ten parts of the painting belong to the other steps, so the word he built joins it as a sticker instead. */
    remember({ w: word, k: own.k, e: own.e, q: own.q, first: true, extra: true });
    if (!session.extras.some((x) => (x.e || x.c) === own.e)) { session.extras[Math.max(0, session.extras.length - 1)] = own.e.charAt(0) === "#" ? { c: own.e } : { e: own.e }; refreshThumb(); }
    tray.remove(); await respond(n, { word });
  }

  const ACT = { spell: actSpell, colour: actColour, splash: actSplash, sound: actSound, words: actWords, count: actCount, climb: actClimb, feelings: actFeelings, turns: actTurns, request: actRequest, story: actStory,
    yesno: actYesNo, crows: actCrows, firstthen: actFirstThen, greet: actGreet, request2: actAsk2, feelstory: actFeelStory, odd: actOdd, finger: actFinger, pairs: actPairs, hungry: actHungry, express: actExpress };
  const FAVS = ["colour", "sound", "words", "count", "climb", "feelings", "turns", "hungry"];
  /* A favourite is the activity he has practised most (a little randomness breaks ties), never one already in today's lesson. */
  function pickFav(avoid) {
    const c = FAVS.filter((a) => !avoid.includes(a)).map((a) => ({ a, s: ((prog.stats[a] || {}).r || 0) + Math.random() })).sort((x, y) => y.s - x.s);
    return c[0].a;
  }

  /* ---------- session ---------- */
  async function stepHello() {
    const n = h("div", "scene"), g = h("button", "guide wave", "🐶"); g.setAttribute("aria-label", "Pip the dog");
    n.append(g); show(n); sfx.tick();
    g.onclick = () => { say("Hello!", { rate: 0.75 }).catch(() => {}); };
    await say("Hello!", { rate: 0.75 });
    await respond(n, { word: "hello", idleMs: 45000 });
    await rewardPaint();
  }
  async function finale() {
    const L = session.lesson;
    const n = h("div", "scene finale done"), art = h("div", "bigart", paintingSVG(fills, -1, session.extras)), row = h("div", "row");
    const g = h("button", "round", ICON.gallery), t = h("button", "round together", "🤝"), d = h("button", "round next", ICON.home);
    g.setAttribute("aria-label", "Paintings"); t.setAttribute("aria-label", "Together moment"); d.setAttribute("aria-label", "Finish");
    g.onclick = gallery; t.onclick = togetherScreen; d.onclick = goHome; row.append(g, t, d); n.append(art, row); show(n);
    thumb.hidden = true; homeBtn.hidden = true; skipBtn.hidden = true;
    const day = today();
    prog.sessions++; if (!prog.days.includes(day)) prog.days.push(day);
    if (session.swap) prog.swap = null;
    else if (!session.bonus) prog.lessons.push({ n: L.n, day, ts: Date.now() });
    const words = pickMemory(), vm = words.find((m) => session.recs[m.vw]), anyRec = Object.keys(session.recs)[0];
    const voice = vm ? { id: session.recs[vm.vw], w: vm.vw } : anyRec ? { id: session.recs[anyRec], w: anyRec } : null;
    prog.gallery.push({ ts: Date.now(), scene: session.scene, fills: fills.slice(), lesson: L.n, month: L.month, week: L.week, title: L.title, words, extras: session.extras.slice(), voice, rc: 0 });
    if (prog.gallery.length > 300) prog.gallery.shift();
    adaptAfterSession(); saveProg(); sfx.fanfare(); confetti();
    await say("Well done, " + settings.name + "!", { rate: 0.8 });
    if (L.showoff) { g.classList.add("pulse"); await say("Look at your paintings!", { rate: 0.8 }); }
  }
  /* The grown-up part of every lesson, shown after the painting. */
  function togetherScreen() {
    cur++; thumb.hidden = true; homeBtn.hidden = true; skipBtn.hidden = true;
    const L = session.lesson, n = h("div", "scene tg");
    n.innerHTML = '<div class="tgico">🤝</div><div class="tgbox"><b>Together moment</b><p></p><small>Grown-up: press and hold the tick when you have done it.</small></div><div class="row2"><button class="round next" id="tgYes" aria-label="We did it (press and hold)">✓</button><button class="round" id="tgHome" aria-label="Home"></button></div>';
    $("p", n).textContent = L.together; $("#tgHome", n).innerHTML = ICON.home; $("#tgHome", n).onclick = goHome;
    /* The tick fills while held, so the grown-up can see it working. Once saved it turns green, says so, and goes home by itself. */
    holdButton($("#tgYes", n), 700, () => {
      const yes = $("#tgYes", n);
      if (yes.classList.contains("saved")) return;
      prog.together.push({ n: L.n, week: L.week, ts: Date.now(), day: today() }); saveProg();
      yes.classList.add("saved"); yes.setAttribute("aria-label", "Saved"); sfx.chime();
      const note = $("small", n); note.textContent = "Saved. Going home…"; note.classList.add("ok");
      later(goHome, 1800);
    });
    show(n);
  }
  /* "Remember this one?" A painting from a few days ago comes back, and one easy question about a word on it:
     practising recall a few days later helps learning stick. No reward and no pressure; it is a warm-up. */
  function recallCandidate() {
    const cutoff = Date.now() - 2 * 864e5;
    const cands = prog.gallery.filter((g) => g.ts <= cutoff && g.words && g.words.some((w) => w.e && w.q));
    if (!cands.length) return null;
    cands.sort((a, b) => (a.rc || 0) - (b.rc || 0) || a.ts - b.ts);
    const g = cands[0], ws = g.words.filter((w) => w.e && w.q);
    return { g, m: ws[rnd(ws.length)] };
  }
  async function stepRecall() {
    const pick = recallCandidate(); if (!pick) return;
    const { g, m } = pick;
    const pool = m.k === "colour" ? COLORS.map((c) => ({ e: c.hex, w: c.n })) : m.k === "feeling" ? FACES.map((f) => ({ e: f.e, w: f.k })) : Object.entries(WORDS).map(([w, e]) => ({ w, e }));
    const opts = shuffle([{ e: m.e, w: m.q }, ...pickN(pool.filter((p) => p.w !== m.q && p.e !== m.e), 2)]);
    const isCol = m.e.charAt(0) === "#", node = (o) => (o.e.charAt(0) === "#" ? potSVG(o.e) : pic(o.w, o.e));
    const n = h("div", "scene"); n.append(h("div", "recallart", paintingSVG(g.fills, -1, g.extras, g.scene || "farm")));
    thumb.hidden = true; show(n);
    await say("Remember this one?", { rate: 0.75 });
    const line = m.k === "colour" ? "Can you find " + m.q + "?" : m.k === "feeling" ? "Can you find the " + m.q + " face?" : "Can you find the " + m.q + "?";
    const prompt = () => say(line, { rate: 0.75 });
    prompt().catch(() => {});
    const cr = await choiceRound(n, { skill: "recall", cls: isCol ? "pots" : "", options: opts.map((o) => ({ node: node(o), say: () => say(o.w, { rate: 0.7 }) })), target: opts.findIndex((o) => o.w === m.q), prompt, hintFirst: false });
    g.rc = (g.rc || 0) + 1; saveProg(); sfx.chime();
    await say("Yes! " + m.q + "!", { rate: 0.75 });
    thumb.hidden = false; thumb.innerHTML = paintingSVG(fills, -1, session.extras);
  }
  /* Hidden skip: press and hold the faint mark bottom-left for a second to move on from whatever is on screen.
     The lesson still ends with the painting; skipped steps are noted quietly for the Review. */
  let skipNow = null;
  function requestSkip() { if (skipNow) { const f = skipNow; skipNow = null; cur++; clearTimers(); stopSpeech(); f(); } }
  async function step(name, fn) {
    const skipped = new Promise((res) => { skipNow = () => res("skip"); });
    const run = Promise.resolve().then(fn); run.catch(() => {});
    const r = await Promise.race([run.then(() => "ok"), skipped]);
    skipNow = null;
    if (r === "skip") { prog.skips.push({ n: session.lesson.n, step: name, ts: Date.now() }); if (prog.skips.length > 200) prog.skips.shift(); saveProg(); return true; }
    await run; return false;
  }
  async function runSession() {
    let me = ++cur;
    const pl = planNow(); session = { lesson: pl.lesson, bonus: pl.bonus, swap: !!pl.swap, scene: SC.forLesson(pl.lesson.n, prog.gallery.length).id, mem: [], extras: [], recs: {} };
    REGIONS = SC.byId(session.scene).regions; fills = Array(REGIONS.length).fill(null);
    thumb.hidden = false; thumb.innerHTML = paintingSVG(fills, -1, session.extras); homeBtn.hidden = false; skipBtn.hidden = false;
    const go = async (name, fn) => { if (await step(name, fn)) me = cur; thumb.hidden = false; }; // finger painting hides the thumb; a skip must not leave it hidden
    try {
      await go("hello", stepHello);
      if (!session.bonus) await go("recall", stepRecall);
      /* One "what goes together" pair warms up every lesson that does not already have the whole game, so he meets one each day. */
      if (!session.bonus && !C.actsFor(session.lesson).includes("pairs")) await go("pair of the day", pairRound);
      const planned = C.actsFor(session.lesson), used = planned.filter((a) => a !== "fav");
      for (const id of planned) { const a = id === "fav" ? pickFav(used) : id; used.push(a); await go(a, () => ACT[a]()); }
      await go("phrases", actPhrases); skipBtn.hidden = true; await finale();
    } catch (e) { if (!(e instanceof Cancel)) { console.error(e); if (me === cur) goHome(); } }
  }

  /* ---------- welcome: the first page, filled in once by a grown-up ----------
     The name stays in this device's settings, and can be changed later in the grown-ups area. A device already in use is asked once too, with its name filled in. */
  function welcome() {
    cur++; thumb.hidden = true; homeBtn.hidden = true; skipBtn.hidden = true;
    const n = h("form", "welcome");
    n.innerHTML = '<div class="guide wave small">🐶</div><h1>Welcome to the farm</h1><label for="wName">What is your child’s name?</label>' +
      '<input id="wName" type="text" maxlength="20" autocomplete="off" autocapitalize="words" autocorrect="off" spellcheck="false" enterkeyhint="done">' +
      '<button class="round next" type="submit" aria-label="Start">' + ICON.arrow + "</button>" +
      "<small>Pip will say this name when it is your child’s turn. It is saved only on this device.</small>";
    const box = $("#wName", n), go = $("button", n), name = () => box.value.trim().replace(/\s+/g, " ");
    if (store.get("settings", null) || prog.sessions) box.value = settings.name;
    const check = () => { go.disabled = !name(); };
    box.oninput = check; check();
    n.onsubmit = (e) => {
      e.preventDefault(); if (!name()) return;
      settings.name = name(); settings.named = true; saveSettings();
      box.blur(); audio(); goHome(); say("Hello, " + settings.name + "!", { rate: 0.75 }).catch(() => {});
    };
    show(n);
  }

  /* ---------- home, gallery ---------- */
  function goHome() {
    cur++; thumb.hidden = true; homeBtn.hidden = true; skipBtn.hidden = true;
    const n = h("div", "home"), pl = planNow();
    n.innerHTML = '<div class="title"></div><div class="hero"><button class="guide big" aria-label="Pip the dog">🐶</button><button class="play" aria-label="Start painting">' + ICON.brush + '<span class="tbadge"></span></button></div><div class="lname"></div><div class="row"><div class="lrow"><button class="round" aria-label="Paintings">' + ICON.gallery + '</button><button class="round fpbtn" aria-label="Finger painting">🖐️</button></div><div class="gwrap"><span class="gtip">grown-ups<br>press and hold</span><button class="dot" aria-label="Grown-ups (press and hold)"></button></div></div>';
    $(".title", n).textContent = settings.name + "’s Farm Studio";
    $(".tbadge", n).textContent = pl.lesson.icon;
    $(".lname", n).textContent = pl.complete ? "Free painting" : (pl.swap ? "Today: " : "") + pl.lesson.title;
    $(".guide", n).onclick = () => { audio(); say("Hello!", { rate: 0.75 }).catch(() => {}); };
    $(".play", n).onclick = () => { audio(); if (hasTTS) try { speechSynthesis.speak(new SpeechSynthesisUtterance("")); } catch (e) { /* ignore */ } runSession(); };
    $(".row .round", n).onclick = gallery;
    $(".fpbtn", n).onclick = () => { audio(); pickPainting(); };
    holdButton($(".dot", n), 1500, () => { if (window.OFS && window.OFS.openParent) window.OFS.openParent(); });
    show(n);
  }
  /* ---------- gallery: every painting remembers a few words ---------- */
  const listWords = (ws) => (ws.length <= 1 ? ws[0] || "" : ws.slice(0, -1).join(", ") + " and " + ws[ws.length - 1]);
  const recapText = (g) => (g.words && g.words.length ? "Remember this day? " + listWords(g.words.map((w) => w.w)) + "." : "This was " + (g.title || "a painting day") + ".");
  const promptText = (g) => (g.words && g.words.length
    ? "Look together and ask: “What did we paint here?” " + (g.words.find((w) => w.q) ? "Then point to the " + g.words.find((w) => w.q).q + " and wait for any answer." : "Then say “" + g.words[0].w + "” together and wait for any answer.") + " Words on this painting: " + listWords(g.words.map((w) => w.w)) + "."
    : "Look together and ask: “What did we do on this day?” Any answer, point or sound is welcome.");
  const sticker = (w) => (w.e ? (w.e.charAt(0) === "#" ? '<i class="dotc" style="background:' + w.e + '"></i>' : "<span>" + w.e + "</span>") : "");
  const media = {
    shrink(file) {
      return new Promise((res) => {
        const url = URL.createObjectURL(file), img = new Image();
        img.onload = () => {
          const k = Math.min(1, 900 / Math.max(img.width, img.height)), c = document.createElement("canvas");
          c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
          c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
          c.toBlob((b) => res(b || file), "image/jpeg", 0.82);
        };
        img.onerror = () => { URL.revokeObjectURL(url); res(file); };
        img.src = url;
      });
    },
    async put(file) { const blob = await this.shrink(file); return idb.tx("readwrite", (st) => st.add({ blob, ts: Date.now() }), "media"); },
    get(id) { return idb.tx("readonly", (st) => st.get(id), "media").then((r) => r && r.blob); },
  };

  /* Tap a painting: Pip reminds him of the words, with a tap-to-hear for each. Grown-ups (press and hold) get a prompt and can add a real photo. */
  function openPainting(g, host, onChange) {
    const o = h("div", "overlay pnt"), box = h("div", "pbox"), side = h("div", "pside");
    const art = h("div", "bigart", paintingSVG(g.fills, -1, g.extras, g.scene || "farm"));
    const close = h("button", "round pclose", "✕"); close.setAttribute("aria-label", "Close");
    const chips = h("div", "wchips"), ctr = h("div", "pctr");
    (g.words || []).forEach((w) => { const b = h("button", "wchip", sticker(w) + "<b></b>"); $("b", b).textContent = w.w; b.onclick = () => { say(w.w, { rate: 0.7 }).catch(() => {}); }; chips.append(b); });
    const hear = h("button", "round hear", ICON.speaker); hear.setAttribute("aria-label", "Hear it again");
    const hearAll = () => say(recapText(g), { rate: 0.75 }).catch(() => {});
    hear.onclick = hearAll; ctr.append(hear);
    if (g.voice) {
      const mv = h("button", "round myvoice", "🎙️"); mv.setAttribute("aria-label", "Hear my own voice");
      mv.onclick = async () => { try { const r = await idb.tx("readonly", (st) => st.get(g.voice.id)); if (r && r.blob) await playBoosted(r.blob); else mv.remove(); } catch (e) { mv.remove(); } };
      ctr.append(mv);
    }
    const photo = h("div", "polaroid"); photo.hidden = true;
    const showPhoto = async () => {
      if (!g.photo) { photo.hidden = true; return; }
      try { const b = await media.get(g.photo); if (b) { photo.innerHTML = '<img alt="A real photo from home">'; $("img", photo).src = URL.createObjectURL(b); photo.hidden = false; } else photo.hidden = true; } catch (e) { photo.hidden = true; }
    };
    showPhoto();
    const gb = h("button", "gbtn", "grown-ups"), panel = h("div", "gpanel"); panel.hidden = true;
    panel.innerHTML = '<p></p><label>Add a real photo (his own dog, the farm…) <input type="file" accept="image/*"></label><button class="gbtn2" type="button">Remove photo</button>';
    $("p", panel).textContent = promptText(g);
    holdButton(gb, 900, () => { panel.hidden = !panel.hidden; });
    $("input", panel).onchange = async (e) => { const f = e.target.files[0]; if (!f) return; try { g.photo = await media.put(f); saveProg(); showPhoto(); onChange && onChange(); } catch (er) { /* ignore */ } };
    $(".gbtn2", panel).onclick = () => { g.photo = null; saveProg(); showPhoto(); onChange && onChange(); };
    o.onclick = (e) => { if (e.target === o) o.remove(); }; close.onclick = () => o.remove();
    side.append(chips, ctr); box.append(art, side, photo); o.append(box, close, gb, panel); host.append(o);
    hearAll();
  }
  function gallery() {
    cur++; thumb.hidden = true; homeBtn.hidden = true; skipBtn.hidden = true;
    const n = h("div", "gallery"), grid = h("div", "grid"), back = h("button", "round next", ICON.home);
    back.setAttribute("aria-label", "Home"); back.onclick = goHome;
    prog.gallery.slice().reverse().forEach((g) => {
      const wrap = h("div", "tilewrap"), t = h("button", "tile", paintingSVG(g.fills, -1, g.extras, g.scene || "farm"));
      t.setAttribute("aria-label", "Painting " + new Date(g.ts).toDateString() + (g.words && g.words.length ? ": " + g.words.map((w) => w.w).join(", ") : ""));
      const capHtml = () => (g.words || []).map(sticker).join("") + (g.photo ? "<span>📷</span>" : ""), cap = h("div", "cap", capHtml());
      t.onclick = () => openPainting(g, n, () => { cap.innerHTML = capHtml(); });
      wrap.append(t, cap);
      grid.append(wrap);
    });
    if (!prog.gallery.length) grid.append(h("p", "empty", "Paintings will show up here"));
    n.append(back, grid); show(n);
  }

  holdButton(homeBtn, 900, goHome);
  holdButton(skipBtn, 1000, requestSkip);
  window.OFS = { h, $, show, store, prog, settings, saveProg, saveSettings, idb, playBoosted, say, hasTTS, goHome, today, planNow, paintingSVG, getPhoto: media.get, promptText,
    enter() { cur++; thumb.hidden = true; homeBtn.hidden = true; skipBtn.hidden = true; } };
  window.__ozzy = { goHome, runSession, prog, settings, PAIRS };
  if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register("/sw.js").catch(() => {});
  if (settings.named) goHome(); else welcome();
})();
