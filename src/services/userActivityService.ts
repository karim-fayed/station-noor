/**
 * خدمة إدارة أنشطة المستخدمين
 * تتولى تسجيل وتتبع جميع أنشطة المستخدمين في النظام
 */

import { supabase } from '@/integrations/supabase/client';

export interface UserActivity {
  id: string;
  user_id: string;
  action_type: string;
  target_type?: string;
  target_id?: string;
  target_name?: string;
  description: string;
  old_data?: any;
  new_data?: any;
  ip_address?: string;
  user_agent?: string;
  approval_code?: string;
  approved_by?: string;
  approved_at?: string;
  status: 'PENDING' | 'COMPLETED' | 'FAILED' | 'CANCELLED';
  error_message?: string;
  created_at: string;
  session_id?: string;
  user_email?: string;
  user_name?: string;
  user_role?: string;
  approved_by_email?: string;
  approved_by_name?: string;
}

export interface UserSession {
  id: string;
  user_id: string;
  session_token: string;
  ip_address?: string;
  user_agent?: string;
  is_active: boolean;
  last_activity: string;
  created_at: string;
  ended_at?: string;
}

export interface UserStatus {
  id: string;
  email: string;
  name?: string;
  role?: string;
  created_at: string;
  last_sign_in_at?: string;
  email_confirmed_at?: string;
  status: 'online' | 'active' | 'inactive' | 'never_logged_in';
  last_activity?: string;
  last_ip?: string;
  last_user_agent?: string;
}

export interface ApprovalCode {
  id: string;
  code: string;
  supervisor_id: string;
  created_by: string;
  authorized_user_id?: string; // المستخدم المخول لاستخدام الرقم
  action_type: string; // نوع الإجراء المسموح به
  description?: string;
  max_uses: number;
  used_count: number;
  expires_at?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ApprovalCodeUsage {
  id: string;
  code_id?: string;
  approval_code: string;
  action_type: string;
  user_id: string;
  success: boolean;
  error_message?: string;
  used_at: string;
}

class UserActivityService {
  /**
   * تسجيل نشاط مستخدم
   */
  async logActivity(params: {
    action_type: string;
    target_type?: string;
    target_id?: string;
    target_name?: string;
    description: string;
    old_data?: any;
    new_data?: any;
    approval_code?: string;
    session_id?: string;
  }): Promise<string | null> {
    try {
      // الحصول على معلومات المستخدم الحالي
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) {
        throw new Error('المستخدم غير مسجل الدخول');
      }

      // الحصول على معلومات إضافية
      const ip_address = await this.getUserIP();
      const user_agent = navigator.userAgent;

      const { data, error } = await supabase
        .from('user_activities')
        .insert({
          user_id: session.user.id,
          action_type: params.action_type,
          target_type: params.target_type,
          target_id: params.target_id,
          target_name: params.target_name,
          description: params.description,
          old_data: params.old_data ? JSON.stringify(params.old_data) : null,
          new_data: params.new_data ? JSON.stringify(params.new_data) : null,
          ip_address: ip_address,
          user_agent: user_agent,
          approval_code: params.approval_code,
          session_id: params.session_id,
          created_at: new Date().toISOString()
        })
        .select()
        .single();

      if (error) {
        console.error('خطأ في تسجيل النشاط:', error);
        return null;
      }

      return data;
    } catch (error) {
      console.error('خطأ في تسجيل النشاط:', error);
      return null;
    }
  }

  /**
   * جلب أنشطة المستخدمين
   */
  async getActivities(filters?: {
    user_id?: string;
    action_type?: string;
    target_type?: string;
    status?: string;
    date_from?: string;
    date_to?: string;
    limit?: number;
    offset?: number;
  }): Promise<UserActivity[]> {
    try {
      // جلب البيانات مع معلومات المستخدم
      let query = supabase
        .from('user_activities')
        .select('*')
        .order('created_at', { ascending: false });

      if (filters?.user_id) {
        query = query.eq('user_id', filters.user_id);
      }
      if (filters?.action_type) {
        query = query.eq('action_type', filters.action_type);
      }
      if (filters?.target_type) {
        query = query.eq('target_type', filters.target_type);
      }
      if (filters?.status) {
        query = query.eq('status', filters.status);
      }
      if (filters?.date_from) {
        query = query.gte('created_at', filters.date_from);
      }
      if (filters?.date_to) {
        query = query.lte('created_at', filters.date_to);
      }
      if (filters?.limit) {
        query = query.limit(filters.limit);
      }
      if (filters?.offset) {
        query = query.range(filters.offset, (filters.offset + (filters.limit || 50)) - 1);
      }

      const { data, error } = await query;

      if (error) {
        console.error('خطأ في جلب الأنشطة:', error);
        console.error('تفاصيل الخطأ:', error);
        return [];
      }

      console.log('البيانات المجلوبة من قاعدة البيانات:', data);

      // إضافة معلومات المستخدم لكل نشاط
      const activitiesWithUserInfo = await Promise.all(
        (data || []).map(async (activity) => {
          try {
            // جلب معلومات المستخدم
            const { data: userData } = await supabase
              .from('admin_users')
              .select('name, email, role')
              .eq('id', activity.user_id)
              .single();

            return {
              ...activity,
              user_name: userData?.name || 'غير معروف',
              user_email: userData?.email || 'غير معروف',
              user_role: userData?.role || 'غير معروف'
            };
          } catch (userError) {
            console.error('خطأ في جلب معلومات المستخدم:', userError);
            return {
              ...activity,
              user_name: 'غير معروف',
              user_email: 'غير معروف',
              user_role: 'غير معروف'
            };
          }
        })
      );

      console.log('الأنشطة مع معلومات المستخدمين:', activitiesWithUserInfo);
      return activitiesWithUserInfo;
    } catch (error) {
      console.error('خطأ في جلب الأنشطة:', error);
      return [];
    }
  }

  /**
   * إنشاء بيانات تجريبية للاختبار
   */
  async createSampleActivities(): Promise<boolean> {
    try {
      console.log('بدء إنشاء البيانات التجريبية...');

      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        console.error('لا يوجد جلسة مستخدم');
        return false;
      }

      console.log('معرف المستخدم:', session.user.id);

      const now = new Date();
      const sampleActivities = [
        {
          user_id: session.user.id,
          action_type: 'LOGIN',
          target_type: 'SYSTEM',
          description: 'تسجيل دخول إلى النظام',
          created_at: new Date(now.getTime() - 30 * 60 * 1000).toISOString()
        },
        {
          user_id: session.user.id,
          action_type: 'CREATE_STATION',
          target_type: 'STATION',
          target_name: 'محطة الرياض الجديدة',
          description: 'إنشاء محطة جديدة',
          created_at: new Date(now.getTime() - 60 * 60 * 1000).toISOString()
        },
        {
          user_id: session.user.id,
          action_type: 'UPDATE_USER',
          target_type: 'USER',
          target_name: 'أحمد محمد',
          description: 'تحديث بيانات المستخدم',
          created_at: new Date(now.getTime() - 2 * 60 * 60 * 1000).toISOString()
        }
      ];

      console.log('البيانات التجريبية المراد إدراجها:', sampleActivities);

      const { data, error } = await supabase
        .from('user_activities')
        .insert(sampleActivities)
        .select();

      if (error) {
        console.error('خطأ في إنشاء البيانات التجريبية:', error);
        return false;
      }

      console.log('تم إنشاء البيانات التجريبية بنجاح:', data);
      return true;
    } catch (error) {
      console.error('خطأ في إنشاء البيانات التجريبية:', error);
      return false;
    }
  }

  /**
   * جلب حالة المستخدمين
   */
  async getUsersStatus(): Promise<UserStatus[]> {
    try {
      // استعلام مباشر وسريع من جدول admin_users
      const { data, error } = await supabase
        .from('admin_users')
        .select('*')
        .eq('is_deleted', false)
        .order('created_at', { ascending: false });

      if (error || !data) {
        console.error('خطأ في جلب المستخدمين من admin_users:', error);
        return [];
      }

      // تحويل البيانات إلى تنسيق UserStatus مع تحديد الحالة بدقة
      const usersWithStatus: UserStatus[] = data.map(user => {
        const lastSignIn = user.last_sign_in_at || null;
        let status: UserStatus['status'] = 'active';
        if (lastSignIn) {
          const diffHours = (Date.now() - new Date(lastSignIn).getTime()) / (1000 * 60 * 60);
          if (diffHours < 0.5) status = 'online';
          else if (diffHours < 72) status = 'active';
          else status = 'inactive';
        }

        return {
          id: user.id,
          email: user.email,
          name: user.name || user.email.split('@')[0],
          role: user.role,
          status,
          last_sign_in_at: lastSignIn,
          created_at: user.created_at,
          permissions: user.permissions || []
        } as any;
      });

      return usersWithStatus;
    } catch (error) {
      console.error('خطأ في جلب حالة المستخدمين:', error);
      return [];
    }
  }


  /**
   * تحديث جلسة المستخدم
   */
  async updateUserSession(sessionToken: string): Promise<any> {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) {
        return null;
      }

      const ip_address = await this.getUserIP();
      const user_agent = navigator.userAgent;

      const { data, error } = await supabase.rpc('update_user_session', {
        p_user_id: session.user.id,
        p_session_token: sessionToken,
        p_ip_address: ip_address,
        p_user_agent: user_agent
      });

      if (error) {
        console.error('خطأ في تحديث الجلسة:', error);
        return null;
      }

      return data;
    } catch (error) {
      console.error('خطأ في تحديث الجلسة:', error);
      return null;
    }
  }

  /**
   * إنشاء رقم اعتماد جديد
   */
  async createApprovalCode(params: {
    supervisor_id: string;
    action_type: string;
    authorized_user_id?: string; // المستخدم المخول لاستخدام الرقم
    description?: string;
    max_uses?: number;
    expires_at?: string;
  }): Promise<ApprovalCode | null> {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) {
        throw new Error('المستخدم غير مسجل الدخول');
      }

      // توليد رقم اعتماد عشوائي
      const code = this.generateApprovalCode();

      const { data, error } = await supabase
        .from('supervisor_approval_codes')
        .insert({
          code,
          supervisor_id: params.supervisor_id,
          created_by: session.user.id,
          authorized_user_id: params.authorized_user_id,
          action_type: params.action_type || 'ANY',
          description: params.description,
          max_uses: params.max_uses || 1,
          expires_at: params.expires_at
        })
        .select()
        .single();

      if (error) {
        console.error('خطأ في إنشاء رقم الاعتماد:', error);
        return null;
      }

      // تسجيل النشاط
      await this.logActivity({
        action_type: 'CREATE_APPROVAL_CODE',
        target_type: 'SYSTEM',
        target_name: `رقم اعتماد: ${code}`,
        description: `إنشاء رقم اعتماد جديد للمشرف ${params.supervisor_id}`
      });

      return data;
    } catch (error) {
      console.error('خطأ في إنشاء رقم الاعتماد:', error);
      return null;
    }
  }

  /**
   * التحقق من صحة رقم الاعتماد واستخدامه مع التتبع (V2)
   */
  async useApprovalCode(
    code: string,
    actionType: string,
    userId?: string,
    supervisorId?: string
  ): Promise<{ success: boolean; message: string }> {
    try {
      const { data, error } = await supabase.rpc('validate_and_use_approval_code_v2', {
        p_code: code,
        p_action_type: actionType,
        p_user_id: userId || undefined,
        p_supervisor_id: supervisorId || undefined
      });

      if (error) {
        console.error('خطأ في استهلاك رقم الاعتماد (RPC):', error);
        return { success: false, message: error.message };
      }

      // RPC returns a table/row
      const result = Array.isArray(data) ? data[0] : data;
      return {
        success: result?.success || false,
        message: result?.message || 'خطأ غير معروف في استهلاك الرمز'
      };
    } catch (error: any) {
      console.error('خطأ في استهلاك رقم الاعتماد:', error);
      return { success: false, message: error.message };
    }
  }

  /**
   * التحقق من صحة رقم الاعتماد فقط (V2)
   */
  async validateApprovalCode(
    code: string,
    actionType: string,
    userId?: string,
    supervisorId?: string
  ): Promise<boolean> {
    try {
      const { data, error } = await supabase
        .from('supervisor_approval_codes')
        .select('*')
        .eq('code', code)
        .eq('is_active', true)
        .single();

      if (error || !data) return false;

      const codeRecord = data as ApprovalCode;

      // التحقق من انتهاء الصلاحية
      if (codeRecord.expires_at && new Date(codeRecord.expires_at) < new Date()) {
        return false;
      }

      // التحقق من نوع الإجراء (مع دعم المرونة للأسماء المتطابقة مثل STATION_DELETE و DELETE_STATION)
      const isStationDeleteMatch =
        (actionType === 'STATION_DELETE' || actionType === 'DELETE_STATION') &&
        (codeRecord.action_type === 'STATION_DELETE' || codeRecord.action_type === 'DELETE_STATION');
      const isUserDeleteMatch =
        (actionType === 'USER_DELETE' || actionType === 'DELETE_USER') &&
        (codeRecord.action_type === 'USER_DELETE' || codeRecord.action_type === 'DELETE_USER');

      if (
        codeRecord.action_type !== 'ANY' &&
        codeRecord.action_type !== actionType &&
        !isStationDeleteMatch &&
        !isUserDeleteMatch
      ) {
        return false;
      }

      // التحقق من عدد مرات الاستخدام
      if (codeRecord.used_count >= codeRecord.max_uses) {
        return false;
      }

      // التحقق من المستخدم المخول
      if (codeRecord.authorized_user_id && codeRecord.authorized_user_id !== userId) {
        return false;
      }

      // التحقق من المشرف
      if (supervisorId && codeRecord.supervisor_id !== supervisorId) {
        return false;
      }

      return true;
    } catch (error) {
      console.error('خطأ في التحقق من رقم الاعتماد:', error);
      return false;
    }
  }

  /**
   * جلب تاريخ استخدام رمز معين
   */
  async getCodeUsageHistory(codeId: string): Promise<ApprovalCodeUsage[]> {
    const { data, error } = await supabase
      .from('approval_code_usage')
      .select('*')
      .eq('code_id', codeId)
      .order('used_at', { ascending: false });

    if (error) {
      console.error('خطأ في جلب تاريخ الاستخدام:', error);
      return [];
    }

    return data || [];
  }

  /**
   * الاشتراك في التحديثات المباشرة لأرقام الاعتماد
   */
  subscribeToCodes(onUpdate: (payload: any) => void) {
    return supabase
      .channel('approval-codes-live')
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'supervisor_approval_codes' },
        (payload) => onUpdate(payload)
      )
      .subscribe();
  }

  /**
   * جلب أرقام الاعتماد
   */
  async getApprovalCodes(supervisorId?: string): Promise<ApprovalCode[]> {
    try {
      // التحقق من وجود الجدول أولاً
      const { data: tableCheck, error: tableError } = await supabase
        .from('supervisor_approval_codes')
        .select('count')
        .limit(1);

      if (tableError) {
        console.warn('جدول supervisor_approval_codes غير موجود، سيتم إرجاع قائمة فارغة');
        return [];
      }

      let query = supabase
        .from('supervisor_approval_codes')
        .select('*')
        .order('created_at', { ascending: false });

      if (supervisorId) {
        query = query.eq('supervisor_id', supervisorId);
      }

      const { data, error } = await query;

      if (error) {
        console.error('خطأ في جلب أرقام الاعتماد:', error);
        return [];
      }

      return data || [];
    } catch (error) {
      console.error('خطأ في جلب أرقام الاعتماد:', error);
      return [];
    }
  }

  /**
   * الحصول على عنوان IP للمستخدم
   */
  private async getUserIP(): Promise<string | null> {
    try {
      // في بيئة الإنتاج، يمكن استخدام خدمة خارجية للحصول على IP
      // هنا نستخدم طريقة بسيطة
      const response = await fetch('https://api.ipify.org?format=json');
      const data = await response.json();
      return data.ip || null;
    } catch (error) {
      console.warn('تعذر الحصول على عنوان IP:', error);
      return null;
    }
  }

  /**
   * توليد رقم اعتماد عشوائي
   */
  private generateApprovalCode(): string {
    const chars = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    let result = '';
    for (let i = 0; i < 8; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  }

  /**
   * تسجيل نشاط تسجيل الدخول
   */
  async logLoginActivity(sessionToken: string): Promise<void> {
    try {
      const sessionId = await this.updateUserSession(sessionToken);

      await this.logActivity({
        action_type: 'LOGIN',
        target_type: 'SYSTEM',
        description: 'تسجيل دخول المستخدم',
        session_id: sessionId || undefined
      });
    } catch (error) {
      console.error('خطأ في تسجيل نشاط تسجيل الدخول:', error);
    }
  }

  /**
   * تسجيل نشاط تسجيل الخروج
   */
  async logLogoutActivity(): Promise<void> {
    try {
      await this.logActivity({
        action_type: 'LOGOUT',
        target_type: 'SYSTEM',
        description: 'تسجيل خروج المستخدم'
      });

      // إنهاء الجلسة النشطة
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        await supabase
          .from('user_sessions')
          .update({
            is_active: false,
            ended_at: new Date().toISOString()
          })
          .eq('user_id', session.user.id)
          .eq('is_active', true);
      }
    } catch (error) {
      console.error('خطأ في تسجيل نشاط تسجيل الخروج:', error);
    }
  }
}



// إنشاء مثيل واحد من الخدمة
export const userActivityService = new UserActivityService();

export default userActivityService;
