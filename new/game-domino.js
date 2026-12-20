import { 
    auth, onAuthStateChanged, 
    db, doc, getDoc, onSnapshot, 
    createDominoGame, joinDominoGame, makeDominoMove, deleteDominoGame,
    getUserFriends, sendGameInvite // <-- ADDED IMPORTS
} from './auth-service.js';

// ============================================
// GAME CONFIGURATION
// ============================================
const GAME_TIME_LIMIT_MINUTES = 10; 
// ============================================

// --- Global State ---
let tiles = [];        
let board = [];        
let myHand = [];
let oppHand = [];      
let boneyard = [];     
let gameMode = '';     
let playerRole = '';   
let isMyTurn = false;
let gameId = null;
let gameActive = false;
let selectedTileIndex = null;
let scores = { host: 0, guest: 0 }; 
let roundWinner = null; 

let matchEndTime = null;
let timerInterval = null;

// UI Refs
const elBoard = document.getElementById('boardTiles');
const elMyHand = document.getElementById('playerHand');
const elOppHand = document.getElementById('opponentHand');
const elStatus = document.getElementById('status');
const elLog = document.getElementById('gameLog');
const elChoice = document.getElementById('moveChoice');
const btnDraw = document.getElementById('btnDraw');
const btnPass = document.getElementById('btnPass');
const scoreMe = document.getElementById('scoreMe');
const scoreOpp = document.getElementById('scoreOpp');
const elTimer = document.getElementById('gameTimer');
const sndMove = document.getElementById('sndMove');
const sndWin = document.getElementById('sndWin');

// --- Exit & Abandon Logic (WITH DB DELETE) ---
window.exitGame = async function() {
    if (gameMode === 'online' && gameId) {
        try {
            const snap = await getDoc(doc(db, "domino_games", gameId));
            if (snap.exists()) {
                const data = snap.data();
                if (data.status === 'waiting' || data.status === 'abandoned') {
                    await deleteDominoGame(gameId);
                } else {
                    await makeDominoMove(gameId, { status: 'abandoned', leftBy: playerRole });
                }
            }
        } catch (e) {
            console.error("Error on exit:", e);
        }
    }
    window.location.href = 'games.html';
};

window.addEventListener('beforeunload', (e) => {
    if (gameMode === 'online' && gameId) {
        if (!gameActive && playerRole === 'host') {
            deleteDominoGame(gameId);
        } else if (gameActive) {
            makeDominoMove(gameId, { status: 'abandoned', leftBy: playerRole });
        }
    }
});

// --- Auth & Auto-Join ---
onAuthStateChanged(auth, (user) => {
    const navAuth = document.getElementById('navAuth');
    if (user) {
        if (navAuth) {
            navAuth.innerHTML = `<div style="display:flex;align-items:center;gap:10px;color:var(--primary-blue);font-weight:bold;">
                <span>${user.displayName || 'لاعب'}</span>
                <img src="${user.photoURL || 'images/user.png'}" style="width:35px;height:35px;border-radius:50%;border:2px solid var(--border-color);">
            </div>`;
            document.getElementById('nameMe').innerText = "أنا";
        }
        const urlParams = new URLSearchParams(window.location.search);
        const inviteId = urlParams.get('gameId');
        if (inviteId && !gameActive && gameMode === '') window.startDomino('online');
    } else {
        if (navAuth) navAuth.innerHTML = `<a href="login.html" style="font-weight:bold;">دخول</a>`;
        const urlParams = new URLSearchParams(window.location.search);
        if (urlParams.get('gameId')) {
            alert("لازم تسجل دخول الأول عشان تلعب!");
            window.location.href = 'login.html';
        }
    }
});

// --- Entry Points ---
window.startDomino = async function(mode) {
    gameMode = mode;
    document.getElementById('setupScreen').style.display = 'none';
    document.getElementById('gameArea').style.display = 'block';

    if (mode === 'online') {
        const user = auth.currentUser;
        if (!user) return; 
        
        const urlParams = new URLSearchParams(window.location.search);
        const inviteId = urlParams.get('gameId');
        if (inviteId) await initOnlineGame(inviteId);
        else await createNewOnlineGame();
    } else {
        playerRole = 'host';
        document.getElementById('shareBtn').style.display = 'none';
        startMatchTimer(Date.now() + (GAME_TIME_LIMIT_MINUTES * 60 * 1000));
        startNewRoundLocal();
    }
};

window.confirmSide = function(side) {
    elChoice.style.display = 'none';
    if (selectedTileIndex !== null) {
        playTile(selectedTileIndex, side);
        selectedTileIndex = null;
    }
};

// --- Timer Logic ---
function startMatchTimer(endTimeMs) {
    if (timerInterval) clearInterval(timerInterval);
    matchEndTime = endTimeMs;
    const mins = GAME_TIME_LIMIT_MINUTES.toString().padStart(2, '0');
    elTimer.innerText = `${mins}:00`;
    elTimer.style.color = "#d32f2f";

    timerInterval = setInterval(() => {
        if (!gameActive) return; 
        const now = Date.now();
        const diff = matchEndTime - now;
        
        if (diff <= 0) {
            clearInterval(timerInterval);
            elTimer.innerText = "00:00";
            handleTimeOut();
        } else {
            const m = Math.floor(diff / 60000);
            const s = Math.floor((diff % 60000) / 1000);
            elTimer.innerText = `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
            if (m === 0 && s <= 59) { elTimer.style.color = "red"; elTimer.style.background = "rgba(255,0,0,0.2)"; }
        }
    }, 1000);
}

async function handleTimeOut() {
    if (!gameActive) return;
    gameActive = false;
    let matchWinner = 'draw';
    if (scores.host > scores.guest) matchWinner = 'host';
    else if (scores.guest > scores.host) matchWinner = 'guest';

    if (gameMode === 'online') {
        if (playerRole === 'host') await makeDominoMove(gameId, { status: 'match_over', winner: matchWinner, scores, reason: 'timeout' });
    } else {
        let msg = matchWinner === 'draw' ? "الماتش خلص تعادل!" : (matchWinner === 'host' ? "مبروك كسبت الماتش بالوقت!" : "خسرت الماتش بالوقت!");
        alert("الوقت خلص! ⏳\n" + msg);
        location.reload();
    }
}

// ============================================
// IN-APP & EXTERNAL INVITE FUNCTIONS
// ============================================

window.openInviteModal = function() {
    const modal = document.getElementById('inviteModal');
    const linkInput = document.getElementById('shareLinkInput');
    const codeDisplay = document.getElementById('displayGameCode');
    linkInput.value = window.location.origin + window.location.pathname + '?gameId=' + gameId;
    codeDisplay.innerText = gameId || ".....";
    
    // Hide friend list initially
    document.getElementById('friendsListContainer').style.display = 'none';
    modal.style.display = 'flex';
};

window.closeInviteModal = function() { document.getElementById('inviteModal').style.display = 'none'; };

window.copyGameLink = function() {
    const linkInput = document.getElementById('shareLinkInput');
    linkInput.select(); linkInput.setSelectionRange(0, 99999);
    navigator.clipboard.writeText(linkInput.value).then(() => {
        const btn = document.querySelector('.btn-copy');
        const originalHtml = btn.innerHTML;
        btn.innerHTML = '<i class="fa-solid fa-check" style="color:green;"></i>';
        setTimeout(() => btn.innerHTML = originalHtml, 2000);
    });
};

window.shareToWhatsApp = function() {
    const fullLink = document.getElementById('shareLinkInput').value;
    const text = `تعالى العب معايا دومينو على القهوة! 🎲☕\nكود الطاولة: ${gameId}\nاضغط هنا: ${fullLink}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
};

// Toggle Friends List inside the modal
window.toggleFriendsList = async function() {
    const container = document.getElementById('friendsListContainer');
    
    if (container.style.display === 'block') {
        container.style.display = 'none';
        return;
    }
    
    container.style.display = 'block';
    container.innerHTML = '<div style="text-align:center; font-size:0.9rem; padding: 10px; color:#666;">جاري التحميل...</div>';
    
    const user = auth.currentUser;
    if (!user) return;

    const res = await getUserFriends(user.uid);
    
    if (res.success && res.data.length > 0) {
        container.innerHTML = '';
        res.data.forEach(friend => {
            const div = document.createElement('div');
            div.className = 'friend-row';
            div.innerHTML = `
                <div class="friend-info">
                    <img src="${friend.profileImage || 'images/user.png'}" class="friend-avatar">
                    <span style="font-size:0.9rem; color:#333; font-weight:bold;">${friend.fullName}</span>
                </div>
                <button class="btn-invite-small" onclick="sendInAppInvite('${friend.id}', this)">إرسال دعوة</button>
            `;
            container.appendChild(div);
        });
    } else {
        container.innerHTML = '<div style="text-align:center; font-size:0.9rem; color:#666; padding: 10px;">لا يوجد أصدقاء في القائمة.</div>';
    }
};

// Execute Database Notification
window.sendInAppInvite = async function(friendId, btnEl) {
    btnEl.disabled = true;
    btnEl.innerText = 'جاري...';
    
    const res = await sendGameInvite(friendId, gameId, 'domino');
    
    if (res.success) {
        btnEl.innerText = 'تم الإرسال';
        btnEl.style.background = '#28a745';
    } else {
        btnEl.disabled = false;
        btnEl.innerText = 'إرسال دعوة';
        alert('حدث خطأ، يرجى المحاولة مرة أخرى.');
    }
};

// ============================================
// GAMEPLAY LOGIC
// ============================================

window.drawTile = async function() {
    if (!gameActive || !isMyTurn || boneyard.length === 0) return;
    if (gameMode === 'online') {
        const tile = boneyard.pop(); myHand.push(tile); log("سحبت بلاطة");
        const updateData = { boneyard: boneyard };
        if(playerRole === 'host') updateData.hostHand = myHand; else updateData.guestHand = myHand;
        await makeDominoMove(gameId, updateData);
    } else {
        myHand.push(boneyard.pop()); log("سحبت بلاطة"); updateUI(); checkPlayable();
    }
};

window.passTurnManual = async function() {
    if (!gameActive || !isMyTurn) return;
    if (canPlayAnything() || boneyard.length > 0) { alert("مينفعش تباصي وعندك لعب أو سحب!"); return; }
    log("باص (مفيش لعب)"); await passTurn();
};

function generateDeck() {
    tiles = [];
    for (let i = 0; i <= 6; i++) { for (let j = i; j <= 6; j++) { tiles.push({ left: i, right: j }); } }
    for (let i = tiles.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [tiles[i], tiles[j]] = [tiles[j], tiles[i]];
    }
}

function getHandStrength(hand) {
    let maxDouble = -1, maxSum = -1;
    hand.forEach(t => {
        const s = t.left + t.right;
        if(t.left === t.right) { if(t.left > maxDouble) maxDouble = t.left; }
        if(s > maxSum) maxSum = s;
    });
    return maxDouble > -1 ? 100 + maxDouble : maxSum;
}

function startNewRoundLocal() {
    generateDeck();
    myHand = tiles.slice(0, 7); oppHand = tiles.slice(7, 14); boneyard = tiles.slice(14);
    board = []; gameActive = true;
    if (roundWinner) isMyTurn = (roundWinner === 'host');
    else isMyTurn = (getHandStrength(myHand) >= getHandStrength(oppHand));
    log(isMyTurn ? "أنت هتبدأ (الكبير معاك)" : "الخصم هيبدأ");
    updateUI();
    if (!isMyTurn && (gameMode === 'ai' || gameMode === 'local')) setTimeout(aiMove, 1500);
}

// --- Online Logic ---
async function createNewOnlineGame() {
    elStatus.innerText = "جاري تحضير الطاولة..."; generateDeck();
    const hostH = tiles.slice(0, 7), guestH = tiles.slice(7, 14), bone = tiles.slice(14);
    const startTurn = (getHandStrength(hostH) >= getHandStrength(guestH)) ? 'host' : 'guest';
    const res = await createDominoGame(hostH, guestH, bone, startTurn);
    if (res.success) {
        gameId = res.gameId; playerRole = 'host'; myHand = hostH; oppHand = Array(7).fill(null); boneyard = bone;
        document.getElementById('shareBtn').style.display = 'block';
        listenToGame(gameId); window.history.pushState({}, '', `?gameId=${gameId}`); window.openInviteModal();
    }
}

async function initOnlineGame(id) {
    gameId = id; elStatus.innerText = "جاري الاتصال...";
    const res = await joinDominoGame(gameId);
    if (res.success) {
        playerRole = res.role; myHand = res.hand; oppHand = Array(7).fill(null); listenToGame(gameId);
    } else {
        alert(res.msg || "خطأ في الاتصال"); window.history.pushState({}, '', window.location.pathname); location.reload(); 
    }
}

function listenToGame(id) {
    onSnapshot(doc(db, "domino_games", id), (docSnap) => {
        if (!docSnap.exists()) {
            if (gameActive || gameMode === 'online') {
                gameActive = false;
                alert("تم إغلاق الغرفة."); 
                window.location.href = 'games.html';
            }
            return;
        }

        const data = docSnap.data();

        if (data.status === 'abandoned') {
            gameActive = false;
            if (timerInterval) clearInterval(timerInterval);
            
            if (data.leftBy !== playerRole) {
                alert("الخصم خرج من اللعبة! الطاولة اتقفلت.");
                deleteDominoGame(gameId).then(() => {
                    window.location.href = 'games.html';
                });
            }
            return;
        }

        board = data.board || []; boneyard = data.boneyard || []; scores = data.scores || { host: 0, guest: 0 };
        
        if (playerRole === 'host') {
            document.getElementById('nameOpp').innerText = data.guestName;
            if(data.hostHand) myHand = data.hostHand;
            if(data.guestHand) oppHand = Array(data.guestHand.length).fill(null);
        } else {
            document.getElementById('nameOpp').innerText = data.hostName;
            if(data.guestHand) myHand = data.guestHand;
            if(data.hostHand) oppHand = Array(data.hostHand.length).fill(null);
        }

        if (data.status === 'playing') {
            const modal = document.getElementById('inviteModal');
            if (modal && modal.style.display === 'flex') {
                window.closeInviteModal(); playAudio(sndMove); alert("الخصم وصل! الجيم هيبدأ.");
            }
            if (playerRole === 'host' && !data.endTime) {
                const matchEndTimeMs = Date.now() + (GAME_TIME_LIMIT_MINUTES * 60 * 1000);
                makeDominoMove(gameId, { endTime: matchEndTimeMs });
            } else if (data.endTime && !timerInterval) {
                startMatchTimer(data.endTime);
            }
        }

        if (data.status === 'match_over') {
            gameActive = false; if (timerInterval) clearInterval(timerInterval);
            let msg = (data.winner === playerRole) ? "🎉 مبروك كسبت الماتش!" : "حظ أوفر، خسرت الماتش.";
            if (data.reason === 'timeout') msg = "⏳ الوقت خلص! " + (data.winner === 'draw' ? "تعادل!" : msg);
            elStatus.innerText = msg; if(data.winner === playerRole) playAudio(sndWin); return;
        }

        gameActive = true; isMyTurn = (data.turn === playerRole);
        elStatus.innerText = isMyTurn ? "دورك الآن!" : "دور الخصم...";
        updateUI(); checkPlayable();
    });
}

function getEnds() {
    if (board.length === 0) return null; return { left: board[0].left, right: board[board.length - 1].right };
}
function canPlay(tile) {
    if (board.length === 0) return true; const ends = getEnds();
    return tile.left === ends.left || tile.right === ends.left || tile.left === ends.right || tile.right === ends.right;
}
function canPlayAnything() { return myHand.some(t => canPlay(t)); }

function checkPlayable() {
    if (!isMyTurn) { btnDraw.style.display = 'none'; btnPass.style.display = 'none'; return; }
    if (!canPlayAnything()) {
        if (boneyard.length > 0) { btnDraw.style.display = 'block'; btnPass.style.display = 'none'; elStatus.innerText = "لازم تسحب!"; }
        else { btnDraw.style.display = 'none'; btnPass.style.display = 'block'; elStatus.innerText = "مفيش ورق.. باصي"; }
    } else { btnDraw.style.display = 'none'; btnPass.style.display = 'none'; }
}

window.tileClicked = function(index) {
    if (!gameActive || ((gameMode === 'online' || gameMode === 'ai') && !isMyTurn)) return;
    const tile = myHand[index]; if (!canPlay(tile)) return;
    selectedTileIndex = index;
    if (board.length > 0) {
        const ends = getEnds(); const mL = (tile.left === ends.left || tile.right === ends.left), mR = (tile.left === ends.right || tile.right === ends.right);
        if (mL && mR && ends.left !== ends.right) { elChoice.style.display = 'flex'; return; }
        if (mL) playTile(index, 'left'); else playTile(index, 'right');
    } else { playTile(index, 'start'); }
};

async function playTile(index, side) {
    const playedTile = { ...myHand[index] };
    if (board.length > 0) {
        const ends = getEnds();
        if (side === 'left') {
            if (playedTile.right !== ends.left) [playedTile.left, playedTile.right] = [playedTile.right, playedTile.left];
            board.unshift(playedTile);
        } else {
            if (playedTile.left !== ends.right) [playedTile.left, playedTile.right] = [playedTile.right, playedTile.left];
            board.push(playedTile);
        }
    } else { board.push(playedTile); }
    
    myHand.splice(index, 1); playAudio(sndMove);
    if (myHand.length === 0) { await endRound(playerRole, 'domino'); return; }
    await passTurn();
}

async function passTurn() {
    isMyTurn = false; updateUI();
    if (gameMode === 'online') {
        const updateData = { board: board, turn: (playerRole === 'host' ? 'guest' : 'host'), boneyard: boneyard };
        if(playerRole==='host') updateData.hostHand = myHand; else updateData.guestHand = myHand;
        await makeDominoMove(gameId, updateData);
    } else { setTimeout(aiMove, 1000); }
}

async function endRound(winner, reason) {
    let scoreToAdd = 0;
    if (gameMode === 'online') {
        const snap = await getDoc(doc(db, "domino_games", gameId)); const data = snap.data();
        const hSum = data.hostHand.reduce((a,b)=>a+(b.left+b.right),0), gSum = data.guestHand.reduce((a,b)=>a+(b.left+b.right),0);
        if (reason === 'lock') {
            if (hSum < gSum) { winner = 'host'; scoreToAdd = gSum; } else if (gSum < hSum) { winner = 'guest'; scoreToAdd = hSum; } else winner = null;
        } else { scoreToAdd = (winner === 'host') ? gSum : hSum; }
        
        if (winner) { scores[winner] += scoreToAdd; roundWinner = winner; }
        if (scores.host >= 101 || scores.guest >= 101) {
            await makeDominoMove(gameId, { status: 'match_over', winner: (scores.host > scores.guest ? 'host' : 'guest'), scores });
        } else {
            generateDeck();
            await makeDominoMove(gameId, {
                board: [], boneyard: tiles.slice(14), hostHand: tiles.slice(0, 7), guestHand: tiles.slice(7, 14),
                turn: winner || 'host', scores: scores, status: 'playing'
            });
        }
    } else {
        const mySum = myHand.reduce((a,b)=>a+(b.left+b.right),0), oppSum = oppHand.reduce((a,b)=>a+(b.left+b.right),0);
        if (reason === 'lock') {
            if (mySum < oppSum) { winner = 'host'; scoreToAdd = oppSum; } else if (oppSum < mySum) { winner = 'guest'; scoreToAdd = mySum; } else winner = null;
        } else { scoreToAdd = (winner === 'host') ? oppSum : mySum; }
        if (winner) scores[winner] += scoreToAdd; roundWinner = winner;
        log(`النتيجة: أنا ${scores.host} - هو ${scores.guest}`);
        
        if (scores.host >= 101 || scores.guest >= 101) { alert(scores.host >= 101 ? "مبروك! كسبت الماتش" : "خسرت الماتش!"); location.reload(); } 
        else { alert(`نهاية الجولة. الفائز: ${winner === 'host' ? 'أنت' : 'هو'}\nالنقاط: ${scoreToAdd}`); startNewRoundLocal(); }
    }
}

function aiMove() {
    if (!gameActive) return;
    let playableIndices = []; oppHand.forEach((t, i) => { if(canPlay(t)) playableIndices.push(i); });
    if (playableIndices.length === 0) {
        if (boneyard.length > 0) { log("بيسحب..."); oppHand.push(boneyard.pop()); updateUI(); setTimeout(aiMove, 1000); } 
        else { if (!canPlayAnything() && boneyard.length === 0) endRound(null, 'lock'); else { log("الكمبيوتر باص"); isMyTurn = true; updateUI(); checkPlayable(); } }
        return;
    }
    let bestIdx = playableIndices[0], maxWeight = -1;
    playableIndices.forEach(idx => { let w = oppHand[idx].left + oppHand[idx].right; if (oppHand[idx].left === oppHand[idx].right) w += 50; if (w > maxWeight) { maxWeight = w; bestIdx = idx; } });
    const tile = oppHand[bestIdx]; let side = 'right', ends = getEnds();
    if (board.length > 0) { if ((tile.left === ends.left || tile.right === ends.left) && !(tile.left === ends.right || tile.right === ends.right)) side = 'left'; }
    let playedTile = { ...tile };
    if (board.length > 0) {
        if (side === 'left') { if (playedTile.right !== ends.left) [playedTile.left, playedTile.right] = [playedTile.right, playedTile.left]; board.unshift(playedTile); } 
        else { if (playedTile.left !== ends.right) [playedTile.left, playedTile.right] = [playedTile.right, playedTile.left]; board.push(playedTile); }
    } else { board.push(playedTile); }
    oppHand.splice(bestIdx, 1); playAudio(sndMove);
    if (oppHand.length === 0) endRound('guest', 'domino'); else { isMyTurn = true; updateUI(); checkPlayable(); }
}

function updateUI() {
    elBoard.innerHTML = ''; if (board.length === 0) elBoard.innerHTML = '<div style="color:white;opacity:0.5;">في انتظار النقلة...</div>'; else board.forEach(tile => elBoard.appendChild(createTileEl(tile, false)));
    elMyHand.innerHTML = ''; myHand.forEach((tile, i) => { const el = createTileEl(tile, true); el.onclick = () => window.tileClicked(i); if (isMyTurn && canPlay(tile)) el.classList.add('playable'); elMyHand.appendChild(el); });
    elOppHand.innerHTML = ''; oppHand.forEach(() => { const el = createTileEl(null, false); el.classList.add('hidden'); elOppHand.appendChild(el); });
    scoreMe.innerText = gameMode === 'online' && playerRole === 'guest' ? scores.guest : scores.host;
    scoreOpp.innerText = gameMode === 'online' && playerRole === 'guest' ? scores.host : scores.guest;
}

function createTileEl(tile, isClickable) {
    const div = document.createElement('div'); div.className = 'domino'; if (!tile) return div;
    if (!isClickable && tile.left !== tile.right) div.classList.add('horizontal');
    const top = document.createElement('div'); top.className = 'domino-half'; const bot = document.createElement('div'); bot.className = 'domino-half';
    drawDots(top, tile.left); drawDots(bot, tile.right); div.append(top, bot); return div;
}

function drawDots(container, n) {
    const pos = [[], [[50,50]], [[20,20],[80,80]], [[20,20],[50,50],[80,80]], [[20,20],[20,80],[80,20],[80,80]], [[20,20],[20,80],[50,50],[80,20],[80,80]], [[20,20],[20,50],[20,80],[80,20],[80,50],[80,80]]];
    pos[n].forEach(p => { const d = document.createElement('div'); d.className = 'dot'; d.style.left = p[0]+'%'; d.style.top = p[1]+'%'; container.appendChild(d); });
}

function playAudio(el) { try{el.currentTime=0; el.play();}catch(e){} }
function log(m) { elLog.innerHTML += `<div>> ${m}</div>`; elLog.scrollTop = elLog.scrollHeight; }