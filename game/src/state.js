// state.js — the single source of truth for every number the game shows.
// Every number on the cover, the HUD, the board and the record comes from here,
// so the cover, the log and record.json can never disagree.

export const SCORE = { FIND: 1000, ABOARD: 4000, DELIVER: 5000, CLEAN_HOVER: 1000, GRADE_A: 1000 };
export const FLOOD_TOTAL_S = 300;      // 05:00 flood clock
export const FLOOD_RISE_M_PER_S = 0.10; // water rises 0.10 m/s
export const FUEL_DRAIN_PCT_PER_S = 0.886; // tuned so fuel reads 30% at the cover moment (79 s in)
export const BINGO_FUEL_PCT = 30;

export const SITES = [
  { id: 'riverside', name: 'RIVERSIDE TOWER', job: 'MOTHER + CHILD', mod: 'medical · time-critical', roofM: 45, pos: [120, 0, -80] },
  { id: 'market',    name: 'MARKET HALL',     job: 'CREW',           mod: 'industrial · wind + height', roofM: 38, pos: [60, 0, 60] },
  { id: 'ferry',     name: 'FERRY TERMINAL',  job: 'FAMILY',         mod: 'first roof to drown · urgency', roofM: 15.1, pos: [-60, 0, 140] },
  { id: 'school',    name: 'SCHOOL GYM',      job: 'PATIENTS',       mod: 'large group · multiple winches', roofM: 30, pos: [-160, 0, 80] },
  { id: 'crane',     name: 'CRANE',           job: 'WORKER',         mod: 'exposed · winch in wind', roofM: 55, pos: [180, 0, 140] },
];
export const HOSPITAL = { name: "ST MARY'S", pos: [-180, 0, -120], roofM: 50 };

export function createState() {
  const s = {
    timeS: 0,                 // simulated flight time
    phase: 'title',           // title | flying | board | paused | over
    score: 0,
    rescued: 0,               // delivered rescues
    stars: 0,                 // of 15
    fuelPct: 100,
    airframePct: 100,
    rotorPct: 100,
    winchM: 0, winchMaxM: 30,
    floodRemainingS: FLOOD_TOTAL_S,
    waterM: 0,                // water height above street level
    ferryGoesUnderInS: null, // computed
    // hover check (live numbers)
    hover: { offsetM: 99, heightM: 0, speedKt: 0, clean: false, cableM: 0 },
    // graded hospital landing (8 rails: glidepath, flare, zone, descent, alignment, speed, hover, winch)
    landing: { grade: null, onRails: 0, glidepathDeg: 0, flareFt: 0, zoneM: 0, descentFpm: 0 },
    // damage as handling: rotor-wash drift the pilot compensates for
    damage: { driftLeft: false, event: null },
    // decisions
    decision: { active: false, kind: null, countdownS: 0, answered: null },
    decision2: { active: false, kind: null },
    refit: null,              // WIDE SEARCHLIGHT | EXTRA FUEL TANKS | HEAVY HOIST
    // campaign
    sites: SITES.map((d, i) => ({ ...d, status: i === 0 ? 'now' : 'queued', found: false, aboard: false, delivered: false, cleanHover: false, stars: 0 })),
    currentSite: 0,
    // logs
    recorder: [],             // flight recorder events (time-stamped)
    incidents: [],            // incident log
    radio: [],                // MARA radio log
    // flight (filled by flight.js)
    heli: { pos: [HOSPITAL.pos[0], HOSPITAL.roofM + 2, HOSPITAL.pos[2]], vel: [0, 0, 0], headingDeg: 90, pitchDeg: 0, rollDeg: 0, speedKt: 0, altM: HOSPITAL.roofM + 2 },
    camMode: 'chase',
    paused: false,
    over: false,
    overReason: '',
  };
  return s;
}

export function fmtClock(totalS) {
  const t = Math.max(0, Math.round(totalS));
  return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0');
}
export function fmtNum(n) { return n.toLocaleString('en-US'); }

export function addScore(s, n, reason) {
  s.score += n;
  s.recorder.push({ t: s.timeS, kind: 'score', text: `+${fmtNum(n)} ${reason} — SCORE ${fmtNum(s.score)}` });
}
export function addStars(s, n, reason) {
  s.stars += n;
  s.recorder.push({ t: s.timeS, kind: 'star', text: `STAR +${n} ${reason} — STARS ${s.stars}/15` });
}
export function logIncident(s, text) {
  s.incidents.push({ t: s.timeS, text });
  s.recorder.push({ t: s.timeS, kind: 'incident', text });
}
export function radio(s, who, text) {
  s.radio.push({ t: s.timeS, who, text });
  s.recorder.push({ t: s.timeS, kind: 'radio', text: `${who}: “${text}”` });
}
export function record(s, text) {
  s.recorder.push({ t: s.timeS, kind: 'note', text });
}

// Derived numbers — always computed, never hand-typed, so the HUD and the
// record agree by construction.
export function derive(s) {
  s.waterM = s.timeS * FLOOD_RISE_M_PER_S;
  s.floodRemainingS = FLOOD_TOTAL_S - s.timeS;
  const ferry = s.sites.find((x) => x.id === 'ferry');
  s.ferryGoesUnderInS = Math.max(0, (ferry.roofM - s.waterM) / FLOOD_RISE_M_PER_S);
  return s;
}

export function snapshotRecord(s) {
  derive(s);
  return {
    title: 'NIGHT MEDEVAC — v15 rebuild',
    score: s.score,
    rescued: s.rescued,
    stars: s.stars,
    flight_s: Math.round(s.timeS),
    flight_clock: fmtClock(s.timeS),
    fuel_pct: Math.round(s.fuelPct * 10) / 10,
    airframe_pct: s.airframePct,
    rotor_pct: s.rotorPct,
    winch_m: Math.round(s.winchM * 10) / 10,
    flood_remaining_s: Math.round(s.floodRemainingS),
    flood_clock: fmtClock(s.floodRemainingS),
    water_m: Math.round(s.waterM * 10) / 10,
    ferry_goes_under_in_s: Math.round(s.ferryGoesUnderInS),
    ferry_goes_under_clock: fmtClock(s.ferryGoesUnderInS),
    hover: { pad_offset_m: Math.round(s.hover.offsetM * 10) / 10, height_m: Math.round(s.hover.heightM * 10) / 10, speed_kt: Math.round(s.hover.speedKt * 10) / 10, cable_m: Math.round(s.hover.cableM * 10) / 10, clean: s.hover.clean },
    landing: { grade: s.landing.grade, on_rails: s.landing.onRails, glidepath_deg: s.landing.glidepathDeg, flare_ft: s.landing.flareFt, zone_m: s.landing.zoneM, descent_fpm: s.landing.descentFpm },
    sites: s.sites.map((x) => ({ id: x.id, name: x.name, job: x.job, status: x.status, found: x.found, aboard: x.aboard, delivered: x.delivered, clean_hover: x.cleanHover, stars: x.stars })),
    refit: s.refit,
    decision: s.decision,
    damage: s.damage,
    recorder: s.recorder,
    incidents: s.incidents,
    radio: s.radio,
  };
}
