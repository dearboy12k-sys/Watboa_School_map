import * as THREE from 'three';
import {
  createCourtTexture,
  createCourtyardTexture,
  createRoadTexture,
  createSchoolSignTexture,
  createSmallSignTexture,
  createThaiFlagTexture,
} from './textures';

export interface NightPointLightRef {
  light: THREE.PointLight;
  maxIntensity: number;
}

export interface MovingCarRef {
  group: THREE.Group;
  speed: number;
  dir: 1 | -1;
  limitX: number;
  headlightsMat: THREE.MeshStandardMaterial;
}

export interface BuiltSchoolScene {
  root: THREE.Group;
  locationGroups: Map<string, THREE.Group>;
  clickableMeshes: THREE.Object3D[];
  nightWindowMaterials: THREE.MeshStandardMaterial[];
  nightBulbMaterials: THREE.MeshStandardMaterial[];
  nightPointLights: NightPointLightRef[];
  flagMesh: THREE.Mesh;
  flagBasePositions: Float32Array;
  cars: MovingCarRef[];
  clouds: THREE.Group[];
  starsGroup: THREE.Points;
  moonMesh: THREE.Mesh;
  sunMesh: THREE.Mesh;
  disposables: { geometries: THREE.BufferGeometry[]; materials: THREE.Material[]; textures: THREE.Texture[] };
}

export function buildSchoolScene(maxAnisotropy: number, isSoftwareGl: boolean): BuiltSchoolScene {
  const root = new THREE.Group();
  const locationGroups = new Map<string, THREE.Group>();
  const clickableMeshes: THREE.Object3D[] = [];
  const nightWindowMaterials: THREE.MeshStandardMaterial[] = [];
  const nightBulbMaterials: THREE.MeshStandardMaterial[] = [];
  const nightPointLights: NightPointLightRef[] = [];
  const cars: MovingCarRef[] = [];
  const clouds: THREE.Group[] = [];

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };

  const makeMat = (
    color: number,
    roughness = 0.72,
    metalness = 0.05,
    extra: Partial<THREE.MeshStandardMaterialParameters> = {}
  ) =>
    trackMat(
      new THREE.MeshStandardMaterial({
        color,
        roughness,
        metalness,
        flatShading: true,
        ...extra,
      })
    );

  const registerLocation = (id: string, group: THREE.Group) => {
    group.userData.locationId = id;
    group.traverse((child) => {
      child.userData.locationId = id;
      if ((child as THREE.Mesh).isMesh) {
        clickableMeshes.push(child);
      }
    });
    locationGroups.set(id, group);
    root.add(group);
  };

  // Shared night window materials (different warm tints for lively look)
  const winMatWarm = makeMat(0xbae6fd, 0.2, 0.15, {
    emissive: 0xffd166,
    emissiveIntensity: 0,
  });
  const winMatSoft = makeMat(0x93c5fd, 0.22, 0.15, {
    emissive: 0xfde68a,
    emissiveIntensity: 0,
  });
  nightWindowMaterials.push(winMatWarm, winMatSoft);

  const bulbMat = makeMat(0xfef9c3, 0.3, 0.0, {
    emissive: 0xfde047,
    emissiveIntensity: 0,
  });
  nightBulbMaterials.push(bulbMat);

  // Common architectural materials
  const matCream = makeMat(0xfef3c7, 0.75, 0.02);
  const matWhite = makeMat(0xf8fafc, 0.65, 0.03);
  const matGold = makeMat(0xf59e0b, 0.25, 0.85, { flatShading: false });
  const matMetalSilver = makeMat(0xd1d5db, 0.28, 0.78, { flatShading: false });
  const matTerracotta = makeMat(0xd9534f, 0.65, 0.05);
  const matWood = makeMat(0x92400e, 0.82, 0.02);
  const matLightWood = makeMat(0xd97706, 0.78, 0.02);
  const matConcrete = makeMat(0xcbd5e1, 0.85, 0.02);
  const matDarkIron = makeMat(0x1e293b, 0.4, 0.65);

  // ==================== 1. GROUND & CAMPUS COURTYARD ====================
  const outerGround = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(460, 460)),
    makeMat(0x65a30d, 0.95, 0)
  );
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.y = -0.06;
  outerGround.receiveShadow = true;
  root.add(outerGround);

  // Campus main paved courtyard
  const courtyardTex = trackTex(createCourtyardTexture(maxAnisotropy));
  const courtyard = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(150, 0.14, 92)),
    trackMat(
      new THREE.MeshStandardMaterial({
        map: courtyardTex,
        roughness: 0.88,
        metalness: 0.02,
      })
    )
  );
  courtyard.position.set(0, -0.01, 0);
  courtyard.receiveShadow = true;
  root.add(courtyard);

  // Sidewalk strips (front & back)
  const frontSidewalk = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(220, 0.16, 4.2)),
    matConcrete
  );
  frontSidewalk.position.set(10, 0.0, 47.6);
  frontSidewalk.receiveShadow = true;
  root.add(frontSidewalk);

  const backSidewalk = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(165, 0.16, 3.0)),
    matConcrete
  );
  backSidewalk.position.set(0, 0.0, -47.2);
  backSidewalk.receiveShadow = true;
  root.add(backSidewalk);

  // ==================== 2. ROADS (ด้านหน้าถนนใหญ่ & โซนบนถนนเล็ก) ====================
  const mainRoadGroup = new THREE.Group();
  const mainRoadTex = trackTex(createRoadTexture(maxAnisotropy, true));
  const mainRoadMesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(360, 0.12, 16)),
    trackMat(
      new THREE.MeshStandardMaterial({
        map: mainRoadTex,
        roughness: 0.9,
        metalness: 0.04,
      })
    )
  );
  mainRoadMesh.position.set(0, 0.01, 57.5);
  mainRoadMesh.receiveShadow = true;
  mainRoadGroup.add(mainRoadMesh);

  // Outer sidewalk across main road
  const farSidewalk = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(360, 0.14, 3.5)),
    matConcrete
  );
  farSidewalk.position.set(0, 0.0, 67.2);
  farSidewalk.receiveShadow = true;
  mainRoadGroup.add(farSidewalk);
  registerLocation('main-road', mainRoadGroup);

  // Back Small Road (ถนนเล็ก)
  const backRoadGroup = new THREE.Group();
  const backRoadTex = trackTex(createRoadTexture(maxAnisotropy, false));
  const backRoadMesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(340, 0.12, 9.5)),
    trackMat(
      new THREE.MeshStandardMaterial({
        map: backRoadTex,
        roughness: 0.9,
        metalness: 0.04,
      })
    )
  );
  backRoadMesh.position.set(0, 0.01, -53.5);
  backRoadMesh.receiveShadow = true;
  backRoadGroup.add(backRoadMesh);
  registerLocation('back-road', backRoadGroup);

  // ==================== 3. PERIMETER WALL & FRONT GATES ====================
  const wallGroup = new THREE.Group();
  const wallSegmentGeo = trackGeo(new THREE.BoxGeometry(1, 2.2, 0.6));
  const postGeo = trackGeo(new THREE.BoxGeometry(0.95, 3.2, 0.95));
  const postCapGeo = trackGeo(new THREE.ConeGeometry(0.65, 1.0, 4));
  const matWallPink = makeMat(0xf472b6, 0.72, 0.03);
  const matYellowDrape = makeMat(0xfacc15, 0.75, 0.02);

  const addWallSpan = (x1: number, z1: number, x2: number, z2: number, postsCount: number) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const angle = Math.atan2(dx, dz);
    const seg = new THREE.Mesh(wallSegmentGeo, matWhite);
    seg.scale.set(0.6, 1, len);
    seg.position.set((x1 + x2) / 2, 1.1, (z1 + z2) / 2);
    seg.rotation.y = angle;
    seg.castShadow = true;
    seg.receiveShadow = true;
    wallGroup.add(seg);

    // Decorative yellow top band
    const band = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.66, 0.35, len)), matYellowDrape);
    band.position.set((x1 + x2) / 2, 2.1, (z1 + z2) / 2);
    band.rotation.y = angle;
    wallGroup.add(band);

    for (let i = 0; i <= postsCount; i++) {
      const t = i / postsCount;
      const px = THREE.MathUtils.lerp(x1, x2, t);
      const pz = THREE.MathUtils.lerp(z1, z2, t);
      const post = new THREE.Mesh(postGeo, i % 2 === 0 ? matWallPink : matWhite);
      post.position.set(px, 1.6, pz);
      post.castShadow = true;
      wallGroup.add(post);

      const cap = new THREE.Mesh(postCapGeo, matWhite);
      cap.position.set(px, 3.65, pz);
      cap.rotation.y = Math.PI / 4;
      wallGroup.add(cap);
    }
  };

  // Front wall segments (around school sign at X=-15..-1 and gate at X=5..15)
  addWallSpan(-75, 45.5, -17, 45.5, 6);
  addWallSpan(-1, 45.5, 5.5, 45.5, 1);
  addWallSpan(14.5, 45.5, 75, 45.5, 6);
  // Left & Right walls
  addWallSpan(-75, -45.5, -75, 45.5, 9);
  addWallSpan(75, -45.5, 75, 45.5, 9);
  // North wall segments (around Back Main Gate X=-68..-56 and Back Small Gate X=-49..-43)
  addWallSpan(-75, -45.5, -69, -45.5, 1);
  addWallSpan(-55, -45.5, -49.5, -45.5, 1);
  addWallSpan(-42.5, -45.5, 75, -45.5, 10);
  root.add(wallGroup);

  // ป้ายชื่อโรงเรียน (School Name Sign)
  const signGroup = new THREE.Group();
  const signBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(16, 1.0, 1.6)), matWhite);
  signBase.position.set(-9, 0.5, 45.8);
  signBase.castShadow = true;
  signGroup.add(signBase);

  const signWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(14.6, 4.4, 1.0)), matCream);
  signWall.position.set(-9, 3.2, 45.8);
  signWall.castShadow = true;
  signGroup.add(signWall);

  const signTex = trackTex(createSchoolSignTexture(maxAnisotropy));
  const signBoard = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(13.6, 4.1)),
    trackMat(
      new THREE.MeshStandardMaterial({
        map: signTex,
        roughness: 0.4,
        metalness: 0.15,
      })
    )
  );
  signBoard.position.set(-9, 3.2, 46.35);
  signGroup.add(signBoard);

  // Gold arch trim on top of sign
  const signArch = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.6, 2.6, 1.1, 16, 1, false, 0, Math.PI)), matGold);
  signArch.rotation.z = Math.PI / 2;
  signArch.rotation.y = Math.PI / 2;
  signArch.position.set(-9, 5.2, 45.8);
  signGroup.add(signArch);

  // Side pillars for school sign
  [-16.5, -1.5].forEach((px) => {
    const p = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.3, 5.4, 1.4)), matWallPink);
    p.position.set(px, 2.7, 45.8);
    p.castShadow = true;
    signGroup.add(p);
    const fin = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.85, 1.4, 4)), matGold);
    fin.position.set(px, 6.0, 45.8);
    fin.rotation.y = Math.PI / 4;
    signGroup.add(fin);
  });

  const signLight = new THREE.PointLight(0xffe4a0, 0, 18, 1.6);
  signLight.position.set(-9, 6.2, 49);
  root.add(signLight);
  nightPointLights.push({ light: signLight, maxIntensity: 3.5 });

  registerLocation('school-sign', signGroup);

  // ประตูทางเข้า (Front Entrance Gate)
  const frontGateGroup = new THREE.Group();
  [6.0, 14.0].forEach((gx) => {
    const pillar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.4, 5.2, 1.4)), matWallPink);
    pillar.position.set(gx, 2.6, 45.6);
    pillar.castShadow = true;
    frontGateGroup.add(pillar);

    const trim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.6, 0.5, 1.6)), matGold);
    trim.position.set(gx, 5.3, 45.6);
    frontGateGroup.add(trim);

    const spire = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.75, 1.6, 6)), matWhite);
    spire.position.set(gx, 6.3, 45.6);
    frontGateGroup.add(spire);
  });

  // Open iron gate leaves
  const createGateLeaf = (x: number, hingeSign: number) => {
    const leaf = new THREE.Group();
    const frame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.4, 3.0, 0.16)), matDarkIron);
    frame.position.set(hingeSign * 1.7, 1.6, 0);
    leaf.add(frame);
    for (let i = 0; i < 4; i++) {
      const bar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 3.2, 6)), matGold);
      bar.position.set(hingeSign * (0.5 + i * 0.8), 1.6, 0);
      leaf.add(bar);
    }
    leaf.position.set(x, 0, 45.6);
    leaf.rotation.y = hingeSign * -Math.PI * 0.35;
    return leaf;
  };
  frontGateGroup.add(createGateLeaf(6.5, 1));
  frontGateGroup.add(createGateLeaf(13.5, -1));
  registerLocation('front-gate', frontGateGroup);

  // ==================== 4. PAVILIONS, GUARDHOUSE & PRIMARY TOILET 1 ====================
  // ป้อมยาม (Guardhouse)
  const guardGroup = new THREE.Group();
  const gBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.4, 0.4, 4.4)), matConcrete);
  gBase.position.set(1, 0.2, 39);
  guardGroup.add(gBase);
  const gBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.6, 2.5, 3.6)), matCream);
  gBody.position.set(1, 1.65, 39);
  gBody.castShadow = true;
  guardGroup.add(gBody);
  const gWin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.75, 1.1, 3.75)), winMatWarm);
  gWin.position.set(1, 2.0, 39);
  guardGroup.add(gWin);
  const gRoof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(3.3, 1.8, 4)), matTerracotta);
  gRoof.position.set(1, 3.8, 39);
  gRoof.rotation.y = Math.PI / 4;
  gRoof.castShadow = true;
  guardGroup.add(gRoof);

  const guardLight = new THREE.PointLight(0xffd584, 0, 14, 1.7);
  guardLight.position.set(1, 2.8, 39);
  root.add(guardLight);
  nightPointLights.push({ light: guardLight, maxIntensity: 2.8 });
  registerLocation('guardhouse', guardGroup);

  // ศาลา 8 เหลี่ยม (Octagonal Pavilion)
  const octGroup = new THREE.Group();
  const octBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(5.6, 6.2, 0.5, 8)), matCream);
  octBase.position.set(-12, 0.25, 38);
  octBase.receiveShadow = true;
  octGroup.add(octBase);

  const octFloor = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(5.1, 5.1, 0.2, 8)), matTerracotta);
  octFloor.position.set(-12, 0.55, 38);
  octGroup.add(octFloor);

  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const cx = -12 + Math.cos(ang) * 4.4;
    const cz = 38 + Math.sin(ang) * 4.4;
    const col = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.22, 0.26, 3.2, 8)), matWhite);
    col.position.set(cx, 2.2, cz);
    col.castShadow = true;
    octGroup.add(col);
  }
  // Low-poly bench ring inside
  const octBench = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.6, 2.6, 0.5, 8)), matLightWood);
  octBench.position.set(-12, 0.9, 38);
  octGroup.add(octBench);

  const octRoof1 = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(6.3, 2.1, 8)), matTerracotta);
  octRoof1.position.set(-12, 4.85, 38);
  octRoof1.castShadow = true;
  octGroup.add(octRoof1);

  const octRoof2 = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(3.8, 1.8, 8)), matTerracotta);
  octRoof2.position.set(-12, 6.1, 38);
  octRoof2.castShadow = true;
  octGroup.add(octRoof2);

  const octSpire = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.35, 1.3, 8)), matGold);
  octSpire.position.set(-12, 7.5, 38);
  octGroup.add(octSpire);

  const octLight = new THREE.PointLight(0xffd27d, 0, 16, 1.6);
  octLight.position.set(-12, 3.2, 38);
  root.add(octLight);
  nightPointLights.push({ light: octLight, maxIntensity: 3.2 });
  registerLocation('octagon-pavilion', octGroup);

  // Helper for Rectangular Open Pavilions (ศาลาส่งเสริมสุขภาพ & ศาลาส่งเสริมการเรียนรู้)
  const buildOpenPavilion = (
    id: string,
    cx: number,
    cz: number,
    width: number,
    depth: number,
    roofColor: number
  ) => {
    const grp = new THREE.Group();
    const base = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(width + 0.8, 0.45, depth + 0.8)), matConcrete);
    base.position.set(cx, 0.22, cz);
    base.receiveShadow = true;
    grp.add(base);

    const roofMat = makeMat(roofColor, 0.65, 0.05);
    const colsX = width > 12 ? [-width / 2 + 0.6, 0, width / 2 - 0.6] : [-width / 2 + 0.6, width / 2 - 0.6];
    const colsZ = [-depth / 2 + 0.6, depth / 2 - 0.6];
    colsX.forEach((ox) => {
      colsZ.forEach((oz) => {
        const col = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.22, 0.24, 3.1, 8)), matWhite);
        col.position.set(cx + ox, 1.9, cz + oz);
        col.castShadow = true;
        grp.add(col);
      });
    });

    // Tables / benches inside
    const numTables = width > 12 ? 3 : 2;
    for (let i = 0; i < numTables; i++) {
      const tx = cx + (i - (numTables - 1) / 2) * (width / numTables);
      const table = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 0.75, 1.8)), matLightWood);
      table.position.set(tx, 0.82, cz);
      table.castShadow = true;
      grp.add(table);
    }

    // Straight axis-aligned rectangular hip roof
    const roofGeo = trackGeo(new THREE.ConeGeometry(Math.SQRT2 / 2, 2.2, 4));
    roofGeo.rotateY(Math.PI / 4);
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.scale.set(width + 1.8, 1, depth + 1.8);
    roof.position.set(cx, 4.55, cz);
    roof.castShadow = true;
    roof.receiveShadow = true;
    grp.add(roof);

    const pLight = new THREE.PointLight(0xffd27d, 0, 16, 1.6);
    pLight.position.set(cx, 3.0, cz);
    root.add(pLight);
    nightPointLights.push({ light: pLight, maxIntensity: 2.8 });

    registerLocation(id, grp);
  };

  buildOpenPavilion('health-pavilion', -29, 39, 11, 6.5, 0xd9534f);
  buildOpenPavilion('learning-pavilion', 29, 39, 17, 6.5, 0xd9534f);

  // ==================== 5. CLASSROOM & TOILET BUILDINGS HELPER ====================
  interface MultiStorySpec {
    id: string;
    cx: number;
    cz: number;
    width: number; // X dimension before rotation
    depth: number; // Z dimension before rotation
    floors: number;
    wallColor: number;
    trimColor: number;
    roofColor: number;
    rotateY?: number;
    hasStairAnnex?: boolean;
    addNightLight?: boolean;
  }

  const buildClassroomBuilding = (spec: MultiStorySpec) => {
    const grp = new THREE.Group();
    const local = new THREE.Group();
    const floorH = 2.6;
    const totalH = spec.floors * floorH;
    const w = spec.width;
    const d = spec.depth;

    const wallMat = makeMat(spec.wallColor, 0.75, 0.03);
    const trimMat = makeMat(spec.trimColor, 0.7, 0.04);
    const roofMat = makeMat(spec.roofColor, 0.6, 0.08);

    // Plinth
    const plinth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 1.0, 0.5, d + 1.2)), matConcrete);
    plinth.position.set(0, 0.25, 0);
    plinth.receiveShadow = true;
    local.add(plinth);

    // Main core body
    const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, totalH, d - 1.4)), wallMat);
    body.position.set(0, 0.5 + totalH / 2, -0.4);
    body.castShadow = true;
    body.receiveShadow = true;
    local.add(body);

    // Floor balcony slabs + colorful front railings + windows
    const numBays = Math.max(2, Math.floor(w / 4.2));
    for (let f = 0; f < spec.floors; f++) {
      const yBase = 0.5 + f * floorH;
      // Balcony slab
      const slab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.3, 0.28, d + 0.4)), matCream);
      slab.position.set(0, yBase + floorH - 0.14, 0.1);
      slab.castShadow = true;
      local.add(slab);

      if (f > 0) {
        // Railing on front corridor
        const rail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.2, 0.85, 0.2)), trimMat);
        rail.position.set(0, yBase + 0.45, d / 2 + 0.15);
        rail.castShadow = true;
        local.add(rail);
      }

      // Pillars along front corridor
      for (let b = 0; b <= numBays; b++) {
        const bx = -w / 2 + 0.4 + (b / numBays) * (w - 0.8);
        const col = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, floorH, 0.32)), matWhite);
        col.position.set(bx, yBase + floorH / 2, d / 2 + 0.15);
        local.add(col);
      }

      // Windows along front & back
      for (let b = 0; b < numBays; b++) {
        const bx = -w / 2 + ((b + 0.5) / numBays) * w;
        const winFront = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(w / numBays - 1.3, 1.25, 0.16)),
          (b + f) % 2 === 0 ? winMatWarm : winMatSoft
        );
        winFront.position.set(bx, yBase + 1.35, d / 2 - 1.05);
        local.add(winFront);

        const winBack = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(w / numBays - 1.3, 1.25, 0.16)),
          (b + f) % 2 === 1 ? winMatWarm : winMatSoft
        );
        winBack.position.set(bx, yBase + 1.35, -d / 2 + 0.32);
        local.add(winBack);
      }
    }

    // Pitched Gable Roof (extruded triangle prism)
    const roofH = 2.8;
    const roofShape = new THREE.Shape();
    const halfD = (d + 1.4) / 2;
    roofShape.moveTo(-halfD, 0);
    roofShape.lineTo(halfD, 0);
    roofShape.lineTo(0, roofH);
    roofShape.closePath();

    const roofGeo = trackGeo(
      new THREE.ExtrudeGeometry(roofShape, {
        depth: w + 1.4,
        bevelEnabled: false,
      })
    );
    roofGeo.rotateY(Math.PI / 2);
    roofGeo.translate(-(w + 1.4) / 2, 0.5 + totalH, 0);
    const roofMesh = new THREE.Mesh(roofGeo, roofMat);
    roofMesh.castShadow = true;
    roofMesh.receiveShadow = true;
    local.add(roofMesh);

    if (spec.hasStairAnnex) {
      const annex = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.4, totalH + 0.6, 5.2)), trimMat);
      annex.position.set(0, (totalH + 0.6) / 2, -d / 2 - 2.2);
      annex.castShadow = true;
      local.add(annex);

      const annexRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.8, 0.4, 5.6)), roofMat);
      annexRoof.position.set(0, totalH + 0.8, -d / 2 - 2.2);
      local.add(annexRoof);
    }

    local.position.set(spec.cx, 0, spec.cz);
    if (spec.rotateY) local.rotation.y = spec.rotateY;
    grp.add(local);

    if (spec.addNightLight) {
      const bLight = new THREE.PointLight(0xffe08a, 0, 26, 1.5);
      bLight.position.set(spec.cx, totalH * 0.65, spec.cz);
      root.add(bLight);
      nightPointLights.push({ light: bLight, maxIntensity: 2.2 });
    }

    registerLocation(spec.id, grp);
  };

  // ห้องน้ำประถม 1 (ด้านหน้า มุมล่างขวา)
  buildClassroomBuilding({
    id: 'primary-toilet-1',
    cx: 56,
    cz: 40,
    width: 14,
    depth: 6.2,
    floors: 2,
    wallColor: 0xf9a8d4, // pastel pink
    trimColor: 0x60a5fa,
    roofColor: 0x818cf8, // periwinkle roof
  });

  // อาคารเฟื้องฟ้า (โซนซ้าย ด้านใน)
  buildClassroomBuilding({
    id: 'fuengfah-building',
    cx: -43,
    cz: 2,
    width: 42,
    depth: 9.2,
    floors: 3,
    wallColor: 0xfde047, // bright warm yellow
    trimColor: 0xf59e0b,
    roofColor: 0xfb923c, // peach/terracotta
    rotateY: Math.PI / 2,
    addNightLight: true,
  });

  // อาคารจันทร์กระพ้อ (โซนซ้าย ด้านนอก)
  buildClassroomBuilding({
    id: 'chankrapho-building',
    cx: -57,
    cz: 2,
    width: 42,
    depth: 9.8,
    floors: 4,
    wallColor: 0xc084fc, // vibrant lavender purple
    trimColor: 0x9333ea,
    roofColor: 0xa5b4fc, // soft violet-blue
    rotateY: Math.PI / 2,
    hasStairAnnex: true,
    addNightLight: true,
  });

  // อาคารราชพฤกษ์ (โซนขวา)
  buildClassroomBuilding({
    id: 'ratchaphruek-building',
    cx: 49,
    cz: 4,
    width: 40,
    depth: 10.0,
    floors: 4,
    wallColor: 0xfda4af, // coral-salmon pink
    trimColor: 0xf97316,
    roofColor: 0x94a3b8, // cool light slate-blue
    rotateY: -Math.PI / 2,
    addNightLight: true,
  });

  // ห้องน้ำอนุบาล (โซนขวาสุด)
  buildClassroomBuilding({
    id: 'kindergarten-toilet',
    cx: 64,
    cz: 6,
    width: 34,
    depth: 6.6,
    floors: 2,
    wallColor: 0xfde68a, // soft yellow
    trimColor: 0xf472b6, // pink trim
    roofColor: 0x93c5fd, // sky blue roof
    rotateY: -Math.PI / 2,
  });

  // อาคารพุทธรักษา (โซนบน)
  buildClassroomBuilding({
    id: 'phuttharaksa-building',
    cx: 12,
    cz: -35,
    width: 44,
    depth: 10.2,
    floors: 4,
    wallColor: 0xd8b4fe, // purple-lavender
    trimColor: 0x7c3aed,
    roofColor: 0x6366f1, // indigo-violet
    addNightLight: true,
  });

  // สหกรณ์โรงเรียน (โซนบน ซ้ายของพุทธรักษา)
  const coopGroup = new THREE.Group();
  const coopBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(11.5, 0.45, 9.4)), matConcrete);
  coopBase.position.set(-18, 0.22, -35);
  coopGroup.add(coopBase);
  const coopBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.5, 4.4, 8.2)), makeMat(0xfacc15, 0.72, 0.03));
  coopBody.position.set(-18, 2.4, -35);
  coopBody.castShadow = true;
  coopGroup.add(coopBody);
  const coopWin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.2, 2.0, 0.2)), winMatWarm);
  coopWin.position.set(-18, 2.3, -30.8);
  coopGroup.add(coopWin);
  // Striped awning
  const coopAwning = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.0, 0.3, 2.0)), makeMat(0xef4444, 0.7, 0.02));
  coopAwning.position.set(-18, 3.6, -30.1);
  coopAwning.rotation.x = 0.28;
  coopGroup.add(coopAwning);
  const coopRoofGeo = trackGeo(new THREE.ConeGeometry(Math.SQRT2 / 2, 3.2, 4));
  coopRoofGeo.rotateY(Math.PI / 4);
  const coopRoof = new THREE.Mesh(coopRoofGeo, makeMat(0x6d28d9, 0.65, 0.06));
  coopRoof.scale.set(12.2, 1, 9.8);
  coopRoof.position.set(-18, 6.1, -35);
  coopRoof.castShadow = true;
  coopGroup.add(coopRoof);
  const coopSignTex = trackTex(createSmallSignTexture('สหกรณ์โรงเรียน', '#6d28d9', '#fef08a', maxAnisotropy));
  const coopSign = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(6.8, 1.6)),
    trackMat(new THREE.MeshStandardMaterial({ map: coopSignTex, roughness: 0.45 }))
  );
  coopSign.position.set(-18, 4.5, -30.8);
  coopGroup.add(coopSign);
  registerLocation('coop-shop', coopGroup);

  // ห้องน้ำประถม 2 (โซนบน ซ้ายของสหกรณ์)
  buildClassroomBuilding({
    id: 'primary-toilet-2',
    cx: -33,
    cz: -35,
    width: 13.5,
    depth: 8.0,
    floors: 2,
    wallColor: 0xfef08a,
    trimColor: 0x38bdf8,
    roofColor: 0xa78bfa,
  });

  // ==================== 6. BACK GATES (โซนบน) ====================
  // ทางเข้าโรงเรียนประตูเล็กหลังโรงเรียน
  const backSmallGroup = new THREE.Group();
  const bsBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.5, 0.25, 9.5)), matConcrete);
  bsBase.position.set(-46, 0.12, -40);
  backSmallGroup.add(bsBase);
  [-48.5, -43.5].forEach((gx) => {
    const p = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.9, 3.6, 0.9)), matWhite);
    p.position.set(gx, 1.8, -45.2);
    p.castShadow = true;
    backSmallGroup.add(p);
  });
  const bsRoof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(4.5, 2.0, 4)), makeMat(0x9333ea, 0.65, 0.05));
  bsRoof.rotation.y = Math.PI / 4;
  bsRoof.position.set(-46, 4.4, -45.2);
  bsRoof.castShadow = true;
  backSmallGroup.add(bsRoof);
  const bsGate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.0, 2.2, 0.15)), matDarkIron);
  bsGate.position.set(-46, 1.2, -45.2);
  backSmallGroup.add(bsGate);
  registerLocation('back-small-gate', backSmallGroup);

  // ทางเข้าโรงเรียนประตูใหญ่หลังโรงเรียน (Top-Left Grand Red/Gold Gate)
  const backMainGroup = new THREE.Group();
  const matRedGate = makeMat(0xdc2626, 0.55, 0.12);
  [-68, -56].forEach((gx) => {
    const pillar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.5, 5.4, 1.5)), matRedGate);
    pillar.position.set(gx, 2.7, -45.5);
    pillar.castShadow = true;
    backMainGroup.add(pillar);
    const cap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(1.0, 1.6, 4)), matWhite);
    cap.rotation.y = Math.PI / 4;
    cap.position.set(gx, 6.2, -45.5);
    backMainGroup.add(cap);
  });
  const crossBeam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(13.5, 0.9, 1.0)), matRedGate);
  crossBeam.position.set(-62, 5.0, -45.5);
  crossBeam.castShadow = true;
  backMainGroup.add(crossBeam);
  const goldTrim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(13.7, 0.25, 1.1)), matGold);
  goldTrim.position.set(-62, 5.5, -45.5);
  backMainGroup.add(goldTrim);
  const bmGateL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.0, 3.2, 0.15)), matDarkIron);
  bmGateL.position.set(-64.8, 1.7, -45.5);
  backMainGroup.add(bmGateL);
  const bmGateR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.0, 3.2, 0.15)), matDarkIron);
  bmGateR.position.set(-59.2, 1.7, -45.5);
  backMainGroup.add(bmGateR);
  registerLocation('back-main-gate', backMainGroup);

  // ==================== 7. โซนกลาง (MULTI-COURT, PLAYGROUND, FLAGPOLE, BUDDHA) ====================
  // สนามอเนกประสงค์ (Multi-purpose Covered Court)
  const courtGroup = new THREE.Group();
  const courtTex = trackTex(createCourtTexture(maxAnisotropy));
  const courtFloor = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(46, 0.35, 28)),
    trackMat(new THREE.MeshStandardMaterial({ map: courtTex, roughness: 0.72, metalness: 0.05 }))
  );
  courtFloor.position.set(2, 0.18, 2);
  courtFloor.receiveShadow = true;
  courtGroup.add(courtFloor);

  // Yellow & Blue striped pillars (5 on North, 5 on South)
  const matBluePillar = makeMat(0x1d4ed8, 0.5, 0.15);
  const matYellowPillar = makeMat(0xfacc15, 0.5, 0.15);
  for (let i = 0; i < 5; i++) {
    const px = -19 + i * 10.5;
    [-12.2, 16.2].forEach((pz) => {
      const p1 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.45, 0.5, 4.0, 10)), matBluePillar);
      p1.position.set(px, 2.0, pz);
      p1.castShadow = true;
      courtGroup.add(p1);
      const p2 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.45, 0.45, 3.8, 10)), matYellowPillar);
      p2.position.set(px, 5.9, pz);
      p2.castShadow = true;
      courtGroup.add(p2);
    });
  }

  // Curved silver metal barrel-vault roof covering the entire court & pillars!
  const domeHalfAngle = Math.PI * 0.34;
  const domeRadius = 17.8;
  const domeScaleY = 0.72;
  const roofCurve = new THREE.CylinderGeometry(
    domeRadius,
    domeRadius,
    48.5,
    28,
    1,
    true,
    Math.PI / 2 - domeHalfAngle,
    domeHalfAngle * 2
  );
  roofCurve.rotateZ(Math.PI / 2);
  const roofDomeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.28,
      metalness: 0.75,
      side: THREE.DoubleSide,
    })
  );
  const domeRoof = new THREE.Mesh(trackGeo(roofCurve), roofDomeMat);
  const domeCenterY = 7.8 - domeRadius * Math.cos(domeHalfAngle) * domeScaleY;
  domeRoof.position.set(2, domeCenterY, 2);
  domeRoof.scale.set(1, domeScaleY, 1);
  domeRoof.castShadow = true;
  domeRoof.receiveShadow = true;
  courtGroup.add(domeRoof);

  // Steel arch ribs under dome aligned with pillar rows
  const archRibGeo = trackGeo(
    new THREE.TorusGeometry(
      domeRadius - 0.15,
      0.24,
      6,
      24,
      domeHalfAngle * 2
    )
  );
  archRibGeo.rotateY(Math.PI / 2);
  for (let i = 0; i < 5; i++) {
    const px = -19 + i * 10.5;
    const rib = new THREE.Mesh(archRibGeo, matBluePillar);
    rib.rotation.x = Math.PI / 2 - domeHalfAngle;
    rib.position.set(px, domeCenterY, 2);
    rib.scale.set(1, domeScaleY, 1);
    courtGroup.add(rib);
  }

  // Basketball hoops at West & East ends
  [-19.5, 23.5].forEach((hx, idx) => {
    const dir = idx === 0 ? 1 : -1;
    const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.16, 0.18, 3.4, 8)), matDarkIron);
    pole.position.set(hx, 1.7, 2);
    courtGroup.add(pole);
    const board = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.15, 1.3, 2.0)), matWhite);
    board.position.set(hx + dir * 0.6, 3.4, 2);
    courtGroup.add(board);
    const rim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.32, 0.05, 8, 16)), makeMat(0xef4444, 0.4, 0.3));
    rim.rotation.x = Math.PI / 2;
    rim.position.set(hx + dir * 1.0, 3.0, 2);
    courtGroup.add(rim);
  });

  // Benches along South edge
  for (let b = 0; b < 4; b++) {
    const bench = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.0, 0.55, 1.2)), matLightWood);
    bench.position.set(-13 + b * 10, 0.45, 17.8);
    bench.castShadow = true;
    courtGroup.add(bench);
  }

  // Night under-roof floodlight fixtures + PointLights
  [-8, 12].forEach((lx) => {
    const bulb = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.8, 0.3, 0.8)), bulbMat);
    bulb.position.set(lx, 10.6, 2);
    courtGroup.add(bulb);

    const cLight = new THREE.PointLight(0xfff1c9, 0, 42, 1.4);
    cLight.position.set(lx, 10.0, 2);
    root.add(cLight);
    nightPointLights.push({ light: cLight, maxIntensity: 6.0 });
  });

  registerLocation('multi-court', courtGroup);

  // สนามเครื่องเล่นเด็ก (Playground)
  const playGroup = new THREE.Group();
  const turf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(12, 0.22, 26)), makeMat(0x22c55e, 0.9, 0));
  turf.position.set(-29, 0.11, 2);
  turf.receiveShadow = true;
  playGroup.add(turf);

  // Play tower + slide
  const tower = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.4, 3.4, 3.4)), makeMat(0xf59e0b, 0.65, 0.05));
  tower.position.set(-29, 1.9, -2);
  tower.castShadow = true;
  playGroup.add(tower);
  const towerRoof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(2.8, 1.8, 4)), makeMat(0xef4444, 0.6, 0.05));
  towerRoof.rotation.y = Math.PI / 4;
  towerRoof.position.set(-29, 4.5, -2);
  towerRoof.castShadow = true;
  playGroup.add(towerRoof);
  const slide = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.4, 0.25, 4.2)), makeMat(0x3b82f6, 0.45, 0.1));
  slide.position.set(-29, 1.4, 1.4);
  slide.rotation.x = 0.55;
  slide.castShadow = true;
  playGroup.add(slide);

  // Swing set frame
  const swingTop = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 5.2, 8)), makeMat(0xec4899, 0.5, 0.2));
  swingTop.rotation.z = Math.PI / 2;
  swingTop.position.set(-29, 3.4, 8);
  playGroup.add(swingTop);
  [-31.4, -26.6].forEach((sx) => {
    const leg1 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.12, 0.14, 3.6, 8)), makeMat(0x06b6d4, 0.5, 0.2));
    leg1.position.set(sx, 1.8, 7.2);
    leg1.rotation.x = 0.22;
    playGroup.add(leg1);
    const leg2 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.12, 0.14, 3.6, 8)), makeMat(0x06b6d4, 0.5, 0.2));
    leg2.position.set(sx, 1.8, 8.8);
    leg2.rotation.x = -0.22;
    playGroup.add(leg2);
  });
  [-29.9, -28.1].forEach((seatX) => {
    const seat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.0, 0.15, 0.6)), makeMat(0xfacc15, 0.5, 0.1));
    seat.position.set(seatX, 1.1, 8);
    playGroup.add(seat);
  });
  registerLocation('playground', playGroup);

  // เสาธงชาติ (National Flagpole)
  const flagGroup = new THREE.Group();
  const fBase1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.8, 0.5, 6.8)), matGold);
  fBase1.position.set(34, 0.25, -2);
  fBase1.receiveShadow = true;
  flagGroup.add(fBase1);
  const fBase2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.8, 0.6, 4.8)), matWhite);
  fBase2.position.set(34, 0.8, -2);
  flagGroup.add(fBase2);
  const fBase3 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 0.7, 2.6)), matGold);
  fBase3.position.set(34, 1.45, -2);
  flagGroup.add(fBase3);

  const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.26, 15.5, 10)), matWhite);
  pole.position.set(34, 9.2, -2);
  pole.castShadow = true;
  flagGroup.add(pole);

  const poleFinial = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.32, 10, 10)), matGold);
  poleFinial.position.set(34, 17.1, -2);
  flagGroup.add(poleFinial);

  const flagTex = trackTex(createThaiFlagTexture(maxAnisotropy));
  const flagGeo = trackGeo(new THREE.PlaneGeometry(4.6, 2.8, 14, 6));
  flagGeo.translate(2.3, 0, 0);
  const flagBasePositions = new Float32Array(flagGeo.attributes.position.array);
  const flagMesh = new THREE.Mesh(
    flagGeo,
    trackMat(
      new THREE.MeshStandardMaterial({
        map: flagTex,
        roughness: 0.7,
        side: THREE.DoubleSide,
      })
    )
  );
  flagMesh.position.set(34, 15.1, -2);
  flagMesh.castShadow = true;
  flagGroup.add(flagMesh);
  registerLocation('flagpole', flagGroup);

  // พระพุทธรูป (Buddha Statue Shrine)
  const buddhaGroup = new THREE.Group();
  const bPed1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.6, 0.6, 5.6)), matWhite);
  bPed1.position.set(34, 0.3, 12);
  bPed1.receiveShadow = true;
  buddhaGroup.add(bPed1);
  const bPed2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.0, 0.9, 4.0)), matGold);
  bPed2.position.set(34, 1.05, 12);
  buddhaGroup.add(bPed2);
  const bLotus = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.7, 1.2, 0.7, 10)), matGold);
  bLotus.position.set(34, 1.85, 12);
  buddhaGroup.add(bLotus);
  // Seated Low-Poly Buddha (crossed legs, torso, shoulders, head, ushnisha)
  const bLegs = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.45, 1.65, 0.75, 10)), matGold);
  bLegs.position.set(34, 2.55, 12);
  bLegs.castShadow = true;
  buddhaGroup.add(bLegs);
  const bTorso = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.7, 1.0, 1.6, 8)), matGold);
  bTorso.position.set(34, 3.65, 12);
  bTorso.castShadow = true;
  buddhaGroup.add(bTorso);
  const bHead = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.62, 0)), matGold);
  bHead.position.set(34, 4.85, 12);
  bHead.castShadow = true;
  buddhaGroup.add(bHead);
  const bFlame = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.24, 0.75, 6)), matGold);
  bFlame.position.set(34, 5.7, 12);
  buddhaGroup.add(bFlame);

  const buddhaLight = new THREE.PointLight(0xfde047, 0, 16, 1.6);
  buddhaLight.position.set(34, 6.2, 13.5);
  root.add(buddhaLight);
  nightPointLights.push({ light: buddhaLight, maxIntensity: 3.2 });
  registerLocation('buddha-statue', buddhaGroup);

  // ==================== 8. โซนซ้าย EXTRAS (PETANQUE, HERB GARDEN, WET WASTE) ====================
  // สนามเปตองโรงเรียน (Petanque Court)
  const petanqueGroup = new THREE.Group();
  const pFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(15.5, 0.3, 12.5)), matWood);
  pFrame.position.set(-62, 0.15, -29);
  petanqueGroup.add(pFrame);
  const pSand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(14.5, 0.34, 11.5)), makeMat(0xd6c7b2, 0.95, 0));
  pSand.position.set(-62, 0.16, -29);
  pSand.receiveShadow = true;
  petanqueGroup.add(pSand);
  // Benches & petanque boules
  [-59, -65].forEach((bx) => {
    const pBench = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.2, 0.55, 0.9)), matLightWood);
    pBench.position.set(bx, 0.45, -21.8);
    pBench.castShadow = true;
    petanqueGroup.add(pBench);
  });
  [
    [-63, -29],
    [-61.4, -29.8],
    [-62.1, -28.2],
  ].forEach(([bx, bz]) => {
    const boule = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.26, 8, 8)), matMetalSilver);
    boule.position.set(bx, 0.48, bz);
    petanqueGroup.add(boule);
  });
  const cochonnet = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.14, 8, 8)), makeMat(0xef4444, 0.4, 0.1));
  cochonnet.position.set(-62, 0.42, -29);
  petanqueGroup.add(cochonnet);
  registerLocation('petanque-court', petanqueGroup);

  // แหล่งการเรียนรู้ไม้ดอกไม้ประดับพืชและสมุนไพร (Herb & Flower Garden)
  const herbGroup = new THREE.Group();
  const hTurf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.5, 0.2, 34)), makeMat(0x4ade80, 0.9, 0));
  hTurf.position.set(-69, 0.1, 4);
  hTurf.receiveShadow = true;
  herbGroup.add(hTurf);

  // Cute arched nursery greenhouse
  const ghArch = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(3.2, 3.2, 11, 10, 1, false, 0, Math.PI)),
    makeMat(0x86efac, 0.45, 0.05, { transparent: true, opacity: 0.78 })
  );
  ghArch.rotation.z = Math.PI / 2;
  ghArch.rotation.y = Math.PI / 2;
  ghArch.position.set(-69, 0.2, -5);
  ghArch.castShadow = true;
  herbGroup.add(ghArch);

  // Raised planter beds with colorful flowers
  const flowerColors = [0xf43f5e, 0xfacc15, 0xa855f7, 0xf97316, 0xec4899];
  for (let i = 0; i < 4; i++) {
    const bz = 5 + i * 4.2;
    const bed = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.8, 0.6, 2.4)), matLightWood);
    bed.position.set(-69, 0.4, bz);
    bed.castShadow = true;
    herbGroup.add(bed);

    const soil = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.2, 0.64, 1.9)), matWood);
    soil.position.set(-69, 0.42, bz);
    herbGroup.add(soil);

    for (let f = 0; f < 4; f++) {
      const fx = -71.2 + f * 1.45;
      const bush = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.45, 0)), makeMat(0x16a34a, 0.85, 0));
      bush.position.set(fx, 0.95, bz);
      herbGroup.add(bush);
      const bloom = new THREE.Mesh(
        trackGeo(new THREE.DodecahedronGeometry(0.24, 0)),
        makeMat(flowerColors[(i + f) % flowerColors.length], 0.6, 0)
      );
      bloom.position.set(fx, 1.35, bz);
      herbGroup.add(bloom);
    }
  }
  registerLocation('herb-garden', herbGroup);

  // บ่อขยะเปียก (Wet Waste Compost Pit)
  const wasteGroup = new THREE.Group();
  const wPad = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10, 0.22, 8)), matConcrete);
  wPad.position.set(-67, 0.11, 37);
  wasteGroup.add(wPad);
  const matMeshGreen = makeMat(0x10b981, 0.65, 0.1);
  [-70, -67, -64].forEach((wx) => {
    const bin = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.15, 1.15, 1.8, 8)), matMeshGreen);
    bin.position.set(wx, 1.0, 37);
    bin.castShadow = true;
    wasteGroup.add(bin);
    const lid = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.22, 1.22, 0.2, 8)), makeMat(0x065f46, 0.7, 0.1));
    lid.position.set(wx, 1.95, 37);
    wasteGroup.add(lid);
  });
  registerLocation('wet-waste-pit', wasteGroup);

  // ==================== 9. โซนขวา CANTEEN (โรงอาหาร) ====================
  const canteenGroup = new THREE.Group();
  const cFloor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(22, 0.4, 20)), matCream);
  cFloor.position.set(57, 0.2, -31);
  cFloor.receiveShadow = true;
  canteenGroup.add(cFloor);

  // Yellow support columns
  [47.5, 57, 66.5].forEach((px) => {
    [-39.5, -22.5].forEach((pz) => {
      const col = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.32, 0.36, 6.2, 8)), matYellowPillar);
      col.position.set(px, 3.2, pz);
      col.castShadow = true;
      canteenGroup.add(col);
    });
  });

  // Curved canteen silver roof oriented cleanly overhead
  const cHalfAngle = Math.PI * 0.34;
  const cRadius = 12.5;
  const cScaleY = 0.68;
  const cRoofGeo = new THREE.CylinderGeometry(
    cRadius,
    cRadius,
    23.5,
    24,
    1,
    true,
    Math.PI / 2 - cHalfAngle,
    cHalfAngle * 2
  );
  cRoofGeo.rotateZ(Math.PI / 2);
  const cRoof = new THREE.Mesh(trackGeo(cRoofGeo), roofDomeMat);
  cRoof.position.set(57, 6.3 - cRadius * Math.cos(cHalfAngle) * cScaleY, -31);
  cRoof.scale.set(1, cScaleY, 1);
  cRoof.castShadow = true;
  cRoof.receiveShadow = true;
  canteenGroup.add(cRoof);

  // Food counter along north back wall
  const counter = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(18, 1.4, 2.2)), makeMat(0xf97316, 0.65, 0.05));
  counter.position.set(57, 0.9, -38.8);
  counter.castShadow = true;
  canteenGroup.add(counter);

  // Colorful canteen tables & benches
  const tableColors = [0xf59e0b, 0x38bdf8, 0xf472b6];
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const tx = 51 + col * 6;
      const tz = -34 + row * 4.2;
      const tMesh = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(4.0, 0.85, 1.8)),
        makeMat(tableColors[(row + col) % tableColors.length], 0.65, 0.04)
      );
      tMesh.position.set(tx, 0.65, tz);
      tMesh.castShadow = true;
      canteenGroup.add(tMesh);
    }
  }

  const canteenLight = new THREE.PointLight(0xffdfb0, 0, 28, 1.5);
  canteenLight.position.set(57, 6.8, -31);
  root.add(canteenLight);
  nightPointLights.push({ light: canteenLight, maxIntensity: 4.5 });
  registerLocation('canteen', canteenGroup);

  // ==================== 10. วัด (WAT BO TEMPLE - ด้านหน้าทิศใต้ฝั่งขวา) ====================
  const templeGroup = new THREE.Group();
  // Temple compound stone yard
  const tYard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(34, 0.24, 34)), matCream);
  tYard.position.set(94, 0.12, 27);
  tYard.receiveShadow = true;
  templeGroup.add(tYard);

  // Temple ornate white-gold wall
  const tWallFront = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(34, 2.0, 0.6)), matWhite);
  tWallFront.position.set(94, 1.0, 44);
  tWallFront.castShadow = true;
  templeGroup.add(tWallFront);

  // Ubosot (พระอุโบสถ)
  const uBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(14, 1.4, 20)), matWhite);
  uBase.position.set(91, 0.8, 25);
  uBase.castShadow = true;
  templeGroup.add(uBase);

  const uWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.5, 4.4, 16)), matWhite);
  uWall.position.set(91, 3.6, 25);
  uWall.castShadow = true;
  templeGroup.add(uWall);

  // Glowing temple windows/doors
  const uDoor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 3.4, 16.3)), winMatWarm);
  uDoor.position.set(91, 3.4, 25);
  templeGroup.add(uDoor);

  // Surrounding Ubosot pillars
  [-5.8, 5.8].forEach((ox) => {
    for (let pz = -7.5; pz <= 7.5; pz += 3.75) {
      const col = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.28, 4.6, 8)), matWhite);
      col.position.set(91 + ox, 3.6, 25 + pz);
      templeGroup.add(col);
    }
  });

  // Multi-tiered Thai roof (lower + upper orange-gold gable roofs + Chofah)
  const makeThaiRoof = (w: number, d: number, h: number, y: number, color: number) => {
    const shape = new THREE.Shape();
    shape.moveTo(-w / 2, 0);
    shape.lineTo(w / 2, 0);
    shape.lineTo(0, h);
    shape.closePath();
    const geo = trackGeo(new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false }));
    geo.translate(0, 0, -d / 2);
    const mesh = new THREE.Mesh(geo, makeMat(color, 0.55, 0.1));
    mesh.position.set(91, y, 25);
    mesh.castShadow = true;
    return mesh;
  };
  templeGroup.add(makeThaiRoof(15.5, 20.5, 3.2, 5.8, 0xea580c));
  templeGroup.add(makeThaiRoof(11.0, 17.5, 3.4, 7.2, 0xdc2626));

  // Chofah spires at front & back gables
  [16.2, 33.8].forEach((cz) => {
    const chofah = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.32, 1.9, 6)), matGold);
    chofah.position.set(91, 11.2, cz);
    templeGroup.add(chofah);
  });

  // Golden Bell-Shaped Chedi (เจดีย์สีทอง) beside Ubosot
  const chediBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.2, 1.6, 7.2)), matWhite);
  chediBase.position.set(103.5, 0.9, 29);
  chediBase.castShadow = true;
  templeGroup.add(chediBase);
  const chediMid = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.6, 3.2, 3.2, 10)), matGold);
  chediMid.position.set(103.5, 3.2, 29);
  chediMid.castShadow = true;
  templeGroup.add(chediMid);
  const chediBell = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(2.7, 5.8, 12)), matGold);
  chediBell.position.set(103.5, 7.4, 29);
  chediBell.castShadow = true;
  templeGroup.add(chediBell);
  const chediTop = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.45, 2.8, 8)), matGold);
  chediTop.position.set(103.5, 11.4, 29);
  templeGroup.add(chediTop);

  const templeLight = new THREE.PointLight(0xfbbf24, 0, 32, 1.4);
  templeLight.position.set(97, 8, 30);
  root.add(templeLight);
  nightPointLights.push({ light: templeLight, maxIntensity: 5.0 });
  registerLocation('temple', templeGroup);

  // ==================== 10B. ลานปูนด้านบนวัด, เมรุ และลานจอดรถ ====================
  // Concrete Plaza & Parking Lot above the temple (Z = -48.5 .. +10, X = 77 .. 111)
  const parkingGroup = new THREE.Group();
  const concreteYardMat = makeMat(0xcbd5e1, 0.88, 0.02);
  const concreteCurbMat = makeMat(0x94a3b8, 0.85, 0.03);
  const parkingBayMat = makeMat(0x64748b, 0.9, 0.03);

  // Main concrete plaza slab replacing the green grass north of the temple
  const upperConcreteYard = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(34, 0.24, 58.5)),
    concreteYardMat
  );
  upperConcreteYard.position.set(94, 0.12, -19.25);
  upperConcreteYard.receiveShadow = true;
  parkingGroup.add(upperConcreteYard);

  // Driveway apron connecting north edge to back road (ถนนเล็ก)
  const northDriveway = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(12, 0.22, 4.0)),
    concreteCurbMat
  );
  northDriveway.position.set(103, 0.11, -49.5);
  northDriveway.receiveShadow = true;
  parkingGroup.add(northDriveway);

  // Perimeter temple walls on East (X=111) and partial North (X=77..97)
  const eastTempleWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.6, 2.0, 92)), matWhite);
  eastTempleWall.position.set(110.8, 1.0, -2);
  eastTempleWall.castShadow = true;
  parkingGroup.add(eastTempleWall);

  const northTempleWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(20, 2.0, 0.6)), matWhite);
  northTempleWall.position.set(87, 1.0, -48.2);
  northTempleWall.castShadow = true;
  parkingGroup.add(northTempleWall);

  // Parking Zone 1: South-of-Meru Open Lot (Z = -10 .. +8, X = 78.5 .. 109.5)
  const parkingPad1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(30.5, 0.04, 17.5)), parkingBayMat);
  parkingPad1.position.set(94, 0.26, -1.0);
  parkingPad1.receiveShadow = true;
  parkingGroup.add(parkingPad1);

  // Parking Zone 2: East Row along Concrete Plaza (X = 99 .. 109, Z = -44 .. -12)
  const parkingPad2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.0, 0.04, 30.0)), parkingBayMat);
  parkingPad2.position.set(104, 0.26, -27.5);
  parkingPad2.receiveShadow = true;
  parkingGroup.add(parkingPad2);

  // Crisp white parking stall lines (Zone 1: bottom row at Z=4, top row at Z=-6)
  const stallLineGeo = trackGeo(new THREE.BoxGeometry(0.16, 0.03, 4.6));
  for (let i = 0; i <= 6; i++) {
    const sx = 81.5 + i * 4.2;
    const lineSouth = new THREE.Mesh(stallLineGeo, matWhite);
    lineSouth.position.set(sx, 0.29, 4.5);
    parkingGroup.add(lineSouth);

    const lineNorth = new THREE.Mesh(stallLineGeo, matWhite);
    lineNorth.position.set(sx, 0.29, -6.5);
    parkingGroup.add(lineNorth);
  }

  // East row horizontal stall lines
  const stallLineHorizGeo = trackGeo(new THREE.BoxGeometry(4.8, 0.03, 0.16));
  for (let i = 0; i <= 6; i++) {
    const sz = -40 + i * 4.2;
    const lineEast = new THREE.Mesh(stallLineHorizGeo, matWhite);
    lineEast.position.set(105.8, 0.29, sz);
    parkingGroup.add(lineEast);
  }

  // Parking Signboard ("ลานจอดรถ")
  const pSignPost = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.12, 0.14, 3.2, 8)), matDarkIron);
  pSignPost.position.set(96.5, 1.6, 8.6);
  parkingGroup.add(pSignPost);
  const pSignTex = trackTex(createSmallSignTexture('ลานจอดรถ', '#1e40af', '#ffffff', maxAnisotropy));
  const pSignBoard = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(4.2, 1.2, 0.16)),
    trackMat(new THREE.MeshStandardMaterial({ map: pSignTex, roughness: 0.4 }))
  );
  pSignBoard.position.set(96.5, 3.2, 8.6);
  parkingGroup.add(pSignBoard);

  // Cute Low-Poly Parked Cars inside stalls
  const addParkedCar = (color: number, x: number, z: number, rotY: number) => {
    const pCar = new THREE.Group();
    const chassis = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.4, 0.95, 1.75)), makeMat(color, 0.45, 0.25));
    chassis.position.y = 0.72;
    chassis.castShadow = true;
    pCar.add(chassis);
    const cabin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.9, 0.8, 1.5)), matWhite);
    cabin.position.set(-0.15, 1.52, 0);
    cabin.castShadow = true;
    pCar.add(cabin);
    const wGeo = trackGeo(new THREE.CylinderGeometry(0.35, 0.35, 0.24, 8));
    [
      [-1.0, 0.88],
      [1.0, 0.88],
      [-1.0, -0.88],
      [1.0, -0.88],
    ].forEach(([wx, wz]) => {
      const w = new THREE.Mesh(wGeo, matDarkIron);
      w.rotation.x = Math.PI / 2;
      w.position.set(wx, 0.35, wz);
      pCar.add(w);
    });
    pCar.position.set(x, 0.26, z);
    pCar.rotation.y = rotY;
    parkingGroup.add(pCar);
  };

  addParkedCar(0x3b82f6, 83.6, 4.5, Math.PI / 2);
  addParkedCar(0xeab308, 92.0, 4.5, Math.PI / 2);
  addParkedCar(0x10b981, 87.8, -6.5, -Math.PI / 2);
  addParkedCar(0xec4899, 100.4, -6.5, -Math.PI / 2);
  addParkedCar(0x94a3b8, 105.8, -25.3, 0);
  addParkedCar(0xf97316, 105.8, -33.7, 0);

  registerLocation('temple-parking', parkingGroup);

  // เมรุ (Thai Crematorium on the north-west side of the concrete yard)
  const meruGroup = new THREE.Group();
  const mx = 87;
  const mz = -27;

  // Raised stepped concrete & white terrace
  const mTerrace1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(14.5, 0.9, 16.5)), matWhite);
  mTerrace1.position.set(mx, 0.65, mz);
  mTerrace1.castShadow = true;
  mTerrace1.receiveShadow = true;
  meruGroup.add(mTerrace1);

  const mTerrace2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(11.6, 1.0, 13.4)), matCream);
  mTerrace2.position.set(mx, 1.6, mz);
  mTerrace2.castShadow = true;
  mTerrace2.receiveShadow = true;
  meruGroup.add(mTerrace2);

  // Front & East ceremonial steps
  const mStairsFront = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.4, 1.3, 2.4)), matWhite);
  mStairsFront.position.set(mx, 0.85, mz + 8.6);
  meruGroup.add(mStairsFront);
  const mStairsEast = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.4, 1.3, 4.4)), matWhite);
  mStairsEast.position.set(mx + 7.6, 0.85, mz);
  meruGroup.add(mStairsEast);

  // Balustrade corner posts on terrace
  [-5.4, 5.4].forEach((ox) => {
    [-6.2, 6.2].forEach((oz) => {
      const post = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.55, 1.1, 0.55)), matWhite);
      post.position.set(mx + ox, 2.55, mz + oz);
      meruGroup.add(post);
      const cap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.38, 0.6, 4)), matGold);
      cap.rotation.y = Math.PI / 4;
      cap.position.set(mx + ox, 3.35, mz + oz);
      meruGroup.add(cap);
    });
  });

  // Main Crematorium Pavilion Hall
  const mHall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.6, 3.8, 9.2)), matWhite);
  mHall.position.set(mx, 4.0, mz);
  mHall.castShadow = true;
  meruGroup.add(mHall);

  // Glowing golden-warm doorway/windows at night
  const mArch = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 2.6, 9.4)), winMatWarm);
  mArch.position.set(mx, 3.5, mz);
  meruGroup.add(mArch);
  const mArchSide = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.8, 2.4, 2.6)), winMatSoft);
  mArchSide.position.set(mx, 3.6, mz);
  meruGroup.add(mArchSide);

  // Pillars around hall
  [-4.2, 4.2].forEach((ox) => {
    [-4.8, 0, 4.8].forEach((oz) => {
      const col = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.28, 4.0, 8)), matWhite);
      col.position.set(mx + ox, 4.0, mz + oz);
      col.castShadow = true;
      meruGroup.add(col);
    });
  });

  // Multi-tiered Thai roof above Meru
  const makeMeruRoof = (w: number, d: number, h: number, y: number, color: number) => {
    const shape = new THREE.Shape();
    shape.moveTo(-w / 2, 0);
    shape.lineTo(w / 2, 0);
    shape.lineTo(0, h);
    shape.closePath();
    const geo = trackGeo(new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false }));
    geo.translate(0, 0, -d / 2);
    const mesh = new THREE.Mesh(geo, makeMat(color, 0.55, 0.1));
    mesh.position.set(mx, y, mz);
    mesh.castShadow = true;
    return mesh;
  };
  meruGroup.add(makeMeruRoof(10.8, 12.2, 2.5, 5.9, 0xea580c));
  meruGroup.add(makeMeruRoof(7.6, 9.6, 2.4, 7.1, 0xdc2626));

  // Traditional Tall Slender Crematorium Chimney (ปล่องเมรุ)
  const chimneyBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.2, 1.8, 2.2)), matWhite);
  chimneyBase.position.set(mx, 8.8, mz - 1.6);
  chimneyBase.castShadow = true;
  meruGroup.add(chimneyBase);
  const chimneyShaft = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.62, 0.95, 5.4, 8)), matWhite);
  chimneyShaft.position.set(mx, 12.2, mz - 1.6);
  chimneyShaft.castShadow = true;
  meruGroup.add(chimneyShaft);
  const chimneyRing = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.88, 0.88, 0.35, 8)), matGold);
  chimneyRing.position.set(mx, 14.5, mz - 1.6);
  meruGroup.add(chimneyRing);
  const chimneyCap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.65, 1.3, 8)), matGold);
  chimneyCap.position.set(mx, 15.3, mz - 1.6);
  meruGroup.add(chimneyCap);

  const meruLight = new THREE.PointLight(0xffd27d, 0, 24, 1.5);
  meruLight.position.set(mx, 5.2, mz + 5.5);
  root.add(meruLight);
  nightPointLights.push({ light: meruLight, maxIntensity: 3.6 });

  registerLocation('crematorium', meruGroup);

  // ==================== 11. STREET LAMPS (ไฟถนนสว่างตอนกลางคืน) ====================
  const lampPositions: [number, number][] = [
    [-55, 48.8],
    [-30, 48.8],
    [-4, 48.8],
    [22, 48.8],
    [48, 48.8],
    [74, 48.8],
    [-45, -48.0],
    [-15, -48.0],
    [15, -48.0],
    [45, -48.0],
    [-22, 24],
    [24, 24],
    [24, -20],
    [-22, -20],
    [78.5, -12],
    [98, -12],
    [98, -42],
  ];

  const lampPoleGeo = trackGeo(new THREE.CylinderGeometry(0.12, 0.18, 5.0, 6));
  const lampHeadGeo = trackGeo(new THREE.SphereGeometry(0.38, 8, 8));
  const lampGroup = new THREE.Group();

  lampPositions.forEach(([lx, lz], idx) => {
    const pole = new THREE.Mesh(lampPoleGeo, matDarkIron);
    pole.position.set(lx, 2.5, lz);
    pole.castShadow = true;
    lampGroup.add(pole);

    const bulb = new THREE.Mesh(lampHeadGeo, bulbMat);
    bulb.position.set(lx, 5.1, lz);
    lampGroup.add(bulb);

    // Pooled PointLights on alternating / key lamps for rich night pools without shader bloat
    if (!isSoftwareGl || idx % 2 === 0) {
      if (idx % 2 === 0) {
        const sLight = new THREE.PointLight(0xfde047, 0, 22, 1.6);
        sLight.position.set(lx, 4.9, lz);
        root.add(sLight);
        nightPointLights.push({ light: sLight, maxIntensity: 3.4 });
      }
    }
  });
  root.add(lampGroup);

  // ==================== 12. TREES & PALMS (INSTANCED LOW-POLY FOLIAGE) ====================
  const treeLocations: [number, number, number][] = [
    [-78, 51, 1.2],
    [-64, 51, 1.0],
    [-42, 51, 1.15],
    [-22, 51, 0.95],
    [24, 51, 1.1],
    [44, 51, 1.05],
    [66, 51, 1.2],
    [-68, 28, 1.1],
    [-51, 29, 0.95],
    [-36, 30, 1.0],
    [-35, -18, 1.05],
    [-22, -24, 0.9],
    [-5, -24, 0.95],
    [28, -24, 0.95],
    [39, -18, 1.05],
    [38, 28, 1.0],
    [52, 29, 0.95],
    [68, 28, 1.1],
    [-70, -49, 1.15],
    [-40, -49, 1.05],
    [0, -49, 1.1],
    [35, -49, 1.15],
    [68, -49, 1.2],
    [-92, 10, 1.4],
    [-95, -22, 1.5],
    [-90, 38, 1.3],
    [115, -18, 1.4],
    [115, -38, 1.35],
    [116, 12, 1.45],
    [118, 38, 1.3],
  ];

  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.32, 0.48, 2.4, 6));
  const crownGeo = trackGeo(new THREE.DodecahedronGeometry(1.9, 0));
  const trunkInst = new THREE.InstancedMesh(trunkGeo, matWood, treeLocations.length);
  const crownInst = new THREE.InstancedMesh(
    crownGeo,
    makeMat(0x22c55e, 0.85, 0.0, { flatShading: true }),
    treeLocations.length
  );
  trunkInst.castShadow = true;
  crownInst.castShadow = true;

  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();
  const leafShades = [0x22c55e, 0x16a34a, 0x4ade80, 0x65a30d];

  treeLocations.forEach(([tx, tz, sc], i) => {
    dummy.position.set(tx, 1.2 * sc, tz);
    dummy.scale.set(sc, sc, sc);
    dummy.rotation.y = i * 1.1;
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, 3.2 * sc, tz);
    dummy.scale.set(sc * 1.05, sc * 1.15, sc * 1.05);
    dummy.updateMatrix();
    crownInst.setMatrixAt(i, dummy.matrix);

    cTmp.setHex(leafShades[i % leafShades.length]);
    crownInst.setColorAt(i, cTmp);
  });
  trunkInst.instanceMatrix.needsUpdate = true;
  crownInst.instanceMatrix.needsUpdate = true;
  if (crownInst.instanceColor) crownInst.instanceColor.needsUpdate = true;
  trunkInst.computeBoundingSphere();
  crownInst.computeBoundingSphere();
  root.add(trunkInst, crownInst);

  // Palm trees in front of อาคารพุทธรักษา (just like Image 2!)
  const palmPositions: [number, number][] = [
    [-4, -27],
    [7, -27],
    [18, -27],
    [29, -27],
  ];
  palmPositions.forEach(([px, pz]) => {
    const palm = new THREE.Group();
    const pTrunk = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.22, 0.36, 5.0, 6)), matLightWood);
    pTrunk.position.set(px, 2.5, pz);
    pTrunk.castShadow = true;
    palm.add(pTrunk);
    for (let f = 0; f < 5; f++) {
      const frond = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.75, 2.6, 4)), makeMat(0x16a34a, 0.8, 0));
      frond.position.set(px, 5.1, pz);
      frond.rotation.z = Math.PI / 2.6;
      frond.rotation.y = (f / 5) * Math.PI * 2;
      palm.add(frond);
    }
    root.add(palm);
  });

  // ==================== 13. MOVING LOW-POLY CARS ON MAIN & BACK ROADS ====================
  const buildCar = (color: number, x: number, z: number, dir: 1 | -1, speed: number, limitX: number) => {
    const car = new THREE.Group();
    const chassis = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.6, 1.0, 1.8)), makeMat(color, 0.45, 0.25));
    chassis.position.y = 0.75;
    chassis.castShadow = true;
    car.add(chassis);
    const cabin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.0, 0.85, 1.55)), matWhite);
    cabin.position.set(-0.2, 1.6, 0);
    cabin.castShadow = true;
    car.add(cabin);

    const headlightsMat = makeMat(0xfef9c3, 0.2, 0.1, {
      emissive: 0xfef08a,
      emissiveIntensity: 0,
    });
    [-0.55, 0.55].forEach((lz) => {
      const hl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.15, 0.28, 0.34)), headlightsMat);
      hl.position.set(1.82, 0.75, lz);
      car.add(hl);
    });

    const wheelGeo = trackGeo(new THREE.CylinderGeometry(0.38, 0.38, 0.28, 10));
    [
      [-1.1, 0.92],
      [1.1, 0.92],
      [-1.1, -0.92],
      [1.1, -0.92],
    ].forEach(([wx, wz]) => {
      const w = new THREE.Mesh(wheelGeo, matDarkIron);
      w.rotation.x = Math.PI / 2;
      w.position.set(wx, 0.38, wz);
      car.add(w);
    });

    car.position.set(x, 0.08, z);
    if (dir === -1) car.rotation.y = Math.PI;
    root.add(car);
    cars.push({ group: car, speed, dir, limitX, headlightsMat });
  };

  buildCar(0x38bdf8, -50, 61.2, 1, 7.5, 130);
  buildCar(0xf43f5e, 60, 53.8, -1, 8.2, 130);
  buildCar(0xfacc15, -15, -51.5, 1, 4.5, 110);

  // ==================== 14. SKY ELEMENTS (CLOUDS, SUN, MOON, STARS) ====================
  const cloudMat = makeMat(0xffffff, 0.92, 0.0);
  for (let i = 0; i < 6; i++) {
    const cloud = new THREE.Group();
    const parts = 3;
    for (let p = 0; p < parts; p++) {
      const puff = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(3.2 - p * 0.5, 0)), cloudMat);
      puff.position.set((p - 1) * 3.1, p === 1 ? 0.9 : 0, 0);
      puff.scale.set(1.2, 0.72, 0.9);
      cloud.add(puff);
    }
    cloud.position.set(-90 + i * 38, 44 + (i % 3) * 5, -45 + (i % 2) * 75);
    root.add(cloud);
    clouds.push(cloud);
  }

  // Sun & Moon orbs high in the sky
  const sunMesh = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(5.5, 16, 16)),
    trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xfde047,
      })
    )
  );
  sunMesh.position.set(70, 95, -50);
  root.add(sunMesh);

  const moonMesh = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(4.2, 16, 16)),
    trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xf1f5f9,
      })
    )
  );
  moonMesh.position.set(-65, 88, -60);
  moonMesh.visible = false;
  root.add(moonMesh);

  // Night Starfield
  const starCount = 260;
  const starPositions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.42;
    const r = 185;
    starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPositions[i * 3 + 1] = r * Math.cos(phi) + 18;
    starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = trackGeo(new THREE.BufferGeometry());
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  const starMat = trackMat(
    new THREE.PointsMaterial({
      color: 0xfef9c3,
      size: 1.4,
      transparent: true,
      opacity: 0,
    })
  );
  const starsGroup = new THREE.Points(starGeo, starMat);
  root.add(starsGroup);

  return {
    root,
    locationGroups,
    clickableMeshes,
    nightWindowMaterials,
    nightBulbMaterials,
    nightPointLights,
    flagMesh,
    flagBasePositions,
    cars,
    clouds,
    starsGroup,
    moonMesh,
    sunMesh,
    disposables: { geometries, materials, textures },
  };
}
