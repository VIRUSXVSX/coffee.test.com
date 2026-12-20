import * as THREE from 'three';
import {
  ROOM_ZONES, PORTAL_DEFINITIONS, ATMOSPHERE_PRESETS, FLOOR_THEMES
} from './virtual-cafe-catalog.js';

/* ==========================================================================
   PROCEDURAL PBR TEXTURES (High-Res, Zero External Broken Links)
   ========================================================================== */
function makeCanvasTexture(width, height, drawFn, repeatX = 1, repeatY = 1) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  drawFn(ctx, width, height);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFloorTexture(theme) {
  return makeCanvasTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = theme.c1;
    ctx.fillRect(0, 0, w, h);
    const half = w / 2;
    ctx.fillStyle = theme.c2;
    ctx.fillRect(0, 0, half, half);
    ctx.fillRect(half, half, half, half);

    // Realistic marble veining
    ctx.strokeStyle = 'rgba(255,255,255,0.1)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 22; i++) {
      ctx.beginPath();
      ctx.moveTo(Math.random() * w, Math.random() * h);
      ctx.bezierCurveTo(Math.random() * w, Math.random() * h, Math.random() * w, Math.random() * h, Math.random() * w, Math.random() * h);
      ctx.stroke();
    }

    // Polished grout lines
    ctx.strokeStyle = 'rgba(0,0,0,0.2)';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, half - 4, half - 4);
    ctx.strokeRect(half + 2, 2, half - 4, half - 4);
    ctx.strokeRect(2, half + 2, half - 4, half - 4);
    ctx.strokeRect(half + 2, half + 2, half - 4, half - 4);

    // Ornamental center medallion
    ctx.fillStyle = theme.accent;
    ctx.globalAlpha = 0.32;
    ctx.beginPath();
    ctx.moveTo(half, half - 22);
    ctx.lineTo(half + 22, half);
    ctx.lineTo(half, half + 22);
    ctx.lineTo(half - 22, half);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
  }, 18, 18);
}

function createWoodTexture(base = '#5e3a22', grain = '#3d2312') {
  return makeCanvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = grain;
    for (let i = 0; i < 60; i++) {
      ctx.globalAlpha = 0.14 + Math.random() * 0.22;
      ctx.lineWidth = 1 + Math.random() * 2.5;
      const y = (i / 60) * h;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.quadraticCurveTo(w * 0.5, y + (Math.random() - 0.5) * 14, w, y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }, 2, 2);
}

function createRugTexture(primary = '#7c1d26', gold = '#eab308', accent = '#1e293b') {
  return makeCanvasTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = primary;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = gold;
    ctx.lineWidth = 18;
    ctx.strokeRect(20, 20, w - 40, h - 40);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 9;
    ctx.strokeRect(46, 46, w - 92, h - 92);
    ctx.fillStyle = gold;
    ctx.globalAlpha = 0.36;
    ctx.beginPath();
    ctx.moveTo(w / 2, 85);
    ctx.lineTo(w - 85, h / 2);
    ctx.lineTo(w / 2, h - 85);
    ctx.lineTo(85, h / 2);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 0.88;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 56, 0, Math.PI * 2);
    ctx.fill();
  }, 1, 1);
}

function createSignTexture(title, subtitle = '', bg = '#1c110b', fg = '#f4c47c') {
  return makeCanvasTexture(512, 180, (ctx, w, h) => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = fg;
    ctx.lineWidth = 8;
    ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.shadowColor = fg;
    ctx.shadowBlur = 14;
    ctx.fillStyle = fg;
    ctx.font = 'bold 50px Cairo, Segoe UI, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, w / 2, subtitle ? h * 0.41 : h * 0.52);
    ctx.shadowBlur = 0;
    if (subtitle) {
      ctx.fillStyle = '#fff6ea';
      ctx.font = '700 25px Cairo, Segoe UI, sans-serif';
      ctx.fillText(subtitle, w / 2, h * 0.77);
    }
  }, 1, 1);
}

/* ==========================================================================
   MAIN 3D CAFE WORLD CLASS
   ========================================================================== */
export class VirtualCafeWorld {
  constructor(canvas) {
    this.canvas = canvas;
    this.scene = new THREE.Scene();
    this.clock = new THREE.Clock();

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;

    this.camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.2, 220);
    this.camera.position.set(0, 9, 14);

    // Interactive & animated registries
    this.portals = [];
    this.seats = [];
    this.gameStations = [
      { id: 'pool', label: 'طاولة البلياردو الاحترافية', sub: 'العب فردي أو 1v1 أو فريق ضد فريق أونلاين', icon: '🎱', x: 21, z: 0, radius: 3.6 },
      { id: 'darts', label: 'ركن الأركيد والدارتس', sub: 'تحدي الدارتس والنرد داخل القهوة', icon: '🎯', x: 19.5, z: -9.2, radius: 2.8 },
      { id: 'barista', label: 'تحدي الباريستا السريع', sub: 'حضّر طلبات الزبائن واكسب بن ذهبي', icon: '☕', x: 0, z: -3.4, radius: 2.4 }
    ];
    this.collectibles = [];
    this.smokeEmitters = [];
    this.animatedProps = [];
    this.eqBars = [];
    this.aquariumFish = [];
    this.danceTiles = [];
    this.fireworkBursts = [];
    this.customFurnitureMap = new Map();
    this.buildGhost = null;
    this.buildGhostType = null;

    // Shared PBR Materials
    this.woodTex = createWoodTexture();
    this.darkWoodTex = createWoodTexture('#3b2314', '#221208');
    this.mats = {
      wood: new THREE.MeshStandardMaterial({ map: this.woodTex, roughness: 0.52, metalness: 0.08 }),
      darkWood: new THREE.MeshStandardMaterial({ map: this.darkWoodTex, roughness: 0.44, metalness: 0.14 }),
      marble: new THREE.MeshStandardMaterial({ color: 0xf6efe6, roughness: 0.18, metalness: 0.1 }),
      gold: new THREE.MeshStandardMaterial({ color: 0xf4c44e, roughness: 0.22, metalness: 0.88 }),
      chrome: new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.15, metalness: 0.94 }),
      velvetRed: new THREE.MeshStandardMaterial({ color: 0x881337, roughness: 0.84, metalness: 0.06 }),
      velvetTeal: new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.8, metalness: 0.06 }),
      velvetNavy: new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.8, metalness: 0.06 }),
      velvetCream: new THREE.MeshStandardMaterial({ color: 0xefe2cf, roughness: 0.78, metalness: 0.04 }),
      wall: new THREE.MeshStandardMaterial({ color: 0x2b1c15, roughness: 0.82, metalness: 0.06 }),
      wallAccent: new THREE.MeshStandardMaterial({ color: 0x452c1f, roughness: 0.7, metalness: 0.12 }),
      glass: new THREE.MeshPhysicalMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.3, roughness: 0.06, metalness: 0.12 }),
      leaf: new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.68, metalness: 0.02 }),
      pot: new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.72, metalness: 0.05 })
    };

    this.weatherMode = 'fireflies';
    this.weatherSystem = null;
    this.smokeParticles = [];
    this.discoMode = false;

    this._initLights();
    this._buildSkyDome();
    this._buildArchitecture();
    this._buildMainBarAndHall();
    this._buildGamesRoom();
    this._buildCinemaRoom();
    this._buildVipLounge();
    this._buildFadfadaNook();
    this._buildGardenTerrace();
    this._buildPortals();
    this._buildCollectibles();
    this._buildNpcSayed();
    this._buildWalkTargetRing();
    this.setAtmosphere('cozy');
    this.setWeather('fireflies');

    window.addEventListener('resize', () => this.onResize());
  }

  onResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  setQuality(level) {
    const map = { low: 0.85, medium: 1.25, high: 1.65, ultra: Math.min(window.devicePixelRatio || 1, 2) };
    this.renderer.setPixelRatio(map[level] || 1.4);
    this.renderer.shadowMap.enabled = level !== 'low';
    this.dirLight.castShadow = level !== 'low';
  }

  setAtmosphere(presetId) {
    const p = ATMOSPHERE_PRESETS.find((x) => x.id === presetId) || ATMOSPHERE_PRESETS[0];
    this.currentAtmosphere = p;
    this.scene.background = new THREE.Color(p.bg);
    this.scene.fog = new THREE.Fog(p.fog, p.fogNear, p.fogFar);
    this.hemiLight.color.setHex(p.ambColor);
    this.hemiLight.intensity = p.ambInt;
    this.dirLight.color.setHex(p.dirColor);
    this.dirLight.intensity = p.dirInt;
    this.discoMode = p.id === 'disco';
    if (this.starField) this.starField.visible = p.id !== 'morning';
    if (this.moonMesh) this.moonMesh.visible = p.id !== 'morning';
  }

  setFloorTheme(themeId) {
    const t = FLOOR_THEMES.find((x) => x.id === themeId) || FLOOR_THEMES[0];
    if (this.floorMesh) {
      if (this.floorMesh.material.map) this.floorMesh.material.map.dispose();
      this.floorMesh.material.map = createFloorTexture(t);
      this.floorMesh.material.needsUpdate = true;
    }
  }

  setWeather(mode) {
    this.weatherMode = mode;
    if (this.weatherSystem) {
      this.scene.remove(this.weatherSystem);
      this.weatherSystem.geometry.dispose();
      this.weatherSystem.material.dispose();
      this.weatherSystem = null;
    }
    if (mode === 'clear') return;

    const count = mode === 'rain' ? 950 : mode === 'snow' ? 620 : 320;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const palette = {
      rain: [0x93c5fd],
      snow: [0xffffff],
      fireflies: [0xfde047, 0xfbbf24, 0x34d399],
      petals: [0xf9a8d4, 0xfbcfe8, 0xf472b6],
      confetti: [0xf43f5e, 0x38bdf8, 0xfacc15, 0x34d399, 0xa855f7],
      embers: [0xf97316, 0xef4444, 0xfacc15],
      steam: [0xfef3c7, 0xffffff]
    }[mode] || [0xfde047];

    const col = new THREE.Color();
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 74;
      positions[i * 3 + 1] = Math.random() * 15 + 0.5;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 74;
      col.setHex(palette[i % palette.length]);
      colors[i * 3] = col.r;
      colors[i * 3 + 1] = col.g;
      colors[i * 3 + 2] = col.b;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const mat = new THREE.PointsMaterial({
      size: mode === 'rain' ? 0.16 : mode === 'confetti' ? 0.32 : 0.24,
      vertexColors: true,
      transparent: true,
      opacity: mode === 'steam' ? 0.45 : 0.88,
      blending: mode === 'fireflies' || mode === 'embers' ? THREE.AdditiveBlending : THREE.NormalBlending,
      depthWrite: false
    });
    this.weatherSystem = new THREE.Points(geo, mat);
    this.scene.add(this.weatherSystem);
  }

  /* ==========================================================================
     STARRY SKY DOME & GLOWING MOON
     ========================================================================== */
  _buildSkyDome() {
    const count = 420;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.42;
      const r = 82;
      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = r * Math.cos(phi) + 8;
      pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.starField = new THREE.Points(
      geo,
      new THREE.PointsMaterial({ color: 0xfff8dc, size: 0.65, transparent: true, opacity: 0.85 })
    );
    this.scene.add(this.starField);

    this.moonMesh = new THREE.Mesh(
      new THREE.SphereGeometry(4.2, 24, 24),
      new THREE.MeshBasicMaterial({ color: 0xfef3c7 })
    );
    this.moonMesh.position.set(-38, 42, -52);
    this.scene.add(this.moonMesh);
  }

  _initLights() {
    this.hemiLight = new THREE.HemisphereLight(0xffe4c4, 0x2a1810, 0.72);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(0xffcf99, 1.25);
    this.dirLight.position.set(22, 34, 18);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.set(2048, 2048);
    this.dirLight.shadow.camera.near = 2;
    this.dirLight.shadow.camera.far = 95;
    const d = 38;
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = d;
    this.dirLight.shadow.camera.bottom = -d;
    this.dirLight.shadow.bias = -0.0005;
    this.scene.add(this.dirLight);

    this.wingLights = [
      this._addPointLight(0, 6.4, 0, 0xffc987, 2.3, 28),
      this._addPointLight(21, 5.8, 0, 0x38bdf8, 1.9, 24),
      this._addPointLight(-21, 5.5, 0, 0xa855f7, 1.8, 24),
      this._addPointLight(0, 5.8, -21, 0xfbbf24, 2.1, 24),
      this._addPointLight(-18, 5.4, 19, 0xfb7185, 1.8, 22),
      this._addPointLight(18, 5.6, 19, 0x6ee7b7, 1.8, 24)
    ];

    this.fireLight = this._addPointLight(0, 1.6, -27.5, 0xff6b2b, 2.5, 15);
  }

  _addPointLight(x, y, z, color, intensity, distance) {
    const l = new THREE.PointLight(color, intensity, distance, 1.5);
    l.position.set(x, y, z);
    this.scene.add(l);
    return l;
  }

  _buildWalkTargetRing() {
    this.walkRing = new THREE.Mesh(
      new THREE.RingGeometry(0.32, 0.46, 24),
      new THREE.MeshBasicMaterial({ color: 0xf4c47c, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    this.walkRing.rotation.x = -Math.PI / 2;
    this.walkRing.position.y = 0.04;
    this.walkRing.visible = false;
    this.scene.add(this.walkRing);
  }

  showWalkTarget(x, z) {
    this.walkRing.position.set(x, 0.04, z);
    this.walkRing.visible = true;
  }

  hideWalkTarget() {
    this.walkRing.visible = false;
  }

  _buildArchitecture() {
    const floorGeo = new THREE.PlaneGeometry(76, 76);
    const floorMat = new THREE.MeshStandardMaterial({
      map: createFloorTexture(FLOOR_THEMES[0]),
      roughness: 0.28,
      metalness: 0.14
    });
    this.floorMesh = new THREE.Mesh(floorGeo, floorMat);
    this.floorMesh.rotation.x = -Math.PI / 2;
    this.floorMesh.receiveShadow = true;
    this.floorMesh.name = 'walkableFloor';
    this.scene.add(this.floorMesh);

    const wallSpecs = [
      { x: 0, z: -36, w: 72, d: 1, h: 7.5 },
      { x: 0, z: 36, w: 72, d: 1, h: 3.0 },
      { x: -36, z: 0, w: 1, d: 72, h: 7.5 },
      { x: 36, z: 0, w: 1, d: 72, h: 7.5 }
    ];
    wallSpecs.forEach((w) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w.w, w.h, w.d), this.mats.wall);
      m.position.set(w.x, w.h / 2, w.z);
      m.receiveShadow = true;
      this.scene.add(m);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(w.w, 0.22, w.d + 0.18), this.mats.gold);
      trim.position.set(w.x, w.h - 0.3, w.z);
      this.scene.add(trim);
    });

    // Columns with warm sconces & hanging lanterns
    const pillarCoords = [
      [-11, -11], [11, -11], [-11, 11], [11, 11],
      [-28, -11], [-28, 11], [28, -11], [28, 11],
      [-11, -28], [11, -28]
    ];
    pillarCoords.forEach(([px, pz]) => {
      const group = new THREE.Group();
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.5, 1.3), this.mats.marble);
      base.position.y = 0.25;
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 6.8, 14), this.mats.wallAccent);
      shaft.position.y = 3.65;
      shaft.castShadow = true;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.06, 8, 20), this.mats.gold);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 6.7;
      const sconce = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 10), new THREE.MeshBasicMaterial({ color: 0xffd28a }));
      sconce.position.set(0, 4.4, 0.52);
      group.add(base, shaft, ring, sconce);
      group.position.set(px, 0, pz);
      this.scene.add(group);
    });

    // Illuminated pathways
    const pathMat = new THREE.MeshStandardMaterial({
      color: 0xd4a373,
      emissive: 0x5c3818,
      emissiveIntensity: 0.38,
      roughness: 0.35
    });
    const pathEW = new THREE.Mesh(new THREE.PlaneGeometry(58, 2.6), pathMat);
    pathEW.rotation.x = -Math.PI / 2;
    pathEW.position.y = 0.015;
    const pathNS = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 58), pathMat);
    pathNS.rotation.x = -Math.PI / 2;
    pathNS.position.y = 0.016;
    this.scene.add(pathEW, pathNS);
  }

  /* ==========================================================================
     WING 1: MAIN GRAND HALL, ESPRESSO BAR & RGB DANCE FLOOR
     ========================================================================== */
  _buildMainBarAndHall() {
    // Interactive RGB Dance Floor in center of Main Hall
    for (let gx = -2; gx <= 2; gx++) {
      for (let gz = -1; gz <= 2; gz++) {
        const mat = new THREE.MeshStandardMaterial({
          color: 0x2a1810,
          emissive: 0xf4c47c,
          emissiveIntensity: 0.12,
          roughness: 0.2,
          metalness: 0.3
        });
        const tile = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 1.12), mat);
        tile.rotation.x = -Math.PI / 2;
        tile.position.set(gx * 1.18, 0.022, 2.4 + gz * 1.18);
        this.scene.add(tile);
        this.danceTiles.push({ mesh: tile, offset: (gx + gz) * 0.5 });
      }
    }

    // Grand Espresso Bar Counter
    const barGroup = new THREE.Group();
    barGroup.position.set(0, 0, -5.5);
    const counterBody = new THREE.Mesh(new THREE.BoxGeometry(9.6, 1.15, 1.75), this.mats.darkWood);
    counterBody.position.y = 0.575;
    counterBody.castShadow = true;
    const counterTop = new THREE.Mesh(new THREE.BoxGeometry(9.9, 0.14, 2.05), this.mats.marble);
    counterTop.position.y = 1.2;
    counterTop.castShadow = true;
    const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.08, 0.08), new THREE.MeshBasicMaterial({ color: 0xf4c47c }));
    ledStrip.position.set(0, 1.1, 0.92);
    barGroup.add(counterBody, counterTop, ledStrip);

    // Dual-Group Espresso Machine
    const espBase = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.88, 0.92), this.mats.chrome);
    espBase.position.set(-2.5, 1.68, 0);
    espBase.castShadow = true;
    const espAccent = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.25, 0.96), this.mats.velvetRed);
    espAccent.position.set(-2.5, 1.98, 0);
    barGroup.add(espBase, espAccent);

    // Golden Coffee Roaster
    const roaster = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.95, 16), this.mats.gold);
    roaster.position.set(-0.3, 1.72, 0);
    barGroup.add(roaster);

    // Glass Pastry Case
    const caseBase = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.25, 1.0), this.mats.gold);
    caseBase.position.set(2.5, 1.38, 0);
    const caseGlass = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.85, 0.95), this.mats.glass);
    caseGlass.position.set(2.5, 1.88, 0);
    barGroup.add(caseBase, caseGlass);
    [0xf472b6, 0xf59e0b, 0x78350f].forEach((c, idx) => {
      const cake = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.24, 14), new THREE.MeshStandardMaterial({ color: c, roughness: 0.4 }));
      cake.position.set(1.85 + idx * 0.65, 1.62, 0);
      barGroup.add(cake);
    });

    // Glowing Main Sign
    const signBoard = new THREE.Mesh(
      new THREE.BoxGeometry(6.0, 1.65, 0.16),
      new THREE.MeshStandardMaterial({
        map: createSignTexture('القهوة يا معلم ☕', 'VIP 3D GRAND CAFE'),
        emissive: 0x4a290c,
        emissiveIntensity: 0.55
      })
    );
    signBoard.position.set(0, 4.5, 0);
    barGroup.add(signBoard);

    for (let i = -3.6; i <= 3.6; i += 1.8) {
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 2.2), this.mats.darkWood);
      cord.position.set(i, 4.5, 0.6);
      const shade = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.3, 14, 1, true), this.mats.gold);
      shade.position.set(i, 3.4, 0.6);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 10), new THREE.MeshBasicMaterial({ color: 0xffdf9e }));
      bulb.position.set(i, 3.28, 0.6);
      barGroup.add(cord, shade, bulb);
    }

    for (let i = -3.2; i <= 3.2; i += 1.6) {
      this.scene.add(this._createBarStool(i, -3.5));
      this.seats.push({ x: i, y: 0.72, z: -3.5, rotY: Math.PI, label: 'كرسي البار' });
    }
    this.scene.add(barGroup);
    this._createChandelier(0, 6.4, 2.5);

    [[-6.8, 2.5], [6.8, 2.5], [-6.8, 8.0], [6.8, 8.0]].forEach(([tx, tz]) => this._createCafeTableSet(tx, tz, true));
    [[-9.5, -9.5], [9.5, -9.5], [-9.5, 9.5], [9.5, 9.5]].forEach(([px, pz]) => this.scene.add(this._createPottedPlant(px, pz, 1.4)));
  }

  /* ==========================================================================
     WING 2: GAMES ROOM + LIVE DJ BOOTH WITH EQUALIZER
     ========================================================================== */
  _buildGamesRoom() {
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 1.5, 0.16),
      new THREE.MeshStandardMaterial({ map: createSignTexture('صالة الألعاب والـ DJ 🎮', 'دومينو • شطرنج • بلياردو', '#0b1628', '#38bdf8'), emissive: 0x0a2540 })
    );
    sign.position.set(35, 5.2, 0);
    sign.rotation.y = -Math.PI / 2;
    this.scene.add(sign);

    // Pool Table
    const pool = new THREE.Group();
    pool.position.set(21, 0, 0);
    const body = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.45, 2.5), this.mats.darkWood);
    body.position.y = 0.85;
    body.castShadow = true;
    const felt = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.08, 2.0), new THREE.MeshStandardMaterial({ color: 0x047857, roughness: 0.9 }));
    felt.position.y = 1.09;
    pool.add(body, felt);
    [[-1.8, -0.9], [1.8, -0.9], [-1.8, 0.9], [1.8, 0.9]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.85, 10), this.mats.darkWood);
      leg.position.set(lx, 0.42, lz);
      pool.add(leg);
    });
    [0xffffff, 0xef4444, 0xfacc15, 0x3b82f6, 0xa855f7, 0x111111, 0xf97316].forEach((c, idx) => {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 12), new THREE.MeshStandardMaterial({ color: c, roughness: 0.15, metalness: 0.2 }));
      b.position.set(idx === 0 ? -1.1 : 0.6 + (idx % 3) * 0.18, 1.18, (Math.floor(idx / 3) - 0.8) * 0.2);
      pool.add(b);
    });
    this.scene.add(pool);

    // Live DJ Booth with pulsing Equalizer Bars!
    const dj = new THREE.Group();
    dj.position.set(28, 0, -8.5);
    dj.rotation.y = -Math.PI / 4;
    const desk = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.15, 1.1), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35 }));
    desk.position.y = 0.58;
    dj.add(desk);
    [-0.75, 0.75].forEach((dx) => {
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.05, 18), this.mats.chrome);
      disc.position.set(dx, 1.2, 0);
      this.animatedProps.push({ mesh: disc, type: 'spin', speed: 4.0 });
      dj.add(disc);
    });
    const eqColors = [0x38bdf8, 0x818cf8, 0xc084fc, 0xf472b6, 0xfb7185, 0xfbbf24, 0x34d399];
    eqColors.forEach((hex, idx) => {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.0, 0.12), new THREE.MeshBasicMaterial({ color: hex }));
      bar.position.set(-1.05 + idx * 0.35, 1.7, -0.45);
      dj.add(bar);
      this.eqBars.push({ mesh: bar, phase: idx * 0.9 });
    });
    this.scene.add(dj);

    this._createCafeTableSet(22, -6.5, false, 'ترابيزة الدومينو');
    this._createCafeTableSet(22, 6.5, false, 'ترابيزة الشطرنج');
    this._createCafeTableSet(16, 6.5, false, 'ترابيزة XO');

    [16, 19.5, 23].forEach((ax, i) => {
      const arc = this._createArcadeMachine([0x38bdf8, 0xf43f5e, 0xa855f7][i]);
      arc.position.set(ax, 0, -10.5);
      this.scene.add(arc);
    });
  }

  /* ==========================================================================
     WING 3: CINEMA + GLOWING 3D AQUARIUM WITH SWIMMING FISH
     ========================================================================== */
  _buildCinemaRoom() {
    this.cinemaCanvas = document.createElement('canvas');
    this.cinemaCanvas.width = 512;
    this.cinemaCanvas.height = 256;
    this.cinemaCtx = this.cinemaCanvas.getContext('2d');
    this.cinemaTex = new THREE.CanvasTexture(this.cinemaCanvas);
    this.cinemaTex.colorSpace = THREE.SRGBColorSpace;

    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.35, 4.6, 8.6), this.mats.darkWood);
    frame.position.set(-34.8, 3.6, 0);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(8.1, 4.1), new THREE.MeshBasicMaterial({ map: this.cinemaTex }));
    screen.position.set(-34.55, 3.6, 0);
    screen.rotation.y = Math.PI / 2;
    this.scene.add(frame, screen);

    [-23, -17.5].forEach((sx, row) => {
      [-3.2, 3.2].forEach((sz) => {
        const sofa = this._createSofa(this.mats.velvetRed, 3.0);
        sofa.position.set(sx, 0, sz);
        sofa.rotation.y = -Math.PI / 2;
        this.scene.add(sofa);
        this.seats.push({ x: sx - 0.1, y: 0.52, z: sz, rotY: -Math.PI / 2, label: `كنبة السينما ${row + 1}` });
      });
    });

    // Giant Illuminated Aquarium along North Cinema Wall
    const aq = this._createAquarium(0x0ea5e9, true);
    aq.position.set(-22, 0, -10.2);
    this.scene.add(aq);
  }

  /* ==========================================================================
     WING 4: VIP MAJLIS, RED CARPET, SHISHA & FIREPLACE
     ========================================================================== */
  _buildVipLounge() {
    // VIP Red Carpet leading from Main Hall to VIP Majlis
    const carpet = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 10), this.mats.velvetRed);
    carpet.rotation.x = -Math.PI / 2;
    carpet.position.set(0, 0.025, -13);
    this.scene.add(carpet);

    const rug = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 11),
      new THREE.MeshStandardMaterial({ map: createRugTexture('#1e1b4b', '#fbbf24', '#7c2d12'), roughness: 0.88 })
    );
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0, 0.02, -21);
    this.scene.add(rug);

    const sofaL = this._createSofa(this.mats.velvetTeal, 5.4);
    sofaL.position.set(-5.8, 0, -21);
    sofaL.rotation.y = Math.PI / 2;
    this.scene.add(sofaL);
    this.seats.push({ x: -5.4, y: 0.52, z: -21, rotY: Math.PI / 2, label: 'مجلس VIP يسار' });

    const sofaR = this._createSofa(this.mats.velvetTeal, 5.4);
    sofaR.position.set(5.8, 0, -21);
    sofaR.rotation.y = -Math.PI / 2;
    this.scene.add(sofaR);
    this.seats.push({ x: 5.4, y: 0.52, z: -21, rotY: -Math.PI / 2, label: 'مجلس VIP يمين' });

    const table = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.55, 5.2), this.mats.marble);
    table.position.set(0, 0.35, -21);
    table.castShadow = true;
    const trim = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.1, 5.3), this.mats.gold);
    trim.position.set(0, 0.62, -21);
    this.scene.add(table, trim);

    [[0, -19.2], [0, -22.8], [-4.2, -17.5], [4.2, -17.5]].forEach(([sx, sz], i) => {
      const shisha = this._createShisha([0x2563eb, 0xdc2626, 0x059669, 0x9333ea][i]);
      shisha.position.set(sx, i < 2 ? 0.65 : 0, sz);
      this.scene.add(shisha);
      this.smokeEmitters.push(new THREE.Vector3(sx, (i < 2 ? 0.65 : 0) + 1.25, sz));
    });

    // Fireplace
    const fp = new THREE.Group();
    fp.position.set(0, 0, -28.5);
    const mantle = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.8, 1.2), new THREE.MeshStandardMaterial({ color: 0x4a2518, roughness: 0.85 }));
    mantle.position.y = 1.4;
    const hearth = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.3, 1.28), new THREE.MeshStandardMaterial({ color: 0x120a07 }));
    hearth.position.y = 0.72;
    this.flameMesh = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.05, 8), new THREE.MeshBasicMaterial({ color: 0xff7b29 }));
    this.flameMesh.position.set(0, 0.7, 0.15);
    fp.add(mantle, hearth, this.flameMesh);
    this.scene.add(fp);

    this._createChandelier(0, 6.2, -21);
    [-9.5, 9.5].forEach((bx) => {
      const shelf = this._createBookshelf();
      shelf.position.set(bx, 0, -28.5);
      this.scene.add(shelf);
    });
  }

  /* ==========================================================================
     WING 5: COZY CHAT, FADFADA & GRAND PIANO STAGE
     ========================================================================== */
  _buildFadfadaNook() {
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(5.4, 1.4, 0.16),
      new THREE.MeshStandardMaterial({ map: createSignTexture('ركن الفضفضة والموسيقى 🎹', 'احكي وفضفض براحتك', '#26101b', '#fb7185'), emissive: 0x3b1024 })
    );
    sign.position.set(-22, 4.6, 13.5);
    this.scene.add(sign);

    // Grand Piano
    const piano = this._createPiano(0x111827);
    piano.position.set(-24, 0, 20);
    piano.rotation.y = Math.PI / 4;
    this.scene.add(piano);

    [[-16, 16], [-16, 22.5]].forEach(([bx, bz]) => this._createCafeTableSet(bx, bz, true, 'ركن الفضفضة'));
    this.scene.add(this._createPottedPlant(-28, 15, 1.4));
    this.scene.add(this._createPottedPlant(-12, 26, 1.3));
  }

  /* ==========================================================================
     WING 6: FRIENDS GARDEN TERRACE, FOUNTAIN, UMBRELLAS & FIREPIT
     ========================================================================== */
  _buildGardenTerrace() {
    const fountain = new THREE.Group();
    fountain.position.set(18, 0, 19);
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.9, 0.65, 24), this.mats.marble);
    basin.position.y = 0.32;
    const water = new THREE.Mesh(
      new THREE.CylinderGeometry(2.35, 2.35, 0.12, 24),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.8 })
    );
    water.position.y = 0.58;
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.5, 1.8, 14), this.mats.marble);
    spire.position.y = 1.1;
    const waterJet = new THREE.Mesh(
      new THREE.ConeGeometry(0.6, 1.1, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.55, wireframe: true })
    );
    waterJet.position.y = 2.05;
    this.animatedProps.push({ mesh: waterJet, type: 'spin', speed: 2.0 });
    fountain.add(basin, water, spire, waterJet);
    this.scene.add(fountain);

    [[12, 17], [24, 17], [18, 25]].forEach(([tx, tz]) => {
      this._createCafeTableSet(tx, tz, false, 'ترابيزة التراس');
      const umb = this._createUmbrella(0xf59e0b);
      umb.position.set(tx, 0, tz);
      this.scene.add(umb);
    });

    // Outdoor Cozy Firepit
    const pit = this._createFirepit();
    pit.position.set(12, 0, 23);
    this.scene.add(pit);

    [[11, 24], [26, 14], [28, 25], [13, 13]].forEach(([px, pz]) => this.scene.add(this._createPottedPlant(px, pz, 1.55)));

    for (let i = 0; i < 14; i++) {
      const angle = (i / 14) * Math.PI * 2;
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 8, 8),
        new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xfde047 : 0xfb923c })
      );
      bulb.position.set(18 + Math.cos(angle) * 7.8, 4.6 + Math.sin(i) * 0.25, 19 + Math.sin(angle) * 7.8);
      this.scene.add(bulb);
    }
  }

  /* ==========================================================================
     PORTALS & COLLECTIBLES
     ========================================================================== */
  _buildPortals() {
    PORTAL_DEFINITIONS.forEach((def) => {
      const group = new THREE.Group();
      group.position.set(def.x, 0, def.z);
      group.rotation.y = def.rotY;

      const archMat = new THREE.MeshStandardMaterial({
        color: def.color, emissive: def.color, emissiveIntensity: 0.6, roughness: 0.22, metalness: 0.72
      });
      const arch = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.11, 12, 32, Math.PI), archMat);
      arch.position.y = 1.65;
      const pL = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 1.7, 10), archMat);
      pL.position.set(-1.35, 0.85, 0);
      const pR = pL.clone();
      pR.position.x = 1.35;
      const swirl = new THREE.Mesh(
        new THREE.CircleGeometry(1.22, 24),
        new THREE.MeshBasicMaterial({ color: def.color, transparent: true, opacity: 0.24, side: THREE.DoubleSide })
      );
      swirl.position.y = 1.65;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.04, 8, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 }));
      ring.position.y = 1.65;
      this.animatedProps.push({ mesh: ring, type: 'portalRing', speed: 1.5 });
      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(1.5, 1.6, 0.08, 24),
        new THREE.MeshStandardMaterial({ color: def.color, emissive: def.color, emissiveIntensity: 0.4 })
      );
      pad.position.y = 0.04;

      group.add(arch, pL, pR, swirl, ring, pad);
      group.userData = { portalId: def.id };
      this.scene.add(group);
      this.portals.push({ ...def, group });
    });
  }

  _buildCollectibles() {
    const spots = [
      [4, 4], [-4, 4], [15, -3], [26, 3], [-15, -4], [-26, 5],
      [4, -16], [-4, -25], [-20, 19], [18, 14], [22, 23], [-12, 24],
      [0, -13], [10, 10], [-10, 10]
    ];
    const beanMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.65, roughness: 0.18, metalness: 0.85
    });
    spots.forEach(([x, z], idx) => {
      const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 1), beanMat);
      mesh.position.set(x, 1.1, z);
      mesh.scale.set(0.85, 1.25, 0.65);
      this.scene.add(mesh);
      this.collectibles.push({ id: idx, x, z, mesh, active: true, respawnAt: 0 });
    });
  }

  /* ==========================================================================
     3D FIREWORKS CELEBRATION SYSTEM
     ========================================================================== */
  launchFireworks(x = 0, z = 0) {
    const count = 48;
    const pos = new Float32Array(count * 3);
    const cols = new Float32Array(count * 3);
    const vels = [];
    const palette = [0xfacc15, 0x38bdf8, 0xf43f5e, 0x34d399, 0xa855f7, 0xfb923c];
    const c = new THREE.Color();
    const startY = 8.5 + Math.random() * 4;

    for (let i = 0; i < count; i++) {
      pos[i * 3] = x;
      pos[i * 3 + 1] = startY;
      pos[i * 3 + 2] = z;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI;
      const spd = 4 + Math.random() * 5.5;
      vels.push(new THREE.Vector3(Math.sin(phi) * Math.cos(theta) * spd, Math.cos(phi) * spd + 1.5, Math.sin(phi) * Math.sin(theta) * spd));
      c.setHex(palette[i % palette.length]);
      cols[i * 3] = c.r;
      cols[i * 3 + 1] = c.g;
      cols[i * 3 + 2] = c.b;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    const mat = new THREE.PointsMaterial({ size: 0.42, vertexColors: true, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false });
    const pts = new THREE.Points(geo, mat);
    this.scene.add(pts);
    this.fireworkBursts.push({ pts, vels, life: 1.6 });
  }

  /* ==========================================================================
     ASSET FACTORY (All 18 Buildable 3D Assets + Build Mode Ghost Preview)
     ========================================================================== */
  createFurnitureAsset(type, hexColor = '#d97706') {
    const color = new THREE.Color(hexColor);
    const customMat = new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.16 });

    switch (type) {
      case 'sofa': return this._createSofa(customMat, 2.8);
      case 'chair': return this._createChair(customMat);
      case 'shisha': return this._createShisha(color.getHex());
      case 'plant': return this._createPottedPlant(0, 0, 1.25);
      case 'arcade': return this._createArcadeMachine(color.getHex());
      case 'bookshelf': return this._createBookshelf();
      case 'piano': return this._createPiano(color.getHex());
      case 'firepit': return this._createFirepit();
      case 'umbrella': return this._createUmbrella(color.getHex());
      case 'aquarium': return this._createAquarium(color.getHex(), false);
      case 'jukebox': {
        const g = new THREE.Group();
        const body = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.6, 0.7), this.mats.darkWood);
        body.position.y = 0.8;
        const arch = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.72, 16, 1, false, 0, Math.PI), new THREE.MeshBasicMaterial({ color }));
        arch.rotation.z = Math.PI / 2;
        arch.rotation.y = Math.PI / 2;
        arch.position.y = 1.6;
        g.add(body, arch);
        return g;
      }
      case 'balloons': {
        const g = new THREE.Group();
        const bCols = [0xf43f5e, 0x38bdf8, 0xfacc15, 0xa855f7];
        bCols.forEach((bc, i) => {
          const b = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 12), new THREE.MeshStandardMaterial({ color: bc, roughness: 0.2 }));
          b.position.set(Math.cos(i * 1.6) * 0.28, 1.8 + (i % 2) * 0.25, Math.sin(i * 1.6) * 0.28);
          g.add(b);
        });
        const str = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.6), this.mats.chrome);
        str.position.y = 0.8;
        g.add(str);
        return g;
      }
      case 'coffee_cart': {
        const g = new THREE.Group();
        const body = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.95, 0.9), customMat);
        body.position.y = 0.7;
        const roof = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.14, 1.1), this.mats.gold);
        roof.position.y = 2.05;
        g.add(body, roof);
        [[-0.85, -0.4], [0.85, -0.4], [-0.85, 0.4], [0.85, 0.4]].forEach(([px, pz]) => {
          const p = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.2), this.mats.gold);
          p.position.set(px, 1.45, pz);
          g.add(p);
        });
        return g;
      }
      case 'trophy': {
        const g = new THREE.Group();
        const ped = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.9, 0.8), this.mats.marble);
        ped.position.y = 0.45;
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.12, 0.55, 16), this.mats.gold);
        cup.position.y = 1.2;
        g.add(ped, cup);
        return g;
      }
      case 'lantern': {
        const g = new THREE.Group();
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.72, 6), new THREE.MeshBasicMaterial({ color }));
        body.position.y = 0.6;
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.35, 6), this.mats.gold);
        cap.position.y = 1.12;
        g.add(body, cap);
        return g;
      }
      case 'neon_pillar': {
        const g = new THREE.Group();
        const m = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 3.2, 16), new THREE.MeshBasicMaterial({ color }));
        m.position.y = 1.6;
        g.add(m);
        return g;
      }
      case 'rug': {
        const g = new THREE.Group();
        const m = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 3.0), new THREE.MeshStandardMaterial({ map: createRugTexture(hexColor, '#f4c47c'), roughness: 0.9 }));
        m.rotation.x = -Math.PI / 2;
        m.position.y = 0.03;
        g.add(m);
        return g;
      }
      case 'table':
      default: {
        const g = new THREE.Group();
        const top = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.1, 20), customMat);
        top.position.y = 0.8;
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 0.8, 12), this.mats.gold);
        leg.position.y = 0.4;
        g.add(top, leg);
        return g;
      }
    }
  }

  updateBuildGhost(type, color, x, z, rotY) {
    if (!this.buildGhost || this.buildGhostType !== type) {
      this.hideBuildGhost();
      this.buildGhost = this.createFurnitureAsset(type, color);
      this.buildGhostType = type;
      this.buildGhost.traverse((child) => {
        if (child.isMesh) {
          child.material = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.45, wireframe: false });
        }
      });
      this.scene.add(this.buildGhost);
    }
    this.buildGhost.position.set(x, 0, z);
    this.buildGhost.rotation.y = rotY;
    this.buildGhost.visible = true;
  }

  hideBuildGhost() {
    if (this.buildGhost) {
      this.scene.remove(this.buildGhost);
      this.buildGhost = null;
      this.buildGhostType = null;
    }
  }

  spawnCustomFurniture(id, data) {
    if (this.customFurnitureMap.has(id)) return;
    const mesh = this.createFurnitureAsset(data.type, data.color || '#d97706');
    mesh.position.set(data.x || 0, 0, data.z || 0);
    if (data.rotY) mesh.rotation.y = data.rotY;
    mesh.userData.customFurnitureId = id;
    mesh.traverse((child) => { child.userData.customFurnitureId = id; });
    this.scene.add(mesh);
    this.customFurnitureMap.set(id, mesh);
  }

  syncCustomFurniture(serverMap) {
    const incomingIds = new Set(Object.keys(serverMap || {}));
    // Remove deleted items
    this.customFurnitureMap.forEach((mesh, id) => {
      if (!incomingIds.has(id)) {
        this.scene.remove(mesh);
        this.customFurnitureMap.delete(id);
      }
    });
    // Add new items
    Object.entries(serverMap || {}).forEach(([id, item]) => {
      if (!this.customFurnitureMap.has(id)) this.spawnCustomFurniture(id, item);
    });
  }

  /* ==========================================================================
     INDIVIDUAL FURNITURE HELPERS
     ========================================================================== */
  _createPiano(hex = 0x111827) {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.15, metalness: 0.35 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.52, 1.5), mat);
    body.position.y = 1.05;
    body.castShadow = true;
    const keys = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.1, 0.35), new THREE.MeshStandardMaterial({ color: 0xffffff }));
    keys.position.set(0, 0.92, 0.82);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.06, 1.45), mat);
    lid.position.set(0, 1.55, -0.15);
    lid.rotation.x = -0.35;
    g.add(body, keys, lid);
    [[-0.85, -0.55], [0.85, -0.55], [-0.85, 0.55], [0.85, 0.55]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.04, 0.85, 8), mat);
      leg.position.set(lx, 0.42, lz);
      g.add(leg);
    });
    return g;
  }

  _createAquarium(hex = 0x0ea5e9, registerFish = false) {
    const g = new THREE.Group();
    const stand = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.95, 1.1), this.mats.darkWood);
    stand.position.y = 0.48;
    const water = new THREE.Mesh(
      new THREE.BoxGeometry(4.0, 1.7, 0.95),
      new THREE.MeshPhysicalMaterial({ color: hex, transparent: true, opacity: 0.42, roughness: 0.08 })
    );
    water.position.y = 1.82;
    const rim = new THREE.Mesh(new THREE.BoxGeometry(4.25, 0.12, 1.15), this.mats.gold);
    rim.position.y = 2.7;
    g.add(stand, water, rim);

    const fishCols = [0xf97316, 0xfacc15, 0xf43f5e, 0x38bdf8, 0x34d399];
    fishCols.forEach((fc, idx) => {
      const fish = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.28, 6), new THREE.MeshBasicMaterial({ color: fc }));
      fish.rotation.z = -Math.PI / 2;
      fish.position.set(-1.3 + idx * 0.65, 1.35 + (idx % 3) * 0.35, (idx % 2 - 0.5) * 0.3);
      g.add(fish);
      if (registerFish) this.aquariumFish.push({ mesh: fish, baseX: fish.position.x, speed: 0.7 + idx * 0.18, phase: idx });
    });
    return g;
  }

  _createFirepit() {
    const g = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.22, 10, 20), new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.9 }));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.22;
    const fire = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.85, 8), new THREE.MeshBasicMaterial({ color: 0xff6b2b }));
    fire.position.y = 0.52;
    this.animatedProps.push({ mesh: fire, type: 'spin', speed: 2.4 });
    g.add(ring, fire);
    return g;
  }

  _createUmbrella(hex = 0xf59e0b) {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.9, 10), this.mats.darkWood);
    pole.position.y = 1.45;
    const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.9, 0.65, 8), new THREE.MeshStandardMaterial({ color: hex, roughness: 0.7 }));
    canopy.position.y = 2.85;
    canopy.castShadow = true;
    g.add(pole, canopy);
    return g;
  }

  _createCafeTableSet(x, z, withLamp = true, seatLabel = 'كرسي القهوة') {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.09, 24), this.mats.marble);
    top.position.y = 0.82;
    top.castShadow = true;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.03, 8, 24), this.mats.gold);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.82;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.8, 12), this.mats.darkWood);
    leg.position.y = 0.4;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.06, 16), this.mats.gold);
    base.position.y = 0.03;
    group.add(top, rim, leg, base);

    if (withLamp) {
      const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.25, 10), this.mats.gold);
      lampBase.position.y = 0.98;
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), new THREE.MeshBasicMaterial({ color: 0xffe4a0 }));
      bulb.position.y = 1.15;
      group.add(lampBase, bulb);
    }

    [[1.45, 0, -Math.PI / 2], [-1.45, 0, Math.PI / 2], [0, 1.45, Math.PI], [0, -1.45, 0]].forEach(([cx, cz, ry]) => {
      const chair = this._createChair();
      chair.position.set(cx, 0, cz);
      chair.rotation.y = ry;
      group.add(chair);
      this.seats.push({ x: x + cx, y: 0.48, z: z + cz, rotY: ry, label: seatLabel });
    });

    this.scene.add(group);
    return group;
  }

  _createChair(colorMat = this.mats.velvetCream) {
    const g = new THREE.Group();
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.1, 0.56), colorMat);
    seat.position.y = 0.48;
    seat.castShadow = true;
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.55, 0.09), colorMat);
    back.position.set(0, 0.78, -0.24);
    back.castShadow = true;
    g.add(seat, back);
    [[-0.22, -0.22], [0.22, -0.22], [-0.22, 0.22], [0.22, 0.22]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.025, 0.48, 8), this.mats.darkWood);
      leg.position.set(lx, 0.24, lz);
      g.add(leg);
    });
    return g;
  }

  _createBarStool(x, z) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const cushion = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.26, 0.12, 16), this.mats.velvetRed);
    cushion.position.y = 0.75;
    cushion.castShadow = true;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.72, 10), this.mats.gold);
    stem.position.y = 0.36;
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.05, 16), this.mats.gold);
    foot.position.y = 0.025;
    g.add(cushion, stem, foot);
    return g;
  }

  _createSofa(mat, width = 3.2) {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(width, 0.45, 1.1), mat);
    base.position.y = 0.28;
    base.castShadow = true;
    const back = new THREE.Mesh(new THREE.BoxGeometry(width, 0.75, 0.26), mat);
    back.position.set(0, 0.72, -0.42);
    back.castShadow = true;
    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.62, 1.1), mat);
    armL.position.set(-width / 2 + 0.13, 0.46, 0);
    const armR = armL.clone();
    armR.position.x = width / 2 - 0.13;
    g.add(base, back, armL, armR);
    return g;
  }

  _createShisha(glassColor = 0x2563eb) {
    const g = new THREE.Group();
    const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.22, 0.36, 16), new THREE.MeshStandardMaterial({ color: glassColor, roughness: 0.15, metalness: 0.2 }));
    vase.position.y = 0.18;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.68, 12), this.mats.gold);
    stem.position.y = 0.66;
    const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.06, 0.05, 14), this.mats.gold);
    tray.position.y = 0.98;
    const coal = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 10), new THREE.MeshBasicMaterial({ color: 0xff5722 }));
    coal.position.y = 1.12;
    g.add(vase, stem, tray, coal);
    return g;
  }

  _createPottedPlant(x, z, scale = 1) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.scale.setScalar(scale);
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.26, 0.58, 14), this.mats.pot);
    pot.position.y = 0.29;
    pot.castShadow = true;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.9, 8), this.mats.darkWood);
    trunk.position.y = 0.85;
    g.add(pot, trunk);
    [[0, 1.4, 0, 0.55], [-0.32, 1.15, 0.22, 0.38], [0.32, 1.18, -0.2, 0.4], [0, 1.75, 0, 0.36]].forEach(([fx, fy, fz, r]) => {
      const f = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), this.mats.leaf);
      f.position.set(fx, fy, fz);
      f.castShadow = true;
      g.add(f);
    });
    return g;
  }

  _createChandelier(x, y, z) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.07, 10, 28), this.mats.gold);
    ring.rotation.x = Math.PI / 2;
    g.add(ring);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 10), new THREE.MeshBasicMaterial({ color: 0xfff3c4 }));
      bulb.position.set(Math.cos(a) * 1.7, 0.14, Math.sin(a) * 1.7);
      g.add(bulb);
    }
    this.animatedProps.push({ mesh: g, type: 'spin', speed: 0.18 });
    this.scene.add(g);
  }

  _createBookshelf() {
    const g = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.0, 0.55), this.mats.darkWood);
    frame.position.y = 1.5;
    g.add(frame);
    const colors = [0xef4444, 0x3b82f6, 0xf59e0b, 0x10b981, 0xa855f7, 0xe2e8f0];
    for (let row = 0; row < 4; row++) {
      for (let b = 0; b < 8; b++) {
        const book = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.38 + (b % 3) * 0.05, 0.34), new THREE.MeshStandardMaterial({ color: colors[(row + b) % colors.length], roughness: 0.7 }));
        book.position.set(-0.98 + b * 0.28, 0.55 + row * 0.65, 0.14);
        g.add(book);
      }
    }
    return g;
  }

  _createArcadeMachine(neonHex = 0x38bdf8) {
    const g = new THREE.Group();
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.2, 1.0), new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.4 }));
    cab.position.y = 1.1;
    cab.castShadow = true;
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 0.68), new THREE.MeshBasicMaterial({ color: neonHex }));
    screen.position.set(0, 1.45, 0.51);
    const marquee = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.26, 0.12), new THREE.MeshBasicMaterial({ color: neonHex }));
    marquee.position.set(0, 2.02, 0.48);
    g.add(cab, screen, marquee);
    return g;
  }

  /* ==========================================================================
     ENHANCED 3D AVATAR (Hair, Eyewear, Wings/Back Gear, Shoes, Floating Pets)
     ========================================================================== */
  createAvatarMesh(playerData) {
    const root = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: playerData.outfitColor || '#d97706', roughness: 0.4, metalness: 0.14 });
    const skinMat = new THREE.MeshStandardMaterial({ color: playerData.skinTone || '#f1c29b', roughness: 0.58 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: playerData.pantsColor || '#1e293b', roughness: 0.68 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });

    // Legs + Sneakers
    const legL = new THREE.Group();
    legL.position.set(-0.15, 0.52, 0);
    const legMeshL = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.36, 6, 10), pantsMat);
    legMeshL.position.y = -0.18;
    legMeshL.castShadow = true;
    const shoeL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.11, 0.3), shoeMat);
    shoeL.position.set(0, -0.45, 0.05);
    legL.add(legMeshL, shoeL);

    const legR = legL.clone();
    legR.position.x = 0.15;

    // Layered Torso + Jacket Collar + Gold Emblem
    const torso = new THREE.Group();
    torso.position.y = 0.96;
    const torsoCore = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.46, 8, 14), bodyMat);
    torsoCore.castShadow = true;
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.045, 8, 16), this.mats.gold);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.34;
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.08, 16), this.mats.darkWood);
    belt.position.y = -0.26;
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.06), this.mats.gold);
    buckle.position.set(0, -0.26, 0.26);
    torso.add(torsoCore, collar, belt, buckle);

    // Arms + Hands
    const armL = new THREE.Group();
    armL.position.set(-0.39, 1.18, 0);
    const armMeshL = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.38, 6, 10), bodyMat);
    armMeshL.position.y = -0.2;
    armMeshL.castShadow = true;
    const handL = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), skinMat);
    handL.position.y = -0.44;
    armL.add(armMeshL, handL);

    const armR = armL.clone();
    armR.position.x = 0.39;

    // Expressive Head
    const head = new THREE.Group();
    head.position.y = 1.58;
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.275, 20, 20), skinMat);
    skull.castShadow = true;
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 10), eyeMat);
    eyeL.position.set(-0.095, 0.03, 0.245);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.095;
    const shineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const shineL = new THREE.Mesh(new THREE.SphereGeometry(0.015, 6, 6), shineMat);
    shineL.position.set(-0.082, 0.045, 0.275);
    const shineR = shineL.clone();
    shineR.position.x = 0.108;
    const smile = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.012, 6, 12, Math.PI), new THREE.MeshBasicMaterial({ color: 0x7c2d12 }));
    smile.rotation.z = Math.PI;
    smile.position.set(0, -0.075, 0.25);

    const hairGroup = new THREE.Group();
    const eyewearGroup = new THREE.Group();
    const hatGroup = new THREE.Group();
    hatGroup.position.set(0, 0.24, 0);
    head.add(skull, eyeL, eyeR, shineL, shineR, smile, hairGroup, eyewearGroup, hatGroup);

    // Back Gear Anchor (Wings, Cape, Backpack, Jetpack, Guitar)
    const backGearGroup = new THREE.Group();
    backGearGroup.position.set(0, 1.02, -0.26);

    // Floating Pet Companion Anchor
    const petGroup = new THREE.Group();
    petGroup.position.set(-0.85, 1.55, -0.45);

    // Aura floor ring
    const auraRing = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.66, 28),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide, transparent: true, opacity: 0.78 })
    );
    auraRing.rotation.x = -Math.PI / 2;
    auraRing.position.y = 0.04;
    auraRing.visible = false;

    // Held Drink Cup
    const drinkGroup = new THREE.Group();
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.06, 0.16, 12), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 }));
    drinkGroup.add(cup);
    drinkGroup.position.set(0.44, 0.84, 0.28);
    drinkGroup.visible = false;

    root.add(legL, legR, torso, armL, armR, head, backGearGroup, petGroup, auraRing, drinkGroup);
    root.userData = {
      legL, legR, armL, armR, torso, head, hairGroup, eyewearGroup, hatGroup,
      backGearGroup, petGroup, auraRing, drinkGroup, bodyMat, skinMat, pantsMat,
      wingL: null, wingR: null
    };
    this.updateAvatarAppearance(root, playerData);
    return root;
  }

  updateAvatarAppearance(root, data) {
    const u = root.userData;
    if (!u) return;
    if (data.outfitColor) u.bodyMat.color.set(data.outfitColor);
    if (data.skinTone) u.skinMat.color.set(data.skinTone);
    if (data.pantsColor) u.pantsMat.color.set(data.pantsColor);
    root.scale.setScalar(Math.max(0.72, Math.min(1.42, Number(data.scale || 1))));

    const auraColors = { gold: 0xfbbf24, cyan: 0x38bdf8, rose: 0xf43f5e, emerald: 0x10b981, purple: 0xa855f7, fire: 0xf97316, white: 0xffffff, none: null };
    const auraHex = data.isVIP && (!data.aura || data.aura === 'none') ? 0xfbbf24 : auraColors[data.aura];
    u.auraRing.visible = Boolean(auraHex);
    if (auraHex) u.auraRing.material.color.setHex(auraHex);

    u.drinkGroup.visible = Boolean(data.hasDrink && Date.now() < (data.drinkTimeout || 0));

    // Hair rebuild
    const hairKey = `${data.hairStyle || 'short'}|${data.hairColor || '#1a1412'}`;
    if (u.currentHair !== hairKey) {
      u.currentHair = hairKey;
      u.hairGroup.clear();
      const style = data.hairStyle || 'short';
      const hMat = new THREE.MeshStandardMaterial({ color: data.hairColor || '#1a1412', roughness: 0.72 });
      if (style === 'short') {
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.29, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56), hMat);
        cap.position.y = 0.03;
        u.hairGroup.add(cap);
      } else if (style === 'spiky') {
        for (let i = 0; i < 7; i++) {
          const spike = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.26, 6), hMat);
          const a = (i / 7) * Math.PI * 2;
          spike.position.set(Math.cos(a) * 0.14, 0.25, Math.sin(a) * 0.14);
          spike.rotation.z = -Math.cos(a) * 0.35;
          spike.rotation.x = Math.sin(a) * 0.35;
          u.hairGroup.add(spike);
        }
      } else if (style === 'curly') {
        for (let i = 0; i < 9; i++) {
          const puff = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 10), hMat);
          const a = (i / 9) * Math.PI * 2;
          puff.position.set(Math.cos(a) * 0.19, 0.16 + (i % 2) * 0.08, Math.sin(a) * 0.19);
          u.hairGroup.add(puff);
        }
      } else if (style === 'long') {
        const top = new THREE.Mesh(new THREE.SphereGeometry(0.295, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), hMat);
        const back = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, 0.16), hMat);
        back.position.set(0, -0.08, -0.2);
        u.hairGroup.add(top, back);
      } else if (style === 'mohawk') {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.24, 0.46), hMat);
        fin.position.set(0, 0.26, -0.02);
        u.hairGroup.add(fin);
      }
    }

    // Eyewear rebuild
    const eyeKey = data.eyewear || 'none';
    if (u.currentEyewear !== eyeKey) {
      u.currentEyewear = eyeKey;
      u.eyewearGroup.clear();
      if (eyeKey === 'shades' || eyeKey === 'gold') {
        const col = eyeKey === 'gold' ? 0xfacc15 : 0x0f172a;
        const gMat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.12, metalness: 0.85 });
        const l1 = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.08, 0.04), gMat);
        l1.position.set(-0.095, 0.03, 0.268);
        const l2 = l1.clone(); l2.position.x = 0.095;
        const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.02, 0.04), gMat);
        bridge.position.set(0, 0.04, 0.268);
        u.eyewearGroup.add(l1, l2, bridge);
      } else if (eyeKey === 'cyber') {
        const visor = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.1, 0.08), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
        visor.position.set(0, 0.035, 0.26);
        u.eyewearGroup.add(visor);
      } else if (eyeKey === 'round') {
        const rMat = new THREE.MeshStandardMaterial({ color: 0xeab308, metalness: 0.9, roughness: 0.2 });
        const r1 = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.012, 8, 18), rMat);
        r1.position.set(-0.095, 0.03, 0.27);
        const r2 = r1.clone(); r2.position.x = 0.095;
        u.eyewearGroup.add(r1, r2);
      }
    }

    // Back Gear / Wings rebuild
    const backKey = data.backGear || 'none';
    if (u.currentBackGear !== backKey) {
      u.currentBackGear = backKey;
      u.backGearGroup.clear();
      u.wingL = null; u.wingR = null;
      if (backKey === 'angel_wings' || backKey === 'neon_wings') {
        const wMat = backKey === 'neon_wings'
          ? new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.82, side: THREE.DoubleSide })
          : new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfef3c7, emissiveIntensity: 0.25, side: THREE.DoubleSide });
        const wingGeo = new THREE.BoxGeometry(0.68, 0.42, 0.04);
        wingGeo.translate(-0.34, 0.12, 0);
        const wL = new THREE.Mesh(wingGeo, wMat);
        wL.position.set(-0.08, 0.1, 0);
        const wingGeoR = new THREE.BoxGeometry(0.68, 0.42, 0.04);
        wingGeoR.translate(0.34, 0.12, 0);
        const wR = new THREE.Mesh(wingGeoR, wMat);
        wR.position.set(0.08, 0.1, 0);
        u.backGearGroup.add(wL, wR);
        u.wingL = wL; u.wingR = wR;
      } else if (backKey === 'cape') {
        const cape = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.92, 0.04), this.mats.velvetRed);
        cape.position.set(0, -0.22, -0.05);
        cape.rotation.x = 0.18;
        u.backGearGroup.add(cape);
      } else if (backKey === 'backpack') {
        const pack = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.5, 0.22), new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.6 }));
        pack.position.set(0, 0.04, -0.08);
        u.backGearGroup.add(pack);
      } else if (backKey === 'jetpack') {
        [-0.13, 0.13].forEach((tx) => {
          const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.46, 12), this.mats.chrome);
          tank.position.set(tx, 0.05, -0.08);
          const flame = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.24, 8), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
          flame.rotation.x = Math.PI;
          flame.position.set(tx, -0.28, -0.08);
          u.backGearGroup.add(tank, flame);
        });
      } else if (backKey === 'guitar') {
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.1, 14), this.mats.wood);
        body.rotation.x = Math.PI / 2;
        const neck = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.72, 0.05), this.mats.darkWood);
        neck.position.set(0.18, 0.36, 0);
        neck.rotation.z = -0.45;
        u.backGearGroup.add(body, neck);
      }
    }

    // Floating Pet Companion rebuild
    const petKey = data.pet || 'none';
    if (u.currentPet !== petKey) {
      u.currentPet = petKey;
      u.petGroup.clear();
      if (petKey === 'coffee_bot') {
        const c = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.26, 14), new THREE.MeshStandardMaterial({ color: 0xffffff }));
        const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 14), this.mats.gold);
        lid.position.y = 0.15;
        u.petGroup.add(c, lid);
      } else if (petKey === 'drone') {
        const core = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 14), this.mats.chrome);
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 10), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
        eye.position.z = 0.14;
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.025, 8, 20), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
        ring.rotation.x = Math.PI / 2;
        u.petGroup.add(core, eye, ring);
      } else if (petKey === 'star') {
        const st = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
        u.petGroup.add(st);
      } else if (petKey === 'cat') {
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 14), new THREE.MeshStandardMaterial({ color: 0xf59e0b }));
        const earL = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.12, 6), new THREE.MeshStandardMaterial({ color: 0xf59e0b }));
        earL.position.set(-0.1, 0.17, 0);
        const earR = earL.clone(); earR.position.x = 0.1;
        u.petGroup.add(head, earL, earR);
      } else if (petKey === 'dragon') {
        const body = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 0), new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x065f46 }));
        const w1 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.14), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
        w1.position.set(0, 0.08, -0.05);
        u.petGroup.add(body, w1);
      }
    }

    // Hat rebuild
    const hatKey = data.isVIP && (!data.hat || data.hat === 'none') ? 'crown' : (data.hat || 'none');
    if (u.currentHat !== hatKey) {
      u.currentHat = hatKey;
      u.hatGroup.clear();
      if (hatKey === 'crown') u.hatGroup.add(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.18, 6), this.mats.gold));
      else if (hatKey === 'fez') { const f = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.26, 14), this.mats.velvetRed); f.position.y = 0.06; u.hatGroup.add(f); }
      else if (hatKey === 'halo') { const h = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.035, 8, 24), new THREE.MeshBasicMaterial({ color: 0xfde047 })); h.rotation.x = Math.PI / 2; h.position.y = 0.18; u.hatGroup.add(h); }
      else if (hatKey === 'wizard') { const w = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.56, 14), this.mats.velvetNavy); w.position.y = 0.22; u.hatGroup.add(w); }
      else if (hatKey === 'cap') {
        const d = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x0284c7 }));
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.28), new THREE.MeshStandardMaterial({ color: 0x0369a1 }));
        b.position.set(0, 0, 0.22);
        u.hatGroup.add(d, b);
      } else if (hatKey === 'headphones') {
        const band = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.035, 8, 20, Math.PI), new THREE.MeshStandardMaterial({ color: 0x111827 }));
        band.position.y = -0.18;
        const earL = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.08, 12), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
        earL.rotation.z = Math.PI / 2;
        earL.position.set(-0.29, -0.22, 0);
        const earR = earL.clone(); earR.position.x = 0.29;
        u.hatGroup.add(band, earL, earR);
      } else if (hatKey === 'chef') {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), new THREE.MeshStandardMaterial({ color: 0xffffff }));
        puff.position.y = 0.18;
        u.hatGroup.add(puff);
      } else if (hatKey === 'tophat') {
        const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.04, 16), new THREE.MeshStandardMaterial({ color: 0x111111 }));
        const top = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.36, 16), new THREE.MeshStandardMaterial({ color: 0x111111 }));
        top.position.y = 0.18;
        u.hatGroup.add(brim, top);
      }
    }
  }

  animateAvatar(root, t, isMoving, animState = 'idle', isSitting = false) {
    const u = root.userData;
    if (!u) return;

    // Animated flapping wings & bobbing pet
    if (u.wingL && u.wingR) {
      const flap = Math.sin(t * 5.5) * 0.32;
      u.wingL.rotation.y = 0.35 + flap;
      u.wingR.rotation.y = -0.35 - flap;
    }
    if (u.petGroup && u.petGroup.children.length > 0) {
      u.petGroup.position.y = 1.55 + Math.sin(t * 3.2) * 0.16;
      u.petGroup.rotation.y = t * 1.4;
    }

    if (isSitting) {
      u.legL.rotation.x = -Math.PI / 2.2;
      u.legR.rotation.x = -Math.PI / 2.2;
      u.armL.rotation.x = -0.35;
      u.armR.rotation.x = -0.35;
      return;
    }
    if (animState === 'dance') {
      u.armL.rotation.z = Math.sin(t * 8) * 0.7 - 0.6;
      u.armR.rotation.z = -Math.sin(t * 8) * 0.7 + 0.6;
      u.legL.rotation.x = Math.sin(t * 8) * 0.45;
      u.legR.rotation.x = -Math.sin(t * 8) * 0.45;
      u.torso.position.y = 0.96 + Math.abs(Math.sin(t * 8)) * 0.1;
    } else if (animState === 'cheer') {
      u.armL.rotation.z = -2.4 + Math.sin(t * 10) * 0.35;
      u.armR.rotation.z = 2.4 - Math.sin(t * 10) * 0.35;
      u.torso.position.y = 0.96 + Math.abs(Math.sin(t * 6)) * 0.12;
    } else if (animState === 'wave') {
      u.armR.rotation.z = 2.4 + Math.sin(t * 10) * 0.4;
      u.armL.rotation.z = 0;
    } else if (isMoving) {
      const swing = Math.sin(t * 10) * 0.6;
      u.legL.rotation.x = swing;
      u.legR.rotation.x = -swing;
      u.armL.rotation.x = -swing * 0.7;
      u.armR.rotation.x = swing * 0.7;
      u.armL.rotation.z = 0;
      u.armR.rotation.z = 0;
    } else {
      u.legL.rotation.x *= 0.85;
      u.legR.rotation.x *= 0.85;
      u.armL.rotation.x *= 0.85;
      u.armR.rotation.x *= 0.85;
      u.armL.rotation.z *= 0.85;
      u.armR.rotation.z *= 0.85;
      u.torso.position.y = 0.96 + Math.sin(t * 2.5) * 0.02;
    }
  }

  _buildNpcSayed() {
    this.sayed = {
      active: false,
      state: 'idle',
      home: new THREE.Vector3(-4.5, 0, -3.5),
      target: new THREE.Vector3(),
      onDelivered: null,
      mesh: this.createAvatarMesh({ outfitColor: '#ffffff', hat: 'fez', aura: 'none' })
    };
    const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.3, 0.04, 16), this.mats.gold);
    tray.position.set(0.42, 1.05, 0.35);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.06, 0.16, 10), new THREE.MeshStandardMaterial({ color: 0x78350f }));
    cup.position.set(0.42, 1.15, 0.35);
    this.sayed.mesh.add(tray, cup);
    this.sayed.mesh.position.copy(this.sayed.home);
    this.scene.add(this.sayed.mesh);
  }

  dispatchSayedTo(targetPos, onDelivered) {
    this.sayed.active = true;
    this.sayed.state = 'delivering';
    this.sayed.target.copy(targetPos);
    this.sayed.onDelivered = onDelivered;
  }

  /* ==========================================================================
     FRAME UPDATE
     ========================================================================== */
  update(dt, elapsed) {
    for (const p of this.animatedProps) {
      if (p.type === 'spin') p.mesh.rotation.y += dt * p.speed;
      if (p.type === 'portalRing') {
        p.mesh.rotation.z += dt * p.speed;
        p.mesh.scale.setScalar(0.92 + Math.sin(elapsed * 3) * 0.08);
      }
    }

    // Pulsing DJ Equalizer
    for (const b of this.eqBars) {
      b.mesh.scale.y = 0.35 + Math.abs(Math.sin(elapsed * 6 + b.phase)) * 1.15;
    }

    // Swimming Aquarium Fish
    for (const f of this.aquariumFish) {
      f.mesh.position.x = f.baseX + Math.sin(elapsed * f.speed + f.phase) * 0.55;
      f.mesh.rotation.y = Math.cos(elapsed * f.speed + f.phase) > 0 ? 0 : Math.PI;
    }

    // Subtle RGB Dance Floor Glow
    for (const t of this.danceTiles) {
      const hue = ((elapsed * (this.discoMode ? 0.5 : 0.08)) + t.offset * 0.12) % 1;
      t.mesh.material.emissive.setHSL(hue, 0.85, 0.55);
      t.mesh.material.emissiveIntensity = this.discoMode ? 0.55 : 0.14 + Math.sin(elapsed * 2 + t.offset) * 0.06;
    }

    // Fireplace flicker
    if (this.flameMesh && this.fireLight) {
      const f = 0.85 + Math.sin(elapsed * 14) * 0.15;
      this.flameMesh.scale.set(f, 0.85 + Math.sin(elapsed * 18) * 0.2, f);
      this.fireLight.intensity = 2.1 + Math.sin(elapsed * 16) * 0.55;
    }

    if (this.discoMode) {
      this.wingLights.forEach((l, i) => l.color.setHSL(((elapsed * 0.35) + i * 0.16) % 1, 0.9, 0.58));
    }

    if (this.walkRing.visible) {
      this.walkRing.scale.setScalar(0.9 + Math.sin(elapsed * 6) * 0.15);
    }

    // Fireworks update
    for (let i = this.fireworkBursts.length - 1; i >= 0; i--) {
      const fw = this.fireworkBursts[i];
      fw.life -= dt;
      const pos = fw.pts.geometry.attributes.position;
      for (let j = 0; j < fw.vels.length; j++) {
        fw.vels[j].y -= 6.5 * dt;
        pos.setXYZ(j, pos.getX(j) + fw.vels[j].x * dt, pos.getY(j) + fw.vels[j].y * dt, pos.getZ(j) + fw.vels[j].z * dt);
      }
      pos.needsUpdate = true;
      fw.pts.material.opacity = Math.max(0, fw.life / 1.6);
      if (fw.life <= 0) {
        this.scene.remove(fw.pts);
        fw.pts.geometry.dispose();
        fw.pts.material.dispose();
        this.fireworkBursts.splice(i, 1);
      }
    }

    // Weather particles
    if (this.weatherSystem) {
      const pos = this.weatherSystem.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        let y = pos.getY(i);
        let x = pos.getX(i);
        if (this.weatherMode === 'rain') { y -= dt * 16; if (y < 0.2) y = 15; }
        else if (this.weatherMode === 'snow' || this.weatherMode === 'petals' || this.weatherMode === 'confetti') {
          y -= dt * (this.weatherMode === 'snow' ? 1.8 : 2.5);
          x += Math.sin(elapsed + i) * dt * 0.7;
          if (y < 0.2) y = 14.5;
        } else if (this.weatherMode === 'embers' || this.weatherMode === 'steam') {
          y += dt * 1.4; if (y > 12) y = 0.5;
        } else {
          y += Math.sin(elapsed * 1.5 + i) * dt * 0.35;
          x += Math.cos(elapsed * 1.1 + i) * dt * 0.35;
        }
        pos.setX(i, x);
        pos.setY(i, y);
      }
      pos.needsUpdate = true;
    }

    // Shisha smoke
    if (Math.random() < 0.25 && this.smokeParticles.length < 45) {
      const src = this.smokeEmitters[Math.floor(Math.random() * this.smokeEmitters.length)];
      if (src) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 6), new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.45 }));
        puff.position.copy(src);
        this.scene.add(puff);
        this.smokeParticles.push({ mesh: puff, life: 1.0, vx: (Math.random() - 0.5) * 0.25 });
      }
    }
    for (let i = this.smokeParticles.length - 1; i >= 0; i--) {
      const sp = this.smokeParticles[i];
      sp.life -= dt * 0.42;
      sp.mesh.position.y += dt * 0.8;
      sp.mesh.position.x += sp.vx * dt;
      sp.mesh.scale.addScalar(dt * 0.9);
      sp.mesh.material.opacity = Math.max(0, sp.life * 0.45);
      if (sp.life <= 0) {
        this.scene.remove(sp.mesh);
        sp.mesh.geometry.dispose();
        sp.mesh.material.dispose();
        this.smokeParticles.splice(i, 1);
      }
    }

    // Collectibles
    const now = Date.now();
    for (const c of this.collectibles) {
      if (!c.active && now >= c.respawnAt) { c.active = true; c.mesh.visible = true; }
      if (c.active) {
        c.mesh.rotation.y += dt * 2.2;
        c.mesh.position.y = 1.05 + Math.sin(elapsed * 3 + c.id) * 0.18;
      }
    }

    // Sayed NPC
    if (this.sayed.active) {
      const dest = this.sayed.state === 'delivering' ? this.sayed.target : this.sayed.home;
      const dx = dest.x - this.sayed.mesh.position.x;
      const dz = dest.z - this.sayed.mesh.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 1.2) {
        const step = Math.min(dist, dt * 6.5);
        this.sayed.mesh.position.x += (dx / dist) * step;
        this.sayed.mesh.position.z += (dz / dist) * step;
        this.sayed.mesh.rotation.y = Math.atan2(dx, dz);
        this.animateAvatar(this.sayed.mesh, elapsed, true, 'idle', false);
      } else if (this.sayed.state === 'delivering') {
        this.sayed.state = 'returning';
        if (this.sayed.onDelivered) this.sayed.onDelivered();
      } else {
        this.sayed.active = false;
        this.animateAvatar(this.sayed.mesh, elapsed, false, 'idle', false);
      }
    }

    // Cinema Screen Live Match
    if (this.cinemaCtx && Math.floor(elapsed * 15) !== this._lastCinemaTick) {
      this._lastCinemaTick = Math.floor(elapsed * 15);
      const ctx = this.cinemaCtx;
      ctx.fillStyle = '#0f3d26';
      ctx.fillRect(0, 0, 512, 256);
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 3;
      ctx.strokeRect(16, 16, 480, 224);
      ctx.beginPath(); ctx.moveTo(256, 16); ctx.lineTo(256, 240); ctx.stroke();
      ctx.beginPath(); ctx.arc(256, 128, 38, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(256 + Math.sin(elapsed * 1.9) * 185, 128 + Math.cos(elapsed * 2.7) * 75, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillRect(146, 18, 220, 30);
      ctx.fillStyle = '#f4c47c';
      ctx.font = 'bold 16px Cairo, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('LIVE • سينما القهوة ⚽', 256, 38);
      this.cinemaTex.needsUpdate = true;
    }
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }
}
