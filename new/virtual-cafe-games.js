/* ==========================================================================
   القهوة 3D — In-Cafe Mini-Games Engine
   1. 🎱 Billiards / Pool (Solo, 1v1, Teams 2v2 — Real-Time Firebase Sync + Friend Invites)
   2. ☕ Barista Speed Rush (Order matching + combo multiplier)
   3. 🎲 Lucky Dice Duel (vs Sayed or high-roller streak)
   4. 🎯 Cafe Darts (Precision timing bullseye challenge)
   ========================================================================== */

import {
  rtdb, ref, set, push, onValue, update, remove, getUserFriends, sendGameInvite
} from './auth-service.js';

const TABLE_W = 760;
const TABLE_H = 400;
const RAIL = 34;
const BALL_R = 11.5;
const POCKET_R = 22;

const POCKETS = [
  { x: RAIL + 6, y: RAIL + 6 },
  { x: TABLE_W / 2, y: RAIL + 2 },
  { x: TABLE_W - RAIL - 6, y: RAIL + 6 },
  { x: RAIL + 6, y: TABLE_H - RAIL - 6 },
  { x: TABLE_W / 2, y: TABLE_H - RAIL - 2 },
  { x: TABLE_W - RAIL - 6, y: TABLE_H - RAIL - 6 }
];

const BALL_COLORS = [
  '#ffffff', // 0: Cue
  '#facc15', '#2563eb', '#dc2626', '#7e22ce', '#f97316', '#16a34a', '#991b1b', // 1-7 Solids
  '#111827', // 8: Black 8-ball
  '#fde047', '#60a5fa', '#f87171', '#c084fc', '#fb923c', '#4ade80', '#b91c1c'  // 9-15 Stripes
];

function createInitialRack() {
  const balls = [{ id: 0, x: 195, y: TABLE_H / 2, vx: 0, vy: 0, pocketed: false, stripe: false }];
  const startX = 525;
  const startY = TABLE_H / 2;
  const order = [1, 9, 2, 10, 8, 3, 11, 4, 12, 5, 13, 6, 14, 7, 15];
  let idx = 0;
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col <= row; col++) {
      const id = order[idx++];
      balls.push({
        id,
        x: startX + row * (BALL_R * 1.82),
        y: startY + (col - row / 2) * (BALL_R * 2.12),
        vx: 0,
        vy: 0,
        pocketed: false,
        stripe: id >= 9
      });
    }
  }
  return balls;
}

export class VirtualCafeMiniGames {
  constructor({ me, addBeans, showToast, playSfx, triggerWinCelebration }) {
    this.me = me;
    this.addBeans = addBeans;
    this.showToast = showToast;
    this.playSfx = playSfx;
    this.triggerWinCelebration = triggerWinCelebration;

    this.dialog = document.getElementById('miniGamesDialog');
    this.poolCanvas = document.getElementById('poolCanvas');
    this.poolCtx = this.poolCanvas.getContext('2d');

    // Billiards state
    this.mode = 'solo'; // solo | 1v1 | 2v2
    this.roomId = null;
    this.roomUnsub = null;
    this.roomData = null;
    this.balls = createInitialRack();
    this.isSimulating = false;
    this.aiming = false;
    this.aimAngle = 0;
    this.aimPower = 0;
    this.pointerStart = null;
    this.soloScore = 0;
    this.turnTeam = 'A'; // A (Red) | B (Blue)
    this.scores = { A: 0, B: 0 };
    this.shotOwner = null;
    this.pocketedThisTurn = [];

    // Barista Rush state
    this.barista = { active: false, score: 0, streak: 0, timeLeft: 30, target: null, timer: null };
    // Darts state
    this.darts = { score: 0, throwsLeft: 5, x: 0.5, y: 0.5, vx: 0.72, vy: 0.53, running: false };

    this._bindUI();
    this._bindPoolInput();
    this._listenOpenPoolRooms();
    this._listenLeaderboard();
    this._loop();
  }

  open(gameTab = 'pool') {
    document.querySelectorAll('.vc-mg-tab').forEach((b) => b.classList.toggle('active', b.dataset.mg === gameTab));
    document.querySelectorAll('.vc-mg-panel').forEach((p) => p.classList.toggle('active', p.id === `mg-${gameTab}`));
    if (!this.dialog.open) this.dialog.showModal();
    if (gameTab === 'pool') this._loadFriendsForInvite();
    if (gameTab === 'darts') this._startDartsLoop();
  }

  /* ==========================================================================
     UI BINDINGS
     ========================================================================== */
  _bindUI() {
    document.querySelectorAll('.vc-mg-tab').forEach((btn) => {
      btn.addEventListener('click', () => this.open(btn.dataset.mg));
    });

    // Billiards mode & room buttons
    document.getElementById('poolSoloBtn').addEventListener('click', () => this.startSoloPool());
    document.getElementById('poolCreate1v1Btn').addEventListener('click', () => this.createOnlinePoolRoom('1v1'));
    document.getElementById('poolCreate2v2Btn').addEventListener('click', () => this.createOnlinePoolRoom('2v2'));
    document.getElementById('poolLeaveRoomBtn').addEventListener('click', () => this.leaveOnlinePoolRoom());
    document.getElementById('poolResetBtn').addEventListener('click', () => this.resetPoolRack());

    // Barista Rush
    document.getElementById('baristaStartBtn').addEventListener('click', () => this.startBaristaRush());

    // Lucky Dice
    document.getElementById('diceRollBtn').addEventListener('click', () => this.rollDiceDuel());

    // Darts
    document.getElementById('dartsThrowBtn').addEventListener('click', () => this.throwDart());
    document.getElementById('dartsResetBtn').addEventListener('click', () => this.resetDarts());

    // Native <dialog closedby="any"> Safari fallback
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      const outside = (e, d) => {
        const r = d.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      let downOut = false;
      this.dialog.addEventListener('pointerdown', (e) => { downOut = outside(e, this.dialog); });
      this.dialog.addEventListener('pointerup', (e) => { if (downOut && outside(e, this.dialog)) this.dialog.close(); });
    }
  }

  /* ==========================================================================
     1. 🎱 BILLIARDS / POOL (SOLO, 1v1 & TEAMS 2v2 OVER FIREBASE)
     ========================================================================== */
  startSoloPool() {
    this.leaveOnlinePoolRoom(true);
    this.mode = 'solo';
    this.balls = createInitialRack();
    this.soloScore = 0;
    this.scores = { A: 0, B: 0 };
    this.turnTeam = 'A';
    this._updatePoolHud();
    this.showToast('🎱 وضع التدريب الفردي — اسحب للخلف واضرب الكرة البيضاء!');
  }

  async createOnlinePoolRoom(mode = '1v1') {
    this.leaveOnlinePoolRoom(true);
    this.mode = mode;
    const roomRef = push(ref(rtdb, 'tv_rooms/virtual_cafe_pool_rooms'));
    const id = roomRef.key;
    const initial = {
      id,
      mode,
      hostId: this.me.id,
      hostName: this.me.name,
      status: 'open',
      turnTeam: 'A',
      turnIndex: 0,
      scores: { A: 0, B: 0 },
      teamA: [{ uid: this.me.id, name: this.me.name }],
      teamB: [],
      balls: createInitialRack(),
      lastShot: null,
      winner: null,
      updatedAt: Date.now()
    };
    await set(roomRef, initial).catch(() => {});
    this.joinOnlinePoolRoom(id);
    this.showToast(mode === '2v2' ? '🎱 تم إنشاء غرفة بلياردو فريق ضد فريق (2v2)!' : '🎱 تم إنشاء غرفة بلياردو (1 ضد 1)!');
  }

  joinOnlinePoolRoom(roomId, preferredTeam = null) {
    this.leaveOnlinePoolRoom(true);
    this.roomId = roomId;
    const rRef = ref(rtdb, `tv_rooms/virtual_cafe_pool_rooms/${roomId}`);
    let joined = false;

    this.roomUnsub = onValue(rRef, (snap) => {
      const data = snap.val();
      if (!data) {
        this.roomId = null;
        this.roomData = null;
        this._updatePoolHud();
        return;
      }

      this.roomData = data;
      this.mode = data.mode || '1v1';
      this.turnTeam = data.turnTeam || 'A';
      this.scores = data.scores || { A: 0, B: 0 };

      // Auto-assign player to a team slot on first join
      if (!joined) {
        joined = true;
        const teamA = Array.isArray(data.teamA) ? [...data.teamA] : [];
        const teamB = Array.isArray(data.teamB) ? [...data.teamB] : [];
        const alreadyIn = [...teamA, ...teamB].some((p) => p.uid === this.me.id);
        const maxPerTeam = this.mode === '2v2' ? 2 : 1;
        if (!alreadyIn) {
          if (preferredTeam === 'A' && teamA.length < maxPerTeam) {
            teamA.push({ uid: this.me.id, name: this.me.name });
          } else if (teamB.length < maxPerTeam) {
            teamB.push({ uid: this.me.id, name: this.me.name });
          } else if (teamA.length < maxPerTeam) {
            teamA.push({ uid: this.me.id, name: this.me.name });
          }
          update(rRef, { teamA, teamB, updatedAt: Date.now() }).catch(() => {});
        }
      }

      // Sync balls if not currently simulating locally, or trigger remote shot!
      if (data.lastShot && data.lastShot.id !== this._lastAppliedShotId && data.lastShot.by !== this.me.id) {
        this._lastAppliedShotId = data.lastShot.id;
        if (Array.isArray(data.balls)) {
          this.balls = data.balls.map((b) => ({ ...b }));
        }
        const cue = this.balls[0];
        if (cue) {
          cue.vx = data.lastShot.vx;
          cue.vy = data.lastShot.vy;
          this.isSimulating = true;
          this.shotOwner = data.lastShot.by;
          this.pocketedThisTurn = [];
          this.playSfx('place');
        }
      } else if (!this.isSimulating && Array.isArray(data.balls)) {
        this.balls = data.balls.map((b) => ({ ...b }));
      }

      this._updatePoolHud();
    });
  }

  leaveOnlinePoolRoom(silent = false) {
    if (this.roomUnsub) {
      this.roomUnsub();
      this.roomUnsub = null;
    }
    if (this.roomId && this.roomData && this.roomData.hostId === this.me.id) {
      remove(ref(rtdb, `tv_rooms/virtual_cafe_pool_rooms/${this.roomId}`)).catch(() => {});
    }
    this.roomId = null;
    this.roomData = null;
    this.mode = 'solo';
    if (!silent) {
      this._updatePoolHud();
      this.showToast('خرجت من غرفة البلياردو');
    }
  }

  resetPoolRack() {
    this.balls = createInitialRack();
    this.isSimulating = false;
    this.scores = { A: 0, B: 0 };
    this.soloScore = 0;
    this.turnTeam = 'A';
    if (this.roomId) {
      update(ref(rtdb, `tv_rooms/virtual_cafe_pool_rooms/${this.roomId}`), {
        balls: this.balls,
        scores: this.scores,
        turnTeam: 'A',
        winner: null,
        updatedAt: Date.now()
      }).catch(() => {});
    }
    this._updatePoolHud();
  }

  _myPoolTeam() {
    if (!this.roomData) return 'A';
    const inA = (this.roomData.teamA || []).some((p) => p.uid === this.me.id);
    if (inA) return 'A';
    const inB = (this.roomData.teamB || []).some((p) => p.uid === this.me.id);
    if (inB) return 'B';
    return null; // spectator
  }

  _canIShoot() {
    if (this.isSimulating) return false;
    if (!this.roomId) return true; // solo
    const myTeam = this._myPoolTeam();
    if (!myTeam) return false;
    return myTeam === this.turnTeam;
  }

  _bindPoolInput() {
    const getPos = (e) => {
      const rect = this.poolCanvas.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / rect.width) * TABLE_W,
        y: ((e.clientY - rect.top) / rect.height) * TABLE_H
      };
    };

    this.poolCanvas.addEventListener('pointerdown', (e) => {
      if (!this._canIShoot()) {
        if (this.roomId && !this.isSimulating) this.showToast('انتظر دور فريقك! 🎱');
        return;
      }
      this.aiming = true;
      this.poolCanvas.setPointerCapture(e.pointerId);
      const pt = getPos(e);
      this.pointerStart = pt;
      const cue = this.balls[0];
      this.aimAngle = Math.atan2(cue.y - pt.y, cue.x - pt.x);
      this.aimPower = Math.min(18, Math.hypot(cue.x - pt.x, cue.y - pt.y) * 0.14);
    });

    this.poolCanvas.addEventListener('pointermove', (e) => {
      if (!this.aiming) return;
      const pt = getPos(e);
      const cue = this.balls[0];
      this.aimAngle = Math.atan2(cue.y - pt.y, cue.x - pt.x);
      this.aimPower = Math.min(19, Math.max(1.5, Math.hypot(cue.x - pt.x, cue.y - pt.y) * 0.15));
    });

    const releaseShot = () => {
      if (!this.aiming) return;
      this.aiming = false;
      if (this.aimPower < 1.8) return;
      const cue = this.balls[0];
      const vx = Math.cos(this.aimAngle) * this.aimPower;
      const vy = Math.sin(this.aimAngle) * this.aimPower;
      cue.vx = vx;
      cue.vy = vy;
      this.isSimulating = true;
      this.shotOwner = this.me.id;
      this.pocketedThisTurn = [];
      this.playSfx('place');

      if (this.roomId) {
        const shotId = `${this.me.id}_${Date.now()}`;
        this._lastAppliedShotId = shotId;
        update(ref(rtdb, `tv_rooms/virtual_cafe_pool_rooms/${this.roomId}`), {
          balls: this.balls.map((b) => ({ ...b, vx: 0, vy: 0 })),
          lastShot: { id: shotId, by: this.me.id, vx, vy, ts: Date.now() },
          updatedAt: Date.now()
        }).catch(() => {});
      }
    };

    this.poolCanvas.addEventListener('pointerup', releaseShot);
    this.poolCanvas.addEventListener('pointercancel', () => { this.aiming = false; });
  }

  _stepPoolPhysics() {
    if (!this.isSimulating) return;
    let moving = false;

    for (const b of this.balls) {
      if (b.pocketed) continue;
      b.x += b.vx;
      b.y += b.vy;
      b.vx *= 0.985;
      b.vy *= 0.985;
      if (Math.hypot(b.vx, b.vy) < 0.08) {
        b.vx = 0;
        b.vy = 0;
      } else {
        moving = true;
      }

      // Cushion bounce
      if (b.x - BALL_R < RAIL) { b.x = RAIL + BALL_R; b.vx = -b.vx * 0.85; }
      if (b.x + BALL_R > TABLE_W - RAIL) { b.x = TABLE_W - RAIL - BALL_R; b.vx = -b.vx * 0.85; }
      if (b.y - BALL_R < RAIL) { b.y = RAIL + BALL_R; b.vy = -b.vy * 0.85; }
      if (b.y + BALL_R > TABLE_H - RAIL) { b.y = TABLE_H - RAIL - BALL_R; b.vy = -b.vy * 0.85; }

      // Pocket detection
      for (const p of POCKETS) {
        if (Math.hypot(b.x - p.x, b.y - p.y) < POCKET_R) {
          if (b.id === 0) {
            // Scratch: reset cue ball
            b.x = 195;
            b.y = TABLE_H / 2;
            b.vx = 0;
            b.vy = 0;
            this.pocketedThisTurn.push(0);
            this.playSfx('delete');
          } else {
            b.pocketed = true;
            b.vx = 0;
            b.vy = 0;
            this.pocketedThisTurn.push(b.id);
            this.playSfx('coin');
          }
          break;
        }
      }
    }

    // Ball-to-ball elastic collisions
    for (let i = 0; i < this.balls.length; i++) {
      const a = this.balls[i];
      if (a.pocketed) continue;
      for (let j = i + 1; j < this.balls.length; j++) {
        const b = this.balls[j];
        if (b.pocketed) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 0 && dist < BALL_R * 2) {
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = (BALL_R * 2 - dist) * 0.5;
          a.x -= nx * overlap;
          a.y -= ny * overlap;
          b.x += nx * overlap;
          b.y += ny * overlap;

          const dvx = a.vx - b.vx;
          const dvy = a.vy - b.vy;
          const relVel = dvx * nx + dvy * ny;
          if (relVel > 0) {
            const impulse = relVel * 0.96;
            a.vx -= impulse * nx;
            a.vy -= impulse * ny;
            b.vx += impulse * nx;
            b.vy += impulse * ny;
          }
        }
      }
    }

    // Turn finished!
    if (!moving) {
      this.isSimulating = false;
      this._resolvePoolTurn();
    }
  }

  _resolvePoolTurn() {
    const scratched = this.pocketedThisTurn.includes(0);
    const scoredBalls = this.pocketedThisTurn.filter((id) => id !== 0);
    const eightBallIn = scoredBalls.includes(8);

    if (!this.roomId) {
      // Solo practice
      if (scoredBalls.length > 0) {
        this.soloScore += scoredBalls.length * 10;
        this.addBeans(scoredBalls.length * 5);
        this.showToast(`🎱 ضربة رائعة! +${scoredBalls.length * 5} بن ذهبي`);
      }
      if (eightBallIn || this.balls.filter((b) => b.id !== 0 && !b.pocketed).length === 0) {
        this.triggerWinCelebration('🎱 خلّصت طاولة البلياردو!');
        this.resetPoolRack();
      }
      this._updatePoolHud();
      return;
    }

    // Online 1v1 or 2v2: only the shooter writes the settled state
    if (this.shotOwner === this.me.id) {
      const nextScores = { ...this.scores };
      let nextTurn = this.turnTeam;
      let winner = null;

      if (scoredBalls.length > 0 && !scratched) {
        nextScores[this.turnTeam] = (nextScores[this.turnTeam] || 0) + scoredBalls.length;
        this.addBeans(scoredBalls.length * 8);
      } else {
        nextTurn = this.turnTeam === 'A' ? 'B' : 'A';
      }

      if (eightBallIn) {
        winner = nextScores[this.turnTeam] >= 3 && !scratched ? this.turnTeam : (this.turnTeam === 'A' ? 'B' : 'A');
        if (winner === this._myPoolTeam()) {
          this.addBeans(40);
          this.triggerWinCelebration(`🎱 فاز فريق ${winner === 'A' ? 'الأحمر 🔴' : 'الأزرق 🔵'} في البلياردو! (+40 بن)`);
        }
      }

      update(ref(rtdb, `tv_rooms/virtual_cafe_pool_rooms/${this.roomId}`), {
        balls: this.balls.map((b) => ({ ...b, vx: 0, vy: 0 })),
        scores: nextScores,
        turnTeam: nextTurn,
        winner,
        updatedAt: Date.now()
      }).catch(() => {});
    }
  }

  _drawPoolTable() {
    const ctx = this.poolCtx;
    if (!ctx) return;

    // Outer luxury wood frame
    ctx.fillStyle = '#3b2112';
    ctx.fillRect(0, 0, TABLE_W, TABLE_H);
    ctx.strokeStyle = '#d4a373';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, TABLE_W - 8, TABLE_H - 8);

    // Rich emerald felt gradient
    const grad = ctx.createRadialGradient(TABLE_W / 2, TABLE_H / 2, 40, TABLE_W / 2, TABLE_H / 2, 420);
    grad.addColorStop(0, '#0d7a58');
    grad.addColorStop(1, '#064e3b');
    ctx.fillStyle = grad;
    ctx.fillRect(RAIL, RAIL, TABLE_W - RAIL * 2, TABLE_H - RAIL * 2);

    // Baulk line & center spot
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(195, RAIL);
    ctx.lineTo(195, TABLE_H - RAIL);
    ctx.stroke();

    // 6 Pockets
    POCKETS.forEach((p) => {
      ctx.fillStyle = '#070402';
      ctx.beginPath();
      ctx.arc(p.x, p.y, POCKET_R, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#c89b3c';
      ctx.lineWidth = 3;
      ctx.stroke();
    });

    // Aiming line & 3D-style cue stick
    const cue = this.balls[0];
    if (this.aiming && cue && !cue.pocketed) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.setLineDash([7, 7]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cue.x, cue.y);
      ctx.lineTo(cue.x + Math.cos(this.aimAngle) * 260, cue.y + Math.sin(this.aimAngle) * 260);
      ctx.stroke();
      ctx.setLineDash([]);

      // Cue stick pulling back proportionally to power
      const pull = 18 + this.aimPower * 4.5;
      const sx = cue.x - Math.cos(this.aimAngle) * pull;
      const sy = cue.y - Math.sin(this.aimAngle) * pull;
      const ex = cue.x - Math.cos(this.aimAngle) * (pull + 150);
      const ey = cue.y - Math.sin(this.aimAngle) * (pull + 150);
      ctx.strokeStyle = '#e7c288';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.restore();
    }

    // Draw balls with glossy highlight
    for (const b of this.balls) {
      if (b.pocketed) continue;
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.beginPath();
      ctx.arc(b.x + 3, b.y + 4, BALL_R, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = BALL_COLORS[b.id] || '#fff';
      ctx.beginPath();
      ctx.arc(b.x, b.y, BALL_R, 0, Math.PI * 2);
      ctx.fill();

      if (b.stripe) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(b.x, b.y, BALL_R - 2, -0.6, 0.6);
        ctx.stroke();
      }

      if (b.id > 0) {
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(b.x, b.y, 4.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#111';
        ctx.font = 'bold 7px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(b.id), b.x, b.y + 0.5);
      }

      // Specular shine
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.arc(b.x - 3.5, b.y - 3.5, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _updatePoolHud() {
    const statusEl = document.getElementById('poolStatusBanner');
    const teamsEl = document.getElementById('poolTeamsBar');
    const leaveBtn = document.getElementById('poolLeaveRoomBtn');

    if (!this.roomId || !this.roomData) {
      statusEl.textContent = `🎱 تدريب فردي | النقاط: ${this.soloScore} — اسحب بالماوس أو بإصبعك للتصويب والضرب`;
      teamsEl.innerHTML = '';
      leaveBtn.style.display = 'none';
      return;
    }

    leaveBtn.style.display = 'inline-flex';
    const d = this.roomData;
    const tA = (d.teamA || []).map((p) => p.name).join(' + ') || 'بانتظار لاعب';
    const tB = (d.teamB || []).map((p) => p.name).join(' + ') || 'بانتظار لاعب';
    const modeLabel = d.mode === '2v2' ? 'فريق ضد فريق (2v2)' : 'لاعب ضد لاعب (1v1)';

    if (d.winner) {
      statusEl.textContent = `🏆 انتهت المباراة! الفائز: فريق ${d.winner === 'A' ? 'الأحمر 🔴' : 'الأزرق 🔵'}`;
    } else {
      const turnLabel = d.turnTeam === 'A' ? '🔴 دور الفريق الأحمر' : '🔵 دور الفريق الأزرق';
      statusEl.textContent = `${modeLabel} • ${turnLabel}`;
    }

    teamsEl.innerHTML = `
      <div class="vc-team-pill red ${d.turnTeam === 'A' ? 'active' : ''}">🔴 الأحمر (${d.scores?.A || 0}): ${tA}</div>
      <div class="vc-team-pill blue ${d.turnTeam === 'B' ? 'active' : ''}">🔵 الأزرق (${d.scores?.B || 0}): ${tB}</div>
    `;
  }

  _listenOpenPoolRooms() {
    const listEl = document.getElementById('poolOpenRoomsList');
    onValue(ref(rtdb, 'tv_rooms/virtual_cafe_pool_rooms'), (snap) => {
      const rooms = Object.values(snap.val() || {}).filter((r) => Date.now() - (r.updatedAt || 0) < 1800000);
      listEl.innerHTML = '';
      if (rooms.length === 0) {
        listEl.innerHTML = '<div class="vc-card-desc">لا توجد غرف بلياردو مفتوحة حالياً — أنشئ غرفة 1v1 أو 2v2 وادعُ أصحابك!</div>';
        return;
      }
      rooms.forEach((r) => {
        const count = (r.teamA?.length || 0) + (r.teamB?.length || 0);
        const cap = r.mode === '2v2' ? 4 : 2;
        const row = document.createElement('div');
        row.className = 'vc-player-row';
        row.innerHTML = `
          <div>
            <div class="vc-card-title">🎱 ${r.mode === '2v2' ? 'فريق ضد فريق (2v2)' : '1 ضد 1'} — مضيف: ${r.hostName}</div>
            <div class="vc-card-desc">اللاعبون: ${count} / ${cap}</div>
          </div>
          <div class="vc-card-actions" style="margin:0">
            <button type="button" class="vc-mini-btn primary" data-join>انضم الآن</button>
          </div>`;
        row.querySelector('[data-join]').addEventListener('click', () => this.joinOnlinePoolRoom(r.id));
        listEl.appendChild(row);
      });
    });
  }

  async _loadFriendsForInvite() {
    const el = document.getElementById('poolFriendsInviteList');
    if (!el || !this.me.id) return;
    try {
      const friends = await getUserFriends(this.me.id);
      el.innerHTML = '';
      if (!friends || friends.length === 0) {
        el.innerHTML = '<div class="vc-card-desc">أضف أصدقاء من صفحة "شلة الصحاب" لتدعوهم مباشرة لطاولة البلياردو!</div>';
        return;
      }
      friends.slice(0, 8).forEach((f) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'vc-build-pill';
        btn.innerHTML = `<span>📩</span><span>ادعُ ${f.fullName || f.name || 'صديق'}</span>`;
        btn.addEventListener('click', async () => {
          if (!this.roomId) await this.createOnlinePoolRoom('1v1');
          await sendGameInvite?.(f.id || f.uid, 'billiards_3d', this.roomId).catch(() => {});
          this.showToast(`تم إرسال دعوة بلياردو إلى ${f.fullName || 'صديقك'}! 🎱`);
        });
        el.appendChild(btn);
      });
    } catch {
      el.innerHTML = '';
    }
  }

  /* ==========================================================================
     2. ☕ BARISTA SPEED RUSH MINI-GAME
     ========================================================================== */
  startBaristaRush() {
    const items = [
      { id: 'esp', name: 'إسبريسو', icon: '⚡' },
      { id: 'tea', name: 'شاي مظبوط', icon: '☕' },
      { id: 'lat', name: 'لاتيه', icon: '🥛' },
      { id: 'moc', name: 'موكا', icon: '🍫' },
      { id: 'ice', name: 'أيس كوفي', icon: '🧊' },
      { id: 'cro', name: 'كرواسون', icon: '🥐' }
    ];
    this.barista = { active: true, score: 0, streak: 0, timeLeft: 25, target: null, timer: null };
    const orderEl = document.getElementById('baristaOrderText');
    const scoreEl = document.getElementById('baristaScoreText');
    const gridEl = document.getElementById('baristaButtonsGrid');

    const pickNext = () => {
      this.barista.target = items[Math.floor(Math.random() * items.length)];
      orderEl.textContent = `الزبون يطلب: ${this.barista.target.icon} ${this.barista.target.name}`;
      scoreEl.textContent = `النقاط: ${this.barista.score} | الوقت: ${this.barista.timeLeft}ث | كومبو x${this.barista.streak + 1}`;
    };

    gridEl.innerHTML = '';
    items.forEach((it) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'vc-card';
      b.innerHTML = `<div class="vc-card-head"><span>${it.icon}</span></div><div class="vc-card-title">${it.name}</div>`;
      b.addEventListener('click', () => {
        if (!this.barista.active) return;
        if (it.id === this.barista.target.id) {
          this.barista.streak++;
          this.barista.score += 10 + this.barista.streak * 2;
          this.playSfx('coin');
          pickNext();
        } else {
          this.barista.streak = 0;
          this.playSfx('delete');
          scoreEl.textContent = `غلط! النقاط: ${this.barista.score} | الوقت: ${this.barista.timeLeft}ث`;
        }
      });
      gridEl.appendChild(b);
    });

    pickNext();
    if (this.barista.timer) clearInterval(this.barista.timer);
    this.barista.timer = setInterval(() => {
      this.barista.timeLeft--;
      scoreEl.textContent = `النقاط: ${this.barista.score} | الوقت: ${this.barista.timeLeft}ث | كومبو x${this.barista.streak + 1}`;
      if (this.barista.timeLeft <= 0) {
        clearInterval(this.barista.timer);
        this.barista.active = false;
        const reward = Math.max(5, Math.floor(this.barista.score / 4));
        this.addBeans(reward);
        orderEl.textContent = `انتهى الوقت! حققت ${this.barista.score} نقطة وربحت +${reward} بن ذهبي ☕`;
        if (this.barista.score >= 120) this.triggerWinCelebration(`☕ بطل الباريستا حقق ${this.barista.score} نقطة!`);
      }
    }, 1000);
  }

  /* ==========================================================================
     3. 🎲 LUCKY DICE DUEL (VS SAYED)
     ========================================================================== */
  rollDiceDuel() {
    const faces = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
    const my1 = Math.floor(Math.random() * 6) + 1;
    const my2 = Math.floor(Math.random() * 6) + 1;
    const s1 = Math.floor(Math.random() * 6) + 1;
    const s2 = Math.floor(Math.random() * 6) + 1;
    const mySum = my1 + my2;
    const sSum = s1 + s2;

    document.getElementById('diceMyDisplay').textContent = `${faces[my1 - 1]} ${faces[my2 - 1]} (${mySum})`;
    document.getElementById('diceSayedDisplay').textContent = `${faces[s1 - 1]} ${faces[s2 - 1]} (${sSum})`;
    const resEl = document.getElementById('diceResultText');

    if (mySum > sSum) {
      this.addBeans(15);
      this.playSfx('coin');
      resEl.textContent = '🎉 كسبت سيد القهوجي! ربحت +15 حبة بن ذهبية!';
    } else if (mySum === sSum) {
      this.addBeans(5);
      this.playSfx('place');
      resEl.textContent = '🤝 تعادل! خدت +5 بن ترضية!';
    } else {
      this.playSfx('delete');
      resEl.textContent = '😅 سيد كسب الجولة دي! جرّب تاني!';
    }
  }

  /* ==========================================================================
     4. 🎯 CAFE DARTS CHALLENGE
     ========================================================================== */
  resetDarts() {
    this.darts = { score: 0, throwsLeft: 5, x: 0.5, y: 0.5, vx: 0.68, vy: 0.52, running: true };
    document.getElementById('dartsStatusText').textContent = 'النقاط: 0 | الأسهم المتبقية: 5';
  }

  _startDartsLoop() {
    if (!this.darts.running && this.darts.throwsLeft === 5) this.darts.running = true;
  }

  throwDart() {
    if (this.darts.throwsLeft <= 0) { this.resetDarts(); return; }
    const dist = Math.hypot(this.darts.x - 0.5, this.darts.y - 0.5);
    let pts = 0;
    if (dist < 0.08) pts = 50;
    else if (dist < 0.18) pts = 25;
    else if (dist < 0.3) pts = 10;
    else pts = 5;

    this.darts.score += pts;
    this.darts.throwsLeft--;
    this.playSfx(pts >= 25 ? 'coin' : 'place');
    document.getElementById('dartsStatusText').textContent = `أصبت +${pts}! | الإجمالي: ${this.darts.score} | المتبقي: ${this.darts.throwsLeft}`;

    if (this.darts.throwsLeft === 0) {
      const reward = Math.floor(this.darts.score / 5);
      this.addBeans(reward);
      this.showToast(`🎯 انتهت جولة الدارتس! ربحت +${reward} بن ذهبي!`);
      if (this.darts.score >= 150) this.triggerWinCelebration(`🎯 قناص القهوة حقق ${this.darts.score} في الدارتس!`);
    }
  }

  _drawDarts() {
    const c = document.getElementById('dartsCanvas');
    if (!c || !this.dialog.open) return;
    const ctx = c.getContext('2d');
    const w = c.width, h = c.height, cx = w / 2, cy = h / 2;

    if (this.darts.throwsLeft > 0) {
      this.darts.x += this.darts.vx * 0.016;
      this.darts.y += this.darts.vy * 0.016;
      if (this.darts.x < 0.12 || this.darts.x > 0.88) this.darts.vx *= -1;
      if (this.darts.y < 0.12 || this.darts.y > 0.88) this.darts.vy *= -1;
    }

    ctx.fillStyle = '#120b08';
    ctx.fillRect(0, 0, w, h);

    // Classic rings
    [[110, '#1e293b'], [82, '#e2e8f0'], [54, '#059669'], [26, '#dc2626'], [11, '#facc15']].forEach(([r, col]) => {
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    });

    // Moving reticle
    const rx = this.darts.x * w, ry = this.darts.y * h;
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(rx, ry, 14, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(rx - 20, ry); ctx.lineTo(rx + 20, ry); ctx.moveTo(rx, ry - 20); ctx.lineTo(rx, ry + 20); ctx.stroke();
  }

  /* ==========================================================================
     LIVE LEADERBOARD (Top Players by Golden Beans)
     ========================================================================== */
  _listenLeaderboard() {
    const el = document.getElementById('cafeLeaderboardList');
    if (!el) return;
    onValue(ref(rtdb, 'tv_rooms/virtual_cafe_3d_stats'), (snap) => {
      const entries = Object.entries(snap.val() || {})
        .map(([uid, val]) => ({ uid, name: val.name || 'زبون', beans: Number(val.beans || 0) }))
        .sort((a, b) => b.beans - a.beans)
        .slice(0, 8);
      el.innerHTML = '';
      if (entries.length === 0) {
        el.innerHTML = '<div class="vc-card-desc">العب الألعاب واجمع حبات البن الذهبية لتتصدر القائمة!</div>';
        return;
      }
      entries.forEach((p, i) => {
        const medal = ['🥇', '🥈', '🥉'][i] || `#${i + 1}`;
        const row = document.createElement('div');
        row.className = 'vc-player-row';
        row.innerHTML = `<div class="vc-card-title">${medal} ${p.name}</div><div class="vc-chip" style="padding:4px 10px;">☕ ${p.beans}</div>`;
        el.appendChild(row);
      });
    });
  }

  _loop() {
    requestAnimationFrame(() => this._loop());
    if (this.dialog.open) {
      this._stepPoolPhysics();
      this._drawPoolTable();
      this._drawDarts();
    }
  }
}
