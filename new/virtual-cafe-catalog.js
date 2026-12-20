/* ==========================================================================
   القهوة 3D — Easy-to-Edit Configuration & Catalog
   Add/remove rooms, portals, drinks, furniture, hats, auras, or themes here!
   ========================================================================== */

export const ROOM_ZONES = [
  { id: 'main', name: 'الساحة الرئيسية والبار', icon: '☕', x: 0, z: 0, radius: 13, color: '#f4c47c' },
  { id: 'games', name: 'صالة الألعاب والـ DJ', icon: '🎮', x: 21, z: 0, radius: 11.5, color: '#38bdf8' },
  { id: 'cinema', name: 'غرفة السينما والأكواريوم', icon: '🎬', x: -21, z: 0, radius: 11.5, color: '#a855f7' },
  { id: 'vip', name: 'جناح الـ VIP والشيشة', icon: '👑', x: 0, z: -21, radius: 11.5, color: '#fbbf24' },
  { id: 'fadfada', name: 'ركن الفضفضة والموسيقى', icon: '💬', x: -18, z: 19, radius: 10.5, color: '#fb7185' },
  { id: 'terrace', name: 'التراس والنافورة والحديقة', icon: '🌿', x: 18, z: 19, radius: 11.5, color: '#34d399' }
];

export const PORTAL_DEFINITIONS = [
  { id: 'p-dashboard', label: 'الصالة الرئيسية (المنشورات)', sub: 'انتقل لصفحة الصالة وآخر التريندات', url: 'dashboard.html', icon: '☕', x: 0, z: 12.5, rotY: 0, color: 0xf4c47c, room: 'main' },
  { id: 'p-games', label: 'صالة الألعاب الكاملة', sub: 'افتح صفحة الألعاب أونلاين', url: 'games.html', icon: '🎮', x: 30, z: 0, rotY: -Math.PI / 2, color: 0x38bdf8, room: 'games' },
  { id: 'p-domino', label: 'ترابيزة الدومينو', sub: 'العب دومينو القهوة الآن', url: 'games-domino.html', icon: '🁣', x: 22, z: -6.5, rotY: 0, color: 0xf59e0b, room: 'games' },
  { id: 'p-chess', label: 'ترابيزة الشطرنج', sub: 'ابدأ مباراة شطرنج أونلاين', url: 'games-chess.html', icon: '♟️', x: 22, z: 6.5, rotY: Math.PI, color: 0xe2e8f0, room: 'games' },
  { id: 'p-xo', label: 'ترابيزة إكس أو (XO)', sub: 'جولة سريعة مع صاحبك', url: 'games-xo.html', icon: '❌', x: 16, z: 6.5, rotY: Math.PI, color: 0xf43f5e, room: 'games' },
  { id: 'p-tv', label: 'السينما والتلفزيون', sub: 'ادخل غرفة المشاهدة والسهرة', url: 'tv.html', icon: '📺', x: -30, z: 0, rotY: Math.PI / 2, color: 0xa855f7, room: 'cinema' },
  { id: 'p-profile', label: 'جناح حسابي الشخصي', sub: 'عرض ملفك الشخصي ومشاريبك', url: 'profile.html', icon: '👤', x: -5, z: -30, rotY: 0, color: 0xfbbf24, room: 'vip' },
  { id: 'p-appearance', label: 'استوديو المظهر والألوان', sub: 'خصص ثيم الموقع بالكامل', url: 'appearance.html', icon: '🎨', x: 5, z: -30, rotY: 0, color: 0xec4899, room: 'vip' },
  { id: 'p-chat', label: 'غرفة المحادثات الخاصة', sub: 'دردشة مباشرة مع شلتك', url: 'chat.html', icon: '💬', x: -26, z: 22, rotY: Math.PI / 3, color: 0x22c55e, room: 'fadfada' },
  { id: 'p-fadfada', label: 'بير الأسرار (الفضفضة)', sub: 'فضفض براحتك بهوية مخفية', url: 'fadfada.html', icon: '🤫', x: -16, z: 29, rotY: Math.PI, color: 0xfb7185, room: 'fadfada' },
  { id: 'p-friends', label: 'شلة الصحاب', sub: 'أصحابك وطلبات الصداقة', url: 'friends.html', icon: '👥', x: 26, z: 22, rotY: -Math.PI / 3, color: 0x34d399, room: 'terrace' },
  { id: 'p-search', label: 'مكتب الاستعلامات والبحث', sub: 'ابحث في كل حاجة في القهوة', url: 'search.html', icon: '🔍', x: 14, z: 29, rotY: Math.PI, color: 0x60a5fa, room: 'terrace' },
  { id: 'p-settings', label: 'غرفة الإعدادات والخصوصية', sub: 'إعدادات الحساب والتنبيهات', url: 'settings.html', icon: '⚙️', x: -12, z: -13, rotY: Math.PI / 4, color: 0x94a3b8, room: 'main' },
  { id: 'p-updates', label: 'لوحة الأخبار والتحديثات', sub: 'إيه الجديد في القهوة؟', url: 'updates.html', icon: '📢', x: 12, z: -13, rotY: -Math.PI / 4, color: 0xf97316, room: 'main' },
  { id: 'p-about', label: 'متحف وتاريخ القهوة', sub: 'حكايتنا وأصل الفكرة', url: 'about.html', icon: '🏛️', x: 22, z: 29, rotY: Math.PI, color: 0xd97706, room: 'terrace' }
];

export const ATMOSPHERE_PRESETS = [
  { id: 'cozy', name: 'سهرة القهوة الدافية', icon: '☕', bg: 0x160d09, fog: 0x1a0f0a, fogNear: 28, fogFar: 88, ambColor: 0xffe4c4, ambInt: 0.72, dirColor: 0xffcf94, dirInt: 1.25, accent: 0xf59e0b },
  { id: 'neon', name: 'نيون ليلي فاخر', icon: '🌃', bg: 0x090818, fog: 0x0d0b24, fogNear: 24, fogFar: 80, ambColor: 0x818cf8, ambInt: 0.62, dirColor: 0x38bdf8, dirInt: 0.95, accent: 0xec4899 },
  { id: 'sunset', name: 'غروب ذهبي', icon: '🌅', bg: 0x2a1410, fog: 0x3b1a12, fogNear: 26, fogFar: 88, ambColor: 0xffb38a, ambInt: 0.78, dirColor: 0xff7b42, dirInt: 1.4, accent: 0xfb923c },
  { id: 'morning', name: 'صباح مشرق', icon: '☀️', bg: 0x8ec5e8, fog: 0xcce7f8, fogNear: 38, fogFar: 105, ambColor: 0xfff8eb, ambInt: 1.0, dirColor: 0xfff1d0, dirInt: 1.5, accent: 0xfbbf24 },
  { id: 'ramadan', name: 'ليالي رمضان والفوانيس', icon: '🏮', bg: 0x0d1021, fog: 0x131730, fogNear: 24, fogFar: 80, ambColor: 0xfcd34d, ambInt: 0.62, dirColor: 0xf59e0b, dirInt: 1.15, accent: 0xfbbf24 },
  { id: 'jazz', name: 'ميدنايت جاز', icon: '🎷', bg: 0x0b0f17, fog: 0x111827, fogNear: 22, fogFar: 75, ambColor: 0x60a5fa, ambInt: 0.52, dirColor: 0xfbbf24, dirInt: 0.9, accent: 0x3b82f6 },
  { id: 'cyber', name: 'سايبربانك 2077', icon: '🤖', bg: 0x070412, fog: 0x140826, fogNear: 20, fogFar: 72, ambColor: 0xf43f5e, ambInt: 0.56, dirColor: 0x06b6d4, dirInt: 1.1, accent: 0x22d3ee },
  { id: 'emerald', name: 'لاونج زمردي', icon: '🌿', bg: 0x091a14, fog: 0x0e261d, fogNear: 26, fogFar: 82, ambColor: 0x6ee7b7, ambInt: 0.64, dirColor: 0xfde68a, dirInt: 1.05, accent: 0x10b981 },
  { id: 'sakura', name: 'أزهار الكرز', icon: '🌸', bg: 0x26131f, fog: 0x361b2c, fogNear: 26, fogFar: 84, ambColor: 0xfbcfe8, ambInt: 0.78, dirColor: 0xf9a8d4, dirInt: 1.15, accent: 0xf472b6 },
  { id: 'fireplace', name: 'دفاية هادية', icon: '🔥', bg: 0x140905, fog: 0x1c0c07, fogNear: 20, fogFar: 70, ambColor: 0xff8c42, ambInt: 0.48, dirColor: 0xff6b2b, dirInt: 0.95, accent: 0xf97316 },
  { id: 'arctic', name: 'قهوة شتوية ثلجية', icon: '❄️', bg: 0x111f2e, fog: 0x1c3147, fogNear: 24, fogFar: 82, ambColor: 0xbae6fd, ambInt: 0.82, dirColor: 0xe0f2fe, dirInt: 1.25, accent: 0x38bdf8 },
  { id: 'disco', name: 'حفلة ديسكو', icon: '🪩', bg: 0x12061e, fog: 0x1c0a2e, fogNear: 22, fogFar: 76, ambColor: 0xe879f9, ambInt: 0.7, dirColor: 0x22d3ee, dirInt: 1.2, accent: 0xfacc15 }
];

export const FLOOR_THEMES = [
  { id: 'marble', name: 'رخام كريمي فاخر', c1: '#efe3d2', c2: '#d8c3a5', accent: '#b08968' },
  { id: 'walnut', name: 'باركيه خشب جوز', c1: '#5c3a21', c2: '#472c18', accent: '#7a4f2d' },
  { id: 'moroccan', name: 'بلاط أرابيسك مغربي', c1: '#1e3a5f', c2: '#e7d5b8', accent: '#d97706' },
  { id: 'slate', name: 'رخام أسود ملكي', c1: '#1f242d', c2: '#151920', accent: '#d4af37' },
  { id: 'terracotta', name: 'تيراكوتا دافئ', c1: '#9c4a31', c2: '#823b26', accent: '#e0b084' },
  { id: 'emerald_tile', name: 'زمردي وذهبي', c1: '#12352c', c2: '#0d2821', accent: '#f4c47c' }
];

export const CAFE_MENU = [
  { id: 'tea', name: 'شاي مظبوط', icon: '☕', phrase: 'واحد شاي مظبوط يا سيد!', boost: false },
  { id: 'turkish', name: 'قهوة تركي سادة', icon: '🫖', phrase: 'قهوة تركي سادة على نار هادية!', boost: true },
  { id: 'espresso', name: 'دبل إسبريسو ⚡', icon: '⚡', phrase: 'دبل إسبريسو يصحصحنا! (سرعة +45%)', boost: true },
  { id: 'latte', name: 'سبانيش لاتيه', icon: '🥛', phrase: 'سبانيش لاتيه مظبوط يا معلم!', boost: false },
  { id: 'cappuccino', name: 'كابتشينو بالفوم', icon: '☁️', phrase: 'كابتشينو برغوة تقيلة!', boost: false },
  { id: 'mocha', name: 'موكا شوكولاتة', icon: '🍫', phrase: 'موكا شوكولاتة سخنة!', boost: false },
  { id: 'iced', name: 'أيس كوفي كراميل', icon: '🧊', phrase: 'أيس كوفي كراميل ساقع!', boost: true },
  { id: 'sahlab', name: 'سحلب بالمكسرات', icon: '🌰', phrase: 'سحلب بالمكسرات للشتا!', boost: false },
  { id: 'mint', name: 'شاي بالنعناع', icon: '🌿', phrase: 'شاي بالنعناع الفريش!', boost: false },
  { id: 'karkadeh', name: 'كركديه ساقع', icon: '🌺', phrase: 'كركديه ساقع يروق الدم!', boost: false },
  { id: 'mango', name: 'عصير مانجو فريش', icon: '🥭', phrase: 'مانجو فريش تقيلة!', boost: false },
  { id: 'frappe', name: 'فرابتشينو فانيليا', icon: '🥤', phrase: 'فرابتشينو فانيليا!', boost: false },
  { id: 'matcha', name: 'ماتشا لاتيه', icon: '🍵', phrase: 'ماتشا لاتيه على الأصول!', boost: true },
  { id: 'anis', name: 'ينسون دافي', icon: '🌼', phrase: 'ينسون دافي يهدي الأعصاب!', boost: false },
  { id: 'hotchoc', name: 'هوت شوكليت مارشميلو', icon: '🔥', phrase: 'هوت شوكليت بالمارشميلو!', boost: false },
  { id: 'croissant', name: 'كرواسون زبدة', icon: '🥐', phrase: 'كرواسون سخن من الفرن!', boost: false },
  { id: 'cheesecake', name: 'تشيز كيك توت', icon: '🍰', phrase: 'تشيز كيك بالتوت!', boost: false },
  { id: 'waffle', name: 'وافل نوتيلا', icon: '🧇', phrase: 'وافل نوتيلا وفراولة!', boost: false },
  { id: 'omali', name: 'طاجن أم علي', icon: '🍮', phrase: 'طاجن أم علي سخن!', boost: false },
  { id: 'shisha_apple', name: 'شيشة تفاحتين', icon: '💨', phrase: 'ولعلنا حجر تفاحتين يا سيد!', boost: false }
];

export const QUICK_EMOTES = ['❤️', '😂', '😎', '🔥', '☕', '👏', '👑', '🎉', '😍', '🤝', '🎵', '💨', '🎮', '⚡', '🌟', '👍', '🥳', '💎'];

export const OUTFIT_COLORS = [
  '#d97706', '#b45309', '#78350f', '#dc2626', '#e11d48', '#db2777',
  '#9333ea', '#6366f1', '#2563eb', '#0284c7', '#0891b2', '#0d9488',
  '#059669', '#16a34a', '#65a30d', '#ca8a04', '#f59e0b', '#f97316',
  '#1e293b', '#334155', '#475569', '#e2e8f0', '#fef3c7', '#111827'
];

export const HAT_OPTIONS = [
  { id: 'none', name: 'بدون غطاء', icon: '🙂' },
  { id: 'crown', name: 'تاج ملكي', icon: '👑' },
  { id: 'fez', name: 'طربوش بلدي', icon: '🎩' },
  { id: 'cap', name: 'كاب كاجوال', icon: '🧢' },
  { id: 'headphones', name: 'سماعات جيمينج', icon: '🎧' },
  { id: 'halo', name: 'هالة نور', icon: '😇' },
  { id: 'wizard', name: 'قبعة ساحر', icon: '🧙' },
  { id: 'chef', name: 'قبعة شيف', icon: '👨‍🍳' },
  { id: 'tophat', name: 'قبعة كلاسيك', icon: '🤵' }
];

export const AURA_OPTIONS = [
  { id: 'none', name: 'بدون هالة', icon: '⚪' },
  { id: 'gold', name: 'هالة ذهبية VIP', icon: '🟡' },
  { id: 'cyan', name: 'نيون سماوي', icon: '🔵' },
  { id: 'rose', name: 'وردي متوهج', icon: '🩷' },
  { id: 'emerald', name: 'زمردي', icon: '🟢' },
  { id: 'purple', name: 'بنفسجي ملكي', icon: '🟣' },
  { id: 'fire', name: 'ناري متقد', icon: '🟠' },
  { id: 'white', name: 'نور أبيض', icon: '✨' }
];

export const SKIN_TONES = [
  '#ffdfc4', '#f1c29b', '#e0ac69', '#c68642', '#8d5524', '#5c3818', '#bae6fd', '#ddd6fe'
];

export const PANTS_COLORS = [
  '#1e293b', '#0f172a', '#334155', '#1e3a8a', '#3f2e21', '#7f1d1d', '#064e3b', '#e2e8f0'
];

export const HAIR_STYLES = [
  { id: 'short', name: 'قصير عصري', icon: '💇' },
  { id: 'spiky', name: 'سبايكي جيمر', icon: '⚡' },
  { id: 'curly', name: 'كيرلي فوليوم', icon: '🌀' },
  { id: 'long', name: 'طويل ناعم', icon: '✨' },
  { id: 'mohawk', name: 'موهوك نيون', icon: '🔥' },
  { id: 'none', name: 'أصلع / بدون', icon: '🧑' }
];

export const HAIR_COLORS = [
  '#1a1412', '#4a2e1b', '#8b5a2b', '#e6b85c', '#dc2626', '#2563eb', '#a855f7', '#ec4899', '#e2e8f0', '#10b981'
];

export const EYEWEAR_OPTIONS = [
  { id: 'none', name: 'بدون نظارة', icon: '👀' },
  { id: 'shades', name: 'نظارة شمس', icon: '🕶️' },
  { id: 'cyber', name: 'فايزر نيون', icon: '🥽' },
  { id: 'round', name: 'نظارة دائرية', icon: '👓' },
  { id: 'gold', name: 'نظارة ذهبية', icon: '✨' }
];

export const BACK_GEAR_OPTIONS = [
  { id: 'none', name: 'بدون إضافات', icon: '➖' },
  { id: 'angel_wings', name: 'أجنحة ملاك', icon: '🪽' },
  { id: 'neon_wings', name: 'أجنحة نيون', icon: '🦋' },
  { id: 'cape', name: 'عباءة ملكية', icon: '🦸' },
  { id: 'backpack', name: 'شنطة ظهر', icon: '🎒' },
  { id: 'jetpack', name: 'جيت باك نفاث', icon: '🚀' },
  { id: 'guitar', name: 'جيتار خشبي', icon: '🎸' }
];

export const PET_OPTIONS = [
  { id: 'none', name: 'بدون مرافق', icon: '➖' },
  { id: 'coffee_bot', name: 'كوب قهوة طائر', icon: '☕' },
  { id: 'drone', name: 'درون سايبربانك', icon: '🤖' },
  { id: 'star', name: 'نجمة ذهبية', icon: '⭐' },
  { id: 'cat', name: 'قطة ظريفة', icon: '🐱' },
  { id: 'dragon', name: 'تنين صغير', icon: '🐉' }
];

export const MINECRAFT_BADGES = [
  { id: 'auto', label: 'تلقائي', color: '#55ff55' },
  { id: 'VIP', label: 'VIP', color: '#ffaa00' },
  { id: 'PRO', label: 'PRO', color: '#55ffff' },
  { id: 'KING', label: 'KING', color: '#ffd700' },
  { id: 'GAMER', label: 'GAMER', color: '#ff55ff' },
  { id: 'BARISTA', label: 'BARISTA', color: '#f4c47c' },
  { id: 'LEGEND', label: 'LEGEND', color: '#ff5555' },
  { id: 'MVP+', label: 'MVP+', color: '#38bdf8' }
];

export const ANIM_OPTIONS = [
  { id: 'idle', name: 'وقفة طبيعية', icon: '🧍' },
  { id: 'dance', name: 'رقص واحتفال', icon: '🕺' },
  { id: 'wave', name: 'تحية للصحاب', icon: '👋' },
  { id: 'cheer', name: 'تشجيع وحماس', icon: '🙌' }
];

/* 18 Rich 3D Buildable Assets for Easy Add/Remove Build Mode */
export const FURNITURE_CATALOG = [
  { id: 'table', name: 'ترابيزة قهوة', icon: '🪑' },
  { id: 'sofa', name: 'كنبة فاخرة', icon: '🛋️' },
  { id: 'chair', name: 'كرسي مريح', icon: '💺' },
  { id: 'shisha', name: 'شيشة مضيئة', icon: '💨' },
  { id: 'plant', name: 'نبات زينة', icon: '🪴' },
  { id: 'lantern', name: 'فانوس مضيء', icon: '🏮' },
  { id: 'neon_pillar', name: 'عمود نيون', icon: '💡' },
  { id: 'arcade', name: 'جهاز أركيد', icon: '🕹️' },
  { id: 'bookshelf', name: 'مكتبة كتب', icon: '📚' },
  { id: 'rug', name: 'سجادة فاخرة', icon: '🧶' },
  { id: 'piano', name: 'بيانو كلاسيك', icon: '🎹' },
  { id: 'jukebox', name: 'جوك بوكس موسيقى', icon: '📻' },
  { id: 'firepit', name: 'موقد نار دافي', icon: '🔥' },
  { id: 'umbrella', name: 'شمسية تراس', icon: '⛱️' },
  { id: 'balloons', name: 'بالونات حفلة', icon: '🎈' },
  { id: 'aquarium', name: 'حوض سمك مضيء', icon: '🐠' },
  { id: 'coffee_cart', name: 'عربية قهوة', icon: '🛒' },
  { id: 'trophy', name: 'تمثال وكأس ذهبي', icon: '🏆' }
];

export const WEATHER_OPTIONS = [
  { id: 'fireflies', name: 'يراع مضيء', icon: '✨' },
  { id: 'clear', name: 'صافي', icon: '🌤️' },
  { id: 'rain', name: 'مطر ليلي', icon: '🌧️' },
  { id: 'snow', name: 'ثلج شتوي', icon: '❄️' },
  { id: 'petals', name: 'بتلات ورد', icon: '🌸' },
  { id: 'confetti', name: 'احتفال وكونفيتي', icon: '🎊' },
  { id: 'embers', name: 'شرر دفاية', icon: '🔥' },
  { id: 'steam', name: 'بخار قهوة', icon: '☕' }
];

export const CAFE_RANKS = [
  { min: 0, title: 'زبون جديد', icon: '☕' },
  { min: 50, title: 'صاحب مزاج', icon: '✨' },
  { min: 150, title: 'حريف قهوة', icon: '🔥' },
  { min: 300, title: 'عميد القعدة', icon: '💎' },
  { min: 600, title: 'معلم القهوة', icon: '👑' },
  { min: 1000, title: 'أسطورة العالم 3D', icon: '🌟' }
];

export function getRankForBeans(beans) {
  let rank = CAFE_RANKS[0];
  for (const r of CAFE_RANKS) {
    if (beans >= r.min) rank = r;
  }
  return rank;
}
