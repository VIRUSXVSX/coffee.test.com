/* ==========================================================================
   القهوة يا معلم (coffee.com) — Unified Posts Engine v2 (posts.js)
   ==========================================================================
   كل منظومة المشاريب (البوستات) في ملف واحد مركزي وسهل التعديل:
   1. إنشاء وتعديل مشروب (Modal لا يُغلق إلا بزر X على الديسكتوب، وقابل للسحب على الموبايل)
      + دعم إرفاق صورة برابط مع معاينة حية + دعم إنشاء استطلاع رأي تفاعلي (Poll)
   2. قائمة الثلاث نقاط (⋯) لكل بوست: معاينة، مشاركة، حفظ، نسخ، تعديل، حذف، إبلاغ
   3. نافذة التعليقات الكبيرة والمتجاوبة (Big Responsive Comments Modal) مع حذف التعليق وإيموجي سريع
   4. نافذة المشاركة والمعاينة السريعة (Share & Preview Modal) مع رابط مباشر لـ post.html?id=...
   5. تحسين كروت البوستات تلقائياً (هاشتاجات قابلة للضغط، روابط، صور، تصويت حي، علامة معدّل)
   ========================================================================== */

import {
  auth,
  db,
  doc,
  addDoc,
  collection,
  onAuthStateChanged,
  createPost as fbCreatePost,
  getPostById,
  getPosts,
  deletePost as fbDeletePost,
  toggleLike as fbToggleLike,
  addComment,
  getComments,
  deleteComment,
  updateDoc,
  serverTimestamp,
  getUserData
} from './auth-service.js';

/* --------------------------------------------------------------------------
   1. CONFIG — عدّل كل إعدادات البوستات من هنا بسهولة
   -------------------------------------------------------------------------- */
const POSTS_CONFIG = {
  collectionName: 'posts',

  // =========================================================================
  // وضع القهوة الحقيقية (REAL CAFE MODE) — غيّرها من هنا في سطر واحد!
  // true  = المشاريب تظهر النهارده بس وتختفي تاني يوم للجميع (زي القهوة الحقيقية!)
  // false = المشاريب تفضل محفوظة عادي في قاعدة البيانات
  // =========================================================================
  realCafeMode: true,
  cafeExpireMode: 'midnight',     // 'midnight' (يتمسح مع بداية اليوم الجديد) أو 'hours' (بعد ساعات محددة)
  cafeExpireHours: 24,            // عدد الساعات لو اخترت 'hours'
  autoDeleteExpiredFromDB: true,  // يمسح مشاريبك المنتهية من Firestore تلقائياً

  maxChars: 2000,
  warnThreshold: 1700,
  draftKey: 'coffee_post_draft_v1',
  bookmarksKey: 'coffee_saved_posts_v1',
  dragCloseThresholdPx: 120,
  placeholder: 'اكتب اللي في بالك يا معلم... شاركنا مزاجك النهارده ☕',
  bgThemes: [
    { id: 'none', label: 'عادي', swatch: 'var(--hn-bg-subtle)' },
    { id: 'espresso', label: 'إسبرسو', swatch: 'linear-gradient(135deg, #2C1810, #6F4E37)' },
    { id: 'caramel', label: 'كراميل', swatch: 'linear-gradient(135deg, #8B5A2B, #D2B48C)' },
    { id: 'mocha', label: 'موكا ليلي', swatch: 'linear-gradient(135deg, #1A120B, #4A3424, #8B5A2B)' },
    { id: 'dawn', label: 'فجر القهوة', swatch: 'linear-gradient(135deg, #6F4E37, #C19A6B, #E6D2B5)' }
  ],
  moods: [
    { id: 'coffee', label: 'قهوة', icon: '☕' },
    { id: 'chat', label: 'فضفضة', icon: '💭' },
    { id: 'football', label: 'كورة', icon: '⚽' },
    { id: 'work', label: 'شغل', icon: '💻' },
    { id: 'laugh', label: 'ضحك', icon: '😂' },
    { id: 'night', label: 'سهرة', icon: '🌙' }
  ],
  quickEmojis: ['☕', '🔥', '😂', '❤️', '👏', '😎', '🤔', '🙌', '✨', '🌙'],
  commentEmojis: ['😂', '❤️', '🔥', '👏', '☕', '👍', '😍', '🙌'],
  quotes: [
    '«يا معلم القهوة السادة بتتعمل للي شاف كتير.. والزيادة للي لسه عنده أمل في بكرة 😂☕»',
    '«القهوجي لما يقولك "ثواني يا بيه" اعرف إنك هتشرب الشاي على الفطار بكرة الصبح 🤣»',
    '«مفيش حاجة اسمها "أنا مش مدمن قهوة".. إنت بس بتتحول لزومبي قبل أول فنجان 🧟‍♂️☕»',
    '«صاحبك اللي بيقولك "حسابك عندي المرة دي" هو نفس الشخص اللي بينسى المحفظة في البيت كل مرة 😂💸»',
    '«أنا في الدومينو بلعب بالعقل.. بس العقل مش معايا النهارده 🎲😅»',
    '«الفرق بين القهوة والمشاكل؟ القهوة بتتعدل بسكر، إنما المشاكل عايزة فنجانين زيادة ☕😂»',
    '«أخطر جملة في تاريخ القهاوي: "تعالى نقعد نص ساعة ونمشي".. وبترجع البيت الفجر 🌙🤣»',
    '«لما صاحبك يقولك "اسمعني بس ومتضحكش" اعرف إنك هتضحك قبل ما يخلص أول كلمة 😂»',
    '«النت لما يفصل في نص دور الدومينو وأنت كسبان.. دي مؤامرة كونية مش عطل فني 📡😤»',
    '«بعض الناس زي الشاي اللي برد.. لازم تسيبهم وتعمل كوباية جديدة ☕😎»',
    '«لو القهوة كانت بتتكلم كانت قالتلك: كفاية يا ابني قلبك بيدق على 180 😂❤️»',
    '«سألوا حكيم القهوة: إيه سر السعادة؟ قالهم: كرسي جنب الشاحن وشاي في الخمسينة 🔌🫖»',
    '«أنا مش كسلان.. أنا بس في وضع توفير الطاقة لحد ما القهوة تنزل 🔋☕»',
    '«الحياة قصيرة.. ماتضيعهاش في شاي خفيف ولا ناس تقيلة 😂✨»',
    '«كل ما أقول هنام بدري، ألاقي نفسي قاعد في القهوة بناقش ليه الديناصورات انقرضت الساعة 3 الفجر 🦖🌙»',
    '«لو ضحكتك طلعت من قلبك النهارده.. اعرف إن الواجب وصل من غير ما تدفع حسابه ☕😄»',
    '«الباسورد بتاعك لو 123456.. حتى القهوجي هيعرف يدخل حسابك يا نجم 😂🔐»',
    '«روق بالك وهات كرسيك.. مفيش مشكلة بتقف قدام فنجان قهوة مظبوطة وشلة رايقة ☕❤️»'
  ]
};

/* --------------------------------------------------------------------------
   2. STATE & HELPERS
   -------------------------------------------------------------------------- */
let currentUser = null;
let currentUserProfile = null;
let modalMode = 'create';
let editingPostId = null;
let selectedMood = null;
let selectedBgStyle = 'none';
let modalsMounted = false;

function getPostTimeMs(post) {
  if (!post || !post.timestamp) return Date.now();
  if (typeof post.timestamp.toDate === 'function') return post.timestamp.toDate().getTime();
  if (post.timestamp.seconds) return post.timestamp.seconds * 1000;
  return Number(post.timestamp) || Date.now();
}

function isPostExpired(post) {
  if (!post) return false;
  const postMs = getPostTimeMs(post);
  const now = Date.now();

  // Global Real Cafe Mode overrides everything
  if (POSTS_CONFIG.realCafeMode) {
    if (POSTS_CONFIG.cafeExpireMode === 'hours') {
      return (now - postMs) >= (POSTS_CONFIG.cafeExpireHours * 3600000);
    }
    // 'midnight': expires as soon as calendar day changes!
    const postDate = new Date(postMs);
    const today = new Date(now);
    return postDate.toDateString() !== today.toDateString();
  }

  // Per-post lifespan when realCafeMode is false
  if (post.lifespan === '6h') {
    return (now - postMs) >= (6 * 3600000);
  }
  if (post.lifespan === 'today') {
    return new Date(postMs).toDateString() !== new Date(now).toDateString();
  }
  return false;
}

function getPostRemainingLabel(post) {
  if (!post) return '';
  const now = Date.now();
  const postMs = getPostTimeMs(post);
  let expireAt = null;

  if (POSTS_CONFIG.realCafeMode) {
    if (POSTS_CONFIG.cafeExpireMode === 'hours') {
      expireAt = postMs + POSTS_CONFIG.cafeExpireHours * 3600000;
    } else {
      const endOfDay = new Date(now);
      endOfDay.setHours(23, 59, 59, 999);
      expireAt = endOfDay.getTime();
    }
  } else if (post.lifespan === '6h') {
    expireAt = postMs + 6 * 3600000;
  } else if (post.lifespan === 'today') {
    const endOfDay = new Date(now);
    endOfDay.setHours(23, 59, 59, 999);
    expireAt = endOfDay.getTime();
  }

  if (!expireAt) return '';
  const leftMs = Math.max(0, expireAt - now);
  const hrs = Math.floor(leftMs / 3600000);
  const mins = Math.floor((leftMs % 3600000) / 60000);
  if (hrs > 0) return `☕ قعدة اليوم · يختفي بعد ${hrs} س ${mins} د`;
  return `☕ قعدة اليوم · يختفي بعد ${Math.max(1, mins)} د`;
}
let isSubmitting = false;
let activeCommentsPostId = null;
let activeCommentsPostAuthorId = null;
const postsCache = new Map();

function notify(msg) {
  if (typeof window.coffeeToast === 'function') {
    window.coffeeToast(msg);
  } else {
    alert(msg);
  }
}

function escapeHtmlSafe(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatRichPostText(rawText) {
  let safe = escapeHtmlSafe(rawText);
  // Clickable URLs
  safe = safe.replace(
    /(https?:\/\/[^\s<]+)/g,
    '<a href="$1" target="_blank" rel="noopener noreferrer" class="coffee-inline-link">$1</a>'
  );
  // Clickable #hashtags
  safe = safe.replace(
    /(^|\s)(#[\u0600-\u06FFa-zA-Z0-9_]+)/g,
    '$1<button type="button" class="coffee-hashtag-chip" data-hashtag="$2">$2</button>'
  );
  return safe;
}

function formatRelativeTime(ts) {
  if (!ts) return 'دلوقتي';
  const date = typeof ts.toDate === 'function' ? ts.toDate() : new Date(ts.seconds ? ts.seconds * 1000 : ts);
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSec < 60) return 'دلوقتي';
  if (diffSec < 3600) return `منذ ${Math.floor(diffSec / 60)} د`;
  if (diffSec < 86400) return `منذ ${Math.floor(diffSec / 3600)} س`;
  if (diffSec < 604800) return `منذ ${Math.floor(diffSec / 86400)} يوم`;
  return date.toLocaleDateString('ar-EG', { year: 'numeric', month: 'short', day: 'numeric' });
}

function getPostShareUrl(postId) {
  const base = window.location.href.split('?')[0].split('#')[0];
  const dir = base.substring(0, base.lastIndexOf('/') + 1);
  return `${dir}post.html?id=${encodeURIComponent(postId)}`;
}

function getUserSettings() {
  try {
    return JSON.parse(localStorage.getItem('coffee_user_settings') || '{}') || {};
  } catch (e) {
    return {};
  }
}

function getSavedPostIds() {
  try {
    const arr = JSON.parse(localStorage.getItem(POSTS_CONFIG.bookmarksKey) || '[]');
    return Array.isArray(arr) ? arr : [];
  } catch (e) {
    return [];
  }
}

function savePostIds(ids) {
  try {
    localStorage.setItem(POSTS_CONFIG.bookmarksKey, JSON.stringify(ids));
  } catch (e) { }
  updateSavedCountBadge();
}

function updateSavedCountBadge() {
  const badge = document.getElementById('savedPostsCount');
  if (badge) badge.textContent = String(getSavedPostIds().length);
}

/* --------------------------------------------------------------------------
   3. AUTH SYNC & POSTS CACHE
   -------------------------------------------------------------------------- */
onAuthStateChanged(auth, async (user) => {
  currentUser = user || null;
  if (user) {
    try {
      const res = await getUserData(user.uid);
      if (res && res.success && res.data) {
        currentUserProfile = res.data;
      }
    } catch (e) { }
    syncModalAuthor();
  }
  refreshPostsMetadataCache();
});

async function refreshPostsMetadataCache() {
  try {
    const res = await getPosts();
    if (res && res.success && Array.isArray(res.data)) {
      res.data.forEach((p) => {
        postsCache.set(p.id, p);
        // Auto-delete expired posts (and their comments) permanently from Firestore for storage saving!
        if (
          POSTS_CONFIG.autoDeleteExpiredFromDB &&
          currentUser &&
          isPostExpired(p)
        ) {
          fbDeletePost(p.id).then((delRes) => {
            if (delRes && delRes.success) {
              postsCache.delete(p.id);
              const saved = getSavedPostIds();
              if (saved.includes(p.id)) {
                savePostIds(saved.filter((id) => id !== p.id));
              }
            }
          }).catch(() => { });
        }
      });
      enhanceAllPostCardsOnPage();
    }
  } catch (e) { }
}

function syncModalAuthor() {
  const photo =
    (currentUserProfile && currentUserProfile.profileImage) ||
    (currentUser && currentUser.photoURL) ||
    'images/user.png';
  const display =
    (currentUserProfile && currentUserProfile.fullName) ||
    (currentUser && currentUser.displayName) ||
    'المعلم';

  const img = document.getElementById('coffeePmAvatar');
  const name = document.getElementById('coffeePmAuthorName');
  if (img) img.src = photo;
  if (name) name.textContent = display;

  const cImg = document.getElementById('coffeeCmMyAvatar');
  if (cImg) cImg.src = photo;
}

/* --------------------------------------------------------------------------
   4. MOUNT MODALS (COMPOSER + BIG COMMENTS + SHARE/PREVIEW + LIGHTBOX)
   -------------------------------------------------------------------------- */
function ensureModalsMounted() {
  if (modalsMounted || document.getElementById('coffeePostModalBackdrop')) return;
  modalsMounted = true;

  const moodsHTML = POSTS_CONFIG.moods
    .map((m) => `<button type="button" class="coffee-pm-mood-chip" data-mood="${m.id}">${m.icon} ${m.label}</button>`)
    .join('');

  const emojisHTML = POSTS_CONFIG.quickEmojis
    .map((em) => `<button type="button" class="coffee-pm-emoji-btn" data-emoji="${em}" title="إضافة ${em}">${em}</button>`)
    .join('');

  const commentEmojisHTML = POSTS_CONFIG.commentEmojis
    .map((em) => `<button type="button" class="coffee-cm-emoji-chip" data-cm-emoji="${em}">${em}</button>`)
    .join('');

  const wrapper = document.createElement('div');
  wrapper.innerHTML = `
    <!-- A. CREATE / EDIT POST COMPOSER MODAL (Locked on Desktop until X, Draggable on Mobile) -->
    <div class="coffee-post-modal-backdrop" id="coffeePostModalBackdrop" aria-hidden="true">
      <div class="coffee-post-modal" id="coffeePostModal" role="dialog" aria-modal="true" aria-labelledby="coffeePmTitle">
        <div class="coffee-sheet-drag-zone" id="coffeeSheetDragZone" title="اسحب للأسفل للإغلاق">
          <div class="coffee-sheet-drag-handle"></div>
        </div>

        <div class="coffee-pm-header">
          <h3 class="coffee-pm-title" id="coffeePmTitle">
            <i class="fa-solid fa-mug-hot"></i>
            <span id="coffeePmTitleText">نزّل مشروب جديد</span>
          </h3>
          <button type="button" class="coffee-pm-close" id="coffeePmCloseBtn" aria-label="إغلاق النافذة" title="إغلاق">
            <i class="fa-solid fa-xmark"></i>
          </button>
        </div>

        <div class="coffee-pm-body">
          <div class="coffee-pm-author-row">
            <div class="coffee-pm-author-meta">
              <img id="coffeePmAvatar" src="images/user.png" alt="صورة المستخدم">
              <div>
                <div class="coffee-pm-author-name" id="coffeePmAuthorName">المعلم</div>
                <div style="font-size:0.76rem; color:var(--hn-text-muted);">هيظهر لكل الشلة في الصالة</div>
              </div>
            </div>
            <span class="coffee-pm-draft-badge" id="coffeePmDraftBadge">تم حفظ المسودة ✓</span>
          </div>

          <textarea
            id="coffeePmTextarea"
            class="coffee-pm-textarea"
            maxlength="${POSTS_CONFIG.maxChars}"
            placeholder="${POSTS_CONFIG.placeholder}"></textarea>

          <!-- Extra Tools: Image Link & Poll Toggle -->
          <div class="coffee-pm-attach-bar">
            <button type="button" class="coffee-pm-tool-toggle" id="coffeeToggleImgBtn">
              <i class="fa-regular fa-image"></i> إرفاق صورة
            </button>
            <button type="button" class="coffee-pm-tool-toggle" id="coffeeTogglePollBtn">
              <i class="fa-solid fa-square-poll-horizontal"></i> استطلاع رأي
            </button>
          </div>

          <!-- Optional Image URL Box -->
          <div class="coffee-pm-extra-panel" id="coffeePmImagePanel" style="display:none;">
            <input type="url" id="coffeePmImageInput" class="coffee-pm-small-input" placeholder="حط رابط الصورة هنا (https://...)" dir="ltr">
            <div id="coffeePmImagePreviewWrap" style="display:none; margin-top:8px; position:relative;">
              <img id="coffeePmImagePreview" src="" alt="معاينة الصورة" style="max-height:190px; width:100%; object-fit:cover; border-radius:12px; border:1px solid var(--hn-border-soft);">
            </div>
          </div>

          <!-- Optional Poll Builder Box -->
          <div class="coffee-pm-extra-panel" id="coffeePmPollPanel" style="display:none;">
            <input type="text" id="coffeePmPollQuestion" class="coffee-pm-small-input" placeholder="سؤال التصويت (مثال: أحلى مشروب في السهرة؟)">
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-top:8px;">
              <input type="text" class="coffee-pm-small-input coffee-poll-opt" placeholder="اختيار 1 (قهوة تركي ☕)">
              <input type="text" class="coffee-pm-small-input coffee-poll-opt" placeholder="اختيار 2 (شاي في الخمسينة)">
              <input type="text" class="coffee-pm-small-input coffee-poll-opt" placeholder="اختيار 3 (اختياري)">
              <input type="text" class="coffee-pm-small-input coffee-poll-opt" placeholder="اختيار 4 (اختياري)">
            </div>
          </div>

          <!-- Post Options: Colored Background, Disable Comments, Lifespan -->
          <div class="coffee-pm-options-box">
            <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
              <span style="font-size:0.78rem; font-weight:800; color:var(--hn-text-muted);">خلفية المشروب:</span>
              <div class="coffee-bg-swatches" id="coffeePmBgSwatches">
                ${POSTS_CONFIG.bgThemes.map((b) => `<button type="button" class="coffee-bg-swatch ${b.id === 'none' ? 'active' : ''}" data-bg-style="${b.id}" title="${b.label}" style="background:${b.swatch};"></button>`).join('')}
              </div>
            </div>

            <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:10px;">
              <label style="display:inline-flex; align-items:center; gap:7px; font-size:0.8rem; font-weight:700; color:var(--hn-text-secondary); cursor:pointer;">
                <input type="checkbox" id="coffeePmDisableComments">
                <span>🔒 قفل التلقيح (تعطيل التعليقات)</span>
              </label>

              ${POSTS_CONFIG.realCafeMode ? `
                <span class="coffee-cafe-pill-mini">☕ وضع القهوة الحقيقية · يختفي آخر اليوم</span>
              ` : `
                <select id="coffeePmLifespan" class="coffee-pm-small-input" style="width:auto; padding:5px 10px; font-size:0.78rem;">
                  <option value="permanent">📌 محفوظ دائم</option>
                  <option value="today">☕ قعدة النهارده بس</option>
                  <option value="6h">⏳ يختفي بعد 6 ساعات</option>
                </select>
              `}
            </div>
          </div>

          <div>
            <div style="font-size:0.76rem; font-weight:700; color:var(--hn-text-muted); margin-bottom:7px;">اختر مود المشروب (اختياري)</div>
            <div class="coffee-pm-moods" id="coffeePmMoods">${moodsHTML}</div>
          </div>

          <div class="coffee-pm-emojis" id="coffeePmEmojis">${emojisHTML}</div>
        </div>

        <div class="coffee-pm-footer">
          <span class="coffee-pm-counter" id="coffeePmCounter">0 / ${POSTS_CONFIG.maxChars}</span>
          <button type="button" class="coffee-pm-publish-btn" id="coffeePmSubmitBtn">
            <i class="fa-solid fa-paper-plane"></i>
            <span id="coffeePmSubmitText">انشر المشروب</span>
          </button>
        </div>
      </div>
    </div>

    <!-- B. BIG RESPONSIVE COMMENTS MODAL -->
    <div class="coffee-big-modal-backdrop" id="coffeeCommentsBackdrop" aria-hidden="true">
      <div class="coffee-comments-modal" id="coffeeCommentsModal" role="dialog" aria-modal="true" aria-label="التلقيح والتعليقات">
        <div class="coffee-sheet-drag-zone" id="coffeeCommentsDragZone">
          <div class="coffee-sheet-drag-handle"></div>
        </div>

        <div class="coffee-cm-header">
          <div class="coffee-cm-header-title">
            <i class="fa-regular fa-comments"></i>
            <span>التلقيح والتعليقات</span>
            <span class="coffee-cm-count-pill" id="coffeeCmCountBadge">0</span>
          </div>
          <div style="display:flex; align-items:center; gap:8px;">
            <a href="#" id="coffeeCmOpenPageLink" class="coffee-cm-open-post-btn" title="فتح المشروب في صفحة كاملة">
              <i class="fa-solid fa-up-right-from-square"></i>
              <span>صفحة البوست</span>
            </a>
            <button type="button" class="coffee-pm-close" id="coffeeCmCloseBtn" aria-label="إغلاق">
              <i class="fa-solid fa-xmark"></i>
            </button>
          </div>
        </div>

        <!-- Original Post Context Card -->
        <div class="coffee-cm-post-preview" id="coffeeCmPostPreview"></div>

        <!-- Scrollable Comments Thread -->
        <div class="coffee-cm-list" id="coffeeCmList"></div>

        <!-- Bottom Composer -->
        <div class="coffee-cm-composer">
          <div class="coffee-cm-emoji-bar">${commentEmojisHTML}</div>
          <div class="coffee-cm-input-row">
            <img id="coffeeCmMyAvatar" src="images/user.png" alt="صورة حسابي">
            <textarea id="coffeeCmInput" rows="1" placeholder="لقّح بالكلام يا معلم... (اضغط Enter للإرسال)"></textarea>
            <button type="button" class="coffee-cm-send-btn" id="coffeeCmSendBtn" aria-label="إرسال التعليق">
              <i class="fa-solid fa-paper-plane"></i>
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- C. SHARE & PREVIEW MODAL -->
    <div class="coffee-big-modal-backdrop" id="coffeeShareBackdrop" aria-hidden="true">
      <div class="coffee-share-modal" role="dialog" aria-modal="true" aria-label="مشاركة المشروب">
        <div class="coffee-cm-header">
          <div class="coffee-cm-header-title">
            <i class="fa-solid fa-share-nodes"></i>
            <span>مشاركة المشروب ومعاينته</span>
          </div>
          <button type="button" class="coffee-pm-close" id="coffeeShareCloseBtn" aria-label="إغلاق">
            <i class="fa-solid fa-xmark"></i>
          </button>
        </div>

        <div class="coffee-share-body">
          <div class="coffee-share-preview-box" id="coffeeSharePreviewBox"></div>

          <div class="coffee-share-url-row">
            <input type="text" id="coffeeShareUrlInput" readonly dir="ltr">
            <button type="button" class="btn-primary" id="coffeeCopyShareUrlBtn">
              <i class="fa-regular fa-copy"></i> نسخ الرابط
            </button>
          </div>

          <div class="coffee-share-platforms" id="coffeeSharePlatforms"></div>

          <a href="#" id="coffeeOpenFullPostBtn" class="coffee-open-full-post-cta">
            <i class="fa-solid fa-eye"></i> فتح ومعاينة صفحة المشروب الكاملة
          </a>
        </div>
      </div>
    </div>

    <!-- D. IMAGE LIGHTBOX -->
    <div class="coffee-big-modal-backdrop" id="coffeeLightboxBackdrop" aria-hidden="true" style="z-index:1650;">
      <button type="button" class="coffee-pm-close" id="coffeeLightboxClose" style="position:fixed; top:20px; left:20px; z-index:1660; background:#fff; color:#2C1810;">
        <i class="fa-solid fa-xmark"></i>
      </button>
      <img id="coffeeLightboxImg" src="" alt="صورة مكبرة" style="max-width:92vw; max-height:88vh; border-radius:16px; box-shadow:0 24px 64px rgba(0,0,0,0.6); object-fit:contain;">
    </div>
  `;

  while (wrapper.firstChild) {
    document.body.appendChild(wrapper.firstChild);
  }

  bindComposerEvents();
  bindCommentsModalEvents();
  bindShareAndLightboxEvents();
  syncModalAuthor();
}

/* --------------------------------------------------------------------------
   5. COMPOSER MODAL LOGIC
   -------------------------------------------------------------------------- */
function attachMobileSheetDrag(modalEl, zones, onClose) {
  let startY = 0;
  let currentY = 0;
  let dragging = false;

  function start(e) {
    if (window.innerWidth > 768) return;
    if (e.target.closest('button, a, input, textarea')) return;
    startY = e.touches[0].clientY;
    currentY = startY;
    dragging = true;
    modalEl.classList.add('is-dragging');
  }

  function move(e) {
    if (!dragging) return;
    currentY = e.touches[0].clientY;
    const delta = currentY - startY;
    if (delta > 0) {
      e.preventDefault();
      modalEl.style.transform = `translateY(${delta}px)`;
    }
  }

  function end() {
    if (!dragging) return;
    dragging = false;
    modalEl.classList.remove('is-dragging');
    const delta = currentY - startY;
    if (delta >= POSTS_CONFIG.dragCloseThresholdPx) {
      modalEl.style.transform = 'translateY(100%)';
      setTimeout(() => {
        onClose();
        modalEl.style.transform = '';
      }, 180);
    } else {
      modalEl.style.transform = '';
    }
  }

  zones.forEach((z) => {
    if (!z) return;
    z.addEventListener('touchstart', start, { passive: true });
    z.addEventListener('touchmove', move, { passive: false });
    z.addEventListener('touchend', end);
  });
}

function bindComposerEvents() {
  const backdrop = document.getElementById('coffeePostModalBackdrop');
  const modal = document.getElementById('coffeePostModal');
  const closeBtn = document.getElementById('coffeePmCloseBtn');
  const textarea = document.getElementById('coffeePmTextarea');
  const submitBtn = document.getElementById('coffeePmSubmitBtn');
  const dragZone = document.getElementById('coffeeSheetDragZone');
  const header = modal.querySelector('.coffee-pm-header');

  const toggleImgBtn = document.getElementById('coffeeToggleImgBtn');
  const togglePollBtn = document.getElementById('coffeeTogglePollBtn');
  const imgPanel = document.getElementById('coffeePmImagePanel');
  const pollPanel = document.getElementById('coffeePmPollPanel');
  const imgInput = document.getElementById('coffeePmImageInput');
  const imgPreviewWrap = document.getElementById('coffeePmImagePreviewWrap');
  const imgPreview = document.getElementById('coffeePmImagePreview');

  // Desktop locked until X button
  closeBtn.addEventListener('click', closePostModal);
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) {
      modal.style.transform = window.innerWidth <= 768 ? 'translateY(8px)' : 'scale(1.015)';
      setTimeout(() => { modal.style.transform = ''; }, 140);
    }
  });

  toggleImgBtn.addEventListener('click', () => {
    const show = imgPanel.style.display === 'none';
    imgPanel.style.display = show ? 'block' : 'none';
    toggleImgBtn.classList.toggle('active', show);
  });

  togglePollBtn.addEventListener('click', () => {
    const show = pollPanel.style.display === 'none';
    pollPanel.style.display = show ? 'block' : 'none';
    togglePollBtn.classList.toggle('active', show);
  });

  imgInput.addEventListener('input', () => {
    const url = imgInput.value.trim();
    if (url && /^https?:\/\/.+/i.test(url)) {
      imgPreview.src = url;
      imgPreviewWrap.style.display = 'block';
    } else {
      imgPreviewWrap.style.display = 'none';
    }
  });

  let draftTimer = null;
  textarea.addEventListener('input', () => {
    updateCounter();
    textarea.style.height = 'auto';
    textarea.style.height = Math.max(150, Math.min(320, textarea.scrollHeight)) + 'px';

    if (modalMode === 'create' && getUserSettings().autoSaveDrafts !== false) {
      clearTimeout(draftTimer);
      draftTimer = setTimeout(() => {
        try {
          if (textarea.value.trim()) {
            localStorage.setItem(POSTS_CONFIG.draftKey, textarea.value);
            document.getElementById('coffeePmDraftBadge')?.classList.add('visible');
          } else {
            localStorage.removeItem(POSTS_CONFIG.draftKey);
            document.getElementById('coffeePmDraftBadge')?.classList.remove('visible');
          }
        } catch (e) { }
      }, 400);
    }
  });

  textarea.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && getUserSettings().ctrlEnterPublish !== false) {
      e.preventDefault();
      handleModalSubmit();
    }
  });

  // Background Theme Swatches
  document.querySelectorAll('#coffeePmBgSwatches .coffee-bg-swatch').forEach((sw) => {
    sw.addEventListener('click', () => {
      selectedBgStyle = sw.getAttribute('data-bg-style') || 'none';
      document.querySelectorAll('#coffeePmBgSwatches .coffee-bg-swatch').forEach((s) => s.classList.remove('active'));
      sw.classList.add('active');
    });
  });

  // Mood Chips
  document.querySelectorAll('#coffeePmMoods .coffee-pm-mood-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      const moodId = chip.getAttribute('data-mood');
      if (selectedMood === moodId) {
        selectedMood = null;
        chip.classList.remove('active');
      } else {
        selectedMood = moodId;
        document.querySelectorAll('#coffeePmMoods .coffee-pm-mood-chip').forEach((c) => c.classList.remove('active'));
        chip.classList.add('active');
      }
    });
  });

  document.querySelectorAll('#coffeePmEmojis .coffee-pm-emoji-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const em = btn.getAttribute('data-emoji');
      const start = textarea.selectionStart || textarea.value.length;
      const end = textarea.selectionEnd || textarea.value.length;
      textarea.value = textarea.value.substring(0, start) + em + textarea.value.substring(end);
      textarea.selectionStart = textarea.selectionEnd = start + em.length;
      textarea.dispatchEvent(new Event('input'));
      textarea.focus();
    });
  });

  submitBtn.addEventListener('click', handleModalSubmit);
  attachMobileSheetDrag(modal, [dragZone, header], closePostModal);
}

function updateCounter() {
  const textarea = document.getElementById('coffeePmTextarea');
  const counter = document.getElementById('coffeePmCounter');
  if (!textarea || !counter) return;
  const len = textarea.value.length;
  counter.textContent = `${len} / ${POSTS_CONFIG.maxChars}`;
  counter.classList.toggle('is-warn', len >= POSTS_CONFIG.warnThreshold && len < POSTS_CONFIG.maxChars);
  counter.classList.toggle('is-limit', len >= POSTS_CONFIG.maxChars);
}

function openCreateModal() {
  if (!currentUser) {
    notify('سجّل دخولك الأول عشان تنزّل مشروب!');
    setTimeout(() => { window.location.href = 'login.html'; }, 700);
    return;
  }
  ensureModalsMounted();
  syncModalAuthor();
  modalMode = 'create';
  editingPostId = null;
  selectedMood = null;
  selectedBgStyle = 'none';
  document.querySelectorAll('#coffeePmBgSwatches .coffee-bg-swatch').forEach((s) => {
    s.classList.toggle('active', s.getAttribute('data-bg-style') === 'none');
  });
  const disCom = document.getElementById('coffeePmDisableComments');
  if (disCom) disCom.checked = false;

  document.getElementById('coffeePmTitleText').textContent = 'نزّل مشروب جديد';
  document.getElementById('coffeePmSubmitText').textContent = 'انشر المشروب';
  document.getElementById('coffeePmImageInput').value = '';
  document.getElementById('coffeePmImagePreviewWrap').style.display = 'none';
  document.getElementById('coffeePmImagePanel').style.display = 'none';
  document.getElementById('coffeeToggleImgBtn').classList.remove('active');
  document.getElementById('coffeePmPollPanel').style.display = 'none';
  document.getElementById('coffeeTogglePollBtn').classList.remove('active');
  document.getElementById('coffeePmPollQuestion').value = '';
  document.querySelectorAll('.coffee-poll-opt').forEach((i) => { i.value = ''; });

  const textarea = document.getElementById('coffeePmTextarea');
  try {
    const savedDraft = localStorage.getItem(POSTS_CONFIG.draftKey) || '';
    textarea.value = savedDraft;
    document.getElementById('coffeePmDraftBadge')?.classList.toggle('visible', !!savedDraft.trim());
  } catch (e) {
    textarea.value = '';
  }

  document.querySelectorAll('#coffeePmMoods .coffee-pm-mood-chip').forEach((c) => c.classList.remove('active'));
  updateCounter();

  const backdrop = document.getElementById('coffeePostModalBackdrop');
  backdrop.classList.add('open');
  backdrop.setAttribute('aria-hidden', 'false');
  document.body.classList.add('coffee-scroll-locked');
  setTimeout(() => textarea.focus(), 120);
}

function openEditModal(postId, existingContent = '') {
  if (!currentUser || !postId) return;
  ensureModalsMounted();
  syncModalAuthor();
  modalMode = 'edit';
  editingPostId = postId;

  const cached = postsCache.get(postId);
  const textToUse = existingContent || (cached && cached.content) || '';

  document.getElementById('coffeePmTitleText').textContent = 'تعديل المشروب';
  document.getElementById('coffeePmSubmitText').textContent = 'حفظ التعديل';

  const imgInput = document.getElementById('coffeePmImageInput');
  const imgPanel = document.getElementById('coffeePmImagePanel');
  const existingImg = (cached && cached.imageUrl) || '';
  imgInput.value = existingImg;
  if (existingImg) {
    imgPanel.style.display = 'block';
    document.getElementById('coffeePmImagePreview').src = existingImg;
    document.getElementById('coffeePmImagePreviewWrap').style.display = 'block';
  } else {
    imgPanel.style.display = 'none';
    document.getElementById('coffeePmImagePreviewWrap').style.display = 'none';
  }
  document.getElementById('coffeePmPollPanel').style.display = 'none';

  const textarea = document.getElementById('coffeePmTextarea');
  textarea.value = textToUse;
  document.getElementById('coffeePmDraftBadge')?.classList.remove('visible');
  updateCounter();

  const backdrop = document.getElementById('coffeePostModalBackdrop');
  backdrop.classList.add('open');
  backdrop.setAttribute('aria-hidden', 'false');
  document.body.classList.add('coffee-scroll-locked');
  setTimeout(() => textarea.focus(), 120);
}

function closePostModal() {
  const backdrop = document.getElementById('coffeePostModalBackdrop');
  const modal = document.getElementById('coffeePostModal');
  if (!backdrop) return;
  backdrop.classList.remove('open');
  backdrop.setAttribute('aria-hidden', 'true');
  if (modal) modal.style.transform = '';
  document.body.classList.remove('coffee-scroll-locked');
}

/* --------------------------------------------------------------------------
   6. BIG RESPONSIVE COMMENTS MODAL
   -------------------------------------------------------------------------- */
function bindCommentsModalEvents() {
  const backdrop = document.getElementById('coffeeCommentsBackdrop');
  const modal = document.getElementById('coffeeCommentsModal');
  const closeBtn = document.getElementById('coffeeCmCloseBtn');
  const dragZone = document.getElementById('coffeeCommentsDragZone');
  const input = document.getElementById('coffeeCmInput');
  const sendBtn = document.getElementById('coffeeCmSendBtn');

  closeBtn.addEventListener('click', closeCommentsModal);
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) closeCommentsModal();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && backdrop.classList.contains('open')) {
      closeCommentsModal();
    }
  });

  document.querySelectorAll('.coffee-cm-emoji-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      const em = chip.getAttribute('data-cm-emoji');
      input.value += em;
      input.focus();
    });
  });

  input.addEventListener('input', () => {
    input.style.height = 'auto';
    input.style.height = Math.min(110, input.scrollHeight) + 'px';
  });

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submitModalComment();
    }
  });

  sendBtn.addEventListener('click', submitModalComment);
  attachMobileSheetDrag(modal, [dragZone], closeCommentsModal);
}

async function openCommentsModal(postId) {
  if (!postId) return;
  ensureModalsMounted();
  syncModalAuthor();
  activeCommentsPostId = postId;

  const backdrop = document.getElementById('coffeeCommentsBackdrop');
  const previewBox = document.getElementById('coffeeCmPostPreview');
  const listEl = document.getElementById('coffeeCmList');
  const openPageLink = document.getElementById('coffeeCmOpenPageLink');

  openPageLink.href = `post.html?id=${encodeURIComponent(postId)}`;
  previewBox.innerHTML = `<div style="color:var(--hn-text-muted); font-size:0.86rem;"><i class="fa-solid fa-spinner fa-spin"></i> بنجيب المشروب...</div>`;
  listEl.innerHTML = `<div style="text-align:center; padding:36px; color:var(--hn-text-muted);"><i class="fa-solid fa-spinner fa-spin fa-lg"></i><p style="margin-top:8px;">تحميل التلقيح...</p></div>`;

  backdrop.classList.add('open');
  backdrop.setAttribute('aria-hidden', 'false');
  document.body.classList.add('coffee-scroll-locked');

  // Load post summary
  let post = postsCache.get(postId);
  if (!post) {
    const pRes = await getPostById(postId);
    if (pRes && pRes.success) {
      post = pRes.data;
      postsCache.set(postId, post);
    }
  }

  if (post) {
    activeCommentsPostAuthorId = post.authorId;
    const authorHref = currentUser && post.authorId === currentUser.uid ? 'profile.html' : `user.html?uid=${post.authorId}`;
    previewBox.innerHTML = `
      <div class="coffee-cm-post-author">
        <a href="${authorHref}" style="display:flex; align-items:center; gap:10px; text-decoration:none;">
          <img src="${escapeHtmlSafe(post.authorImage || 'images/user.png')}" alt="">
          <div>
            <strong>${escapeHtmlSafe(post.authorName || 'زبون القهوة')}</strong>
            <span>${formatRelativeTime(post.timestamp)}</span>
          </div>
        </a>
      </div>
      <div class="coffee-cm-post-text">${formatRichPostText(post.content || '')}</div>
    `;
  } else {
    previewBox.innerHTML = '';
  }

  await reloadModalComments(postId);
  setTimeout(() => document.getElementById('coffeeCmInput')?.focus(), 120);
}

async function reloadModalComments(postId) {
  const listEl = document.getElementById('coffeeCmList');
  const countBadge = document.getElementById('coffeeCmCountBadge');
  if (!listEl) return;

  const res = await getComments(postId);
  const comments = (res && res.success && Array.isArray(res.data)) ? res.data : [];
  if (countBadge) countBadge.textContent = String(comments.length);

  // Sync underlying post card comment counter if visible
  const cardStats = document.querySelector(`#post-${postId} .stats-comments`);
  if (cardStats) {
    cardStats.textContent = comments.length > 0 ? `${comments.length} تلقيح` : '';
  }

  if (comments.length === 0) {
    listEl.innerHTML = `
      <div class="coffee-cm-empty">
        <i class="fa-regular fa-comment-dots"></i>
        <h4>مفيش تلقيح لسه!</h4>
        <p>كن أول واحد يرد ويلقّح بالكلام على المشروب ده ☕</p>
      </div>
    `;
    return;
  }

  listEl.innerHTML = comments
    .map((c) => {
      const canDelete =
        currentUser &&
        (c.authorId === currentUser.uid || activeCommentsPostAuthorId === currentUser.uid);
      const profileUrl =
        currentUser && c.authorId === currentUser.uid ? 'profile.html' : `user.html?uid=${c.authorId}`;
      return `
        <div class="coffee-cm-item" data-comment-id="${c.id}">
          <a href="${profileUrl}" class="coffee-cm-item-avatar">
            <img src="${escapeHtmlSafe(c.authorImage || 'images/user.png')}" alt="" onerror="this.src='images/user.png'">
          </a>
          <div class="coffee-cm-item-bubble">
            <div class="coffee-cm-item-top">
              <a href="${profileUrl}" class="coffee-cm-item-name">${escapeHtmlSafe(c.authorName || 'زبون')}</a>
              <div style="display:flex; align-items:center; gap:8px;">
                <span class="coffee-cm-item-time">${formatRelativeTime(c.timestamp)}</span>
                ${canDelete ? `<button type="button" class="coffee-cm-del-btn" data-del-comment="${c.id}" title="حذف التعليق"><i class="fa-regular fa-trash-can"></i></button>` : ''}
              </div>
            </div>
            <div class="coffee-cm-item-text">${formatRichPostText(c.content)}</div>
          </div>
        </div>
      `;
    })
    .join('');

  listEl.querySelectorAll('[data-del-comment]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const cid = btn.getAttribute('data-del-comment');
      if (!confirm('متأكد إنك عايز تمسح التعليق ده؟')) return;
      const delRes = await deleteComment(postId, cid);
      if (delRes && delRes.success) {
        notify('تم مسح التعليق');
        await reloadModalComments(postId);
      } else {
        notify('مقدرناش نمسح التعليق');
      }
    });
  });

  listEl.scrollTop = listEl.scrollHeight;
}

async function submitModalComment() {
  if (!activeCommentsPostId) return;
  if (!currentUser) {
    notify('سجّل دخولك الأول عشان تشارك في التلقيح!');
    setTimeout(() => { window.location.href = 'login.html'; }, 700);
    return;
  }
  const input = document.getElementById('coffeeCmInput');
  const sendBtn = document.getElementById('coffeeCmSendBtn');
  const text = (input.value || '').trim();
  if (!text) return;

  sendBtn.disabled = true;
  input.value = '';
  input.style.height = 'auto';

  const res = await addComment(activeCommentsPostId, text);
  sendBtn.disabled = false;

  if (res && res.success) {
    await reloadModalComments(activeCommentsPostId);
    window.dispatchEvent(new CustomEvent('coffee:commentAdded', { detail: { postId: activeCommentsPostId } }));
  } else {
    notify('حصل مشكلة في إرسال التعليق');
  }
}

function closeCommentsModal() {
  const backdrop = document.getElementById('coffeeCommentsBackdrop');
  if (!backdrop) return;
  backdrop.classList.remove('open');
  backdrop.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('coffee-scroll-locked');
  activeCommentsPostId = null;
}

/* --------------------------------------------------------------------------
   7. SHARE & PREVIEW MODAL + LIGHTBOX
   -------------------------------------------------------------------------- */
function bindShareAndLightboxEvents() {
  const shareBackdrop = document.getElementById('coffeeShareBackdrop');
  const shareClose = document.getElementById('coffeeShareCloseBtn');
  const copyBtn = document.getElementById('coffeeCopyShareUrlBtn');

  shareClose.addEventListener('click', () => shareBackdrop.classList.remove('open'));
  shareBackdrop.addEventListener('click', (e) => {
    if (e.target === shareBackdrop) shareBackdrop.classList.remove('open');
  });

  copyBtn.addEventListener('click', async () => {
    const input = document.getElementById('coffeeShareUrlInput');
    try {
      await navigator.clipboard.writeText(input.value);
      notify('تم نسخ رابط المشروب بنجاح 🔗');
    } catch (e) {
      input.select();
      document.execCommand('copy');
      notify('تم نسخ الرابط ✓');
    }
  });

  const lbBackdrop = document.getElementById('coffeeLightboxBackdrop');
  const lbClose = document.getElementById('coffeeLightboxClose');
  lbClose.addEventListener('click', () => lbBackdrop.classList.remove('open'));
  lbBackdrop.addEventListener('click', (e) => {
    if (e.target === lbBackdrop) lbBackdrop.classList.remove('open');
  });
}

async function openShareModal(postId) {
  ensureModalsMounted();
  let post = postsCache.get(postId);
  if (!post) {
    const res = await getPostById(postId);
    if (res && res.success) {
      post = res.data;
      postsCache.set(postId, post);
    }
  }

  const shareUrl = getPostShareUrl(postId);
  const snippet = ((post && post.content) || 'شوف المشروب ده على القهوة ☕').slice(0, 140);
  const authorName = (post && post.authorName) || 'معلم القهوة';

  document.getElementById('coffeeShareUrlInput').value = shareUrl;
  document.getElementById('coffeeOpenFullPostBtn').href = `post.html?id=${encodeURIComponent(postId)}`;
  document.getElementById('coffeeSharePreviewBox').innerHTML = `
    <div style="display:flex; align-items:center; gap:10px; margin-bottom:8px;">
      <img src="${escapeHtmlSafe((post && post.authorImage) || 'images/user.png')}" style="width:38px; height:38px; border-radius:50%; object-fit:cover; border:2px solid var(--hn-accent);">
      <div>
        <strong style="display:block; font-size:0.9rem;">${escapeHtmlSafe(authorName)}</strong>
        <span style="font-size:0.75rem; color:var(--hn-text-muted);">القهوة · معاينة المشاركة</span>
      </div>
    </div>
    <p style="font-size:0.9rem; color:var(--hn-text-secondary); line-height:1.6; margin:0;">${escapeHtmlSafe(snippet)}${post && post.content && post.content.length > 140 ? '...' : ''}</p>
  `;

  const encUrl = encodeURIComponent(shareUrl);
  const encText = encodeURIComponent(`${snippet}\n— عبر القهوة ☕\n`);

  const platformsEl = document.getElementById('coffeeSharePlatforms');
  platformsEl.innerHTML = `
    <a href="https://wa.me/?text=${encText}${encUrl}" target="_blank" rel="noopener" class="coffee-share-plat is-wa">
      <i class="fa-brands fa-whatsapp"></i><span>واتساب</span>
    </a>
    <a href="https://t.me/share/url?url=${encUrl}&text=${encText}" target="_blank" rel="noopener" class="coffee-share-plat is-tg">
      <i class="fa-brands fa-telegram"></i><span>تيليجرام</span>
    </a>
    <a href="https://www.facebook.com/sharer/sharer.php?u=${encUrl}" target="_blank" rel="noopener" class="coffee-share-plat is-fb">
      <i class="fa-brands fa-facebook"></i><span>فيسبوك</span>
    </a>
    <a href="https://twitter.com/intent/tweet?url=${encUrl}&text=${encText}" target="_blank" rel="noopener" class="coffee-share-plat is-x">
      <i class="fa-brands fa-x-twitter"></i><span>إكس</span>
    </a>
    ${navigator.share ? `<button type="button" class="coffee-share-plat" id="coffeeNativeShareBtn"><i class="fa-solid fa-mobile-screen-button"></i><span>مشاركة سريعة</span></button>` : ''}
  `;

  const nativeBtn = document.getElementById('coffeeNativeShareBtn');
  if (nativeBtn) {
    nativeBtn.addEventListener('click', async () => {
      try {
        await navigator.share({ title: `مشروب من ${authorName} على القهوة`, text: snippet, url: shareUrl });
      } catch (e) { }
    });
  }

  const backdrop = document.getElementById('coffeeShareBackdrop');
  backdrop.classList.add('open');
}

function openImageLightbox(src) {
  if (!src) return;
  ensureModalsMounted();
  document.getElementById('coffeeLightboxImg').src = src;
  document.getElementById('coffeeLightboxBackdrop').classList.add('open');
}

/* --------------------------------------------------------------------------
   8. CRUD, POLL VOTING & REPORTING
   -------------------------------------------------------------------------- */
async function createPost(rawText, options = {}) {
  const content = (rawText || '').trim();
  if (!content && !options.imageUrl && !options.poll) {
    notify('اكتب حاجة الأول يا معلم!');
    return { success: false, error: 'empty' };
  }

  let finalText = content;
  if (options.mood) {
    const moodObj = POSTS_CONFIG.moods.find((m) => m.id === options.mood);
    if (moodObj && !finalText.includes(`#${moodObj.label}`)) {
      finalText = `${finalText}${finalText ? '\n\n' : ''}${moodObj.icon} #${moodObj.label}`;
    }
  }

  const authorName =
    (currentUserProfile && currentUserProfile.fullName) ||
    (currentUser && currentUser.displayName) ||
    'معلم القهوة';
  const authorImage =
    (currentUserProfile && currentUserProfile.profileImage) ||
    (currentUser && currentUser.photoURL) ||
    'images/user.png';

  const result = await fbCreatePost(finalText, {
    authorName,
    authorImage,
    imageUrl: options.imageUrl || '',
    mood: options.mood || '',
    bgStyle: options.bgStyle || 'none',
    commentsDisabled: Boolean(options.commentsDisabled),
    lifespan: POSTS_CONFIG.realCafeMode ? 'today' : (options.lifespan || 'permanent'),
    poll: options.poll || null
  });

  if (result && result.success) {
    try { localStorage.removeItem(POSTS_CONFIG.draftKey); } catch (e) { }
    notify('تم نشر مشروبك بنجاح ☕');
    window.dispatchEvent(new CustomEvent('coffee:postCreated', { detail: result }));
  } else {
    notify('حصل مشكلة أثناء النشر: ' + (result?.error || 'غير معروف'));
  }
  return result;
}

async function editPost(postId, newText, extra = {}) {
  const content = (newText || '').trim();
  if (!postId || !content) {
    notify('المحتوى مينفعش يكون فاضي!');
    return { success: false, error: 'invalid' };
  }
  try {
    const postRef = doc(db, POSTS_CONFIG.collectionName, postId);
    const payload = {
      content,
      edited: true,
      updatedAt: serverTimestamp()
    };
    if (typeof extra.imageUrl === 'string') payload.imageUrl = extra.imageUrl;
    await updateDoc(postRef, payload);

    // Update DOM card immediately without reload
    const existing = postsCache.get(postId) || {};
    postsCache.set(postId, { ...existing, ...payload });
    const cardDesc = document.querySelector(`#post-${postId} .description, #post-${postId} p`);
    if (cardDesc) cardDesc.innerHTML = formatRichPostText(content);

    notify('تم تعديل المشروب بنجاح ✓');
    window.dispatchEvent(new CustomEvent('coffee:postUpdated', { detail: { postId, content } }));
    return { success: true };
  } catch (err) {
    console.error('Edit post error:', err);
    notify('مقدرناش نعدّل البوست دلوقتي');
    return { success: false, error: err.message };
  }
}

async function deletePost(postId) {
  if (!postId) return { success: false };
  if (!window.confirm('متأكد إنك عايز تمسح المشروب ده؟')) {
    return { success: false, cancelled: true };
  }
  try {
    const res = await fbDeletePost(postId);
    if (res && res.success) {
      postsCache.delete(postId);
      // Also remove from localStorage saved bookmarks so deleted posts are not kept saved
      const saved = getSavedPostIds();
      if (saved.includes(postId)) {
        savePostIds(saved.filter((id) => id !== postId));
      }
      const card = document.getElementById(`post-${postId}`);
      if (card) {
        card.style.transition = 'opacity 0.25s ease, transform 0.25s ease';
        card.style.opacity = '0';
        card.style.transform = 'scale(0.96)';
        setTimeout(() => card.remove(), 240);
      }
      notify('تم مسح المشروب ✓');
      window.dispatchEvent(new CustomEvent('coffee:postDeleted', { detail: { postId } }));
    } else {
      notify('حصل مشكلة في المسح');
    }
    return res;
  } catch (err) {
    notify('حصل مشكلة في المسح');
    return { success: false, error: err.message };
  }
}

async function reportPost(postId) {
  if (!currentUser) {
    notify('سجّل دخولك الأول عشان تبعت بلاغ');
    return;
  }
  const reason = window.prompt('إيه سبب البلاغ عن المشروب ده؟', 'محتوى غير لائق بقواعد القهوة');
  if (!reason) return;
  try {
    await addDoc(collection(db, 'reports'), {
      postId,
      reporterId: currentUser.uid,
      reason: reason.trim(),
      timestamp: serverTimestamp()
    });
    notify('شكراً ليك.. وصل البلاغ لإدارة القهوة ✓');
  } catch (e) {
    notify('حصلت مشكلة أثناء إرسال البلاغ');
  }
}

async function voteOnPoll(postId, optionIdx) {
  if (!currentUser) {
    notify('سجّل دخولك الأول عشان تصوّت!');
    return;
  }
  try {
    await updateDoc(doc(db, POSTS_CONFIG.collectionName, postId), {
      [`pollVotes.${currentUser.uid}`]: optionIdx
    });
    const p = postsCache.get(postId);
    if (p) {
      p.pollVotes = { ...(p.pollVotes || {}), [currentUser.uid]: optionIdx };
      renderCardMediaAndPoll(document.getElementById(`post-${postId}`), p);
    }
    notify('تم تسجيل صوتك ✓');
  } catch (e) {
    notify('تعذر تسجيل التصويت');
  }
}

async function handleModalSubmit() {
  if (isSubmitting) return;
  const textarea = document.getElementById('coffeePmTextarea');
  const submitBtn = document.getElementById('coffeePmSubmitBtn');
  const submitText = document.getElementById('coffeePmSubmitText');
  const imgUrl = (document.getElementById('coffeePmImageInput')?.value || '').trim();

  // Check poll
  let pollObj = null;
  const pollPanel = document.getElementById('coffeePmPollPanel');
  if (pollPanel && pollPanel.style.display !== 'none') {
    const q = (document.getElementById('coffeePmPollQuestion')?.value || '').trim();
    const opts = Array.from(document.querySelectorAll('.coffee-poll-opt'))
      .map((i) => i.value.trim())
      .filter(Boolean);
    if (q && opts.length >= 2) {
      pollObj = { question: q, options: opts };
    } else if (q || opts.length > 0) {
      notify('اكتب سؤال التصويت واختيارين على الأقل!');
      return;
    }
  }

  const val = textarea.value.trim();
  if (!val && !imgUrl && !pollObj) {
    notify('اكتب حاجة الأول يا معلم!');
    textarea.focus();
    return;
  }

  isSubmitting = true;
  submitBtn.disabled = true;
  const origText = submitText.textContent;
  submitText.textContent = modalMode === 'edit' ? 'جاري الحفظ...' : 'جاري النشر...';

  const commentsDisabled = Boolean(document.getElementById('coffeePmDisableComments')?.checked);
  const lifespanSel = document.getElementById('coffeePmLifespan');
  const lifespanVal = lifespanSel ? lifespanSel.value : 'today';

  let res;
  if (modalMode === 'edit' && editingPostId) {
    res = await editPost(editingPostId, val, { imageUrl: imgUrl });
  } else {
    res = await createPost(val, {
      mood: selectedMood,
      imageUrl: imgUrl,
      poll: pollObj,
      bgStyle: selectedBgStyle,
      commentsDisabled,
      lifespan: lifespanVal
    });
  }

  isSubmitting = false;
  submitBtn.disabled = false;
  submitText.textContent = origText;

  if (res && res.success) {
    textarea.value = '';
    closePostModal();
    if (modalMode === 'create') {
      setTimeout(() => window.location.reload(), 420);
    }
  }
}

/* --------------------------------------------------------------------------
   9. POST CARD ENHANCER: 3-DOTS MENU, POLLS, IMAGES, HASHTAGS, SMART RANKING
   -------------------------------------------------------------------------- */
let activeFeedFilter = 'all';
let activeFeedSort = 'smart';
try {
  activeFeedSort = localStorage.getItem('coffee_feed_sort') || 'smart';
} catch (e) { }

function computeSmartPostScore(post) {
  if (!post) return 0;
  const now = Date.now();
  const ts = post.timestamp
    ? (typeof post.timestamp.toDate === 'function' ? post.timestamp.toDate().getTime() : (post.timestamp.seconds || 0) * 1000)
    : now;
  const hoursOld = Math.max(0.05, (now - ts) / 3600000);

  // 1. Engagement velocity (weighted reactions + comments + poll votes)
  const reactions = post.reactions || {};
  let reactScore = 0;
  Object.values(reactions).forEach((type) => {
    reactScore += (type === 'love' || type === 'haha' || type === 'wow') ? 2.5 : 1.5;
  });
  if (Array.isArray(post.likes) && Object.keys(reactions).length === 0) {
    reactScore += post.likes.length * 1.5;
  }
  const commentScore = (post.commentsCount || 0) * 3.5;
  const pollScore = Object.keys(post.pollVotes || {}).length * 2.5;

  // 2. Social Affinity (Friends boost)
  const friends = (currentUserProfile && Array.isArray(currentUserProfile.friends)) ? currentUserProfile.friends : [];
  const isFriend = friends.includes(post.authorId);
  const affinityBoost = isFriend ? 45 : 0;

  // 3. Personal Interest & Mood Match
  let interestBoost = 0;
  const interests = (currentUserProfile && Array.isArray(currentUserProfile.interests)) ? currentUserProfile.interests : [];
  const txt = (post.content || '').toLowerCase();
  interests.forEach((intWord) => {
    if (intWord && txt.includes(String(intWord).toLowerCase())) interestBoost += 22;
  });

  // 4. Rich Media Boost (Image or Poll)
  const mediaBoost = (post.imageUrl ? 12 : 0) + (post.poll ? 14 : 0);

  // 5. Fresh Brew Boost & Own Very Recent Post Boost
  const freshBoost = hoursOld < 2 ? 30 : hoursOld < 8 ? 12 : 0;
  const ownRecentBoost = (currentUser && post.authorId === currentUser.uid && hoursOld < 0.25) ? 140 : 0;

  // 6. Time-Decay Formula (Facebook EdgeRank-inspired)
  const rawScore = 15 + reactScore + commentScore + pollScore + affinityBoost + interestBoost + mediaBoost + freshBoost;
  return (rawScore / Math.pow(hoursOld + 2, 1.32)) + ownRecentBoost;
}

let isReorderingFeed = false;
let lastRankedSignature = '';

function applySmartFeedRanking(force = false) {
  const feed = document.getElementById('postsFeed');
  if (!feed || isReorderingFeed) return;
  const cards = Array.from(feed.querySelectorAll('.uni-card[id^="post-"]'));
  if (cards.length < 2) return;

  const friends = (currentUserProfile && Array.isArray(currentUserProfile.friends)) ? currentUserProfile.friends : [];

  // Score and sort cards
  const scored = cards.map((card) => {
    const pid = card.id.replace('post-', '');
    const post = postsCache.get(pid);
    const ts = post && post.timestamp
      ? (typeof post.timestamp.toDate === 'function' ? post.timestamp.toDate().getTime() : (post.timestamp.seconds || 0) * 1000)
      : 0;
    const reactionsCount = post ? Math.max(Object.keys(post.reactions || {}).length, Array.isArray(post.likes) ? post.likes.length : 0) : 0;
    const engagement = reactionsCount + (post ? (post.commentsCount || 0) * 2 : 0);
    const smartScore = computeSmartPostScore(post);
    const isFriend = post ? friends.includes(post.authorId) : false;
    return { card, pid, post, ts, engagement, smartScore, isFriend };
  });

  if (activeFeedSort === 'smart') {
    scored.sort((a, b) => b.smartScore - a.smartScore);
  } else if (activeFeedSort === 'latest') {
    scored.sort((a, b) => b.ts - a.ts);
  } else if (activeFeedSort === 'trending') {
    scored.sort((a, b) => b.engagement - a.engagement || b.ts - a.ts);
  } else if (activeFeedSort === 'friends') {
    scored.sort((a, b) => Number(b.isFriend) - Number(a.isFriend) || b.ts - a.ts);
  }

  const targetSig = activeFeedSort + '|' + scored.map((s) => s.pid).join(',');
  const currentSig = activeFeedSort + '|' + cards.map((c) => c.id.replace('post-', '')).join(',');
  if (!force && targetSig === lastRankedSignature && targetSig === currentSig) {
    return;
  }

  isReorderingFeed = true;
  lastRankedSignature = targetSig;
  try {
    const frag = document.createDocumentFragment();
    scored.forEach((item, idx) => {
      let badge = item.card.querySelector('.coffee-algo-badge');
      if (badge) badge.remove();

      if (activeFeedSort === 'smart' || activeFeedSort === 'trending' || activeFeedSort === 'friends') {
        let badgeText = '';
        if (item.isFriend) badgeText = '🤝 من شلتك';
        else if (item.engagement >= 5 && idx < 3) badgeText = '🔥 تريند الصالة';
        else if (activeFeedSort === 'smart' && idx === 0 && item.post) badgeText = '✨ الأذكى ليك';

        if (badgeText) {
          badge = document.createElement('div');
          badge.className = 'coffee-algo-badge';
          badge.textContent = badgeText;
          item.card.insertBefore(badge, item.card.firstChild);
        }
      }
      frag.appendChild(item.card);
    });
    feed.insertBefore(frag, feed.firstChild);

    if (activeFeedSort === 'friends') {
      scored.forEach((item) => {
        const isSelf = currentUser && item.post && item.post.authorId === currentUser.uid;
        if (!item.isFriend && !isSelf) item.card.style.display = 'none';
      });
    }
  } finally {
    setTimeout(() => { isReorderingFeed = false; }, 50);
  }
}

function renderCardMediaAndPoll(card, postData) {
  if (!card || !postData) return;
  let extraBox = card.querySelector('.coffee-post-rich-extras');
  if (!extraBox) {
    extraBox = document.createElement('div');
    extraBox.className = 'coffee-post-rich-extras';
    const anchor = card.querySelector('.uni-content') || card.querySelector('p') || card.firstChild;
    if (anchor && anchor.parentNode === card) {
      anchor.insertAdjacentElement('afterend', extraBox);
    } else if (anchor) {
      anchor.appendChild(extraBox);
    }
  }

  let html = '';
  if (postData.imageUrl) {
    const safeUrl = escapeHtmlSafe(postData.imageUrl);
    html += `
      <div class="coffee-post-image-wrap">
        <img src="${safeUrl}" alt="صورة المشروب" class="coffee-post-attached-img" loading="lazy" onerror="this.parentElement.style.display='none'">
      </div>
    `;
  }

  if (postData.poll && Array.isArray(postData.poll.options)) {
    const votesMap = postData.pollVotes || {};
    const totalVotes = Object.keys(votesMap).length;
    const myVote = currentUser ? votesMap[currentUser.uid] : undefined;

    const optsHtml = postData.poll.options
      .map((opt, idx) => {
        const count = Object.values(votesMap).filter((v) => v === idx).length;
        const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
        const isMine = myVote === idx;
        return `
          <button type="button" class="coffee-poll-choice ${isMine ? 'voted' : ''}" data-poll-vote="${idx}">
            <span class="coffee-poll-bar" style="width:${pct}%"></span>
            <span class="coffee-poll-label">${escapeHtmlSafe(opt)} ${isMine ? '✓' : ''}</span>
            <span class="coffee-poll-pct">${pct}%</span>
          </button>
        `;
      })
      .join('');

    html += `
      <div class="coffee-poll-box">
        <div class="coffee-poll-q"><i class="fa-solid fa-square-poll-horizontal"></i> ${escapeHtmlSafe(postData.poll.question)}</div>
        <div class="coffee-poll-options">${optsHtml}</div>
        <div class="coffee-poll-meta">${totalVotes} تصويت · اضغط لاختيار رأيك</div>
      </div>
    `;
  }

  extraBox.innerHTML = html;

  const imgEl = extraBox.querySelector('.coffee-post-attached-img');
  if (imgEl) {
    imgEl.addEventListener('click', () => openImageLightbox(postData.imageUrl));
  }

  extraBox.querySelectorAll('[data-poll-vote]').forEach((btn) => {
    btn.addEventListener('click', () => {
      voteOnPoll(postData.id, Number(btn.getAttribute('data-poll-vote')));
    });
  });
}

function injectThreeDotsMenu(card, postId) {
  if (card.querySelector('.coffee-dots-wrap')) return;

  // Detect ownership from cached post OR presence of legacy .delete-btn
  const cached = postsCache.get(postId);
  const legacyDelete = card.querySelector('.delete-btn');
  const isOwner =
    Boolean(legacyDelete) ||
    Boolean(currentUser && cached && cached.authorId === currentUser.uid);

  // Hide legacy bare delete button (keep in DOM, don't break legacy listeners)
  if (legacyDelete) legacyDelete.style.display = 'none';

  const dotsWrap = document.createElement('div');
  dotsWrap.className = 'coffee-dots-wrap';
  const saved = getSavedPostIds().includes(postId);

  dotsWrap.innerHTML = `
    <button type="button" class="coffee-dots-btn" aria-label="خيارات المشروب" title="خيارات المشروب">
      <i class="fa-solid fa-ellipsis"></i>
    </button>
    <div class="coffee-dots-menu" role="menu">
      <a href="post.html?id=${encodeURIComponent(postId)}" class="coffee-dots-item">
        <i class="fa-regular fa-eye"></i><span>معاينة البوست</span>
      </a>
      <button type="button" class="coffee-dots-item" data-dots-action="share">
        <i class="fa-solid fa-share-nodes"></i><span>مشاركة المشروب</span>
      </button>
      <button type="button" class="coffee-dots-item" data-dots-action="save">
        <i class="fa-${saved ? 'solid' : 'regular'} fa-bookmark"></i><span>${saved ? 'إزالة من المحفوظات' : 'حفظ المشروب'}</span>
      </button>
      <button type="button" class="coffee-dots-item" data-dots-action="copy">
        <i class="fa-regular fa-copy"></i><span>نسخ النص</span>
      </button>
      ${isOwner ? `
        <div class="coffee-dots-divider"></div>
        <button type="button" class="coffee-dots-item" data-dots-action="edit">
          <i class="fa-solid fa-pen"></i><span>تعديل المشروب</span>
        </button>
        <button type="button" class="coffee-dots-item is-danger" data-dots-action="delete">
          <i class="fa-regular fa-trash-can"></i><span>حذف المشروب</span>
        </button>
      ` : `
        <div class="coffee-dots-divider"></div>
        <button type="button" class="coffee-dots-item is-danger" data-dots-action="report">
          <i class="fa-regular fa-flag"></i><span>إبلاغ عن المشروب</span>
        </button>
      `}
    </div>
  `;

  // Place inside top row of card
  card.style.position = 'relative';
  card.appendChild(dotsWrap);

  const trigger = dotsWrap.querySelector('.coffee-dots-btn');
  const menu = dotsWrap.querySelector('.coffee-dots-menu');

  trigger.addEventListener('click', (e) => {
    e.stopPropagation();
    document.querySelectorAll('.coffee-dots-menu.open').forEach((m) => {
      if (m !== menu) m.classList.remove('open');
    });
    menu.classList.toggle('open');
  });

  dotsWrap.querySelectorAll('[data-dots-action]').forEach((item) => {
    item.addEventListener('click', async (e) => {
      e.stopPropagation();
      menu.classList.remove('open');
      const action = item.getAttribute('data-dots-action');

      if (action === 'share') {
        openShareModal(postId);
      } else if (action === 'save') {
        toggleBookmarkPost(postId, card);
      } else if (action === 'copy') {
        const descEl = card.querySelector('.description, p');
        const txt = (descEl ? descEl.textContent : '').trim();
        try {
          await navigator.clipboard.writeText(txt);
          notify('تم نسخ نص المشروب ✓');
        } catch (err) { }
      } else if (action === 'edit') {
        const descEl = card.querySelector('.description, p');
        const raw = (postsCache.get(postId)?.content) || (descEl ? descEl.textContent.trim() : '');
        openEditModal(postId, raw);
      } else if (action === 'delete') {
        deletePost(postId);
      } else if (action === 'report') {
        reportPost(postId);
      }
    });
  });
}

function toggleBookmarkPost(postId, card) {
  const list = getSavedPostIds();
  const exists = list.includes(postId);
  const next = exists ? list.filter((x) => x !== postId) : [...list, postId];
  savePostIds(next);
  notify(!exists ? 'تم حفظ المشروب في المحفوظات ⭐' : 'تمت الإزالة من المحفوظات');

  if (card) {
    const qtSave = card.querySelector('[data-qt="save"]');
    if (qtSave) {
      qtSave.classList.toggle('active', !exists);
      qtSave.innerHTML = `<i class="fa-${!exists ? 'solid' : 'regular'} fa-bookmark"></i><span>${!exists ? 'محفوظ' : 'حفظ'}</span>`;
    }
    const menuSave = card.querySelector('[data-dots-action="save"]');
    if (menuSave) {
      menuSave.innerHTML = `<i class="fa-${!exists ? 'solid' : 'regular'} fa-bookmark"></i><span>${!exists ? 'إزالة من المحفوظات' : 'حفظ المشروب'}</span>`;
    }
  }
  if (activeFeedFilter === 'saved') applyFeedFilter('saved');
}

function enhanceAllPostCardsOnPage() {
  const cards = document.querySelectorAll('.uni-card[id^="post-"], .post-card');
  const savedIds = getSavedPostIds();

  cards.forEach((card, idx) => {
    const postId = card.id && card.id.startsWith('post-')
      ? card.id.replace('post-', '')
      : (card.dataset.postId || `card-${idx}`);
    card.dataset.coffeePostId = postId;
    card.classList.add('coffee-enhanced-post');

    const cached = postsCache.get(postId);

    // REAL CAFE MODE: Hide expired posts for ALL users immediately!
    if (cached && isPostExpired(cached)) {
      card.dataset.coffeeExpired = '1';
      card.style.display = 'none';
      return;
    }

    // Apply Colored Coffee Background card style if author selected one
    if (cached && cached.bgStyle && cached.bgStyle !== 'none') {
      const descBox = card.querySelector('.description');
      if (descBox) {
        descBox.classList.add('coffee-colored-status', `is-bg-${cached.bgStyle}`);
      }
    }

    // Show Cafe Countdown Pill when post is ephemeral
    const remLabel = cached ? getPostRemainingLabel(cached) : '';
    if (remLabel && !card.querySelector('.coffee-cafe-timer-pill')) {
      const timerEl = document.createElement('div');
      timerEl.className = 'coffee-cafe-timer-pill';
      timerEl.textContent = remLabel;
      const contentBox = card.querySelector('.uni-content');
      if (contentBox) contentBox.insertBefore(timerEl, contentBox.firstChild);
    }

    // Lock comments button if author disabled comments
    if (cached && cached.commentsDisabled) {
      const cBtn = card.querySelector('.comment-btn');
      if (cBtn && !cBtn.dataset.locked) {
        cBtn.dataset.locked = '1';
        cBtn.innerHTML = '<i class="fa-solid fa-lock"></i> <span>التلقيح مقفول</span>';
        cBtn.style.opacity = '0.6';
      }
    }

    // Hide old cramped inline comments section — we now use Big Responsive Comments Modal!
    const oldInlineComments = card.querySelector('.comments-section');
    if (oldInlineComments) oldInlineComments.style.display = 'none';

    // Format text hashtags & links once
    const desc = card.querySelector('.description');
    if (desc && !desc.dataset.richFormatted) {
      desc.dataset.richFormatted = '1';
      const raw = cached ? cached.content : desc.textContent;
      desc.innerHTML = formatRichPostText(raw);
      if (cached && cached.edited && !card.querySelector('.coffee-edited-pill')) {
        const pill = document.createElement('span');
        pill.className = 'coffee-edited-pill';
        pill.textContent = 'معدّل';
        desc.appendChild(pill);
      }
    }

    // Render attached image / live poll if cached
    if (cached && (cached.imageUrl || cached.poll)) {
      renderCardMediaAndPoll(card, cached);
    }

    // Inject 3-dots menu
    injectThreeDotsMenu(card, postId);

    // Inject sleek quick action strip (Save hidden in Real Cafe Mode)
    if (!card.querySelector('.coffee-card-quicktools')) {
      const bar = document.createElement('div');
      bar.className = 'coffee-card-quicktools';
      const isSaved = savedIds.includes(postId);

      bar.innerHTML = `
        ${!POSTS_CONFIG.realCafeMode ? `
          <button type="button" class="coffee-qt-btn ${isSaved ? 'active' : ''}" data-qt="save">
            <i class="fa-${isSaved ? 'solid' : 'regular'} fa-bookmark"></i>
            <span>${isSaved ? 'محفوظ' : 'حفظ'}</span>
          </button>
        ` : ''}
        <button type="button" class="coffee-qt-btn" data-qt="share">
          <i class="fa-solid fa-share-nodes"></i>
          <span>مشاركة</span>
        </button>
        <a href="post.html?id=${encodeURIComponent(postId)}" class="coffee-qt-btn" style="text-decoration:none;">
          <i class="fa-regular fa-eye"></i>
          <span>معاينة</span>
        </a>
      `;

      const saveBtnEl = bar.querySelector('[data-qt="save"]');
      if (saveBtnEl) saveBtnEl.addEventListener('click', () => toggleBookmarkPost(postId, card));
      bar.querySelector('[data-qt="share"]').addEventListener('click', () => openShareModal(postId));
      card.appendChild(bar);
    }
  });

  // Bind hashtag clicks
  document.querySelectorAll('.coffee-hashtag-chip').forEach((chip) => {
    if (chip.dataset.bound) return;
    chip.dataset.bound = '1';
    chip.addEventListener('click', () => {
      const tag = chip.getAttribute('data-hashtag');
      if (document.getElementById('postsFeed')) {
        applyFeedFilter(tag);
      } else {
        window.location.href = `dashboard.html?tag=${encodeURIComponent(tag)}`;
      }
    });
  });

  applySmartFeedRanking();
  applyFeedFilter(activeFeedFilter);
}

function applyFeedFilter(filterVal) {
  activeFeedFilter = filterVal || 'all';
  const feed = document.getElementById('postsFeed');
  if (!feed) return;

  document.querySelectorAll('#coffeeFeedTabs .coffee-feed-tab').forEach((btn) => {
    btn.classList.toggle('active', btn.getAttribute('data-feed-filter') === activeFeedFilter);
  });

  const banner = document.getElementById('coffeeFilterBanner');
  const bannerText = document.getElementById('coffeeFilterBannerText');
  if (banner && bannerText) {
    if (activeFeedFilter === 'all') {
      banner.style.display = 'none';
    } else {
      banner.style.display = 'flex';
      bannerText.textContent =
        activeFeedFilter === 'saved'
          ? 'عرض المشاريب المحفوظة ⭐'
          : `عرض مشاريب ${activeFeedFilter}`;
    }
  }

  const savedIds = getSavedPostIds();
  const cards = feed.querySelectorAll('.uni-card[id^="post-"], .post-card');
  let visibleCount = 0;

  cards.forEach((card) => {
    if (card.dataset.coffeeExpired === '1') {
      card.style.display = 'none';
      return;
    }
    let show = true;
    if (activeFeedFilter === 'saved') {
      show = savedIds.includes(card.dataset.coffeePostId);
    } else if (activeFeedFilter !== 'all') {
      const txt = (card.textContent || '').toLowerCase();
      const plainTag = activeFeedFilter.replace('#', '').toLowerCase();
      show = txt.includes(activeFeedFilter.toLowerCase()) || txt.includes(plainTag);
    }
    card.style.display = show ? '' : 'none';
    if (show) visibleCount++;
  });

  let emptyEl = document.getElementById('coffeeFeedFilterEmpty');
  if (cards.length > 0 && visibleCount === 0) {
    if (!emptyEl) {
      emptyEl = document.createElement('div');
      emptyEl.id = 'coffeeFeedFilterEmpty';
      emptyEl.className = 'coffee-widget-card';
      emptyEl.style.textAlign = 'center';
      emptyEl.style.padding = '36px 20px';
      emptyEl.innerHTML = `
        <i class="fa-solid fa-mug-hot" style="font-size:2.4rem; color:var(--hn-accent); margin-bottom:12px;"></i>
        <h3 style="margin-bottom:6px;">مفيش مشاريب في القسم ده دلوقتي</h3>
        <p style="color:var(--hn-text-muted); font-size:0.9rem; margin-bottom:16px;">جرب تنزّل أول مشروب أو ارجع لكل المشاريب</p>
        <button type="button" class="btn-primary" id="coffeeEmptyResetBtn">عرض كل المشاريب</button>
      `;
      feed.appendChild(emptyEl);
      emptyEl.querySelector('#coffeeEmptyResetBtn').addEventListener('click', () => applyFeedFilter('all'));
    }
    emptyEl.style.display = 'block';
  } else if (emptyEl) {
    emptyEl.style.display = 'none';
  }
}

/* --------------------------------------------------------------------------
   10. GLOBAL INTERCEPTORS & INITIALIZATION
   -------------------------------------------------------------------------- */
function initPostsSystem() {
  ensureModalsMounted();
  updateSavedCountBadge();

  // Close open 3-dots menus when clicking outside
  document.addEventListener('click', () => {
    document.querySelectorAll('.coffee-dots-menu.open').forEach((m) => m.classList.remove('open'));
  });

  // Override global comment togglers AND intercept .comment-btn / .stats-comments clicks!
  window.toggleComments = (postId) => openCommentsModal(postId);
  window.toggleCommentsProfile = (postId) => openCommentsModal(postId);

  document.addEventListener(
    'click',
    (e) => {
      const commentTrigger = e.target.closest('.comment-btn, .stats-comments');
      if (commentTrigger) {
        const card = commentTrigger.closest('.uni-card[id^="post-"]');
        const pid = commentTrigger.dataset.id || (card ? card.id.replace('post-', '') : null);
        if (pid) {
          e.preventDefault();
          e.stopPropagation();
          window.toggleComments(pid);
        }
      }
    },
    true
  );

  // Show Real Cafe Mode live banner above feed on dashboard.html
  const algoBar = document.getElementById('coffeeAlgoBar');
  if (POSTS_CONFIG.realCafeMode && algoBar && !document.getElementById('coffeeCafeModeBanner')) {
    const b = document.createElement('div');
    b.id = 'coffeeCafeModeBanner';
    b.className = 'coffee-cafe-mode-banner';
    b.innerHTML = `
      <div style="display:flex; align-items:center; gap:10px;">
        <span class="cafe-live-dot"></span>
        <span><strong>وضع القهوة الحقيقية شغّال ☕</strong> — مشاريب النهارده للجميع وبتختفي تلقائياً مع بداية اليوم الجديد (الناس بتقعد تتكلم وتمشي!)</span>
      </div>
    `;
    algoBar.insertAdjacentElement('beforebegin', b);

    // Hide Saved tab in Real Cafe Mode
    const savedTab = document.querySelector('#coffeeFeedTabs [data-feed-filter="saved"]');
    if (savedTab) savedTab.style.display = 'none';
  }

  // Block opening comments modal if comments are locked on that post
  const origOpenComments = openCommentsModal;
  window.toggleComments = (postId) => {
    const p = postsCache.get(postId);
    if (p && p.commentsDisabled) {
      notify('صاحب المشروب قافل التلقيح على البوست ده 🔒');
      return;
    }
    origOpenComments(postId);
  };
  window.toggleCommentsProfile = window.toggleComments;

  // Smart Feed Algorithm Sort Pills
  document.querySelectorAll('#coffeeAlgoBar [data-feed-sort]').forEach((btn) => {
    const sortVal = btn.getAttribute('data-feed-sort');
    btn.classList.toggle('active', sortVal === activeFeedSort);
    btn.addEventListener('click', () => {
      activeFeedSort = sortVal;
      try { localStorage.setItem('coffee_feed_sort', sortVal); } catch (e) { }
      document.querySelectorAll('#coffeeAlgoBar [data-feed-sort]').forEach((b) => {
        b.classList.toggle('active', b.getAttribute('data-feed-sort') === sortVal);
      });
      applySmartFeedRanking(true);
      applyFeedFilter(activeFeedFilter);
    });
  });

  // Feed Filter Tabs & Topics
  document.querySelectorAll('#coffeeFeedTabs .coffee-feed-tab').forEach((btn) => {
    btn.addEventListener('click', () => applyFeedFilter(btn.getAttribute('data-feed-filter')));
  });

  document.querySelectorAll('[data-topic-filter]').forEach((chip) => {
    chip.addEventListener('click', () => {
      applyFeedFilter(chip.getAttribute('data-topic-filter'));
      document.getElementById('coffeeFeedTabs')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  });

  document.getElementById('coffeeResetFeedFilter')?.addEventListener('click', () => applyFeedFilter('all'));

  // Daily Quote Widget
  const quoteBtn = document.getElementById('coffeeRefreshQuoteBtn');
  const quoteText = document.getElementById('coffeeQuoteText');
  if (quoteBtn && quoteText) {
    let qIdx = Math.floor(Math.random() * POSTS_CONFIG.quotes.length);
    quoteText.textContent = POSTS_CONFIG.quotes[qIdx];
    quoteBtn.addEventListener('click', () => {
      qIdx = (qIdx + 1) % POSTS_CONFIG.quotes.length;
      quoteText.style.opacity = '0';
      setTimeout(() => {
        quoteText.textContent = POSTS_CONFIG.quotes[qIdx];
        quoteText.style.opacity = '1';
      }, 150);
    });
  }

  // Observe post containers on dashboard.html, profile.html, and user.html (debounced & loop-safe)
  let enhanceDebounce = null;
  ['postsFeed', 'userPostsList', 'visitUserPostsList'].forEach((id) => {
    const container = document.getElementById(id);
    if (container) {
      const obs = new MutationObserver(() => {
        if (isReorderingFeed) return;
        clearTimeout(enhanceDebounce);
        enhanceDebounce = setTimeout(() => {
          if (!isReorderingFeed) enhanceAllPostCardsOnPage();
        }, 60);
      });
      obs.observe(container, { childList: true });
    }
  });
  enhanceAllPostCardsOnPage();

  // Floating FAB on Dashboard & Profile
  const path = (window.location.pathname || '').toLowerCase();
  const isDashboard = path.includes('dashboard');
  const isProfile = path.includes('profile.html');

  if ((isDashboard || isProfile) && !document.getElementById('coffeePostFab')) {
    const fab = document.createElement('button');
    fab.type = 'button';
    fab.id = 'coffeePostFab';
    fab.className = 'coffee-post-fab';
    fab.title = 'نزّل مشروب جديد';
    fab.innerHTML = '<i class="fa-solid fa-pen-to-square"></i><span>مشروب جديد</span>';
    fab.addEventListener('click', openCreateModal);
    document.body.appendChild(fab);
  }

  // Clicking legacy inline input/button opens the modal
  const inlineInput = document.getElementById('postInput');
  if (inlineInput && isDashboard) {
    inlineInput.setAttribute('readonly', 'readonly');
    inlineInput.style.cursor = 'pointer';
    inlineInput.addEventListener('click', (e) => {
      e.preventDefault();
      openCreateModal();
    });
  }
  const legacyPub = document.getElementById('publishBtn');
  if (legacyPub && isDashboard) {
    legacyPub.addEventListener(
      'click',
      (e) => {
        e.preventDefault();
        e.stopPropagation();
        openCreateModal();
      },
      true
    );
  }

  // URL params: ?compose=1 or ?tag=#...
  const params = new URLSearchParams(window.location.search);
  if (params.get('tag')) {
    setTimeout(() => applyFeedFilter(params.get('tag')), 600);
  }
  if (params.get('compose') === '1') {
    const tryOpen = setInterval(() => {
      if (currentUser) {
        clearInterval(tryOpen);
        openCreateModal();
        try { window.history.replaceState({}, '', window.location.pathname); } catch (e) { }
      }
    }, 150);
    setTimeout(() => clearInterval(tryOpen), 4000);
  }
}

window.CoffeePosts = {
  config: POSTS_CONFIG,
  openCreateModal,
  openEditModal,
  closePostModal,
  openCommentsModal,
  closeCommentsModal,
  openShareModal,
  openImageLightbox,
  createPost,
  editPost,
  deletePost,
  reportPost,
  voteOnPoll,
  formatRichPostText,
  formatRelativeTime,
  getPostShareUrl,
  toggleLike: (postId, type) => fbToggleLike(postId, type)
};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initPostsSystem);
} else {
  initPostsSystem();
}
