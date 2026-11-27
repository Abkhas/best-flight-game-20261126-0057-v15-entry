// world.js — the flooded city at night, built to read BRIGHT at contact-sheet size.
// The recipe (research §b): raised ambient floor (deep-blue sky + twilight band),
// one hard key (the searchlight cone), the flood as a BRIGHT reflective surface
// (moonlight shimmer + city reflections), lit windows big/warm/varied, and the
// helicopter as a silhouette against the bright water. Night stays night —
// mostly dark, with a FEW things genuinely bright.

import * as THREE from 'three';
import { SITES, HOSPITAL } from './state.js';

function mulberry(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// --- canvas texture helpers (deterministic, seeded) ---
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Lit windows: BIG warm rectangles, varied per building — never a dot grid.
function windowTexture(seed, litRatio, brightFloor) {
  const rnd = mulberry(seed);
  return canvasTex(128, 256, (g, w, h) => {
    g.fillStyle = '#05080f'; g.fillRect(0, 0, w, h);
    const cols = 5, rows = 9, cw = w / cols, rh = h / rows;
    for (let r = 0; r < rows; r++) {
      const floorLit = brightFloor === r || rnd() < litRatio;
      for (let c = 0; c < cols; c++) {
        const lit = floorLit && rnd() < 0.85;
        if (!lit) continue;
        const warm = rnd();
        g.fillStyle = warm < 0.6 ? '#ffb347' : warm < 0.85 ? '#ffcf7d' : '#ffe9b0';
        g.globalAlpha = 0.75 + rnd() * 0.25;
        g.fillRect(c * cw + 4, r * rh + 5, cw - 8, rh - 10);
      }
    }
    g.globalAlpha = 1;
  });
}

// The flood as a BRIGHT reflective surface: a moonlight shimmer path (broken
// highlights, fragmented/undulated) running toward the moon, warm city-light
// streaks, and a dark blue base that still reads as water, not black.
function waterTexture() {
  const rnd = mulberry(77);
  return canvasTex(512, 512, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#174a75'); grad.addColorStop(0.55, '#1d5a8a'); grad.addColorStop(1, '#123a5e');
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    // warm city-light reflections: vertical streaks
    for (let i = 0; i < 46; i++) {
      const x = rnd() * w, y = rnd() * h, len = 20 + rnd() * 90;
      g.strokeStyle = rnd() < 0.7 ? 'rgba(255,179,71,0.55)' : 'rgba(255,207,125,0.4)';
      g.lineWidth = 2 + rnd() * 3;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 6, y + len); g.stroke();
    }
    // moonlight shimmer path: broken highlights, denser toward the centre band
    for (let i = 0; i < 420; i++) {
      const u = (rnd() + rnd() + rnd()) / 3; // centred
      const x = w * 0.5 + (u - 0.5) * w * 0.62;
      const y = rnd() * h;
      const s = 2 + rnd() * 9;
      g.fillStyle = rnd() < 0.6 ? 'rgba(255,246,216,0.9)' : 'rgba(190,220,255,0.75)';
      g.fillRect(x - s / 2, y - 1, s, 2 + rnd() * 2);
    }
    // a few broad bright patches so the water reads bright even far from the path
    for (let i = 0; i < 26; i++) {
      const x = rnd() * w, y = rnd() * h, r = 8 + rnd() * 26;
      const rg = g.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, 'rgba(140,190,255,0.28)'); rg.addColorStop(1, 'rgba(140,190,255,0)');
      g.fillStyle = rg; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
  });
}

function sparkleTexture() {
  const rnd = mulberry(31);
  return canvasTex(256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      const x = rnd() * w, y = rnd() * h, r = 0.8 + rnd() * 2.2;
      g.fillStyle = rnd() < 0.7 ? 'rgba(255,246,216,0.95)' : 'rgba(255,179,71,0.9)';
      g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
  });
}

function helipadTexture() {
  return canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#10151f'; g.beginPath(); g.arc(64, 64, 62, 0, 7); g.fill();
    g.strokeStyle = '#e8e2d2'; g.lineWidth = 5; g.beginPath(); g.arc(64, 64, 56, 0, 7); g.stroke();
    g.fillStyle = '#f4f0e6';
    g.fillRect(44, 34, 10, 60); g.fillRect(74, 34, 10, 60); g.fillRect(44, 59, 40, 10);
  });
}

function glowTexture() {
  return canvasTex(128, 128, (g, w, h) => {
    const rg = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    rg.addColorStop(0, 'rgba(255,246,216,1)'); rg.addColorStop(0.35, 'rgba(255,220,150,0.45)'); rg.addColorStop(1, 'rgba(255,220,150,0)');
    g.fillStyle = rg; g.fillRect(0, 0, w, h);
  });
}

export function createWorld(scene) {
  const world = { pads: {}, updateFns: [] };

  // --- lights: a raised ambient floor, never pure black ---
  scene.add(new THREE.AmbientLight(0x2a3d5e, 0.85));
  const hemi = new THREE.HemisphereLight(0x1c2f55, 0x0a0f1e, 0.9);
  scene.add(hemi);
  const moonLight = new THREE.DirectionalLight(0xbfd4ff, 1.1);
  moonLight.position.set(-300, 140, -250);
  scene.add(moonLight);
  const cityGlow = new THREE.DirectionalLight(0xffb347, 0.35);
  cityGlow.position.set(0, 200, 200);
  scene.add(cityGlow);

  // --- sky: deep navy at zenith fading to a warm amber/teal twilight band ---
  const skyGeo = new THREE.SphereGeometry(900, 24, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {},
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `varying vec3 vP;
      void main(){
        float h = normalize(vP).y;
        vec3 zen = vec3(0.023,0.047,0.11);
        vec3 mid = vec3(0.07,0.13,0.24);
        vec3 hor = vec3(0.55,0.32,0.13);
        vec3 c = h > 0.25 ? mix(mid, zen, smoothstep(0.25, 0.9, h)) : mix(hor, mid, smoothstep(-0.02, 0.25, h));
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  scene.add(new THREE.Mesh(skyGeo, skyMat));

  // --- moon: a bright disc low over the water, with a glow ---
  const moonTex = glowTexture();
  const moon = new THREE.Mesh(new THREE.CircleGeometry(16, 32), new THREE.MeshBasicMaterial({ color: 0xfff6d8, fog: false }));
  // placed on the cover camera's look axis (toward St Mary's, 233°) so the
  // disc sits in the clear sky between the top HUD panels, not behind one
  moon.position.set(-300, 90, -250);
  moon.lookAt(0, 90, 0);
  scene.add(moon);
  const moonGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonTex, color: 0xfff2c0, transparent: true, opacity: 0.85, depthWrite: false, fog: false }));
  moonGlow.position.copy(moon.position);
  moonGlow.scale.set(120, 120, 1);
  scene.add(moonGlow);
  world.moonPos = moon.position.clone();

  // --- the flood: a BRIGHT reflective surface filling the lower third ---
  const waterTex = waterTexture();
  waterTex.wrapS = waterTex.wrapT = THREE.RepeatWrapping;
  waterTex.repeat.set(3, 3);
  const waterMat = new THREE.MeshLambertMaterial({ map: waterTex, emissive: 0x9fc4e8, emissiveMap: waterTex, emissiveIntensity: 1.05 });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200), waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0;
  scene.add(water);
  world.water = water;
  // animated sparkle layer (bright dots drifting on the water)
  const sparkTex = sparkleTexture();
  sparkTex.wrapS = sparkTex.wrapT = THREE.RepeatWrapping;
  sparkTex.repeat.set(6, 6);
  const spark = new THREE.Mesh(
    new THREE.PlaneGeometry(1200, 1200),
    new THREE.MeshBasicMaterial({ map: sparkTex, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  spark.rotation.x = -Math.PI / 2;
  spark.position.y = 0.15;
  scene.add(spark);
  world.spark = spark; world.sparkTex = sparkTex;
  // searchlight reflection on the water (follows the pool)
  const refl = new THREE.Mesh(new THREE.CircleGeometry(14, 24),
    new THREE.MeshBasicMaterial({ map: moonTex, color: 0xfff6d8, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
  refl.rotation.x = -Math.PI / 2;
  refl.position.y = 0.3;
  scene.add(refl);
  world.waterRefl = refl;

  // --- city: dark navy towers with BIG, WARM, VARIED lit windows ---
  const winTexs = [
    windowTexture(11, 0.7, 3),
    windowTexture(23, 0.4, -1),
    windowTexture(37, 0.2, 6),
    windowTexture(51, 0.12, -1),
  ];
  const cityGroup = new THREE.Group();
  scene.add(cityGroup);
  const rnd = mulberry(99);
  const occupied = new Set(SITES.map((s) => s.pos.join(',')));
  occupied.add(HOSPITAL.pos.join(','));
  function buildingAt(x, z, w, d, h, tex, bright) {
    const mat = new THREE.MeshLambertMaterial({ color: 0x0d1526, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: bright ? 1.5 : 1.0 });
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    b.position.set(x, h / 2, z);
    cityGroup.add(b);
    // dark roof cap so the roofline reads
    const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.6, d + 0.6), new THREE.MeshLambertMaterial({ color: 0x060a16 }));
    cap.position.set(x, h + 0.3, z);
    cityGroup.add(cap);
    return b;
  }
  // the five rescue sites + the hospital (real buildings, exact roof heights)
  for (const s of SITES) {
    const isFerry = s.id === 'ferry';
    buildingAt(s.pos[0], s.pos[2], isFerry ? 34 : 30, isFerry ? 26 : 30, s.roofM, winTexs[s.id === 'riverside' ? 0 : s.id === 'market' ? 1 : 2], s.id === 'riverside');
  }
  buildingAt(HOSPITAL.pos[0], HOSPITAL.pos[2], 40, 34, HOSPITAL.roofM, winTexs[0], true);
  // background towers (varied heights, varied light)
  for (let i = 0; i < 42; i++) {
    const x = -320 + rnd() * 640, z = -320 + rnd() * 640;
    if (Math.abs(x) < 60 && Math.abs(z) < 60) continue;
    let near = false;
    for (const s of SITES) if (Math.hypot(x - s.pos[0], z - s.pos[2]) < 42) near = true;
    if (Math.hypot(x - HOSPITAL.pos[0], z - HOSPITAL.pos[2]) < 48) near = true;
    if (near) continue;
    const h = 14 + rnd() * 48;
    buildingAt(x, z, 16 + rnd() * 18, 16 + rnd() * 18, h, winTexs[Math.floor(rnd() * 4)], false);
  }

  // --- hospital: the brightest building — lit cross + lit helipad ---
  const crossMat = new THREE.MeshBasicMaterial({ color: 0xff3b30 });
  const crossV = new THREE.Mesh(new THREE.BoxGeometry(2.2, 9, 0.8), crossMat);
  crossV.position.set(HOSPITAL.pos[0], HOSPITAL.roofM - 8, HOSPITAL.pos[2] + 17.4);
  scene.add(crossV);
  const crossH = new THREE.Mesh(new THREE.BoxGeometry(7, 2.2, 0.8), crossMat);
  crossH.position.set(HOSPITAL.pos[0], HOSPITAL.roofM - 8, HOSPITAL.pos[2] + 17.4);
  scene.add(crossH);
  const crossGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonTex, color: 0xff6b5e, transparent: true, opacity: 0.55, depthWrite: false }));
  crossGlow.position.copy(crossV.position);
  crossGlow.scale.set(26, 26, 1);
  scene.add(crossGlow);

  // --- helipads on the 5 sites + the hospital ---
  const padTex = helipadTexture();
  function helipad(x, z, roofM, name) {
    const pad = new THREE.Mesh(new THREE.CircleGeometry(9, 28),
      new THREE.MeshLambertMaterial({ map: padTex, emissive: 0xffffff, emissiveMap: padTex, emissiveIntensity: 0.7 }));
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(x, roofM + 0.65, z);
    scene.add(pad);
    // edge lights
    const edgeMat = new THREE.MeshBasicMaterial({ color: 0x7dff9a });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 8), edgeMat);
      dot.position.set(x + Math.cos(a) * 9.5, roofM + 0.9, z + Math.sin(a) * 9.5);
      scene.add(dot);
    }
    world.pads[name] = { x, z, roofM };
    return pad;
  }
  for (const s of SITES) helipad(s.pos[0], s.pos[2], s.roofM, s.id);
  helipad(HOSPITAL.pos[0], HOSPITAL.pos[2], HOSPITAL.roofM, 'hospital');

  // --- drowning streetlights: glowing orbs at the waterline ---
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xffc46b });
  const lampGlowMat = new THREE.SpriteMaterial({ map: moonTex, color: 0xffb347, transparent: true, opacity: 0.5, depthWrite: false });
  world.lamps = [];
  for (let i = 0; i < 26; i++) {
    const x = -280 + rnd() * 560, z = -280 + rnd() * 560;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 8.4, 6), new THREE.MeshLambertMaterial({ color: 0x1a2436 }));
    pole.position.set(x, 4.2, z);
    scene.add(pole);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 10), lampMat);
    orb.position.set(x, 8.3, z);
    scene.add(orb);
    const glow = new THREE.Sprite(lampGlowMat);
    glow.position.set(x, 8.3, z);
    glow.scale.set(7, 7, 1);
    scene.add(glow);
    world.lamps.push({ orb, glow });
  }

  // --- searchlight cone + pool (attached to the helicopter by helicopter.js) ---
  // The pool on the active pad and its water reflection are updated per frame.
  const pool = new THREE.Mesh(new THREE.CircleGeometry(11, 28),
    new THREE.MeshBasicMaterial({ map: moonTex, color: 0xfff6d8, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(60, SITES[1].roofM + 0.8, 60);
  scene.add(pool);
  world.pool = pool;

  world.update = function (state, dt) {
    const wl = state.waterM;
    water.position.y = wl;
    spark.position.y = wl + 0.15;
    refl.position.y = wl + 0.3;
    world.sparkTex.offset.x += dt * 0.008;
    world.sparkTex.offset.y += dt * 0.005;
    // lamps sink with the flood (their glow stays at the waterline)
    for (const l of world.lamps) {
      l.orb.position.y = Math.max(8.3, wl + 0.4);
      l.glow.position.y = Math.max(8.3, wl + 0.4);
    }
  };
  return world;
}
