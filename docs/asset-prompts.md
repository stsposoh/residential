# Atelier Quarter — Google Flow asset prompts

> Prompts for photos (image model in Flow) and videos (Veo in Flow). Asset ids match [spec.md](spec.md). Save each result as `public/media/<id>.<ext>` and keep the prompt you actually used next to it (`<id>.prompt.txt`) for provenance.

## How to use
- **Assets marked REF need a reference screenshot first.** The screenshot is exported from the camera-rig tool (Phase 0) at the named pose, and uploaded to Flow as the reference / start frame.
  - The goal is to keep the composition and building geometry and replace the game-look textures with photoreal materials.
  - If Flow changes the geometry, regenerate. Building outlines must stay where they are, because the hero sketch lines and the 3D maquette are aligned to them.
- **Videos:** generate the start still first, approve it, then use it as the **start frame** (frames-to-video). Where an end still is listed, also give it as the end frame.
- Check what the current Flow UI calls these modes (reference image, frames to video, ingredients). The workflow above is the intent; the button names may differ.
- Format: 16:9 at the highest resolution Flow offers. Mobile hero needs a separate 9:16 still.
- Generate 3–4 variants per asset and pick the one closest to the shared look below.

## Shared look (append to every prompt)
```
Shared look: contemporary European residential architecture, warm terracotta-brown brick facades with dark bronze window frames and large glass, mature trees and clean stone paving; interiors in light oak, travertine, ivory linen and brushed brass; natural light only, soft and directional; photorealistic, shot on a full-frame camera, 35mm lens, subtle film grain, calm and expensive mood, muted colour grade with deep shadows. No text, no logos, no watermarks, no signage, no people looking at the camera.
```

---

## Photos

### P0-pen — not needed
The hero pen is a 3D model (Pelikan M200, recoloured black lacquer + gold). See spec section 1.

### P0-paper — hero sheet texture
```
Flat top-down scan of smooth heavyweight white cotton drawing paper, very subtle fibre texture, perfectly even lighting, no shadows, no vignette, neutral white with a barely warm tint, seamless and uniform.
```
Use as a tiling texture at low contrast. CSS or shader noise is an acceptable substitute.

### P1-hero — the complex, hero photograph · REF: CAM-HERO (16:9) · P1m: same at 9:16
```
Using the reference image as the exact composition and building geometry, turn this 3D view into a photorealistic architectural photograph of a residential quarter of brick towers around a green car-free courtyard, golden hour, low warm sun from the left raking across the facades, long soft shadows across the courtyard, a few warm lights already on in some windows, light haze over the city behind, clear pale sky with soft clouds. Keep every building outline, height and position exactly as in the reference. The reference shows the site as an isolated island on a flat background: replace the background with a believable surrounding city (streets, lower neighbouring buildings, trees, a river in the distance on the right) and sky, without altering the complex itself. + Shared look
```
A 9:16 variant comes from the CAM-HERO portrait screenshot for mobile.

### P-lobby-start — first frame of V1 · REF: CAM-LOBBY-ENTRY
```
Using the reference image as the exact composition, photorealistic view at eye level of the ground-floor entrance of a brick residential tower facing a green courtyard, tall bronze-framed glass doors in the centre, warm lit lobby visible through the glass with travertine floor and a brass pendant light, evening blue hour outside, paving wet from light rain reflecting the warm interior light. Keep the camera position and framing of the reference. + Shared look
```

### P-lobby-end — last frame of V1
```
Photorealistic interior of a quiet luxury residential lobby seen from just inside the entrance, double-height space, travertine floor and walls, a long light-oak reception desk with no one behind it, a sculptural brass pendant, a large olive tree in a stone planter, warm evening light, blue hour visible through tall windows at the back. + Shared look
```

### P2–P7 — amenities (cards in section 8)
| id | Prompt (append Shared look) |
|---|---|
| P2-cafe | Ground-floor café of a brick residential building opening onto a courtyard, morning, large glass doors folded open, oak tables outside under trees, warm interior, a barista at work in soft focus in the background. |
| P3-playground | Natural-material children's playground in a green residential courtyard, timber climbing structure, sand, young trees, late afternoon light, brick towers softly out of focus behind. |
| P4-court | Outdoor sports court between brick residential towers, clean blue-grey surface with white lines, a basketball hoop, evening light, empty, trees along the edge. |
| P5-spa | Residents' spa with an indoor lap pool, travertine walls, a long window to the courtyard greenery, calm water reflections, morning light. |
| P6-rooftop | Rooftop garden on a residential tower at sunset, wooden deck, tall grasses in planters, lounge chairs, city skyline in warm haze. |
| P7-parking | Clean minimal underground residential car park, polished concrete floor, warm linear lighting, a few premium cars, wide and calm, architectural photography. |

### P8–P10 — start frames for "Three ways to live" (section 6b)
| id | Prompt (append Shared look) |
|---|---|
| P8-garden-kitchen-start | Ground-floor garden apartment, open-plan kitchen with tall glass doors open onto a small private garden with a lawn, a young tree and a stone path, early morning sun, light oak island with a travertine top, a coffee cup with steam rising, dew on the grass outside. |
| P9-living-start | Spacious living room with floor-to-ceiling windows over a river and city skyline, midday light, ivory linen sofa, light oak floor, a few books and a ceramic vase, sheer curtains moving slightly. |
| P10-terrace-start | Large private terrace of a penthouse at dusk, oak deck, outdoor dining table set for two with a candle, potted olive trees, city lights beginning to glow below, warm last light on the horizon. |

### P11–P13 — interiors triptych (section 6a)
Generate P12 as 3:4 portrait (it is the centre frame that grows) and the other two as 4:5.

| id | Prompt (append Shared look) |
|---|---|
| P11-bedroom | Calm master bedroom with a low oak bed and ivory linen, floor-to-ceiling window with sheer curtains, soft morning light, a ceramic lamp and a book on the side table. |
| P12-bath | Tall travertine bathroom with a freestanding stone bathtub under a large window overlooking treetops, brushed brass fittings, soft daylight, a folded linen towel. |
| P13-hall | Apartment entrance hall with a curved oak wall, a brass picture light over a small abstract painting, travertine floor, warm afternoon light from a doorway. |

### P17–P20 — circle close-ups for the courtyard chapter stops (section 5)
Generate as 1:1. They are shown inside a circle, so keep the subject centred and leave no important detail in the corners.

| id | Prompt (append Shared look) |
|---|---|
| P17-macro-garden | Close-up at knee height in a car-free residential courtyard garden: soft ornamental grasses and young birch trunks beside a pale stone path, a low timber bench edge in soft focus, warm late-afternoon light, shallow depth of field. |
| P18-macro-brick | Architectural detail close-up of a facade: warm terracotta-brown handmade brick laid in a fine stretcher bond with recessed light mortar joints, meeting a dark bronze window frame at the right, raking low evening sun revealing the brick texture. |
| P19-macro-glazing | Close-up of a tall bronze-framed triple-glazed window on a brick facade at dusk, slim frame profile and the glass edge visible, the warm interior of a ground-floor café glowing softly behind the glass, reflections of trees on the glass. |
| P20-macro-entrance | Close-up of a residential building entrance at blue hour: a long vertical brushed brass door handle on a bronze-framed glass door, a discreet key-card reader beside it set into a travertine jamb, warm lobby light inside. |

---

## Videos (Veo, 8 s, 16:9, no audio needed)

### V1-lobby — scroll-scrubbed fly-in · start: P-lobby-start · end: P-lobby-end
```
Slow, perfectly smooth forward dolly at eye level through the tall glass entrance doors of a brick residential tower into a warm travertine lobby; the doors glide open as the camera approaches; continuous single shot, no cuts, constant speed, no camera shake, evening blue hour outside turning into warm interior light. + Shared look
```
Encoding: 720p, every frame a keyframe (`ffmpeg -g 1`) so scrubbing is smooth. Also export a 1080p normal-GOP version for autoplay fallback.

### V5-lift → V6a → V6b → V6b2 → V7-terrace → V7b-railing — one-shot chain after V1 (scrubbed)
Each clip uses the **last frame of the previous clip** as its start frame (extracted with ffmpeg, e.g. `V1-last.jpg`). Same encoding as V1.

**V5-lift** · start: V1-last
```
Continuous single shot, smooth steady gimbal move at eye level: the camera glides across the travertine lobby, gently curves left towards the closed brushed bronze lift doors in the oak-panelled wall and slowly pushes in until the closed lift doors fill the entire frame. The lift doors stay closed. Constant slow speed, no cuts, no camera shake, no people. + Shared look
```
The join to V6a is a match on the doors: lobby-side closed doors → the doors open upstairs. No turnaround inside the cabin, because Veo fakes it by morphing the lobby into the lift.

**P14-apartment-end** — spare still, no longer in the chain (photo, 16:9)
```
Photorealistic interior of a spacious apartment living room on a high floor at dusk, seen at eye level from the entrance hall, light oak floor, ivory linen sofa, travertine side table, brushed brass floor lamp glowing warm, floor-to-ceiling bronze-framed windows with a tall sliding glass door to a stone terrace, the city skyline outside at blue hour with warm lights coming on. + Shared look
```

**P15-corridor** — end frame of V6a, start of V6b (photo, 16:9)
```
Photorealistic view at eye level from the open doorway of a lift on a high residential floor, looking straight down a short quiet corridor with oak-panelled walls, travertine floor and warm brass wall sconces; at the end of the corridor, centred in the frame, a tall solid light-oak apartment front door with a long brushed brass handle, softly lit; evening, warm interior light. + Shared look
```

**P16-apartment-hall** — end frame of V6b2 (photo, 16:9).
```
Photorealistic view at eye level from just inside the open front door of an apartment on a high floor: a short entrance hall with a curved light-oak wall, travertine floor and a brass picture light, opening straight ahead into a spacious living room at dusk with an ivory linen sofa, a brass floor lamp glowing warm and floor-to-ceiling bronze-framed windows showing the city skyline at blue hour. + Shared look
```

**V6a-corridor** · start: V5-last · end: P15-corridor
```
Continuous single shot: the camera faces the nearer brushed bronze lift doors on the left; the doors slide open to both sides and, instead of a lift cabin, reveal the quiet upper-floor corridor of the end frame; the camera glides forward through the doorway and settles exactly on the end frame. The second lift on the right stays closed. Constant slow speed, no cuts, no camera shake, no people. + Shared look
```
The doors open directly onto the upper floor (match cut on the doors; no cabin, no ride).

**V6b-door** · start: V6a-last · end: P16-apartment-hall. Veo could not cover the corridor in 4 s and dissolved into the hall; the clip is trimmed to frames 0–50 (ends on the open door), last frame V6b-last.
```
Continuous single shot. The camera glides slowly straight down the oak-panelled corridor towards the light-oak apartment door at the far end. As the camera approaches, the door swings open inward on its own, revealing a warm entrance hall with light oak walls and, beyond it, a living room at dusk with city lights in the windows. The camera passes smoothly through the doorway and settles exactly on the end frame. Constant slow speed, no cuts, no camera shake, no people. + Shared look
```

**V6b2-hall** · start: V6b-last · end: P16-apartment-hall
```
Continuous single shot, one unbroken camera move with no dissolve and no cut. The camera glides steadily straight forward along the remaining few metres of the oak-panelled corridor, passes through the wide-open apartment front door and continues into the entrance hall, settling exactly on the end frame with the living room ahead. The view through the doorway stays the same room throughout and simply grows larger as the camera approaches. Constant slow speed, no camera shake, no people. Photorealistic, warm evening interior light, 35mm lens, subtle film grain, muted warm grade.
```
V6c and P14 are out of the chain. Veo dissolved into P16 at ~3.2 s, so V6b2 is trimmed to frames 0–72 (ends in the apartment doorway), last frame V6b2-last. V7 starts there, with no end frame.

**V7-terrace** · start: V6b2-last · no end frame
```
Continuous single shot, one unbroken camera move with no dissolve and no cut. The camera glides forward through the open doorway into the living room at dusk, passes the ivory linen sofa and the glowing brass floor lamp, gently curves right towards the tall sliding glass door standing open, and steps out onto a wide stone terrace with potted plants and a black metal railing. It drifts towards the railing, revealing the city skyline at blue hour with warm lights coming on in the windows. A light breeze moves the plants. Constant slow speed, no camera shake, no people. Photorealistic, 35mm lens, subtle film grain, muted colour grade with deep shadows.
```

**V7b-railing** · start: V7-last · no end frame
```
Continuous single shot, one unbroken camera move with no dissolve and no cut. The camera steps out through the open glass door onto the stone terrace, glides slowly between the potted plants towards the black metal railing and stops just behind it, looking out over the city. As it moves, dusk deepens into early night: the sky turns deep blue, warm lights come on in the windows across the city. A light breeze moves the plants. Constant slow speed, no camera shake, no people. Photorealistic, 35mm lens, subtle film grain, muted colour grade with deep shadows.
```

### V2-garden-kitchen — morning · start: P8-garden-kitchen-start
```
Very slow lateral dolly along the kitchen island towards the open garden doors, morning sun beams with fine dust in the light, steam rising from the coffee cup, leaves of the young tree in the garden moving gently; continuous shot, no cuts, no people. + Shared look
```

### V3-living — day, view · start: P9-living-start
```
Slow push-in towards the floor-to-ceiling windows, sheer curtains breathing in a light breeze, river and city skyline outside with gently moving clouds, soft midday light shifting on the oak floor; continuous shot, no cuts, no people. + Shared look
```

### V4-terrace — dusk · start: P10-terrace-start
```
Slow arc around the terrace dining table, candle flame flickering, olive leaves moving in a light breeze, city lights below turning on one by one as dusk deepens; continuous shot, no cuts, no people. + Shared look
```

All loop videos: trim to a clean 6–8 s, crossfade the loop point if needed, export H.264 1080p (≤ 4 MB) + WebM, and extract a poster from frame 1.

---

## Not from Flow (authored by the implementer)
- Hero sketch lines and the signature path (SVG, traced from CAM-HERO / P1).
- Floor plans (5 SVG, synthetic).
- District map (SVG, fictional).
- No-WebGL fallback stills (exported from the camera rig with the textured model).
