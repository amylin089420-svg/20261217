import * as THREE from 'three';

// ==========================================
// 1. 基本場景、相機與渲染器設定
// ==========================================
const container = document.getElementById('canvas-container');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb); // 天空藍背景
scene.fog = new THREE.Fog(0x87ceeb, 25, 65); // 遠景霧氣

const camera = new THREE.PerspectiveCamera(
  60,
  window.innerWidth / window.innerHeight,
  0.1,
  1000
);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
container.appendChild(renderer.domElement);

// 燈光設定
const ambientLight = new THREE.AmbientLight(0xffffff, 0.65);
scene.add(ambientLight);

const dirLight = new THREE.DirectionalLight(0xffffff, 0.85);
dirLight.position.set(15, 28, 12);
dirLight.castShadow = true;
dirLight.shadow.mapSize.width = 2048;
dirLight.shadow.mapSize.height = 2048;
dirLight.shadow.camera.near = 1;
dirLight.shadow.camera.far = 70;
const d = 24;
dirLight.shadow.camera.left = -d;
dirLight.shadow.camera.right = d;
dirLight.shadow.camera.top = d;
dirLight.shadow.camera.bottom = -d;
scene.add(dirLight);

// 碰撞箱與動態實體清單
const colliders = [];
const movingEntities = [];
const stalls = [];
const animatedProps = [];

// ==========================================
// 2. 建立 40×40 草地與十字道路
// ==========================================
const groundSize = 40;
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(groundSize, groundSize),
  new THREE.MeshLambertMaterial({ color: 0x5cb85c })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// 十字道路（南北向 + 東西向）
const roadMat = new THREE.MeshLambertMaterial({ color: 0x44444c });
const roadV = new THREE.Mesh(new THREE.BoxGeometry(5, 0.05, groundSize), roadMat);
roadV.position.y = 0.025;
roadV.receiveShadow = true;
scene.add(roadV);

const roadH = new THREE.Mesh(new THREE.BoxGeometry(groundSize, 0.05, 5), roadMat);
roadH.position.y = 0.025;
roadH.receiveShadow = true;
scene.add(roadH);

// 道路中央白色虛線
const lineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
for (let i = -18; i <= 18; i += 4) {
  if (Math.abs(i) < 3) continue;
  const dashV = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.06, 1.8), lineMat);
  dashV.position.set(0, 0.03, i);
  scene.add(dashV);

  const dashH = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.06, 0.25), lineMat);
  dashH.position.set(i, 0.03, 0);
  scene.add(dashH);
}

// ==========================================
// 3. 建立一般房子（4 棟不同顏色：方塊 + 四角錐屋頂）
// ==========================================
function createHouse(x, z, wallColor, roofColor, width = 5, height = 4, depth = 5) {
  const house = new THREE.Group();
  house.position.set(x, 0, z);

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(width, height, depth),
    new THREE.MeshLambertMaterial({ color: wallColor })
  );
  body.position.y = height / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  house.add(body);

  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(Math.max(width, depth) * 0.78, 2.8, 4),
    new THREE.MeshLambertMaterial({ color: roofColor })
  );
  roof.position.y = height + 1.4;
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;
  house.add(roof);

  scene.add(house);

  colliders.push({
    minX: x - width / 2,
    maxX: x + width / 2,
    minZ: z - depth / 2,
    maxZ: z + depth / 2,
  });
}

createHouse(-11, -11, 0xffe4b5, 0xd9534f);
createHouse(-11, 11, 0xb0e0e6, 0x337ab7);
createHouse(11, 11, 0xfffacd, 0xf0ad4e);
createHouse(-13, -15, 0xe6e6fa, 0x5cb85c, 4.5, 3.6, 4.5);

// ==========================================
// 4. 建立 8 棵樹
// ==========================================
function createTree(x, z) {
  const tree = new THREE.Group();
  tree.position.set(x, 0, z);

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.4, 1.8, 8),
    new THREE.MeshLambertMaterial({ color: 0x8b4513 })
  );
  trunk.position.y = 0.9;
  trunk.castShadow = true;
  tree.add(trunk);

  const leaves = new THREE.Mesh(
    new THREE.ConeGeometry(1.5, 3.2, 8),
    new THREE.MeshLambertMaterial({ color: 0x228b22 })
  );
  leaves.position.y = 2.8;
  leaves.castShadow = true;
  tree.add(leaves);

  scene.add(tree);

  colliders.push({
    minX: x - 0.5,
    maxX: x + 0.5,
    minZ: z - 0.5,
    maxZ: z + 0.5,
  });
}

const treePositions = [
  [-5.5, -5.5], [5.5, 5.5], [-5.5, 5.5], [16.5, -5],
  [-16.5, 5], [-16.5, -5], [5.5, 15.5], [-5.5, 15.5],
];
treePositions.forEach(([tx, tz]) => createTree(tx, tz));

// ==========================================
// 5. 建立「電玩店」（深紫色大房子 + 霓虹招牌 + 可旋轉的門）
// ==========================================
const arcadeX = 11;
const arcadeZ = -10;
const arcadeW = 7;
const arcadeH = 5.5;
const arcadeD = 6;

const arcadeGroup = new THREE.Group();
arcadeGroup.position.set(arcadeX, 0, arcadeZ);
scene.add(arcadeGroup);

const arcadeBody = new THREE.Mesh(
  new THREE.BoxGeometry(arcadeW, arcadeH, arcadeD),
  new THREE.MeshLambertMaterial({ color: 0x3b185f })
);
arcadeBody.position.y = arcadeH / 2;
arcadeBody.castShadow = true;
arcadeBody.receiveShadow = true;
arcadeGroup.add(arcadeBody);

const arcadeRoof = new THREE.Mesh(
  new THREE.BoxGeometry(arcadeW + 0.4, 0.4, arcadeD + 0.4),
  new THREE.MeshLambertMaterial({ color: 0x240b36 })
);
arcadeRoof.position.y = arcadeH + 0.2;
arcadeGroup.add(arcadeRoof);

function createSignTexture(text, bgColor = '#190a28', textColor = '#ff77cc', borderColor = '#ff4fb8') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, canvas.width - 20, canvas.height - 20);

  ctx.font = 'bold 64px "Microsoft JhengHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = borderColor;
  ctx.shadowBlur = 18;
  ctx.fillStyle = textColor;
  ctx.fillText(text, canvas.width / 2, canvas.height / 2);

  return new THREE.CanvasTexture(canvas);
}

const signMesh = new THREE.Mesh(
  new THREE.BoxGeometry(5.6, 1.8, 0.3),
  new THREE.MeshBasicMaterial({ map: createSignTexture('GAME 電玩店') })
);
signMesh.position.set(0, arcadeH + 1.3, arcadeD / 2 - 0.3);
arcadeGroup.add(signMesh);

// 門框黑色內部
const doorWidth = 1.6;
const doorHeight = 2.6;
const doorBack = new THREE.Mesh(
  new THREE.PlaneGeometry(doorWidth, doorHeight),
  new THREE.MeshBasicMaterial({ color: 0x050208 })
);
doorBack.position.set(0, doorHeight / 2, arcadeD / 2 + 0.02);
arcadeGroup.add(doorBack);

// 門的旋轉軸心（樞紐放在門的左側邊緣）
const doorPivot = new THREE.Group();
doorPivot.position.set(-doorWidth / 2, 0, arcadeD / 2 + 0.05);
arcadeGroup.add(doorPivot);

const doorMesh = new THREE.Mesh(
  new THREE.BoxGeometry(doorWidth, doorHeight, 0.12),
  new THREE.MeshLambertMaterial({ color: 0xff1493 })
);
doorMesh.position.set(doorWidth / 2, doorHeight / 2, 0);
doorPivot.add(doorMesh);

const knob = new THREE.Mesh(
  new THREE.SphereGeometry(0.1, 12, 12),
  new THREE.MeshLambertMaterial({ color: 0xffd700 })
);
knob.position.set(doorWidth - 0.25, doorHeight / 2, 0.12);
doorPivot.add(knob);

const doorWorldPos = new THREE.Vector3(arcadeX, 0, arcadeZ + arcadeD / 2);

colliders.push({
  minX: arcadeX - arcadeW / 2,
  maxX: arcadeX + arcadeW / 2,
  minZ: arcadeZ - arcadeD / 2,
  maxZ: arcadeZ + arcadeD / 2,
});

// ==========================================
// 6. 精緻人形建構器（統一正面朝 +Z，臉、瀏海、帽沿與前進方向一致）
// ==========================================
/**
 * 座標約定：
 * 角色本地座標 +Z 為「正前方」，-Z 為「正後方」。
 * 眼睛、瀏海、帽沿、鞋尖都放在 +Z 側，確保角色面向哪裡、眼睛就看向哪裡。
 */
function buildStyledPerson(opts) {
  const {
    shirtColor = 0x1e90ff,
    vestColor = 0xffb300,
    pantsColor = 0x2f4f4f,
    shoeColor = 0x4e342e,
    hairColor = 0x4a2c18,
    hairStyle = 'short',
    hatColor = null,
    scale = 1,
  } = opts;

  const person = new THREE.Group();
  person.scale.setScalar(scale);

  const skinMat = new THREE.MeshLambertMaterial({ color: 0xffdbac });
  const shirtMat = new THREE.MeshLambertMaterial({ color: shirtColor });
  const vestMat = new THREE.MeshLambertMaterial({ color: vestColor });
  const pantsMat = new THREE.MeshLambertMaterial({ color: pantsColor });
  const shoeMat = new THREE.MeshLambertMaterial({ color: shoeColor });
  const hairMat = new THREE.MeshLambertMaterial({ color: hairColor });

  // 身體主體（上衣）
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.92, 0.42), shirtMat);
  torso.position.y = 1.28;
  torso.castShadow = true;
  person.add(torso);

  // 外套/背心左右側片與衣領，讓衣服更有層次
  const leftVest = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.94, 0.46), vestMat);
  leftVest.position.set(-0.28, 1.28, 0);
  leftVest.castShadow = true;
  person.add(leftVest);

  const rightVest = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.94, 0.46), vestMat);
  rightVest.position.set(0.28, 1.28, 0);
  rightVest.castShadow = true;
  person.add(rightVest);

  // 腰帶與金色扣環（朝 +Z 前方）
  const belt = new THREE.Mesh(
    new THREE.BoxGeometry(0.82, 0.14, 0.47),
    new THREE.MeshLambertMaterial({ color: 0x3e2723 })
  );
  belt.position.y = 0.86;
  person.add(belt);

  const buckle = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.16, 0.06),
    new THREE.MeshLambertMaterial({ color: 0xffd54f })
  );
  buckle.position.set(0, 0.86, 0.24);
  person.add(buckle);

  // 頭部群組（包含臉、立體頭髮與可選帽子）
  const headGroup = new THREE.Group();
  headGroup.position.y = 2.12;
  person.add(headGroup);

  const face = new THREE.Mesh(new THREE.SphereGeometry(0.37, 16, 16), skinMat);
  face.castShadow = true;
  headGroup.add(face);

  // 雙眼（放在 +Z 正前方）
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1b1b1b });
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), eyeMat);
  eyeL.position.set(-0.13, 0.03, 0.35);
  const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), eyeMat);
  eyeR.position.set(0.13, 0.03, 0.35);
  headGroup.add(eyeL, eyeR);

  // 立體頭髮群組
  const hairGroup = new THREE.Group();
  headGroup.add(hairGroup);

  // 後腦勺與頭頂髮層（略往 -Z 後腦勺包覆）
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.39, 16, 16, 0, Math.PI * 2, 0, Math.PI * 0.65),
    hairMat
  );
  hairCap.position.set(0, 0.03, -0.04);
  hairCap.rotation.x = -0.25;
  hairCap.castShadow = true;
  hairGroup.add(hairCap);

  // 前額瀏海（放在 +Z 額頭前緣）
  for (let i = -2; i <= 2; i++) {
    const bang = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.16, 0.1), hairMat);
    bang.position.set(i * 0.12, 0.16, 0.34);
    bang.rotation.x = 0.2;
    hairGroup.add(bang);
  }

  // 依髮型增加側髮或髮束
  if (hairStyle === 'bob') {
    const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.45, 0.34), hairMat);
    sideL.position.set(-0.35, -0.08, 0.02);
    const sideR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.45, 0.34), hairMat);
    sideR.position.set(0.35, -0.08, 0.02);
    hairGroup.add(sideL, sideR);
  } else if (hairStyle === 'spiky') {
    for (let i = -1; i <= 1; i++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.26, 6), hairMat);
      spike.position.set(i * 0.18, 0.42, 0.02);
      spike.rotation.z = -i * 0.25;
      hairGroup.add(spike);
    }
  }

  // 若有指定帽子，戴在頭頂（帽沿朝 +Z 前方）
  if (hatColor !== null) {
    const hatMat = new THREE.MeshLambertMaterial({ color: hatColor });
    const hatCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.41, 0.22, 16), hatMat);
    hatCrown.position.set(0, 0.32, 0.02);
    hatCrown.castShadow = true;
    const hatBrim = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.06, 0.34), hatMat);
    hatBrim.position.set(0, 0.23, 0.32);
    headGroup.add(hatCrown, hatBrim);
  }

  // 手臂建構（右側手臂加上可拿取商品的掛載點 heldPropAnchor）
  let heldPropAnchor = null;

  function createArm(side) {
    const sign = side === 'left' ? -1 : 1;
    const pivot = new THREE.Group();
    pivot.position.set(sign * 0.54, 1.68, 0);

    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 0.28, 10), vestMat);
    sleeve.position.y = -0.1;
    sleeve.castShadow = true;
    pivot.add(sleeve);

    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.09, 0.62, 10), skinMat);
    arm.position.y = -0.42;
    arm.castShadow = true;
    pivot.add(arm);

    if (side === 'right') {
      heldPropAnchor = new THREE.Group();
      // 放在右手掌前方，讓商品真的拿在手上並朝前展示
      heldPropAnchor.position.set(0, -0.72, 0.14);
      pivot.add(heldPropAnchor);
    }

    person.add(pivot);
    return pivot;
  }

  // 腿部建構（鞋尖朝 +Z 前方）
  function createLeg(side) {
    const sign = side === 'left' ? -1 : 1;
    const pivot = new THREE.Group();
    pivot.position.set(sign * 0.22, 0.82, 0);

    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.68, 10), pantsMat);
    leg.position.y = -0.34;
    leg.castShadow = true;
    pivot.add(leg);

    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.34), shoeMat);
    shoe.position.set(0, -0.73, 0.05);
    shoe.castShadow = true;
    pivot.add(shoe);

    person.add(pivot);
    return pivot;
  }

  return {
    root: person,
    headGroup,
    hairGroup,
    leftArm: createArm('left'),
    rightArm: createArm('right'),
    leftLeg: createLeg('left'),
    rightLeg: createLeg('right'),
    heldPropAnchor,
  };
}

// ==========================================
// 7. 建立商品/原物料 3D 模型（可用於攤位桌面或拿在主角手上）
// ==========================================
function createPropModel(kind, scale = 1) {
  const g = new THREE.Group();
  g.scale.setScalar(scale);

  if (kind === 'bobaCup') {
    const cup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.11, 0.34, 12),
      new THREE.MeshLambertMaterial({ color: 0xd7ccc8 })
    );
    cup.position.y = 0.17;
    const lid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.15, 0.05, 12),
      new THREE.MeshLambertMaterial({ color: 0xffb300 })
    );
    lid.position.y = 0.35;
    const straw = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 0.22, 8),
      new THREE.MeshLambertMaterial({ color: 0x3e2723 })
    );
    straw.position.set(0.03, 0.46, 0);
    straw.rotation.z = -0.15;
    g.add(cup, lid, straw);
  } else if (kind === 'tapiocaJar') {
    const jar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 0.28, 12),
      new THREE.MeshLambertMaterial({ color: 0x4e342e })
    );
    jar.position.y = 0.14;
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.15, 0.06, 12),
      new THREE.MeshLambertMaterial({ color: 0x795548 })
    );
    cap.position.y = 0.3;
    g.add(jar, cap);
  } else if (kind === 'teaCan') {
    const can = new THREE.Mesh(
      new THREE.CylinderGeometry(0.13, 0.13, 0.3, 12),
      new THREE.MeshLambertMaterial({ color: 0x558b2f })
    );
    can.position.y = 0.15;
    g.add(can);
  } else if (kind === 'cornStick') {
    const cob = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.09, 0.34, 10),
      new THREE.MeshLambertMaterial({ color: 0xffca28 })
    );
    cob.rotation.z = Math.PI / 2;
    cob.position.y = 0.12;
    const stick = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 0.22, 8),
      new THREE.MeshLambertMaterial({ color: 0xd7ccc8 })
    );
    stick.rotation.z = Math.PI / 2;
    stick.position.set(-0.24, 0.12, 0);
    g.add(cob, stick);
  } else if (kind === 'saucePot') {
    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.12, 0.22, 12),
      new THREE.MeshLambertMaterial({ color: 0xbf360c })
    );
    pot.position.y = 0.11;
    g.add(pot);
  } else if (kind === 'cornKernel') {
    const pile = new THREE.Mesh(
      new THREE.ConeGeometry(0.18, 0.2, 10),
      new THREE.MeshLambertMaterial({ color: 0xffeb3b })
    );
    pile.position.y = 0.1;
    g.add(pile);
  } else if (kind === 'iceCreamCone') {
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(0.13, 0.28, 12),
      new THREE.MeshLambertMaterial({ color: 0xd49a6a })
    );
    cone.rotation.x = Math.PI;
    cone.position.y = 0.14;
    const scoop = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 12, 12),
      new THREE.MeshLambertMaterial({ color: 0xf48fb1 })
    );
    scoop.position.y = 0.34;
    g.add(cone, scoop);
  } else if (kind === 'milkBottle') {
    const bottle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.13, 0.32, 12),
      new THREE.MeshLambertMaterial({ color: 0xffffff })
    );
    bottle.position.y = 0.16;
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.07, 0.06, 12),
      new THREE.MeshLambertMaterial({ color: 0x29b6f6 })
    );
    cap.position.y = 0.34;
    g.add(bottle, cap);
  } else {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.22, 0.22),
      new THREE.MeshLambertMaterial({ color: 0xffa726 })
    );
    box.position.y = 0.11;
    g.add(box);
  }

  return g;
}

// ==========================================
// 8. 建立可互動攤販（含 3D 商品與原物料模型 + 手持體驗）
// ==========================================
function createStall(config) {
  const { x, z, rotY, title, colorHex, propKinds, items } = config;
  const stall = new THREE.Group();
  stall.position.set(x, 0, z);
  stall.rotation.y = rotY;

  const counter = new THREE.Mesh(
    new THREE.BoxGeometry(2.8, 1.1, 1.3),
    new THREE.MeshLambertMaterial({ color: 0x8d5524 })
  );
  counter.position.y = 0.55;
  counter.castShadow = true;
  stall.add(counter);

  const poleGeo = new THREE.CylinderGeometry(0.06, 0.06, 2.5, 8);
  const poleMat = new THREE.MeshLambertMaterial({ color: 0xdddddd });
  const p1 = new THREE.Mesh(poleGeo, poleMat);
  p1.position.set(-1.3, 1.25, -0.55);
  const p2 = new THREE.Mesh(poleGeo, poleMat);
  p2.position.set(1.3, 1.25, -0.55);
  stall.add(p1, p2);

  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(3.1, 0.22, 1.8),
    new THREE.MeshLambertMaterial({ color: colorHex })
  );
  roof.position.set(0, 2.5, 0);
  roof.rotation.x = 0.15;
  roof.castShadow = true;
  stall.add(roof);

  const board = new THREE.Mesh(
    new THREE.BoxGeometry(2.5, 0.65, 0.12),
    new THREE.MeshBasicMaterial({ map: createSignTexture(title, '#fff8e1', '#d84315', '#ff9800') })
  );
  board.position.set(0, 2.92, 0.7);
  stall.add(board);

  // 攤車桌面上擺放 3 件商品/原物料模型
  const offsetsX = [-0.85, 0, 0.85];
  propKinds.forEach((kind, idx) => {
    const prop = createPropModel(kind, 1);
    prop.position.set(offsetsX[idx] ?? 0, 1.1, 0.22);
    stall.add(prop);
    animatedProps.push({
      mesh: prop,
      baseY: 1.1,
      phase: idx * 1.4,
    });
  });

  // 攤位店員（使用 buildStyledPerson，正面朝 +Z）
  const clerk = buildStyledPerson({
    shirtColor: 0xffffff,
    vestColor: colorHex,
    pantsColor: 0x455a64,
    hairColor: 0x3e2723,
    hairStyle: 'bob',
    scale: 0.92,
  });
  clerk.root.position.set(0, 0, -0.95);
  stall.add(clerk.root);

  scene.add(stall);

  colliders.push({
    minX: x - 1.5,
    maxX: x + 1.5,
    minZ: z - 0.85,
    maxZ: z + 0.85,
  });

  stalls.push({
    title,
    items,
    interactPos: new THREE.Vector3(x, 0, z),
  });
}

createStall({
  x: -5.5,
  z: -3.8,
  rotY: 0,
  title: '珍珠奶茶手作攤',
  colorHex: 0xffb300,
  propKinds: ['bobaCup', 'tapiocaJar', 'teaCan'],
  items: [
    {
      type: 'product',
      propKind: 'bobaCup',
      tag: '手持體驗',
      name: '黑糖珍珠奶茶',
      desc: '【手持體驗中】你把黑糖珍珠奶茶拿在手上囉！喝下一口冰涼珍奶，Q彈珍珠與茶香在嘴裡散開，感受手搖飲的魅力。',
    },
    {
      type: 'raw',
      propKind: 'tapiocaJar',
      tag: '原物料學習',
      name: '木薯粉圓（珍珠）',
      desc: '【原物料認識】手拿木薯粉圓罐：珍珠主要原料是「樹薯澱粉」（木薯粉），搭配黑糖熬煮，需要控制火候與燜煮時間才能Q彈不軟爛。',
    },
    {
      type: 'raw',
      propKind: 'teaCan',
      tag: '原物料學習',
      name: '紅茶茶葉',
      desc: '【原物料認識】手拿紅茶茶葉罐：茶葉經過萎凋、揉捻與「全發酵」製成紅茶，茶湯紅豔、香氣濃郁，最適合與牛奶搭配成奶茶。',
    },
  ],
});

createStall({
  x: 5.5,
  z: -3.8,
  rotY: 0,
  title: '碳烤玉米小攤',
  colorHex: 0xef5350,
  propKinds: ['cornStick', 'saucePot', 'cornKernel'],
  items: [
    {
      type: 'product',
      propKind: 'cornStick',
      tag: '手持體驗',
      name: '醬燒碳烤玉米',
      desc: '【手持體驗中】你拿著剛烤好的醬燒玉米棒！刷上鹹甜醬汁在炭火上烤出焦香，咬下去飽滿多汁。',
    },
    {
      type: 'raw',
      propKind: 'cornKernel',
      tag: '原物料學習',
      name: '糯玉米 vs 甜玉米',
      desc: '【原物料認識】手拿玉米粒：台灣烤玉米常用「糯玉米」，澱粉比例高、口感Q黏；甜玉米則糖分高、顆粒脆嫩，兩者口感大不同。',
    },
    {
      type: 'raw',
      propKind: 'saucePot',
      tag: '原物料學習',
      name: '秘製醬油蒜蓉醬',
      desc: '【原物料認識】手拿刷醬罐：以釀造醬油為基底，加入蒜泥、糖與香料調配，加熱後糖分焦糖化，能讓烤玉米增添誘人香氣。',
    },
  ],
});

createStall({
  x: -5.5,
  z: 3.8,
  rotY: Math.PI,
  title: '手作冰淇淋車',
  colorHex: 0x42a5f5,
  propKinds: ['iceCreamCone', 'milkBottle', 'vanillaBox'],
  items: [
    {
      type: 'product',
      propKind: 'iceCreamCone',
      tag: '手持體驗',
      name: '草莓甜筒冰淇淋',
      desc: '【手持體驗中】你拿著草莓甜筒冰淇淋！酥脆餅乾甜筒搭配綿密冰涼的冰淇淋，酸甜清爽超消暑。',
    },
    {
      type: 'raw',
      propKind: 'milkBottle',
      tag: '原物料學習',
      name: '生乳與鮮奶油',
      desc: '【原物料認識】手拿鮮乳瓶：鮮乳提供乳香與水分，鮮奶油則帶來滑順濃郁口感；低溫攪拌打入細微空氣，冰淇淋才不會變成硬冰塊。',
    },
    {
      type: 'raw',
      propKind: 'vanillaBox',
      tag: '原物料學習',
      name: '天然果泥與香草',
      desc: '【原物料認識】手拿天然風味原料：新鮮草莓果泥或香草籽能賦予自然香氣，讓味道更有層次。',
    },
  ],
});

// ==========================================
// 9. 建立可愛動物（貓、狗、兔子，正面朝 +Z 前進方向）
// ==========================================
function createAnimal(type, startPos, endPos, speed = 1.6) {
  const group = new THREE.Group();
  const bodyColor =
    type === 'cat' ? 0xf5a623 :
    type === 'dog' ? 0xa0522d :
    0xffffff;

  const mat = new THREE.MeshLambertMaterial({ color: bodyColor });
  const accentMat = new THREE.MeshLambertMaterial({
    color: type === 'cat' ? 0xffe082 : type === 'dog' ? 0xff5252 : 0xffb6c1,
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.36, 0.66), mat);
  body.position.y = 0.32;
  body.castShadow = true;
  group.add(body);

  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.49, 0.08, 0.22), accentMat);
  collar.position.set(0, 0.44, 0.24);
  group.add(collar);

  // 頭部放在 +Z 前方
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.35, 0.4), mat);
  head.position.set(0, 0.58, 0.36);
  head.castShadow = true;
  group.add(head);

  // 眼睛放在 +Z 最前端
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x111111 });
  const e1 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.05), eyeMat);
  e1.position.set(-0.11, 0.62, 0.56);
  const e2 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.05), eyeMat);
  e2.position.set(0.11, 0.62, 0.56);
  group.add(e1, e2);

  const earGroup = new THREE.Group();
  earGroup.position.set(0, 0.74, 0.34);
  group.add(earGroup);

  if (type === 'rabbit') {
    const earGeo = new THREE.BoxGeometry(0.09, 0.38, 0.09);
    const lEar = new THREE.Mesh(earGeo, mat);
    lEar.position.set(-0.1, 0.18, 0);
    const rEar = new THREE.Mesh(earGeo, mat);
    rEar.position.set(0.1, 0.18, 0);
    earGroup.add(lEar, rEar);
  } else {
    const earGeo = new THREE.ConeGeometry(0.1, 0.2, 4);
    const lEar = new THREE.Mesh(earGeo, mat);
    lEar.position.set(-0.12, 0.08, 0);
    const rEar = new THREE.Mesh(earGeo, mat);
    rEar.position.set(0.12, 0.08, 0);
    earGroup.add(lEar, rEar);
  }

  // 尾巴放在 -Z 後方
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.44, -0.34);
  const tailMesh = new THREE.Mesh(
    type === 'rabbit' ? new THREE.SphereGeometry(0.11, 8, 8) : new THREE.BoxGeometry(0.08, 0.08, 0.32),
    type === 'rabbit' ? accentMat : mat
  );
  if (type !== 'rabbit') {
    tailMesh.position.set(0, 0.06, -0.14);
    tailMesh.rotation.x = 0.4;
  }
  tailPivot.add(tailMesh);
  group.add(tailPivot);

  group.position.copy(startPos);
  scene.add(group);

  movingEntities.push({
    mesh: group,
    type,
    start: startPos.clone(),
    end: endPos.clone(),
    toEnd: true,
    speed,
    phase: Math.random() * Math.PI * 2,
    earGroup,
    tailPivot,
  });
}

createAnimal('cat', new THREE.Vector3(-8, 0, 1.5), new THREE.Vector3(-1, 0, 1.5), 1.4);
createAnimal('dog', new THREE.Vector3(2, 0, 1.6), new THREE.Vector3(9, 0, 1.6), 2.1);
createAnimal('rabbit', new THREE.Vector3(-3.5, 0, 7), new THREE.Vector3(-3.5, 0, 14), 1.8);
createAnimal('rabbit', new THREE.Vector3(4, 0, 6.5), new THREE.Vector3(8, 0, 9.5), 1.5);
createAnimal('cat', new THREE.Vector3(7, 0, -5), new THREE.Vector3(14, 0, -5), 1.3);
createAnimal('dog', new THREE.Vector3(-14, 0, -1), new THREE.Vector3(-14, 0, 7), 1.9);

// ==========================================
// 10. 建立多位小鎮路人（正面朝 +Z 前進方向，從起點走到終點折返）
// ==========================================
function createWalkerNPC(styleOpts, startPos, endPos, speed = 2.0) {
  const rig = buildStyledPerson({ ...styleOpts, scale: 0.95 });
  rig.root.position.copy(startPos);
  scene.add(rig.root);

  movingEntities.push({
    mesh: rig.root,
    type: 'npc',
    start: startPos.clone(),
    end: endPos.clone(),
    toEnd: true,
    speed,
    phase: Math.random() * Math.PI * 2,
    lArm: rig.leftArm,
    rArm: rig.rightArm,
    lLeg: rig.leftLeg,
    rLeg: rig.rightLeg,
    hairGroup: rig.hairGroup,
  });
}

createWalkerNPC(
  { shirtColor: 0xf48fb1, vestColor: 0xe91e63, pantsColor: 0x3949ab, hairColor: 0x5d4037, hairStyle: 'bob' },
  new THREE.Vector3(-16, 0, -1.6),
  new THREE.Vector3(16, 0, -1.6),
  2.1
);
createWalkerNPC(
  { shirtColor: 0x80deea, vestColor: 0x00838f, pantsColor: 0x37474f, hairColor: 0x212121, hairStyle: 'spiky' },
  new THREE.Vector3(15, 0, 1.5),
  new THREE.Vector3(-15, 0, 1.5),
  1.8
);
createWalkerNPC(
  { shirtColor: 0xce93d8, vestColor: 0x7b1fa2, pantsColor: 0x283593, hairColor: 0x6d4c41, hairStyle: 'bob' },
  new THREE.Vector3(-1.5, 0, -16),
  new THREE.Vector3(-1.5, 0, 16),
  2.2
);
createWalkerNPC(
  { shirtColor: 0xa5d6a7, vestColor: 0x2e7d32, pantsColor: 0x4e342e, hairColor: 0x3e2723, hairStyle: 'short' },
  new THREE.Vector3(1.5, 0, 14),
  new THREE.Vector3(1.5, 0, -14),
  1.9
);

// ==========================================
// 11. 建立主角（正面朝 +Z，面向北方的電玩店方向）
// ==========================================
const playerRig = buildStyledPerson({
  shirtColor: 0x1e90ff,
  vestColor: 0xffb74d,
  pantsColor: 0x2f4f4f,
  shoeColor: 0xd84315,
  hairColor: 0x3e2723,
  hairStyle: 'spiky',
  hatColor: 0xe62e2e,
  scale: 1,
});
const player = playerRig.root;
player.position.set(0, 0, 8);
// 初始朝向 Math.PI，讓 +Z 正面朝向 -Z（北方／電玩店方向），玩家從背後看過去就是同向
player.rotation.y = Math.PI;
scene.add(player);

const leftArm = playerRig.leftArm;
const rightArm = playerRig.rightArm;
const leftLeg = playerRig.leftLeg;
const rightLeg = playerRig.rightLeg;
const hairGroup = playerRig.hairGroup;
const heldPropAnchor = playerRig.heldPropAnchor;

// 手持商品管理函式
function equipPropInHand(propKind) {
  while (heldPropAnchor.children.length > 0) {
    heldPropAnchor.remove(heldPropAnchor.children[0]);
  }
  if (!propKind) return;
  const model = createPropModel(propKind, 1.15);
  model.rotation.x = Math.PI / 2; // 讓杯子/玉米/甜筒自然拿在手上朝前
  heldPropAnchor.add(model);
}

function clearHeldProp() {
  equipPropInHand(null);
}

// ==========================================
// 12. 鍵盤、手機觸控與攤販面板互動控制
// ==========================================
const keys = { up: false, down: false, left: false, right: false };

const promptEl = document.getElementById('prompt');
const stallPanelEl = document.getElementById('stall-panel');
const stallTitleEl = document.getElementById('stall-title');
const stallItemsEl = document.getElementById('stall-items');
const stallDetailEl = document.getElementById('stall-detail');
const stallDropBtn = document.getElementById('stall-drop');
const stallCloseBtn = document.getElementById('stall-close');
const clearBannerEl = document.getElementById('clear-banner');
const fadeOverlayEl = document.getElementById('fade-overlay');
const gameFrameEl = document.getElementById('game-frame');

let gameState = 'explore'; // 'explore' | 'stall' | 'entering' | 'playing' | 'exiting'
let doorAngle = 0;
let stateTimer = 0;
let walkCycle = 0;

function openStallPanel(stall) {
  gameState = 'stall';
  keys.up = keys.down = keys.left = keys.right = false;
  promptEl.style.display = 'none';

  stallTitleEl.textContent = stall.title;
  stallItemsEl.innerHTML = '';
  stallDetailEl.textContent = '點選上方商品或原物料，拿在手上體驗看看並認識它的由來！';

  stall.items.forEach((item, index) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'stall-item-btn';
    btn.innerHTML = `
      <span class="item-tag ${item.type === 'raw' ? 'raw' : ''}">${item.tag}</span>
      <span class="item-name">${item.name}</span>
    `;
    btn.addEventListener('click', () => {
      stallItemsEl.querySelectorAll('.stall-item-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      stallDetailEl.textContent = item.desc;
      // 把對應的商品或原物料拿在主角手上
      equipPropInHand(item.propKind);
    });
    stallItemsEl.appendChild(btn);

    if (index === 0) {
      btn.click();
    }
  });

  stallPanelEl.classList.add('show');
}

function closeStallPanel() {
  stallPanelEl.classList.remove('show');
  if (gameState === 'stall') {
    gameState = 'explore';
  }
}

stallDropBtn.addEventListener('click', () => {
  clearHeldProp();
  stallItemsEl.querySelectorAll('.stall-item-btn').forEach((b) => b.classList.remove('active'));
  stallDetailEl.textContent = '已把商品放回攤位，雙手輕鬆囉！';
});

stallCloseBtn.addEventListener('click', closeStallPanel);

function getNearbyStall() {
  for (const s of stalls) {
    if (player.position.distanceTo(s.interactPos) <= 3.0) {
      return s;
    }
  }
  return null;
}

function handleInteract() {
  if (gameState === 'stall') {
    closeStallPanel();
    return;
  }
  if (gameState !== 'explore') return;

  if (player.position.distanceTo(doorWorldPos) <= 2.2) {
    clearHeldProp(); // 走進電玩店前先放下手上的食物/飲料
    gameState = 'entering';
    stateTimer = 0;
    promptEl.style.display = 'none';
    closeStallPanel();
    // 朝向 -Z（北方／電玩店門口）
    player.rotation.y = Math.PI;
    player.position.x = arcadeX;
    player.position.z = arcadeZ + arcadeD / 2 + 1.6;
    return;
  }

  const nearStall = getNearbyStall();
  if (nearStall) {
    openStallPanel(nearStall);
  }
}

window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape' && gameState === 'stall') {
    closeStallPanel();
    return;
  }
  if (gameState === 'stall') return;

  if (e.code === 'ArrowUp' || e.code === 'KeyW') keys.up = true;
  if (e.code === 'ArrowDown' || e.code === 'KeyS') keys.down = true;
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = true;
  if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = true;
  if (e.code === 'KeyE') handleInteract();
});

window.addEventListener('keyup', (e) => {
  if (e.code === 'ArrowUp' || e.code === 'KeyW') keys.up = false;
  if (e.code === 'ArrowDown' || e.code === 'KeyS') keys.down = false;
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = false;
  if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = false;
});

function bindHoldButton(btnId, keyName) {
  const btn = document.getElementById(btnId);
  const start = (e) => {
    e.preventDefault();
    if (gameState !== 'explore') return;
    keys[keyName] = true;
    btn.classList.add('pressed');
  };
  const end = (e) => {
    e.preventDefault();
    keys[keyName] = false;
    btn.classList.remove('pressed');
  };
  btn.addEventListener('touchstart', start, { passive: false });
  btn.addEventListener('touchend', end, { passive: false });
  btn.addEventListener('touchcancel', end, { passive: false });
  btn.addEventListener('mousedown', start);
  btn.addEventListener('mouseup', end);
  btn.addEventListener('mouseleave', end);
}

bindHoldButton('btn-up', 'up');
bindHoldButton('btn-down', 'down');
bindHoldButton('btn-left', 'left');
bindHoldButton('btn-right', 'right');

const actionBtn = document.getElementById('btn-action');
actionBtn.addEventListener('touchstart', (e) => {
  e.preventDefault();
  handleInteract();
}, { passive: false });
actionBtn.addEventListener('click', handleInteract);

// ==========================================
// 13. 監聽 p5.js 遊戲過關訊息（postMessage）
// ==========================================
window.addEventListener('message', (event) => {
  const data = event.data;
  if (data && data.type === 'game-cleared') {
    const score = data.score ?? 0;

    gameFrameEl.style.display = 'none';
    gameFrameEl.src = 'about:blank';
    fadeOverlayEl.classList.remove('active');

    clearBannerEl.textContent = `闖關完成！得分 ${score} / 3`;
    clearBannerEl.classList.add('show');

    gameState = 'exiting';
    stateTimer = 0;
    doorAngle = -Math.PI * 0.65;
    player.position.set(arcadeX, 0, arcadeZ + arcadeD / 2 - 0.3);
    // rotation.y = 0 代表 +Z 正面朝向南方（門外方向），跑出來時臉朝外
    player.rotation.y = 0;
  }
});

// ==========================================
// 14. 碰撞偵測函式
// ==========================================
function isBlocked(x, z) {
  const radius = 0.55;
  const limit = groundSize / 2 - 0.8;
  if (x < -limit || x > limit || z < -limit || z > limit) return true;

  for (const box of colliders) {
    if (
      x + radius > box.minX &&
      x - radius < box.maxX &&
      z + radius > box.minZ &&
      z - radius < box.maxZ
    ) {
      return true;
    }
  }
  return false;
}

// ==========================================
// 15. 更新動物、路人與攤位商品動畫
// ==========================================
function updateMovingEntities(dt) {
  for (const ent of movingEntities) {
    const target = ent.toEnd ? ent.end : ent.start;
    const dir = new THREE.Vector3().subVectors(target, ent.mesh.position);
    dir.y = 0;
    const dist = dir.length();

    if (dist < 0.2) {
      ent.toEnd = !ent.toEnd;
    } else {
      dir.normalize();
      ent.mesh.position.addScaledVector(dir, ent.speed * dt);
      // 因為模型正面是 +Z，使用 lookAt 讓 +Z 精準指向目標點
      ent.mesh.lookAt(target.x, ent.mesh.position.y, target.z);
      ent.phase += dt * 9;

      if (ent.type === 'npc') {
        ent.lArm.rotation.x = Math.sin(ent.phase) * 0.55;
        ent.rArm.rotation.x = -Math.sin(ent.phase) * 0.55;
        ent.lLeg.rotation.x = -Math.sin(ent.phase) * 0.55;
        ent.rLeg.rotation.x = Math.sin(ent.phase) * 0.55;
        if (ent.hairGroup) {
          ent.hairGroup.rotation.z = Math.sin(ent.phase * 0.5) * 0.06;
        }
      } else if (ent.type === 'rabbit') {
        ent.mesh.position.y = Math.abs(Math.sin(ent.phase * 0.8)) * 0.35;
        if (ent.earGroup) {
          ent.earGroup.rotation.x = Math.sin(ent.phase * 0.8) * 0.25;
        }
        if (ent.tailPivot) {
          ent.tailPivot.scale.setScalar(1 + Math.sin(ent.phase) * 0.15);
        }
      } else {
        ent.mesh.position.y = Math.abs(Math.sin(ent.phase)) * 0.08;
        if (ent.tailPivot) {
          ent.tailPivot.rotation.y = Math.sin(ent.phase * 1.4) * 0.45;
        }
      }
    }
  }

  for (const prop of animatedProps) {
    prop.phase += dt * 2.5;
    prop.mesh.position.y = prop.baseY + Math.sin(prop.phase) * 0.04;
    prop.mesh.rotation.y += dt * 0.8;
  }
}

// ==========================================
// 16. 主動畫迴圈
// ==========================================
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  updateMovingEntities(dt);

  if (gameState === 'explore' || gameState === 'stall') {
    const turnSpeed = 2.6;
    const moveSpeed = 6.5;

    if (gameState === 'explore') {
      if (keys.left) player.rotation.y += turnSpeed * dt;
      if (keys.right) player.rotation.y -= turnSpeed * dt;
    }

    let moveDir = 0;
    if (gameState === 'explore') {
      if (keys.up) moveDir = 1;
      if (keys.down) moveDir = -1;
    }

    if (moveDir !== 0) {
      // 因為角色正面在本地 +Z，世界前進向量為 (sin(rotation.y), cos(rotation.y))
      const forwardX = Math.sin(player.rotation.y);
      const forwardZ = Math.cos(player.rotation.y);
      const nextX = player.position.x + forwardX * moveSpeed * moveDir * dt;
      const nextZ = player.position.z + forwardZ * moveSpeed * moveDir * dt;

      if (!isBlocked(nextX, player.position.z)) player.position.x = nextX;
      if (!isBlocked(player.position.x, nextZ)) player.position.z = nextZ;

      walkCycle += dt * 10;
      leftArm.rotation.x = Math.sin(walkCycle) * 0.65;
      rightArm.rotation.x = -Math.sin(walkCycle) * 0.65;
      leftLeg.rotation.x = -Math.sin(walkCycle) * 0.65;
      rightLeg.rotation.x = Math.sin(walkCycle) * 0.65;
      hairGroup.rotation.z = Math.sin(walkCycle * 0.5) * 0.06;
    } else {
      leftArm.rotation.x *= 0.85;
      rightArm.rotation.x *= 0.85;
      leftLeg.rotation.x *= 0.85;
      rightLeg.rotation.x *= 0.85;
      hairGroup.rotation.z *= 0.85;
    }

    if (gameState === 'explore') {
      const distDoor = player.position.distanceTo(doorWorldPos);
      const nearStall = getNearbyStall();

      if (distDoor <= 2.2) {
        promptEl.textContent = '按 E 開門';
        promptEl.style.display = 'block';
      } else if (nearStall) {
        promptEl.textContent = `按 E 體驗「${nearStall.title}」`;
        promptEl.style.display = 'block';
      } else {
        promptEl.style.display = 'none';
      }
    }

  } else if (gameState === 'entering') {
    stateTimer += dt;
    if (stateTimer < 0.8) {
      doorAngle = THREE.MathUtils.lerp(doorAngle, -Math.PI * 0.65, dt * 6);
    } else if (stateTimer < 1.8) {
      // 朝 -Z 走進門裡
      player.position.z -= 2.4 * dt;
      walkCycle += dt * 10;
      leftArm.rotation.x = Math.sin(walkCycle) * 0.6;
      rightArm.rotation.x = -Math.sin(walkCycle) * 0.6;
      leftLeg.rotation.x = -Math.sin(walkCycle) * 0.6;
      rightLeg.rotation.x = Math.sin(walkCycle) * 0.6;

      if (stateTimer > 1.2) {
        fadeOverlayEl.classList.add('active');
      }
    } else {
      gameState = 'playing';
      gameFrameEl.src = './game/index.html';
      gameFrameEl.style.display = 'block';
      gameFrameEl.onload = () => {
        gameFrameEl.focus();
      };
    }

  } else if (gameState === 'exiting') {
    stateTimer += dt;
    if (stateTimer < 0.9) {
      // 朝 +Z 往外跑出來
      player.position.z += 3.2 * dt;
      walkCycle += dt * 12;
      leftLeg.rotation.x = -Math.sin(walkCycle) * 0.7;
      rightLeg.rotation.x = Math.sin(walkCycle) * 0.7;
      leftArm.rotation.x = Math.sin(walkCycle) * 0.7;
      rightArm.rotation.x = -Math.sin(walkCycle) * 0.7;
    } else if (stateTimer < 1.8) {
      const jumpT = (stateTimer - 0.9) / 0.9;
      player.position.y = Math.sin(jumpT * Math.PI) * 1.4;
      leftArm.rotation.x = THREE.MathUtils.lerp(leftArm.rotation.x, -Math.PI + 0.3, dt * 10);
      rightArm.rotation.x = THREE.MathUtils.lerp(rightArm.rotation.x, -Math.PI + 0.3, dt * 10);
      leftLeg.rotation.x = 0;
      rightLeg.rotation.x = 0;
    } else if (stateTimer < 2.6) {
      player.position.y = 0;
      leftArm.rotation.x *= 0.85;
      rightArm.rotation.x *= 0.85;
      doorAngle = THREE.MathUtils.lerp(doorAngle, 0, dt * 6);
    } else {
      doorAngle = 0;
      player.position.y = 0;
      gameState = 'explore';
      setTimeout(() => {
        clearBannerEl.classList.remove('show');
      }, 3500);
    }
  }

  doorPivot.rotation.y = doorAngle;

  // 相機跟在主角正後方上方（本地 -Z 方向）
  const offset = new THREE.Vector3(0, 4.8, -8.5);
  offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), player.rotation.y);
  const targetCamPos = player.position.clone().add(offset);
  camera.position.lerp(targetCamPos, 0.1);
  camera.lookAt(player.position.x, player.position.y + 1.6, player.position.z);

  renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

animate();