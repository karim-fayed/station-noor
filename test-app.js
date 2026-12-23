// ملف اختبار التطبيق
// Test Application Script

console.log('🚀 بدء اختبار التطبيق...');

// اختبار الاتصال بالخوادم
async function testServers() {
    const servers = [
        { name: 'خادم التطوير', url: 'http://localhost:8981/' },
        { name: 'خادم الإنتاج', url: 'http://localhost:4173/' }
    ];

    for (const server of servers) {
        try {
            console.log(`🔍 اختبار ${server.name}...`);
            const response = await fetch(server.url, { 
                method: 'HEAD',
                mode: 'no-cors'
            });
            console.log(`✅ ${server.name} يعمل بنجاح`);
        } catch (error) {
            console.error(`❌ ${server.name} لا يعمل:`, error.message);
        }
    }
}

// اختبار تحميل الصفحة الرئيسية
async function testMainPage() {
    try {
        console.log('🔍 اختبار تحميل الصفحة الرئيسية...');
        const response = await fetch('http://localhost:8981/');
        const html = await response.text();
        
        if (html.includes('<div id="root">')) {
            console.log('✅ الصفحة الرئيسية تحتوي على root element');
        } else {
            console.error('❌ الصفحة الرئيسية لا تحتوي على root element');
        }

        if (html.includes('محطات نور')) {
            console.log('✅ العنوان صحيح');
        } else {
            console.warn('⚠️ العنوان قد يكون مفقود');
        }

    } catch (error) {
        console.error('❌ خطأ في اختبار الصفحة الرئيسية:', error);
    }
}

// اختبار JavaScript modules
async function testModules() {
    console.log('🔍 اختبار JavaScript modules...');
    
    try {
        // اختبار تحميل main.tsx
        const response = await fetch('http://localhost:8981/src/main.tsx');
        if (response.ok) {
            console.log('✅ main.tsx متاح');
        } else {
            console.error('❌ main.tsx غير متاح');
        }
    } catch (error) {
        console.error('❌ خطأ في اختبار modules:', error);
    }
}

// تشغيل جميع الاختبارات
async function runAllTests() {
    console.log('🎯 بدء جميع الاختبارات...');
    
    await testServers();
    await testMainPage();
    await testModules();
    
    console.log('✅ انتهت جميع الاختبارات');
}

// تشغيل الاختبارات
runAllTests();

// مراقبة الأخطاء
window.addEventListener('error', (event) => {
    console.error('❌ خطأ JavaScript:', {
        message: event.message,
        filename: event.filename,
        lineno: event.lineno,
        colno: event.colno,
        error: event.error
    });
});

window.addEventListener('unhandledrejection', (event) => {
    console.error('❌ وعد مرفوض:', event.reason);
});

console.log('🎯 تم تهيئة مراقب الأخطاء');
