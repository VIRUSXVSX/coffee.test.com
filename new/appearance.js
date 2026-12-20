document.addEventListener('DOMContentLoaded', () => {
    // 1. قراءة الإعدادات المحفوظة
    const prefs = JSON.parse(localStorage.getItem('gahwa_ui_prefs')) || {
        theme: 'system', color: '#6F4E37', layout: 'top', radius: '12px', font: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif"
    };

    const root = document.documentElement;

    // 2. تحديث شكل الزراير عشان تبان مين المتحدد
    document.querySelectorAll('.ui-btn').forEach(btn => {
        const type = btn.dataset.type;
        const value = btn.dataset.value;

        // إعطاء كلاس active للزرار الصح
        if (prefs[type] === value) {
            if(type === 'color') {
                btn.style.border = '3px solid var(--text-dark)';
                btn.style.transform = 'scale(1.1)';
            } else {
                btn.classList.add('active');
                btn.classList.replace('btn-outline', 'btn-primary');
            }
        }

        // 3. لما اليوزر يدوس على أي إعداد
        btn.addEventListener('click', (e) => {
            const currentBtn = e.currentTarget;
            const currentType = currentBtn.dataset.type;
            const currentValue = currentBtn.dataset.value;

            // مسح الكلاس active من كل زراير نفس النوع
            document.querySelectorAll(`.ui-btn[data-type="${currentType}"]`).forEach(b => {
                if(currentType === 'color') {
                    b.style.border = 'none';
                    b.style.transform = 'scale(1)';
                } else {
                    b.classList.remove('active');
                    b.classList.replace('btn-primary', 'btn-outline');
                }
            });

            // تفعيل الزرار اللي انداس عليه
            if(currentType === 'color') {
                currentBtn.style.border = '3px solid var(--text-dark)';
                currentBtn.style.transform = 'scale(1.1)';
            } else {
                currentBtn.classList.add('active');
                currentBtn.classList.replace('btn-outline', 'btn-primary');
            }

            // --- تطبيق التغيير فوراً (Live Preview) ---
            if (currentType === 'theme') {
                if (currentValue === 'dark' || (currentValue === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
                    root.setAttribute('data-theme', 'dark');
                } else {
                    root.setAttribute('data-theme', 'light');
                }
            } else if (currentType === 'layout') {
                root.classList.remove('layout-top', 'layout-right', 'layout-left');
                root.classList.add('layout-' + currentValue);
            } else if (currentType === 'color') {
                root.style.setProperty('--primary-blue', currentValue);
            } else if (currentType === 'radius') {
                root.style.setProperty('--radius', currentValue);
            } else if (currentType === 'font') {
                root.style.setProperty('--font-family', currentValue);
            }

            // --- حفظ الإعدادات ---
            prefs[currentType] = currentValue;
            localStorage.setItem('gahwa_ui_prefs', JSON.stringify(prefs));
        });
    });

    // مراقبة لو الجهاز غير الدارك مود وهو معمول system
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
        const currentPrefs = JSON.parse(localStorage.getItem('gahwa_ui_prefs'));
        if (currentPrefs && currentPrefs.theme === 'system') {
            const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
            document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
        }
    });
});