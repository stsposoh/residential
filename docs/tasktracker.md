# Task Tracker: Atelier Quarter demo landing
> Fictional residential complex landing: pen sketch → white maquette → materialised 3D → AI video interiors. Spec: [spec.md](spec.md). Prompts: [asset-prompts.md](asset-prompts.md).

## Build rules (Phase 2+, read before every task)
- Design work goes through the **Impeccable skill** (`/impeccable`): load it before any UI, styling or motion task. The direction contract, palette and type are in spec.md → "Visual direction"; the chosen comp is in `.impeccable/mocks/decision/`.
- Task 2.1 writes the direction contract into the Impeccable surface brief (`impeccable surface-brief write index.html <file>`) before any section is built.
- After each of Phases 3, 4 and 5: `impeccable-motion-reviewer` on the captured motion, then `reviewer` on the code. Fix material findings before the next phase.
- Phase 6.3: `impeccable-finish-reviewer` → fixes → `impeccable-documenter` (DESIGN.md).
- Orchestration: the main session keeps spec, tracker and the seams between sections; one section or component per `implementer` run.

## Phase 0: Model + camera rig (blocks asset generation)
- [x] 0.1 — User downloads "Modern City Block" and "Pelikan M200 Fountain Pen" (glTF) from Sketchfab into `assets-src/model/` | Deps: none
  - AC: both files open in the Three.js editor with their textures.
- [x] 0.2 — Optimise both models (gltf-transform: meshopt, KTX2/WebP) → `public/model/`; recolour the pen barrel and cap to black lacquer | Deps: 0.1
  - AC: GLB ≤ 8 MB; loads in Three.js with no missing textures.
  - AC: tower count recorded in the spec facts table.
- [x] 0.3 — Camera rig tool (dev-only page): OrbitControls, save named pose → `src/data/camera-rig.json`, export screenshots at 1920×1080 and 1080×1920, toggle clay/textured + sun direction | Deps: 0.2
  - AC: all poses from spec → Camera rig are saved.
  - AC: `CAM-HERO` (both aspects) and `CAM-LOBBY-ENTRY` screenshots are exported to `assets-src/refs/`.
  - Files: `rig.html`, `src/rig/main.ts`, `src/rig/scene.ts`, `src/rig/rig.css`, `scripts/vite-rig-plugin.ts`, `src/data/camera-rig.json`, `assets-src/refs/*.png`

## Phase 1: Assets (user, Google Flow)
- [x] 1.1 — Generate P1/P1m and P-lobby-start from the REF screenshots; approve geometry match | Deps: 0.3 | Files: `assets-src/flow/P1-hero.jpg`, `P1m-hero.jpg`, `P-lobby-start.jpg`
- [x] 1.2 — Generate P0-paper, P-lobby-end, P2–P13 | Deps: none | Files: `assets-src/flow/P0-paper.jpg`, `P-lobby-end.jpg`, `P2-cafe.jpg`…`P13-hall.jpg`, plus `P14-apartment-end.jpg`
- [x] 1.3 — Generate V1–V4 from the approved start stills, and the one-shot chain V5–V7 (each starts on the previous clip's last frame) | Deps: 1.1, 1.2
- [x] 1.4 — Process media: video encodes (V1 all-intra 720p), posters, WebP stills | Deps: 1.3
  - AC: every file is within budget; prompts live in asset-prompts.md (no per-file sidecars, agreed 2026-12-13).
  - Files: `scripts/process-media.sh` → `public/media/`. Scrubbed chain: 720p H.264 all-intra (crf 24), ~16 MB total. Loops V2–V4: ping-pong 8 s, H.264 crf 26 + VP9 WebM, all ≤ 4 MB (V2 is 720p, its source is 720p). V1 also has a normal-GOP `V1-lobby-autoplay.mp4`. Posters = first frame (WebP). Stills: WebP q80, long side ≤ 2560; macros 800×800. Not exported (generation anchors only): P8–P10, P14–P16, P-lobby-start/end.

### Flow progress (accepted files in `assets-src/flow/`; prompts in asset-prompts.md)
- Done (photos, all): P0-paper, P1-hero, P1m-hero, P-lobby-start, P-lobby-end, P2-cafe, P3-playground, P4-court, P5-spa, P6-rooftop, P7-parking (Audi badge blurred), P8-garden-kitchen-start, P9-living-start, P10-terrace-start, P11-bedroom, P12-bath, P13-hall (cropped to 4:5), P14-apartment-end, P15-corridor, P16-apartment-hall, P17-macro-garden, P18-macro-brick, P19-macro-glazing, P20-macro-entrance (P17 and P18 are centre 1:1 crops from 16:9; P18 brick is lighter and more orange than P1, grade it darker at build if it stands out).
- Done (video): V1-lobby, V2-garden-kitchen (4 s; loop via ping-pong/crossfade), V5-lift, V6a-corridor, V6b-door (trimmed), V6b2-hall (trimmed), V7-terrace (V6b2-last, no end frame; ends at the open terrace door; first frame is a few px off V6b2-last, so crossfade 2–3 frames at that seam in the build), V7b-railing (V7-last, no end frame; out to the railing, dusk → early night), V3-living (4 s; loop via ping-pong/crossfade; first frame is tighter than P9, take the poster from the video), V4-terrace (4 s; loop via ping-pong/crossfade). Extracted last frames: V1-last.jpg, V5-last.jpg, V6a-last.jpg, V6b-last.jpg, V6b2-last.jpg, V7-last.jpg.
- **2026-12-13: V6 path = lift → corridor → front door → hall; V6c and P14 dropped from the chain.** V6a-corridor (V5-last → P15) done. V6b-door = Flow clip trimmed to frames 0–50 (2.1 s, ends on the open door, before Veo's dissolve); last frame V6b-last.jpg. V6b2-hall (V6b-last → P16) dissolved into P16 again at ~3.2 s; trimmed to frames 0–72 (3.0 s, ends in the apartment doorway), last frame V6b2-last.jpg. End frames that do not match the corridor geometry make Veo dissolve, so V7 is generated from V6b2-last with no end frame. P14 stays as a spare still.
- **All Flow assets done (2026-12-13), incl. the circle macros P17–P20 for the chapter stops.** Flow returns 4 s clips, not 8 s. Raw Flow downloads stay in the folder next to the accepted files.

## Phase 2: Foundation
- [ ] 2.1 — Vite + TS scaffold, GitHub Pages base, Lenis + ScrollTrigger sync, fonts self-hosted (WOFF2 subsets), design tokens from the direction contract | Deps: none
  - AC: the build deploys to Pages.
  - AC: fonts load from the page's own files.
  - Status 2026-12-13: done except the Pages deploy: private repo `stsposoh/residential` is pushed, the Pages launch comes later (work stays local until then). Surface brief written (`.impeccable/surfaces/index-html.md`). Verified headless: fonts from own origin in dev and in the build under a subpath, Lenis drives ScrollTrigger, reduced motion skips Lenis, rig.html unchanged and working.
  - Files: `src/main.ts`, `src/styles/{fonts,tokens,base}.css`, `public/fonts/*.woff2` (Zodiak 400/700, Switzer 400/500, Mrs Saint Delafield 400), `assets-src/fonts/licenses/`, `.github/workflows/deploy.yml`, `.gitignore`.
- [x] 2.2 — Semantic `index.html` with all sections and real copy; fixed nav; working form markup | Deps: 2.1
  - AC: the page is fully readable with JS off.
  - Done 2026-12-13. Verified headless on the build: JS off at 1440 and 390 (no horizontal overflow, no failed requests), JS on: nav theme follows paper/ink sections, the form validates natively and never navigates (`method="dialog"`, no backend).
  - Static fallbacks live in the DOM: P1 hero, maquette notes as a list, chapter stops with circle photos, video-chain posters with captions, type table for Residences, amenity list, route list. `[data-js-only]` (filter chips) hides under `.no-js`.
  - Colophon names no studio (spec had `[studio]`; no studio name in the project or the sibling demos). Contact uses the fictional 555-01xx range and an `.example` domain.
  - Files: `index.html`, `src/styles/page.css`, `src/ui/nav.ts`.
- [x] 2.3 — Shared WebGL renderer + section-driven render switching; loader | Deps: 2.1
  - AC: one WebGL context; the canvas pauses when not visible.
  - Done 2026-12-13. Each `main > section` names its pass in `data-gl` (hero, complex, ways, finale; none = canvas hidden, no render calls). Passes plug in with `registerPass(name, { render, resize })`. Verified headless with dummy passes: 1 WebGL context, only the active pass renders, arrival/interiors/location idle with the canvas hidden. Loader tracks fonts, P1, P0-paper and pen.glb (done in ~0.9 s locally), with an 8 s CSS failsafe. No-WebGL adds `html.no-webgl`.
  - JS bundle is 181 KB gzip with three.js; critical path ≈ 0.86 MB of the 1.5 MB budget.
  - Files: `src/gl/renderer.ts`, `src/scroll/timeline.ts`, `src/ui/loader.ts`, `index.html` (loader, `data-gl`), `src/styles/page.css`.

## Phase 3: Hero + ink
- [x] 3.1 — Pen drawing: sketch paths traced from P1, pen follows the tangent, signature mask reveal | Deps: 1.1, 2.2
  - AC: the lines align with P1 within 4 px at 1440×900.
  - Done 2026-12-13. Lines come from the model, not hand tracing: `scripts/hero-sketch/` renders normal/depth/id buffers of city.glb at CAM-HERO (`run.mjs` + `render-buffers.ts`, through the dev server), `trace.py` keeps per-building outlines in front of sky/ground/farther buildings plus long creases and floor bands, and fits them to the photo's edges (P1: offset 1, −4.5 px; P1m: scale 1.003, offset −7 px; residual ≈ 2–3 photo px ≈ 1 CSS px at 1440). Output `src/data/hero-sketch.json` (86 strokes) and `hero-sketch-portrait.json` (60, for P1m on portrait mobile), plus the ripple's building masks `public/media/P1-mask.webp` / `P1m-mask.webp` (3 KB each).
  - Signature: `signature.mjs` + `trace-signature.py` skeletonise the script face into 54 centre-line strokes (`src/data/signature-hero.json`); the SVG `<text>` is revealed through a stroked mask. Reusable for "See you soon" (5.5).
  - Runtime: `src/ui/pen.ts` (SVG overlay with the photo's `slice` mapping, pen schedule: outlines 2 s with inner lines in the pen's wake, then the signature 1.2 s) and `src/gl/hero-pen.ts` (pass `hero`, layer `front` above the paper; nib tip on the path point, yaw follows the tangent, soft shadow via ShadowMaterial). Verified headless: alignment 0 px between the overlay and the cover-fitted photo at 1440×900; reduced motion and no-WebGL show the end state.
  - Tooling needs Playwright (npx cache) and Python with numpy, opencv-python-headless, scikit-image, skan.
- [x] 3.2 — Drop + shadow convergence, ripple develop shader on P1 | Deps: 3.1, 2.3
  - AC: the photo is revealed only by the ripple front; no tilt of the sheet.
  - Done 2026-12-13. After signing, the offer and facts fade in; the lifted pen moves over the courtyard, a DOM drop and its blurred shadow start apart and meet at impact (drop scales 1.18 → 1), then `src/gl/fx/ripple.ts` (a quad over the photo box in the `hero` pass, under the pen) develops P1 from the impact: buildings at the front (mask), city and sky 0.14 box-heights behind, a thin ink rim on the front, decaying ring displacement behind it. The sketch is rasterised into the shader at impact and stays on top, fading to 0.35 where developed. When the front clears the box, the DOM `<img>` and SVG take over (photo sampled as raw sRGB, so the hand-off is seamless). Verified in Playwright MCP at 1440×900 and 390×844.
  - Layering change: the back canvas is now `z-index: -1` and `main` has no z-index, so `.hero__copy` can rise above the front canvas while the photo develops (the signature overlaps the photo).
  - Open: the page AC "name, offer and Book a viewing within 4 s of load" conflicts with the contract's "offer only after the signature": the offer is fully in at ≈ 5 s after the loader (name in the nav and the CTA are there from the start).
- [x] 3.3 — Ink-flood pass bottom→top on scroll, switching the page to dark | Deps: 3.2
  - AC: organic edge; reversible on scroll-up.
  - Done: the hero pins for one viewport while `src/gl/fx/ink.ts` (inside the hero pass) floods it with a noisy, fingered front and a fibrous soak fringe; once covered the DOM hero turns ink. The nav flips to ink as the front reaches it. Reduced motion / no WebGL: no pin, the hero scrolls away. GL sizing now follows the canvas box (scrollbar excluded).

## Phase 4: 3D story
- [x] 4.1 — Maquette reveal at CAM-HERO + manifesto | Deps: 0.3, 3.3
  - Done: `src/gl/scene-complex.ts` (clay maquette on the ink ground, CAM-HERO with the hero photo's cover crop, warm key from camera-left, soft PCF shadows; no AO pass yet). city.glb loads on the first scroll or 6 s after the loader. The manifesto is a 220svh section with a sticky centre: the text holds over black, steps aside, and the maquette fades up from black. Reduced motion: no sticky span, the manifesto sits over a dimmed maquette. Phase 3 reviews (motion + code) done and fixed.
- [x] 4.2 — Orbit + 3D-anchored annotations | Deps: 4.1
  - AC: notes stay attached to their anchors during the orbit and hide when occluded or off-screen.
  - Done: the maquette section (450svh, sticky stage) drives the camera along a spline through CAM-HERO → ORBIT-A → B → C in (azimuth, height, radius) about the centre; narrow screens widen to a ≥56° horizontal field after the hero pose. `src/ui/annotations.ts` projects five notes each update (two facade leaders found by raycast, a courtyard ring, a facade leader, a tower dimension line), draws them on over their scroll windows, and hides them when off-screen, facing away or occluded (throttled raycasts). Labels are paper tags that flip or clamp to stay on screen. On 390 px the kiln note never clears occlusion/off-screen, so phones see four notes.
- [x] 4.3 — Materialisation wave (layered) + evening lighting | Deps: 4.2
  - Done: `src/gl/materials/clay.ts` patches each glTF material (onBeforeCompile) to mix clay → its own maps by a world-space wave from the courtyard (noisy, slanted front with a brass line). Layers lag the front: facades/brick → window atlas → ground, site and paving; window panes (blue-grey texels, clustered by UV cell) light warm at the end. The materials section (350svh, sticky) runs C → CAM-MATERIAL while the light turns evening (low warm sun, blue fill, ink haze fog, room-environment reflections). No bloom pass: window glow is emissive only. Scrolling back resets the wave.
  - 2026-12-13 (user's call): the maquette no longer fades up from black; it rises 260 m into the CAM-HERO frame from below (ease-out), with a short ink veil over the first third. Reduced motion shows it in place under a 0.6 veil. The manifesto fades out a little earlier (0.28–0.5) so it clears before the clay reaches it.
  - 2026-12-13 (user's call): the ink ground is now a warm espresso brown `#1A1411` instead of `#0B0C0F` (token, theme-color, GL clear/veil, ink flood and ripple shaders, pen stroke, text scrims).
  - 2026-12-13: the sticky 3D sections overlap the previous one's last screen (maquette, materials, courtyard: `margin-top: -100svh`), so each camera move starts as soon as the last one ends instead of holding a still frame for a screen of scroll. The materials line fades out by the end of its section; the courtyard heading comes in once it has cleared.
  - 2026-12-13 (user's call): a street tour between the materials and the courtyard stops. The camera clears the north wing into the inner park, flies east along it, south down the east lane to the south junction at 28–36 m (the only street run with ≥ 15 m to the facades at mid-height; the courtyard and the outside are closed to it at that height), climbs and arcs round the courtyard, then drops to CAM-COURT-1. Route planned on a clearance map of the model; ≥ 17 m to the facades along the tour, measured with sphere raycasts. The tour takes 55 % of a 1200svh section at an even speed (arc length); the four courtyard legs share the rest. On narrow screens the tour keeps the orbit's wider field.
- [x] 4.4 — Courtyard spline flight + crossfade into the scrubbed one-shot V1 → V5 → V6a → V6b → V6b2 → V7 → V7b | Deps: 4.3, 1.4
  - Done 2026-12-13. `#courtyard` is a 600svh sticky stage: the camera flies CAM-MATERIAL → roof crossing → CAM-COURT-1 → 2 → 3 → CAM-LOBBY-ENTRY (centripetal Catmull-Rom, one equal share of scroll per leg). The west wing (~90 m) stands between CAM-MATERIAL and the courtyard, so a waypoint at (-100, 115, -40) clears its roof and the camera drops in; clearance to geometry along the path is ≥ 21 m outside the rig's own poses. Courtyard poses use the film's 16:9 cover rule, so CAM-LOBBY-ENTRY frames like V1 at any aspect. Window lights fade out on the drop (the window mask reads facade panels as panes at close range).
  - The four stops fade in as the camera passes their poses (holds, the title → paragraph → circle sequence and the chapter dots stay for 4.5; the dots are hidden in the animated path for now).
  - `src/ui/film.ts`: a fixed layer over the canvas in `#arrival` (700svh) with the seven clips (all-intra, 25.2 s); scroll maps to the chain by clip duration, seeks are coalesced (latest target on `seeked`), the current and next clip load on demand, V1 starts loading halfway through the flight. Crossfade 450 ms with scale 1.04 → 1 and blur 6 px → 0 (a CSS stand-in for the radial zoom blur); the complex pass stops once the film covers it and comes back on scroll-up. Reduced motion keeps the static stops and the poster frames.
  - Verified in Playwright at 1440×900 and 390×844: seam geometry matches V1's first frame, all clips scrub, scroll-back restores the 3D frame and the materials lights. The 3D lobby is flatter and lighter than the dusk V1 (the crossfade carries it). Not checked on iOS Safari (scrubbing a never-played muted video).
- [x] 4.5 — Chapter stops on the flight (title → paragraph → circle photo, chapter dots) + hold-and-caption points on the video chain | Deps: 4.4, 5.0
  - AC: the stops hold the camera or video frame; the dots jump to each stop; reduced motion shows static frames with the text.
  - AC: no visible jump at the 3D→video seam.
  - Done 2026-12-13. `timeline.ts` maps scroll to the flight linearly through pieces in svh (`createScrub`): the street tour (729) and 220svh legs between the courtyard poses, the last one 100svh longer; the courtyard is 1589svh. Pose positions on the curve come from `FLIGHT_STOPS` in `scene-complex.ts`.
  - 2026-12-13 (user's call): nothing holds. The camera and the film keep moving while the text plays; the legs are longer instead so a stop has time to read.
  - Each stop plays over a 200svh window centred on the camera passing its pose: a large centred title (a decorative copy of the h3) fades in and dissolves with blur, the h3 and paragraph come in at the side over a local scrim, then the brass-ringed circle opens (clip-path) with the photo settling 1.2 → 1; all of it clears before the next stop. The last stop clears before the film.
  - Chapter dots sit on the right edge from the first stop, mark the current stop (`aria-current`) and jump to it with the circle open.
  - A one-line caption (from the section's figcaptions; the film layer is aria-hidden) slides in over a brass hairline near the end of V1, V5, V6a, V6b2 and V7b while the film plays on; arrival stays 700svh.
  - The AC's "hold the camera or video frame" is dropped by that call. Verified in Playwright at 1440×900 and 390×844. The seam is unchanged from 4.4. Mobile still uses the full scroll lengths (shorter pins are left for 6.1).

## Phase 5: Content sections
- [x] 5.0 — Motion grammar primitives: heading reveal (caps mask + script write-on, two colours), image grow-on-scroll, paper↔ink edge transition | Deps: 2.2, 3.3
  - AC: reused by every section; reduced-motion shows the end state.
  - Done 2026-12-13 in `src/ui/reveal.ts`. Headings (once, at 85 % of the viewport): caps lines rise from a bottom-edge mask (0.9 s, 0.08 s stagger, expo-out), then the script word writes itself through a stroked mask along its centre line (0.8 s; strokes for all eight script phrases traced with the signature tooling into `src/data/script-words.json`, laid baseline-to-baseline over the DOM text, which stays as the accessible text), then the following `.lead` fades in by line (SplitText, reverted afterwards). The courtyard heading is claimed by its timeline and plays as the intro fades in.
  - `[data-grow]` frames (triptych, amenities, wrapped in `.media`) open from `inset(12%)` with the image counter-scaling 1.15 → 1, scrubbed from entering the viewport to its centre.
  - Paper ↔ ink: a CSS mask with a tileable ragged soak edge (`scripts/ink-edge.py` → `public/media/edge-top.webp`, `edge-bottom.webp`, same recipe as the hero flood) on `.section.theme-paper`; scroll settles the top edge and floods the bottom one. Not a GL pass: the single canvas sits under the DOM for the 3D sections next to the paper ones, so it could not draw over the paper. Whatever is behind shows through the edge (the last video frame above the interiors, the 3D scene above location).
  - Reduced motion: no reveal (text as authored), edges static. Verified in Playwright at 1440×900 and 390×844.
- [x] 5.1a — Interiors triptych on paper (centre frame grows, sides drift) | Deps: 5.0, 1.4
  - Done 2026-12-13 in `src/ui/triptych.ts`. From 768 px the triptych sticks in a 300svh track: the centre frame grows from its slot to 92vw × 86svh centred on the viewport (CSS `calc` on one `--grow` variable, the photo cropped by cover), the side frames drift 14vw outward and 22svh down, and the handwritten note appears on the grown photo, bottom left. The photos settle 1.15 → 1 as the triptych scrolls in. Narrow screens open each frame with the 5.0 grow primitive. Reduced motion: the static triptych. Verified in Playwright at 1440×900 and 390×844.
- [x] 5.1b — "Three ways to live": pinned horizontal strip on a curved WebGL surface with looping videos; flat carousel on mobile | Deps: 5.0, 2.3, 1.4
  - AC: the strip curvature is visible at the edges; only the in-view video plays; the panel link presets the residences filter.
  - Done 2026-12-13. `src/ui/ways.ts`: from 768 px the stage sticks in a 400svh section and scroll slides the DOM strip so each 16:9 panel centres in turn, the heading centred over it. `src/gl/scene-ways.ts` (pass `ways`, back layer) draws each video over its DOM box every frame, bent onto a cylinder (radius 0.9 viewport widths) about the screen centre, the far edges slightly shaded; the poster stands in until a clip has a frame. The bend is 0 when the pass takes over at 'top center' and rises as the stage sticks, so the hand-off from the DOM videos (hidden once the pass has drawn: `.is-curved`) is invisible. The pass is built only as the section comes near (posters load as textures). Renderer passes gained an optional `activate(active)` hook.
  - Videos play only while intersecting the viewport (all widths). Phones get a flat scroll-snap carousel. Reduced motion: the static grid with posters.
  - "See residences" dispatches `residences:collection` with garden / city / sky and scrolls to #residences; the filter that consumes it comes with 5.2.
  - Verified in Playwright at 1440×900 and 390×844.
- [x] 5.2 — Residences: night scene, floor picking, unit list, filter, self-drawing plans | Deps: 4.3
  - AC: works with mouse, touch and keyboard (floor list as a fallback control).
  - Done 2026-12-13. Foundry Tower is the model's `Cube` (167–188 × −88…−11 m, 92.4 m high), the tower CAM-NIGHT faces; it is split into 28 floors of 3.3 m (L = lobby and café, homes on 2–28). `scene-complex.ts`: `setResidences` puts the camera on CAM-NIGHT (shifted left on wide screens with a view offset, widened on narrow ones), completes the wave and turns the evening into moonlight; `setNightWindows` brings on more windows, each at its own moment (`uNight` in `clay.ts`); invisible per-floor boxes for `pickFloor` and two brass bands (hover, chosen) drawn through whatever stands in front, so the low floors behind the neighbouring block still show. Scrolling back hands the camera and the evening back to the flight.
  - `src/ui/residences.ts`: a floor stack (28 → L, dots for available homes; it is the tower diagram on phones), the homes on the chosen floor filtered by the type chips (a filter with nothing on the floor moves to the nearest floor that has one), taken homes marked and not selectable, and a plan that draws itself (outer wall, partitions, fittings, then outdoor space and labelled rooms) from `src/data/plans.ts` (five synthetic plans). Data: `src/data/residences.json`, 46 homes, 16 taken. Hover and click on the 3D tower pick floors on desktop; the stack works with touch and keyboard. "See residences" on the ways panels picks a floor of that collection (garden 1–3, city 4–12, sky 13+).
  - From 1024 px the panel sits right over the moonlit tower (ink at 72 % with a blur); below, the 3D stays under the ink veil and the stack is the diagram. The home-types table stays below as the static summary.
  - Known: Foundry Tower's own facade has no panes the window mask picks up, so its windows stay dark while the neighbours light up. Amenities (5.3) still shows this night frame until its own camera exists.
  - Verified in Playwright at 1440×900 and 390×844 (hover, click, filter, keyboard, collection link, scroll back to the courtyard).
- [ ] 5.3 — Amenities top-down with pins and cards | Deps: 4.3, 1.4
- [ ] 5.4 — Location hand-drawn map with self-drawing routes | Deps: 2.2
- [ ] 5.5 — Book a viewing form (validation, success signature) + finale sketch-line dissolve + footer colophon | Deps: 2.2, 4.1

## Phase 6: Hardening + finish
- [ ] 6.1 — Mobile pass, reduced-motion path, no-WebGL fallback stills | Deps: Phase 5
  - AC: every section's content is visible in all three paths.
- [ ] 6.2 — Performance pass against the budgets; Lighthouse desktop perf ≥ 70, a11y ≥ 95 | Deps: 6.1
- [ ] 6.3 — Impeccable finish review (`impeccable-finish-reviewer`) → fixes → DESIGN.md via the documenter | Deps: 6.2
  - AC: verdict `ship`.
