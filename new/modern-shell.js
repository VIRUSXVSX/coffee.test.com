/* ==========================================================================
   القهوة يا معلم (coffee.com) — Unified Collapsible Shell v3
   - Fixed Top Header + Internally Scrollable Nav + Fixed Bottom Footer (Theme & Profile)
   - Only Main Pages in Sidebar + 3-Dots "خدمات أكتر" Submenu (both Expanded & Collapsed)
   - Public Landing Auth Guard: index.html, post.html, login.html, signup.html open without login;
     all other pages redirect guests cleanly to login.html?next=...
   - Command Palette (⌘K) + Live Network Connectivity Monitor
   ========================================================================== */
(function () {
  var root = document.documentElement;

  // 1. Synchronous zero-flash restore (runs before first paint)
  try {
    root.classList.add('no-transitions');
    if (localStorage.getItem('coffee_sidebar_collapsed') === 'true') {
      root.classList.add('coffee-sidebar-collapsed');
    }
    var savedTheme = localStorage.getItem('theme') || 'system';
    var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    var resolved = savedTheme === 'system' ? (prefersDark ? 'dark' : 'light') : savedTheme;
    root.setAttribute('data-theme', resolved);
    root.setAttribute('data-theme-mode', savedTheme);
  } catch (e) { }

  function enableTransitions() {
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        root.classList.remove('no-transitions');
      });
    });
  }

  // Global toast helper
  var toastTimer = null;
  window.coffeeToast = function (msg) {
    var el = document.getElementById('coffeeToast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'coffeeToast';
      el.className = 'coffee-toast';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.classList.remove('show');
    }, 2500);
  };

  // Public pages accessible WITHOUT login
  var PUBLIC_PAGES = ['index.html', '', 'post.html', 'user.html', 'login.html', 'signup.html'];

  // =========================================================================
  // MOBILE BOTTOM BAR CONFIG — تحكم في شريط الموبايل من مكان واحد لكل الموقع!
  // style: 'floating' (الشريط العائم الزجاجي الجديد مع زر القائمة الدائري)
  //     أو 'default'  (الشريط السفلي الكلاسيكي العادي)
  // =========================================================================
  var BOTTOM_BAR_CONFIG = {
    enabled: true,
    defaultStyle: 'default', // 'floating' | 'default'
    storageKey: 'coffee_bottom_bar_style'
  };

  var BOTTOM_BAR_ITEMS = [
    { href: 'dashboard.html', icon: 'fa-solid fa-mug-hot', label: 'الصالة' },
    { href: 'search.html', icon: 'fa-solid fa-magnifying-glass', label: 'بحث' },
    { href: 'games.html', icon: 'fa-solid fa-gamepad', label: 'الألعاب' },
    { href: 'chat.html', icon: 'fa-solid fa-message', label: 'المحادسات' }


  ];

  function getBottomBarStyle() {
    try {
      var saved = localStorage.getItem(BOTTOM_BAR_CONFIG.storageKey);
      if (saved === 'default' || saved === 'floating') return saved;
    } catch (e) { }
    return BOTTOM_BAR_CONFIG.defaultStyle;
  }

  window.setCoffeeBottomBarStyle = function (style) {
    var safe = style === 'default' ? 'default' : 'floating';
    try { localStorage.setItem(BOTTOM_BAR_CONFIG.storageKey, safe); } catch (e) { }
    var dock = document.getElementById('coffeeMobileDock');
    if (dock) {
      dock.classList.toggle('is-floating', safe === 'floating');
      dock.classList.toggle('is-default', safe === 'default');
    }
    document.querySelectorAll('[data-bottom-bar-style]').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-bottom-bar-style') === safe);
    });
  };

  // Main Core Sidebar Items ONLY (clean, uncluttered)
  var MAIN_NAV_ITEMS = [
    // { href: 'index.html', icon: 'fa-solid fa-house', label: 'الرئيسية', desc: 'الصفحة الرئيسية للقهوة', public: true },
    { href: 'dashboard.html', icon: 'fa-solid fa-mug-hot', label: 'الصالة', desc: 'آخر المشاريب والتريند' },
    { href: 'search.html', icon: 'fa-solid fa-magnifying-glass', label: 'الاستعلامات', desc: 'ابحث في كل حاجة في القهوة' },
    { href: 'friends.html', icon: 'fa-solid fa-user-group', label: 'شلة الصحاب', desc: 'أصحابك وطلبات الصداقة' },
    { href: 'chat.html', icon: 'fa-solid fa-comments', label: 'المحادثات', desc: 'دردشة مباشرة مع الشلة' },
    { href: 'notifications.html', icon: 'fa-solid fa-bell', label: 'الإشعارات', desc: 'كل التنبيهات والواجبات' },
    { href: 'profile.html', icon: 'fa-solid fa-user', label: 'حسابي', desc: 'ملفك الشخصي ومشاريبك' }
  ];

  // Secondary Services inside the 3-Dots "خدمات أكتر" Sub-Menu
  var MORE_SERVICES_ITEMS = [
    { href: 'games.html', icon: 'fa-solid fa-gamepad', label: 'صالة الألعاب', desc: 'دومينو، شطرنج، إكس أو', badge: 'ألعاب' },
    // { href: 'fadfada.html', icon: 'fa-solid fa-user-secret', label: 'بير الأسرار', desc: 'فضفض براحتك بهوية مخفية', badge: 'قسم' },
    // { href: 'tv.html', icon: 'fa-solid fa-tv', label: 'السينما والتلفزيون', desc: 'اتفرج واسهر مع الشلة', badge: 'قسم' },
    { href: 'settings.html', icon: 'fa-solid fa-gear', label: 'الإعدادات والخصوصية', desc: 'تحكم في حسابك وإشعاراتك', badge: 'إعدادات' },
    // { href: 'settings-account.html', icon: 'fa-solid fa-user-pen', label: 'تعديل بيانات الحساب', desc: 'غيّر صورتك واسمك والبايو', badge: 'الحساب' },
    // { href: 'appearance.html', icon: 'fa-solid fa-palette', label: 'المظهر والألوان', desc: 'تخصيص ثيم القهوة', badge: 'مظهر' },
    { href: 'updates.html', icon: 'fa-solid fa-bullhorn', label: 'سجل التحديثات', desc: 'إيه الجديد في القهوة؟', badge: 'أخبار' },
    { href: 'about.html', icon: 'fa-solid fa-circle-info', label: 'عن القهوة', desc: 'حكايتنا وأصل الفكرة', badge: 'معلومات' }
  ];

  var EXTRA_SEARCH_ITEMS = [
    { href: 'games-domino.html', icon: 'fa-solid fa-dice', label: 'دومينو القهوة', desc: 'لعبة الدومينو الكلاسيكية', badge: 'لعبة' },
    { href: 'games-chess.html', icon: 'fa-solid fa-chess-knight', label: 'شطرنج', desc: 'العب شطرنج أونلاين', badge: 'لعبة' },
    { href: 'games-xo.html', icon: 'fa-solid fa-xmark', label: 'إكس أو (XO)', desc: 'جولة سريعة مع صاحبك', badge: 'لعبة' },
    { href: 'friends-requests.html', icon: 'fa-solid fa-user-plus', label: 'طلبات الصداقة', desc: 'شوف مين بعتلك طلب', badge: 'الشلة' }
  ];

  var isUserAuthenticated = null; // null = unknown, true = logged in, false = guest

  function getCurrentPage() {
    var path = window.location.pathname || '';
    var file = path.split('/').pop() || 'index.html';
    return (file.split('?')[0].split('#')[0] || 'index.html').toLowerCase();
  }

  function isPublicPage(pageName) {
    return PUBLIC_PAGES.indexOf((pageName || '').toLowerCase()) !== -1;
  }

  function applyCoffeeTheme(mode) {
    var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    var resolved = mode === 'system' ? (prefersDark ? 'dark' : 'light') : mode;
    root.setAttribute('data-theme', resolved);
    root.setAttribute('data-theme-mode', mode);
    try { localStorage.setItem('theme', mode); } catch (e) { }

    if (typeof window.setTheme === 'function') {
      try {
        var btns = {
          light: document.getElementById('btn-light'),
          dark: document.getElementById('btn-dark'),
          system: document.getElementById('btn-system')
        };
        Object.keys(btns).forEach(function (k) {
          if (!btns[k]) return;
          if (btns[k].classList.contains('coffee-visual-theme-card')) {
            btns[k].classList.toggle('active', k === mode);
          } else {
            btns[k].className = k === mode ? 'theme-btn active btn-primary' : 'theme-btn btn-outline';
          }
        });
      } catch (e) { }
    }

    var labelEl = document.getElementById('coffeeThemeLabel');
    var iconEl = document.getElementById('coffeeThemeIcon');
    if (labelEl) {
      labelEl.textContent = mode === 'light' ? 'الوضع النهاري' : mode === 'dark' ? 'سهرة القهوة' : 'حسب النظام';
    }
    if (iconEl) {
      iconEl.className = mode === 'light' ? 'fa-solid fa-sun' : mode === 'dark' ? 'fa-solid fa-moon' : 'fa-solid fa-desktop';
    }
    document.querySelectorAll('.coffee-theme-card').forEach(function (c) {
      c.classList.toggle('active', c.getAttribute('data-coffee-theme') === mode);
    });
  }

  function setupConnectivityMonitor() {
    if (document.getElementById('coffeeNetBanner')) return;
    var net = document.createElement('div');
    net.id = 'coffeeNetBanner';
    net.className = 'coffee-net-banner';
    document.body.appendChild(net);

    var hideTimer = null;
    function showNetState(online, initial) {
      clearTimeout(hideTimer);
      if (!online) {
        net.className = 'coffee-net-banner is-offline show';
        net.innerHTML = '<i class="fa-solid fa-wifi"></i><span>انقطع اتصال الإنترنت.. بنحاول نوصلك بالقهوة</span>';
      } else if (!initial) {
        net.className = 'coffee-net-banner is-online show';
        net.innerHTML = '<i class="fa-solid fa-circle-check"></i><span>رجع الاتصال بالقهوة يا معلم ✓</span>';
        hideTimer = setTimeout(function () { net.classList.remove('show'); }, 2800);
      }
    }

    window.addEventListener('offline', function () { showNetState(false, false); });
    window.addEventListener('online', function () { showNetState(true, false); });
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      showNetState(false, true);
    }
  }

  function initShell() {
    enableTransitions();
    setupConnectivityMonitor();

    var currentPage = getCurrentPage();
    var isAuthPage = currentPage === 'login.html' || currentPage === 'signup.html';
    var isImmersive = currentPage === 'room.html' || currentPage === 'virtual.html';

    if (window.matchMedia) {
      window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function () {
        if ((localStorage.getItem('theme') || 'system') === 'system') {
          applyCoffeeTheme('system');
        }
      });
    }

    if (isAuthPage || isImmersive) return;

    document.body.classList.add('has-coffee-shell');

    // Hide duplicate legacy mobile drawer & legacy mobile bottom bar (unified in modern-shell.js)
    var oldMobileSidebar = document.getElementById('mobileSidebar');
    var oldMobileOverlay = document.getElementById('mobileSidebarOverlay');
    if (oldMobileSidebar) oldMobileSidebar.style.display = 'none';
    if (oldMobileOverlay) oldMobileOverlay.style.display = 'none';
    if (BOTTOM_BAR_CONFIG.enabled) {
      document.querySelectorAll('.mobile-bottom-bar').forEach(function (el) {
        el.style.display = 'none';
      });
    }

    function isMorePageActive() {
      return MORE_SERVICES_ITEMS.some(function (m) {
        return currentPage === m.href || (m.href === 'games.html' && currentPage.indexOf('games-') === 0);
      });
    }

    var mainNavHtml = MAIN_NAV_ITEMS.map(function (item) {
      var isActive =
        currentPage === item.href ||
        (item.href === 'dashboard.html' && currentPage === 'post.html') ||
        (item.href === 'friends.html' && (currentPage === 'friends-requests.html' || currentPage === 'user-friends.html')) ||
        (item.href === 'profile.html' && currentPage === 'user.html');
      return (
        '<a href="' + item.href + '" class="coffee-nav-item' + (isActive ? ' active' : '') + '" data-protected="' + (item.public ? '0' : '1') + '" title="' + item.label + '">' +
        '<i class="' + item.icon + '"></i>' +
        '<span class="coffee-nav-label">' + item.label + '</span>' +
        '</a>'
      );
    }).join('');

    var moreMenuHtml = MORE_SERVICES_ITEMS.map(function (item) {
      var isActive = currentPage === item.href || (item.href === 'games.html' && currentPage.indexOf('games-') === 0);
      return (
        '<a href="' + item.href + '" class="coffee-more-item' + (isActive ? ' active' : '') + '" data-protected="1">' +
        '<span class="coffee-more-item-icon"><i class="' + item.icon + '"></i></span>' +
        '<span class="coffee-more-item-text">' +
        '<strong>' + item.label + '</strong>' +
        '<small>' + item.desc + '</small>' +
        '</span>' +
        '</a>'
      );
    }).join('');

    var sidebarHTML =
      '<div class="coffee-drawer-backdrop" id="coffeeDrawerBackdrop"></div>' +
      '<aside class="coffee-sidebar" id="coffeeSidebar" aria-label="التنقل الرئيسي">' +
      // 1. FIXED TOP HEADER
      '<div class="coffee-sidebar-header-fixed">' +
      '<div class="coffee-brand-row">' +
      '<a href="index.html" class="coffee-brand-link" aria-label="القهوة - الرئيسية">' +
      '<img src="images/logo1.png" alt="القهوة" onerror="this.style.display=\'none\'">' +
      '<span class="coffee-brand-wordmark">القهوة</span>' +
      '</a>' +
      '<button type="button" class="coffee-sidebar-toggle" id="coffeeSidebarToggle" title="طي/توسيع القائمة (⌘B)" aria-label="طي أو توسيع القائمة">' +
      '<i class="fa-solid fa-table-columns"></i>' +
      '</button>' +
      '<button type="button" class="coffee-drawer-close" id="coffeeDrawerClose" aria-label="إغلاق القائمة">' +
      '<i class="fa-solid fa-xmark"></i>' +
      '</button>' +
      '</div>' +

      '<button type="button" class="coffee-sidebar-search" id="coffeeSidebarSearchBtn" title="بحث سريع (⌘K)">' +
      '<span class="coffee-sidebar-search-left">' +
      '<i class="fa-solid fa-magnifying-glass"></i>' +
      '<span class="coffee-nav-label">بحث في القهوة...</span>' +
      '</span>' +
      '<span class="coffee-kbd">⌘K</span>' +
      '</button>' +

      '<a href="dashboard.html?compose=1" class="coffee-sidebar-cta" id="coffeeSidebarWriteBtn" data-protected="1" title="نزّل مشروب جديد">' +
      '<i class="fa-solid fa-pen-to-square"></i>' +
      '<span class="coffee-nav-label">نزّل مشروب</span>' +
      '</a>' +
      '</div>' +

      // 2. INTERNALLY SCROLLABLE MIDDLE NAV AREA
      '<div class="coffee-sidebar-scroll-area">' +
      '<div class="coffee-sidebar-section-label">الأساسي</div>' +
      '<nav class="coffee-nav-list">' +
      mainNavHtml +
      '<button type="button" class="coffee-nav-item coffee-more-trigger' + (isMorePageActive() ? ' active' : '') + '" id="coffeeMoreServicesBtn" title="خدمات أكتر">' +
      '<i class="fa-solid fa-ellipsis"></i>' +
      '<span class="coffee-nav-label">خدمات أكتر</span>' +
      '<i class="fa-solid fa-chevron-left coffee-more-arrow"></i>' +
      '</button>' +
      '</nav>' +
      '</div>' +

      // 3. FIXED BOTTOM FOOTER (THEME + PROFILE — NEVER SCROLLS)
      '<div class="coffee-sidebar-footer coffee-sidebar-footer-fixed">' +
      '<button type="button" class="coffee-theme-trigger" id="coffeeThemeTrigger" title="تغيير المظهر">' +
      '<span class="coffee-theme-trigger-left">' +
      '<i class="fa-solid fa-moon" id="coffeeThemeIcon"></i>' +
      '<span class="coffee-nav-label" id="coffeeThemeLabel">المظهر</span>' +
      '</span>' +
      '<i class="fa-solid fa-chevron-up" style="font-size:0.72rem;"></i>' +
      '</button>' +

      '<div class="coffee-sidebar-profile-wrap" id="coffeeSidebarProfileWrap">' +
      '<button type="button" class="coffee-sidebar-profile-btn" id="coffeeSidebarProfileBtn" title="حسابي">' +
      '<span class="coffee-sp-left">' +
      '<span class="coffee-sp-avatar-wrap">' +
      '<img src="images/user.png" alt="Profile" class="coffee-sp-avatar" id="coffeeSpAvatar">' +
      '<span class="coffee-sp-status" id="coffeeSpStatus" style="display:none;"></span>' +
      '</span>' +
      '<span class="coffee-sp-info">' +
      '<span class="coffee-sp-name" id="coffeeSpName">زائر القهوة</span>' +
      '<span class="coffee-sp-role" id="coffeeSpRole">سجّل دخولك</span>' +
      '</span>' +
      '</span>' +
      '<i class="fa-solid fa-chevron-up coffee-sp-chevron"></i>' +
      '</button>' +
      '</div>' +
      '</div>' +
      '</aside>' +

      // Floating 3-Dots "More Services" Sub-Menu (Responsive across all viewports)
      '<div class="coffee-more-submenu" id="coffeeMoreServicesMenu" role="menu" aria-label="خدمات القهوة الإضافية">' +
      '<div class="coffee-more-header">' +
      '<span><i class="fa-solid fa-cubes"></i> خدمات وأقسام أكتر</span>' +
      '<button type="button" class="coffee-more-close" id="coffeeMoreCloseBtn" aria-label="إغلاق"><i class="fa-solid fa-xmark"></i></button>' +
      '</div>' +
      '<div class="coffee-more-grid">' + moreMenuHtml + '</div>' +
      '</div>' +

      // Floating Profile Sub-Menu
      '<div class="coffee-profile-submenu" id="coffeeProfileSubmenu" role="menu" aria-label="قائمة الحساب">' +
      '<div class="coffee-psm-header">' +
      '<img src="images/user.png" alt="Profile" id="coffeePsmAvatar">' +
      '<div class="coffee-psm-header-info">' +
      '<div class="coffee-psm-header-name" id="coffeePsmName">زائر القهوة</div>' +
      '<div class="coffee-psm-header-sub" id="coffeePsmSub">سجّل دخولك للمشاركة</div>' +
      '</div>' +
      '</div>' +
      '<div id="coffeePsmLinks">' +
      '<a href="login.html" class="coffee-psm-item"><i class="fa-solid fa-right-to-bracket"></i> تسجيل الدخول</a>' +
      '<a href="signup.html" class="coffee-psm-item"><i class="fa-solid fa-user-plus"></i> عضوية جديدة</a>' +
      '</div>' +
      '</div>' +

      // Visual Theme Popover Card (Light / Dark / System)
      '<div class="coffee-theme-popover" id="coffeeThemePopover" role="dialog" aria-label="اختيار المظهر">' +
      '<button type="button" class="coffee-theme-card" data-coffee-theme="light">' +
      '<div class="coffee-theme-preview is-light"><div class="p-bar"></div><div class="p-body"></div></div>' +
      '<span class="coffee-theme-card-label"><i class="fa-solid fa-sun"></i> فاتح</span>' +
      '</button>' +
      '<button type="button" class="coffee-theme-card" data-coffee-theme="dark">' +
      '<div class="coffee-theme-preview is-dark"><div class="p-bar"></div><div class="p-body"></div></div>' +
      '<span class="coffee-theme-card-label"><i class="fa-solid fa-moon"></i> سهرة</span>' +
      '</button>' +
      '<button type="button" class="coffee-theme-card" data-coffee-theme="system">' +
      '<div class="coffee-theme-preview is-system">' +
      '<div class="s-light"><div class="p-bar"></div><div class="p-body"></div></div>' +
      '<div class="s-dark"><div class="p-bar"></div><div class="p-body"></div></div>' +
      '</div>' +
      '<span class="coffee-theme-card-label"><i class="fa-solid fa-desktop"></i> النظام</span>' +
      '</button>' +
      '</div>' +

      // Unified Mobile Bottom Bar (2 Styles: 'floating' Liquid Glass OR 'default' Classic)
      (BOTTOM_BAR_CONFIG.enabled ? (
        '<nav class="coffee-mobile-dock ' + (getBottomBarStyle() === 'default' ? 'is-default' : 'is-floating') + '" id="coffeeMobileDock" aria-label="شريط التنقل السفلي">' +
        '<div class="coffee-dock-pill">' +
        BOTTOM_BAR_ITEMS.map(function (it) {
          var act = currentPage === it.href ||
            (it.href === 'dashboard.html' && currentPage === 'post.html') ||
            (it.href === 'games.html' && currentPage.indexOf('games-') === 0);
          return (
            '<a href="' + it.href + '" class="coffee-dock-item' + (act ? ' active' : '') + '">' +
            '<i class="' + it.icon + '"></i>' +
            '<span>' + it.label + '</span>' +
            '</a>'
          );
        }).join('') +
        '<button type="button" class="coffee-dock-item coffee-dock-inline-menu" id="coffeeDockInlineMenuBtn" aria-label="القائمة">' +
        '<i class="fa-solid fa-bars"></i>' +
        '<span>القائمة</span>' +
        '</button>' +
        '</div>' +
        '<button type="button" class="coffee-dock-float-menu" id="coffeeDockFloatMenuBtn" aria-label="فتح القائمة" title="القائمة">' +
        '<i class="fa-solid fa-bars"></i>' +
        '</button>' +
        '</nav>'
      ) : '') +

      // Command-Palette Search Modal (⌘K)
      '<div class="coffee-modal-backdrop" id="coffeeCmdBackdrop" aria-hidden="true">' +
      '<div class="coffee-cmd-modal" role="dialog" aria-modal="true" aria-label="بحث سريع في القهوة">' +
      '<div class="coffee-cmd-header">' +
      '<i class="fa-solid fa-magnifying-glass" style="color:var(--hn-text-muted);"></i>' +
      '<input type="text" class="coffee-cmd-input" id="coffeeCmdInput" placeholder="دوّر على عضو، مشروب، لعبة، أو خدمة..." autocomplete="off">' +
      '<button type="button" class="coffee-drawer-close" id="coffeeCmdClose" style="display:inline-flex;" aria-label="إغلاق">' +
      '<i class="fa-solid fa-xmark"></i>' +
      '</button>' +
      '</div>' +
      '<div class="coffee-cmd-results" id="coffeeCmdResults"></div>' +
      '<div class="coffee-cmd-footer">' +
      '<span>اضغط Enter للبحث الشامل في كل الموقع</span>' +
      '<span><strong>ESC</strong> للإغلاق</span>' +
      '</div>' +
      '</div>' +
      '</div>';

    var shellContainer = document.createElement('div');
    shellContainer.innerHTML = sidebarHTML;
    while (shellContainer.firstChild) {
      document.body.appendChild(shellContainer.firstChild);
    }

    // Scroll Progress Bar
    var progressBar = document.createElement('div');
    progressBar.className = 'coffee-scroll-progress';
    progressBar.id = 'coffeeScrollProgress';
    document.body.appendChild(progressBar);
    window.addEventListener('scroll', function () {
      var doc = document.documentElement;
      var max = doc.scrollHeight - doc.clientHeight;
      progressBar.style.width = (max > 0 ? Math.min(100, (window.scrollY / max) * 100) : 0) + '%';
    }, { passive: true });

    // Topbar Desktop Search Pill (Mobile menu trigger kept commented out per request)
    var navbar = document.querySelector('.navbar');
    if (navbar) {
      /*
      <!-- DISABLED MOBILE MENU BUTTON (NOT DELETED) -->
      var menuBtn = document.createElement('button');
      menuBtn.type = 'button';
      menuBtn.className = 'coffee-mobile-menu-trigger';
      menuBtn.id = 'coffeeMobileMenuBtn';
      menuBtn.setAttribute('aria-label', 'فتح القائمة');
      menuBtn.innerHTML = '<i class="fa-solid fa-bars"></i>';
      navbar.insertBefore(menuBtn, navbar.firstChild);
      */
      var searchPill = document.createElement('button');
      searchPill.type = 'button';
      searchPill.className = 'coffee-topbar-search';
      searchPill.id = 'coffeeTopbarSearchBtn';
      searchPill.innerHTML =
        '<span class="coffee-topbar-search-left">' +
        '<i class="fa-solid fa-magnifying-glass"></i>' +
        '<span class="coffee-topbar-search-text">دوّر في كل القهوة...</span>' +
        '</span>' +
        '<span class="coffee-kbd">⌘K</span>';
      var navActions = navbar.querySelector('.nav-actions-formal') || navbar.querySelector('.nav-right');
      if (navActions) navbar.insertBefore(searchPill, navActions);
      else navbar.appendChild(searchPill);
    }

    // DOM References
    var sidebarEl = document.getElementById('coffeeSidebar');
    var toggleBtn = document.getElementById('coffeeSidebarToggle');
    var drawerBackdrop = document.getElementById('coffeeDrawerBackdrop');
    var drawerClose = document.getElementById('coffeeDrawerClose');
    var cmdBackdrop = document.getElementById('coffeeCmdBackdrop');
    var cmdInput = document.getElementById('coffeeCmdInput');
    var cmdResults = document.getElementById('coffeeCmdResults');
    var themeTrigger = document.getElementById('coffeeThemeTrigger');
    var themePopover = document.getElementById('coffeeThemePopover');
    var profileBtn = document.getElementById('coffeeSidebarProfileBtn');
    var profileSubmenu = document.getElementById('coffeeProfileSubmenu');
    var moreBtn = document.getElementById('coffeeMoreServicesBtn');
    var moreMenu = document.getElementById('coffeeMoreServicesMenu');

    function closeAllPopovers() {
      themePopover.classList.remove('open');
      themeTrigger.classList.remove('active');
      if (profileSubmenu && profileBtn) {
        profileSubmenu.classList.remove('open');
        profileBtn.classList.remove('active');
      }
      if (moreMenu && moreBtn) {
        moreMenu.classList.remove('open');
        moreBtn.classList.remove('open');
      }
    }

    function syncScrollLock() {
      var locked =
        sidebarEl.classList.contains('mobile-open') ||
        cmdBackdrop.classList.contains('open');
      document.body.classList.toggle('coffee-scroll-locked', locked);
    }

    function toggleCollapse() {
      closeAllPopovers();
      var isCollapsed = root.classList.toggle('coffee-sidebar-collapsed');
      try { localStorage.setItem('coffee_sidebar_collapsed', String(isCollapsed)); } catch (e) { }
    }

    function openDrawer() {
      closeAllPopovers();
      sidebarEl.classList.add('mobile-open');
      drawerBackdrop.classList.add('open');
      syncScrollLock();
    }

    function closeDrawer() {
      sidebarEl.classList.remove('mobile-open');
      drawerBackdrop.classList.remove('open');
      syncScrollLock();
    }

    if (toggleBtn) toggleBtn.addEventListener('click', toggleCollapse);
    if (drawerClose) drawerClose.addEventListener('click', closeDrawer);
    if (drawerBackdrop) drawerBackdrop.addEventListener('click', closeDrawer);

    var legacyMobileBtn = document.getElementById('mobileMenuBtn');
    if (legacyMobileBtn) {
      legacyMobileBtn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        openDrawer();
      });
    }

    var dockFloatBtn = document.getElementById('coffeeDockFloatMenuBtn');
    var dockInlineBtn = document.getElementById('coffeeDockInlineMenuBtn');
    if (dockFloatBtn) dockFloatBtn.addEventListener('click', openDrawer);
    if (dockInlineBtn) dockInlineBtn.addEventListener('click', openDrawer);

    // 3-Dots "More Services" Submenu Toggle (Fully viewport-clamped & responsive on ALL sizes)
    function positionMoreMenu() {
      if (!moreMenu || !moreBtn) return;
      var vw = window.innerWidth;
      var vh = window.innerHeight;
      if (vw <= 900) {
        moreMenu.style.right = '12px';
        moreMenu.style.left = '12px';
        moreMenu.style.top = 'auto';
        moreMenu.style.bottom = '14px';
        moreMenu.style.width = 'auto';
        return;
      }
      var sidebarW = root.classList.contains('coffee-sidebar-collapsed') ? 72 : 260;
      var menuW = Math.min(310, vw - sidebarW - 24);
      var rect = moreBtn.getBoundingClientRect();
      var estH = Math.min(moreMenu.scrollHeight || 380, vh - 32);
      var desiredTop = rect.top - 24;
      var clampedTop = Math.max(16, Math.min(vh - estH - 16, desiredTop));

      moreMenu.style.width = menuW + 'px';
      moreMenu.style.right = (sidebarW + 10) + 'px';
      moreMenu.style.left = 'auto';
      moreMenu.style.top = clampedTop + 'px';
      moreMenu.style.bottom = 'auto';
    }

    var moreCloseBtn = document.getElementById('coffeeMoreCloseBtn');
    if (moreCloseBtn) {
      moreCloseBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        closeAllPopovers();
      });
    }

    if (moreBtn && moreMenu) {
      moreBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        var willOpen = !moreMenu.classList.contains('open');
        closeAllPopovers();
        if (willOpen) {
          moreMenu.classList.add('open');
          moreBtn.classList.add('open');
          positionMoreMenu();
        }
      });

      window.addEventListener('resize', function () {
        if (moreMenu.classList.contains('open')) positionMoreMenu();
      });
    }

    // Theme Popover
    applyCoffeeTheme(localStorage.getItem('theme') || 'system');
    themeTrigger.addEventListener('click', function (e) {
      e.stopPropagation();
      var willOpen = !themePopover.classList.contains('open');
      closeAllPopovers();
      if (willOpen) {
        themePopover.classList.add('open');
        themeTrigger.classList.add('active');
      }
    });

    document.querySelectorAll('.coffee-theme-card').forEach(function (card) {
      card.addEventListener('click', function () {
        applyCoffeeTheme(card.getAttribute('data-coffee-theme'));
        closeAllPopovers();
      });
    });

    // Profile Submenu
    if (profileBtn && profileSubmenu) {
      profileBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        var willOpen = !profileSubmenu.classList.contains('open');
        closeAllPopovers();
        if (willOpen) {
          profileSubmenu.classList.add('open');
          profileBtn.classList.add('active');
        }
      });
    }

    document.addEventListener('click', function (e) {
      if (
        !themePopover.contains(e.target) && !themeTrigger.contains(e.target) &&
        (!profileSubmenu || (!profileSubmenu.contains(e.target) && !profileBtn.contains(e.target))) &&
        (!moreMenu || (!moreMenu.contains(e.target) && !moreBtn.contains(e.target)))
      ) {
        closeAllPopovers();
      }
    });

    // Write button
    var sidebarWriteBtn = document.getElementById('coffeeSidebarWriteBtn');
    if (sidebarWriteBtn) {
      sidebarWriteBtn.addEventListener('click', function (e) {
        if (isUserAuthenticated === false) {
          e.preventDefault();
          window.coffeeToast('سجّل دخولك الأول عشان تنزّل مشروب في الصالة ☕');
          setTimeout(function () { window.location.href = 'login.html?next=dashboard.html'; }, 700);
          return;
        }
        if (window.CoffeePosts && typeof window.CoffeePosts.openCreateModal === 'function') {
          e.preventDefault();
          closeDrawer();
          window.CoffeePosts.openCreateModal();
        }
      });
    }

    // Global Guest Link Guard on Public Pages (index.html & post.html)
    document.addEventListener('click', function (e) {
      if (isUserAuthenticated !== false) return;
      var link = e.target.closest('a[href]');
      if (!link) return;
      var href = link.getAttribute('href') || '';
      if (!href || href.startsWith('#') || href.startsWith('http') || href.startsWith('mailto:')) return;
      var targetFile = href.split('?')[0].split('#')[0].split('/').pop().toLowerCase();
      if (targetFile && !isPublicPage(targetFile)) {
        e.preventDefault();
        window.coffeeToast('سجّل دخولك الأول عشان تدخل القهوة يا معلم ☕');
        setTimeout(function () {
          window.location.href = 'login.html?next=' + encodeURIComponent(href);
        }, 650);
      }
    }, true);

    // Sync Sidebar Profile Card + Global Auth Guard with Firebase Auth
    (async function syncSidebarAuthAndGuard() {
      try {
        var mod = await import('./auth-service.js');
        if (!mod || !mod.auth || !mod.onAuthStateChanged) return;
        mod.onAuthStateChanged(mod.auth, async function (user) {
          isUserAuthenticated = !!user;
          document.documentElement.setAttribute('data-auth', user ? 'in' : 'out');

          // Enforce strict protection on non-public pages
          if (!user && !isPublicPage(currentPage)) {
            var nextUrl = encodeURIComponent(currentPage + window.location.search);
            window.location.href = 'login.html?next=' + nextUrl;
            return;
          }

          var spAvatar = document.getElementById('coffeeSpAvatar');
          var spName = document.getElementById('coffeeSpName');
          var spRole = document.getElementById('coffeeSpRole');
          var spStatus = document.getElementById('coffeeSpStatus');
          var psmAvatar = document.getElementById('coffeePsmAvatar');
          var psmName = document.getElementById('coffeePsmName');
          var psmSub = document.getElementById('coffeePsmSub');
          var psmLinks = document.getElementById('coffeePsmLinks');
          if (!spName || !psmLinks) return;

          if (user) {
            var photo = user.photoURL || 'images/user.png';
            var name = user.displayName || 'المعلم';
            var email = user.email || 'قاعد في القهوة';

            if (spAvatar) spAvatar.src = photo;
            if (psmAvatar) psmAvatar.src = photo;
            spName.textContent = name;
            if (spRole) spRole.textContent = 'متصل الآن';
            if (spStatus) spStatus.style.display = 'block';
            if (psmName) psmName.textContent = name;
            if (psmSub) psmSub.textContent = email;

            psmLinks.innerHTML =
              '<a href="profile.html" class="coffee-psm-item"><i class="fa-solid fa-user"></i> الملف الشخصي</a>' +
              // '<a href="settings-account.html" class="coffee-psm-item"><i class="fa-solid fa-user-pen"></i> تعديل البيانات</a>' +
              '<a href="settings.html" class="coffee-psm-item"><i class="fa-solid fa-gear"></i> الإعدادات</a>' +
              // '<a href="appearance.html" class="coffee-psm-item"><i class="fa-solid fa-palette"></i> المظهر والألوان</a>' +
              '<button type="button" class="coffee-psm-item is-danger" id="coffeePsmLogoutBtn"><i class="fa-solid fa-right-from-bracket"></i> أقوم أمشي (خروج)</button>';

            var logoutBtn = document.getElementById('coffeePsmLogoutBtn');
            if (logoutBtn) {
              logoutBtn.addEventListener('click', async function () {
                try {
                  if (typeof mod.logout === 'function') await mod.logout();
                  else await mod.auth.signOut();
                  window.location.href = 'index.html';
                } catch (err) {
                  window.coffeeToast('حصل مشكلة أثناء تسجيل الخروج');
                }
              });
            }

            if (typeof mod.getUserData === 'function') {
              try {
                var uData = await mod.getUserData(user.uid);
                if (uData && uData.success && uData.data) {
                  if (uData.data.profileImage) {
                    if (spAvatar) spAvatar.src = uData.data.profileImage;
                    if (psmAvatar) psmAvatar.src = uData.data.profileImage;
                  }
                  if (uData.data.fullName) {
                    spName.textContent = uData.data.fullName;
                    if (psmName) psmName.textContent = uData.data.fullName;
                  }
                  if (uData.data.educationLevel && spRole) {
                    spRole.textContent = uData.data.educationLevel;
                  }
                }
              } catch (e) { }
            }
          } else {
            if (spStatus) spStatus.style.display = 'none';
            spName.textContent = 'زائر القهوة';
            if (spRole) spRole.textContent = 'سجّل دخولك';
          }
        });
      } catch (e) { }
    })();

    // Command Palette Search (⌘K)
    var ALL_SEARCH = MAIN_NAV_ITEMS.map(function (i) {
      return { href: i.href, icon: i.icon, label: i.label, desc: i.desc, badge: 'أساسي' };
    }).concat(MORE_SERVICES_ITEMS, EXTRA_SEARCH_ITEMS);

    function renderCmd(query) {
      var q = (query || '').trim().toLowerCase();
      var matches = ALL_SEARCH.filter(function (item) {
        return !q ||
          item.label.toLowerCase().indexOf(q) !== -1 ||
          item.desc.toLowerCase().indexOf(q) !== -1 ||
          (item.badge && item.badge.toLowerCase().indexOf(q) !== -1);
      });

      var html = matches.map(function (m) {
        return (
          '<a href="' + m.href + '" class="coffee-cmd-item">' +
          '<span class="coffee-cmd-item-left">' +
          '<span class="coffee-cmd-item-icon"><i class="' + m.icon + '"></i></span>' +
          '<span>' +
          '<div class="coffee-cmd-item-title">' + m.label + '</div>' +
          '<div class="coffee-cmd-item-sub">' + m.desc + '</div>' +
          '</span>' +
          '</span>' +
          '<span class="coffee-cmd-badge">' + (m.badge || 'صفحة') + '</span>' +
          '</a>'
        );
      }).join('');

      if (q) {
        html =
          '<a href="search.html?q=' + encodeURIComponent(query.trim()) + '" class="coffee-cmd-item">' +
          '<span class="coffee-cmd-item-left">' +
          '<span class="coffee-cmd-item-icon"><i class="fa-solid fa-magnifying-glass"></i></span>' +
          '<span>' +
          '<div class="coffee-cmd-item-title">بحث شامل عن "' + query.trim().replace(/</g, '&lt;') + '"</div>' +
          '<div class="coffee-cmd-item-sub">بحث في الأعضاء والمشاريب والألعاب والخدمات</div>' +
          '</span>' +
          '</span>' +
          '<span class="coffee-cmd-badge">بحث شامل</span>' +
          '</a>' + html;
      }

      cmdResults.innerHTML = html || '<div style="padding:24px;text-align:center;color:var(--hn-text-muted);">مفيش نتائج مطابقة</div>';
    }

    function openCmd() {
      closeDrawer();
      closeAllPopovers();
      cmdBackdrop.classList.add('open');
      cmdBackdrop.setAttribute('aria-hidden', 'false');
      syncScrollLock();
      renderCmd('');
      setTimeout(function () { cmdInput.focus(); }, 60);
    }

    function closeCmd() {
      cmdBackdrop.classList.remove('open');
      cmdBackdrop.setAttribute('aria-hidden', 'true');
      cmdInput.value = '';
      syncScrollLock();
    }

    var sidebarSearchBtn = document.getElementById('coffeeSidebarSearchBtn');
    var topbarSearchBtn = document.getElementById('coffeeTopbarSearchBtn');
    var cmdClose = document.getElementById('coffeeCmdClose');

    if (sidebarSearchBtn) sidebarSearchBtn.addEventListener('click', openCmd);
    if (topbarSearchBtn) topbarSearchBtn.addEventListener('click', openCmd);
    if (cmdClose) cmdClose.addEventListener('click', closeCmd);
    cmdBackdrop.addEventListener('click', function (e) { if (e.target === cmdBackdrop) closeCmd(); });
    cmdInput.addEventListener('input', function (e) { renderCmd(e.target.value); });
    cmdInput.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && cmdInput.value.trim()) {
        window.location.href = 'search.html?q=' + encodeURIComponent(cmdInput.value.trim());
      }
    });

    document.addEventListener('keydown', function (e) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (cmdBackdrop.classList.contains('open')) closeCmd();
        else openCmd();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        toggleCollapse();
      } else if (e.key === 'Escape') {
        closeCmd();
        closeDrawer();
        closeAllPopovers();
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initShell);
  } else {
    initShell();
  }
})();
