/* ==========================================================================
   القهوة يا معلم (coffee.com) — Modern App-Style Dynamic Chat Engine (chat.js)
   ==========================================================================
   إعدادات المحادثات في مكان واحد — عدّل أي خيار بسهولة:
   ========================================================================== */

const CHAT_CONFIG = {
    expireAfterDays: 10,          // مسح الرسائل تلقائياً من قاعدة البيانات بعد 10 أيام (غيّر الرقم براحتك!)
    autoCleanupFromDB: true,      // true = حذف الرسائل المنتهية تلقائياً من Firebase Realtime DB
    enableTypingIndicator: true,  // مؤشر "يكتب الآن..." اللحظي + فقاعة النقاط المتحركة
    enableReactions: true,        // تفاعل إيموجي سريع على أي رسالة
    enableReply: true,            // الرد مع اقتباس على رسالة
    enableDeleteOwnMsg: true,     // حذف رسالتك للجميع
    quickReactions: ['❤️', '😂', '🔥', '👍', '☕'],
    quickGreetings: [
        'يا مسا الفل والقهوة المظبوطة ☕',
        'فينك يا نجم.. اختفيت زي الشبكة 😂',
        'الشاي برد يا معلم انجز 🫖',
        'يلا دور دومينو واللي يخسر يعزم 🎲',
        'احكيلي إيه الجديد في الدنيا؟ 👀'
    ]
};

window.COFFEE_CHAT_CONFIG = CHAT_CONFIG;

import {
    auth,
    rtdb,
    ref,
    set,
    push,
    update,
    remove,
    onValue,
    onDisconnect,
    onAuthStateChanged,
    getUserData,
    subscribeToChat,
    subscribeToChatList,
    searchUsers,
    subscribeToUserStatus
} from './auth-service.js';

import { setupEmojiPicker } from './emoji-system.js';

let currentUser = null;
let currentChatUserId = null;
let currentPeerData = null;
let currentMessages = [];
let replyingToMsg = null;

let cachedChats = []; // [{ chat, userData }]
let activeFilter = 'all';
const peerOnlineMap = new Map();
const peerStatusUnsubs = new Map();

let unsubscribeChat = null;
let unsubscribeChatList = null;
let unsubscribeStatus = null;
let unsubscribeTyping = null;
let typingTimeout = null;
let inChatQuery = '';

function getChatId(uid1, uid2) {
    return uid1 < uid2 ? `${uid1}_${uid2}` : `${uid2}_${uid1}`;
}

function esc(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function linkify(str, highlightTerm = '') {
    let html = esc(str)
        .replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener noreferrer" class="cchat-link">$1</a>')
        .replace(/\n/g, '<br>');

    if (highlightTerm) {
        const safeTerm = highlightTerm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        html = html.replace(new RegExp(`(${safeTerm})`, 'gi'), '<mark class="cchat-mark">$1</mark>');
    }
    return html;
}

function toast(msg) {
    if (typeof window.coffeeToast === 'function') window.coffeeToast(msg);
}

function getMsgTimeMs(ts) {
    if (!ts) return Date.now();
    if (typeof ts === 'number') return ts;
    if (typeof ts.toDate === 'function') return ts.toDate().getTime();
    if (ts.seconds) return ts.seconds * 1000;
    return Date.now();
}

function isMobileViewport() {
    return window.innerWidth <= 900;
}

/* --------------------------------------------------------------------------
   1. INITIALIZATION & MOBILE APP NAVIGATION
   -------------------------------------------------------------------------- */
document.addEventListener('DOMContentLoaded', () => {
    const sub = document.getElementById('chatRetentionSubtitle');
    if (sub) sub.innerHTML = `<i class="fa-regular fa-clock"></i> تُحذف الرسائل تلقائياً بعد ${CHAT_CONFIG.expireAfterDays} أيام`;

    try {
        setupEmojiPicker('btnEmojiToggle', 'msgInput', 'chatInputContainer');
    } catch (e) {}

    setupChatSearch();
    setupInChatSearch();
    setupComposerControls();
    setupFilterTabs();
    setupMobileSwipeBack();

    document.getElementById('btnFocusNewChat')?.addEventListener('click', () => {
        const box = document.getElementById('chatSearchBox');
        if (box) {
            box.focus();
            box.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
    });

    onAuthStateChanged(auth, async (user) => {
        if (!user) {
            window.location.href = 'login.html?next=chat.html';
            return;
        }
        currentUser = user;
        setupChatList();

        const targetUid = new URLSearchParams(window.location.search).get('uid');
        if (targetUid && targetUid !== currentUser.uid) {
            await openChat(targetUid);
        }
    });

    // Mobile Back Button + Browser Back Button (native app feel)
    document.getElementById('backToChatList')?.addEventListener('click', () => {
        closeActiveChat();
    });

    window.addEventListener('popstate', () => {
        if (isMobileViewport() && currentChatUserId) {
            closeActiveChat(true);
        }
    });

    // Scroll to bottom FAB
    const msgArea = document.getElementById('messagesArea');
    const scrollBtn = document.getElementById('chatScrollDownBtn');
    if (msgArea && scrollBtn) {
        msgArea.addEventListener('scroll', () => {
            const distFromBottom = msgArea.scrollHeight - msgArea.scrollTop - msgArea.clientHeight;
            scrollBtn.style.display = distFromBottom > 180 ? 'inline-flex' : 'none';
        });
        scrollBtn.addEventListener('click', () => {
            msgArea.scrollTo({ top: msgArea.scrollHeight, behavior: 'smooth' });
        });
    }

    // Close open action bar when tapping outside
    document.addEventListener('click', (e) => {
        if (!e.target.closest('.cchat-msg-row')) {
            document.querySelectorAll('.cchat-msg-row.actions-open').forEach((el) => el.classList.remove('actions-open'));
        }
    });
});

function setupMobileSwipeBack() {
    const main = document.getElementById('chatMainArea');
    if (!main) return;
    let startX = 0;
    let startY = 0;

    main.addEventListener('touchstart', (e) => {
        if (!isMobileViewport() || !currentChatUserId) return;
        const t = e.touches[0];
        startX = t.clientX;
        startY = t.clientY;
    }, { passive: true });

    main.addEventListener('touchend', (e) => {
        if (!isMobileViewport() || !currentChatUserId) return;
        const t = e.changedTouches[0];
        const dx = t.clientX - startX;
        const dy = Math.abs(t.clientY - startY);
        // Swipe from right edge to left OR left edge to right cleanly
        if (Math.abs(dx) > 95 && dy < 55 && (startX > window.innerWidth - 45 || startX < 45)) {
            closeActiveChat();
        }
    }, { passive: true });
}

function closeActiveChat(fromPopState = false) {
    clearMyTypingState();
    clearReplyState();
    document.getElementById('chatContainer').classList.remove('mobile-chat-open');
    document.body.classList.remove('coffee-mobile-chat-active');
    document.getElementById('chatMainArea').classList.remove('is-open');
    document.getElementById('emptyState').style.display = isMobileViewport() ? 'none' : 'flex';
    const typingEl = document.getElementById('liveTypingBubble');
    if (typingEl) typingEl.style.display = 'none';

    currentChatUserId = null;
    if (unsubscribeChat) { unsubscribeChat(); unsubscribeChat = null; }
    if (unsubscribeStatus) { unsubscribeStatus(); unsubscribeStatus = null; }
    if (unsubscribeTyping) { unsubscribeTyping(); unsubscribeTyping = null; }

    document.querySelectorAll('.cchat-item').forEach((el) => el.classList.remove('active'));
    document.querySelectorAll('.cchat-quick-item').forEach((el) => el.classList.remove('active'));

    if (!fromPopState && window.history.state && window.history.state.coffeeChatOpen) {
        try { window.history.back(); } catch (e) {}
    }
}

/* --------------------------------------------------------------------------
   2. COMPOSER, REPLY & LIVE TYPING INDICATOR (TEXT + EMOJI ONLY)
   -------------------------------------------------------------------------- */
function setupComposerControls() {
    const input = document.getElementById('msgInput');
    const sendBtn = document.getElementById('sendBtn');
    const cancelReplyBtn = document.getElementById('cancelReplyBtn');

    function syncSendButtonState() {
        const hasText = input.value.trim().length > 0;
        sendBtn.classList.toggle('has-text', hasText);
    }

    input.addEventListener('input', function () {
        this.style.height = 'auto';
        this.style.height = Math.min(120, Math.max(24, this.scrollHeight)) + 'px';
        syncSendButtonState();
        notifyTypingActivity();
    });

    input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey && !isMobileViewport()) {
            e.preventDefault();
            sendCurrentMessage();
        }
    });

    sendBtn.addEventListener('click', () => sendCurrentMessage());
    cancelReplyBtn?.addEventListener('click', clearReplyState);
}

function setReplyState(msg) {
    if (!CHAT_CONFIG.enableReply) return;
    replyingToMsg = {
        id: msg.id,
        senderName: msg.senderId === currentUser.uid ? 'أنت' : ((currentPeerData && currentPeerData.fullName) || 'صاحبك'),
        content: (msg.content || '').slice(0, 110)
    };
    document.getElementById('replyToName').textContent = `ترد على ${replyingToMsg.senderName}`;
    document.getElementById('replyToSnippet').textContent = replyingToMsg.content;
    document.getElementById('chatReplyBar').style.display = 'flex';
    document.getElementById('msgInput').focus();
}

function clearReplyState() {
    replyingToMsg = null;
    const bar = document.getElementById('chatReplyBar');
    if (bar) bar.style.display = 'none';
}

function notifyTypingActivity() {
    if (!CHAT_CONFIG.enableTypingIndicator || !currentUser || !currentChatUserId) return;
    const chatId = getChatId(currentUser.uid, currentChatUserId);
    const tRef = ref(rtdb, `typing/${chatId}/${currentUser.uid}`);
    set(tRef, true).catch(() => {});
    try { onDisconnect(tRef).remove(); } catch (e) {}
    clearTimeout(typingTimeout);
    typingTimeout = setTimeout(() => {
        remove(tRef).catch(() => {});
    }, 2200);
}

function clearMyTypingState() {
    if (!currentUser || !currentChatUserId) return;
    const chatId = getChatId(currentUser.uid, currentChatUserId);
    remove(ref(rtdb, `typing/${chatId}/${currentUser.uid}`)).catch(() => {});
}

/* --------------------------------------------------------------------------
   3. CONVERSATIONS SIDEBAR, QUICK CONTACTS STRIP & FILTERS
   -------------------------------------------------------------------------- */
function setupFilterTabs() {
    document.querySelectorAll('[data-chat-filter]').forEach((btn) => {
        btn.addEventListener('click', () => {
            activeFilter = btn.getAttribute('data-chat-filter') || 'all';
            document.querySelectorAll('[data-chat-filter]').forEach((b) => b.classList.toggle('active', b === btn));
            renderConversationsList();
        });
    });
}

function subscribePeerPresence(uid) {
    if (peerStatusUnsubs.has(uid)) return;
    const unsub = subscribeToUserStatus(uid, (statusData) => {
        const isOnline = Boolean(statusData && statusData.state === 'online');
        const prev = peerOnlineMap.get(uid);
        peerOnlineMap.set(uid, isOnline);
        if (prev !== isOnline) {
            renderQuickStrip();
            renderConversationsList();
        }
    });
    peerStatusUnsubs.set(uid, unsub);
}

function setupChatList() {
    if (unsubscribeChatList) unsubscribeChatList();

    unsubscribeChatList = subscribeToChatList(async (chats) => {
        const listEl = document.getElementById('chatList');
        const countBadge = document.getElementById('chatCountBadge');

        if (!chats || chats.length === 0) {
            cachedChats = [];
            if (countBadge) countBadge.style.display = 'none';
            renderQuickStrip();
            listEl.innerHTML = `
                <div class="cchat-list-empty">
                    <div class="cchat-list-empty-icon"><i class="fa-regular fa-comments"></i></div>
                    <h4>لسه مفيش محادثات</h4>
                    <p>دوّر على صاحبك في البحث فوق وابدأ أول كلام على القهوة ☕</p>
                </div>`;
            return;
        }

        const maxAgeMs = CHAT_CONFIG.expireAfterDays * 86400000;
        const now = Date.now();

        const activeChats = chats.filter((c) => {
            const age = now - getMsgTimeMs(c.timestamp);
            if (CHAT_CONFIG.autoCleanupFromDB && age >= maxAgeMs) {
                remove(ref(rtdb, `users/${currentUser.uid}/chats/${c.otherUserId}`)).catch(() => {});
                return false;
            }
            return true;
        });

        if (activeChats.length === 0) {
            cachedChats = [];
            if (countBadge) countBadge.style.display = 'none';
            renderQuickStrip();
            listEl.innerHTML = `
                <div class="cchat-list-empty">
                    <div class="cchat-list-empty-icon"><i class="fa-solid fa-broom"></i></div>
                    <h4>كل المحادثات القديمة اتصفت</h4>
                    <p>ابدأ محادثة جديدة من شريط البحث فوق ☕</p>
                </div>`;
            return;
        }

        const hydrated = await Promise.all(
            activeChats.map(async (chat) => {
                const res = await getUserData(chat.otherUserId);
                const userData = res.success ? res.data : { fullName: 'زبون القهوة', profileImage: 'images/user.png' };
                subscribePeerPresence(chat.otherUserId);
                return { chat, userData };
            })
        );

        cachedChats = hydrated;
        if (countBadge) {
            countBadge.textContent = String(cachedChats.length);
            countBadge.style.display = 'inline-flex';
        }

        renderQuickStrip();
        renderConversationsList();
    });
}

function renderQuickStrip() {
    const strip = document.getElementById('chatQuickStrip');
    if (!strip) return;

    if (!cachedChats.length) {
        strip.style.display = 'none';
        return;
    }

    // Prioritize online contacts first in quick strip
    const sorted = [...cachedChats].sort((a, b) => {
        const ao = peerOnlineMap.get(a.chat.otherUserId) ? 1 : 0;
        const bo = peerOnlineMap.get(b.chat.otherUserId) ? 1 : 0;
        return bo - ao;
    }).slice(0, 12);

    strip.style.display = 'flex';
    strip.innerHTML = '';

    sorted.forEach(({ chat, userData }) => {
        const isOnline = Boolean(peerOnlineMap.get(chat.otherUserId));
        const firstName = (userData.fullName || 'زبون').split(' ')[0];
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `cchat-quick-item ${currentChatUserId === chat.otherUserId ? 'active' : ''}`;
        btn.innerHTML = `
            <span class="cchat-quick-avatar">
                <img src="${esc(userData.profileImage || 'images/user.png')}" alt="" onerror="this.src='images/user.png'">
                ${isOnline ? '<i class="cchat-quick-dot"></i>' : ''}
            </span>
            <span class="cchat-quick-name">${esc(firstName)}</span>
        `;
        btn.addEventListener('click', () => openChat(chat.otherUserId, userData));
        strip.appendChild(btn);
    });
}

function renderConversationsList() {
    const listEl = document.getElementById('chatList');
    if (!listEl) return;

    const todayStr = new Date().toDateString();
    const filtered = cachedChats.filter(({ chat }) => {
        if (activeFilter === 'online') return Boolean(peerOnlineMap.get(chat.otherUserId));
        if (activeFilter === 'today') return new Date(getMsgTimeMs(chat.timestamp)).toDateString() === todayStr;
        return true;
    });

    if (filtered.length === 0) {
        listEl.innerHTML = `
            <div class="cchat-list-empty">
                <p style="margin:0;">${activeFilter === 'online' ? 'مفيش حد من شلتك متصل دلوقتي' : 'مفيش محادثات في الفلتر ده'}</p>
            </div>`;
        return;
    }

    listEl.innerHTML = '';
    filtered.forEach(({ chat, userData }) => {
        const ms = getMsgTimeMs(chat.timestamp);
        const date = new Date(ms);
        const isToday = date.toDateString() === todayStr;
        const timeStr = isToday
            ? date.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })
            : date.toLocaleDateString('ar-EG', { month: 'short', day: 'numeric' });
        const isOnline = Boolean(peerOnlineMap.get(chat.otherUserId));

        const item = document.createElement('div');
        item.className = `cchat-item ${currentChatUserId === chat.otherUserId ? 'active' : ''}`;
        item.innerHTML = `
            <div class="cchat-item-avatar">
                <img src="${esc(userData.profileImage || 'images/user.png')}" alt="" onerror="this.src='images/user.png'">
                ${isOnline ? '<span class="cchat-item-online"></span>' : ''}
            </div>
            <div class="cchat-item-body">
                <div class="cchat-item-top">
                    <strong>${esc(userData.fullName || 'زبون القهوة')}</strong>
                    <time>${timeStr}</time>
                </div>
                <div class="cchat-item-preview">
                    ${chat.lastSenderId === currentUser.uid ? '<i class="fa-solid fa-check-double"></i> ' : ''}
                    <span>${esc(chat.lastMessage || '...')}</span>
                </div>
            </div>
        `;
        item.addEventListener('click', () => openChat(chat.otherUserId, userData));
        listEl.appendChild(item);
    });
}

/* --------------------------------------------------------------------------
   4. OPEN CHAT + 10-DAY AUTO-CLEANUP + TYPING & ONLINE STATUS
   -------------------------------------------------------------------------- */
async function openChat(targetUid, userDataObj = null) {
    if (currentChatUserId === targetUid) return;
    clearMyTypingState();
    clearReplyState();
    currentChatUserId = targetUid;
    inChatQuery = '';

    const inSearchBar = document.getElementById('inChatSearchBar');
    if (inSearchBar) inSearchBar.style.display = 'none';
    const inSearchInput = document.getElementById('inChatSearchInput');
    if (inSearchInput) inSearchInput.value = '';
    const matchCount = document.getElementById('inChatMatchCount');
    if (matchCount) matchCount.textContent = '';

    document.getElementById('emptyState').style.display = 'none';
    const mainEl = document.getElementById('chatMainArea');
    mainEl.classList.add('is-open');
    document.getElementById('chatContainer').classList.add('mobile-chat-open');
    document.body.classList.add('coffee-mobile-chat-active');

    if (isMobileViewport()) {
        try { window.history.pushState({ coffeeChatOpen: true, uid: targetUid }, ''); } catch (e) {}
    }

    renderQuickStrip();
    renderConversationsList();

    document.getElementById('messagesArea').innerHTML =
        '<div class="cchat-loading-msgs"><i class="fa-solid fa-circle-notch fa-spin fa-lg"></i><span>جاري فتح المحادثة...</span></div>';

    if (!userDataObj) {
        const res = await getUserData(targetUid);
        userDataObj = res.success ? res.data : { fullName: 'زبون القهوة', profileImage: 'images/user.png' };
    }
    currentPeerData = userDataObj;

    document.getElementById('chatHeaderName').textContent = userDataObj.fullName || 'زبون القهوة';
    document.getElementById('chatHeaderImg').src = userDataObj.profileImage || 'images/user.png';
    document.getElementById('chatHeaderProfileLink').href = `user.html?uid=${targetUid}`;
    document.getElementById('btnVisitPeerProfile').href = `user.html?uid=${targetUid}`;

    // Online Status & Dynamic Typing Indicator
    const statusEl = document.getElementById('onlineStatus');
    const dotEl = document.getElementById('chatHeaderOnlineDot');
    const typingWrap = document.getElementById('liveTypingBubble');
    const typingLabel = document.getElementById('liveTypingLabel');
    let peerStatusHtml = 'غير متصل';
    let isPeerTyping = false;

    function updateStatusDisplay() {
        if (isPeerTyping) {
            statusEl.innerHTML = '<span class="cchat-status-typing">يكتب الآن...</span>';
            if (typingWrap) {
                if (typingLabel) typingLabel.textContent = `${(userDataObj.fullName || 'صاحبك').split(' ')[0]} يكتب الآن...`;
                typingWrap.style.display = 'flex';
            }
        } else {
            statusEl.innerHTML = peerStatusHtml;
            if (typingWrap) typingWrap.style.display = 'none';
        }
    }

    if (unsubscribeStatus) unsubscribeStatus();
    unsubscribeStatus = subscribeToUserStatus(targetUid, (statusData) => {
        if (statusData && statusData.state === 'online') {
            peerStatusHtml = '<span class="cchat-status-online">متصل الآن</span>';
            if (dotEl) dotEl.style.display = 'block';
        } else if (statusData && statusData.last_changed) {
            const d = new Date(statusData.last_changed);
            peerStatusHtml = `آخر ظهور ${d.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}`;
            if (dotEl) dotEl.style.display = 'none';
        } else {
            peerStatusHtml = 'غير متصل';
            if (dotEl) dotEl.style.display = 'none';
        }
        updateStatusDisplay();
    });

    if (unsubscribeTyping) unsubscribeTyping();
    if (CHAT_CONFIG.enableTypingIndicator) {
        const chatId = getChatId(currentUser.uid, targetUid);
        unsubscribeTyping = onValue(ref(rtdb, `typing/${chatId}/${targetUid}`), (snap) => {
            isPeerTyping = Boolean(snap.val());
            updateStatusDisplay();
        });
    }

    // Subscribe to Messages + 10-Day Auto-Delete from RTDB
    if (unsubscribeChat) unsubscribeChat();
    const chatId = getChatId(currentUser.uid, targetUid);
    unsubscribeChat = subscribeToChat(targetUid, (messages) => {
        const maxAgeMs = CHAT_CONFIG.expireAfterDays * 86400000;
        const now = Date.now();
        const valid = [];

        (messages || []).forEach((m) => {
            const ageMs = now - getMsgTimeMs(m.timestamp);
            if (ageMs >= maxAgeMs) {
                if (CHAT_CONFIG.autoCleanupFromDB && m.id) {
                    remove(ref(rtdb, `messages/${chatId}/${m.id}`)).catch(() => {});
                }
            } else {
                valid.push(m);
            }
        });

        currentMessages = valid;
        renderMessages(valid);
    });
}

/* --------------------------------------------------------------------------
   5. RENDER MESSAGES (GROUPED BUBBLES + REACTIONS + REPLY + QUICK GREETINGS)
   -------------------------------------------------------------------------- */
function renderMessages(messages) {
    const area = document.getElementById('messagesArea');
    const matchCountEl = document.getElementById('inChatMatchCount');
    area.innerHTML = '';

    // Retention Notice Pill
    const notice = document.createElement('div');
    notice.className = 'cchat-retention-pill';
    notice.innerHTML = `<i class="fa-solid fa-hourglass-half"></i> الرسائل بتتمسح تلقائياً بعد <strong>${CHAT_CONFIG.expireAfterDays} أيام</strong>`;
    area.appendChild(notice);

    const list = inChatQuery
        ? messages.filter((m) => (m.content || '').toLowerCase().includes(inChatQuery.toLowerCase()))
        : messages;

    if (matchCountEl) {
        matchCountEl.textContent = inChatQuery ? `${list.length} نتيجة` : '';
    }

    if (list.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'cchat-conv-empty';
        if (inChatQuery) {
            empty.innerHTML = '<i class="fa-solid fa-magnifying-glass"></i><p>مفيش رسايل مطابقة للبحث ده</p>';
        } else {
            empty.innerHTML = `
                <div class="cchat-conv-empty-orb"><i class="fa-solid fa-mug-hot"></i></div>
                <h4>قول يا مسا وابدأ الكلام!</h4>
                <p>اضغط على أي تحية سريعة عشان تبعتها فوراً:</p>
                <div class="cchat-quick-greetings">
                    ${CHAT_CONFIG.quickGreetings.map((g) => `<button type="button" class="cchat-greeting-chip" data-quick-greet="${esc(g)}">${esc(g)}</button>`).join('')}
                </div>
            `;
            empty.querySelectorAll('[data-quick-greet]').forEach((btn) => {
                btn.addEventListener('click', () => sendCurrentMessage(btn.getAttribute('data-quick-greet')));
            });
        }
        area.appendChild(empty);
        return;
    }

    const chatId = getChatId(currentUser.uid, currentChatUserId);
    let lastDateStr = '';
    let prevSenderId = null;
    let prevTs = 0;

    list.forEach((msg) => {
        const isMe = msg.senderId === currentUser.uid;
        const msgMs = getMsgTimeMs(msg.timestamp);
        const msgDate = new Date(msgMs);
        const dateStr = msgDate.toDateString();

        if (dateStr !== lastDateStr) {
            const sep = document.createElement('div');
            sep.className = 'cchat-date-sep';
            const today = new Date().toDateString();
            const yest = new Date(Date.now() - 86400000).toDateString();
            const label = dateStr === today ? 'النهاردة' : dateStr === yest ? 'إمبارح' : msgDate.toLocaleDateString('ar-EG', { day: 'numeric', month: 'long' });
            sep.innerHTML = `<span>${label}</span>`;
            area.appendChild(sep);
            lastDateStr = dateStr;
            prevSenderId = null;
        }

        const isGrouped = prevSenderId === msg.senderId && (msgMs - prevTs) < 180000;
        prevSenderId = msg.senderId;
        prevTs = msgMs;

        const timeStr = msgDate.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });

        const replyHtml = msg.replyTo
            ? `<div class="cchat-quote"><strong>${esc(msg.replyTo.senderName)}</strong><span>${esc(msg.replyTo.content)}</span></div>`
            : '';

        const reactionsObj = msg.reactions || {};
        const reactIcons = Object.values(reactionsObj);
        const reactHtml = reactIcons.length > 0
            ? `<div class="cchat-react-pill">${[...new Set(reactIcons)].slice(0, 3).join('')}${reactIcons.length > 1 ? ` <b>${reactIcons.length}</b>` : ''}</div>`
            : '';

        const row = document.createElement('div');
        row.className = `cchat-msg-row ${isMe ? 'is-me' : 'is-peer'} ${isGrouped ? 'is-grouped' : ''}`;
        row.innerHTML = `
            <div class="cchat-bubble ${isMe ? 'sent' : 'received'}">
                ${replyHtml}
                <div class="cchat-text">${linkify(msg.content || '', inChatQuery)}</div>
                <div class="cchat-meta">
                    <span>${timeStr}</span>
                    ${isMe ? '<i class="fa-solid fa-check-double"></i>' : ''}
                </div>
                ${reactHtml}
            </div>
            <div class="cchat-msg-actions">
                ${CHAT_CONFIG.enableReactions ? CHAT_CONFIG.quickReactions.map((em) => `<button type="button" class="cchat-act-btn" data-react="${em}" title="تفاعل">${em}</button>`).join('') : ''}
                ${CHAT_CONFIG.enableReply ? '<button type="button" class="cchat-act-btn" data-reply="1" title="رد"><i class="fa-solid fa-reply"></i></button>' : ''}
                <button type="button" class="cchat-act-btn" data-copy="1" title="نسخ"><i class="fa-regular fa-copy"></i></button>
                ${isMe && CHAT_CONFIG.enableDeleteOwnMsg ? '<button type="button" class="cchat-act-btn is-del" data-del="1" title="حذف للجميع"><i class="fa-regular fa-trash-can"></i></button>' : ''}
            </div>
        `;

        // Tap bubble to toggle quick actions (great on mobile!)
        row.querySelector('.cchat-bubble')?.addEventListener('click', (e) => {
            if (e.target.closest('a')) return;
            const wasOpen = row.classList.contains('actions-open');
            document.querySelectorAll('.cchat-msg-row.actions-open').forEach((el) => el.classList.remove('actions-open'));
            if (!wasOpen) row.classList.add('actions-open');
        });

        row.querySelectorAll('[data-react]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const em = btn.getAttribute('data-react');
                const myCurrent = reactionsObj[currentUser.uid];
                const rRef = ref(rtdb, `messages/${chatId}/${msg.id}/reactions/${currentUser.uid}`);
                if (myCurrent === em) remove(rRef).catch(() => {});
                else set(rRef, em).catch(() => {});
                row.classList.remove('actions-open');
            });
        });

        row.querySelector('[data-reply]')?.addEventListener('click', () => {
            row.classList.remove('actions-open');
            setReplyState(msg);
        });

        row.querySelector('[data-copy]')?.addEventListener('click', async () => {
            try {
                await navigator.clipboard.writeText(msg.content || '');
                toast('تم نسخ الرسالة ✓');
            } catch (e) {}
            row.classList.remove('actions-open');
        });

        row.querySelector('[data-del]')?.addEventListener('click', () => {
            if (!confirm('حذف الرسالة دي للجميع؟')) return;
            remove(ref(rtdb, `messages/${chatId}/${msg.id}`)).then(() => toast('تم حذف الرسالة ✓')).catch(() => {});
        });

        area.appendChild(row);
    });

    area.scrollTop = area.scrollHeight;
}

/* --------------------------------------------------------------------------
   6. SEND MESSAGE (TEXT + EMOJI + REPLY — NO IMAGE SEND)
   -------------------------------------------------------------------------- */
async function sendCurrentMessage(overrideText = null) {
    const input = document.getElementById('msgInput');
    const sendBtn = document.getElementById('sendBtn');
    const content = overrideText !== null ? String(overrideText).trim() : input.value.trim();
    if (!content || !currentChatUserId || !currentUser) return;

    if (overrideText === null) {
        input.value = '';
        input.style.height = 'auto';
        sendBtn?.classList.remove('has-text');
        input.focus();
    }
    clearMyTypingState();

    const chatId = getChatId(currentUser.uid, currentChatUserId);
    const payload = {
        senderId: currentUser.uid,
        content: content,
        timestamp: Date.now()
    };
    if (replyingToMsg) payload.replyTo = replyingToMsg;

    clearReplyState();

    try {
        await set(push(ref(rtdb, `messages/${chatId}`)), payload);
        const nowTs = Date.now();
        await update(ref(rtdb, `users/${currentUser.uid}/chats/${currentChatUserId}`), {
            lastMessage: content,
            lastSenderId: currentUser.uid,
            timestamp: nowTs,
            otherUserId: currentChatUserId
        });
        await update(ref(rtdb, `users/${currentChatUserId}/chats/${currentUser.uid}`), {
            lastMessage: content,
            lastSenderId: currentUser.uid,
            timestamp: nowTs,
            otherUserId: currentUser.uid
        });
    } catch (e) {
        toast('مقدرناش نبعت الرسالة دلوقتي');
    }
}

/* --------------------------------------------------------------------------
   7. SEARCH PEOPLE & SEARCH INSIDE CHAT
   -------------------------------------------------------------------------- */
function setupInChatSearch() {
    const toggle = document.getElementById('btnToggleInChatSearch');
    const bar = document.getElementById('inChatSearchBar');
    const input = document.getElementById('inChatSearchInput');
    const close = document.getElementById('closeInChatSearch');

    toggle?.addEventListener('click', () => {
        const show = bar.style.display === 'none';
        bar.style.display = show ? 'flex' : 'none';
        if (show) input.focus();
        else {
            inChatQuery = '';
            input.value = '';
            renderMessages(currentMessages);
        }
    });

    close?.addEventListener('click', () => {
        bar.style.display = 'none';
        inChatQuery = '';
        input.value = '';
        renderMessages(currentMessages);
    });

    input?.addEventListener('input', () => {
        inChatQuery = input.value.trim();
        renderMessages(currentMessages);
    });
}

function setupChatSearch() {
    const input = document.getElementById('chatSearchBox');
    const clearBtn = document.getElementById('clearChatSearchBtn');
    const resultsDiv = document.getElementById('chatSearchResults');
    const loader = document.getElementById('searchLoader');
    let debounceTimer;

    if (!input || !resultsDiv) return;

    document.addEventListener('click', (e) => {
        if (!input.contains(e.target) && !resultsDiv.contains(e.target)) {
            resultsDiv.style.display = 'none';
        }
    });

    clearBtn?.addEventListener('click', () => {
        input.value = '';
        clearBtn.style.display = 'none';
        resultsDiv.style.display = 'none';
        input.focus();
    });

    input.addEventListener('input', function () {
        const term = this.value.trim();
        if (clearBtn) clearBtn.style.display = term ? 'inline-flex' : 'none';
        resultsDiv.style.display = 'none';
        resultsDiv.innerHTML = '';
        clearTimeout(debounceTimer);

        if (!term) {
            if (loader) loader.style.display = 'none';
            return;
        }
        if (loader) loader.style.display = 'inline-block';

        debounceTimer = setTimeout(async () => {
            const res = await searchUsers(term);
            if (loader) loader.style.display = 'none';
            resultsDiv.style.display = 'block';

            if (res.success && res.data.length > 0) {
                const filtered = currentUser ? res.data.filter((u) => u.id !== currentUser.uid) : res.data;
                if (filtered.length === 0) {
                    resultsDiv.innerHTML = '<div class="cchat-search-empty">انت بتدور على نفسك يا ريس؟ 😂</div>';
                    return;
                }
                resultsDiv.innerHTML = filtered.map((u) => `
                    <div class="cchat-search-row" data-open-uid="${u.id}">
                        <img src="${esc(u.profileImage || u.photoURL || 'images/user.png')}" onerror="this.src='images/user.png'">
                        <div>
                            <strong>${esc(u.fullName || 'زبون القهوة')}</strong>
                            <span>${esc(u.educationLevel || u.role || 'زبون القهوة')}</span>
                        </div>
                        <i class="fa-solid fa-paper-plane cchat-search-go"></i>
                    </div>
                `).join('');

                resultsDiv.querySelectorAll('[data-open-uid]').forEach((row) => {
                    row.addEventListener('click', () => {
                        const uid = row.getAttribute('data-open-uid');
                        const found = filtered.find((x) => x.id === uid);
                        resultsDiv.style.display = 'none';
                        input.value = '';
                        if (clearBtn) clearBtn.style.display = 'none';
                        openChat(uid, found);
                    });
                });
            } else {
                resultsDiv.innerHTML = '<div class="cchat-search-empty">مفيش حد بالاسم ده</div>';
            }
        }, 300);
    });
}
