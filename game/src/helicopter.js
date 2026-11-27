// helicopter.js — MEDEVAC 7, a rescue helicopter built from distinct parts.
// Reference: AW139 / H145 / S-92 — bulky cabin, tail boom, winch on the side,
// searchlight on the nose. Scaled, NEVER stretched: correct proportions, LARGE
// in frame, a dark silhouette with a moonlight/searchlight rim against the
// bright water below. A white helicopter against dark buildings reads as a
// flat slab; a dark body against bright water reads instantly.

import * as THREE from 'three';

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// "NIGHT MEDEVAC" livery: navy body, amber stripe, red cross, white lettering.
function liveryTexture() {
  return canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#101b31'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffb347'; g.fillRect(0, 178, w, 16);
    g.fillStyle = '#f4f0e6'; g.fillRect(0, 198, w, 4);
    // red cross
    g.fillStyle = '#ff3b30';
    g.fillRect(52, 44, 26, 76); g.fillRect(24, 72, 82, 26);
    // lettering
    g.fillStyle = '#f4f0e6';
    g.font = 'bold 44px "Courier New", monospace';
    g.fillText('NIGHT MEDEVAC', 130, 108);
    g.font = 'bold 24px "Courier New", monospace';
    g.fillStyle = '#ffb347';
    g.fillText('MEDEVAC 7  ·  FLOOD CONTROL', 130, 148);
    // cabin windows (dark glass with a warm reflection)
    g.fillStyle = '#0a1428';
    g.fillRect(330, 30, 70, 52); g.fillRect(410, 30, 70, 52);
    g.fillStyle = 'rgba(255,207,125,0.35)';
    g.fillRect(330, 30, 70, 14); g.fillRect(410, 30, 70, 14);
  });
}

function glowTexture() {
  return canvasTex(128, 128, (g, w, h) => {
    const rg = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    rg.addColorStop(0, 'rgba(255,246,216,1)'); rg.addColorStop(0.4, 'rgba(255,220,150,0.4)'); rg.addColorStop(1, 'rgba(255,220,150,0)');
    g.fillStyle = rg; g.fillRect(0, 0, w, h);
  });
}

export function createHelicopter(scene) {
  const heli = new THREE.Group();
  scene.add(heli);
  const glowTex = glowTexture();

  const navy = new THREE.MeshLambertMaterial({ color: 0x16233f });
  const darkGlass = new THREE.MeshLambertMaterial({ color: 0x0a1428, emissive: 0x1a2c4a, emissiveIntensity: 0.6 });
  const amber = new THREE.MeshLambertMaterial({ color: 0x8a5a1a, emissive: 0xffb347, emissiveIntensity: 0.5 });
  const steel = new THREE.MeshLambertMaterial({ color: 0x3a4a63 });

  // --- cabin: box with the livery texture on the sides ---
  const livTex = liveryTexture();
  const sideMat = new THREE.MeshLambertMaterial({ map: livTex, emissive: 0xffffff, emissiveMap: livTex, emissiveIntensity: 0.95 });
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.9, 4.6), [navy, navy, navy, navy, sideMat, sideMat]);
  cabin.position.set(0, 0, 0);
  heli.add(cabin);
  // belly (slightly wider, darker — the silhouette's lower edge)
  const belly = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.5, 4.2), new THREE.MeshLambertMaterial({ color: 0x0b1322 }));
  belly.position.set(0, -1.05, 0);
  heli.add(belly);
  // nose cockpit glass: a half-sphere, dark blue, glossy
  const nose = new THREE.Mesh(new THREE.SphereGeometry(1.15, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2), darkGlass);
  nose.rotation.x = Math.PI / 2;
  nose.scale.set(1, 1.6, 1);
  nose.position.set(0, 0.1, 2.3);
  heli.add(nose);
  // roof fairing + mast
  const fairing = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.5, 2.4), navy);
  fairing.position.set(0, 1.15, -0.2);
  heli.add(fairing);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.9, 10), steel);
  mast.position.set(0, 1.7, -0.2);
  heli.add(mast);

  // --- tail boom: tapered cylinder back + up, tail fin, tail rotor ---
  const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.75, 5.6, 10), navy);
  boom.rotation.x = Math.PI / 2 - 0.1;
  boom.position.set(0, 0.55, -5.0);
  heli.add(boom);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.9, 1.4), navy);
  fin.position.set(0, 1.3, -7.6);
  fin.rotation.x = -0.12;
  heli.add(fin);
  const stab = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, 0.9), navy);
  stab.position.set(0, 0.9, -6.9);
  heli.add(stab);
  // tail rotor (2 blades, spins)
  const tailRotor = new THREE.Group();
  tailRotor.position.set(-0.5, 0.9, -7.7);
  const trBladeMat = new THREE.MeshLambertMaterial({ color: 0x222f47 });
  for (const s of [-1, 1]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.5, 0.28), trBladeMat);
    b.position.y = s * 0.75;
    tailRotor.add(b);
  }
  heli.add(tailRotor);

  // --- main rotor: 4 blades + a translucent blur disc (the helicopter's signature) ---
  const rotor = new THREE.Group();
  rotor.position.set(0, 2.15, -0.2);
  const bladeMat = new THREE.MeshLambertMaterial({ color: 0x1c2a44 });
  for (let i = 0; i < 4; i++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 4.6), bladeMat);
    const holder = new THREE.Group();
    holder.rotation.y = (i / 4) * Math.PI * 2;
    blade.position.z = 2.5;
    holder.add(blade);
    rotor.add(holder);
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.3, 12), steel);
  rotor.add(hub);
  heli.add(rotor);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(4.9, 40),
    new THREE.MeshBasicMaterial({ color: 0x9fb8dd, transparent: true, opacity: 0.10, side: THREE.DoubleSide, depthWrite: false }));
  disc.rotation.x = -Math.PI / 2;
  disc.position.set(0, 2.18, -0.2);
  heli.add(disc);

  // --- skids ---
  const skidMat = steel;
  for (const s of [-1, 1]) {
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 4.4, 8), skidMat);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(s * 1.05, -1.55, 0.1);
    heli.add(tube);
    for (const z of [-1.2, 1.2]) {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.7, 8), skidMat);
      strut.position.set(s * 1.05, -1.25, z);
      heli.add(strut);
    }
  }

  // --- winch (right side): drum + cable + hook + patient ---
  const winchBox = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.6, 0.8), amber);
  winchBox.position.set(1.35, -0.5, 0.4);
  heli.add(winchBox);
  const cableMat = new THREE.MeshBasicMaterial({ color: 0xd8d2c2 });
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 6), cableMat);
  cable.position.set(1.35, -1.1, 0.4);
  heli.add(cable);
  const hook = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.3, 0.22), steel);
  hook.position.set(1.35, -1.7, 0.4);
  heli.add(hook);
  // patient on the hook (small figure, light suit — visible in the cone)
  const patient = new THREE.Group();
  const pBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.7, 4, 8), new THREE.MeshLambertMaterial({ color: 0xe8b34a, emissive: 0x8a5a1a, emissiveIntensity: 0.4 }));
  patient.add(pBody);
  const pHead = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 10), new THREE.MeshLambertMaterial({ color: 0xd8a070 }));
  pHead.position.y = 0.65;
  patient.add(pHead);
  patient.position.set(1.35, -2.2, 0.4);
  patient.visible = false;
  heli.add(patient);

  // --- searchlight on the nose: lens + spotlight + volumetric cone ---
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.5, 12), steel);
  lamp.rotation.x = Math.PI / 2;
  lamp.position.set(0, -0.7, 2.5);
  heli.add(lamp);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.3, 16), new THREE.MeshBasicMaterial({ color: 0xfff6d8 }));
  lens.position.set(0, -0.7, 2.76);
  heli.add(lens);
  const spot = new THREE.SpotLight(0xfff2c0, 900, 220, 0.32, 0.45, 1.2);
  spot.position.set(0, -0.7, 2.5);
  heli.add(spot);
  // the spotlight target lives in the SCENE (main.js positions it on the
  // active pad each frame) so the light aims at the pad, not at the nose.
  const spotTarget = new THREE.Object3D();
  spot.target = spotTarget;
  // volumetric cone: hot white core + soft outer shaft (additive). The
  // geometry is translated so the APEX sits at the origin (the nose) and the
  // cone extends down -Y; main.js scales it to the pad distance.
  const coneGeo = new THREE.ConeGeometry(7.5, 34, 24, 1, true);
  coneGeo.translate(0, -17, 0);
  const coneMat = new THREE.MeshBasicMaterial({ color: 0xfff6d8, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const cone = new THREE.Mesh(coneGeo, coneMat);
  const coneCoreGeo = new THREE.ConeGeometry(3.2, 34, 20, 1, true);
  coneCoreGeo.translate(0, -17, 0);
  const coneCoreMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.30, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const coneCore = new THREE.Mesh(coneCoreGeo, coneCoreMat);
  cone.position.set(0, -0.7, 2.5);
  coneCore.position.set(0, -0.7, 2.5);
  heli.add(cone); heli.add(coneCore);
  // faint dust shimmer inside the cone
  const dust = new THREE.Group();
  const dustMat = new THREE.MeshBasicMaterial({ color: 0xfff6d8, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false });
  for (let i = 0; i < 14; i++) {
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 6), dustMat);
    d.position.set((Math.random() - 0.5) * 4, -2 - Math.random() * 16, 2.5 + Math.random() * 8);
    dust.add(d);
  }
  heli.add(dust);

  // --- nav lights: red left, green right, white tail ---
  const navR = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff3b30 }));
  navR.position.set(-1.3, 0.2, 0.5); heli.add(navR);
  const navG = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), new THREE.MeshBasicMaterial({ color: 0x7dff9a }));
  navG.position.set(1.3, 0.2, 0.5); heli.add(navG);
  const navW = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  navW.position.set(0, 1.6, -7.8); heli.add(navW);

  // moonlight rim: a pale directional light fixed to the helicopter, from the moon side
  // (strong — the rim is what makes the dark silhouette read against the city)
  const rim = new THREE.DirectionalLight(0xbfd4ff, 2.6);
  rim.position.set(-30, 40, -60);
  heli.add(rim);
  // warm bounce from the searchlight pool below (lights the belly + skids)
  const bounce = new THREE.PointLight(0xffd9a0, 260, 45, 1.6);
  bounce.position.set(0, -6, 4);
  heli.add(bounce);

  return {
    group: heli, rotor, tailRotor, disc, cable, hook, patient, cone, coneCore, spot, spotTarget, dust,
    setCable(m) {
      const len = Math.max(0.2, m);
      cable.scale.y = len;
      cable.position.y = -0.8 - len / 2;
      hook.position.y = -0.8 - len - 0.15;
      patient.position.y = -0.8 - len - 0.75;
    },
    // scale the searchlight cone to the pad distance (apex at the nose,
    // base radius ~22% of the length — a narrow, hard shaft, not a flood)
    setCone(len) {
      const l = Math.max(4, len);
      const r = (l * 0.22) / 7.5;
      cone.scale.set(r, l / 34, r);
      coneCore.scale.set((l * 0.10) / 3.2, l / 34, (l * 0.10) / 3.2);
    },
  };
}
