/**
 * Script لإنشاء حساب مدير تجريبي
 * يجب تشغيله مرة واحدة فقط لإنشاء الحساب
 */

import { createClient } from '@supabase/supabase-js';

// إعدادات Supabase (يجب استبدالها بالقيم الحقيقية)
const SUPABASE_URL = 'https://jtnqcyouncjoebqcalzh.supabase.co';
const SUPABASE_SERVICE_KEY = 'your-service-role-key-here'; // يجب الحصول عليه من لوحة تحكم Supabase

// بيانات المدير التجريبي
const DEMO_ADMIN = {
  email: 'admin@noorstations.com',
  password: 'NoorStations2024!',
  name: 'مدير النظام',
  role: 'owner'
};

async function createDemoAdmin() {
  console.log('🚀 بدء إنشاء حساب المدير التجريبي...');

  // إنشاء عميل Supabase بصلاحيات الخدمة
  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);

  try {
    // التحقق من وجود المستخدم
    console.log('🔍 التحقق من وجود المستخدم...');
    const { data: existingUsers, error: listError } = await supabase.auth.admin.listUsers();
    
    if (listError) {
      throw new Error(`خطأ في جلب المستخدمين: ${listError.message}`);
    }

    const existingUser = existingUsers.users.find(user => user.email === DEMO_ADMIN.email);
    
    if (existingUser) {
      console.log('✅ المستخدم موجود بالفعل:', DEMO_ADMIN.email);
      console.log('📋 معرف المستخدم:', existingUser.id);
      return;
    }

    // إنشاء المستخدم الجديد
    console.log('👤 إنشاء مستخدم جديد...');
    const { data: userData, error: createError } = await supabase.auth.admin.createUser({
      email: DEMO_ADMIN.email,
      password: DEMO_ADMIN.password,
      email_confirm: true,
      user_metadata: {
        name: DEMO_ADMIN.name,
        role: DEMO_ADMIN.role
      }
    });

    if (createError) {
      throw new Error(`خطأ في إنشاء المستخدم: ${createError.message}`);
    }

    console.log('✅ تم إنشاء المستخدم بنجاح!');
    console.log('📧 البريد الإلكتروني:', DEMO_ADMIN.email);
    console.log('🔑 كلمة المرور:', DEMO_ADMIN.password);
    console.log('👤 الاسم:', DEMO_ADMIN.name);
    console.log('🛡️ الدور:', DEMO_ADMIN.role);
    console.log('🆔 معرف المستخدم:', userData.user.id);

    // إضافة المستخدم إلى جدول المستخدمين
    console.log('📝 إضافة بيانات المستخدم إلى الجدول...');
    const { error: insertError } = await supabase
      .from('users')
      .insert({
        id: userData.user.id,
        email: DEMO_ADMIN.email,
        name: DEMO_ADMIN.name,
        role: DEMO_ADMIN.role,
        created_at: new Date().toISOString()
      });

    if (insertError) {
      console.warn('⚠️ تحذير: لم يتم إضافة البيانات إلى جدول المستخدمين:', insertError.message);
    } else {
      console.log('✅ تم إضافة بيانات المستخدم إلى الجدول بنجاح!');
    }

    console.log('\n🎉 تم إنشاء حساب المدير التجريبي بنجاح!');
    console.log('🌐 يمكنك الآن تسجيل الدخول باستخدام:');
    console.log(`📧 البريد: ${DEMO_ADMIN.email}`);
    console.log(`🔑 كلمة المرور: ${DEMO_ADMIN.password}`);

  } catch (error) {
    console.error('❌ خطأ في إنشاء حساب المدير:', error.message);
    process.exit(1);
  }
}

// تشغيل الدالة
if (import.meta.url === `file://${process.argv[1]}`) {
  createDemoAdmin();
}

export { createDemoAdmin, DEMO_ADMIN };
