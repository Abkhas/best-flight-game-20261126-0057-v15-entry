// hud.js — the HUD and the screens. The cover layout is EXACTLY the 5 elements
// + the gauge row from research §d; nothing overlaps, nothing stacks. The
// board and title screens carry the dense systems (the board) and the campaign
// (the title) — the cover stays sparse.

import { fmtClock, fmtNum, derive } from './state.js';

const $ = (id) => document.getElementById(id);

const CHECK = '\u2713', DOT = '\u25CF', CIRCLE = '\u25CB';

export function updateHUD(state) {
  derive(state);
  const s = state;
  const cur = s.sites[s.currentSite];

  // --- top-center: hard deadline clock + the next roof going under ---
  $('hud-clock').querySelector('.big').textContent = `FLOOD RISES IN ${fmtClock(s.floodRemainingS)}`;
  $('hud-clock').querySelector('.sub').textContent = `FERRY TERMINAL GOES UNDER IN ${fmtClock(s.ferryGoesUnderInS)}`;

  // --- top-left: rescue checklist — 5 DISTINCT jobs, with status ---
  const lines = s.sites.map((x) => {
    const mark = x.status === 'done' ? CHECK : x.status === 'now' ? DOT : CIRCLE;
    const tag = x.status === 'now' ? ' (NOW)' : x.status === 'done' ? '' : x.id === 'ferry' && s.sites[s.currentSite].id === 'market' ? ' (NEXT)' : '';
    return `<div>${mark} ${x.name} &mdash; ${x.job}${tag}</div>`;
  });
  $('hud-checklist').innerHTML = `<div class="head">RESCUE ${s.currentSite + 1} OF 5</div>` + lines.join('');

  // --- top-right: damage states, each with a consequence ---
  $('hud-damage').innerHTML =
    `<div class="head">AIRFRAME ${s.airframePct}% &mdash; HARD LANDING</div>` +
    `<div>ROTOR WASH &mdash; DRIFTS LEFT</div>` +
    `<div>WINCH ${s.winchM.toFixed(1)} M / 30 M</div>`;

  // --- right-center: ONE decision panel (two numbered options + costs) ---
  const dec = s.decision;
  if (dec.active) {
    $('hud-decision').classList.remove('hidden');
    $('hud-decision').innerHTML =
      `<div class="head">FUEL LOW ${Math.round(s.fuelPct)}%</div>` +
      `<div class="opt">1 DIVERT TO ST MARY&rsquo;S <span class="cost">&middot; LOSE THE WINDOW (+0 PTS)</span></div>` +
      `<div class="opt">2 PRESS ON <span class="cost">&middot; RISK THE DITCH (&minus;5000 IF DOWN)</span></div>` +
      `<div class="auto">AUTO &middot; DECIDE IN ${Math.max(0, Math.ceil(dec.countdownS))} S</div>`;
  } else {
    $('hud-decision').classList.add('hidden');
  }

  // --- bottom-center: graded feedback banner — the LARGEST text ---
  const b = $('hud-banner');
  if (s.landing.grade) {
    b.querySelector('.big').textContent = `GRADE ${s.landing.grade} · HOSPITAL LANDING · ON RAILS x${s.landing.onRails}`;
    b.querySelector('.sub').textContent = `GLIDEPATH ${s.landing.glidepathDeg.toFixed(1)}° · FLARE ${s.landing.flareFt} FT · ZONE +${s.landing.zoneM} M · DESCENT ${s.landing.descentFpm} FPM`;
  } else {
    b.querySelector('.big').textContent = `CLEAN HOVER · PAD OFFSET ${s.hover.offsetM.toFixed(1)} M · CABLE ${s.hover.cableM.toFixed(1)} M`;
    b.querySelector('.sub').textContent = `HOVER CHECK PASSED · WINCH CLEAR · MARA: “HOLD RIGHT CYCLIC — SHE DRIFTS LEFT IN THE WASH”`;
  }

  // --- bottom row: 8 gauges, small, legible, one row ---
  $('g-spd').textContent = `${Math.round(s.heli.speedKt)} KT`;
  $('g-alt').textContent = `${Math.round(s.heli.altM)} M`;
  $('g-hdg').textContent = `${Math.round(((s.heli.headingDeg % 360) + 360) % 360)}°`;
  $('g-fuel').textContent = `${Math.round(s.fuelPct)}%`;
  $('g-fuel').classList.toggle('warn', s.fuelPct <= 30);
  $('g-rotor').textContent = `${s.rotorPct}%`;
  $('g-winch').textContent = `${s.winchM.toFixed(1)} M`;
  $('g-flood').textContent = `+${s.waterM.toFixed(1)} M`;
  $('g-score').textContent = fmtNum(s.score);

  // --- radio ticker (cockpit only) ---
  const r = $('hud-radio');
  if (s.radio.length) {
    const last = s.radio[s.radio.length - 1];
    r.innerHTML = `<span class="amber">${last.who}:</span> <span class="white">“${last.text}”</span>`;
  }
}

export function showScreen(name) {
  $('screen-title').classList.toggle('on', name === 'title');
  $('screen-board').classList.toggle('on', name === 'board');
  $('hud').classList.toggle('hidden', name === 'title' || name === 'board');
}

export function fillBoard(state) {
  derive(state);
  const s = state;
  $('board-summary').textContent =
    `RESCUED ${s.rescued}/5 · SCORE ${fmtNum(s.score)} · STARS ${s.stars}/15 · FLIGHT ${fmtClock(s.timeS)} · FUEL ${Math.round(s.fuelPct)}% · AIRFRAME ${s.airframePct}%`;
  $('board-sites').innerHTML = '<tr><th>SITE</th><th>JOB</th><th>ROOF</th><th>WATER</th><th>STATUS</th></tr>' +
    s.sites.map((x) => {
      const clear = Math.max(0, x.roofM - s.waterM).toFixed(1);
      const st = x.status === 'done' ? '✓ DONE' : x.status === 'now' ? '● NOW' : '○ QUEUED';
      return `<tr><td>${x.name}</td><td>${x.job}</td><td>${x.roofM} M</td><td>${clear} M CLEAR</td><td>${st}</td></tr>`;
    }).join('');
  const l = s.landing;
  $('board-landing').textContent = l.grade
    ? `GRADE ${l.grade} · HOSPITAL LANDING · ON RAILS x${l.onRails} · GLIDEPATH ${l.glidepathDeg.toFixed(1)}° · FLARE ${l.flareFt} FT · ZONE +${l.zoneM} M · DESCENT ${l.descentFpm} FPM`
    : 'NO LANDING GRADED YET — DELIVER A PATIENT TO ST MARY’S AND LAND IT CLEAN.';
  $('board-refits').textContent = `WIDE SEARCHLIGHT (chosen) · EXTRA FUEL TANKS · HEAVY HOIST (+500 per deliver) — REFIT: ${s.refit || 'NONE YET'}`;
  const fmt = (arr) => arr.map((e) => `[${fmtClock(e.t)}] ${e.text || (e.who + ': “' + e.text + '”')}`).join('\n');
  $('board-recorder').textContent = s.recorder.map((e) => `[${fmtClock(e.t)}] ${e.text}`).join('\n') || '—';
  $('board-incidents').textContent = s.incidents.map((e) => `[${fmtClock(e.t)}] ${e.text}`).join('\n') || 'NO INCIDENTS — CLEAN SO FAR.';
  $('board-radio').textContent = s.radio.map((e) => `[${fmtClock(e.t)}] ${e.who}: “${e.text}”`).join('\n') || '—';
  $('board-chart').textContent =
    s.sites.map((x) => `${x.name} — ROOF ${x.roofM} M — WATER +${s.waterM.toFixed(1)} M — ${Math.max(0, x.roofM - s.waterM).toFixed(1)} M CLEAR — ${x.status.toUpperCase()}`).join('\n') +
    `\nFLOOD RISES +${0.10} M/S — CLOCK ${fmtClock(s.floodRemainingS)} — FERRY TERMINAL GOES UNDER IN ${fmtClock(s.ferryGoesUnderInS)}`;
}
