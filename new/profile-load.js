import { auth, onAuthStateChanged, getUserData } from './auth-service.js';
let currentUser = null;
async function initProfileNav() {
    const navAuth = document.getElementById('navAuth');
    const sidebarAuth = document.getElementById('sidebarAuth'); 
    const heroButtons = document.getElementById('hero-buttons'); 
    
    // إغلاق أي قوائم منسدلة لو ضغطت بره
    window.addEventListener('click', (e) => {
        // قائمة النافبار
        const navDropdown = document.querySelector('.nav-actions-formal .dropdown-content');
        const navProfileBtn = document.querySelector('.nav-actions-formal .profile-dropdown');
        if (navDropdown && navDropdown.classList.contains('show')) {
            if (navProfileBtn && !navProfileBtn.contains(e.target)) {
                navDropdown.classList.remove('show');
            }
        }

        // قائمة السايدبار المنسدلة
        const sidebarDropdown = document.querySelector('.sidebar-dropdown-content');
        const sidebarProfileBtn = document.querySelector('.sidebar-user-box');
        if (sidebarDropdown && sidebarDropdown.classList.contains('show')) {
            if (sidebarProfileBtn && !sidebarProfileBtn.contains(e.target)) {
                sidebarDropdown.classList.remove('show');
            }
        }
    });

    onAuthStateChanged(auth, async (user) => {
        updateAuthVisibility(!!user); 

        if (user) {
            let photoURL = user.photoURL || 'images/user.png';
            let displayName = user.displayName || 'الزبون';

            if (navAuth) renderNav(navAuth, photoURL, displayName, true);
            if (sidebarAuth) renderSidebarProfile(sidebarAuth, photoURL, displayName, true);
            if (heroButtons) updateHero(heroButtons, true);

            try {
                const result = await getUserData(user.uid);
                if (result.success && result.data && result.data.profileImage) {
                    if (result.data.profileImage !== photoURL) {
                        if (navAuth) {
                            const imgTag = navAuth.querySelector('img');
                            if (imgTag) imgTag.src = result.data.profileImage;
                        }
                        if (sidebarAuth) {
                            const sidebarImgTag = sidebarAuth.querySelector('img');
                            if (sidebarImgTag) sidebarImgTag.src = result.data.profileImage;
                        }
                    }
                }
            } catch (error) {
                console.warn("Minor sync error", error);
            }

        } else {
            if (navAuth) renderNav(navAuth, null, null, false);
            if (sidebarAuth) renderSidebarProfile(sidebarAuth, null, null, false);
            if (heroButtons) updateHero(heroButtons, false);
        }
    });
}

function updateAuthVisibility(isLoggedIn) {
    document.querySelectorAll('.auth-only').forEach(el => {
        el.style.display = isLoggedIn ? '' : 'none'; 
    });

    document.querySelectorAll('.guest-only').forEach(el => {
        el.style.display = isLoggedIn ? 'none' : '';
    });
}

function updateHero(container, isLoggedIn) {
    if (isLoggedIn) {
        container.innerHTML = `
            <a href="dashboard.html" class="btn-primary" style="padding: 1rem 2.5rem; font-size: 1.2rem; border: 2px solid var(--primary-blue);">
                <i class="fa-solid fa-mug-hot"></i> ادخل الصالة
            </a>
        `;
    } else {
        container.innerHTML = `
            <a href="login.html" class="btn-primary" style="padding: 1rem 2.5rem; font-size: 1.2rem; border: 2px solid var(--primary-blue);">
                <i class="fa-solid fa-sign-in-alt"></i> دخول
            </a>
            <a href="signup.html" class="btn-outline" style="padding: 1rem 2.5rem; font-size: 1.2rem; background: rgba(255,255,255,0.1); color: white; border-color: white;">
                <i class="fa-solid fa-user-plus"></i> لسه جديد؟
            </a>
        `;
    }
}

function renderNav(container, imageSrc, name, isLoggedIn) {
    if (isLoggedIn) {
        const currentMode = localStorage.getItem('theme') || 'system';
        container.innerHTML = `
            <div class="profile-dropdown coffee-nav-profile">
                <button type="button" class="user-avatar coffee-nav-avatar-btn" aria-label="قائمة الحساب" title="${name}">
                    <img src="${imageSrc}" alt="${name}" onerror="this.src='images/user.png'">
                    <span class="coffee-nav-online-dot"></span>
                </button>
                <div class="dropdown-content coffee-nav-submenu" role="menu">
                    <div class="cns-header">
                        <img src="${imageSrc}" alt="${name}" onerror="this.src='images/user.png'">
                        <div class="cns-user-meta">
                            <strong>${name}</strong>
                            <span><i class="fa-solid fa-circle" style="color:#10b981; font-size:0.5rem;"></i> قاعد في القهوة</span>
                        </div>
                    </div>

                    <div class="cns-theme-bar" role="group" aria-label="المظهر">
                        <button type="button" class="cns-theme-chip ${currentMode === 'light' ? 'active' : ''}" data-cns-theme="light">
                            <i class="fa-solid fa-sun"></i> فاتح
                        </button>
                        <button type="button" class="cns-theme-chip ${currentMode === 'dark' ? 'active' : ''}" data-cns-theme="dark">
                            <i class="fa-solid fa-moon"></i> سهرة
                        </button>
                        <button type="button" class="cns-theme-chip ${currentMode === 'system' ? 'active' : ''}" data-cns-theme="system">
                            <i class="fa-solid fa-desktop"></i> النظام
                        </button>
                    </div>

                    <div class="cns-links">
                        <a href="profile.html" class="cns-item">
                            <span class="cns-ico"><i class="fa-solid fa-user"></i></span>
                            <span>الملف الشخصي</span>
                        </a>
                        <a href="settings-account.html" class="cns-item">
                            <span class="cns-ico"><i class="fa-solid fa-user-pen"></i></span>
                            <span>تعديل البيانات</span>
                        </a>
                        <a href="dashboard.html" class="cns-item">
                            <span class="cns-ico"><i class="fa-solid fa-mug-hot"></i></span>
                            <span>الصالة</span>
                        </a>
                        <a href="friends.html" class="cns-item">
                            <span class="cns-ico"><i class="fa-solid fa-user-group"></i></span>
                            <span>شلة الصحاب</span>
                        </a>
                        <a href="settings.html" class="cns-item">
                            <span class="cns-ico"><i class="fa-solid fa-gear"></i></span>
                            <span>الإعدادات والخصوصية</span>
                        </a>
                    </div>

                    <div class="cns-footer">
                        <a href="#" id="logoutBtn" class="cns-item is-danger">
                            <span class="cns-ico"><i class="fa-solid fa-right-from-bracket"></i></span>
                            <span>أقوم أمشي (خروج)</span>
                        </a>
                    </div>
                </div>
            </div>
        `;

        const avatarBtn = container.querySelector('.user-avatar');
        const dropdown = container.querySelector('.dropdown-content');

        if (avatarBtn && dropdown) {
            avatarBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                // Close notifications dropdown if open
                document.querySelectorAll('.notif-dropdown.active').forEach(d => d.classList.remove('active'));
                dropdown.classList.toggle('show');
            });
        }

        // Theme chips inside mobile profile submenu
        container.querySelectorAll('[data-cns-theme]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const mode = btn.getAttribute('data-cns-theme');
                if (typeof window.setTheme === 'function') window.setTheme(mode);
                else {
                    localStorage.setItem('theme', mode);
                    const dark = mode === 'system' ? window.matchMedia('(prefers-color-scheme: dark)').matches : mode === 'dark';
                    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
                }
                container.querySelectorAll('[data-cns-theme]').forEach(b => {
                    b.classList.toggle('active', b.getAttribute('data-cns-theme') === mode);
                });
            });
        });

        const logoutBtn = document.getElementById('logoutBtn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', async (e) => {
                e.preventDefault();
                try {
                    await auth.signOut();
                    window.location.href = 'index.html';
                } catch (error) {
                    console.error("Logout failed", error);
                }
            });
        }
    } else {
        container.innerHTML = `
            <a href="login.html" class="btn-primary" style="padding: 7px 14px; font-size: 0.82rem; display: inline-flex; align-items: center; gap: 6px;">
                <i class="fa-solid fa-right-to-bracket"></i> دخول
            </a>
        `;
    }
}

function renderSidebarProfile(container, imageSrc, name, isLoggedIn) {
    if (isLoggedIn) {
        container.innerHTML = `
            <div class="sidebar-user-box" title="حسابي">
                <img src="${imageSrc}" alt="${name}">
                <div class="sidebar-user-info">
                    <span class="name">${name}</span>
                    <span class="role">قاعد في القهوة</span>
                </div>
                <i class="fa-solid fa-chevron-up" style="color: var(--text-grey); font-size: 0.8rem;"></i>
            </div>
            
            <div class="sidebar-dropdown-content">
                <a href="profile.html"><i class="fa-solid fa-user"></i> الملف الشخصي</a>
                <a href="settings.html"><i class="fa-solid fa-cog"></i> الإعدادات</a>
                <hr style="border-color: rgba(0,0,0,0.05); margin: 0;">
                <a href="#" id="sidebarLogoutBtn" style="color: #c5221f;"><i class="fa-solid fa-sign-out-alt"></i> أقوم أمشي</a>
            </div>
        `;

        const btn = container.querySelector('.sidebar-user-box');
        const dropdown = container.querySelector('.sidebar-dropdown-content');

        if (btn && dropdown) {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                dropdown.classList.toggle('show');
            });
        }

        const logoutBtn = document.getElementById('sidebarLogoutBtn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', async (e) => {
                e.preventDefault();
                try {
                    await auth.signOut();
                    window.location.href = 'index.html';
                } catch (error) {
                    console.error("Logout failed", error);
                }
            });
        }
    } else {
        container.innerHTML = `
            <a href="login.html" class="btn-primary" style="display: block; text-align: center; width: 100%; border-radius: 12px; padding: 10px;">
                <i class="fa-solid fa-sign-in-alt"></i> دخول
            </a>
        `;
    }
}



const PUBLIC_PAGES = ['index.html', '', 'post.html', 'user.html', 'login.html', 'signup.html'];

function isPublicCoffeePage() {
  const file = (window.location.pathname.split('/').pop() || 'index.html').split('?')[0].toLowerCase();
  return PUBLIC_PAGES.includes(file);
}

document.addEventListener('DOMContentLoaded', () => {
  if (typeof window.showLoader === 'function') window.showLoader();

  onAuthStateChanged(auth, async (user) => {
    if (user) {
      currentUser = user;
      if (typeof window.hideLoader === 'function') window.hideLoader();
    } else {
      if (typeof window.hideLoader === 'function') window.hideLoader();
      if (!isPublicCoffeePage()) {
        const nextUrl = encodeURIComponent(window.location.pathname.split('/').pop() + window.location.search);
        window.location.href = `login.html?next=${nextUrl}`;
      }
    }
  });
});

document.addEventListener('DOMContentLoaded', initProfileNav);












// import { auth, onAuthStateChanged, getUserData } from './auth-service.js';

// async function initProfileNav() {
//     const navAuth = document.getElementById('navAuth');
//     const heroButtons = document.getElementById('hero-buttons'); 
    
//     // Close dropdown logic...
//     window.addEventListener('click', (e) => {
//         const dropdown = document.querySelector('.dropdown-content');
//         const profileBtn = document.querySelector('.profile-dropdown');
//         if (dropdown && dropdown.classList.contains('show')) {
//             if (profileBtn && !profileBtn.contains(e.target)) {
//                 dropdown.classList.remove('show');
//             }
//         }
//     });

//     onAuthStateChanged(auth, async (user) => {
//         // === NEW: Update Visibility System ===
//         updateAuthVisibility(!!user); 

//         if (user) {
//             // --- User is Logged In ---
//             let photoURL = user.photoURL || 'images/user.png';
//             let displayName = user.displayName || 'الزبون';

//             if (navAuth) renderNav(navAuth, photoURL, displayName, true);
//             if (heroButtons) updateHero(heroButtons, true);

//             // Sync Image Logic...
//             if (navAuth) {
//                 try {
//                     const result = await getUserData(user.uid);
//                     if (result.success && result.data && result.data.profileImage) {
//                         const imgTag = navAuth.querySelector('img');
//                         if (imgTag && result.data.profileImage !== photoURL) {
//                             imgTag.src = result.data.profileImage;
//                         }
//                     }
//                 } catch (error) {
//                     console.warn("Minor sync error", error);
//                 }
//             }

//         } else {
//             // --- User is Logged Out ---
//             if (navAuth) renderNav(navAuth, null, null, false);
//             if (heroButtons) updateHero(heroButtons, false);
//         }
//     });
// }

// // === NEW FUNCTION: EASY VISIBILITY TOGGLER ===
// function updateAuthVisibility(isLoggedIn) {
//     // 1. Show elements meant for Logged In users (auth-only)
//     document.querySelectorAll('.auth-only').forEach(el => {
//         // Use empty string to remove inline 'display: none' and let CSS take over
//         el.style.display = isLoggedIn ? '' : 'none'; 
//     });

//     // 2. Show elements meant for Guests (guest-only)
//     document.querySelectorAll('.guest-only').forEach(el => {
//         el.style.display = isLoggedIn ? 'none' : '';
//     });
// }

// // ... Keep updateHero and renderNav functions exactly as they were ...

// function updateHero(container, isLoggedIn) {
//     if (isLoggedIn) {
//         container.innerHTML = `
//             <a href="dashboard.html" class="btn-primary" style="padding: 1rem 2.5rem; font-size: 1.2rem; border: 2px solid var(--primary-blue);">
//                 <i class="fa-solid fa-mug-hot"></i> ادخل الصالة
//             </a>
//         `;
//     } else {
//         container.innerHTML = `
//             <a href="login.html" class="btn-primary" style="padding: 1rem 2.5rem; font-size: 1.2rem; border: 2px solid var(--primary-blue);">
//                 <i class="fa-solid fa-sign-in-alt"></i> دخول
//             </a>
//             <a href="signup.html" class="btn-outline" style="padding: 1rem 2.5rem; font-size: 1.2rem; background: rgba(255,255,255,0.1); color: white; border-color: white;">
//                 <i class="fa-solid fa-user-plus"></i> لسه جديد؟
//             </a>
//         `;
//     }
// }

// function renderNav(container, imageSrc, name, isLoggedIn) {
//     if (isLoggedIn) {
//         container.innerHTML = `
//       <div class="profile-dropdown">
//                 <div class="user-avatar" style="cursor: pointer;">
//                     <img src="${imageSrc}" alt="${name}" title="${name}">
//                 </div>
//                 <div class="dropdown-content">
//                     <a href="profile.html"><i class="fa-solid fa-user"></i> الملف الشخصي</a>
//                     <hr>
//                     <a href="dashboard.html"><i class="fa-solid fa-mug-hot"></i> الصالة</a>
//                     <a href="settings.html"><i class="fa-solid fa-cog"></i> الإعدادات</a>
//                     <hr>
//                     <a href="#" id="logoutBtn" style="color: #c5221f;"><i class="fa-solid fa-sign-out-alt"></i> خروج</a>
//                 </div>
//             </div>      
//         `;

//         const avatarBtn = container.querySelector('.user-avatar');
//         const dropdown = container.querySelector('.dropdown-content');

//         if (avatarBtn && dropdown) {
//             avatarBtn.addEventListener('click', (e) => {
//                 e.stopPropagation();
//                 dropdown.classList.toggle('show');
//             });
//         }

//         const logoutBtn = document.getElementById('logoutBtn');
//         if (logoutBtn) {
//             logoutBtn.addEventListener('click', async (e) => {
//                 e.preventDefault();
//                 try {
//                     await auth.signOut();
//                     window.location.href = 'index.html';
//                 } catch (error) {
//                     console.error("Logout failed", error);
//                 }
//             });
//         }
//     } else {
//         // container.innerHTML = `
//         //     <div style="display: flex; gap: 10px; align-items: center;">
//         //         <a href="login.html" class="btn-outline" style="border: none; padding: 0.5rem 1rem;">دخول</a>
//         //         <a href="signup.html" class="btn-primary" style="font-size: 0.9rem;">عضوية جديدة</a>
//         //     </div>
//         // `;
//     }
// }

// document.addEventListener('DOMContentLoaded', initProfileNav);