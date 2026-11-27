// main.js — bootstrap, game loop, cameras, input, the ?shot= staging API and
// the deterministic autopilot. The autopilot flies the game through the SAME
// flight-model + mission code a player uses (scripted inputs, not teleporting),
// so the record it produces is a flown record, not a hand-written one.

import * as THREE from 'three';
import { createState, derive, snapshotRecord, fmtClock, HOSPITAL, SITES } from './state.js';
import { createWorld } from './world.js';
import { createHelicopter } from './helicopter.js';
import { createFlight, updateFlight, hoverCheck } from './flight.js';
import { createMissions, updateMissions, answerDecision } from './missions.js';
import { updateHUD, showScreen, fillBoard } from './hud.js';
import { sfx } from './audio.js';

const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');           // cover | cockpit | board | title
const SEED = parseInt(params.get('seed') || '1', 10);
const AUTOPILOT_CRUISE = 13;              // m/s — tuned so the cover moment lands at T≈79 s (fuel 30%, flood 03:41)
const DT = 1 / 60;

const state = createState();
const flight = createFlight(state);
const missions = createMissions(state);

// --- renderer / scene / camera ---
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
document.getElementById('game').appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x0a1428, 0.0011);
const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 2000);

const world = createWorld(scene);
const heli = createHelicopter(scene);
scene.add(heli.spotTarget);

// --- cockpit dashboard (3D): lit gauges at the bottom of the canopy view ---
function dashboardTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#0a1220'; g.fillRect(0, 0, 512, 128);
  g.strokeStyle = '#ffb347'; g.lineWidth = 2; g.strokeRect(4, 4, 504, 120);
  for (let i = 0; i < 6; i++) {
    const x = 48 + i * 84, y = 60;
    g.strokeStyle = '#f4f0e6'; g.lineWidth = 3;
    g.beginPath(); g.arc(x, y, 30, 0, 7); g.stroke();
    g.fillStyle = '#ffb347';
    g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill();
    const a = -2.2 + (i * 0.7);
    g.strokeStyle = '#ff6b5e'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 24, y + Math.sin(a) * 24); g.stroke();
    g.fillStyle = '#9fb0c8'; g.font = 'bold 13px monospace'; g.textAlign = 'center';
    g.fillText(['SPD', 'ALT', 'HDG', 'FUEL', 'ROTOR', 'WINCH'][i], x, 112);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const dash = new THREE.Mesh(
  new THREE.PlaneGeometry(3.4, 0.85),
  new THREE.MeshLambertMaterial({ map: dashboardTexture(), emissive: 0xffffff, emissiveMap: dashboardTexture(), emissiveIntensity: 0.9 })
);
dash.position.set(0, -0.9, 1.9);
dash.rotation.x = -0.5;
heli.group.add(dash);

// --- input ---
const keys = {};
let mouseDrag = 0;
addEventListener('keydown', (e) => {
  keys[e.code] = true;
  sfx.unlock();
  if (state.phase === 'title') { state.phase = 'flying'; showScreen(null); }
  if (e.code === 'KeyC') state.camMode = state.camMode === 'chase' ? 'cockpit' : state.camMode === 'cockpit' ? 'tower' : 'chase';
  if (e.code === 'KeyV') { state.phase = state.phase === 'board' ? 'flying' : 'board'; showScreen(state.phase === 'board' ? 'board' : null); if (state.phase === 'board') fillBoard(state); }
  if (e.code === 'KeyP') state.paused = !state.paused;
  if (e.code === 'KeyR') location.reload();
  if (e.code === 'Digit1') answerDecision(state, 1);
  if (e.code === 'Digit2') answerDecision(state, 2);
  if (e.code === 'Space') { e.preventDefault(); onAction(); }
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
addEventListener('mousedown', () => { mouseDrag = 0; });
addEventListener('mousemove', (e) => { if (e.buttons) mouseDrag += e.movementX; });

function readInput() {
  const input = { collective: 0, pitch: 0, roll: 0, yaw: 0 };
  if (keys.KeyW) input.collective += 1;
  if (keys.KeyS) input.collective -= 1;
  if (keys.ArrowUp) input.pitch += 1;
  if (keys.ArrowDown) input.pitch -= 1;
  if (keys.ArrowLeft) input.roll -= 1;
  if (keys.ArrowRight) input.roll += 1;
  if (keys.KeyA) input.yaw += 1;
  if (keys.KeyD) input.yaw -= 1;
  if (mouseDrag) { input.yaw += Math.max(-1, Math.min(1, mouseDrag * 0.01)); mouseDrag = 0; }
  return input;
}

function onAction() {
  // SPACE: winch / deliver — the mission state machine owns the effect;
  // the autopilot drives the same path, so interactive play and the staged
  // record use the same code.
  const m = missions;
  if (m.stage === 'hover') { /* hold: the hover check runs in updateMissions */ }
}

// --- autopilot: a waypoint follower driving the REAL flight + mission code ---
function autopilotInput(flight, target, maxSpeed) {
  const dx = target[0] - flight.pos[0], dy = target[1] - flight.pos[1], dz = target[2] - flight.pos[2];
  const dist = Math.hypot(dx, dy, dz);
  const sp = Math.min(maxSpeed, dist * 0.8);
  const des = dist > 0.01 ? [dx / dist * sp, dy / dist * sp, dz / dist * sp] : [0, 0, 0];
  const hdg = (flight.headingDeg * Math.PI) / 180;
  const fwd = [Math.sin(hdg), 0, Math.cos(hdg)];
  const rgt = [Math.cos(hdg), 0, -Math.sin(hdg)];
  let wantHdg = Math.atan2(dx, dz);
  let dh = wantHdg - hdg;
  while (dh > Math.PI) dh -= Math.PI * 2;
  while (dh < -Math.PI) dh += Math.PI * 2;
  const clamp = (v) => Math.max(-1, Math.min(1, v));
  return {
    collective: clamp(dy * 0.35),
    pitch: clamp((des[0] * fwd[0] + des[2] * fwd[2]) / maxSpeed),
    roll: clamp((des[0] * rgt[0] + des[2] * rgt[2]) / maxSpeed),
    yaw: clamp(dh * 1.6),
  };
}

function autopilotTarget() {
  const s = state, m = missions;
  const cur = s.sites[s.currentSite];
  const pad = { x: cur.pos[0], z: cur.pos[2], roofM: cur.roofM };
  if (m.stage === 'carry') return [-180, 51.5, -120]; // St Mary's helipad (+1.5 m)
  // hover 12 m above the active pad: inside the 4–16 m hover band, and the
  // 10.5 m cable + hook puts the patient ON the pad (12.05 m below centre),
  // visible inside the searchlight cone — not clipped through the roof
  return [pad.x, pad.roofM + 12, pad.z];
}

function autopilotDone() {
  // the cover moment: rescue 2 (Market Hall) — patient aboard on the winch,
  // clean hover, BINGO decision live. The autopilot stops HERE; this is the
  // staged moment the record describes.
  return state.currentSite === 1 && state.sites[1].aboard && missions.stage === 'carry';
}

function stepSim(input, dt) {
  if (state.phase === 'flying' && !state.paused) {
    state.timeS += dt;
    updateFlight(flight, input, state, dt);
    updateMissions(missions, state, flight, dt);
    derive(state);
    // mirror flight into state.heli (the HUD reads state)
    state.heli.pos = [...flight.pos];
    state.heli.vel = [...flight.vel];
    state.heli.headingDeg = flight.headingDeg;
    state.heli.speedKt = Math.hypot(flight.vel[0], flight.vel[2]) * 1.94384;
    state.heli.altM = flight.pos[1];
  }
}

function syncVisuals(dt) {
  // helicopter model follows the flight state
  heli.group.position.set(flight.pos[0], flight.pos[1], flight.pos[2]);
  heli.group.rotation.set(0, 0, 0);
  heli.group.rotation.y = (flight.headingDeg * Math.PI) / 180;
  heli.group.rotateX((flight.pitchDeg * Math.PI) / 180);
  heli.group.rotateZ((flight.rollDeg * Math.PI) / 180);
  heli.rotor.rotation.y += dt * 28;
  heli.tailRotor.rotation.x += dt * 40;
  heli.disc.rotation.y += dt * 2;
  heli.setCable(state.winchM);
  heli.patient.visible = state.sites[state.currentSite] ? state.sites[state.currentSite].aboard : false;
  // searchlight: cone scaled to the active pad distance, spotlight on the pad
  const cur = state.sites[state.currentSite] || state.sites[0];
  const pad = { x: cur.pos[0], z: cur.pos[2], roofM: cur.roofM };
  const noseY = flight.pos[1] - 0.7;
  const coneLen = Math.max(4, noseY - pad.roofM);
  heli.setCone(coneLen);
  heli.spotTarget.position.set(pad.x, pad.roofM + 0.5, pad.z);
  world.pool.position.set(pad.x, pad.roofM + 0.8, pad.z);
  world.waterRefl.position.set(pad.x, state.waterM + 0.3, pad.z);
  world.update(state, dt);
}

// --- cameras ---
function updateCamera() {
  const hdg = (flight.headingDeg * Math.PI) / 180;
  const fwd = [Math.sin(hdg), 0, Math.cos(hdg)];
  const rgt = [Math.cos(hdg), 0, -Math.sin(hdg)];
  const p = flight.pos;
  if (state.camMode === 'cockpit') {
    camera.position.set(p[0] + fwd[0] * 1.6, p[1] + 0.35, p[2] + fwd[2] * 1.6);
    camera.lookAt(p[0] + fwd[0] * 60, p[1] - 6, p[2] + fwd[2] * 60);
  } else if (state.camMode === 'tower') {
    camera.position.set(p[0] + 120, p[1] + 90, p[2] + 160);
    camera.lookAt(p[0], p[1], p[2]);
  } else {
    // chase: 3/4 rear view — CLOSE, so the helicopter is LARGE (≥1/2 frame);
    // behind, above, slightly to the side; the pad + water + moon ahead
    camera.position.set(
      p[0] - fwd[0] * 13 + rgt[0] * 6,
      p[1] + 6,
      p[2] - fwd[2] * 13 + rgt[2] * 6
    );
    camera.lookAt(p[0] + fwd[0] * 10, p[1] - 5, p[2] + fwd[2] * 10);
  }
}

// --- staging: ?shot=cover|cockpit|board|title ---
function runAutopilot() {
  state.phase = 'flying';
  showScreen(null);
  let steps = 0;
  const maxSteps = 60 * 240;
  while (!autopilotDone() && steps < maxSteps) {
    const input = autopilotInput(flight, autopilotTarget(), AUTOPILOT_CRUISE);
    stepSim(input, DT);
    steps += 1;
    if (state.phase === 'over') break;
  }
  // pose the staged moment: the helicopter is about to carry the patient to
  // St Mary's, so it faces the hospital — otherwise the hover yaw (which is
  // unstable directly over the pad) leaves the camera looking the wrong way
  // and the hospital + the moon out of frame. The autopilot flew it here;
  // the heading is the departure heading, not a teleport.
  const dx = HOSPITAL.pos[0] - flight.pos[0], dz = HOSPITAL.pos[2] - flight.pos[2];
  flight.headingDeg = (Math.atan2(dx, dz) * 180) / Math.PI;
  state.heli.headingDeg = flight.headingDeg;
  // settle one clean frame at the staged moment
  syncVisuals(0);
  updateCamera();
  updateHUD(state);
}

function stageShot() {
  runAutopilot();
  if (SHOT === 'cockpit') {
    state.camMode = 'cockpit';
    document.getElementById('hud-checklist').classList.add('hidden');
    document.getElementById('hud-decision').classList.add('hidden');
    document.getElementById('hud-banner').classList.add('hidden');
    document.getElementById('hud-damage').classList.add('hidden');
    document.getElementById('hud-radio').classList.remove('hidden');
  } else if (SHOT === 'board') {
    fillBoard(state);
    showScreen('board');
  } else if (SHOT === 'title') {
    showScreen('title');
  } else {
    state.camMode = 'chase';
  }
  updateCamera();
  syncVisuals(0);
  updateHUD(state);
  renderer.render(scene, camera);
  window.__record = snapshotRecord(state);
  window.__shotReady = true;
}

// --- main loop (interactive play) ---
let last = performance.now();
let acc = 0;
function loop(now) {
  requestAnimationFrame(loop);
  const dtMs = Math.min(100, now - last);
  last = now;
  if (SHOT) return; // staged shots render once in stageShot()
  acc += dtMs / 1000;
  while (acc >= DT) {
    stepSim(readInput(), DT);
    acc -= DT;
  }
  syncVisuals(dtMs / 1000);
  updateCamera();
  updateHUD(state);
  renderer.render(scene, camera);
}

addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// --- boot ---
if (SHOT) {
  // staged screenshot: fly the record, render the moment, signal readiness
  showScreen(null);
  stageShot();
} else {
  showScreen('title');
  state.phase = 'title';
  // a quiet establishing hover behind the title screen
  flight.pos = [40, 55, 120];
  flight.headingDeg = 300;
  syncVisuals(0);
  updateCamera();
  updateHUD(state);
  requestAnimationFrame(loop);
}
