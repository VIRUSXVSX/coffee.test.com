/* ==========================================================================
   القهوة يا معلم (coffee.com) — Smart Notifications Engine (notifications.js)
   ==========================================================================
   إعدادات سهلة في مكان واحد — عدّل أي رقم أو خيار من هنا:
   ========================================================================== */

const NOTIFICATIONS_CONFIG = {
    expireAfterDays: 5,       // عدد الأيام قبل مسح الإشعار تلقائياً من قاعدة البيانات (مثلاً 5، 7، 10...)
    autoCleanupFromDB: true,  // true = يمسح الإشعارات القديمة تلقائياً من Firestore
    refreshIntervalSec: 45,   // تحديث تلقائي للإشعارات كل 45 ثانية
    maxDropdownItems: 6,      // عدد الإشعارات في القائمة المنسدلة بالنافبار
    showToastOnNew: true      // إظهار تنبيه لطيف لو وصلك إشعار جديد وأنت فاتح الموقع
};

// Expose config globally so notifications.html shares the exact same setting!
window.COFFEE_NOTIF_CONFIG = NOTIFICATIONS_CONFIG;

let lastKnownUnreadCount = null;
let refreshTimer = null;

document.addEventListener('DOMContentLoaded', () => {
    setupNotificationDropdownUI();
    initNotificationsEngine();
});

function setupNotificationDropdownUI() {
    const wrappers = document.querySelectorAll('.notification-wrapper, .sidebar-notification-wrapper');

    wrappers.forEach((wrapper) => {
        const btn = wrapper.querySelector('button');
        const dropdown = wrapper.querySelector('.notif-dropdown, .sidebar-notif-dropdown');

        if (btn && dropdown) {
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();

                document.querySelectorAll('.notif-dropdown, .sidebar-notif-dropdown').forEach((d) => {
                    if (d !== dropdown) d.classList.remove('active', 'show');
                });
                document.querySelectorAll('.dropdown-content').forEach((d) => d.classList.remove('show'));

                if (dropdown.classList.contains('sidebar-notif-dropdown')) {
                    dropdown.classList.toggle('show');
                } else {
                    dropdown.classList.toggle('active');
                }
            });
        }
    });

    document.addEventListener('click', (e) => {
        document.querySelectorAll('.notif-dropdown, .sidebar-notif-dropdown').forEach((dropdown) => {
            const wrapper = dropdown.closest('.notification-wrapper, .sidebar-notification-wrapper');
            const btn = wrapper ? wrapper.querySelector('button') : null;
            if (!dropdown.contains(e.target) && (!btn || !btn.contains(e.target))) {
                dropdown.classList.remove('active', 'show');
            }
        });
    });
}

function getNotifTimestampMs(ts) {
    if (!ts) return Date.now();
    if (typeof ts.toDate === 'function') return ts.toDate().getTime();
    if (ts.seconds) return ts.seconds * 1000;
    return Number(ts) || Date.now();
}

function formatNotifRelativeTime(ts) {
    const ms = getNotifTimestampMs(ts);
    const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
    if (diffSec < 60) return 'دلوقتي';
    if (diffSec < 3600) return `منذ ${Math.floor(diffSec / 60)} د`;
    if (diffSec < 86400) return `منذ ${Math.floor(diffSec / 3600)} س`;
    return `منذ ${Math.floor(diffSec / 86400)} يوم`;
}

function escapeNotifHtml(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

async function cleanupExpiredNotifications(notifs, authMod) {
    const maxAgeMs = Math.max(1, NOTIFICATIONS_CONFIG.expireAfterDays) * 24 * 60 * 60 * 1000;
    const now = Date.now();
    const active = [];
    const expired = [];

    notifs.forEach((n) => {
        const ageMs = now - getNotifTimestampMs(n.timestamp);
        if (ageMs >= maxAgeMs) expired.push(n);
        else active.push(n);
    });

    if (NOTIFICATIONS_CONFIG.autoCleanupFromDB && expired.length > 0 && authMod.deleteDoc && authMod.doc && authMod.db) {
        // Delete expired notifications quietly in background
        Promise.allSettled(
            expired.map((n) => authMod.deleteDoc(authMod.doc(authMod.db, 'notifications', n.id)))
        ).catch(() => {});
    }

    return active;
}

window.coffeeCleanupExpiredNotifications = cleanupExpiredNotifications;

async function initNotificationsEngine() {
    try {
        const authMod = await import('./auth-service.js');
        if (!authMod || !authMod.auth || !authMod.onAuthStateChanged || !authMod.getNotifications) {
            return;
        }

        authMod.onAuthStateChanged(authMod.auth, (user) => {
            clearInterval(refreshTimer);
            if (user) {
                refreshNotificationsDropdown(authMod);
                refreshTimer = setInterval(
                    () => refreshNotificationsDropdown(authMod),
                    Math.max(15, NOTIFICATIONS_CONFIG.refreshIntervalSec) * 1000
                );
            } else {
                lastKnownUnreadCount = null;
                document.querySelectorAll('.notif-badge').forEach((b) => { b.style.display = 'none'; });
            }
        });
    } catch (err) {
        console.warn('Notifications engine init skipped:', err);
    }
}

async function refreshNotificationsDropdown(authMod) {
    const badges = document.querySelectorAll('.notif-badge');
    const lists = document.querySelectorAll('.notif-list-mini');

    try {
        const res = await authMod.getNotifications();
        if (!res || !res.success) return;

        const freshNotifs = await cleanupExpiredNotifications(res.data || [], authMod);
        const unreadCount = freshNotifs.filter((n) => !n.read).length;

        // Live toast if new unread notification arrived while browsing
        if (
            NOTIFICATIONS_CONFIG.showToastOnNew &&
            lastKnownUnreadCount !== null &&
            unreadCount > lastKnownUnreadCount &&
            typeof window.coffeeToast === 'function'
        ) {
            window.coffeeToast('وصلك إشعار جديد في القهوة 🔔');
        }
        lastKnownUnreadCount = unreadCount;

        const badgeText = unreadCount > 9 ? '9+' : String(unreadCount);
        badges.forEach((badge) => {
            badge.style.display = unreadCount > 0 ? 'flex' : 'none';
            badge.textContent = badgeText;
            if (unreadCount > 0) {
                badge.style.width = 'auto';
                badge.style.height = 'auto';
                badge.style.padding = '2px 6px';
                badge.style.minWidth = '18px';
                badge.classList.add('pulse-animation');
            } else {
                badge.classList.remove('pulse-animation');
            }
        });

        let html = '';
        if (freshNotifs.length === 0) {
            html = `
                <div style="padding:24px 16px; text-align:center; color:var(--hn-text-muted);">
                    <i class="ri-notification-off-line" style="font-size:1.9rem; display:block; margin-bottom:6px; opacity:0.55;"></i>
                    <span style="font-size:0.86rem; font-weight:600;">الدنيا هادية.. مفيش إشعارات</span>
                </div>`;
        } else {
            const top = freshNotifs.slice(0, NOTIFICATIONS_CONFIG.maxDropdownItems);
            html = top.map((n) => {
                let icon = 'fa-solid fa-bell';
                let color = 'var(--hn-accent)';
                let targetUrl = 'notifications.html';

                if (n.type === 'friend_request') {
                    icon = 'fa-solid fa-user-plus';
                    targetUrl = 'friends-requests.html';
                } else if (n.type === 'game_invite') {
                    icon = 'fa-solid fa-gamepad';
                    color = '#d97706';
                    targetUrl = n.gameType === 'chess' ? `games-chess.html?gameId=${n.gameId}` : `games-xo.html?gameId=${n.gameId}`;
                } else if (n.type === 'request_accepted') {
                    icon = 'fa-solid fa-user-check';
                    color = '#10b981';
                    if (n.friendId) targetUrl = `user.html?uid=${n.friendId}`;
                }

                return `
                    <a href="${targetUrl}" class="mini-notif-item ${n.read ? '' : 'unread'}" data-mini-notif-id="${n.id}" style="text-decoration:none;">
                        <span class="mini-notif-icon-box" style="color:${color};"><i class="${icon}"></i></span>
                        <div class="mini-notif-content">
                            <p>${escapeNotifHtml(n.message)}</p>
                            <span class="mini-notif-time">${formatNotifRelativeTime(n.timestamp)}</span>
                        </div>
                        ${!n.read ? '<span class="coffee-unread-dot" style="width:8px; height:8px;"></span>' : ''}
                    </a>
                `;
            }).join('');
        }

        lists.forEach((list) => {
            list.innerHTML = html;
            list.querySelectorAll('[data-mini-notif-id]').forEach((el) => {
                el.addEventListener('click', () => {
                    const nid = el.getAttribute('data-mini-notif-id');
                    if (nid && authMod.markNotificationRead) {
                        authMod.markNotificationRead(nid).catch(() => {});
                    }
                });
            });
        });
    } catch (err) {
        console.warn('Notification refresh error:', err);
    }
}
