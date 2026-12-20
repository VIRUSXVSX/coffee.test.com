import { auth, onAuthStateChanged } from './auth-service.js';

function initUserLoader() {
    // Listen for Authentication Status
    onAuthStateChanged(auth, (user) => {
        // Define Elements
        const navContainer = document.getElementById('navAuth');
        const sidebarName = document.getElementById('myName');     // <h2 id="myName">
        const sidebarImage = document.getElementById('myAvatar');  // <img id="myAvatar">

        if (user) {
            // --- LOGGED IN ---
            const name = user.displayName || "زبون";
            const img = user.photoURL || "images/user.png";

            // 1. Update Navbar (If exists)
            if (navContainer) {
                navContainer.innerHTML = `
                    <div class="nav-profile-box" onclick="window.location.href='profile.html'" title="حسابي">
                        <img src="${img}" class="nav-avatar-img" onerror="this.src='images/user.png'">
                        <span class="nav-username-text">${name}</span>
                    </div>
                `;
            }

            // 2. Update Sidebar Name (If exists)
            if (sidebarName) {
                sidebarName.textContent = name;
            }

            // 3. Update Sidebar Image (If exists)
            if (sidebarImage) {
                sidebarImage.src = img;
            }

            // Global Access (Optional)
            window.currentGahwaUser = user;

        } else {
            // --- LOGGED OUT ---
            // Update Navbar to Login Button
            if (navContainer) {
                navContainer.innerHTML = `
                    <a href="login.html" class="nav-login-btn">
                        دخول <i class="fa-solid fa-arrow-left"></i>
                    </a>
                `;
            }
            
            // Clear Sidebar Data (Optional)
            if (sidebarName) sidebarName.textContent = "...";
            if (sidebarImage) sidebarImage.src = "images/user.png";
        }
    });
}

// Run immediately if DOM is ready, or wait for it
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initUserLoader);
} else {
    initUserLoader();
}



















// import { auth, onAuthStateChanged } from './auth-service.js';

// function initUserLoader() {
//     onAuthStateChanged(auth, (user) => {
//         const navContainer = document.getElementById('navAuth');
//         const sidebarName = document.getElementById('myName');
//         const sidebarImage = document.getElementById('myAvatar');

//         if (user) {
//             // --- LOGGED IN ---
//             const name = user.displayName || "زبون";
//             const img = user.photoURL || "images/user.png";

//             // 1. Update Navbar (Enhanced Dropdown UI)
//             if (navContainer) {
//                 navContainer.innerHTML = `
//                     <div class="profile-dropdown-wrapper">
//                         <div class="nav-profile-box">
//                             <img src="${img}" class="nav-avatar-img" onerror="this.src='images/user.png'">
//                             <span class="nav-username-text">${name} <i class="fa-solid fa-chevron-down nav-chevron"></i></span>
//                         </div>
                        
//                         <div class="profile-dropdown-menu">
//                             <div class="dropdown-header">
//                                 <strong>${name}</strong>
//                                 <span>مرحباً بك في القهوة</span>
//                             </div>
                            
//                             <hr class="dropdown-divider">
                            
//                             <a href="profile.html" class="dropdown-item"><i class="fa-solid fa-user"></i> حسابي</a>
//                             <a href="settings.html" class="dropdown-item"><i class="fa-solid fa-gear"></i> الإعدادات</a>
                            
//                             <div class="dropdown-submenu-wrapper">
//                                 <div class="dropdown-item submenu-trigger">
//                                     <i class="fa-solid fa-palette"></i> المظهر 
//                                     <i class="fa-solid fa-chevron-left submenu-arrow"></i>
//                                 </div>
//                                 <div class="dropdown-submenu">
//                                     <a href="#" class="dropdown-item" onclick="document.body.setAttribute('data-theme', 'light')"><i class="fa-solid fa-sun"></i> نهاري</a>
//                                     <a href="#" class="dropdown-item" onclick="document.body.setAttribute('data-theme', 'dark')"><i class="fa-solid fa-moon"></i> ليلي (سهرة)</a>
//                                 </div>
//                             </div>

//                             <hr class="dropdown-divider">
                            
//                             <a href="#" id="logoutBtn" class="dropdown-item text-danger"><i class="fa-solid fa-right-from-bracket"></i> تسجيل خروج</a>
//                         </div>
//                     </div>
//                 `;
//             }

//             // 2. Update Sidebar Name
//             if (sidebarName) sidebarName.textContent = name;
//             // 3. Update Sidebar Image
//             if (sidebarImage) sidebarImage.src = img;
//             // Global Access
//             window.currentGahwaUser = user;

//         } else {
//             // --- LOGGED OUT ---
//             if (navContainer) {
//                 navContainer.innerHTML = `
//                     <a href="login.html" class="nav-login-btn">
//                         دخول <i class="fa-solid fa-arrow-left"></i>
//                     </a>
//                 `;
//             }
//             if (sidebarName) sidebarName.textContent = "...";
//             if (sidebarImage) sidebarImage.src = "images/user.png";
//         }
//     });
// }

// if (document.readyState === 'loading') {
//     document.addEventListener('DOMContentLoaded', initUserLoader);
// } else {
//     initUserLoader();
// }














// {/* <aside class="profile-sidebar">
//     <div class="profile-image-container">
//         <img id="myAvatar" src="images/user.png" class="profile-img-lg">
//     </div>
    
//     <h2 id="myName">...</h2>
    
//     <ul class="profile-menu">...</ul>
// </aside>

// <nav class="glass-nav">
//    ...
//    <div id="navAuth" class="auth-box"></div> 
//    ...
// </nav>

// <script type="module" src="user-loader.js"></script> */}