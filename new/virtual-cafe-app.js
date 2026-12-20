import * as THREE from 'three';
import {
  auth, onAuthStateChanged, rtdb, ref, set, push, onValue, remove, onDisconnect, getUserData
} from './auth-service.js';
import {
  ROOM_ZONES, PORTAL_DEFINITIONS, ATMOSPHERE_PRESETS, FLOOR_THEMES,
  CAFE_MENU, QUICK_EMOTES, OUTFIT_COLORS, HAT_OPTIONS, AURA_OPTIONS,
  SKIN_TONES, PANTS_COLORS, HAIR_STYLES, HAIR_COLORS, EYEWEAR_OPTIONS,
  BACK_GEAR_OPTIONS, PET_OPTIONS, MINECRAFT_BADGES,
  ANIM_OPTIONS, FURNITURE_CATALOG, WEATHER_OPTIONS, getRankForBeans
} from './virtual-cafe-catalog.js';
import { VirtualCafeWorld } from './virtual-cafe-world.js';
import { VirtualCafeMiniGames } from './virtual-cafe-games.js';

/* ==========================================================================
   1. PROCEDURAL WEB AUDIO SOUNDSCAPE & SFX ENGINE
   ========================================================================== */
class CafeAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.mode = 'off';
    this.volume = 0.28;
    this.timer = null;
    this.noiseNode = null;
  }

  _ensureCtx() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return true;
  }

  setVolume(v) {
    this.volume = Number(v);
    if (this.masterGain) this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.08);
  }

  playSfx(type) {
    if (!this._ensureCtx()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.connect(g);
    g.connect(this.masterGain);

    if (type === 'coin' || type === 'firework') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(type === 'firework' ? 320 : 587, now);
      osc.frequency.exponentialRampToValueAtTime(type === 'firework' ? 1480 : 1174, now + 0.16);
      g.gain.setValueAtTime(0.32, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.start(now);
      osc.stop(now + 0.3);
    } else if (type === 'place') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(360, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.09);
      g.gain.setValueAtTime(0.24, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.start(now);
      osc.stop(now + 0.13);
    } else if (type === 'delete') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.12);
      g.gain.setValueAtTime(0.16, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.start(now);
      osc.stop(now + 0.15);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(480, now);
      osc.frequency.exponentialRampToValueAtTime(660, now + 0.08);
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.start(now);
      osc.stop(now + 0.13);
    }
  }

  setMode(mode) {
    this.mode = mode;
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
    if (this.noiseNode) { try { this.noiseNode.stop(); } catch {} this.noiseNode = null; }
    if (mode === 'off' || !this._ensureCtx()) return;

    if (mode === 'rain' || mode === 'fireplace') {
      const bufSize = this.ctx.sampleRate * 2;
      const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufSize; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + 0.04 * white) / 1.04;
        lastOut = data[i];
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const filter = this.ctx.createBiquadFilter();
      filter.type = mode === 'rain' ? 'bandpass' : 'lowpass';
      filter.frequency.value = mode === 'rain' ? 900 : 280;
      const g = this.ctx.createGain();
      g.gain.value = 0.45;
      src.connect(filter);
      filter.connect(g);
      g.connect(this.masterGain);
      src.start();
      this.noiseNode = src;
      return;
    }

    const chords = {
      lofi: [[261.6, 329.6, 392.0, 493.9], [220.0, 261.6, 329.6, 392.0], [174.6, 220.0, 261.6, 349.2], [196.0, 246.9, 293.7, 392.0]],
      jazz: [[293.7, 349.2, 440.0, 523.3], [196.0, 246.9, 349.2, 440.0], [261.6, 329.6, 392.0, 493.9]],
      oriental: [[293.7, 311.1, 370.0, 440.0], [261.6, 293.7, 349.2, 440.0], [220.0, 261.6, 311.1, 392.0]]
    }[mode];
    if (!chords) return;

    let step = 0;
    const playChord = () => {
      if (!this.ctx || this.mode !== mode) return;
      const notes = chords[step % chords.length];
      step++;
      const now = this.ctx.currentTime;
      notes.forEach((freq) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = mode === 'oriental' ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, now);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.07, now + 0.35);
        g.gain.exponentialRampToValueAtTime(0.001, now + 2.6);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 2.7);
      });
    };
    playChord();
    this.timer = setInterval(playChord, 2800);
  }
}

/* ==========================================================================
   2. CORE APP INITIALIZATION & STATE
   ========================================================================== */
const canvas = document.getElementById('cafe3dCanvas');
const world = new VirtualCafeWorld(canvas);
const audio = new CafeAudioEngine();

const $ = (id) => document.getElementById(id);
const loaderEl = $('vcLoader');
const loaderFill = $('vcLoaderFill');
const loaderText = $('vcLoaderText');
const roomBadge = $('roomBadgeText');
const onlineCountEl = $('onlineCount');
const beansCountEl = $('beansCount');
const rankBadgeEl = $('rankBadgeText');
const fpsBadge = $('fpsBadge');
const hudLabelsLayer = $('hudLabelsLayer');
const interactPrompt = $('interactPrompt');
const interactTitle = $('interactTitle');
const interactSub = $('interactSub');
const interactBtn = $('interactActionBtn');
const chatInput = $('chatInput');
const chatLogEl = $('chatLog');
const quickEmotesEl = $('quickEmotes');
const myMiniAvatar = $('myMiniAvatar');
const hubDialog = $('hubDialog');
const minimapCanvas = $('minimapCanvas');
const minimapCtx = minimapCanvas.getContext('2d');
const toastEl = $('vcToast');
const buildToolbar = $('buildToolbar');
const buildItemsStrip = $('buildItemsStrip');
const buildDeleteBtn = $('buildDeleteModeBtn');

let toastTimer = null;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2600);
}

const savedPrefs = (() => {
  try { return JSON.parse(localStorage.getItem('vc3d_prefs') || '{}'); } catch { return {}; }
})();

const me = {
  id: 'guest_' + Math.floor(Math.random() * 9999),
  name: 'زبون',
  photoURL: 'images/user.png',
  x: 0, y: 0, z: 4.5, rotY: Math.PI,
  room: '☕ الساحة الرئيسية والبار',
  outfitColor: savedPrefs.outfitColor || '#d97706',
  skinTone: savedPrefs.skinTone || '#f1c29b',
  pantsColor: savedPrefs.pantsColor || '#1e293b',
  hairStyle: savedPrefs.hairStyle || 'short',
  hairColor: savedPrefs.hairColor || '#1a1412',
  eyewear: savedPrefs.eyewear || 'none',
  backGear: savedPrefs.backGear || 'none',
  pet: savedPrefs.pet || 'none',
  mcBadge: savedPrefs.mcBadge || 'auto',
  hat: savedPrefs.hat || 'none',
  aura: savedPrefs.aura || 'none',
  scale: savedPrefs.scale || 1,
  isVIP: false, canVIP: false,
  anim: 'idle', sitting: false,
  hasDrink: false, drinkName: '', drinkTimeout: 0,
  boostUntil: 0,
  emote: '', emoteTimeout: 0,
  message: '', msgTimeout: 0,
  beans: Number(savedPrefs.beans || 0)
};

const settings = {
  quality: savedPrefs.quality || (window.innerWidth < 768 ? 'medium' : 'high'),
  cameraMode: savedPrefs.cameraMode || 'third', // third | iso | first | orbit | tour
  camDist: savedPrefs.camDist || 9.5,
  fov: savedPrefs.fov || 58,
  sensitivity: savedPrefs.sensitivity || 1,
  showMinimap: savedPrefs.showMinimap !== false,
  showNameplates: savedPrefs.showNameplates !== false,
  showFps: Boolean(savedPrefs.showFps),
  rightHandedMobile: Boolean(savedPrefs.rightHandedMobile)
};

// Easy Build Mode State (Add / Rotate / Delete / Undo)
const buildState = {
  active: false,
  deleteMode: false,
  itemType: 'table',
  color: '#d97706',
  rotation: 0,
  myPlacedIds: []
};

function savePrefs() {
  try {
    localStorage.setItem('vc3d_prefs', JSON.stringify({
      outfitColor: me.outfitColor, skinTone: me.skinTone, pantsColor: me.pantsColor,
      hairStyle: me.hairStyle, hairColor: me.hairColor, eyewear: me.eyewear,
      backGear: me.backGear, pet: me.pet, mcBadge: me.mcBadge,
      hat: me.hat, aura: me.aura, scale: me.scale, beans: me.beans, ...settings
    }));
  } catch {}
}

function addBeans(amount) {
  me.beans += amount;
  beansCountEl.textContent = me.beans;
  const rank = getRankForBeans(me.beans);
  rankBadgeEl.textContent = `${rank.icon} ${rank.title}`;
  savePrefs();
  if (myPlayerRef) {
    set(ref(rtdb, `tv_rooms/virtual_cafe_3d_stats/${me.id}`), {
      name: me.name,
      beans: me.beans,
      updatedAt: Date.now()
    }).catch(() => {});
  }
}

// Create my 3D avatar
const myAvatar = world.createAvatarMesh(me);
myAvatar.position.set(me.x, me.y, me.z);
world.scene.add(myAvatar);

let myPlayerRef = null;
let remotePlayers = {};
const remoteMeshes = new Map();
const labelDomMap = new Map();

let velY = 0;
let isGrounded = true;
let walkTarget = null;
let camYaw = 0;
let camPitch = 0.42;
let activeInteract = null;
let lastFireworkId = null;

const keys = {};
const joy = { active: false, dx: 0, dy: 0, id: null };

/* ==========================================================================
   3. FIREBASE REALTIME MULTIPLAYER & SHARED EVENTS
   ========================================================================== */
loaderFill.style.width = '50%';
loaderText.textContent = 'جاري تجهيز الأثاث والاتصال بالسيرفر...';

let lastSyncTime = 0;
function syncMeToServer(force = false) {
  if (!myPlayerRef) return;
  const now = Date.now();
  if (!force && now - lastSyncTime < 75) return;
  lastSyncTime = now;
  set(myPlayerRef, {
    id: me.id, name: me.name, photoURL: me.photoURL,
    x: Number(me.x.toFixed(2)), y: Number(me.y.toFixed(2)), z: Number(me.z.toFixed(2)),
    rotY: Number(me.rotY.toFixed(2)), room: me.room,
    outfitColor: me.outfitColor, skinTone: me.skinTone, pantsColor: me.pantsColor,
    hairStyle: me.hairStyle, hairColor: me.hairColor, eyewear: me.eyewear,
    backGear: me.backGear, pet: me.pet, mcBadge: me.mcBadge,
    hat: me.hat, aura: me.aura, scale: me.scale,
    isVIP: me.isVIP, anim: me.anim, sitting: me.sitting,
    hasDrink: me.hasDrink, drinkName: me.drinkName, drinkTimeout: me.drinkTimeout,
    emote: me.emote, emoteTimeout: me.emoteTimeout,
    message: me.message, msgTimeout: me.msgTimeout, updatedAt: now
  }).catch(() => {});
}

function initFirebaseListeners() {
  // 1. Live Players
  onValue(ref(rtdb, 'tv_rooms/virtual_cafe_3d_players'), (snap) => {
    remotePlayers = snap.val() || {};
    const ids = Object.keys(remotePlayers);
    onlineCountEl.textContent = Math.max(1, ids.length);

    remoteMeshes.forEach((entry, uid) => {
      if (!remotePlayers[uid] || uid === me.id) {
        world.scene.remove(entry.mesh);
        remoteMeshes.delete(uid);
        const lbl = labelDomMap.get(uid);
        if (lbl) { lbl.remove(); labelDomMap.delete(uid); }
      }
    });

    ids.forEach((uid) => {
      if (uid === me.id) return;
      const p = remotePlayers[uid];
      if (!remoteMeshes.has(uid)) {
        const mesh = world.createAvatarMesh(p);
        mesh.position.set(p.x || 0, p.y || 0, p.z || 0);
        world.scene.add(mesh);
        remoteMeshes.set(uid, { mesh, data: p });
      } else {
        const entry = remoteMeshes.get(uid);
        entry.data = p;
        world.updateAvatarAppearance(entry.mesh, p);
      }
    });
    renderOnlinePlayersList();
  });

  // 2. Live Roblox/Minecraft Auto-Delete Chat Feed
  onValue(ref(rtdb, 'tv_rooms/virtual_cafe_3d_chat'), (snap) => {
    const raw = snap.val() || {};
    const now = Date.now();
    const entries = Object.entries(raw).sort((a, b) => (a[1].ts || 0) - (b[1].ts || 0));

    // Auto-delete messages older than 18s from Firebase RTDB so chat stays fresh
    entries.forEach(([key, item]) => {
      if (now - (item.ts || 0) > 18000) {
        remove(ref(rtdb, `tv_rooms/virtual_cafe_3d_chat/${key}`)).catch(() => {});
      }
    });

    const recent = entries.filter(([, item]) => now - (item.ts || 0) <= 14000).slice(-8);
    chatLogEl.innerHTML = '';
    recent.forEach(([, item]) => {
      const age = now - (item.ts || now);
      const remaining = Math.max(1500, 12000 - age);
      appendRobloxChatLine(item.name || 'زبون', item.text || '', item.tag || 'CAFE', item.tagColor || '#55ff55', remaining);
    });
  });

  // 3. Live Shared Furniture (Add & Single-Item Remove synced cleanly!)
  onValue(ref(rtdb, 'tv_rooms/virtual_cafe_3d_furniture'), (snap) => {
    world.syncCustomFurniture(snap.val() || {});
  });

  // 4. Shared Fireworks Celebrations
  onValue(ref(rtdb, 'tv_rooms/virtual_cafe_3d_firework'), (snap) => {
    const fw = snap.val();
    if (fw && fw.id && fw.id !== lastFireworkId && Date.now() - (fw.ts || 0) < 5000) {
      lastFireworkId = fw.id;
      world.launchFireworks(fw.x || 0, fw.z || 0);
      audio.playSfx('firework');
    }
  });
}

onAuthStateChanged(auth, async (user) => {
  if (user) {
    me.id = user.uid;
    me.name = user.displayName ? user.displayName.split(' ')[0] : 'زبون';
    me.photoURL = user.photoURL || 'images/user.png';
    myMiniAvatar.src = me.photoURL;

    try {
      const userData = await getUserData(user.uid);
      const role = userData?.role || userData?.data?.role;
      if (role === 'المعلم' || role === 'المعلمة') {
        me.canVIP = true;
        const vipRow = $('vipToggleRow');
        if (vipRow) vipRow.style.display = 'flex';
      }
    } catch {}

    myPlayerRef = ref(rtdb, `tv_rooms/virtual_cafe_3d_players/${user.uid}`);
    onDisconnect(myPlayerRef).remove();
    syncMeToServer(true);
    initFirebaseListeners();

    onValue(ref(rtdb, `tv_rooms/virtual_cafe_3d_stats/${user.uid}/beans`), (s) => {
      if (typeof s.val() === 'number') {
        me.beans = Math.max(me.beans, s.val());
        beansCountEl.textContent = me.beans;
        const rank = getRankForBeans(me.beans);
        rankBadgeEl.textContent = `${rank.icon} ${rank.title}`;
      }
    }, { onlyOnce: true });
  } else {
    window.location.href = 'index.html';
    return;
  }

  loaderFill.style.width = '100%';
  setTimeout(() => loaderEl.classList.add('hidden'), 320);
});

/* ==========================================================================
   4. EASY BUILD MODE CONTROLS (ADD / ROTATE / REMOVE / UNDO)
   ========================================================================== */
function getPlacementCoords() {
  return {
    x: Number(Math.max(-33, Math.min(33, me.x + Math.sin(me.rotY) * 2.6)).toFixed(2)),
    z: Number(Math.max(-33, Math.min(33, me.z + Math.cos(me.rotY) * 2.6)).toFixed(2))
  };
}

function toggleBuildMode(forceState) {
  buildState.active = typeof forceState === 'boolean' ? forceState : !buildState.active;
  buildState.deleteMode = false;
  buildToolbar.classList.toggle('open', buildState.active);
  $('toggleBuildBtn').classList.toggle('active', buildState.active);
  buildDeleteBtn.classList.remove('active');
  if (!buildState.active) {
    world.hideBuildGhost();
  } else {
    showToast('وضع البناء مفعّل 🏗️ — اختر قطعة، لفها بـ R، أو فعّل وضع الحذف');
  }
}

function placeCurrentFurniture(customX, customZ) {
  const pos = (typeof customX === 'number' && typeof customZ === 'number')
    ? { x: Number(customX.toFixed(2)), z: Number(customZ.toFixed(2)) }
    : getPlacementCoords();

  const newRef = push(ref(rtdb, 'tv_rooms/virtual_cafe_3d_furniture'));
  set(newRef, {
    type: buildState.itemType,
    color: buildState.color,
    x: pos.x,
    z: pos.z,
    rotY: Number(buildState.rotation.toFixed(2)),
    by: me.name,
    uid: me.id,
    ts: Date.now()
  }).catch(() => {});

  if (newRef.key) buildState.myPlacedIds.push(newRef.key);
  audio.playSfx('place');
  addBeans(5);
  const itemMeta = FURNITURE_CATALOG.find((f) => f.id === buildState.itemType);
  showToast(`تم وضع ${itemMeta?.name || 'الأثاث'} (+5 بن) ✨`);
}

function removeFurnitureById(id) {
  if (!id) return;
  remove(ref(rtdb, `tv_rooms/virtual_cafe_3d_furniture/${id}`)).catch(() => {});
  buildState.myPlacedIds = buildState.myPlacedIds.filter((k) => k !== id);
  audio.playSfx('delete');
  showToast('تم حذف القطعة بنجاح 🗑️');
}

function undoLastPlaced() {
  const lastId = buildState.myPlacedIds.pop();
  if (!lastId) {
    showToast('مفيش قطع جديدة للتراجع عنها');
    return;
  }
  removeFurnitureById(lastId);
}

/* ==========================================================================
   5. DESKTOP & MOBILE CONTROLS + RAYCAST INTERACTIONS
   ========================================================================== */
window.addEventListener('keydown', (e) => {
  if (document.activeElement === chatInput) {
    if (e.code === 'Escape') { chatInput.blur(); }
    return;
  }
  if (hubDialog.open) return;

  // Roblox / Minecraft quick chat shortcut (/ or T)
  if (e.key === '/' || e.code === 'KeyT') {
    e.preventDefault();
    chatInput.focus();
    if (e.key === '/') chatInput.value = '/';
    return;
  }

  keys[e.code] = true;
  if (e.code === 'Space') triggerJump();
  if (e.code === 'KeyE') triggerInteract();
  if (e.code === 'KeyB') toggleBuildMode();
  if (e.code === 'KeyR' && buildState.active) {
    buildState.rotation += Math.PI / 4;
    showToast('تم تدوير القطعة 45° 🔄');
  }
  if (e.code === 'KeyF') triggerFireworks();
  if (e.code === 'KeyM') openHubTab('rooms');
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });

// Prevent stuck movement/camera on window blur or tab switch
window.addEventListener('blur', () => {
  Object.keys(keys).forEach((k) => { keys[k] = false; });
  isDragging = false;
  activeTouches.clear();
});

// Bulletproof Roblox-Style Right-Click Orbit + Left-Click Tap-to-Walk + Touch Pinch
let isDragging = false;
let dragMoved = false;
let dragButton = 0;
let dragPointerId = null;
let lastPointerX = 0;
let lastPointerY = 0;
const activeTouches = new Map();
let lastPinchDist = 0;

// Disable browser context menu on 3D canvas so Right-Click smoothly orbits camera!
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

canvas.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'touch') {
    activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activeTouches.size === 2) {
      isDragging = false;
      const pts = [...activeTouches.values()];
      lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      return;
    }
  }
  isDragging = true;
  dragMoved = false;
  dragButton = e.button; // 0 = left, 2 = right (Roblox camera orbit)
  dragPointerId = e.pointerId;
  lastPointerX = e.clientX;
  lastPointerY = e.clientY;
  try { canvas.setPointerCapture(e.pointerId); } catch {}
});

window.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'touch' && activeTouches.has(e.pointerId)) {
    activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activeTouches.size === 2) {
      const pts = [...activeTouches.values()];
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (lastPinchDist > 0) settings.camDist = Math.max(1.5, Math.min(20, settings.camDist - (dist - lastPinchDist) * 0.03));
      lastPinchDist = dist;
      return;
    }
  }

  // Safety: if mouse button was released outside window, stop dragging immediately
  if (e.pointerType === 'mouse' && e.buttons === 0 && isDragging) {
    isDragging = false;
    dragPointerId = null;
    return;
  }

  if (!isDragging || (dragPointerId !== null && e.pointerId !== dragPointerId)) return;
  const dx = e.clientX - lastPointerX;
  const dy = e.clientY - lastPointerY;
  if (Math.hypot(dx, dy) > 3) dragMoved = true;
  camYaw -= dx * 0.0058 * settings.sensitivity;
  camPitch = Math.max(0.12, Math.min(1.22, camPitch + dy * 0.0046 * settings.sensitivity));
  lastPointerX = e.clientX;
  lastPointerY = e.clientY;
});

const endPointerDrag = (e) => {
  if (e.pointerType === 'touch') {
    activeTouches.delete(e.pointerId);
    if (activeTouches.size < 2) lastPinchDist = 0;
  }
  if (dragPointerId !== null && e.pointerId === dragPointerId) {
    // Only Left-Click (button 0) or Touch tap triggers walk/interact; Right-Click NEVER hijacks movement!
    const isLeftOrTouch = e.pointerType === 'touch' || dragButton === 0;
    if (isDragging && !dragMoved && isLeftOrTouch && e.type === 'pointerup') {
      handleCanvasTap(e.clientX, e.clientY);
    }
    isDragging = false;
    dragPointerId = null;
    try { canvas.releasePointerCapture(e.pointerId); } catch {}
  }
};

window.addEventListener('pointerup', endPointerDrag);
window.addEventListener('pointercancel', endPointerDrag);

canvas.addEventListener('wheel', (e) => {
  settings.camDist = Math.max(1.4, Math.min(22, settings.camDist + e.deltaY * 0.008));
}, { passive: true });

const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();

function handleCanvasTap(clientX, clientY) {
  ndc.x = (clientX / window.innerWidth) * 2 - 1;
  ndc.y = -(clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(ndc, world.camera);

  // 1. Delete Mode: click any custom placed 3D furniture to delete it!
  if (buildState.active && buildState.deleteMode) {
    const customList = [...world.customFurnitureMap.values()];
    const hits = raycaster.intersectObjects(customList, true);
    if (hits.length > 0) {
      let obj = hits[0].object;
      while (obj && !obj.userData.customFurnitureId) obj = obj.parent;
      if (obj?.userData?.customFurnitureId) {
        removeFurnitureById(obj.userData.customFurnitureId);
        return;
      }
    }
    showToast('اضغط على أي قطعة أثاث مضافة لحذفها 🗑️');
    return;
  }

  // 2. Build Mode: tap floor to place furniture right there!
  if (buildState.active) {
    const floorHits = raycaster.intersectObject(world.floorMesh);
    if (floorHits.length > 0) {
      const pt = floorHits[0].point;
      placeCurrentFurniture(Math.max(-33, Math.min(33, pt.x)), Math.max(-33, Math.min(33, pt.z)));
    }
    return;
  }

  // 3. Portal click
  const portalGroups = world.portals.map((p) => p.group);
  const pHits = raycaster.intersectObjects(portalGroups, true);
  if (pHits.length > 0) {
    let obj = pHits[0].object;
    while (obj && !obj.userData.portalId) obj = obj.parent;
    const found = world.portals.find((p) => p.id === obj?.userData?.portalId);
    if (found) { window.location.href = found.url; return; }
  }

  // 4. Tap-to-walk on floor
  const floorHits = raycaster.intersectObject(world.floorMesh);
  if (floorHits.length > 0) {
    const pt = floorHits[0].point;
    me.sitting = false;
    const tx = Math.max(-34, Math.min(34, pt.x));
    const tz = Math.max(-34, Math.min(34, pt.z));
    walkTarget = new THREE.Vector3(tx, 0, tz);
    world.showWalkTarget(tx, tz);
  }
}

// Mobile Virtual Analog Joystick
const joyZone = $('mobileJoystick');
const joyKnob = $('joystickKnob');
const JOY_MAX = 42;
function updateJoystick(clientX, clientY) {
  const rect = joyZone.getBoundingClientRect();
  let dx = clientX - (rect.left + rect.width / 2);
  let dy = clientY - (rect.top + rect.height / 2);
  const dist = Math.hypot(dx, dy);
  if (dist > JOY_MAX) { dx = (dx / dist) * JOY_MAX; dy = (dy / dist) * JOY_MAX; }
  joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
  joy.dx = dx / JOY_MAX;
  joy.dy = dy / JOY_MAX;
}
joyZone.addEventListener('pointerdown', (e) => { e.stopPropagation(); joy.active = true; joy.id = e.pointerId; joyZone.setPointerCapture(e.pointerId); updateJoystick(e.clientX, e.clientY); });
joyZone.addEventListener('pointermove', (e) => { if (joy.active && e.pointerId === joy.id) updateJoystick(e.clientX, e.clientY); });
const endJoy = (e) => { if (e.pointerId && e.pointerId !== joy.id) return; joy.active = false; joy.dx = 0; joy.dy = 0; joyKnob.style.transform = 'translate(0, 0)'; };
joyZone.addEventListener('pointerup', endJoy);
joyZone.addEventListener('pointercancel', endJoy);

/* ==========================================================================
   6. PLAYER ACTIONS (Jump, Sit, Portal, Order, Chat, Fireworks, Tour)
   ========================================================================== */
function triggerJump() {
  if (me.sitting) { me.sitting = false; me.y = 0; syncMeToServer(true); return; }
  if (isGrounded) { velY = 6.8; isGrounded = false; }
}

function triggerInteract() {
  if (!activeInteract) return;
  if (activeInteract.type === 'game') {
    miniGames.open(activeInteract.data.id);
    return;
  }
  if (activeInteract.type === 'portal') {
    showToast(`جاري الانتقال إلى ${activeInteract.data.label}...`);
    setTimeout(() => { window.location.href = activeInteract.data.url; }, 220);
  } else if (activeInteract.type === 'seat') {
    if (me.sitting) {
      me.sitting = false; me.y = 0;
      showToast('قمت من الكرسي');
    } else {
      const s = activeInteract.data;
      me.x = s.x; me.y = s.y - 0.35; me.z = s.z; me.rotY = s.rotY; me.sitting = true;
      walkTarget = null; world.hideWalkTarget();
      showToast(`قعدت على ${s.label} ☕`);
    }
    syncMeToServer(true);
  }
}

function triggerFireworks() {
  const id = `${me.id}_${Date.now()}`;
  lastFireworkId = id;
  world.launchFireworks(me.x, me.z);
  audio.playSfx('firework');
  set(ref(rtdb, 'tv_rooms/virtual_cafe_3d_firework'), { id, x: me.x, z: me.z, by: me.name, ts: Date.now() }).catch(() => {});
  addBeans(5);
  showToast('🎆 احتفال وألعاب نارية في القهوة! (+5 بن)');
}

function orderFromMenu(item) {
  me.message = item.phrase;
  me.msgTimeout = Date.now() + 4500;
  syncMeToServer(true);
  audio.playSfx('chat');
  showToast(`سيد في طريقه إليك بطلب: ${item.name} ${item.icon}`);
  world.dispatchSayedTo(new THREE.Vector3(me.x, 0, me.z), () => {
    me.hasDrink = true;
    me.drinkName = item.name;
    me.drinkTimeout = Date.now() + 240000;
    if (item.boost) {
      me.boostUntil = Date.now() + 30000;
      showToast(`⚡ طاقة إضافية! سرعة +45% لمدة 30 ثانية!`);
    } else {
      showToast(`تفضل يا معلم! ${item.name} ${item.icon}`);
    }
    addBeans(5);
    world.updateAvatarAppearance(myAvatar, me);
    syncMeToServer(true);
    audio.playSfx('coin');
  });
}

function appendRobloxChatLine(name, text, tag = 'CAFE', tagColor = '#55ff55', ttlMs = 11000) {
  const div = document.createElement('div');
  div.className = 'vc-chat-log-item';
  const badge = document.createElement('span');
  badge.className = 'vc-chat-tag';
  badge.style.color = tagColor;
  badge.textContent = `[${tag}]`;
  const strong = document.createElement('strong');
  strong.textContent = `${name}:`;
  const span = document.createElement('span');
  span.textContent = text;
  div.append(badge, strong, span);
  chatLogEl.appendChild(div);
  chatLogEl.scrollTop = chatLogEl.scrollHeight;

  // Auto-fade & auto-delete like Minecraft / Roblox chat!
  setTimeout(() => {
    div.classList.add('fading');
    setTimeout(() => div.remove(), 500);
  }, ttlMs);
}

function sendChatMessage() {
  const text = chatInput.value.trim();
  if (!text) return;

  // Roblox / Minecraft Slash Commands
  if (text.startsWith('/')) {
    const cmd = text.toLowerCase().split(' ')[0];
    if (cmd === '/dance') { me.anim = 'dance'; syncMeToServer(true); showToast('🕺 وضع الرقص!'); }
    else if (cmd === '/wave') { me.anim = 'wave'; syncMeToServer(true); showToast('👋 تحية للصحاب!'); }
    else if (cmd === '/cheer') { me.anim = 'cheer'; syncMeToServer(true); showToast('🙌 تشجيع!'); }
    else if (cmd === '/idle' || cmd === '/stop') { me.anim = 'idle'; syncMeToServer(true); }
    else if (cmd === '/fireworks' || cmd === '/fw') { triggerFireworks(); }
    else if (cmd === '/clear') { chatLogEl.innerHTML = ''; showToast('تم مسح الشات'); }
    else {
      appendRobloxChatLine('النظام', 'الأوامر: /dance  /wave  /cheer  /stop  /fireworks  /clear', 'HELP', '#38bdf8', 9000);
    }
    chatInput.value = '';
    chatInput.blur();
    return;
  }

  const badgeChoice = MINECRAFT_BADGES.find((b) => b.id === me.mcBadge) || MINECRAFT_BADGES[0];
  const tagText = me.isVIP ? 'VIP' : (badgeChoice.id === 'auto' ? 'CAFE' : badgeChoice.label);
  const tagColor = me.isVIP ? '#ffaa00' : badgeChoice.color;

  me.message = text;
  me.msgTimeout = Date.now() + 6500;
  syncMeToServer(true);

  const msgRef = push(ref(rtdb, 'tv_rooms/virtual_cafe_3d_chat'));
  set(msgRef, {
    uid: me.id,
    name: me.name,
    tag: tagText,
    tagColor,
    text,
    ts: Date.now()
  }).catch(() => {});

  // Auto-delete from Firebase RTDB after 15 seconds so chat stays clean like Roblox/Minecraft
  setTimeout(() => { remove(msgRef).catch(() => {}); }, 15000);

  audio.playSfx('chat');
  chatInput.value = '';
  chatInput.blur();
}

function sendEmote(emoji) {
  me.emote = emoji;
  me.emoteTimeout = Date.now() + 3400;
  syncMeToServer(true);
  audio.playSfx('chat');
  quickEmotesEl.classList.remove('open');
}

function teleportTo(x, z, label = '') {
  me.x = x; me.z = z; me.y = 0; me.sitting = false;
  walkTarget = null; world.hideWalkTarget();
  syncMeToServer(true);
  if (label) showToast(`انتقلت إلى ${label} ✨`);
}

/* ==========================================================================
   7. DYNAMIC UI RENDERERS (Hub Dialog + Easy Build Toolbar)
   ========================================================================== */
function openHubTab(tabId) {
  document.querySelectorAll('.vc-tab-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === tabId));
  document.querySelectorAll('.vc-tab-panel').forEach((p) => p.classList.toggle('active', p.id === `tab-${tabId}`));
  if (!hubDialog.open) hubDialog.showModal();
}

function renderBuildStrip() {
  buildItemsStrip.innerHTML = '';
  FURNITURE_CATALOG.forEach((f) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'vc-build-pill' + (buildState.itemType === f.id ? ' active' : '');
    btn.innerHTML = `<span>${f.icon}</span><span>${f.name}</span>`;
    btn.addEventListener('click', () => {
      buildState.itemType = f.id;
      buildState.deleteMode = false;
      buildDeleteBtn.classList.remove('active');
      buildItemsStrip.querySelectorAll('.vc-build-pill').forEach((p) => p.classList.remove('active'));
      btn.classList.add('active');
    });
    buildItemsStrip.appendChild(btn);
  });
}

function renderHubContent() {
  renderBuildStrip();

  quickEmotesEl.innerHTML = '';
  QUICK_EMOTES.forEach((em) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'vc-emote-btn';
    b.textContent = em;
    b.addEventListener('click', () => sendEmote(em));
    quickEmotesEl.appendChild(b);
  });

  // Rooms & Portals
  const roomsGrid = $('roomsTeleportGrid');
  roomsGrid.innerHTML = '';
  ROOM_ZONES.forEach((r) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'vc-card';
    card.innerHTML = `<div class="vc-card-head"><span>${r.icon}</span><i class="fa-solid fa-location-arrow" style="font-size:0.85rem;color:var(--vc-gold)"></i></div><div class="vc-card-title">${r.name}</div><div class="vc-card-desc">انتقال فوري داخل القهوة 3D</div>`;
    card.addEventListener('click', () => { teleportTo(r.x, r.z + 2, r.name); hubDialog.close(); });
    roomsGrid.appendChild(card);
  });

  const portalsGrid = $('portalsPagesGrid');
  portalsGrid.innerHTML = '';
  PORTAL_DEFINITIONS.forEach((p) => {
    const card = document.createElement('div');
    card.className = 'vc-card';
    card.innerHTML = `<div class="vc-card-head"><span>${p.icon}</span></div><div class="vc-card-title">${p.label}</div><div class="vc-card-desc">${p.sub}</div><div class="vc-card-actions"><button type="button" class="vc-mini-btn" data-tp>روح للبوابة</button><a class="vc-mini-btn primary" href="${p.url}">افتح الصفحة</a></div>`;
    card.querySelector('[data-tp]').addEventListener('click', () => { teleportTo(p.x, p.z + (p.z > 0 ? -2.2 : 2.2), p.label); hubDialog.close(); });
    portalsGrid.appendChild(card);
  });

  // Menu
  const menuGrid = $('menuCatalogGrid');
  menuGrid.innerHTML = '';
  CAFE_MENU.forEach((item) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'vc-card';
    card.innerHTML = `<div class="vc-card-head"><span>${item.icon}</span></div><div class="vc-card-title">${item.name}</div><div class="vc-card-desc">${item.boost ? '⚡ يعطيك سرعة إضافية!' : 'يوصّله سيد 3D'}</div>`;
    card.addEventListener('click', () => { orderFromMenu(item); hubDialog.close(); });
    menuGrid.appendChild(card);
  });

  const makeSwatchGrid = (containerId, colors, currentVal, onSelect) => {
    const el = $(containerId);
    if (!el) return;
    el.innerHTML = '';
    colors.forEach((hex) => {
      const sw = document.createElement('button');
      sw.type = 'button';
      sw.className = 'vc-swatch' + (currentVal === hex ? ' selected' : '');
      sw.style.background = hex;
      sw.addEventListener('click', () => {
        onSelect(hex);
        el.querySelectorAll('.vc-swatch').forEach((s) => s.classList.remove('selected'));
        sw.classList.add('selected');
      });
      el.appendChild(sw);
    });
  };

  const applyAvatarUpdate = () => {
    world.updateAvatarAppearance(myAvatar, me);
    syncMeToServer(true);
    savePrefs();
  };

  makeSwatchGrid('outfitColorsGrid', OUTFIT_COLORS, me.outfitColor, (hex) => { me.outfitColor = hex; applyAvatarUpdate(); });
  makeSwatchGrid('skinTonesGrid', SKIN_TONES, me.skinTone, (hex) => { me.skinTone = hex; applyAvatarUpdate(); });
  makeSwatchGrid('pantsColorsGrid', PANTS_COLORS, me.pantsColor, (hex) => { me.pantsColor = hex; applyAvatarUpdate(); });
  makeSwatchGrid('hairColorsGrid', HAIR_COLORS, me.hairColor, (hex) => { me.hairColor = hex; applyAvatarUpdate(); });

  const makeSelectableGrid = (containerId, list, currentVal, onSelect) => {
    const el = $(containerId);
    if (!el) return;
    el.innerHTML = '';
    list.forEach((item) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'vc-card' + (currentVal === item.id ? ' selected' : '');
      card.innerHTML = `<div class="vc-card-head"><span>${item.icon || '🏷️'}</span></div><div class="vc-card-title" ${item.color ? `style="color:${item.color}"` : ''}>${item.name || item.label}</div>`;
      card.addEventListener('click', () => {
        onSelect(item);
        el.querySelectorAll('.vc-card').forEach((c) => c.classList.remove('selected'));
        card.classList.add('selected');
      });
      el.appendChild(card);
    });
  };

  makeSelectableGrid('hairStylesGrid', HAIR_STYLES, me.hairStyle, (h) => { me.hairStyle = h.id; applyAvatarUpdate(); });
  makeSelectableGrid('eyewearGrid', EYEWEAR_OPTIONS, me.eyewear, (e) => { me.eyewear = e.id; applyAvatarUpdate(); });
  makeSelectableGrid('hatsGrid', HAT_OPTIONS, me.hat, (h) => { me.hat = h.id; applyAvatarUpdate(); });
  makeSelectableGrid('backGearGrid', BACK_GEAR_OPTIONS, me.backGear, (g) => { me.backGear = g.id; applyAvatarUpdate(); });
  makeSelectableGrid('petsGrid', PET_OPTIONS, me.pet, (p) => { me.pet = p.id; applyAvatarUpdate(); });
  makeSelectableGrid('aurasGrid', AURA_OPTIONS, me.aura, (a) => { me.aura = a.id; applyAvatarUpdate(); });
  makeSelectableGrid('mcBadgesGrid', MINECRAFT_BADGES, me.mcBadge, (b) => { me.mcBadge = b.id; applyAvatarUpdate(); });
  makeSelectableGrid('animsGrid', ANIM_OPTIONS, me.anim, (an) => { me.anim = an.id; syncMeToServer(true); });

  // Furniture Colors & Catalog in Hub
  const furnColors = $('furnitureColorsGrid');
  furnColors.innerHTML = '';
  OUTFIT_COLORS.slice(0, 12).forEach((hex) => {
    const sw = document.createElement('button');
    sw.type = 'button';
    sw.className = 'vc-swatch' + (buildState.color === hex ? ' selected' : '');
    sw.style.background = hex;
    sw.addEventListener('click', () => {
      buildState.color = hex;
      furnColors.querySelectorAll('.vc-swatch').forEach((s) => s.classList.remove('selected'));
      sw.classList.add('selected');
    });
    furnColors.appendChild(sw);
  });

  const furnGrid = $('furnitureCatalogGrid');
  furnGrid.innerHTML = '';
  FURNITURE_CATALOG.forEach((f) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'vc-card';
    card.innerHTML = `<div class="vc-card-head"><span>${f.icon}</span></div><div class="vc-card-title">${f.name}</div><div class="vc-card-desc">اضغط لوضعه مباشرة</div>`;
    card.addEventListener('click', () => {
      buildState.itemType = f.id;
      placeCurrentFurniture();
      hubDialog.close();
    });
    furnGrid.appendChild(card);
  });

  const floorsGrid = $('floorThemesGrid');
  floorsGrid.innerHTML = '';
  FLOOR_THEMES.forEach((ft) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'vc-card';
    card.innerHTML = `<div class="vc-card-head"><span style="display:inline-block;width:18px;height:18px;border-radius:50%;background:${ft.c1};border:2px solid ${ft.accent}"></span></div><div class="vc-card-title">${ft.name}</div>`;
    card.addEventListener('click', () => { world.setFloorTheme(ft.id); showToast(`تم تغيير الأرضية: ${ft.name}`); });
    floorsGrid.appendChild(card);
  });

  makeSelectableGrid('atmosphereGrid', ATMOSPHERE_PRESETS, world.currentAtmosphere?.id, (at) => { world.setAtmosphere(at.id); showToast(`الأجواء الآن: ${at.name} ${at.icon}`); });
  makeSelectableGrid('weatherGrid', WEATHER_OPTIONS, world.weatherMode, (w) => world.setWeather(w.id));
  makeSelectableGrid('audioModesGrid', [
    { id: 'off', name: 'صامت', icon: '🔇' },
    { id: 'lofi', name: 'لو-فاي هادي', icon: '🎧' },
    { id: 'jazz', name: 'جاز القهوة', icon: '🎷' },
    { id: 'oriental', name: 'شرقي رايق', icon: '🪕' },
    { id: 'rain', name: 'صوت المطر', icon: '🌧️' },
    { id: 'fireplace', name: 'صوت الدفاية', icon: '🔥' }
  ], audio.mode, (au) => { audio.setMode(au.id); showToast(`الصوت: ${au.name}`); });
}

function renderOnlinePlayersList() {
  const container = $('onlinePlayersList');
  if (!container) return;
  const all = [{ ...me, isMe: true }, ...Object.values(remotePlayers).filter((p) => p.id !== me.id)];
  container.innerHTML = '';
  all.forEach((p) => {
    const row = document.createElement('div');
    row.className = 'vc-player-row';
    row.innerHTML = `<div class="vc-player-meta"><img src="${p.photoURL || 'images/user.png'}" alt=""><div><div class="vc-card-title">${p.isVIP ? '👑 ' : ''}${p.name || 'زبون'} ${p.isMe ? '(أنت)' : ''}</div><div class="vc-card-desc">${p.room || 'في القهوة'}</div></div></div><div class="vc-card-actions" style="margin:0">${!p.isMe ? `<button type="button" class="vc-mini-btn primary" data-go>انتقل إليه</button><a class="vc-mini-btn" href="user.html?id=${encodeURIComponent(p.id)}">البروفايل</a>` : ''}</div>`;
    const goBtn = row.querySelector('[data-go]');
    if (goBtn) goBtn.addEventListener('click', () => { teleportTo((p.x || 0) + 1.5, (p.z || 0) + 1.5, p.name); hubDialog.close(); });
    container.appendChild(row);
  });
}

/* ==========================================================================
   8. EVENT BINDINGS
   ========================================================================== */
function bindUIEvents() {
  document.querySelectorAll('.vc-tab-btn').forEach((btn) => btn.addEventListener('click', () => openHubTab(btn.dataset.tab)));

  $('openHubBtn').addEventListener('click', () => openHubTab('rooms'));
  $('openMiniGamesBtn').addEventListener('click', () => miniGames.open('pool'));
  $('openMenuBtn').addEventListener('click', () => openHubTab('menu'));
  $('openAvatarBtn').addEventListener('click', () => openHubTab('avatar'));
  $('openPlayersBtn').addEventListener('click', () => openHubTab('players'));
  $('openSettingsBtn').addEventListener('click', () => openHubTab('settings'));
  $('randomizeAvatarBtn').addEventListener('click', () => {
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
    me.outfitColor = pick(OUTFIT_COLORS);
    me.skinTone = pick(SKIN_TONES.slice(0, 6));
    me.pantsColor = pick(PANTS_COLORS);
    me.hairStyle = pick(HAIR_STYLES).id;
    me.hairColor = pick(HAIR_COLORS);
    me.eyewear = pick(EYEWEAR_OPTIONS).id;
    me.hat = pick(HAT_OPTIONS).id;
    me.backGear = pick(BACK_GEAR_OPTIONS).id;
    me.pet = pick(PET_OPTIONS).id;
    me.aura = pick(AURA_OPTIONS).id;
    world.updateAvatarAppearance(myAvatar, me);
    syncMeToServer(true);
    savePrefs();
    renderHubContent();
    showToast('🎲 تم إنشاء ستايل شخصية عشوائي رهيب!');
  });
  $('toggleBuildBtn').addEventListener('click', () => toggleBuildMode());
  $('fireworksBtn').addEventListener('click', triggerFireworks);
  $('minimapWrap').addEventListener('click', () => openHubTab('rooms'));
  myMiniAvatar.addEventListener('click', () => openHubTab('avatar'));

  // Build Toolbar Controls
  $('buildPlaceBtn').addEventListener('click', () => placeCurrentFurniture());
  $('buildRotateBtn').addEventListener('click', () => { buildState.rotation += Math.PI / 4; showToast('تدوير 45° 🔄'); });
  $('buildUndoBtn').addEventListener('click', undoLastPlaced);
  $('buildCloseBtn').addEventListener('click', () => toggleBuildMode(false));
  buildDeleteBtn.addEventListener('click', () => {
    buildState.deleteMode = !buildState.deleteMode;
    buildDeleteBtn.classList.toggle('active', buildState.deleteMode);
    if (buildState.deleteMode) {
      world.hideBuildGhost();
      showToast('وضع الحذف 🗑️ — اضغط على أي قطعة مضافة لحذفها');
    }
  });

  // Chat & Emotes
  $('sendChatBtn').addEventListener('click', sendChatMessage);
  chatInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') sendChatMessage(); });
  $('quickOrderBtn').addEventListener('click', () => orderFromMenu(CAFE_MENU[0]));
  $('emoteToggleBtn').addEventListener('click', () => quickEmotesEl.classList.toggle('open'));

  // Mobile action buttons
  $('mobileJumpBtn').addEventListener('click', triggerJump);
  $('mobileInteractBtn').addEventListener('click', triggerInteract);
  interactBtn.addEventListener('click', triggerInteract);

  // Settings
  $('qualitySelect').value = settings.quality;
  $('qualitySelect').addEventListener('change', (e) => { settings.quality = e.target.value; world.setQuality(settings.quality); savePrefs(); });
  $('cameraModeSelect').value = settings.cameraMode;
  $('cameraModeSelect').addEventListener('change', (e) => { settings.cameraMode = e.target.value; savePrefs(); });
  $('avatarScaleSlider').value = me.scale;
  $('avatarScaleSlider').addEventListener('input', (e) => { me.scale = Number(e.target.value); world.updateAvatarAppearance(myAvatar, me); syncMeToServer(true); savePrefs(); });
  $('audioVolumeSlider').addEventListener('input', (e) => audio.setVolume(e.target.value));
  $('fovSlider').addEventListener('input', (e) => { settings.fov = Number(e.target.value); world.camera.fov = settings.fov; world.camera.updateProjectionMatrix(); savePrefs(); });

  $('showMinimapToggle').checked = settings.showMinimap;
  $('showMinimapToggle').addEventListener('change', (e) => { settings.showMinimap = e.target.checked; $('minimapWrap').classList.toggle('hidden', !settings.showMinimap); savePrefs(); });
  $('showNameplatesToggle').checked = settings.showNameplates;
  $('showNameplatesToggle').addEventListener('change', (e) => { settings.showNameplates = e.target.checked; hudLabelsLayer.style.display = settings.showNameplates ? 'block' : 'none'; savePrefs(); });
  $('showFpsToggle').checked = settings.showFps;
  $('showFpsToggle').addEventListener('change', (e) => { settings.showFps = e.target.checked; fpsBadge.classList.toggle('show', settings.showFps); savePrefs(); });
  $('rightHandedToggle').checked = settings.rightHandedMobile;
  $('rightHandedToggle').addEventListener('change', (e) => {
    settings.rightHandedMobile = e.target.checked;
    joyZone.classList.toggle('right-handed', settings.rightHandedMobile);
    $('mobileActions').classList.toggle('left-handed', settings.rightHandedMobile);
    savePrefs();
  });
  $('vipToggleCheckbox').addEventListener('change', (e) => { me.isVIP = e.target.checked; world.updateAvatarAppearance(myAvatar, me); syncMeToServer(true); });
  $('clearFurnitureBtn').addEventListener('click', () => { remove(ref(rtdb, 'tv_rooms/virtual_cafe_3d_furniture')).catch(() => {}); buildState.myPlacedIds = []; showToast('تم مسح كل الأثاث المضاف'); });
  $('fullscreenBtn').addEventListener('click', () => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
    else document.exitFullscreen?.().catch(() => {});
  });

  // Photo Mode
  $('photoModeBtn').addEventListener('click', () => { hubDialog.close(); document.body.classList.add('photo-mode'); showToast('وضع التصوير 📸'); });
  $('exitPhotoModeBtn').addEventListener('click', () => document.body.classList.remove('photo-mode'));
  $('capturePhotoBtn').addEventListener('click', () => {
    world.render();
    const link = document.createElement('a');
    link.download = `coffee-cafe-3d-${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    showToast('تم حفظ صورة القهوة 3D! 📸');
  });

  // Native <dialog closedby="any"> fallback for Safari
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    const outside = (e, d) => { const r = d.getBoundingClientRect(); return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom; };
    let downOut = false;
    hubDialog.addEventListener('pointerdown', (e) => { downOut = outside(e, hubDialog); });
    hubDialog.addEventListener('pointerup', (e) => { if (downOut && outside(e, hubDialog)) hubDialog.close(); });
  }
}

/* ==========================================================================
   9. PROJECTED 3D LABELS & MINIMAP
   ========================================================================== */
const projVec = new THREE.Vector3();
function updateProjectedLabel(id, worldPos, playerData) {
  let el = labelDomMap.get(id);
  if (!el) { el = document.createElement('div'); el.className = 'vc-label-3d'; hudLabelsLayer.appendChild(el); labelDomMap.set(id, el); }
  projVec.copy(worldPos);
  projVec.y += 2.35;
  projVec.project(world.camera);
  if (projVec.z > 1) { el.style.opacity = '0'; return; }

  const sx = (projVec.x * 0.5 + 0.5) * window.innerWidth;
  const sy = (-projVec.y * 0.5 + 0.5) * window.innerHeight;
  el.style.opacity = '1';
  el.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -100%)`;

  const now = Date.now();
  const hasMsg = playerData.message && now < (playerData.msgTimeout || 0);
  const hasEmote = playerData.emote && now < (playerData.emoteTimeout || 0);
  const hasDrink = playerData.hasDrink && now < (playerData.drinkTimeout || 0);
  const badgeChoice = MINECRAFT_BADGES.find((b) => b.id === playerData.mcBadge) || MINECRAFT_BADGES[0];
  const tagText = playerData.isVIP ? 'VIP' : (badgeChoice.id === 'auto' ? 'CAFE' : badgeChoice.label);
  const tagColor = playerData.isVIP ? '#ffaa00' : badgeChoice.color;
  const key = `${playerData.name}|${tagText}|${tagColor}|${hasMsg ? playerData.message : ''}|${hasEmote ? playerData.emote : ''}|${hasDrink}`;

  if (el.dataset.key !== key) {
    el.dataset.key = key;
    el.innerHTML = '';
    if (hasEmote) { const em = document.createElement('div'); em.className = 'vc-emote-3d'; em.textContent = playerData.emote; el.appendChild(em); }
    if (hasMsg) { const bub = document.createElement('div'); bub.className = 'vc-chat-bubble-3d'; bub.textContent = playerData.message; el.appendChild(bub); }
    const mcTag = document.createElement('div');
    mcTag.className = 'vc-mc-badge' + (playerData.isVIP ? ' is-vip' : '');
    const prefix = document.createElement('span');
    prefix.className = 'vc-mc-rank';
    prefix.style.color = tagColor;
    prefix.textContent = `[${tagText}]`;
    const nameSpan = document.createElement('span');
    nameSpan.className = 'vc-mc-name';
    nameSpan.textContent = `${playerData.name || 'زبون'}${hasDrink ? ' ☕' : ''}`;
    mcTag.append(prefix, nameSpan);
    el.appendChild(mcTag);
  }
}

function drawMinimap() {
  if (!settings.showMinimap) return;
  const w = minimapCanvas.width;
  const h = minimapCanvas.height;
  minimapCtx.clearRect(0, 0, w, h);
  minimapCtx.fillStyle = '#120b08';
  minimapCtx.fillRect(0, 0, w, h);
  const toMap = (x, z) => [((x + 36) / 72) * w, ((z + 36) / 72) * h];

  ROOM_ZONES.forEach((r) => {
    const [mx, my] = toMap(r.x, r.z);
    minimapCtx.fillStyle = r.color + '38';
    minimapCtx.beginPath(); minimapCtx.arc(mx, my, (r.radius / 72) * w, 0, Math.PI * 2); minimapCtx.fill();
  });
  world.portals.forEach((p) => {
    const [px, py] = toMap(p.x, p.z);
    minimapCtx.fillStyle = '#f4c47c';
    minimapCtx.fillRect(px - 2, py - 2, 4, 4);
  });
  remoteMeshes.forEach(({ mesh }) => {
    const [px, py] = toMap(mesh.position.x, mesh.position.z);
    minimapCtx.fillStyle = '#38bdf8';
    minimapCtx.beginPath(); minimapCtx.arc(px, py, 3, 0, Math.PI * 2); minimapCtx.fill();
  });
  const [mx, my] = toMap(me.x, me.z);
  minimapCtx.fillStyle = '#2ecc71';
  minimapCtx.beginPath(); minimapCtx.arc(mx, my, 4.5, 0, Math.PI * 2); minimapCtx.fill();
  minimapCtx.strokeStyle = '#fff'; minimapCtx.lineWidth = 1.5; minimapCtx.stroke();
}

/* ==========================================================================
   10. MAIN 60 FPS GAME LOOP
   ========================================================================== */
world.setQuality(settings.quality);
world.camera.fov = settings.fov;
world.camera.updateProjectionMatrix();
$('minimapWrap').classList.toggle('hidden', !settings.showMinimap);
fpsBadge.classList.toggle('show', settings.showFps);
beansCountEl.textContent = me.beans;
const initRank = getRankForBeans(me.beans);
rankBadgeEl.textContent = `${initRank.icon} ${initRank.title}`;
const miniGames = new VirtualCafeMiniGames({
  me,
  addBeans,
  showToast,
  playSfx: (t) => audio.playSfx(t),
  triggerWinCelebration: (announceText) => {
    triggerFireworks();
    if (announceText) {
      me.message = announceText;
      me.msgTimeout = Date.now() + 6000;
      syncMeToServer(true);
      push(ref(rtdb, 'tv_rooms/virtual_cafe_3d_chat'), {
        uid: me.id, name: me.name, text: announceText, ts: Date.now()
      }).catch(() => {});
    }
  }
});

renderHubContent();
bindUIEvents();

let fpsFrames = 0;
let fpsLast = performance.now();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(world.clock.getDelta(), 0.05);
  const elapsed = world.clock.elapsedTime;

  fpsFrames++;
  const nowPerf = performance.now();
  if (nowPerf - fpsLast >= 1000) {
    if (settings.showFps) fpsBadge.textContent = `${fpsFrames} FPS`;
    fpsFrames = 0; fpsLast = nowPerf;
  }

  let inX = 0, inZ = 0;
  if (keys.KeyW || keys.ArrowUp) inZ -= 1;
  if (keys.KeyS || keys.ArrowDown) inZ += 1;
  if (keys.KeyA || keys.ArrowLeft) inX -= 1;
  if (keys.KeyD || keys.ArrowRight) inX += 1;
  if (joy.active) { inX += joy.dx; inZ += joy.dy; }

  let isMoving = false;
  const boostMult = Date.now() < me.boostUntil ? 1.45 : 1.0;
  const speed = ((keys.ShiftLeft || keys.ShiftRight) ? 11.5 : 7.4) * boostMult;

  if (Math.hypot(inX, inZ) > 0.08) {
    me.sitting = false; walkTarget = null; world.hideWalkTarget();
    const len = Math.hypot(inX, inZ);
    inX /= len; inZ /= len;
    const sin = Math.sin(camYaw), cos = Math.cos(camYaw);
    const moveX = inX * cos + inZ * sin;
    const moveZ = -inX * sin + inZ * cos;
    me.x = Math.max(-34, Math.min(34, me.x + moveX * speed * dt));
    me.z = Math.max(-34, Math.min(34, me.z + moveZ * speed * dt));
    me.rotY = Math.atan2(moveX, moveZ);
    isMoving = true;
  } else if (walkTarget) {
    const dx = walkTarget.x - me.x, dz = walkTarget.z - me.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.4) {
      const step = Math.min(dist, speed * dt);
      me.x += (dx / dist) * step; me.z += (dz / dist) * step;
      me.rotY = Math.atan2(dx, dz);
      isMoving = true;
    } else {
      walkTarget = null; world.hideWalkTarget();
    }
  }

  if (!me.sitting && (!isGrounded || me.y > 0)) {
    velY -= 18.5 * dt;
    me.y += velY * dt;
    if (me.y <= 0) { me.y = 0; velY = 0; isGrounded = true; }
  }

  myAvatar.position.set(me.x, me.y, me.z);
  myAvatar.rotation.y = me.rotY;
  world.animateAvatar(myAvatar, elapsed, isMoving, me.anim, me.sitting);
  if (isMoving) syncMeToServer(false);

  // Build Mode 3D Ghost Preview
  if (buildState.active && !buildState.deleteMode) {
    const gp = getPlacementCoords();
    world.updateBuildGhost(buildState.itemType, buildState.color, gp.x, gp.z, buildState.rotation);
  }

  // Current Room detection
  let currentRoom = '✨ ممر القهوة الفاخر';
  for (const r of ROOM_ZONES) {
    if (Math.hypot(me.x - r.x, me.z - r.z) <= r.radius) { currentRoom = `${r.icon} ${r.name}`; break; }
  }
  if (me.room !== currentRoom) { me.room = currentRoom; roomBadge.textContent = currentRoom; }

  // Golden Coffee Bean Collectibles
  for (const c of world.collectibles) {
    if (c.active && Math.hypot(me.x - c.x, me.z - c.z) < 1.35) {
      c.active = false; c.mesh.visible = false; c.respawnAt = Date.now() + 25000;
      addBeans(10);
      audio.playSfx('coin');
      showToast('+10 حبات بن ذهبية! ☕✨');
    }
  }

  // Proximity Prompt (Game Stations -> Portals -> Seats)
  activeInteract = null;
  if (!buildState.active) {
    for (const gs of world.gameStations) {
      if (Math.hypot(me.x - gs.x, me.z - gs.z) < gs.radius) { activeInteract = { type: 'game', data: gs }; break; }
    }
    if (!activeInteract) {
      for (const p of world.portals) {
        if (Math.hypot(me.x - p.x, me.z - p.z) < 2.6) { activeInteract = { type: 'portal', data: p }; break; }
      }
    }
    if (!activeInteract) {
      for (const s of world.seats) {
        if (Math.hypot(me.x - s.x, me.z - s.z) < 1.6) { activeInteract = { type: 'seat', data: s }; break; }
      }
    }
  }

  if (activeInteract) {
    interactPrompt.classList.add('visible');
    if (activeInteract.type === 'game') {
      interactTitle.textContent = `${activeInteract.data.icon} ${activeInteract.data.label}`;
      interactSub.textContent = activeInteract.data.sub;
      interactBtn.innerHTML = '<i class="fa-solid fa-gamepad"></i> العب الآن (E)';
    } else if (activeInteract.type === 'portal') {
      interactTitle.textContent = `${activeInteract.data.icon} ${activeInteract.data.label}`;
      interactSub.textContent = activeInteract.data.sub;
      interactBtn.innerHTML = '<i class="fa-solid fa-door-open"></i> دخول الآن (E)';
    } else {
      interactTitle.textContent = `🪑 ${activeInteract.data.label}`;
      interactSub.textContent = me.sitting ? 'اضغط للقيام من الكرسي' : 'اضغط للجلوس والاسترخاء';
      interactBtn.innerHTML = me.sitting ? '<i class="fa-solid fa-person-walking"></i> قيام (E)' : '<i class="fa-solid fa-chair"></i> جلوس (E)';
    }
  } else {
    interactPrompt.classList.remove('visible');
  }

  // Smooth remote player interpolation
  remoteMeshes.forEach((entry, uid) => {
    const p = entry.data;
    const prevX = entry.mesh.position.x, prevZ = entry.mesh.position.z;
    entry.mesh.position.x += ((p.x || 0) - entry.mesh.position.x) * Math.min(1, dt * 10);
    entry.mesh.position.y += ((p.y || 0) - entry.mesh.position.y) * Math.min(1, dt * 10);
    entry.mesh.position.z += ((p.z || 0) - entry.mesh.position.z) * Math.min(1, dt * 10);
    entry.mesh.rotation.y = p.rotY || 0;
    const moving = Math.hypot(entry.mesh.position.x - prevX, entry.mesh.position.z - prevZ) > 0.01;
    world.animateAvatar(entry.mesh, elapsed, moving, p.anim || 'idle', Boolean(p.sitting));
    if (settings.showNameplates) updateProjectedLabel(uid, entry.mesh.position, p);
  });

  if (settings.showNameplates) updateProjectedLabel(me.id, myAvatar.position, me);

  // Camera Modes (Roblox-style: scrolling all the way in enters 1st-person automatically!)
  const autoFirstPerson = settings.cameraMode === 'first' || (settings.cameraMode === 'third' && settings.camDist <= 1.85);
  if (settings.cameraMode === 'tour') {
    myAvatar.visible = true;
    const angle = elapsed * 0.22;
    world.camera.position.lerp(new THREE.Vector3(Math.cos(angle) * 26, 13 + Math.sin(angle * 2) * 3, Math.sin(angle) * 26), Math.min(1, dt * 3));
    world.camera.lookAt(0, 2, 0);
  } else if (autoFirstPerson) {
    myAvatar.visible = false;
    world.camera.position.set(me.x, me.y + 1.65, me.z);
    world.camera.lookAt(me.x - Math.sin(camYaw) * 5, me.y + 1.5 - (camPitch - 0.4) * 3, me.z - Math.cos(camYaw) * 5);
  } else {
    myAvatar.visible = true;
    if (settings.cameraMode === 'orbit') camYaw += dt * 0.25;
    const dist = settings.cameraMode === 'iso' ? 16 : settings.camDist;
    const pitch = settings.cameraMode === 'iso' ? 0.78 : camPitch;
    const cx = me.x + Math.sin(camYaw) * Math.cos(pitch) * dist;
    const cy = me.y + 1.6 + Math.sin(pitch) * dist;
    const cz = me.z + Math.cos(camYaw) * Math.cos(pitch) * dist;
    world.camera.position.lerp(new THREE.Vector3(cx, Math.max(1.2, cy), cz), Math.min(1, dt * 11));
    world.camera.lookAt(me.x, me.y + 1.4, me.z);
  }

  world.update(dt, elapsed);
  world.render();
  drawMinimap();
}

animate();
