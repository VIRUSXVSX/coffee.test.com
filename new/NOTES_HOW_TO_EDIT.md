# دليل تعديل القهوة (coffee.com) — Sidebar & Quick Edit Notes ☕

كل التعديلات الأساسية للسايدبار والبحث والبوستات موجودة في **3 ملفات فقط** وبتتطبق تلقائياً على **كل صفحات الموقع**!

---

## 1. إضافة أو تعديل أو إخفاء روابط السايدبار الرئيسي
افتح ملف **`modern-shell.js`** (السطور **55 إلى 63**) وابحث عن `MAIN_NAV_ITEMS`:

```js
var MAIN_NAV_ITEMS = [
  { href: 'index.html', icon: 'fa-solid fa-house', label: 'الرئيسية', desc: 'الصفحة الرئيسية للقهوة', public: true },
  { href: 'dashboard.html', icon: 'fa-solid fa-mug-hot', label: 'الصالة', desc: 'آخر المشاريب والتريند' },
  { href: 'search.html', icon: 'fa-solid fa-magnifying-glass', label: 'الاستعلامات', desc: 'ابحث في كل حاجة في القهوة' },
  { href: 'friends.html', icon: 'fa-solid fa-user-group', label: 'شلة الصحاب', desc: 'أصحابك وطلبات الصداقة' },
  { href: 'chat.html', icon: 'fa-solid fa-comments', label: 'المحادثات', desc: 'دردشة مباشرة مع الشلة' },
  { href: 'notifications.html', icon: 'fa-solid fa-bell', label: 'الإشعارات', desc: 'كل التنبيهات والواجبات' },
  { href: 'profile.html', icon: 'fa-solid fa-user', label: 'حسابي', desc: 'ملفك الشخصي ومشاريبك' }
];
```

- **لإضافة رابط جديد**: أضف سطر جديد بنفس الشكل (وما تنساش الفاصلة `,` في آخر السطر اللي قبله):
  ```js
  { href: 'new-page.html', icon: 'fa-solid fa-star', label: 'اسم الصفحة', desc: 'وصف قصير' },
  ```
- **لتعطيل / إخفاء رابط بدون مسحه**: حط `//` في أول السطر:
  ```js
  // { href: 'chat.html', icon: 'fa-solid fa-comments', label: 'المحادثات', desc: 'دردشة مباشرة مع الشلة' },
  ```
- **لتغيير الترتيب**: انقل السطر فوق أو تحت.
- **الأيقونات (`icon`)**: تقدر تختار أي أيقونة مجانية من [Font Awesome Icons](https://fontawesome.com/icons) وتنسخ اسم الكلاس زي `'fa-solid fa-fire'` أو `'fa-solid fa-music'`.

---

## 2. إضافة أو تعديل روابط قائمة الثلاث نقاط (⋯ خدمات أكتر)
في نفس الملف **`modern-shell.js`** (السطور **66 إلى 75**) ابحث عن `MORE_SERVICES_ITEMS`:

```js
var MORE_SERVICES_ITEMS = [
  { href: 'games.html', icon: 'fa-solid fa-gamepad', label: 'صالة الألعاب', desc: 'دومينو، شطرنج، إكس أو', badge: 'ألعاب' },
  { href: 'fadfada.html', icon: 'fa-solid fa-user-secret', label: 'بير الأسرار', desc: 'فضفض براحتك بهوية مخفية', badge: 'قسم' },
  { href: 'tv.html', icon: 'fa-solid fa-tv', label: 'السينما والتلفزيون', desc: 'اتفرج واسهر مع الشلة', badge: 'قسم' },
  { href: 'settings.html', icon: 'fa-solid fa-gear', label: 'الإعدادات والخصوصية', desc: 'تحكم في حسابك وإشعاراتك', badge: 'إعدادات' },
  { href: 'settings-account.html', icon: 'fa-solid fa-user-pen', label: 'تعديل بيانات الحساب', desc: 'غيّر صورتك واسمك والبايو', badge: 'الحساب' },
  { href: 'appearance.html', icon: 'fa-solid fa-palette', label: 'المظهر والألوان', desc: 'تخصيص ثيم القهوة', badge: 'مظهر' },
  { href: 'updates.html', icon: 'fa-solid fa-bullhorn', label: 'سجل التحديثات', desc: 'إيه الجديد في القهوة؟', badge: 'أخبار' },
  { href: 'about.html', icon: 'fa-solid fa-circle-info', label: 'عن القهوة', desc: 'حكايتنا وأصل الفكرة', badge: 'معلومات' }
];
```

- أي رابط بتضيفه هنا بيظهر تلقائياً في **قائمة الثلاث نقاط (⋯)** في الديسكتوب والموبايل **وكمان في البحث السريع (`⌘K`)**!
- لتعطيل أي خدمة بدون مسحها: حط `//` في أول سطرها.

---

## 2.5. تعديل الشريط السفلي للموبايل واختيار شكله (العائم الزجاجي أو الافتراضي)
في ملف **`modern-shell.js`** ابحث عن `BOTTOM_BAR_CONFIG` و `BOTTOM_BAR_ITEMS`:

```js
var BOTTOM_BAR_CONFIG = {
  enabled: true,
  defaultStyle: 'floating', // 'floating' (الزجاجي العائم + زر القائمة الدائري) أو 'default' (الكلاسيكي)
  storageKey: 'coffee_bottom_bar_style'
};

var BOTTOM_BAR_ITEMS = [
  { href: 'dashboard.html', icon: 'fa-solid fa-mug-hot', label: 'الصالة' },
  { href: 'search.html', icon: 'fa-solid fa-magnifying-glass', label: 'بحث' },
  { href: 'games.html', icon: 'fa-solid fa-gamepad', label: 'الألعاب' }
];
```
- تقدر تضيف أو تغير أزرار الشريط السفلي من `BOTTOM_BAR_ITEMS` وهيتغير في **كل صفحات الموقع**!
- وكمان المستخدم يقدر يبدّل بين **العائم الزجاجي** و**الكلاسيكي** بنفسه من صفحة `settings.html`.

---

## 3. التحكم في الصفحات المفتوحة بدون تسجيل دخول (Public vs Protected)
افتح الملفين:
1. **`modern-shell.js`** (سطر **52**)
2. **`profile-load.js`** (سطر **191**)

وابحث عن `PUBLIC_PAGES`:
```js
var PUBLIC_PAGES = ['index.html', '', 'post.html', 'login.html', 'signup.html'];
```
- أي صفحة اسمها موجود جوه `PUBLIC_PAGES` تفتح **بدون تسجيل دخول**.
- أي صفحة تانية مش موجودة في القائمة دي بتحول الزائر تلقائياً لـ `login.html` وبعد الدخول بترجعه لنفس الصفحة.

---

## 4. تفعيل أو إخفاء أقسام البحث الشامل
افتح ملف **`search.html`** وابحث عن `SEARCH_CONFIG`:
```js
const SEARCH_CONFIG = {
    users: true,     // الأعضاء
    posts: true,     // المشاريب
    games: true,     // الألعاب
    pages: true,     // الأقسام والخدمات
    secrets: false   // بير الأسرار
};
```
- غيّر أي قيمة لـ `false` عشان تختفي فوراً من التبويبات ومن نتائج البحث، أو `true` لتفعيلها.

---

## 5. وضع القهوة الحقيقية (Real Cafe Mode) وإعدادات البوستات
افتح ملف **`posts.js`** في أول الملف (`POSTS_CONFIG`):

```js
realCafeMode: true,            // true = بوستات النهارده بس وتختفي تاني يوم | false = البوستات تفضل محفوظة عادي
cafeExpireMode: 'midnight',    // 'midnight' (تختفي بداية اليوم الجديد) أو 'hours' (بعد ساعات محددة)
cafeExpireHours: 24,           // عدد الساعات لو اخترت 'hours'
autoDeleteExpiredFromDB: true, // يمسح البوستات المنتهية تلقائياً من قاعدة البيانات
```

- غيّر `realCafeMode` لـ **`true`** عشان الموقع يشتغل زي القهوة الحقيقية (الناس تدخل تتكلم النهارده وتاني يوم كله يتصفى!).
- غيّرها لـ **`false`** عشان البوستات تفضل محفوظة عادي ويظهر لصاحب البوست اختيار المدة (`محفوظ دائم` / `النهارده بس` / `6 ساعات`) ويرجع زر **حفظ في المحفوظات**.
- وفي نفس المكان تقدر تعدّل: `maxChars`، `bgThemes` (خلفيات البوست الملونة)، `moods`، `quickEmojis`، و `quotes`.

---

## 6. مدة بقاء الإشعارات ومسحها التلقائي من قاعدة البيانات
افتح ملف **`notifications.js`** في أول الملف (`NOTIFICATIONS_CONFIG`):

```js
const NOTIFICATIONS_CONFIG = {
  expireAfterDays: 5,       // يمسح الإشعار تلقائياً من Firestore بعد 5 أيام (غيرها 3 أو 7 أو 10 براحتك!)
  autoCleanupFromDB: true,  // true = امسح القديم تلقائياً من قاعدة البيانات
  refreshIntervalSec: 45,   // كل كام ثانية يشيك على إشعارات جديدة
  maxDropdownItems: 6,      // عدد الإشعارات في قائمة الجرس فوق
  showToastOnNew: true      // إظهار تنبيه عند وصول إشعار جديد
};
```

---

## 6.5. مدة بقاء رسائل الشات وإعدادات المحادثات (WhatsApp Style)
افتح ملف **`chat.js`** في أول الملف (`CHAT_CONFIG`):

```js
const CHAT_CONFIG = {
    expireAfterDays: 10,          // مسح الرسائل تلقائياً من قاعدة البيانات بعد 10 أيام (غيّر الرقم براحتك!)
    autoCleanupFromDB: true,      // true = حذف الرسائل المنتهية تلقائياً من Firebase Realtime DB
    enableTypingIndicator: true,  // مؤشر "يكتب الآن..." اللحظي
    enableReactions: true,        // تفاعل إيموجي سريع على أي رسالة
    enableReply: true,            // الرد مع اقتباس على رسالة
    enableDeleteOwnMsg: true,     // حذف رسالتك
    quickReactions: ['❤️', '😂', '🔥', '👍', '☕']
};
```

---

## 7. لو عملت صفحة HTML جديدة، إزاي تربطها بالسايدبار والتصميم؟
بس ضيف السطرين دول جوه `<head>` بعد `style.css`:
```html
<link rel="stylesheet" href="modern-ui.css">
<script src="modern-shell.js"></script>
```
وهتاخد تلقائياً: السايدبار القابل للطي، قائمة `⋯ خدمات أكتر`، مبدل الثيم، قائمة البروفايل، لوحة البحث `⌘K`، وحماية تسجيل الدخول!
