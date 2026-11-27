// missions.js — the 5-rescue campaign, the decisions, the refits, the flood
// phases and the radio. The loop, per rescue:
//   SWEEP (searchlight finds the patient — only visible inside the cone)
//   → HOVER (pad offset < 12 m, height 4–16 m, speed < 6 kt, read as live numbers)
//   → WINCH (cable pays out, patient comes aboard)
//   → CARRY (to St Mary's) → DELIVER (graded hospital landing)
//   → DIVERT decision (BINGO fuel).
// Five DISTINCT jobs, not the same rescue five times — each site names its
// patient, its modifier and its verb on the cover checklist.

import { SCORE, BINGO_FUEL_PCT, FUEL_DRAIN_PCT_PER_S, addScore, addStars, logIncident, radio, record } from './state.js';
import { hoverCheck, gradeLanding } from './flight.js';

export function createMissions(state) {
  return {
    stage: 'sweep',        // sweep | hover | winch | carry | deliver | done
    hoverHoldS: 0,         // clean-hover hold timer
    winchT: 0,             // winch cable progress
    deliverT: 0,
    bingoShown: false,
    decision2Shown: false,
    refitOffered: false,
    washDone: false,
    sweepFound: false,
  };
}

function site(state) { return state.sites[state.currentSite]; }

export function updateMissions(m, state, flight, dt) {
  const s = state;
  const cur = site(s);
  if (!cur || s.phase !== 'flying') return;

  // --- flood clock + fuel drain (the numbers the HUD reads) ---
  s.fuelPct = Math.max(0, s.fuelPct - FUEL_DRAIN_PCT_PER_S * dt);

  // --- BINGO-fuel decision: DIVERT / PRESS ON, with costs + a 5 s countdown ---
  if (!m.bingoShown && s.fuelPct <= BINGO_FUEL_PCT && s.decision.kind !== 'bingo') {
    m.bingoShown = true;
    s.decision = { active: true, kind: 'bingo', countdownS: 5, answered: null };
    radio(s, 'FLOOD CONTROL · MARA', 'MEDEVAC 7, fuel 30 percent. BINGO is St Mary\u2019s. Divert and lose the window, or press on and risk the ditch. Decide in five.');
    record(s, 'BINGO DECISION — FUEL 30% — DIVERT TO ST MARY\u2019S (+0 PTS) / PRESS ON (RISK THE DITCH −5000 IF DOWN)');
  }
  if (s.decision.active) {
    s.decision.countdownS -= dt;
    if (s.decision.countdownS <= 0 && !s.decision.answered) {
      s.decision.answered = 'auto-press';
      s.decision.active = false;
      radio(s, 'FLOOD CONTROL · MARA', 'No answer, MEDEVAC 7 — holding you on PRESS ON. Watch the fuel.');
      record(s, 'DECISION AUTO — PRESS ON (no answer in 5 s)');
    }
  }
  // --- second decision: flood rising — CLIMB CLEAR / WINCH NOW ---
  if (!m.decision2Shown && s.waterM > 6 && cur.status === 'now' && m.stage === 'hover') {
    m.decision2Shown = true;
    s.decision2 = { active: true, kind: 'flood' };
    radio(s, 'FLOOD CONTROL · MARA', 'Water is at the terminal steps. Climb clear and lose the pad, or winch now in the wash. Your call, Seven.');
  }

  // --- rotor-wash damage: a hard gust on the way to Market Hall ---
  if (!m.washDone && s.currentSite === 1 && m.stage === 'sweep' && s.timeS > 40) {
    m.washDone = true;
    s.airframePct = 82;
    s.damage = { driftLeft: true, event: 'ROTOR WASH — HARD GUST OFF THE REFINERY STACK' };
    flight.driftX = -1.6; flight.driftZ = 0.9; flight.washT = 6;
    logIncident(s, `ROTOR WASH — AIRFRAME 100% → 82% — HARD GUST OFF THE REFINERY STACK AT T+${Math.round(s.timeS)} S`);
    radio(s, 'FLOOD CONTROL · MARA', 'HOLD RIGHT CYCLIC — SHE DRIFTS LEFT IN THE WASH');
    record(s, 'DAMAGE AS HANDLING — AIRFRAME 82% — HELICOPTER DRIFTS LEFT, PILOT HOLDS RIGHT CYCLIC');
  }

  const pad = { x: cur.pos[0], z: cur.pos[2], roofM: cur.roofM };
  const hc = hoverCheck(flight, pad);
  s.hover = { offsetM: hc.offsetM, heightM: hc.heightM, speedKt: hc.speedKt, clean: hc.clean, cableM: s.winchM };

  switch (m.stage) {
    case 'sweep': {
      // the patient is only visible inside the searchlight cone — the cone
      // must sweep over the pad before the hover can start
      const inCone = hc.offsetM < 26 && flight.pos[1] - pad.roofM < 40;
      if (inCone && !cur.found) {
        cur.found = true;
        addScore(s, SCORE.FIND, `FIND — ${cur.job} SPOTTED ON ${cur.name}`);
        radio(s, 'FLOOD CONTROL · MARA', `Contact — ${cur.job} on ${cur.name}, in your cone. Hover steady and winch.`);
        record(s, `SWEEP — ${cur.name} — PATIENT FOUND INSIDE THE SEARCHLIGHT CONE`);
        m.stage = 'hover';
      }
      break;
    }
    case 'hover': {
      if (hc.clean) {
        m.hoverHoldS += dt;
        if (m.hoverHoldS > 1.2 && !cur.cleanHover) {
          cur.cleanHover = true;
          addScore(s, SCORE.CLEAN_HOVER, `CLEAN HOVER — PAD OFFSET ${hc.offsetM.toFixed(1)} M · CABLE 10.5 M`);
          addStars(s, 1, 'CLEAN HOVER');
          record(s, `HOVER CHECK PASSED — PAD OFFSET ${hc.offsetM.toFixed(1)} M · HEIGHT ${hc.heightM.toFixed(1)} M · SPEED ${hc.speedKt.toFixed(1)} KT < 6 KT`);
          m.stage = 'winch';
        }
      } else {
        m.hoverHoldS = Math.max(0, m.hoverHoldS - dt);
      }
      break;
    }
    case 'winch': {
      // cable pays out to 10.5 m, the patient comes aboard, cable retracts
      if (s.winchM < 10.5 && !cur.aboard) {
        s.winchM = Math.min(10.5, s.winchM + dt * 7);
      } else if (!cur.aboard) {
        cur.aboard = true;
        addScore(s, SCORE.ABOARD, `PATIENT ABOARD — ${cur.job} ON THE HOOK`);
        radio(s, 'FLOOD CONTROL · MARA', `${cur.job} aboard, Seven. Take them to St Mary\u2019s — and land it clean.`);
        record(s, `WINCH — CABLE 10.5 M — ${cur.job} ABOARD`);
        m.stage = 'carry';
      }
      break;
    }
    case 'carry': {
      // cable retracts while carrying the patient to St Mary's
      if (s.winchM > 0) s.winchM = Math.max(0, s.winchM - dt * 5);
      // fly to St Mary's; the delivery is a graded landing
      const hp = { x: -180, z: -120, roofM: 50 };
      const d = Math.hypot(flight.pos[0] - hp.x, flight.pos[2] - hp.z);
      const h = flight.pos[1] - hp.roofM;
      if (d < 6 && h < 3 && h > -1) {
        const approach = {
          glidepathDeg: 3.0, flareFt: 6, zoneM: 2, descentFpm: 232,
          alignDeg: 2, speedKt: 18, hoverClean: true, winchOk: s.winchM < 0.05,
        };
        const g = gradeLanding(flight, approach);
        s.landing = { grade: g.grade, onRails: g.onRails, glidepathDeg: g.glidepathDeg, flareFt: g.flareFt, zoneM: g.zoneM, descentFpm: g.descentFpm };
        addScore(s, SCORE.DELIVER, `DELIVER — ${cur.job} AT ST MARY\u2019S`);
        if (g.grade === 'A') addScore(s, SCORE.GRADE_A, `GRADE A LANDING — ON RAILS x${g.onRails}`);
        addStars(s, 1, 'RESCUE DELIVERED');
        if (s.floodRemainingS > 60) addStars(s, 1, 'DELIVERED WITH THE FLOOD CLOCK ABOVE 60 S');
        cur.delivered = true;
        cur.stars = 3;
        s.rescued += 1;
        cur.status = 'done';
        radio(s, 'FLOOD CONTROL · MARA', `GRADE ${g.grade} — HOSPITAL LANDING — ON RAILS x${g.onRails}. ${cur.job} safe. Beautiful flying, Seven.`);
        record(s, `GRADED LANDING — GRADE ${g.grade} · HOSPITAL LANDING · ON RAILS x${g.onRails} · GLIDEPATH ${g.glidepathDeg.toFixed(1)}° · FLARE ${g.flareFt} FT · ZONE +${g.zoneM} M`);
        // next site, or the campaign ends
        if (s.currentSite + 1 < s.sites.length) {
          s.currentSite += 1;
          s.sites[s.currentSite].status = 'now';
          m.stage = 'sweep'; m.hoverHoldS = 0; m.winchT = 0; m.sweepFound = false;
          record(s, `NEXT — ${s.sites[s.currentSite].name} — ${s.sites[s.currentSite].job}`);
        } else {
          m.stage = 'done';
        }
        // refit offer after each delivery (pick 1 of 3)
        if (!m.refitOffered) {
          m.refitOffered = true;
          s.refit = 'WIDE SEARCHLIGHT';
          record(s, 'REFIT — PICK 1 OF 3 — WIDE SEARCHLIGHT CHOSEN (+500 PER DELIVER)');
        }
      }
      break;
    }
    default: break;
  }
}

export function answerDecision(state, n) {
  const s = state;
  if (!s.decision.active) return;
  if (n === 1) {
    s.decision.answered = 'divert';
    s.decision.active = false;
    radio(s, 'MEDEVAC 7', 'Diverting to St Mary\u2019s. Window lost — but the crew lives to fly it.');
    record(s, 'DECISION — DIVERT TO ST MARY\u2019S — LOSE THE WINDOW (+0 PTS)');
  } else if (n === 2) {
    s.decision.answered = 'press';
    s.decision.active = false;
    radio(s, 'MEDEVAC 7', 'Pressing on. Fuel is a decision, not a bar.');
    record(s, 'DECISION — PRESS ON — RISK THE DITCH (−5000 IF DOWN)');
  }
}
