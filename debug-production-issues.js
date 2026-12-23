/**
 * تشخيص متقدم لمشاكل بيئة الإنتاج
 * يحلل أخطاء 401 و 400 ويقدم حلول
 */

console.log('🔍 بدء التشخيص المتقدم لمشاكل بيئة الإنتاج...\n');

const SUPABASE_URL = 'https://jtnqcyouncjoebqcalzh.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp0bnFjeW91bmNqb2VicWNhbHpoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NDU1MTkyMTIsImV4cCI6MjA2MTA5NTIxMn0.VWK5DvW4LxFDLZ-RYaQXDABUaPM8y2vGFnXgKwGZ9Dk';

// بيانات تسجيل الدخول
const email = 'karim-it@outlook.sa';
const password = '|l0v3N@fes';

// دالة تشخيص شاملة
async function diagnoseIssues() {
  console.log('📊 تشخيص شامل للمشاكل:\n');
  
  // 1. اختبار الاتصال الأساسي
  await testBasicConnection();
  
  // 2. اختبار مفتاح API
  await testAPIKey();
  
  // 3. اختبار تسجيل الدخول بطرق مختلفة
  await testLoginMethods();
  
  // 4. اختبار الصلاحيات
  await testPermissions();
  
  // 5. اختبار CORS
  await testCORS();
  
  console.log('\n📋 ملخص التشخيص مكتمل');
}

// اختبار الاتصال الأساسي
async function testBasicConnection() {
  console.log('🔗 اختبار الاتصال الأساسي...');
  
  try {
    const response = await fetch(SUPABASE_URL);
    console.log(`   ✅ الاتصال بـ Supabase: ${response.status}`);
  } catch (error) {
    console.log(`   ❌ فشل الاتصال: ${error.message}`);
  }
}

// اختبار مفتاح API
async function testAPIKey() {
  console.log('\n🔑 اختبار مفتاح API...');
  
  try {
    const response = await fetch(`${SUPABASE_URL}/rest/v1/`, {
      headers: {
        'apikey': SUPABASE_ANON_KEY,
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`
      }
    });
    
    console.log(`   📡 استجابة API: ${response.status}`);
    
    if (response.status === 200) {
      console.log('   ✅ مفتاح API صحيح');
    } else if (response.status === 401) {
      console.log('   ❌ مفتاح API غير صحيح أو منتهي الصلاحية');
    } else {
      console.log(`   ⚠️ استجابة غير متوقعة: ${response.status}`);
    }
  } catch (error) {
    console.log(`   ❌ خطأ في اختبار API: ${error.message}`);
  }
}

// اختبار طرق تسجيل الدخول المختلفة
async function testLoginMethods() {
  console.log('\n🔐 اختبار طرق تسجيل الدخول...');
  
  // الطريقة 1: استخدام endpoint المباشر
  await testDirectAuth();
  
  // الطريقة 2: استخدام Supabase SDK
  await testSupabaseSDK();
}

// اختبار المصادقة المباشرة
async function testDirectAuth() {
  console.log('\n   📡 الطريقة 1: المصادقة المباشرة...');
  
  try {
    const response = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': SUPABASE_ANON_KEY
      },
      body: JSON.stringify({
        email: email,
        password: password
      })
    });
    
    const data = await response.json();
    
    console.log(`      📊 الاستجابة: ${response.status}`);
    
    if (response.ok) {
      console.log('      ✅ نجح تسجيل الدخول المباشر');
      console.log(`      👤 المستخدم: ${data.user?.email}`);
    } else {
      console.log('      ❌ فشل تسجيل الدخول المباشر');
      console.log(`      💥 الخطأ: ${data.error_description || data.msg || 'خطأ غير معروف'}`);
      
      // تحليل أخطاء محددة
      if (response.status === 400) {
        console.log('      🔍 تحليل خطأ 400:');
        if (data.error === 'invalid_grant') {
          console.log('         - بيانات تسجيل الدخول غير صحيحة');
        } else if (data.error === 'invalid_request') {
          console.log('         - تنسيق الطلب غير صحيح');
        }
      }
    }
  } catch (error) {
    console.log(`      ❌ خطأ في الشبكة: ${error.message}`);
  }
}

// اختبار Supabase SDK
async function testSupabaseSDK() {
  console.log('\n   🛠️ الطريقة 2: Supabase SDK...');
  
  try {
    // محاولة تحميل Supabase من CDN
    const { createClient } = await import('https://esm.sh/@supabase/supabase-js@2.50.5');
    
    const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        autoRefreshToken: true,
        persistSession: false,
        detectSessionInUrl: false,
        flowType: 'pkce'
      }
    });
    
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email,
      password: password
    });
    
    if (error) {
      console.log('      ❌ فشل SDK تسجيل الدخول');
      console.log(`      💥 الخطأ: ${error.message}`);
      console.log(`      🔍 نوع الخطأ: ${error.name || 'غير محدد'}`);
    } else {
      console.log('      ✅ نجح SDK تسجيل الدخول');
      console.log(`      👤 المستخدم: ${data.user?.email}`);
    }
  } catch (error) {
    console.log(`      ❌ خطأ في تحميل SDK: ${error.message}`);
  }
}

// اختبار الصلاحيات
async function testPermissions() {
  console.log('\n🛡️ اختبار الصلاحيات...');
  
  // اختبار الوصول للجداول
  const tables = ['stations', 'cities', 'users'];
  
  for (const table of tables) {
    try {
      const response = await fetch(`${SUPABASE_URL}/rest/v1/${table}?select=*&limit=1`, {
        headers: {
          'apikey': SUPABASE_ANON_KEY,
          'Authorization': `Bearer ${SUPABASE_ANON_KEY}`
        }
      });
      
      console.log(`   📋 جدول ${table}: ${response.status}`);
      
      if (response.status === 401) {
        console.log(`      ❌ لا توجد صلاحية للوصول لجدول ${table}`);
      } else if (response.status === 200) {
        console.log(`      ✅ يمكن الوصول لجدول ${table}`);
      }
    } catch (error) {
      console.log(`   ❌ خطأ في اختبار جدول ${table}: ${error.message}`);
    }
  }
}

// اختبار CORS
async function testCORS() {
  console.log('\n🌐 اختبار CORS...');
  
  try {
    const response = await fetch(`${SUPABASE_URL}/rest/v1/`, {
      method: 'OPTIONS',
      headers: {
        'Origin': window.location.origin,
        'Access-Control-Request-Method': 'GET',
        'Access-Control-Request-Headers': 'authorization, x-client-info, apikey'
      }
    });
    
    console.log(`   📡 استجابة CORS: ${response.status}`);
    
    const corsHeaders = {
      'Access-Control-Allow-Origin': response.headers.get('Access-Control-Allow-Origin'),
      'Access-Control-Allow-Methods': response.headers.get('Access-Control-Allow-Methods'),
      'Access-Control-Allow-Headers': response.headers.get('Access-Control-Allow-Headers')
    };
    
    console.log('   📋 CORS Headers:', corsHeaders);
    
    if (corsHeaders['Access-Control-Allow-Origin']) {
      console.log('   ✅ CORS مُعد بشكل صحيح');
    } else {
      console.log('   ❌ مشكلة في إعدادات CORS');
    }
  } catch (error) {
    console.log(`   ❌ خطأ في اختبار CORS: ${error.message}`);
  }
}

// دالة إصلاح المشاكل
function suggestFixes() {
  console.log('\n🔧 اقتراحات الإصلاح:');
  console.log('');
  console.log('1. للخطأ 401 (Unauthorized):');
  console.log('   - تحقق من صحة مفتاح API في Supabase Dashboard');
  console.log('   - تأكد من إعدادات RLS (Row Level Security)');
  console.log('   - تحقق من صلاحيات الجداول');
  console.log('');
  console.log('2. للخطأ 400 (Bad Request):');
  console.log('   - تحقق من صحة بيانات تسجيل الدخول');
  console.log('   - تأكد من تفعيل المصادقة بكلمة المرور في Supabase');
  console.log('   - تحقق من إعدادات Authentication في Dashboard');
  console.log('');
  console.log('3. إعدادات Supabase Dashboard:');
  console.log('   - Authentication > Settings > Enable email confirmations: OFF');
  console.log('   - Authentication > Settings > Enable phone confirmations: OFF');
  console.log('   - Authentication > URL Configuration: أضف localhost:4173');
  console.log('');
}

// تشغيل التشخيص
diagnoseIssues().then(() => {
  suggestFixes();
}).catch(error => {
  console.error('💥 خطأ في التشخيص:', error);
});

// إتاحة الدوال للاستخدام اليدوي
window.diagnoseIssues = diagnoseIssues;
window.testDirectAuth = testDirectAuth;
window.testSupabaseSDK = testSupabaseSDK;
window.suggestFixes = suggestFixes;
