"use strict";
/* The learning plan as data. The app (app.js) plays lessons from it and the grown-ups area (parent.js) shows it.
   Live now: Months 1-2 = 48 lessons (8 weeks x 6 themed days). Lessons advance one per day played, in order, so a missed day
   never skips content. Works in the browser (window.CURRICULUM) and in Node (module.exports). */
(function (root) {
  const THEMES = [
    { id: "colour", name: "Colour Day", icon: "🎨",
      contains: "Finds and names colours, splashes paint across a big canvas, then builds one short word such as red.",
      why: "Naming and matching colours builds early word understanding and gives easy, joyful wins." },
    { id: "sounds", name: "Farm Sounds and Words", icon: "🐄",
      contains: "Matches farm animals to their sounds, finds what goes together (such as a lock and a key) and builds one short word from its letter sounds.",
      why: "Listening and matching build understanding of words before speaking." },
    { id: "numbers", name: "Number Stories", icon: "🧺",
      contains: "Counts pebbles, eggs and shells one by one, climbs a counting rope, then builds one short word such as ten.",
      why: "Counting real things, one at a time, builds a solid sense of number." },
    { id: "feelings", name: "Feelings and Friends", icon: "😊",
      contains: "Matches simple faces to feelings, then takes turns painting with Pip or says the same words in a happy, sad or cross way.",
      why: "Naming feelings and taking turns are the first building blocks of playing with others." },
    { id: "adventure", name: "Adventure Day", icon: "🏖️",
      contains: "A short story journey with Pip, with pictures to find along the way (some weeks also a place where something does not belong), and one short word from the story to build.",
      why: "Stories link words into sequences and give words a place to be used." },
    { id: "free", name: "Free Painting", icon: "🖌️",
      contains: "Chooses food for a hungry Pip or asks for paint and help by tapping, then finger-paints freely on a big canvas.",
      why: "Choice and asking for things build confidence and early communication." },
  ];

  /* cfg drives difficulty: colours (how many), animals, count (counting rope/basket up to), faces, phraseLen, questions (spoken as real questions) */
  const ALL_WEEKS = [
    { n: 1, month: 1, title: "Settling in", focus: "Getting comfortable with the routine and with Pip.",
      together: "Sit side by side and look at the painting together.",
      cfg: { crows: 0, colours: 3, animals: 3, count: 3, faces: 2, phraseLen: 2, questions: false } },
    { n: 2, month: 1, title: "Finding and pointing", focus: "Tapping the picture that is named, and pointing.",
      together: "Take turns pointing at pictures while a grown-up names them.",
      cfg: { crows: 0, colours: 5, animals: 4, count: 5, faces: 2, phraseLen: 2, questions: false } },
    { n: 3, month: 1, title: "Requesting", focus: "Asking for “more” and “help” by tapping a picture.",
      together: "Pass the brush back and forth: your turn, my turn.",
      cfg: { crows: 0, colours: 5, animals: 4, count: 5, faces: 2, phraseLen: 2, questions: false } },
    { n: 4, month: 1, title: "Show-off week", focus: "Replaying favourites and enjoying the gallery.",
      together: "Show a finished painting to a family member.",
      cfg: { crows: 0, colours: 5, animals: 4, count: 5, faces: 2, phraseLen: 2, questions: false }, showoff: true },
    { n: 5, month: 2, title: "Answering questions", focus: "Real questions such as “Where is the cow?”, answered by tapping.",
      together: "Ask one simple question at mealtime and wait for any answer.",
      cfg: { crows: 3, colours: 7, animals: 6, count: 5, faces: 3, phraseLen: 2, questions: true } },
    { n: 6, month: 2, title: "Two-word requests", focus: "Asking with two words (or two taps), with optional voice.",
      together: "Offer a choice of two snacks and wait for a point or a sound.",
      cfg: { crows: 4, colours: 7, animals: 6, count: 5, faces: 3, phraseLen: 2, questions: true } },
    { n: 7, month: 2, title: "Feelings and story maths", focus: "Happy, sad and cross faces, and counting in picture stories.",
      together: "Name feelings during a favourite video or a walk on the farm.",
      cfg: { crows: 5, colours: 7, animals: 6, count: 5, faces: 3, phraseLen: 2, questions: true } },
    { n: 8, month: 2, title: "Show-off week", focus: "Replaying favourites and enjoying the gallery.",
      together: "Wave and say “hi” to a visitor or on a video call.",
      cfg: { crows: 5, colours: 7, animals: 6, count: 5, faces: 3, phraseLen: 2, questions: true }, showoff: true },
    { n: 9, month: 3, title: "Turns and sharing", focus: "“My turn, your turn” and sharing paint with Pip.",
      together: "Play a short game with Ariana or a cousin, taking turns.",
      cfg: { crows: 5, colours: 7, animals: 6, count: 10, faces: 4, phraseLen: 2, questions: true } },
    { n: 10, month: 3, title: "Waiting and asking for help", focus: "Waiting a little, and asking for help.",
      together: "Practise a short wait, then reward with a favourite activity.",
      cfg: { crows: 5, colours: 7, animals: 6, count: 10, faces: 4, phraseLen: 2, questions: true } },
    { n: 11, month: 3, title: "Everyday places", focus: "Picture stories about everyday places, with three-word phrases.",
      together: "Visit a real shop or a neighbour and say or signal “hello”.",
      cfg: { crows: 5, colours: 7, animals: 6, count: 10, faces: 4, phraseLen: 3, questions: true } },
    { n: 12, month: 3, title: "Show-off week", focus: "Choosing favourites and sharing his gallery.",
      together: "He shows his gallery to family or friends and says “look!”.",
      cfg: { crows: 5, colours: 7, animals: 6, count: 10, faces: 4, phraseLen: 3, questions: true }, showoff: true },
  ];

  const ALL_MONTHS = [
    { n: 1, title: "Notice and Connect",
      intro: "Comfort with the routine and the first links between your child and another person: looking, pointing, finding and turn-taking. Spoken words stay optional.",
      checks: ["Settles into the routine", "Looks at the person beside him", "Points to things", "Reaches for or taps a picture", "Reacts to or points at a past painting"] },
    { n: 2, title: "Ask and Share",
      intro: "From finding to asking: answering simple questions, making requests, understanding feelings and following a short sequence.",
      checks: ["Answers questions by pointing, tapping or a sound", "Asks for things, even without words", "Recognises happy, sad and cross faces", "Follows a short “first, then” sequence", "Reacts to or points at a past painting"] },
    { n: 3, title: "Together",
      intro: "Bringing the skills into everyday life with other people: sharing, waiting, asking for help, and short stories about places he will meet.",
      checks: ["Shares attention with others", "Takes a turn", "Waits briefly", "Shows things to people", "Reacts to or points at a past painting"] },
  ];

  /* Months 1 and 2 are live. Month 3 is written but held back until feedback from the first two months comes in. */
  const LIVE_MONTHS = 2;
  const WEEKS = ALL_WEEKS.filter((w) => w.month <= LIVE_MONTHS);
  const MONTHS = ALL_MONTHS.filter((m) => m.n <= LIVE_MONTHS);

  const PER_WEEK = THEMES.length;
  const ACT_DESC = {
    colour: "finds and names colours", splash: "splashes paint across a big canvas", sound: "matches farm animals to their sounds",
    words: "finds named pictures", count: "counts pebbles, eggs and shells one by one", climb: "climbs a counting rope",
    feelings: "matches faces to feelings", turns: "takes turns painting with Pip", story: "follows a short story with Pip and finds pictures in it",
    request: "asks for more paint or help by tapping a picture", request2: "asks with two words by tapping two pictures",
    yesno: "answers yes or no questions about pictures", crows: "solves picture story-maths, like 3 crows sit and 1 flies away",
    firstthen: "follows a “first, then” picture routine", greet: "practises hi, thank you and bye bye", feelstory: "works out how Pip feels in little stories",
    odd: "spots the picture that is in the wrong place, like a cow in the kitchen",
    spell: "builds one short word from its letter sounds",
    pairs: "finds what goes together, like a lock and a key", hungry: "chooses food for a hungry Pip and hears “eat banana”",
    express: "hears Pip say the same words in a happy, sad and cross way",
    finger: "finger-paints freely on a big canvas, choosing his own colours", fav: "replays a favourite",
  };
  /* Word building: one three-letter word a lesson, one entry per week (the list repeats after week 8). On Adventure Day the word
     belongs to that week's story, so keep these in step with STORIES in app.js, which picks story number (week mod 4).
     On Colour Day and Number Stories the line ties the word to the day.
     Every word has three different letters, and each letter makes its everyday sound. */
  const SPELL_DAYS = {
    colour: [["red", "This paint is red."], ["sun", "The sun is yellow."], ["pig", "The pig is pink."], ["red", "This paint is red."],
      ["sun", "The sun is yellow."], ["pig", "The pig is pink."], ["red", "This paint is red."], ["sun", "The sun is yellow."]],
    numbers: [["ten", "Pip can count to ten."], ["hen", "Pip counts one hen."], ["ten", "Pip can count to ten."], ["bus", "Pip counts one bus."],
      ["ten", "Pip can count to ten."], ["dog", "Pip counts one dog."], ["ten", "Pip can count to ten."], ["hen", "Pip counts one hen."]],
    sounds: [["hen"], ["dog"], ["cat"], ["pig"], ["hen"], ["cat"], ["dog"], ["pig"]],
    adventure: [["hen", "Pip saw a hen on the farm."], ["dog", "Pip is a dog."], ["sun", "Pip painted the sun."], ["sun", "The sun is out at the beach."],
      ["pig", "Pip saw a pig on the farm."], ["bus", "Pip goes home on the bus."], ["sun", "Pip painted the sun."], ["bus", "Pip goes home on the bus."]],
  };
  function spellFor(lesson) {
    const list = SPELL_DAYS[lesson.theme] || SPELL_DAYS.sounds, [word, line] = list[(lesson.week - 1) % list.length];
    return { word, line: line || "" };
  }
  function actsFor(lesson) {
    const w = lesson.week, m2 = w >= 5, odd = w % 2 === 1;
    let a;
    switch (lesson.theme) {
      case "colour": a = ["colour", "splash"]; break;
      case "sounds": a = [lesson.showoff ? "pairs" : "sound", m2 && odd ? "yesno" : "pairs"]; break;
      case "numbers": a = m2 ? ["crows", odd ? "count" : "climb"] : ["count", "climb"]; break;
      case "feelings": a = m2 && !odd ? ["feelstory", "turns"] : ["feelings", w === 5 ? "greet" : w === 2 || w === 7 ? "express" : "turns"]; break;
      case "adventure": a = m2 ? ["story", w === 7 ? "odd" : "firstthen"] : ["story", odd ? "odd" : "words"]; break;
      default: a = w >= 6 ? ["request2", "finger"] : w === 3 || w === 4 ? ["request", "finger"] : ["hungry", "finger"];
    }
    /* Show-off weeks: replay his favourites, and the painting screen points him to his gallery. */
    if (lesson.showoff) a = lesson.theme === "free" ? ["fav", "fav"] : [a[0], "fav"];
    /* Four of the six days also end with one short word to build. Feelings and Friends and Free Painting stay as they are. */
    if (SPELL_DAYS[lesson.theme]) a = a.concat("spell");
    return a;
  }

  /* The parent guide: for every activity, what he does, what it builds, why it matters and what a good sign looks like.
     Some also have `home`: a way to do the same thing without the app.
     Plain words, no promises: these are things to notice, not a test. Shown in the grown-ups Plan tab and in the printed plan. */
  const ACT_GUIDE = {
    colour: { name: "Colours", does: "Pip asks for a colour and he taps the matching paint pot. More pots appear as the weeks go on.", learns: "Colour names and matching", why: "Colours are concrete words he can see, and they give easy, happy wins early in the routine.", signs: "Taps a pot without waiting for the glow; says or hums the colour." },
    splash: { name: "Splash painting", does: "He taps a big canvas and a splash of paint lands where he taps. Each tap brings the next colour, and Pip names it.", learns: "Cause and effect, and hearing colour names", why: "There is no wrong answer here. Every tap makes something happen, and he hears a colour name each time.", signs: "Taps eagerly; repeats a colour name; looks up to show you." },
    finger: { name: "Finger painting", does: "He paints on a big white canvas by dragging a finger (or the mouse), or just tapping for dots. He picks colours from big paint pots and presses the green tick when he decides it is finished.", learns: "Free choice, and moving his hand with purpose", why: "There is no right or wrong painting. He chooses the colours and when it is finished, and the paint follows his finger.", signs: "Picks colours himself; makes lines as well as dots; shows you his painting." },
    sound: { name: "Animal sounds", does: "He hears an animal sound and taps the animal that makes it.", learns: "Listening, and linking a sound to a picture", why: "Understanding sounds and words comes before speaking, and these are animals he knows from the farm.", signs: "Goes straight to the right animal; copies the sound." },
    words: { name: "Word pictures", does: "Pip says a word, such as dog, shell or boat, and he taps the matching picture out of three.", learns: "Understanding spoken words", why: "Understanding words is the base that speech grows from.", signs: "Taps before the glow appears; repeats the word after Pip." },
    count: { name: "Counting objects", does: "He counts pebbles, eggs or shells into a basket, one at a time.", learns: "One-to-one counting", why: "Touching each thing once, while hearing its number, builds a real sense of how many.", signs: "Touches each one once; says or hums the numbers." },
    climb: { name: "Counting rope", does: "He climbs a rope one step at a time while the numbers are said aloud.", learns: "Counting in order", why: "He loves climbing, so the movement carries the numbers along with it.", signs: "Taps in rhythm; joins in on a number." },
    feelings: { name: "Feelings faces", does: "He matches a face (happy, sad, cross) to its name. More faces are added in later weeks.", learns: "Recognising feelings", why: "Knowing what a feeling looks like is the first step to understanding other people.", signs: "Picks the right face; makes the face himself." },
    turns: { name: "Taking turns", does: "He paints a part of the picture, then waits while Pip takes a turn.", learns: "Taking turns and waiting", why: "Turn-taking is the base of every game and every conversation.", signs: "Waits for his turn; looks at Pip or at you." },
    story: { name: "Story journey", does: "Pip tells a short story (a beach day, a walk on the farm) and he finds pictures from it along the way.", learns: "Following a short sequence of ideas", why: "Stories connect words into a sequence and give each word a place to be used.", signs: "Follows the story; points to something that comes up." },
    request: { name: "Asking for things", does: "He taps a picture to ask for “more” or “help”, and Pip answers straight away.", learns: "Making a request", why: "Finding out that asking gets a reply is the heart of confidence in communicating.", signs: "Asks without a prompt; uses it again later." },
    request2: { name: "Two-word requests", does: "He asks with two taps (or two words if he likes), such as “more paint”.", learns: "Putting two ideas together", why: "It is a step towards two-word phrases, and the voice stays optional.", signs: "Chooses both pictures on his own; tries a sound or a word." },
    yesno: { name: "Yes and no", does: "Pip asks a question, such as “Is this a cow?”, and he taps thumbs up or thumbs down.", learns: "Answering yes and no", why: "Yes and no lets him answer almost any question, even without words.", signs: "Answers quickly; shakes or nods his head." },
    crows: { name: "Crow number stories", does: "A little picture story: three crows sit on a fence and one flies away. How many are left?", learns: "More and fewer, seen in a story", why: "Maths comes alive when he can see it happen.", signs: "Watches the crows go; points to how many are left." },
    firstthen: { name: "First, then", does: "He taps the steps of a picture routine in order, such as first paint, then play.", learns: "Knowing what comes next", why: "Knowing the order of things is calming, and it helps with everyday routines.", signs: "Taps the steps in order; waits for the “then”." },
    greet: { name: "Hi, thank you, bye bye", does: "He practises greetings by tapping or waving, with optional voice.", learns: "First social phrases", why: "Greetings are the easiest way into being with other people.", signs: "Waves or says hi; tries it on someone real." },
    feelstory: { name: "Feelings in stories", does: "Pip is in a tiny story, such as losing a ball or getting a treat, and he picks how Pip feels.", learns: "Why feelings happen", why: "Seeing that things cause feelings helps him understand people around him.", signs: "Picks a fitting face; reacts to Pip." },
    odd: { name: "Spot the odd one", does: "He looks at a familiar place, such as a kitchen or a beach, and taps what is in the wrong place, like a cow in the kitchen.", learns: "Noticing and understanding where things belong", why: "He has to look carefully and think about where things go, and it adds new words.", signs: "Finds it without the glow; laughs at the silly one.", home: "Put one silly thing in the wrong place, such as a shoe in the kitchen, and let him find it." },
    spell: { name: "Build a word", does: "He sees a picture, such as a hen, with three boxes under it. He drags or taps the letters h, e and n into the boxes, hears the sound of each one, then hears them join into “hen”. At first the letters show faintly in the boxes. With practice, some boxes start empty, then all of them.", learns: "Letter sounds, and how sounds join to make a word", why: "He hears the parts of a word he already knows, and sees which letter makes each sound. He does not have to read or say anything.", signs: "Copies a letter sound; looks for the next letter; says the word at the end." },
    pairs: { name: "What goes together", does: "Pip shows a picture, such as a lock, and asks what goes with it. He taps the match, a key, out of three pictures, and the two join up. On all the other days, one pair comes at the start as a warm-up.", learns: "How everyday things belong together", why: "Linking things that belong together helps him understand words by what they are for, not only by their names.", signs: "Finds the match before the glow; names one of the two; finds a pair around the house.", home: "Put out three things, such as a shoe, a spoon and a key. Hold up a sock and ask, “What goes with the sock?” Wait for a look, a point or a word. Two choices are fine to begin with." },
    hungry: { name: "Hungry Pip", does: "Pip is hungry. He taps a food, such as banana, pizza or broccoli, and Pip eats it. Any food is right, and he hears “eat banana” each time.", learns: "Food words, and choosing", why: "He makes a choice and something happens straight away, with a short phrase he can use at every meal.", signs: "Chooses quickly; says or copies a food word; feeds Pip something new.", home: "Let him feed a toy at snack time. Say “eat banana” together as the toy takes a bite." },
    express: { name: "Say it with feeling", does: "Pip says the same short words in a happy, a sad and a cross way. He taps a face to choose how Pip says them, and he can say them too if he likes.", learns: "Hearing feelings in a voice", why: "People show how they feel by how they say things, as well as by the words they choose.", signs: "Copies the face or the voice; looks at your face when you say it.", home: "Say “my turn” in a happy, a sad and a cross voice, with a big face to match, and let him copy you. Your voice does this far better than the app’s, which can only go higher, lower, faster or slower." },
    fav: { name: "Favourite replay", does: "He replays one of the games he likes best.", learns: "Confidence from doing something well", why: "Going back to a game he can do is relaxing, and it shows how far he has come.", signs: "Plays happily and picks the same ones again." },
  };
  const describe = (acts) => (acts.length === 2 && acts[0] === "fav" && acts[1] === "fav" ? "He replays two of his favourites, then looks at his gallery." : "He " + acts.map((a) => ACT_DESC[a]).join(", then ") + ".");

  const LESSONS = [];
  WEEKS.forEach((w) => THEMES.forEach((t, i) => {
    const lesson = { n: LESSONS.length + 1, week: w.n, month: w.month, day: i + 1, theme: t.id, title: t.name,
      icon: t.icon, why: t.why, focus: w.focus, together: w.together, cfg: w.cfg, showoff: !!w.showoff };
    lesson.acts = actsFor(lesson); lesson.contains = describe(lesson.acts);
    lesson.guide = [...new Set(lesson.acts)].map((a) => Object.assign({ a }, ACT_GUIDE[a]));
    LESSONS.push(lesson);
  }));

  /* Extra play on a day when today's lesson is already done. It never advances the plan. */
  function freeLesson(week) {
    const w = WEEKS[Math.min(Math.max(week, 1), WEEKS.length) - 1], t = THEMES[5];
    return { n: 0, week: w.n, month: w.month, day: 6, theme: "free", title: "Bonus play", icon: t.icon, contains: describe(["finger", "fav"]),
      why: t.why, focus: w.focus, together: w.together, cfg: w.cfg, showoff: false, acts: ["finger", "fav"] };
  }

  const API = { ACT_GUIDE, THEMES, WEEKS, MONTHS, LESSONS, PER_WEEK, LIVE_MONTHS, ALL_WEEKS, ALL_MONTHS, actsFor, spellFor, freeLesson,
    themeById: (id) => THEMES.find((t) => t.id === id),
    monthOfWeek: (wk) => ALL_WEEKS[wk - 1].month };
  if (typeof module !== "undefined" && module.exports) module.exports = API; else root.CURRICULUM = API;
})(typeof window !== "undefined" ? window : globalThis);
