# Ozzy’s Farm Studio

A calm, painting-themed daily play session for Ozzy (about 15 minutes), now following a **learning plan**: Months 1 and 2 are live (48 lessons over 8 weeks); Month 3 is written and held back until feedback comes in. Everything he does adds colour to a farm painting, which is saved to a gallery at the end.

## How a day works
1. **Hello** with Pip the dog (optional: say it)
2. **Two activities** chosen by the lesson’s theme
   - On every day except Feelings and Friends and Free Painting, then **one short word to build** from its letter sounds
3. **Three short phrases** (2 words, moving to 3 words in the last weeks)
4. **Finished painting** saved to the gallery
5. **Together moment**: a short activity for a grown-up or cousin (shown on the 🤝 button after the painting)

Rules: tapping only (two exceptions where he can also drag: painting, and lifting letters into boxes; taps work there too), 2–3 big pictures per screen, wrong taps just wobble, the right answer glows after a while, the microphone is always optional, and any sound counts. Questions are spoken aloud (“Where is the cow?” from Month 2).

## The plan
`public/curriculum.js` holds the plan as data: 6 themed days a week. Months 1 and 2 are live; set `LIVE_MONTHS` there to switch on Month 3 when it is ready.

| Day | Theme | Activities |
| --- | --- | --- |
| 1 | Colour Day | colours, free splashing, build a word |
| 2 | Farm Sounds and Words | animal sounds, what goes together, build a word |
| 3 | Number Stories | counting objects, counting rope, build a word |
| 4 | Feelings and Friends | feelings faces, taking turns with Pip (week 2: say it with feeling) |
| 5 | Adventure Day | story with Pip, spot the odd one or word pictures, build a word |
| 6 | Free Painting | Hungry Pip, or asking for “more” and “help” (two-word requests from week 6), then finger painting |

From week 5 the mix grows: two odd ones to spot in week 7, crow number stories (3 crows sit, 1 flies away, how many are left?), yes/no, “first, then” picture routines, greetings (hi, thank you, bye bye) and “how does Pip feel?” stories.

A new child starts at lesson 1. Each finished lesson unlocks the next, in order, so a missed day never skips anything and a keen day can hold two or three lessons. The play button shows today’s lesson name. Hidden skip: press and hold the faint mark bottom-left for one second to move past a step (the lesson still ends with the painting; skips are noted in Progress). Swap today: in the grown-ups Plan tab, “Do this one today” plays another lesson today without moving the plan; the planned lesson stays next.

## What goes together
Pip shows a picture (a lock) and asks what goes with it; he picks the key out of three, and the two join up. It is a whole game on Farm Sounds and Words days (not weeks 5 and 7), and a single warm-up pair in all the other lessons, so he meets at least one pair a day. Pairs are in `PAIRS` in `public/app.js` and come round in order. `no` lists matches that could also be right, so they are never offered beside it.

## Hungry Pip, and Say it with feeling
**Hungry Pip** (Free Painting, weeks 1, 2 and 5): he picks a food, Pip eats it, and the short phrase is said back (“eat banana”). Any food is right. **Say it with feeling** (Feelings and Friends, weeks 2 and 7): Pip says the same words in a happy, sad and cross way, in the order he picks. A device voice can only change speed and pitch, so the guide asks a grown-up to do it too. The Plan tab has a “Try it at home” idea for these games.

## The child’s name, and “Your turn”
The first page asks a grown-up for the child’s name, once per device (a device already in use shows the page once with its name filled in). It is stored in the device’s settings only, and can be changed in the grown-ups Settings tab.

Whenever the child is invited to talk, Pip says “Your turn, *name*! Press the red button and say, *the words*.” and a soft ring glows round the red microphone button. It lives in one place, `respond()` in `public/app.js`, so new activities get it for free. Talking stays optional: the green arrow always moves on. If there is no microphone, or permission was refused, Pip leaves out the red button and just says “Say, …”. Pip stops talking as soon as the button is pressed.

## Build a word
One three-letter word in each Colour Day, Farm Sounds and Words, Number Stories and Adventure Day lesson (32 of the 48 lessons). A picture, three boxes and three letters: he drags or taps a letter, it drops into its box and says its *sound* (“h” as in hen, not “aitch”), and when all three are in, the sounds join into the word. A letter dropped in the wrong box says its sound and floats back while its own box glows. Letters show faintly in the boxes for his first eight words (about two weeks); then every eight words one more box starts empty, until all three do. The word fits the day: “red” on Colour Day, “ten” on Number Stories, a word from the story on Adventure Day. The words are in `SPELL_DAYS` in `public/curriculum.js`; the finished word joins the painting as a sticker, because the ten painted parts belong to the other steps.

**Letter sounds:** `public/sounds/letter-h.mp3` and so on (a b c d e g h i n o p r s t u). The current clips are a computer voice standing in. To use a real voice, record each sound short and clean (“nnn”, “h”, not “huh”) and save it under the same name.

## Finger painting
A big white canvas: he drags a finger (or the mouse) to paint, or taps for dots. Seven big paint pots down the side change the colour (Pip names it), and the green tick finishes when *he* decides. No timer ends it; if the canvas stays empty, Pip invites him twice at most. It plays on Free Painting days (instead of tap-to-splash, which stays on Colour Day) and from the yellow 🖐️ button on the home screen any time, outside the plan. In a lesson it fills three parts of the day's painting in the colours he used. The finger painting itself is not saved yet.

## Colouring pictures
The 🖐️ button first shows three big pictures: line sketches to colour (flower, butterfly, fish, duck, house) or the white page, with an arrow for more. In a sketch he picks a paint pot and rubs his finger over a part. The paint stays inside the part where his finger went down. When a part is nearly covered, the last gaps fill and Pip names it in two words (“pink petals”). Any colour is fine anywhere, and the tick finishes whenever he likes. Sketches are data in `public/sketches.js`.

## Grown-ups area
On the home screen, press and hold the small faint circle (bottom right) for 1.5 seconds.
- **Progress**: week and month, report card per skill, together moments, monthly check-ins
- **Plan**: every month, week and lesson with what it contains, why, and its together moment
- **Notes**: log good news or worries as they happen, tag the area, attach a photo or drawing
- **Review**: a plain-language summary of progress, skills, automatic adjustments, check-ins and notes, with suggested focus for the next plan. Copy, share or download it
- **Settings**: name, phrase length (follow the plan, or always 2 or 3), voice, speed, recordings, **backup file**, restart plan

Everything is stored on the device only. Use *Download backup* now and then.

## Show-off weeks
Weeks 4 and 8 replay his favourites (the activities he has practised most), and the painting screen pulses the gallery button so he looks at his paintings. The gallery keeps the latest 300 paintings, and screens wait about 45 seconds before moving on by themselves.

## Painting memories
Each finished painting remembers up to three words from the day (the animal he met, a colour, “three eggs”, a feeling), prefers words he found easily or tried to say, and gains little extras (the hen, the egg, a colour dot) so no two paintings look alike.
- **Gallery:** each tile shows small stickers for its words. Tap a painting and Pip reminds him of the words; tap a word to hear it; the 🎙️ plays his own voice if he recorded that day.
- **Remember this one?** Once per lesson, a painting from a few days ago returns with one easy question about a word on it (no reward, no pressure).
- **Grown-ups:** press and hold “grown-ups” in the painting view for a prompt (“What did we paint here?”) and to add a real photo (his own dog, the farm).
- **Gallery book:** Review tab → pick a month → Print → Save as PDF.

## Roadmap
- **Phase 1 (done)**: plan engine, Month 1 activities, spoken questions, grown-ups dashboard, notes and check-ins
- **Phase 2 (done)**: Month 2 content: crow number stories, yes/no, “first, then”, greetings, two-word requests, feelings in stories, two more adventure stories
- **Learning loop (done)**: the app gently adjusts difficulty from how he does (one more or fewer picture to choose from, logged in the grown-ups area), and the Review tab turns progress, notes and check-ins into a summary that shapes the next plan
- **Month 3 (held)**: waiting, sharing, everyday-place stories, counting to 10 with story problems
- **Later**: logins for other families, shared notes and attachments

## Make it personal
- Photos of his own animals: put `dog.jpg`, `cat.jpg`, `hen.jpg`, `hamster.jpg`, `cow.jpg`, `sheep.jpg` in `public/photos/`
- Real animal sounds: put `dog.mp3`, `cat.mp3`, `hen.mp3`… in `public/sounds/`

## Run and deploy
```
npm start        # http://localhost:3000
npm install && npm test
```
`npm test` plays all 48 lessons in a simulated browser and exercises the grown-ups area. Push to GitHub, then on Railway choose **Deploy from GitHub repo**. No variables are needed. The microphone needs HTTPS, which Railway provides. On an iPad, open the link in Safari and use Share → Add to Home Screen.

## Spot the odd one
Six places drawn in the app's ink-outline style (`public/oddscenes.js`): kitchen, park, beach, barnyard, pond, garden. They come round in that order, on Adventure Day in weeks 1, 3 and 7. Three things belong, and one or two are in the wrong place. A wrong tap names the thing and wobbles; after two wrong taps or a pause, the odd one glows. Pip names what he found ("Cow! Not in the kitchen.") and the word goes onto his painting. Inspired by the teacher's "What Doesn't Belong?" worksheets, with our own pictures.

## Painting scenes
Each lesson paints one of eight farm scenes (public/scenes.js): farmhouse, red barn, duck pond, beach, climbing hill, vegetable garden, tractor field and the farm at night. Lesson n paints scene ((n-1) mod 8), so neighbouring days always look different. Each painting remembers its scene; older paintings without one show as the farmhouse.
