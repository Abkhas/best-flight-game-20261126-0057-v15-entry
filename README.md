# NIGHT MEDEVAC v15 — Searchlight Rescue over a Flooded City (rebuild)

A make.fun **best-flight-game-20261126-0057** entry (variant 15, for the FINAL).
A 3D three.js rescue helicopter flying night medevac sorties over a flooded
city. Callsign MEDEVAC 7. Radio: FLOOD CONTROL · MARA.

This is a FRESH rebuild of the v7 NIGHT MEDEVAC premise (the live entry, r3
rank 34/17,578 at 65.3239%) — not a polish of the v7 repo. It keeps v7's
proven chained loop and fixes the two weaknesses the judge named verbatim:
the night look ("dark boxes with window dots", "the whole frame is dominated
by UI panels rather than the world") and the single mission archetype ("one
repeated rescue shape").

## The game

The city is drowning. Five patients wait on five rooftop helipads, and the
flood water rises on a 05:00 clock — the Ferry Terminal (roof 15.1 m) goes
under first. The loop, per rescue:

1. **SWEEP** the searchlight cone to find the patient (only visible inside
   the cone — the cone is the core verb).
2. **HOVER** steady over the helipad (pad offset < 12 m, height 4–16 m,
   speed < 6 kt — the hover check reads live).
3. **WINCH** down (SPACE) — the cable pays out to 10.5 m, the patient comes
   aboard.
4. **CARRY** them to St Mary's Hospital.
5. **DELIVER** (SPACE over the hospital H) — a GRADED landing (glidepath +
   flare + touchdown zone + grade + ON RAILS, 8 rails).

Scoring (single source of truth, `game/src/state.js`): FIND +1000 ·
PATIENT ABOARD +4000 · DELIVER +5000 · CLEAN HOVER +1000 · GRADE A LANDING
+1000. A clean rescue with a Grade A landing is 12,000. Stars: 1 per rescue
+ 1 clean hover + 1 delivered with the flood clock above 60 s — 3 per rescue,
15 total.

## Depth (the devices, in v7's own terms)

- Multi-part stage goals with a visible checklist per rescue — and the 5
  sites are 5 DISTINCT jobs (mother + child, crew on a refinery stack,
  family on a ferry terminal, patients on a school gym, worker on a crane),
  not the same rescue five times.
- A global countdown with stakes: the flood (05:00, water +0.10 m/s), with
  visible phases — the next rooftop going under named with a countdown, the
  waterline climbing the buildings, drowning streetlights glowing in the water.
- A BINGO-fuel decision with COSTS: DIVERT TO ST MARY'S · LOSE THE WINDOW
  (+0 PTS) / PRESS ON · RISK THE DITCH (−5000 IF DOWN), AUTO · DECIDE IN 5 S.
- A second decision: flood rising — CLIMB CLEAR / WINCH NOW.
- Turnaround pick-1-of-3 refits: WIDE SEARCHLIGHT / EXTRA FUEL TANKS /
  HEAVY HOIST (+500 per deliver).
- Damage that turns flying into decisions: a rotor-wash gust costs airframe
  (100% → 82%) and the helicopter DRIFTS LEFT — the pilot holds right cyclic
  to compensate, and MARA names the technique on the radio.
- A flight recorder + hover plan + incident log, a named radio character
  (FLOOD CONTROL · MARA), a flooded-city chart, and a full 8-gauge panel:
  airspeed / altitude / heading / fuel / rotor / winch / flood / score.
- A huge earned score + progress: RESCUED n/5 · STARS n/15 · BEST.

## The bright night

Night stays night — mostly dark, with a FEW things genuinely bright: a
deep-blue sky fading to a warm amber twilight band at the horizon (never
pure black); the searchlight cone as a volumetric hero (hot white core, soft
edges, dust shimmer) with a bright pool on the pad and a reflection on the
water; the flood as a BRIGHT reflective surface (moonlight shimmer path +
warm city-light reflections + the moon in the frame, low over the water);
lit windows big, warm and varied (the hospital brightest, with a lit cross
and a lit helipad); the helicopter a dark silhouette with a moonlight rim
against the bright water. One restrained navy/amber palette throughout.

## Structure

- `game/index.html` — HUD (exactly 5 cover elements + the 8-gauge row),
  title + debrief-board screens.
- `game/src/main.js` — bootstrap, loop, cameras, input, the `?shot=`
  staging API and the deterministic autopilot.
- `game/src/state.js` — the single source of truth for every number shown.
- `game/src/world.js` — the flooded city: bright water, lit towers, the
  hospital, six helipads, drowning streetlights, the moon.
- `game/src/helicopter.js` — MEDEVAC 7: rotor disc, searchlight cone +
  spotlight, winch cable + hook + patient, NIGHT MEDEVAC livery.
- `game/src/flight.js` — helicopter model, hover check, graded landing.
- `game/src/missions.js` — the 5-rescue campaign, decisions, refits, radio.
- `game/src/hud.js`, `game/src/audio.js`.
- `game/vendor/three.module.min.js` — vendored three.js (no network).
- `capture.mjs` — flies the record headlessly (the autopilot), stages the 4
  shots, writes `screenshots/` + `contact-sheet.jpg` + `record.json` +
  `checks.json`.
- `main.ts` — builds the dossier (`dossier.json`) for the grader.

## Controls

W/S collective (climb/descend) · arrows fly · A/D yaw · SPACE winch/deliver ·
C camera (chase/cockpit/tower) · 1/2 answer the decision · V debrief ·
M pilot log · P pause · R restart · mouse drag steers.

## Numbers (flown, not staged)

The autopilot flies the game through the same flight-model + mission code a
player uses. The flown record is in `record.json`; the cover, the HUD, the
board and the record all read the same state, so every number agrees.
