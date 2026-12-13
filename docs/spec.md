# Atelier Quarter — demo landing page

> Fictional residential complex landing page built as a studio showcase. Scroll-driven story: **a pen sketches the complex → the sketch becomes a white 3D maquette → the maquette materialises into a living place → the camera flies into AI-generated video of its interiors.**

Related: [PRODUCT.md](../PRODUCT.md) (product truth), [asset-prompts.md](asset-prompts.md) (Google Flow prompts), [tasktracker.md](tasktracker.md) (execution).

---

## Requirements

### Audience and goal
- Primary viewer: residential developers and their marketing teams evaluating our studio. They must finish thinking "we want this level for our project", while the page still reads as a believable selling site for a residential complex.
- Mode: **Persuade**. Primary action: **Book a viewing**. It is visible in the first viewport, in the fixed nav throughout, and as the final form.
- Language: English. All in-world facts are fictional and labelled as such in the footer colophon.

### In-world facts (synthetic, author freely, keep consistent)
| Field | Value |
|---|---|
| Name | Atelier Quarter |
| Tagline | Every home begins as a line. |
| Address | 12 Foundry Lane, Old Docks district (fictional city, never named) |
| Buildings | 9 buildings (residential towers of 69–111 m and mid-rise wings on a shared podium) |
| Homes | 1,860 residences, studios to 4-bedroom penthouses |
| Courtyard | 1.2 ha car-free courtyard, underground parking |
| Handover | Q3 2028 |
| Prices | From $310,000 (shown once in Residences; demo figure) |
| Developer | Atelier Development (fictional) |

### Visual direction (Impeccable — decided)
The user chose the **category standard, "The usual": dark luxury real estate**, executed at full craft with no irony. The pinned **pen / ink / maquette story** rides on top of it.

**Quality bar** (craft level, never layouts to copy): [Sobha Privy Collection](https://sobha-privy-collection.com/) (Awwwards SOTD), [Silver Pinewood Residences](https://silver-pinewood.com/) (Awwwards SOTD Oct 2025), and the studio's own [Meridian](https://stsposoh.github.io/meridian/).

**Do not repeat the studio's previous demos:**
- no Great Vibes and no Bodoni Moda (Meridian);
- no sun-arc or time-of-day clock widget (Meridian);
- no 3D quill or parchment paper (publishing-house).

#### Direction contract
To be written into the Impeccable surface brief by the implementer before building (`impeccable surface-brief write index.html <file>`).
- **THESIS:** A luxury residential site whose dark world is *made by ink*. The hero is a white sheet, and the ink drop that develops the photo floods the page and becomes the dark ground of everything after. It refuses the static render-plus-serif hero by making the render *drawn, developed and built* in front of the visitor.
- **OWN-WORLD:**
  - Ink ground, a warm espresso brown `#1A1411`, ivory text `#ECE6DB`, muted ivory `#A39D92`, brass accent `#B89B5E` (rules, focus, active states only), hero paper `#F5F3EE`.
  - High-contrast display serif in caps for headlines, with a script word set over it as the accent (the pen's hand).
  - Quiet grotesk for UI and body.
  - Hairline brass rules, generous negative space, full-bleed photography and video.
- **STORY:** The visitor sees the complex drawn, believes it is designed with care (annotations, materials, courtyard, interiors), finds a home in the lit facade, and books a viewing.
- **FIRST VIEWPORT:** White sheet with the nav at the top: logo left, links, outlined **Book a viewing** right.
  1. The pen draws the towers across the whole sheet (full-bleed, aligned to P1 at any crop).
  2. It signs "Atelier Quarter" in script across the base.
  3. The drop falls and the ripple develops the photo full-bleed, buildings first; the copy turns ivory over a soft bottom scrim.
  4. Only after the signature, a one-line offer and three facts appear (location · homes · handover).
- **FORM:** canon (category standard chosen by the user), seed:b33837206d9a1332.
- **FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"

#### Typography (verify licences and rendering before committing)
- **Display serif:** Zodiak (Fontshare, free), caps, tight tracking. Alternative: Gambetta (Fontshare).
- **UI and body:** Switzer (Fontshare, free).
- **Script accent and signature:** Mrs Saint Delafield (Google Fonts, OFL). Alternative: Monsieur La Doulaise.
- **Annotations:** must be legible at 18–22px. Test the script face; if it is unreadable, write the note in the script face and set any numbers in Switzer small caps under it.
- Self-host every face as WOFF2 from `public/fonts/`. No hosted font CSS. Zodiak and Switzer ship as Fontshare's own WOFF2, unmodified: the ITF FFL v2.0 forbids subsetting and format conversion. Mrs Saint Delafield is the Google Fonts latin WOFF2 subset (OFL). Licences: `assets-src/fonts/licenses/`.

### Page sections
The camera points (`CAM-*`) are defined in [Architecture → Camera rig](#camera-rig). Asset ids (`P*`, `V*`) are defined in [asset-prompts.md](asset-prompts.md).

#### 0. Loader
- Ink-black screen with a single hairline drawn left→right as the progress bar.
- Waits only for the hero-critical assets: fonts, `P1`, the paper texture and the pen model.
- The 3D model and videos stream in the background while the hero plays.

#### 1. Hero (light, pinned ~250vh)
Sequence, scroll-scrubbed after a short autoplay intro:
1. **Autoplay (~3s):** a **3D fountain pen** draws the tower contours.
   - Model: "Pelikan M200 Fountain Pen with Golden Nib", Sketchfab `2877301eda684d2183ca24eaec21cee0`, CC-BY, credit chemicalX in the colophon.
   - Recolour the yellow barrel and the white cap to **black lacquer** and keep the gold nib and trim.
   - It is rendered in the shared WebGL canvas above the paper, slightly tilted, with a real soft shadow on the sheet. The nib tip follows the SVG path, and the pen yaws gently with the path tangent. The contours are authored by tracing the `CAM-HERO` screenshot, so they align with photo `P1` pixel-for-pixel. The stroke is drawn with stroke-dashoffset and the pen follows the path tangent.
2. The pen signs **Atelier Quarter** in the script face, via a mask reveal of the outlined text driven by a hand-authored centre-line path.
3. **Ink drop:** a drop falls from the pen nib. Its fall is shown without tilting the sheet: the drop and its soft shadow start offset and converge at impact, and the drop scales slightly as it falls.
4. **Ripple:** on impact a WebGL shader on a full-screen plane plays concentric ripples (displacement). The expanding wavefront **develops photo `P1`** inside the sketch, and the pen lines stay on top at reduced opacity.
5. The offer line and the three facts fade in. The pen exits.
6. **Scroll:** ink soaks up from the bottom edge, as an organic noisy edge with capillary fingers (shader). It covers the whole viewport in ink-black. This is the page's switch from light to dark.

#### 2. Maquette reveal + manifesto (pinned)
- Under the ink, the Three.js scene renders the complex as a **white clay maquette**: matte, soft shadows, AO. It uses exactly the `CAM-HERO` pose, so the silhouette continues from the photo.
- The maquette rises into the CAM-HERO frame from below, out of the dark (a short ink veil softens the first metres).
- Manifesto in display caps with a script accent: "EVERY HOME *begins as* A LINE."

#### 3. The maquette (pinned, camera orbit)
- The camera orbits `CAM-ORBIT-A → B → C` on scroll.
- **Architect's annotations** are SVG overlays anchored to 3D points: each anchor is projected to screen every frame. Each one is a leader line, a dimension arrow or a circle, plus handwritten text, and draws itself on scroll. **No pen object here.**
- 3–5 notes, e.g. "48 m — river view from the 14th floor", "car-free courtyard, 1.2 ha", "brick from a local kiln", "south-facing terraces".
- Notes fade out when their anchor leaves the view or turns away from the camera.

#### 4. Materialisation (pinned, culmination of 3D)
- A wave passes across the maquette, radial from the courtyard centre with a noisy edge and a thin brass glow line at the front.
- Behind the wave, the clay becomes the model's own textured materials, in layers: massing → brick/facade → glass (env reflections) → greenery/paving → warm interior light in some windows.
- Lighting: evening, low sun, long shadows, fog, light bloom on the windows only.
- Camera: `CAM-ORBIT-C → CAM-MATERIAL`.

#### 5. Courtyard flight → lobby video
- The camera flies a spline through the courtyard: `CAM-COURT-1 → 2 → 3 → CAM-LOBBY-ENTRY`.
- It stays mid-height (2nd–3rd floor eye level) and never closer than ~15 m to facades, because the textures are 1024 px.
- **Chapter stops (reference: persepolis.getty.edu).** The flight halts at 4 poses. At each one the camera holds for a few wheel steps while the stop plays, then the flight continues.
  - **Sequence per stop:** a large display-serif title fades in at the centre and dissolves → it moves to one side with a short paragraph (2–3 lines) → a **circle photo** with a thin brass ring opens on the object the stop is about. The circle shows a close-up the 3D model cannot show at its distance (textures are 1024 px).
  - **Stops** (copy is fictional, written to sound real):
    1. `CAM-COURT-1`, *Car-free courtyard*: 1.2 ha of gardens, no cars at ground level, parking below. Circle: `P17-macro-garden`.
    2. `CAM-COURT-2`, *The facade*: brick from a local kiln, bronze-framed triple glazing. Circle: `P18-macro-brick`.
    3. `CAM-COURT-3`, *Ground floor*: café, residents' lobby, concierge 24/7. Circle: `P19-macro-glazing`.
    4. `CAM-LOBBY-ENTRY`, *Arrival*: key-card entry, then the crossfade into `V1`. Circle: `P20-macro-entrance`.
  - **Chapter dots** on the right edge show the current stop. They are clickable and jump the scroll to that stop.
  - Text sits directly on the scene, with a soft local scrim behind it, and no cards or panels.
  - Reduced motion: no flight; each stop is a static frame with its text and circle.
- At `CAM-LOBBY-ENTRY` the 3D frame matches the first frame of `V1-lobby`, and they crossfade in 300–500 ms with a slight radial zoom blur. `V1` then scrubs with scroll (push through the doors into the lobby).
- **One-shot continuation (scrubbed):** `V1 → V5-lift → V6a-corridor → V6b-door → V6b2-hall → V7-terrace → V7b-railing` play as one continuous take, all scrubbed by scroll. Each clip starts on the exact last frame of the previous one, so the joins are hard cuts with no visible seam. Path: lobby → push-in onto the closed lift doors → the doors open upstairs (match cut) → upper-floor corridor → the apartment front door opens → entrance hall with the living room at dusk ahead → out onto the terrace overlooking the courtyard and the city lights. The section ends at night and hands over to section 7.
- **Captions on the video chain:** at the end of `V1`, `V5`, `V6a`, `V6b2` and `V7b` the video holds its frame for a few wheel steps while a one-line caption slides in, in the same type as the chapter stops but without a circle photo. Examples: lobby: "Concierge 24/7, travertine and oak"; lifts: "Key-card lifts to your own floor"; corridor: "Sprinklers and fire alarm on every floor"; hall: "Underfloor heating, heat-recovery ventilation, 3.2 m ceilings"; terrace: "A 40 m² terrace over the city".
- The section-6b loops (V2–V4) are separate mood clips, not part of the flight.
- Copy: "THE COURTYARD *belongs to* PEOPLE" plus one short paragraph.

#### 6a. Interiors triptych (light section, paper ground)
- The ink recedes and the page turns back to paper `#F5F3EE` for this section (ink wipe edge).
- Heading: "LIGHT, *made* TO MEASURE".
- Three framed stills (`P11-bedroom`, `P12-bath`, `P13-hall`), centre frame larger, side frames lower.
- On scroll, the centre frame **grows** towards near full-bleed while the side frames drift outward and down (Sobha-style triptych). Images inside counter-scale (1.15 → 1.0).
- One handwritten architect's note on the centre image.

#### 6b. Three ways to live (dark, pinned horizontal scroll)
Reference behaviour: Sobha's "The three worlds".
- Pinned section with the heading centred over the strip: script "Three ways" over caps "TO LIVE".
- Vertical scroll drives a **horizontal strip of three panels rendered on a gently curved (cylindrical) WebGL surface**: the panels bow away at the edges, and the centre panel is flattest and largest.
- Panels are looping videos:

  | Collection | Floors | Video | Scene |
  |---|---|---|---|
  | Garden Homes | 1–3 | `V2-garden-kitchen` | morning, kitchen opening to a private garden |
  | City Apartments | 4–12 | `V3-living` | day, river view |
  | Sky Penthouses | 13+ | `V4-terrace` | dusk |

- Each panel caption: collection name (caps + script accent), 2 facts (sizes, outdoor space), and a link "See residences" that scrolls to section 7 with the filter preset.
- Videos play only while their panel is in view.
- Mobile: a flat horizontal swipe carousel, no curvature, posters plus play-in-view.

#### 7. Residences (3D night, interactive)
- Back to the 3D model, now at night (`CAM-NIGHT`, mostly frontal to one tower).
- Windows light up, staggered.
- Filter chips: Studio / 1 BR / 2 BR / 3 BR / Penthouse.
- **Hover or tap a floor** to highlight its band. A side panel lists the apartments on that floor (area, bedrooms, price "from", status). Selecting one draws its **floor plan with self-drawing SVG lines**.
- Sold units show as unlit, with a "taken" mark.
- Selection is per floor, not per window: invisible box volumes per floor of the chosen tower. Window-level picking is out of scope unless the model has separate window meshes.
- Floor plans: 5 authored SVG plans, one per type. Synthetic, line-drawn, with labelled rooms and areas.
- Data: a local JSON of ~40 units for one tower (synthetic).

#### 8. Amenities
- The 3D camera goes top-down (`CAM-TOP`), with dusk lighting.
- Brass pins mark: café, kids' playground, sports court, gym/spa, rooftop garden, underground parking.
- Hover or tap a pin to open a card with a photo (`P2`–`P7`), a title and one line.
- On mobile, this becomes a list plus a static top-down image.

#### 9. Location (light section, paper ground)
- A hand-drawn style map on paper (the ink line on paper reads naturally here) of the fictional district, as authored SVG: river, park, metro, school, centre.
- Routes draw themselves from the complex, with handwritten time labels: "7 min — Linden Park", "4 min — metro", "12 min — centre", "9 min — riverfront".

#### 10. Book a viewing + finale
- Ink-black section. On the left, a large display line: "COME AND SEE *where it* BEGINS".
- On the right, the form: name, phone, email, preferred date, apartment type, consent.
- Demo behaviour: no backend. On submit, validate, then show a success state where the script **signs "See you soon"** with the self-drawing signature.
- In the background, the white maquette slowly dissolves back into sketch lines (an edge-detect line shader), closing the loop.

#### 11. Footer
- Logo, nav and contact (fictional).
- Colophon: "Atelier Quarter is a fictional project — a demo by [studio]. Imagery generated with Google Flow; 3D models 'Modern City Block' by akselmot and 'Pelikan M200 Fountain Pen' by chemicalX (CC BY 4.0), Sketchfab."

### Motion grammar (applies everywhere)
Reference behaviour: Sobha Privy Collection, plus the studio's Meridian for the two-colour heading.

**Headings.** The pattern is caps serif + script accent, in two colours:
- caps in ivory `#ECE6DB` with the script in brass `#B89B5E` on ink;
- caps in ink `#1A1411` with the script in dark brass `#8C7340` on paper. Check contrast ≥ 3:1 at display size.
- The script word overlaps the caps line slightly (sits on or over its cap height, as in "*The three* WORLDS").

**Heading reveal**, once on enter:
- the caps lines rise from a line mask (per line, 0.9 s, stagger 0.08 s, expo-out);
- then the script word **writes itself**: a mask reveal along a hand-authored centre-line stroke, about 0.8 s;
- body copy fades in by line afterwards.

**Images grow on scroll:**
- every photo and video frame enters smaller (frame clip-inset ~10–14%) and opens to its full box while it crosses the viewport;
- the media inside counter-scales (1.15 → 1.0) for depth;
- this is scrubbed, not triggered.

**Section colour changes** (paper ↔ ink) always happen through the ink edge shader, never a hard cut.

**Light sections:** the page is mainly ink-dark, but paper sections return deliberately for 1 (hero), 6a and 9. They echo the white sheet where the story started.

### Global UI
- **Fixed nav:** hidden over the hero's first viewport except for logo and button, then shown on the ink.
  - Logo, Residences, Courtyard, Interiors, Location, and an outlined brass **Book a viewing**.
- Side scroll progress: a thin hairline with section ticks.
- Custom cursor: none (standard cursor; hover states on interactive items).

### Responsive, accessibility, performance
- **Breakpoints:** 1440 design, 1280–1920 fluid, tablet 768, mobile 390.
- **Mobile:**
  - same story, with a shorter pin;
  - 3D at DPR ≤ 1.5, shadows baked or off, no bloom;
  - section 7 becomes a list plus a tower diagram;
  - videos at 720p.
- **No WebGL or very low-end devices:** fallback to stills. `P1` for the hero, rendered stills of `CAM-*` (exported from the rig) for the 3D sections, and the videos stay.
- **`prefers-reduced-motion`:**
  - no scroll scrubbing and no flythrough;
  - each section shows its still or poster with a crossfade;
  - pen and ink sequences jump to their end state.
- All text is real DOM and readable without the canvas. The form has labels, errors and focus states.
- **Budgets:**
  - before hero interaction ≤ 1.5 MB;
  - model GLB ≤ 8 MB after compression (Meshopt + KTX2/WebP textures);
  - each looping video ≤ 4 MB (1080p H.264 + WebM), scrubbed videos `V1`, `V5`–`V7` (incl. `V6a`, `V6b`, `V6b2`, `V7b`) encoded all-intra or with short GOP at 720p;
  - 60 fps target on a 2020 MacBook Air.

### Acceptance criteria (page level)
- The first viewport shows the name, the offer and Book a viewing within 4 s of load.
- The hero photo `P1` aligns with the sketch lines and with the maquette at `CAM-HERO` (overlay check, ≤ 4 px drift at 1440×900).
- The `CAM-LOBBY-ENTRY` frame and the `V1` first frame crossfade without a visible jump.
- Reduced-motion and no-WebGL paths render every section's content.
- Lighthouse (desktop): performance ≥ 70 and accessibility ≥ 95.
- The Impeccable finish review returns `ship`.

---

## Architecture

### Stack
- Vite (vanilla TypeScript, no framework).
- Three.js for the scene, maquette/material shaders, hero ripple plane and ink flood.
- GSAP + ScrollTrigger for the scroll timeline, Lenis for smooth scroll.
- Static build to `dist/`, deployed to GitHub Pages. Set the Vite `base` to the repo name.
- Check current APIs via Context7 before coding: Three.js (GLTFLoader, KTX2Loader, MeshoptDecoder), GSAP ScrollTrigger, Lenis.

### Structure
```
index.html                 semantic sections, all copy in DOM
src/main.ts                boot: loader, Lenis↔ScrollTrigger sync, section init
src/scroll/timeline.ts     master ScrollTrigger map: section → progress
src/gl/renderer.ts         one shared WebGLRenderer + canvas (fixed, behind DOM)
src/gl/scene-complex.ts    model load, materials, lights, camera rig playback
src/gl/materials/clay.ts   maquette material + materialisation wave uniform
src/gl/fx/ripple.ts        hero photo plane + ripple/develop shader
src/gl/fx/ink.ts           ink-flood full-screen pass
src/gl/fx/sketchlines.ts   finale edge-line pass
src/ui/pen.ts              hero pen + SVG path drawing + drop
src/ui/annotations.ts      3D-anchored SVG notes (project per frame)
src/ui/residences.ts       floor picking, unit list, plan drawing
src/ui/video-chapters.ts   video lifecycle (play in view, pause out)
src/data/units.json        synthetic units
src/data/camera-rig.json   named camera poses + spline points
public/model/              optimised GLB + textures
public/media/              P*, V* assets + posters
```

### Shared canvas
- One fixed full-screen canvas behind the DOM.
- Sections drive which scene or pass renders: hero ripple plane → ink pass → complex scene → finale pass.
- Never more than one WebGL context. When the video chapters cover the viewport, the canvas pauses.

### Model pipeline
1. Download "Modern City Block" (Sketchfab `c80dba249d9547cbb48d00828d23cfa7`, glTF). The user does this, because a Sketchfab login is required.
2. `gltf-transform`: dedupe, weld, meshopt, textures → KTX2 (or WebP fallback). Check the result in Three.js editor.
3. Done: 9 buildings (scale 0.01, metres, origin at site centre). Section 7 uses building `Cube` (92 m facade, pose CAM-NIGHT).
4. Materials:
   - **clay** = `MeshStandardMaterial` white, roughness 0.9;
   - **textured** = the model's own, plus an environment map;
   - **materialisation** = `onBeforeCompile` mix by a world-space wave (`uWaveRadius`, noise edge, brass glow band).
   - Window glow: derive an emissive mask from the facade texture (threshold the glass colour). If that fails, use instanced emissive quads on one facade.

### Camera rig
`camera-rig.json` holds named poses: `{position, target, fov}`.

Phase 0 builds a **rig tool**, a dev-only page with OrbitControls, a "save pose" button and "export screenshot at 1920×1080 / 1080×1920". It is used to:
- author the poses;
- export the reference screenshots the user feeds into Google Flow.

| Pose | Purpose | Notes |
|---|---|---|
| CAM-HERO | hero photo + maquette reveal | elevated 3/4 drone view (~105 m), close: outer buildings cropped by the frame edges, courtyard and depth readable, sky band on top for the name. Portrait (mobile) uses the same pose |
| CAM-ORBIT-A/B/C | maquette orbit | ~120° total arc, slow, slightly descending |
| CAM-MATERIAL | end of materialisation | low sun behind camera-left |
| CAM-COURT-1/2/3 | courtyard spline | 6–10 m height, ≥15 m from facades |
| CAM-LOBBY-ENTRY | last 3D frame | faces a ground-floor glass entrance, centred; first frame of V1 |
| CAM-NIGHT | residences | near-frontal to the chosen tower, whole height in view |
| CAM-TOP | amenities | top-down, slight tilt (~15°) |

### Asset contract
- Every Flow asset id in [asset-prompts.md](asset-prompts.md) maps to a file in `public/media/` (`P1-hero.webp`, `V2-garden-kitchen.mp4`, ...), produced by `scripts/process-media.sh`.
- Provenance: the prompts live in asset-prompts.md, keyed by asset id (no per-file sidecars).
- Posters for every video are extracted from its first frame.

### Risks
- **Model scale and quality:** the 1024 px textures are only acceptable at mid distance. All close-ups go to video.
- **Flow consistency:** the hero photo must keep the geometry from `CAM-HERO`. If Flow drifts, re-trace the sketch lines from the final `P1` (the photo becomes the source of truth for the lines). The maquette alignment then tolerates small drift, because it fades up from black.
- **Scrubbed video size:** the one-shot chain is ~28 s (with 4 s Flow clips: 6 clips ≈ 24 s), so stream the clips sequentially (preload the next one). If `V1` scrubbing stutters, switch to autoplay on enter.
