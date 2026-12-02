import * as THREE from 'three';
import type { CharacterDef, PlayerAvatarGender } from '../types/game';
import type { ProceduralTextureSet } from './textures3d';
import type { BuildingSpec3D } from './worldLayout3d';
import { COURTYARD_FOUNTAINS_3D, tileToWorld3d } from './worldLayout3d';

export interface ArticulatedCharacterRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  spinePivot: THREE.Group;
  headPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  leftForearmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  rightForearmPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  leftShinPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  rightShinPivot: THREE.Group;
  markerMesh?: THREE.Mesh;
}

function makeContactShadow(radius = 0.45): THREE.Mesh {
  const geo = new THREE.CircleGeometry(radius, 18);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    color: 0x090b10,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });
  const shadow = new THREE.Mesh(geo, mat);
  shadow.position.y = 0.016;
  return shadow;
}

/**
 * Anatomical Low-Poly MTs Student Character (Boy & Girl)
 * Matched to Gemini_Generated_Image_w1gq1qw1gq1qw1gq_bd3d5212.jpg:
 * - Multi-joint hierarchy (spinePivot, upper/forearm elbows, thigh/shin knees)
 * - Tapered torso, shoulder straps, V-collar, boy tie + chest crest OR girl collar bow + pleated skirt
 * - Contoured head with ears, eyebrows, nose bridge, eyes, mouth & sculpted hair / ponytail
 */
export function createStudentCharacter3D(
  gender: PlayerAvatarGender
): ArticulatedCharacterRig {
  const root = new THREE.Group();
  root.add(makeContactShadow(0.42));

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xe3b18d,
    roughness: 0.76,
    metalness: 0.02,
    flatShading: true,
  });
  const shirtMat = new THREE.MeshStandardMaterial({
    color: 0xf4f6f9,
    roughness: 0.84,
    metalness: 0.02,
    flatShading: true,
  });
  const navyMat = new THREE.MeshStandardMaterial({
    color: 0x243456,
    roughness: 0.72,
    metalness: 0.04,
    flatShading: true,
  });
  const navyDarkMat = new THREE.MeshStandardMaterial({
    color: 0x1b2742,
    roughness: 0.76,
    metalness: 0.04,
    flatShading: true,
  });
  const packMat = new THREE.MeshStandardMaterial({
    color: 0x1d2b47,
    roughness: 0.82,
    metalness: 0.05,
    flatShading: true,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x241d1a,
    roughness: 0.88,
    metalness: 0.02,
    flatShading: true,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: 0x15171c,
    roughness: 0.42,
    metalness: 0.1,
    flatShading: true,
  });
  const crestMat = new THREE.MeshStandardMaterial({
    color: 0xa3713c,
    roughness: 0.45,
    metalness: 0.25,
    flatShading: true,
  });
  const buckleMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.3,
    metalness: 0.65,
    flatShading: true,
  });

  const isGirl = gender === 'girl';
  const hipX = isGirl ? 0.095 : 0.105;
  const hipY = 0.78;

  // ---------------------------------------------------------
  // 1. MULTI-JOINT LEGS (Thigh -> Knee/Shin Pivot -> Shoe)
  // ---------------------------------------------------------
  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-hipX, hipY, 0);
  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(hipX, hipY, 0);

  const buildLeg = (legPivot: THREE.Group): THREE.Group => {
    const shinPivot = new THREE.Group();
    shinPivot.position.set(0, -0.37, 0);
    legPivot.add(shinPivot);

    if (!isGirl) {
      // Boy cropped 3/4 navy trousers + exposed ankle + sock + loafer
      const thigh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.088, 0.072, 0.38, 7),
        navyMat
      );
      thigh.position.y = -0.19;
      thigh.castShadow = true;
      legPivot.add(thigh);

      const lowerTrouser = new THREE.Mesh(
        new THREE.CylinderGeometry(0.07, 0.062, 0.15, 7),
        navyMat
      );
      lowerTrouser.position.y = -0.075;
      lowerTrouser.castShadow = true;
      shinPivot.add(lowerTrouser);

      const ankle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.052, 0.044, 0.17, 7),
        skinMat
      );
      ankle.position.y = -0.23;
      shinPivot.add(ankle);
    } else {
      // Girl tapered legs beneath pleated skirt
      const thigh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.068, 0.056, 0.37, 7),
        skinMat
      );
      thigh.position.y = -0.185;
      thigh.castShadow = true;
      legPivot.add(thigh);

      const calf = new THREE.Mesh(
        new THREE.CylinderGeometry(0.054, 0.04, 0.31, 7),
        skinMat
      );
      calf.position.y = -0.16;
      calf.castShadow = true;
      shinPivot.add(calf);
    }

    // Crisp white sock cuff
    const sock = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.046, 0.06, 7),
      shirtMat
    );
    sock.position.y = -0.32;
    shinPivot.add(sock);

    // Sculpted 2-part black school loafer
    const shoeSole = new THREE.Mesh(
      new THREE.BoxGeometry(0.125, 0.045, 0.23),
      shoeMat
    );
    shoeSole.position.set(0, -0.385, 0.035);
    shoeSole.castShadow = true;
    shinPivot.add(shoeSole);

    const shoeToe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.052, 0.06, 0.13, 7),
      shoeMat
    );
    shoeToe.rotation.x = Math.PI / 2;
    shoeToe.position.set(0, -0.365, 0.075);
    shoeToe.castShadow = true;
    shinPivot.add(shoeToe);

    return shinPivot;
  };

  const leftShinPivot = buildLeg(leftLegPivot);
  const rightShinPivot = buildLeg(rightLegPivot);
  bodyPivot.add(leftLegPivot, rightLegPivot);

  // ---------------------------------------------------------
  // 2. PELVIS / PLEATED SKIRT + BELT
  // ---------------------------------------------------------
  if (isGirl) {
    const skirt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.162, 0.285, 0.4, 8),
      navyMat
    );
    skirt.position.y = 0.67;
    skirt.castShadow = true;
    bodyPivot.add(skirt);

    // 8 crisp architectural pleat ribs matching girl reference skirt
    for (let i = 0; i < 8; i += 1) {
      const ang = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const pleat = new THREE.Mesh(
        new THREE.BoxGeometry(0.032, 0.38, 0.03),
        navyDarkMat
      );
      pleat.position.set(Math.sin(ang) * 0.215, 0.665, Math.cos(ang) * 0.215);
      pleat.rotation.y = ang;
      pleat.rotation.x = -0.26;
      bodyPivot.add(pleat);
    }
  } else {
    const hip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.185, 0.16, 8),
      navyMat
    );
    hip.scale.set(1.04, 1, 0.62);
    hip.position.y = 0.77;
    hip.castShadow = true;
    bodyPivot.add(hip);
  }

  // Waist belt + small metal buckle
  const belt = new THREE.Mesh(
    new THREE.CylinderGeometry(isGirl ? 0.168 : 0.184, isGirl ? 0.172 : 0.186, 0.05, 8),
    shoeMat
  );
  belt.scale.set(1.04, 1, 0.64);
  belt.position.y = 0.86;
  bodyPivot.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.045, 0.02), buckleMat);
  buckle.position.set(0, 0.86, isGirl ? 0.112 : 0.122);
  bodyPivot.add(buckle);

  // ---------------------------------------------------------
  // 3. UPPER SPINE PIVOT (Tapered Torso, Collar, Tie/Bow, Straps, Backpack)
  // ---------------------------------------------------------
  const spinePivot = new THREE.Group();
  spinePivot.position.set(0, 0.87, 0);
  bodyPivot.add(spinePivot);

  const torsoTopR = isGirl ? 0.185 : 0.215;
  const torsoBotR = isGirl ? 0.148 : 0.172;
  const torsoH = isGirl ? 0.42 : 0.44;
  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(torsoTopR, torsoBotR, torsoH, 8),
    shirtMat
  );
  torso.scale.set(1.05, 1, 0.62);
  torso.position.y = torsoH * 0.5;
  torso.castShadow = true;
  spinePivot.add(torso);

  // V-collar lapels on shirt neckline
  [-1, 1].forEach((side) => {
    const lapel = new THREE.Mesh(
      new THREE.BoxGeometry(0.075, 0.032, 0.032),
      shirtMat
    );
    lapel.position.set(side * 0.045, torsoH - 0.015, isGirl ? 0.102 : 0.118);
    lapel.rotation.z = side * -0.45;
    spinePivot.add(lapel);
  });

  if (!isGirl) {
    // Boy navy necktie + knot + chest crest pocket
    const tieKnot = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.042, 0.03), navyMat);
    tieKnot.position.set(0, torsoH - 0.04, 0.125);
    spinePivot.add(tieKnot);

    const tieShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.034, 0.25, 4),
      navyMat
    );
    tieShaft.rotation.y = Math.PI / 4;
    tieShaft.scale.set(1, 1, 0.42);
    tieShaft.position.set(0, torsoH - 0.17, 0.125);
    spinePivot.add(tieShaft);

    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.078, 0.02), crestMat);
    crest.position.set(0.105, torsoH - 0.12, 0.122);
    spinePivot.add(crest);
  } else {
    // Girl two-wing navy collar bow ribbon + knot
    const bowKnot = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.036, 0.028), navyMat);
    bowKnot.position.set(0, torsoH - 0.045, 0.112);
    spinePivot.add(bowKnot);

    [-1, 1].forEach((side) => {
      const wing = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.072, 4), navyMat);
      wing.rotation.z = side * (Math.PI / 2 - 0.2);
      wing.scale.set(1, 1, 0.45);
      wing.position.set(side * 0.044, torsoH - 0.045, 0.11);
      spinePivot.add(wing);
    });
  }

  // Navy School Backpack + Front Pocket + Curved Shoulder Straps
  const backpack = new THREE.Mesh(
    new THREE.BoxGeometry(0.3, 0.36, 0.15),
    packMat
  );
  backpack.position.set(0, torsoH * 0.52, -0.175);
  backpack.castShadow = true;
  spinePivot.add(backpack);

  const packPocket = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.15, 0.055),
    navyMat
  );
  packPocket.position.set(0, torsoH * 0.32, -0.255);
  spinePivot.add(packPocket);

  const packLoop = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.045, 0.04), navyDarkMat);
  packLoop.position.set(0, torsoH * 0.96, -0.155);
  spinePivot.add(packLoop);

  const strapX = isGirl ? 0.132 : 0.15;
  [-strapX, strapX].forEach((sx, idx) => {
    const side = idx === 0 ? -1 : 1;
    const topStrap = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.026, 0.2), packMat);
    topStrap.position.set(sx, torsoH - 0.004, -0.02);
    spinePivot.add(topStrap);

    const frontStrap = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.3, 0.024), packMat);
    frontStrap.position.set(sx, torsoH * 0.56, isGirl ? 0.095 : 0.112);
    frontStrap.rotation.x = 0.08;
    frontStrap.rotation.z = side * -0.08;
    spinePivot.add(frontStrap);
  });

  // ---------------------------------------------------------
  // 4. ARMS (Shoulder Pivot -> Short Sleeve -> Forearm Elbow Pivot -> Hand)
  // ---------------------------------------------------------
  const shoulderX = isGirl ? 0.215 : 0.245;
  const shoulderY = torsoH - 0.06;
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-shoulderX, shoulderY, 0);
  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(shoulderX, shoulderY, 0);

  const buildArm = (armPivot: THREE.Group): THREE.Group => {
    const sleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.062, 0.072, 0.16, 7),
      shirtMat
    );
    sleeve.position.y = -0.065;
    sleeve.castShadow = true;
    armPivot.add(sleeve);

    const upperArm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.044, 0.11, 7),
      skinMat
    );
    upperArm.position.y = -0.18;
    upperArm.castShadow = true;
    armPivot.add(upperArm);

    const forearmPivot = new THREE.Group();
    forearmPivot.position.set(0, -0.225, 0);
    armPivot.add(forearmPivot);

    const forearm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.044, 0.036, 0.2, 7),
      skinMat
    );
    forearm.position.y = -0.1;
    forearm.castShadow = true;
    forearmPivot.add(forearm);

    const hand = new THREE.Mesh(
      new THREE.BoxGeometry(0.056, 0.075, 0.062),
      skinMat
    );
    hand.position.set(0, -0.22, 0.01);
    forearmPivot.add(hand);

    return forearmPivot;
  };

  const leftForearmPivot = buildArm(leftArmPivot);
  const rightForearmPivot = buildArm(rightArmPivot);
  spinePivot.add(leftArmPivot, rightArmPivot);

  // ---------------------------------------------------------
  // 5. CONTOURED HEAD, FACE FEATURES & NATURAL HAIR
  // ---------------------------------------------------------
  const headPivot = new THREE.Group();
  headPivot.position.set(0, torsoH + 0.02, 0);
  spinePivot.add(headPivot);

  const neck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.068, 0.09, 7),
    skinMat
  );
  neck.position.y = 0.03;
  headPivot.add(neck);

  const cranium = new THREE.Mesh(new THREE.DodecahedronGeometry(0.188, 0), skinMat);
  cranium.scale.set(0.9, 1.05, 0.94);
  cranium.position.y = 0.22;
  cranium.castShadow = true;
  headPivot.add(cranium);

  // Ears
  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.062, 0.042), skinMat);
    ear.position.set(side * 0.165, 0.215, -0.01);
    headPivot.add(ear);
  });

  // Subtle nose bridge
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.048, 4), skinMat);
  nose.rotation.x = Math.PI * 0.42;
  nose.position.set(0, 0.2, 0.18);
  headPivot.add(nose);

  // Eyes & Eyebrows
  const eyeGeo = new THREE.BoxGeometry(0.032, 0.024, 0.018);
  const browGeo = new THREE.BoxGeometry(0.046, 0.013, 0.016);
  [-1, 1].forEach((side) => {
    const eye = new THREE.Mesh(eyeGeo, hairMat);
    eye.position.set(side * 0.06, 0.23, 0.168);
    headPivot.add(eye);

    const brow = new THREE.Mesh(browGeo, hairMat);
    brow.position.set(side * 0.06, 0.262, 0.166);
    brow.rotation.z = side * -0.06;
    headPivot.add(brow);
  });

  // Natural Hair Cap (full back-cranium coverage without scalp poke-through)
  const hairCap = new THREE.Mesh(new THREE.DodecahedronGeometry(0.204, 0), hairMat);
  hairCap.scale.set(0.95, 0.78, 1.03);
  hairCap.position.set(0, 0.305, -0.028);
  hairCap.castShadow = true;
  headPivot.add(hairCap);

  const hairBack = new THREE.Mesh(
    new THREE.CylinderGeometry(0.175, 0.145, 0.14, 7),
    hairMat
  );
  hairBack.scale.set(0.96, 1, 0.58);
  hairBack.position.set(0, 0.23, -0.105);
  headPivot.add(hairBack);

  if (isGirl) {
    // Soft side bangs + white hair tie + 2-segment graceful ponytail
    [-1, 1].forEach((side) => {
      const bang = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.055, 0.06), hairMat);
      bang.position.set(side * 0.075, 0.32, 0.125);
      bang.rotation.z = side * -0.25;
      headPivot.add(bang);
    });

    const hairTie = new THREE.Mesh(
      new THREE.CylinderGeometry(0.044, 0.044, 0.028, 7),
      shirtMat
    );
    hairTie.rotation.x = Math.PI / 3;
    hairTie.position.set(0, 0.325, -0.195);
    headPivot.add(hairTie);

    const ponyUpper = new THREE.Mesh(
      new THREE.CylinderGeometry(0.046, 0.065, 0.16, 7),
      hairMat
    );
    ponyUpper.rotation.x = -Math.PI * 0.68;
    ponyUpper.position.set(0, 0.275, -0.255);
    ponyUpper.castShadow = true;
    headPivot.add(ponyUpper);

    const ponyTip = new THREE.Mesh(new THREE.ConeGeometry(0.064, 0.18, 7), hairMat);
    ponyTip.rotation.x = -Math.PI * 0.88;
    ponyTip.position.set(0, 0.155, -0.295);
    ponyTip.castShadow = true;
    headPivot.add(ponyTip);
  } else {
    // Neat short boy sideburns & front hair contour
    [-1, 1].forEach((side) => {
      const sideburn = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.08, 0.05), hairMat);
      sideburn.position.set(side * 0.155, 0.26, 0.03);
      headPivot.add(sideburn);
    });
  }

  return {
    root,
    bodyPivot,
    spinePivot,
    headPivot,
    leftArmPivot,
    leftForearmPivot,
    rightArmPivot,
    rightForearmPivot,
    leftLegPivot,
    leftShinPivot,
    rightLegPivot,
    rightShinPivot,
  };
}

/**
 * Low-poly Abbasid Scholar / Merchant / Official NPC with layered robe, sash, collar trim,
 * turban/hijab & floating indicator matching the multi-joint rig interface.
 */
export function createNpcScholar3D(charDef: CharacterDef): ArticulatedCharacterRig {
  const root = new THREE.Group();
  root.add(makeContactShadow(0.46));

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const skinMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(charDef.skinTone),
    roughness: 0.76,
    flatShading: true,
  });
  const robeMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(charDef.primaryColor),
    roughness: 0.84,
    flatShading: true,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(charDef.accentColor),
    roughness: 0.38,
    metalness: 0.24,
    flatShading: true,
  });
  const turbanMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(charDef.turbanColor),
    roughness: 0.82,
    flatShading: true,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x261f1b,
    roughness: 0.85,
    flatShading: true,
  });

  // Lower Robe Skirt
  const lowerRobe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.21, 0.32, 0.84, 8),
    robeMat
  );
  lowerRobe.position.y = 0.42;
  lowerRobe.castShadow = true;
  bodyPivot.add(lowerRobe);

  // Decorative hem band
  const hemBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.305, 0.325, 0.08, 8),
    accentMat
  );
  hemBand.position.y = 0.06;
  bodyPivot.add(hemBand);

  const spinePivot = new THREE.Group();
  spinePivot.position.set(0, 0.84, 0);
  bodyPivot.add(spinePivot);

  const upperRobe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.23, 0.2, 0.48, 8),
    robeMat
  );
  upperRobe.scale.set(1.06, 1, 0.68);
  upperRobe.position.y = 0.24;
  upperRobe.castShadow = true;
  spinePivot.add(upperRobe);

  const sash = new THREE.Mesh(
    new THREE.CylinderGeometry(0.215, 0.215, 0.1, 8),
    accentMat
  );
  sash.scale.set(1.08, 1, 0.72);
  sash.position.y = 0.05;
  spinePivot.add(sash);

  // Gold-trimmed collar stole
  const collarTrim = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 0.03), accentMat);
  collarTrim.position.set(0, 0.26, 0.142);
  spinePivot.add(collarTrim);

  // Arms + Forearms
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.27, 0.41, 0);
  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.27, 0.41, 0);

  const buildNpcArm = (armPivot: THREE.Group): THREE.Group => {
    const upperSleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.082, 0.22, 7),
      robeMat
    );
    upperSleeve.position.y = -0.11;
    upperSleeve.castShadow = true;
    armPivot.add(upperSleeve);

    const forearmPivot = new THREE.Group();
    forearmPivot.position.set(0, -0.21, 0);
    armPivot.add(forearmPivot);

    const cuff = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.095, 0.2, 7),
      robeMat
    );
    cuff.position.y = -0.09;
    cuff.castShadow = true;
    forearmPivot.add(cuff);

    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.075, 0.065), skinMat);
    hand.position.y = -0.21;
    forearmPivot.add(hand);

    return forearmPivot;
  };

  const leftForearmPivot = buildNpcArm(leftArmPivot);
  const rightForearmPivot = buildNpcArm(rightArmPivot);
  spinePivot.add(leftArmPivot, rightArmPivot);

  const leftLegPivot = new THREE.Group();
  const leftShinPivot = new THREE.Group();
  const rightLegPivot = new THREE.Group();
  const rightShinPivot = new THREE.Group();
  leftLegPivot.add(leftShinPivot);
  rightLegPivot.add(rightShinPivot);
  bodyPivot.add(leftLegPivot, rightLegPivot);

  // Head + Turban / Hijab
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.5, 0);
  spinePivot.add(headPivot);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 0.08, 7), skinMat);
  neck.position.y = 0.03;
  headPivot.add(neck);

  const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.188, 0), skinMat);
  head.scale.set(0.92, 1.04, 0.94);
  head.position.y = 0.21;
  head.castShadow = true;
  headPivot.add(head);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.05, 4), skinMat);
  nose.rotation.x = Math.PI * 0.42;
  nose.position.set(0, 0.2, 0.175);
  headPivot.add(nose);

  const eyeGeo = new THREE.BoxGeometry(0.032, 0.024, 0.02);
  const browGeo = new THREE.BoxGeometry(0.048, 0.013, 0.018);
  [-1, 1].forEach((side) => {
    const eye = new THREE.Mesh(eyeGeo, darkMat);
    eye.position.set(side * 0.06, 0.225, 0.168);
    headPivot.add(eye);

    const brow = new THREE.Mesh(browGeo, darkMat);
    brow.position.set(side * 0.06, 0.258, 0.166);
    headPivot.add(brow);
  });

  if (charDef.hasBeard) {
    const beard = new THREE.Mesh(
      new THREE.ConeGeometry(0.14, 0.21, 6),
      charDef.id === 'ibn_kathir'
        ? new THREE.MeshStandardMaterial({ color: 0x7c8594, roughness: 0.9, flatShading: true })
        : darkMat
    );
    beard.rotation.x = Math.PI;
    beard.position.set(0, 0.08, 0.09);
    headPivot.add(beard);
  }

  if (charDef.isFemale) {
    const hoodTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.21, 0.22, 0.14, 8),
      turbanMat
    );
    hoodTop.position.set(0, 0.35, -0.01);
    hoodTop.castShadow = true;
    headPivot.add(hoodTop);

    const backDrape = new THREE.Mesh(
      new THREE.CylinderGeometry(0.21, 0.26, 0.36, 8, 1, false, Math.PI * 0.45, Math.PI * 1.1),
      turbanMat
    );
    backDrape.position.set(0, 0.2, -0.03);
    backDrape.castShadow = true;
    headPivot.add(backDrape);

    const shawl = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.26, 8), turbanMat);
    shawl.position.set(0, 0.01, -0.02);
    headPivot.add(shawl);
  } else {
    const turban = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.21, 0.18, 9),
      turbanMat
    );
    turban.position.y = 0.36;
    turban.castShadow = true;
    headPivot.add(turban);

    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.05), accentMat);
    crest.position.set(0, 0.36, 0.21);
    headPivot.add(crest);
  }

  // Floating golden indicator diamond above NPC
  const markerMesh = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.18, 0),
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      emissiveIntensity: 0.45,
      roughness: 0.3,
      metalness: 0.5,
      flatShading: true,
    })
  );
  markerMesh.position.y = 2.28;
  root.add(markerMesh);

  return {
    root,
    bodyPivot,
    spinePivot,
    headPivot,
    leftArmPivot,
    leftForearmPivot,
    rightArmPivot,
    rightForearmPivot,
    leftLegPivot,
    leftShinPivot,
    rightLegPivot,
    rightShinPivot,
    markerMesh,
  };
}

/**
 * Detailed Low-Poly Medieval & Abbasid Buildings matching uploaded Pack-01 & Pack-02:
 * Cream plaster + protruding 3D timber corner beams & stringers + 3D framed shuttered windows
 * + paneled porch doorway + stone porch steps + warm amber porch lantern + overhanging teal-shingle roof
 * + Abbasid columned iwans, turquoise ribbed domes & flanking minarets.
 */
export function createBuilding3D(
  spec: BuildingSpec3D,
  textures: ProceduralTextureSet
): THREE.Group {
  const group = new THREE.Group();
  const pos = tileToWorld3d(spec.tileX, spec.tileY);
  group.position.set(pos.x, 0, pos.z);
  group.rotation.y = spec.rotationY ?? 0;

  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.stoneFoundation,
    color: 0xffffff,
    roughness: 0.92,
    metalness: 0.02,
    flatShading: true,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    map: textures.timberWall,
    color: 0xffffff,
    roughness: 0.84,
    metalness: 0.02,
    flatShading: true,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    map: textures.tealShingle,
    color: 0xffffff,
    roughness: 0.52,
    metalness: 0.08,
    flatShading: true,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x3d281a,
    roughness: 0.88,
    flatShading: true,
  });
  const shutterWoodMat = new THREE.MeshStandardMaterial({
    color: 0x5c3d26,
    roughness: 0.82,
    flatShading: true,
  });
  const windowGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfde68a,
    emissive: 0xd97706,
    emissiveIntensity: 0.35,
    roughness: 0.35,
  });
  const lanternGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.95,
    roughness: 0.2,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xe6b64c,
    roughness: 0.28,
    metalness: 0.72,
    flatShading: true,
  });
  const domeMat = new THREE.MeshStandardMaterial({
    color: 0x1d7c8f,
    roughness: 0.35,
    metalness: 0.18,
    flatShading: true,
  });

  const w = spec.width;
  const d = spec.depth;
  const h = spec.height;

  if (spec.style === 'market_stall') {
    const counter = new THREE.Mesh(new THREE.BoxGeometry(w, 0.92, d * 0.65), woodMat);
    counter.position.set(0, 0.46, 0);
    counter.castShadow = true;
    counter.receiveShadow = true;
    group.add(counter);

    const tableCloth = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.94, 0.05, d * 0.68),
      new THREE.MeshStandardMaterial({ color: 0xe8d7b8, roughness: 0.85, flatShading: true })
    );
    tableCloth.position.set(0, 0.94, 0);
    group.add(tableCloth);

    const postGeo = new THREE.BoxGeometry(0.15, 2.4, 0.15);
    [
      [-w * 0.44, -d * 0.36],
      [w * 0.44, -d * 0.36],
      [-w * 0.44, d * 0.36],
      [w * 0.44, d * 0.36],
    ].forEach(([px, pz]) => {
      const post = new THREE.Mesh(postGeo, woodMat);
      post.position.set(px, 1.2, pz);
      post.castShadow = true;
      group.add(post);
    });

    const canopy = new THREE.Mesh(
      new THREE.CylinderGeometry(w * 0.56, w * 0.66, 0.68, 4),
      roofMat
    );
    canopy.rotation.y = Math.PI / 4;
    canopy.scale.set(1, 1, d / w);
    canopy.position.set(0, 2.52, 0);
    canopy.castShadow = true;
    group.add(canopy);

    // Spice sacks, brass pitcher & woven carpet roll
    const sackColors = [0xd97706, 0x0f766e, 0xb91c1c];
    sackColors.forEach((col, i) => {
      const sack = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.28, 0),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.85, flatShading: true })
      );
      sack.position.set(-0.85 + i * 0.65, 1.12, 0.12);
      group.add(sack);
    });

    const amphora = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 0.42, 7), goldMat);
    amphora.position.set(w * 0.3, 1.16, -0.05);
    group.add(amphora);

    const hangingLantern = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.26, 0.18), lanternGlowMat);
    hangingLantern.position.set(-w * 0.36, 2.05, d * 0.35);
    group.add(hangingLantern);

    return group;
  }

  // 1. Stone foundation plinth
  const plinthH = 0.6;
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.42, plinthH, d + 0.42), stoneMat);
  plinth.position.y = plinthH / 2;
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  group.add(plinth);

  // 2. Main timber-framed plaster wall body
  const wallH = h * 0.62;
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, wallH, d), wallMat);
  body.position.y = plinthH + wallH / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // 3. Protruding 3D corner timber posts & belt stringer beams (adds crisp Pack-01 silhouette depth)
  const cornerPostGeo = new THREE.BoxGeometry(0.26, wallH + 0.08, 0.26);
  [
    [-w / 2, -d / 2],
    [w / 2, -d / 2],
    [-w / 2, d / 2],
    [w / 2, d / 2],
  ].forEach(([cx, cz]) => {
    const post = new THREE.Mesh(cornerPostGeo, woodMat);
    post.position.set(cx, plinthH + wallH / 2, cz);
    post.castShadow = true;
    group.add(post);
  });

  const midBeam = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.16, 0.2, d + 0.16),
    woodMat
  );
  midBeam.position.y = plinthH + wallH * 0.52;
  group.add(midBeam);

  const eaveTrim = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.34, 0.2, d + 0.34),
    woodMat
  );
  eaveTrim.position.y = plinthH + wallH - 0.05;
  group.add(eaveTrim);

  // 4. 3D Shuttered Windows on front & side walls
  const addWindowAssembly = (wx: number, wy: number, wz: number, rotY: number) => {
    const winGroup = new THREE.Group();
    winGroup.position.set(wx, wy, wz);
    winGroup.rotation.y = rotY;

    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.02, 0.14), woodMat);
    const pane = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.82, 0.16), windowGlowMat);
    const mullionV = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.82, 0.18), woodMat);
    const mullionH = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.06, 0.18), woodMat);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.1, 0.22), shutterWoodMat);
    sill.position.y = -0.52;

    const shutterL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.84, 0.08), shutterWoodMat);
    shutterL.position.set(-0.56, 0, 0.06);
    const shutterR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.84, 0.08), shutterWoodMat);
    shutterR.position.set(0.56, 0, 0.06);

    winGroup.add(frame, pane, mullionV, mullionH, sill, shutterL, shutterR);
    group.add(winGroup);
  };

  if (w >= 4.4) {
    addWindowAssembly(-w * 0.28, plinthH + wallH * 0.66, d / 2 + 0.02, 0);
    addWindowAssembly(w * 0.28, plinthH + wallH * 0.66, d / 2 + 0.02, 0);
  }
  addWindowAssembly(-w / 2 - 0.02, plinthH + wallH * 0.56, 0, -Math.PI / 2);
  addWindowAssembly(w / 2 + 0.02, plinthH + wallH * 0.56, 0, Math.PI / 2);

  // 5. Recessed Paneled Timber Doorway + Porch Canopy + 2-Step Stone Stair + Glowing Porch Lantern
  const doorOuter = new THREE.Mesh(new THREE.BoxGeometry(1.48, 2.15, 0.26), woodMat);
  doorOuter.position.set(0, plinthH + 1.07, d / 2 + 0.06);
  group.add(doorOuter);

  const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(1.12, 1.9, 0.28), shutterWoodMat);
  doorPanel.position.set(0, plinthH + 0.96, d / 2 + 0.07);
  group.add(doorPanel);

  const porchAwning = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.16, 0.88), roofMat);
  porchAwning.position.set(0, plinthH + 2.24, d / 2 + 0.44);
  porchAwning.rotation.x = 0.22;
  group.add(porchAwning);

  const stepLower = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.22, 0.92), stoneMat);
  stepLower.position.set(0, 0.11, d / 2 + 0.56);
  const stepUpper = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.24, 0.56), stoneMat);
  stepUpper.position.set(0, 0.34, d / 2 + 0.36);
  group.add(stepLower, stepUpper);

  const lanternArm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.42), woodMat);
  lanternArm.position.set(0.95, plinthH + 1.92, d / 2 + 0.26);
  const lanternBody = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.26, 0.18), lanternGlowMat);
  lanternBody.position.set(0.95, plinthH + 1.73, d / 2 + 0.44);
  group.add(lanternArm, lanternBody);

  // 6. Overhanging Pitched Teal-Blue Shingled Roof
  const roofH = h * 0.44;
  const roofRadius = Math.max(w + 0.65, d + 0.65) * 0.76;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(roofRadius, roofH, 4), roofMat);
  roof.rotation.y = Math.PI / 4;
  roof.scale.set((w + 0.65) / Math.max(w + 0.65, d + 0.65), 1, (d + 0.65) / Math.max(w + 0.65, d + 0.65));
  roof.position.y = plinthH + wallH + roofH / 2 - 0.05;
  roof.castShadow = true;
  group.add(roof);

  // Roof crest cap
  const crestCap = new THREE.Mesh(new THREE.BoxGeometry(w * 0.38, 0.18, 0.24), woodMat);
  crestCap.position.y = plinthH + wallH + roofH - 0.08;
  group.add(crestCap);

  // 7. Style-specific wings, chimneys, domes & Abbasid colonnades
  if (spec.style === 'medieval_lshape') {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(w * 0.52, wallH * 0.85, d * 0.56), wallMat);
    wing.position.set(w * 0.32, plinthH + (wallH * 0.85) / 2, d * 0.34);
    wing.castShadow = true;
    group.add(wing);

    const wingRoof = new THREE.Mesh(
      new THREE.ConeGeometry(w * 0.44, roofH * 0.85, 4),
      roofMat
    );
    wingRoof.rotation.y = Math.PI / 4;
    wingRoof.position.set(w * 0.32, plinthH + wallH * 0.85 + roofH * 0.4, d * 0.34);
    wingRoof.castShadow = true;
    group.add(wingRoof);
  } else if (spec.style === 'medieval_tall' || spec.style === 'medieval_cottage') {
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.68, 2.0, 0.68), stoneMat);
    chimney.position.set(-w * 0.26, plinthH + wallH + roofH * 0.52, -d * 0.16);
    chimney.castShadow = true;
    const chimneyCap = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.16, 0.84), stoneMat);
    chimneyCap.position.set(-w * 0.26, plinthH + wallH + roofH * 0.52 + 1.02, -d * 0.16);
    group.add(chimney, chimneyCap);
  } else if (
    spec.style === 'palace_hall' ||
    spec.style === 'baitul_hikmah' ||
    spec.style === 'madrasah_hall'
  ) {
    // Abbasid Monumental Entrance Colonnade Pillars
    [-1.4, 1.4].forEach((cx) => {
      const col = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.25, wallH * 0.72, 8),
        stoneMat
      );
      col.position.set(cx, plinthH + (wallH * 0.72) / 2, d / 2 + 0.55);
      col.castShadow = true;
      group.add(col);
    });
    const archHeader = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.42, 0.9), goldMat);
    archHeader.position.set(0, plinthH + wallH * 0.74, d / 2 + 0.45);
    group.add(archHeader);

    // Prominent Abbasid Turquoise Faceted Dome + Gold Finial
    const drum = new THREE.Mesh(
      new THREE.CylinderGeometry(w * 0.22, w * 0.24, 1.2, 10),
      wallMat
    );
    drum.position.y = plinthH + wallH + 0.6;
    drum.castShadow = true;
    group.add(drum);

    const drumBand = new THREE.Mesh(
      new THREE.CylinderGeometry(w * 0.235, w * 0.235, 0.18, 10),
      goldMat
    );
    drumBand.position.y = plinthH + wallH + 1.15;
    group.add(drumBand);

    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(w * 0.235, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.64),
      domeMat
    );
    dome.position.y = plinthH + wallH + 1.18;
    dome.castShadow = true;
    group.add(dome);

    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.25, 6), goldMat);
    spire.position.y = plinthH + wallH + 1.18 + w * 0.235 + 0.5;
    group.add(spire);

    if (spec.style === 'palace_hall' || spec.style === 'baitul_hikmah') {
      [-w * 0.46, w * 0.46].forEach((tx) => {
        const tower = new THREE.Mesh(
          new THREE.CylinderGeometry(0.76, 0.92, wallH + 2.4, 8),
          wallMat
        );
        tower.position.set(tx, plinthH + (wallH + 2.4) / 2, d * 0.36);
        tower.castShadow = true;
        group.add(tower);

        const balcony = new THREE.Mesh(
          new THREE.CylinderGeometry(1.02, 0.92, 0.22, 8),
          goldMat
        );
        balcony.position.set(tx, plinthH + wallH + 2.15, d * 0.36);
        group.add(balcony);

        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.95, 1.6, 8), roofMat);
        cap.position.set(tx, plinthH + wallH + 3.05, d * 0.36);
        cap.castShadow = true;
        group.add(cap);
      });
    }
  }

  return group;
}

/**
 * Baghdad City Roads, Curbs, Courtyard Fountains, Arched Bridge & Dhow Boat,
 * Lampposts, Terraced Desert Mountains, Cacti, Twisted Dead Trees & Courtyard Trees.
 */
export function createEnvironment3D(textures: ProceduralTextureSet): THREE.Group {
  const env = new THREE.Group();

  // 1. Vast Warm Sand Desert Base Ground
  const sandGeo = new THREE.PlaneGeometry(240, 240);
  sandGeo.rotateX(-Math.PI / 2);
  const sandMat = new THREE.MeshStandardMaterial({
    map: textures.sandRoad,
    color: 0xffffff,
    roughness: 0.95,
    metalness: 0.0,
  });
  const sandGround = new THREE.Mesh(sandGeo, sandMat);
  sandGround.receiveShadow = true;
  env.add(sandGround);

  // 2. Olive-green low-poly grass lawns around houses
  const grassMat = new THREE.MeshStandardMaterial({
    color: 0x7a8d3f,
    roughness: 0.92,
    flatShading: true,
  });
  const grassZones: Array<[number, number, number, number]> = [
    [-20, -18, 22, 16],
    [20, -18, 22, 16],
    [28, 18, 26, 20],
    [-26, 12, 18, 16],
  ];
  grassZones.forEach(([gx, gz, gw, gd]) => {
    const patch = new THREE.Mesh(new THREE.BoxGeometry(gw, 0.06, gd), grassMat);
    patch.position.set(gx, 0.02, gz);
    patch.receiveShadow = true;
    env.add(patch);
  });

  // 3. Baghdad Sandstone Plazas & Main Cobble Cross Avenues
  const plazaMat = new THREE.MeshStandardMaterial({
    map: textures.courtyardPlaza,
    color: 0xffffff,
    roughness: 0.88,
    metalness: 0.02,
  });
  const cobbleNS = textures.cobbleRoad.clone();
  cobbleNS.repeat.set(2.2, 11);
  cobbleNS.needsUpdate = true;
  const roadNSMat = new THREE.MeshStandardMaterial({
    map: cobbleNS,
    color: 0xffffff,
    roughness: 0.85,
    metalness: 0.02,
  });

  const cobbleEW = textures.cobbleRoad.clone();
  cobbleEW.repeat.set(14, 1.8);
  cobbleEW.needsUpdate = true;
  const roadEWMat = new THREE.MeshStandardMaterial({
    map: cobbleEW,
    color: 0xffffff,
    roughness: 0.85,
    metalness: 0.02,
  });

  const plazaRects: Array<[number, number, number, number, THREE.Material, number]> = [
    [0, 0, 22, 22, plazaMat, 0.03],
    [0, -24, 30, 14, plazaMat, 0.032],
    [32, -4, 24, 26, plazaMat, 0.032],
    [28, 24, 26, 18, plazaMat, 0.032],
    [0, -4, 8.6, 44, roadNSMat, 0.052],
    [0, -3, 62, 6.4, roadEWMat, 0.056],
  ];
  plazaRects.forEach(([px, pz, pw, pd, mat, yTop]) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(pw, yTop, pd), mat);
    m.position.set(px, yTop / 2, pz);
    m.receiveShadow = true;
    env.add(m);
  });

  // Stone Road Curbs cleanly outside the 22x22 central Alun-Alun plaza
  const curbMat = new THREE.MeshStandardMaterial({
    map: textures.stoneFoundation,
    color: 0xffffff,
    roughness: 0.88,
    flatShading: true,
  });
  const curbSegments: Array<[number, number, number, number]> = [
    [-4.45, -17.4, 0.34, 12.4],
    [4.45, -17.4, 0.34, 12.4],
    [-4.45, 16.2, 0.34, 10.0],
    [4.45, 16.2, 0.34, 10.0],
    [-20.8, -6.35, 19.2, 0.34],
    [-20.8, 0.35, 19.2, 0.34],
    [20.8, -6.35, 19.2, 0.34],
    [20.8, 0.35, 19.2, 0.34],
  ];
  curbSegments.forEach(([cx, cz, cw, cd]) => {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(cw, 0.14, cd), curbMat);
    curb.position.set(cx, 0.07, cz);
    curb.receiveShadow = true;
    env.add(curb);
  });

  // 4. Two Symmetric Turquoise Courtyard Fountains
  const waterMat = new THREE.MeshStandardMaterial({
    map: textures.waterRipple,
    color: 0xffffff,
    roughness: 0.22,
    metalness: 0.16,
  });
  const fountainTrimMat = new THREE.MeshStandardMaterial({
    color: 0x1d7c8f,
    roughness: 0.38,
    metalness: 0.14,
    flatShading: true,
  });
  for (const f of COURTYARD_FOUNTAINS_3D) {
    const fGroup = new THREE.Group();
    fGroup.position.set(f.x, 0, f.z);

    const outerBasin = new THREE.Mesh(
      new THREE.CylinderGeometry(1.55, 1.72, 0.56, 8),
      curbMat
    );
    outerBasin.position.y = 0.28;
    outerBasin.castShadow = true;
    outerBasin.receiveShadow = true;
    fGroup.add(outerBasin);

    const tileRim = new THREE.Mesh(
      new THREE.CylinderGeometry(1.5, 1.5, 0.12, 8),
      fountainTrimMat
    );
    tileRim.position.y = 0.58;
    fGroup.add(tileRim);

    const pool = new THREE.Mesh(new THREE.CylinderGeometry(1.32, 1.32, 0.08, 8), waterMat);
    pool.position.y = 0.53;
    fGroup.add(pool);

    const column = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.32, 1.15, 7), curbMat);
    column.position.y = 0.85;
    column.castShadow = true;
    fGroup.add(column);

    const upperBowl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 0.26, 0.26, 8),
      fountainTrimMat
    );
    upperBowl.position.y = 1.42;
    fGroup.add(upperBowl);

    const finial = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.18, 0),
      new THREE.MeshStandardMaterial({ color: 0xe6b64c, metalness: 0.65, roughness: 0.3 })
    );
    finial.position.y = 1.72;
    fGroup.add(finial);

    env.add(fGroup);
  }

  // 5. Tigris River + Parapet Stone Bridge + Moored Wooden Dhow Boat
  const riverPos = tileToWorld3d(9, 28.5);
  const riverMesh = new THREE.Mesh(new THREE.BoxGeometry(36, 0.1, 8.2), waterMat);
  riverMesh.position.set(riverPos.x, 0.03, riverPos.z);
  env.add(riverMesh);

  const bridgePos = tileToWorld3d(8.5, 28.5);
  const bridgeGroup = new THREE.Group();
  bridgeGroup.position.set(bridgePos.x, 0, bridgePos.z);

  const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.48, 9.2), curbMat);
  bridgeDeck.position.y = 0.24;
  bridgeDeck.castShadow = true;
  bridgeDeck.receiveShadow = true;
  bridgeGroup.add(bridgeDeck);

  [-3.15, 3.15].forEach((bx) => {
    const parapet = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.56, 9.2), curbMat);
    parapet.position.set(bx, 0.72, 0);
    parapet.castShadow = true;
    bridgeGroup.add(parapet);
  });
  env.add(bridgeGroup);

  // Wooden Abbasid Dhow Boat on Tigris
  const boatPos = tileToWorld3d(3.4, 28.5);
  const dhowGroup = new THREE.Group();
  dhowGroup.position.set(boatPos.x, 0.14, boatPos.z);
  dhowGroup.rotation.y = 0.18;
  const boatWood = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.85, flatShading: true });
  const sailMat = new THREE.MeshStandardMaterial({ color: 0xf4ecd8, roughness: 0.8, flatShading: true });
  const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.42, 4.4, 6), boatWood);
  hull.rotation.z = Math.PI / 2;
  hull.scale.set(0.6, 1, 1.35);
  dhowGroup.add(hull);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 3.2, 6), boatWood);
  mast.position.set(0.2, 1.65, 0);
  dhowGroup.add(mast);
  const sail = new THREE.Mesh(new THREE.ConeGeometry(1.15, 2.5, 3), sailMat);
  sail.position.set(-0.2, 1.85, 0);
  sail.rotation.z = -0.35;
  sail.scale.set(1, 1, 0.15);
  dhowGroup.add(sail);
  env.add(dhowGroup);

  // 6. Street Lampposts along main avenues (InstancedMesh)
  const lampPoints: Array<[number, number]> = [
    [-4.9, -11.5], [4.9, -11.5],
    [-4.9, -4.5], [4.9, -4.5],
    [-4.9, 6.2], [4.9, 6.2],
    [-12.5, -6.8], [12.5, -6.8],
    [-22.0, 0.8], [22.0, 0.8],
  ];
  const lampPostMat = new THREE.MeshStandardMaterial({ color: 0x422d1e, roughness: 0.88, flatShading: true });
  const lampBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });
  const lampPostInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.08, 0.11, 2.9, 6),
    lampPostMat,
    lampPoints.length
  );
  const lampBulbInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.24, 0.34, 0.24),
    lampBulbMat,
    lampPoints.length
  );
  const dummy = new THREE.Object3D();
  lampPoints.forEach(([lx, lz], i) => {
    dummy.position.set(lx, 1.45, lz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    lampPostInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(lx, 2.95, lz);
    dummy.updateMatrix();
    lampBulbInst.setMatrixAt(i, dummy.matrix);
  });
  lampPostInst.computeBoundingSphere();
  lampBulbInst.computeBoundingSphere();
  lampPostInst.castShadow = true;
  env.add(lampPostInst, lampBulbInst);

  // 7. Surrounding Low-Poly Terracotta Desert Mountains & Terraced Mesas
  const mountainColors = [0xc96f3b, 0xb85e2e, 0xd88248, 0xa85227];
  const mesaPositions: Array<[number, number, number, number, number, number]> = [
    [-58, -44, 18, 22, 16, 0],
    [-28, -50, 14, 18, 12, 1],
    [0, -52, 22, 26, 14, 2],
    [32, -49, 17, 21, 13, 3],
    [60, -42, 19, 24, 15, 0],
    [-62, -12, 15, 18, 14, 2],
    [-62, 20, 16, 19, 15, 1],
    [62, -10, 16, 18, 14, 3],
    [60, 22, 17, 21, 15, 2],
    [-50, 46, 18, 19, 14, 0],
    [-16, 48, 14, 15, 12, 3],
    [22, 48, 15, 16, 12, 1],
    [54, 46, 19, 21, 15, 2],
  ];
  mesaPositions.forEach(([mx, mz, rx, hy, rz, ci], idx) => {
    const mMat = new THREE.MeshStandardMaterial({
      color: mountainColors[ci],
      roughness: 0.92,
      metalness: 0.02,
      flatShading: true,
    });
    const mesaBase = new THREE.Mesh(
      new THREE.CylinderGeometry(rx * 0.72, rx, hy * 0.56, 7),
      mMat
    );
    mesaBase.position.set(mx, hy * 0.28, mz);
    mesaBase.rotation.y = idx * 0.65;
    mesaBase.scale.set(1, 1, rz / rx);
    mesaBase.castShadow = true;
    mesaBase.receiveShadow = true;
    env.add(mesaBase);

    const mesaTop = new THREE.Mesh(
      new THREE.CylinderGeometry(rx * 0.42, rx * 0.66, hy * 0.52, 7),
      mMat
    );
    mesaTop.position.set(mx, hy * 0.72, mz);
    mesaTop.rotation.y = idx * 0.65 + 0.3;
    mesaTop.scale.set(1, 1, rz / rx);
    mesaTop.castShadow = true;
    env.add(mesaTop);

    const shoulder = new THREE.Mesh(new THREE.DodecahedronGeometry(rx * 0.58, 0), mMat);
    shoulder.position.set(mx * 0.86, hy * 0.16, mz * 0.86);
    shoulder.scale.set(1.2, 0.7, 0.95);
    shoulder.castShadow = true;
    env.add(shoulder);
  });

  // 8. Instanced Desert Rocks, Multi-Cluster Trees, Branched Cacti & Twisted Dead Trees
  const rockGeo = new THREE.DodecahedronGeometry(0.9, 0);
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0xc87442,
    roughness: 0.92,
    flatShading: true,
  });
  const rockCoords: Array<[number, number, number]> = [
    [-44, -28, 1.5], [-42, 8, 1.2], [-45, 28, 1.8], [46, -26, 1.6],
    [47, 29, 1.4], [12, 33, 1.3], [-18, -32, 1.5], [19, -32, 1.2],
    [-34, -31, 1.7], [38, -31, 1.4], [-35, 32, 1.6], [42, 32, 1.3],
  ];
  const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockCoords.length);
  rockCoords.forEach(([x, z, s], i) => {
    dummy.position.set(x, 0.42 * s, z);
    dummy.rotation.set(i * 0.3, i * 1.1, 0);
    dummy.scale.set(s * 1.25, s * 0.72, s);
    dummy.updateMatrix();
    rockInst.setMatrixAt(i, dummy.matrix);
  });
  rockInst.computeBoundingSphere();
  rockInst.castShadow = true;
  env.add(rockInst);

  // Courtyard green trees (trunk + double foliage clusters)
  const treePoints: Array<[number, number]> = [
    [-12, -8], [12, -8], [-12, 8], [12, 8],
    [-30, -2], [22, 16], [42, 20], [-20, -22], [20, -22],
  ];
  const trunkInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.2, 0.34, 2.35, 6),
    new THREE.MeshStandardMaterial({ color: 0x5c3e26, roughness: 0.9, flatShading: true }),
    treePoints.length
  );
  const canopyInst = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(1.3, 0),
    new THREE.MeshStandardMaterial({ color: 0x587d39, roughness: 0.85, flatShading: true }),
    treePoints.length * 2
  );
  treePoints.forEach(([tx, tz], i) => {
    const s = 0.92 + (i % 3) * 0.1;
    dummy.position.set(tx, 1.15 * s, tz);
    dummy.rotation.set(0, i * 0.7, 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, 2.65 * s, tz);
    dummy.scale.set(1.12 * s, 0.88 * s, 1.12 * s);
    dummy.updateMatrix();
    canopyInst.setMatrixAt(i * 2, dummy.matrix);

    dummy.position.set(tx + 0.55, 3.25 * s, tz - 0.35);
    dummy.scale.set(0.74 * s, 0.72 * s, 0.74 * s);
    dummy.updateMatrix();
    canopyInst.setMatrixAt(i * 2 + 1, dummy.matrix);
  });
  trunkInst.computeBoundingSphere();
  canopyInst.computeBoundingSphere();
  trunkInst.castShadow = true;
  canopyInst.castShadow = true;
  env.add(trunkInst, canopyInst);

  // Branched Desert Cacti
  const cactusCoords: Array<[number, number]> = [
    [-40, -18], [-44, 2], [-38, 26], [45, -15], [44, 26], [-8, 33], [16, 33],
  ];
  const cactusMat = new THREE.MeshStandardMaterial({ color: 0x4f7e3d, roughness: 0.82, flatShading: true });
  const cactusStemInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.2, 0.24, 2.2, 6),
    cactusMat,
    cactusCoords.length
  );
  const cactusArmInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.12, 0.15, 0.85, 6),
    cactusMat,
    cactusCoords.length * 2
  );
  cactusCoords.forEach(([cx, cz], i) => {
    const hScale = 0.9 + (i % 3) * 0.18;
    dummy.position.set(cx, 1.1 * hScale, cz);
    dummy.rotation.set(0, i * 0.9, 0);
    dummy.scale.set(1, hScale, 1);
    dummy.updateMatrix();
    cactusStemInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(cx + 0.34, 1.25 * hScale, cz);
    dummy.rotation.set(0, 0, -0.45);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    cactusArmInst.setMatrixAt(i * 2, dummy.matrix);

    dummy.position.set(cx - 0.32, 0.95 * hScale, cz);
    dummy.rotation.set(0, 0, 0.45);
    dummy.updateMatrix();
    cactusArmInst.setMatrixAt(i * 2 + 1, dummy.matrix);
  });
  cactusStemInst.computeBoundingSphere();
  cactusArmInst.computeBoundingSphere();
  cactusStemInst.castShadow = true;
  env.add(cactusStemInst, cactusArmInst);

  // Twisted Dead Desert Trees matching Free-Desert-Mountain Pack
  const deadTreeCoords: Array<[number, number]> = [
    [-45, -12], [-43, 18], [46, -6], [43, 15],
  ];
  const deadWoodMat = new THREE.MeshStandardMaterial({ color: 0x4f3524, roughness: 0.94, flatShading: true });
  deadTreeCoords.forEach(([dx, dz], idx) => {
    const dtGroup = new THREE.Group();
    dtGroup.position.set(dx, 0, dz);
    dtGroup.rotation.y = idx * 1.1;

    const mainTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.28, 2.5, 5), deadWoodMat);
    mainTrunk.position.y = 1.25;
    mainTrunk.rotation.z = 0.1;
    mainTrunk.castShadow = true;
    dtGroup.add(mainTrunk);

    const branch1 = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.11, 1.3, 5), deadWoodMat);
    branch1.position.set(0.35, 2.25, 0);
    branch1.rotation.z = -0.68;
    dtGroup.add(branch1);

    const branch2 = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.1, 1.1, 5), deadWoodMat);
    branch2.position.set(-0.32, 2.0, 0.12);
    branch2.rotation.z = 0.65;
    dtGroup.add(branch2);

    env.add(dtGroup);
  });

  return env;
}

/**
 * 3D MTs Classroom Scene for Opening Cutscene -> Teleportation to Baghdad
 */
export function createClassroomSceneGroup(
  playerGender: PlayerAvatarGender,
  textures: ProceduralTextureSet
): {
  group: THREE.Group;
  studentRig: ArticulatedCharacterRig;
  teacherRig: ArticulatedCharacterRig;
  artifactGroup: THREE.Group;
  portalGroup: THREE.Group;
  portalInnerRing: THREE.Mesh;
  portalOuterRing: THREE.Mesh;
  portalCore: THREE.Mesh;
} {
  const group = new THREE.Group();

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 11),
    new THREE.MeshStandardMaterial({
      map: textures.classroomFloor,
      color: 0xffffff,
      roughness: 0.82,
    })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  const wallCreamMat = new THREE.MeshStandardMaterial({
    color: 0xf1e8d6,
    roughness: 0.88,
    flatShading: true,
  });
  const tealTrimMat = new THREE.MeshStandardMaterial({
    color: 0x1e6b7b,
    roughness: 0.72,
    flatShading: true,
  });
  const woodDeskMat = new THREE.MeshStandardMaterial({
    color: 0x8b5a34,
    roughness: 0.78,
    flatShading: true,
  });
  const frameWoodMat = new THREE.MeshStandardMaterial({
    color: 0x4f331d,
    roughness: 0.82,
    flatShading: true,
  });

  const frontWall = new THREE.Mesh(new THREE.BoxGeometry(14, 4.4, 0.3), wallCreamMat);
  frontWall.position.set(0, 2.2, -5.2);
  frontWall.receiveShadow = true;
  group.add(frontWall);

  const wainscot = new THREE.Mesh(new THREE.BoxGeometry(14, 1.0, 0.33), tealTrimMat);
  wainscot.position.set(0, 0.5, -5.19);
  group.add(wainscot);

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4.4, 11), wallCreamMat);
  leftWall.position.set(-6.8, 2.2, 0);
  group.add(leftWall);

  [-2.2, 1.4].forEach((wz) => {
    const windowGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.1, 1.6),
      new THREE.MeshBasicMaterial({ color: 0xfef3c7 })
    );
    windowGlow.rotation.y = Math.PI / 2;
    windowGlow.position.set(-6.62, 2.4, wz);
    group.add(windowGlow);
  });

  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4.4, 11), wallCreamMat);
  rightWall.position.set(6.8, 2.2, 0);
  group.add(rightWall);

  // Back wall closes the room so the opening cutscene can dolly freely inside it.
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(14, 4.4, 0.3), wallCreamMat);
  backWall.position.set(0, 2.2, 5.6);
  group.add(backWall);
  const backWainscot = new THREE.Mesh(new THREE.BoxGeometry(14, 1.0, 0.33), tealTrimMat);
  backWainscot.position.set(0, 0.5, 5.59);
  group.add(backWainscot);

  // Wall clock (back wall) and a framed geometric-star panel above the chalkboard.
  const clockFace = new THREE.Mesh(
    new THREE.CylinderGeometry(0.34, 0.34, 0.06, 20),
    new THREE.MeshStandardMaterial({ color: 0xfaf5e8, roughness: 0.6 })
  );
  clockFace.rotation.x = Math.PI / 2;
  clockFace.position.set(0, 3.5, 5.4);
  group.add(clockFace);
  const clockHands = new THREE.Mesh(
    new THREE.BoxGeometry(0.04, 0.26, 0.02),
    new THREE.MeshBasicMaterial({ color: 0x2a1a10 })
  );
  clockHands.position.set(0, 3.55, 5.36);
  group.add(clockHands);

  const starPanel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.62, 0.62, 0.08, 8),
    new THREE.MeshStandardMaterial({ color: 0x1e6b7b, roughness: 0.6, flatShading: true })
  );
  starPanel.rotation.x = Math.PI / 2;
  starPanel.position.set(0, 3.92, -5.0);
  group.add(starPanel);
  const starCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.4, 0.4, 0.1, 8),
    new THREE.MeshStandardMaterial({ color: 0xd4a853, roughness: 0.45, metalness: 0.4, flatShading: true })
  );
  starCore.rotation.x = Math.PI / 2;
  starCore.rotation.z = Math.PI / 8;
  starCore.position.set(0, 3.92, -4.97);
  group.add(starCore);

  // Bookshelf with colourful kitab spines on the right wall.
  const shelf = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 2.4, 3.0),
    new THREE.MeshStandardMaterial({ color: 0x6b4426, roughness: 0.8, flatShading: true })
  );
  shelf.position.set(6.45, 1.2, 1.6);
  shelf.castShadow = true;
  group.add(shelf);
  const spineColors = [0x1e6b7b, 0xb45309, 0x7c2d12, 0x14532d, 0xd4a853];
  for (let row = 0; row < 3; row += 1) {
    for (let i = 0; i < 9; i += 1) {
      const spine = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 0.5, 0.2),
        new THREE.MeshStandardMaterial({
          color: spineColors[(i + row) % spineColors.length],
          roughness: 0.7,
        })
      );
      spine.position.set(6.18, 0.55 + row * 0.7, 0.3 + i * 0.32);
      group.add(spine);
    }
  }

  const board = new THREE.Mesh(
    new THREE.BoxGeometry(5.6, 2.4, 0.12),
    new THREE.MeshStandardMaterial({
      map: textures.chalkboard,
      color: 0xffffff,
      roughness: 0.78,
    })
  );
  board.position.set(0, 2.5, -5.0);
  group.add(board);

  const teacherDesk = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.85, 0.95), woodDeskMat);
  teacherDesk.position.set(2.3, 0.425, -3.5);
  teacherDesk.castShadow = true;
  group.add(teacherDesk);

  const teacherRig = createNpcScholar3D({
    id: 'ustadzah_salma',
    name: 'Ustadzah Salma',
    role: 'Guru SKI',
    era: 'Kelas VIII MTs',
    district: 'pusat_pendidikan',
    x: 0,
    y: 0,
    primaryColor: '#1E6B7B',
    accentColor: '#D4A853',
    turbanColor: '#FAF5E8',
    skinTone: '#DCA985',
    hasBeard: false,
    isFemale: true,
    defaultDialogueId: 'ch4_pendidikan',
    greetingHint: '',
  });
  teacherRig.root.position.set(-2.0, 0, -3.5);
  if (teacherRig.markerMesh) teacherRig.markerMesh.visible = false;
  group.add(teacherRig.root);

  const deskPositions: Array<[number, number]> = [
    [-3.0, -1.2], [0, -1.2], [3.0, -1.2],
    [-3.0, 1.5], [0, 1.5], [3.0, 1.5],
  ];
  deskPositions.forEach(([dx, dz], idx) => {
    const deskTop = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 0.85), woodDeskMat);
    deskTop.position.set(dx, 0.78, dz);
    deskTop.castShadow = true;
    deskTop.receiveShadow = true;
    group.add(deskTop);

    [
      [-0.6, -0.34],
      [0.6, -0.34],
      [-0.6, 0.34],
      [0.6, 0.34],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.78, 0.07), frameWoodMat);
      leg.position.set(dx + lx, 0.39, dz + lz);
      group.add(leg);
    });

    const chairOffsetZ = idx === 1 ? 0.98 : 0.72;
    const chairSeat = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.07, 0.55), woodDeskMat);
    chairSeat.position.set(dx, 0.45, dz + chairOffsetZ);
    group.add(chairSeat);

    const chairBack = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.5, 0.07), woodDeskMat);
    chairBack.position.set(dx, 0.72, dz + chairOffsetZ + 0.24);
    group.add(chairBack);

    if (idx !== 1) {
      const book = new THREE.Mesh(
        new THREE.BoxGeometry(0.38, 0.06, 0.28),
        new THREE.MeshStandardMaterial({
          color: idx % 2 === 0 ? 0x1e6b7b : 0xb45309,
          roughness: 0.75,
        })
      );
      book.position.set(dx - 0.18, 0.85, dz);
      group.add(book);
    }
  });

  const studentRig = createStudentCharacter3D(playerGender);
  studentRig.root.position.set(0, 0, -0.58);
  studentRig.root.rotation.y = Math.PI;
  group.add(studentRig.root);

  const artifactGroup = new THREE.Group();
  artifactGroup.position.set(0, 0.94, -1.2);
  const scroll = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.06, 0.44, 8),
    new THREE.MeshStandardMaterial({
      color: 0xfde68a,
      emissive: 0xd97706,
      emissiveIntensity: 0.4,
      roughness: 0.4,
    })
  );
  scroll.rotation.z = Math.PI / 2;
  artifactGroup.add(scroll);

  const astrolabe = new THREE.Mesh(
    new THREE.TorusGeometry(0.14, 0.025, 6, 14),
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.7,
      metalness: 0.7,
      roughness: 0.25,
    })
  );
  astrolabe.position.set(0, 0.14, 0);
  artifactGroup.add(astrolabe);
  group.add(artifactGroup);

  const portalGroup = new THREE.Group();
  portalGroup.position.set(0, 0.08, -0.58);
  portalGroup.visible = false;

  const portalOuterRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.15, 0.065, 8, 28),
    new THREE.MeshBasicMaterial({ color: 0x14b8a6, transparent: true, opacity: 0.9 })
  );
  portalOuterRing.rotation.x = Math.PI / 2;

  const portalInnerRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.85, 0.05, 8, 24),
    new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.95 })
  );
  portalInnerRing.rotation.x = Math.PI / 2;

  const portalCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 0.95, 2.8, 18, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x5eead4,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  portalCore.position.y = 1.4;

  portalGroup.add(portalOuterRing, portalInnerRing, portalCore);
  group.add(portalGroup);

  return {
    group,
    studentRig,
    teacherRig,
    artifactGroup,
    portalGroup,
    portalInnerRing,
    portalOuterRing,
    portalCore,
  };
}
