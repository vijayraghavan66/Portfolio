# Vijay Raghavan: portfolio

A dark portfolio site for a backend developer. The loading screen is a line of dots that opens into a portrait and a name, which pour into a 3D server as you scroll; the server is then taken apart to show the skills. Built with Vite, TypeScript and Three.js.
Home: <https://vijayraghavan66.github.io/Portfolio/>

## Add your projects

Six projects show together on the homepage. Pointing at one slides its drive out; clicking breaks it into dots that form a place of its own, and "Full page" leads to the same thing at its own address.

Thozha has a page of its own instead: a film you scroll through. Someone asks a laptop for a snake game, and the request is followed through the keyboard and the motherboard into a city inside the chip, where a crew plans, waits for approval, builds, fails a check, fixes it and sends the finished game back. The game at the end can be played. After the film comes a walk through the app: ten stops, from the voice to what is still upcoming, each with something to try. *Contents* in the bar goes straight to any of them.

Last Saved 02:14 has one too: the night of the fire, the reporter's flat, her laptop, and then inside its screen. It must never give away the game's answers, so check new pictures or words for clues. A project gets its own page when `src/<slug>/page.html` exists; name its main film chunk in `data-film` on the body. Marquee has one as well: a premiere street, a full hall with the app's 96 seats, the rush on seat F7 and a small booking demo. The demo runs only on the page; the app itself is not hosted, so never call it a live demo.

Everything about projects lives in [`content/projects.json`](content/projects.json). The server has six drive bays, so list up to six projects. The homepage, one page per
project, and the resume are all written from it. Copy an entry, change the words, and delete the samples.

| Field | What to write |
| --- | --- |
| `slug` | The page address: `work/<slug>.html` |
| `sample` | Remove this line for a real project. It adds the "Sample" label and hides the page from search engines |
| `world` | The shape its dots take: `voice`, `candles`, `lanes`, `web`, `stack` or `loop` |
| `links` | `[{ "label": "GitHub", "url": "https://..." }]` |
| `film` | Optional: the words on the button that leads to a page of its own, written in `src/<slug>/page.html` |
| `image` | Optional screenshot: put it in `public/` and write its file name. Describe it in `imageAlt` |
| `fullTitle` | Optional longer name for the browser tab and the resume |
| `cardTech` | Optional shorter list of tools for the project card |

## Work on it

```sh
npm ci
npm run dev        # http://localhost:5173/Portfolio/
npm run build      # type-check and build to dist/
npm run preview    # serve dist/ at http://localhost:4174/Portfolio/
npm run stills     # with the preview running: photograph every 3D scene again, for machines that cannot draw it (needs Python with Pillow)
npm test           # browser tests against the preview build
```

| To change | Edit |
| --- | --- |
| Words on the homepage | `index.html` |
| Skills | `index.html` (the server labels and the list in About) and `resume.html` |
| Colours, type, layout | `src/styles.css` |
| Thozha's figure | `voice` in `src/three/world.ts`, drawn from `public/thozha.bin`: 36,000 dots sampled from the figure in the ThozhaWebsite repository, whose base mesh is MakeHuman (CC0) |
| The opening portrait | `src/three/portrait.ts`, drawn from `public/portrait-tone.webp` and `portrait-edge.webp` |
| The loading screen and the opening | `src/three/wait.ts` and `dots.ts` (the line and its words), `portrait.ts` (how they become the face and the name) |
| The projects' own places | `src/three/world.ts` |
| Thozha's film | `src/thozha/`: `page.html` (the words; `data-t` ties each part to a moment), `journey.ts` (camera, scroll, cuts), `room.ts`, `person.ts` (the person at the desk, from `public/asker.bin`), `mainboard.ts`, `city.ts` (the three places), `kit.ts` (the crew and camera paths), `snake.ts` (the game and the laptop's screen). `public/asker.bin` and `crew.bin` are made from the ThozhaWebsite figure (MakeHuman, CC0) |
| Thozha's walk through | `src/thozha/tour.ts` (the row of stops and its cameras, one set for upright phones), `stops.ts` (what each stop shows and does, and the example sentences), `desk.ts` (the pictures on its screens), `walk.ts` (its words and buttons). The words themselves are in `page.html` |
| Last Saved 02:14 | `src/last-saved/`: `page.html` (the words and `data-t` moments), `film.ts` (camera, scroll, cuts), `harbour.ts`, `flat.ts` (desk, torch, evidence board), `screen.ts` (the game's desktop in layers). `public/case/` holds pictures taken from the live game. On the home page it is `harbour` in `src/three/world.ts` |
| Marquee | `src/marquee/`: `page.html` (the words and `data-t` moments), `show.ts` (camera, scroll, the booking demo), `street.ts`, `hall.ts` (seats, screen, requests, layers), `art.ts` (poster and type). On the home page it is `theatre` in `src/three/world.ts` |
| The server | `src/three/server.ts` (model), `board.ts` (circuit traces and data), `film.ts` (reflection, focus, glow), `die.ts` (the AI chip), `readout.ts` (the front display), `poses.ts` (one camera shot per section), `stage.ts` (scroll, light, pointer) |

`pfp2.jpg` is the earlier profile photo and stays at the repository root. The photo in About is `public/portrait.webp`.

## Publish

GitHub Pages serves the `gh-pages` branch. On a free account the repository must be public, with Pages switched on in
Settings > Pages (branch `gh-pages`, root folder). After `main` has the change you want, open the Actions tab, choose
**Publish**, and select **Run workflow**. Nothing is published on push; pushes to `main` only check that the site builds.
