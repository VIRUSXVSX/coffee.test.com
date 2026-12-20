// universal-badges.js

// استدعاء دالة الفايربيز
import { getUserData } from './auth-service.js';

// 1. إعدادات الأوسمة
export const BADGE_CONFIG = {
    moalem: { icon: '<i class="fa-solid fa-crown"></i>', color: '#FFD700', theme: 'theme-vip-gold', title: 'معلم القهوة' },
    admin:  { icon: '<i class="fa-solid fa-code"></i>', color: '#00d2ff', theme: 'theme-vip-dev', title: 'صاحب القهوة' }
};

// ذاكرة مؤقتة عشان منستهلكش قراءات فايربيز كتير على نفس الشخص
const roleCache = {}; 

async function getRoleFromFirebase(uid) {
    if (!uid) return 'زبون';
    
    // لو سألنا عليه قبل كده، رجع الرتبة من الذاكرة فوراً
    if (!roleCache[uid]) {
        roleCache[uid] = getUserData(uid).then(res => {
            return (res && res.success && res.data && res.data.role) ? res.data.role : 'زبون';
        }).catch(() => 'زبون');
    }
    return await roleCache[uid];
}

// 2. تشغيل الرادار
export function initBadgeRadar() {
    scanAndApplyBadges(document.body);

    const observer = new MutationObserver((mutations) => {
        mutations.forEach(mutation => {
            mutation.addedNodes.forEach(node => {
                if (node.nodeType === 1) { 
                    scanAndApplyBadges(node);
                }
            });
        });
    });

    observer.observe(document.body, { childList: true, subtree: true });
}

// 3. الذكاء الاصطناعي بتاع الرادار (بيكلم فايربيز)
async function scanAndApplyBadges(container) {
    // بيدور على أي حاجة واخدة التاج السري اللي فيه الـ ID
    const elements = container.matches && container.matches('[data-gahwa-uid]') 
        ? [container] 
        : container.querySelectorAll('[data-gahwa-uid]');
        
    for (let el of elements) {
        if (el.dataset.badgedDone) continue; 
        el.dataset.badgedDone = "true"; 

        const uid = el.getAttribute('data-gahwa-uid');
        if (!uid) continue;

        // الرادار بيروح يسأل الفايربيز عن الـ UID ده
        const role = await getRoleFromFirebase(uid);

        // لو الراجل ده زبون عادي، متعملش حاجة ووفر مجهود
        if (!role.includes('معلم') && !role.includes('ادمن') && !role.toLowerCase().includes('admin')) {
            continue;
        }

        // لو طلع "معلم" أو "أدمن"، ركبله الشغل
        if (el.tagName === 'IMG') {
            applyAvatarTheme(el, role); // لو التاج محطوط على صورة
        } else {
            applyNameBadge(el, role);   // لو التاج محطوط على اسم (h2, h3, span)
        }
    }
}

// 4. دوال التركيب والتزيين
function applyNameBadge(nameEl, role) {
    const badgesHtml = generateBadgesHtml(role);
    if (badgesHtml) {
        nameEl.style.display = 'inline-flex';
        nameEl.style.alignItems = 'center';
        nameEl.style.gap = '5px';
        nameEl.innerHTML += badgesHtml;
    }
}

function applyAvatarTheme(imgEl, role) {
    const themeClass = getThemeForRole(role);
    if (!themeClass) return;

    const wrapper = document.createElement('div');
    wrapper.className = `avatar-vip-wrapper ${themeClass}`;
    
    imgEl.parentNode.insertBefore(wrapper, imgEl);
    wrapper.appendChild(imgEl);
    
    const miniBadge = document.createElement('div');
    miniBadge.className = 'avatar-mini-badge';
    miniBadge.innerHTML = role.includes('معلم') ? BADGE_CONFIG.moalem.icon : BADGE_CONFIG.admin.icon;
    
    wrapper.appendChild(miniBadge);
}

function generateBadgesHtml(role) {
    let badges = [];
    if (role.includes('معلم')) badges.push(BADGE_CONFIG.moalem);
    if (role.includes('ادمن') || role.toLowerCase().includes('admin')) badges.push(BADGE_CONFIG.admin);
    return badges.map(b => `<span class="universal-badge-icon" style="color: ${b.color};" title="${b.title}">${b.icon}</span>`).join('');
}

function getThemeForRole(role) {
    if (role.includes('معلم')) return BADGE_CONFIG.moalem.theme;
    if (role.includes('ادمن') || role.toLowerCase().includes('admin')) return BADGE_CONFIG.admin.theme;
    return null;
}