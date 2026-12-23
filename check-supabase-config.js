/**
 * فحص إعدادات Supabase وتشخيص المشاكل
 */

import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || 'https://jtnqcyouncjoebqcalzh.supabase.co';
const SUPABASE_ANON_KEY = process.env.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp0bnFjeW91bmNqb2VicWNhbHpoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NDU1MTkyMTIsImV4cCI6MjA2MTA5NTIxMn0.VWK5DvW4LxFDLZ-RYaQXDABUaPM8y2vGFnXgKwGZ9Dk';

console.log('🔍 فحص إعدادات Supabase...\n');

// إنشاء عميل Supabase
const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    autoRefreshToken: true,
    persistSession: false,
    detectSessionInUrl: false,
    flowType: 'pkce'
  }
});

// بيانات تسجيل الدخول
const email = 'karim-it@outlook.sa';
const password = '|l0v3N@fes';

async function checkSupabaseConfig() {
  console.log('📋 معلومات الإعدادات:');
  console.log(`🌐 URL: ${SUPABASE_URL}`);
  console.log(`🔑 Key: ${SUPABASE_ANON_KEY.substring(0, 20)}...`);
  console.log('');

  // 1. اختبار الاتصال الأساسي
  await testBasicConnection();
  
  // 2. اختبار مفتاح API
  await testAPIKey();
  
  // 3. اختبار المصادقة
  await testAuthentication();
  
  // 4. اختبار الجداول
  await testTables();
  
  // 5. اختبار RPC Functions
  await testRPCFunctions();
  
  console.log('\n📊 انتهى فحص الإعدادات');
}

async function testBasicConnection() {
  console.log('🔗 اختبار الاتصال الأساسي...');
  
  try {
    const response = await fetch(SUPABASE_URL);
    console.log(`   ✅ الاستجابة: ${response.status} ${response.statusText}`);
  } catch (error) {
    console.log(`   ❌ فشل الاتصال: ${error.message}`);
  }
}

async function testAPIKey() {
  console.log('\n🔑 اختبار مفتاح API...');
  
  try {
    const response = await fetch(`${SUPABASE_URL}/rest/v1/`, {
      headers: {
        'apikey': SUPABASE_ANON_KEY,
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`
      }
    });
    
    if (response.status === 200) {
      console.log('   ✅ مفتاح API صحيح');
    } else {
      console.log(`   ❌ مشكلة في مفتاح API: ${response.status}`);
      const text = await response.text();
      console.log(`   📄 الاستجابة: ${text.substring(0, 200)}...`);
    }
  } catch (error) {
    console.log(`   ❌ خطأ في اختبار API: ${error.message}`);
  }
}

async function testAuthentication() {
  console.log('\n🔐 اختبار المصادقة...');
  
  // اختبار 1: استخدام Supabase SDK
  console.log('   📱 اختبار SDK...');
  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email,
      password: password
    });
    
    if (error) {
      console.log(`   ❌ SDK فشل: ${error.message}`);
      console.log(`   🔍 نوع الخطأ: ${error.name || 'غير محدد'}`);
      console.log(`   📊 الكود: ${error.status || 'غير محدد'}`);
    } else {
      console.log('   ✅ SDK نجح');
      console.log(`   👤 المستخدم: ${data.user?.email}`);
      console.log(`   🆔 المعرف: ${data.user?.id}`);
    }
  } catch (error) {
    console.log(`   ❌ خطأ SDK: ${error.message}`);
  }
  
  // اختبار 2: استخدام REST API مباشرة
  console.log('\n   🌐 اختبار REST API...');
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
    
    if (response.ok) {
      console.log('   ✅ REST API نجح');
      console.log(`   👤 المستخدم: ${data.user?.email}`);
      console.log(`   🔑 الرمز: ${data.access_token?.substring(0, 20)}...`);
    } else {
      console.log(`   ❌ REST API فشل: ${response.status}`);
      console.log(`   💥 الخطأ: ${data.error_description || data.msg || 'غير محدد'}`);
      console.log(`   📋 التفاصيل:`, data);
    }
  } catch (error) {
    console.log(`   ❌ خطأ REST API: ${error.message}`);
  }
}

async function testTables() {
  console.log('\n📋 اختبار الجداول...');
  
  const tables = ['stations', 'cities', 'users'];
  
  for (const table of tables) {
    try {
      const { data, error } = await supabase
        .from(table)
        .select('*')
        .limit(1);
      
      if (error) {
        console.log(`   ❌ جدول ${table}: ${error.message}`);
        console.log(`   🔍 الكود: ${error.code || 'غير محدد'}`);
      } else {
        console.log(`   ✅ جدول ${table}: يمكن الوصول (${data?.length || 0} صفوف)`);
      }
    } catch (error) {
      console.log(`   ❌ جدول ${table}: خطأ في الشبكة - ${error.message}`);
    }
  }
}

async function testRPCFunctions() {
  console.log('\n⚙️ اختبار RPC Functions...');
  
  const functions = ['execute_sql', 'direct_update_station_function'];
  
  for (const func of functions) {
    try {
      const { data, error } = await supabase.rpc(func, {});
      
      if (error) {
        console.log(`   ❌ دالة ${func}: ${error.message}`);
        console.log(`   🔍 الكود: ${error.code || 'غير محدد'}`);
      } else {
        console.log(`   ✅ دالة ${func}: متاحة`);
      }
    } catch (error) {
      console.log(`   ❌ دالة ${func}: خطأ في الشبكة - ${error.message}`);
    }
  }
}

// دالة لعرض توصيات الإصلاح
function showRecommendations() {
  console.log('\n🔧 توصيات الإصلاح:');
  console.log('');
  console.log('1. إعدادات Authentication في Supabase Dashboard:');
  console.log('   - تأكد من تفعيل Email provider');
  console.log('   - تعطيل Email confirmations للتطوير');
  console.log('   - إضافة localhost:4173 في Site URL');
  console.log('');
  console.log('2. إعدادات Database:');
  console.log('   - تحقق من وجود الجداول (stations, cities, users)');
  console.log('   - راجع إعدادات RLS (Row Level Security)');
  console.log('   - تأكد من وجود RPC Functions');
  console.log('');
  console.log('3. إعدادات API:');
  console.log('   - تحقق من صحة مفتاح API');
  console.log('   - راجع إعدادات CORS');
  console.log('   - تأكد من عدم انتهاء صلاحية المفتاح');
  console.log('');
  console.log('4. للمساعدة الإضافية:');
  console.log('   - راجع Supabase Dashboard > Logs');
  console.log('   - تحقق من Network tab في المتصفح');
  console.log('   - جرب إنشاء مستخدم جديد للاختبار');
}

// تشغيل الفحص
checkSupabaseConfig()
  .then(() => {
    showRecommendations();
  })
  .catch(error => {
    console.error('💥 خطأ في فحص الإعدادات:', error);
  });
