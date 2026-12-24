
import { useState, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import { supabase, adminSupabase } from "@/integrations/supabase/client";
import { updateUserPasswordHandler } from "@/api/updateUserPasswordHandler";
import { updateUserRoleHandler } from "@/api/updateUserRoleHandler";
import { deleteUserHandler } from "@/api/deleteUserHandler";
import { userActivityService } from "@/services/userActivityService";
import { sanitizePermissionsForRole } from "@/constants/permissions";

import { User, NewUser } from "../types";

export const useUserManagement = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState<{ id: string; role: string; permissions?: string[] } | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    fetchUsers();
    getCurrentUser();
  }, []);

  const getCurrentUser = async () => {
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      if (!sessionData.session) {
        return;
      }

      const { data: userData, error } = await supabase
        .from('admin_users')
        .select('id, role, permissions')
        .eq('id', sessionData.session.user.id)
        .single();

      if (error) {
        console.error("Error fetching current user:", error);
        return;
      }

      setCurrentUser(userData);
    } catch (error) {
      console.error("Error getting current user:", error);
    }
  };

  const fetchUsers = async () => {
    try {
      setLoading(true);

      // محاولة استخدام view الجديد أولاً
      try {
        const usersStatus = await userActivityService.getUsersStatus();

        if (usersStatus && usersStatus.length > 0) {
          setUsers(usersStatus);
          return;
        }
      } catch (viewError) {
        console.warn("فشل في استخدام view الجديد، سيتم استخدام الطريقة القديمة:", viewError);
      }

      // fallback إلى الطريقة القديمة - استعلام بسيط
      const { data, error } = await supabase
        .from('admin_users')
        .select('*')
        .eq('is_deleted', false)
        .order('created_at', { ascending: false });

      if (error) {
        throw error;
      }

      // إضافة حالة افتراضية للمستخدمين
      const usersWithStatus = (data || []).map(user => ({
        ...user,
        status: 'active', // حالة افتراضية
        last_sign_in_at: null,
        email_confirmed_at: null
      }));

      setUsers(usersWithStatus);
    } catch (error: any) {
      console.error("Error fetching users:", error);
      toast({
        title: "خطأ في جلب المستخدمين",
        description: error.message || "حدث خطأ أثناء جلب المستخدمين",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const createUser = async (newUser: NewUser) => {
    try {
      if (!newUser.email || !newUser.password) {
        throw new Error("يرجى إدخال البريد الإلكتروني وكلمة المرور");
      }

      // Client-side rate limiting to prevent rapid successive signup attempts
      const lastSignupTime = localStorage.getItem('last_user_signup_attempt');
      const now = Date.now();

      if (lastSignupTime && (now - parseInt(lastSignupTime)) < 60000) { // 60 seconds cooldown
        const remainingTime = Math.ceil((60000 - (now - parseInt(lastSignupTime))) / 1000);
        toast({
          title: "يرجى الانتظار",
          description: `يجب الانتظار ${remainingTime} ثانية قبل إنشاء مستخدم آخر لأسباب أمنية`,
          variant: "destructive",
        });
        return false;
      }

      // Store the attempt time
      localStorage.setItem('last_user_signup_attempt', now.toString());

      const targetRole = newUser.role || "admin";
      const targetPermissions = sanitizePermissionsForRole(targetRole, newUser.permissions || []);

      // Try create-admin Edge Function first (auto-confirms email so new user can log in immediately)
      let createdUserId: string | null = null;
      try {
        const { data: fnData, error: fnError } = await supabase.functions.invoke('create-admin', {
          body: {
            email: newUser.email.trim(),
            password: newUser.password.trim(),
            name: newUser.name || newUser.email.trim(),
            role: targetRole,
            permissions: targetPermissions,
          },
        });
        if (!fnError && fnData?.user?.id) {
          createdUserId = fnData.user.id;
        }
      } catch {
        // fallback to client signUp below
      }

      if (!createdUserId) {
        const { data, error } = await supabase.auth.signUp({
          email: newUser.email.trim(),
          password: newUser.password.trim(),
          options: {
            data: {
              name: newUser.name || newUser.email,
              role: targetRole,
            },
          }
        });

        if (error) {
          throw error;
        }
        createdUserId = data.user?.id || null;
      }

      if (createdUserId) {
        const { error: upsertError } = await (adminSupabase || supabase).from('admin_users').upsert({
          id: createdUserId,
          email: newUser.email.trim(),
          name: newUser.name || newUser.email.trim(),
          role: targetRole,
          permissions: targetPermissions,
          updated_at: new Date().toISOString(),
        });

        if (upsertError) {
          console.error("Error saving admin_users record:", upsertError);
          if (upsertError.code === "23514" || upsertError.message?.includes("check constraint")) {
            throw new Error(
              "قاعدة البيانات لا تزال تمنع هذا الدور. يرجى تشغيل ملف الترحيل 20261224_inspector_role_support.sql في Supabase SQL Editor أولاً."
            );
          }
          throw new Error(upsertError.message || "فشل حفظ بيانات الدور والصلاحيات في جدول admin_users");
        }
      }

      toast({
        title: "تم إنشاء المستخدم بنجاح",
        description: `تم إنشاء حساب لـ ${newUser.email}`,
      });

      // Refresh user list
      await fetchUsers();
      return true;
    } catch (error: any) {
      console.error("Error creating user:", error);

      // Handle specific rate limit errors from Supabase
      if (error.message && error.message.includes("email rate limit exceeded")) {
        toast({
          title: "يرجى الانتظار",
          description: "تم تجاوز الحد المسموح لطلبات إنشاء المستخدمين. يرجى الانتظار قليلاً قبل المحاولة مرة أخرى لأسباب أمنية",
          variant: "destructive",
        });
      } else {
        toast({
          title: "خطأ في إنشاء المستخدم",
          description: error.message || "حدث خطأ أثناء إنشاء المستخدم",
          variant: "destructive",
        });
      }
      return false;
    }
  };

  const initiatePasswordReset = async (user: User, approvalCode?: string, supervisorId?: string) => {
    try {
      // Check if user is authenticated with enough privileges
      const { data: sessionData } = await supabase.auth.getSession();
      if (!sessionData.session) {
        throw new Error("يجب عليك تسجيل الدخول لتغيير كلمة المرور");
      }

      // Get admin status for additional security check
      const { data: adminData } = await supabase
        .from('admin_users')
        .select('*')
        .eq('id', sessionData.session.user.id)
        .single();

      if (!adminData) {
        throw new Error("يجب أن تكون مسؤولًا لتغيير كلمة المرور");
      }

      // إذا كان المستخدم ليس مالكًا ويحاول إعادة تعيين كلمة مرور مستخدم آخر
      const isOwner = adminData.role === 'owner';
      const isResettingOwnPassword = sessionData.session.user.id === user.id;

      if (!isOwner && !isResettingOwnPassword) {
        if (!approvalCode) {
          throw new Error("APPROVAL_REQUIRED");
        }

        // استهلاك رقم الاعتماد
        const result = await userActivityService.useApprovalCode(approvalCode, 'RESET_PASSWORD', sessionData.session.user.id, supervisorId);
        if (!result.success) {
          throw new Error(result.message || "رقم الاعتماد غير صحيح أو منتهي الصلاحية أو مستخدم مسبقاً");
        }
      }

      // تجنب إرسال رسائل إعادة تعيين متعددة لتفادي خطأ Too Many Requests
      try {
        // التحقق من وجود طلب إعادة تعيين سابق في localStorage
        const lastResetTime = localStorage.getItem(`password_reset_${user.id}`);
        const now = Date.now();

        // إذا تم إرسال طلب خلال الدقيقة الماضية، تخطي إرسال طلب جديد
        if (lastResetTime && (now - parseInt(lastResetTime)) < 60000) {
          console.log("تم إرسال طلب إعادة تعيين مؤخرًا، تخطي إرسال طلب جديد");
        } else {
          // Send password reset email
          const { error } = await supabase.auth.resetPasswordForEmail(user.email, {
            redirectTo: `${window.location.origin}/admin/reset-password`,
          });

          if (error) {
            if (error.message.includes("Too Many Requests")) {
              console.warn("تم تجاوز الحد المسموح لطلبات إعادة تعيين كلمة المرور");
              // نخبر المستخدم أن الطلب تم إرساله بنجاح رغم الخطأ
              // هذا لتجنب إرباك المستخدم
            } else {
              throw error;
            }
          } else {
            // تخزين وقت آخر طلب إعادة تعيين
            localStorage.setItem(`password_reset_${user.id}`, now.toString());
          }
        }
      } catch (resetError) {
        if (resetError.message && resetError.message.includes("Too Many Requests")) {
          console.warn("تم تجاوز الحد المسموح لطلبات إعادة تعيين كلمة المرور");
          // نخبر المستخدم أن الطلب تم إرساله بنجاح رغم الخطأ
        } else {
          throw resetError;
        }
      }

      // Update the admin_users table to track that a reset was initiated
      const { error: updateError } = await supabase
        .from('admin_users')
        .update({
          updated_at: new Date().toISOString(),
          // You could add a specific field to track password resets if needed
          // password_reset_at: new Date().toISOString()
        })
        .eq('id', user.id);

      if (updateError) {
        console.error("Error updating user record:", updateError);
        // We don't throw here as the password reset email was already sent
      }

      toast({
        title: "تم إرسال رابط إعادة تعيين كلمة المرور",
        description: `تم إرسال رابط إعادة تعيين كلمة المرور إلى ${user.email}`,
      });

      return true;
    } catch (error: any) {
      console.error("Error initiating password reset:", error);
      toast({
        title: "خطأ في إعادة تعيين كلمة المرور",
        description: error.message || "حدث خطأ أثناء إعادة تعيين كلمة المرور",
        variant: "destructive",
      });
      return false;
    }
  };

  const changeUserPassword = async (
    user: User,
    newPassword: string,
    approvalCode?: string,
    supervisorId?: string,
    newEmail?: string
  ) => {
    try {
      // Check if user is authenticated with enough privileges
      const { data: sessionData } = await supabase.auth.getSession();
      if (!sessionData.session) {
        throw new Error("يجب عليك تسجيل الدخول لتغيير كلمة المرور");
      }

      // Get admin status for additional security check
      const { data: adminData } = await supabase
        .from('admin_users')
        .select('*')
        .eq('id', sessionData.session.user.id)
        .single();

      if (!adminData) {
        throw new Error("يجب أن تكون مسؤولًا لتغيير كلمة المرور");
      }

      // التحقق مما إذا كان المستخدم يغير كلمة المرور الخاصة به أو كلمة مرور مستخدم آخر
      const isChangingOwnPassword = sessionData.session.user.id === user.id;
      const isOwner = adminData.role === 'owner';

      // إذا كان المستخدم ليس مالكًا ويحاول تغيير كلمة مرور مستخدم آخر
      if (!isChangingOwnPassword && !isOwner) {
        if (!approvalCode) {
          throw new Error("APPROVAL_REQUIRED");
        }

        // استهلاك رقم الاعتماد
        const result = await userActivityService.useApprovalCode(approvalCode, 'USER_UPDATE', sessionData.session.user.id, supervisorId);
        if (!result.success) {
          throw new Error(result.message || "رقم الاعتماد غير صحيح أو منتهي الصلاحية أو مستخدم مسبقاً");
        }
      }

      // Call the handler to update the password and/or email
      const result = await updateUserPasswordHandler(user.id, newPassword || undefined, newEmail);

      if (!result.success) {
        throw new Error(result.error || "فشل تحديث بيانات الدخول");
      }

      if (newEmail) {
        setUsers(prev => prev.map(u => u.id === user.id ? { ...u, email: newEmail.trim().toLowerCase() } : u));
      }

      // رسالة مختلفة بناءً على ما إذا كان المستخدم يغير بياناته أو بيانات مستخدم آخر
      if (isChangingOwnPassword) {
        toast({
          title: "تم تحديث بيانات الدخول بنجاح",
          description: "تم تحديث بيانات الدخول الخاصة بك",
        });
      } else {
        toast({
          title: "تم تحديث بيانات الدخول بنجاح",
          description: `تم تحديث بيانات الدخول للمستخدم ${newEmail || user.email}`,
        });
      }

      return true;
    } catch (error: any) {
      console.error("Error changing user password:", error);

      if (error.message === "APPROVAL_REQUIRED") {
        throw error; // Let the UI handle it
      }

      // رسائل خطأ أكثر تفصيلاً
      let errorMessage = error.message || "حدث خطأ أثناء تغيير كلمة المرور";

      if (errorMessage.includes("User not allowed")) {
        errorMessage = "ليس لديك صلاحية لتغيير كلمة المرور مباشرة. تم إرسال رابط إعادة تعيين بدلاً من ذلك.";
      }

      toast({
        title: "خطأ في تغيير كلمة المرور",
        description: errorMessage,
        variant: "destructive",
      });
      return false;
    }
  };

  const changeUserRole = async (user: User, newRole: string, confirmPassword?: string, approvalCode?: string, supervisorId?: string) => {
    try {
      // Check if current user is owner
      if (!currentUser || currentUser.role !== 'owner') {
        if (!approvalCode) {
          throw new Error("APPROVAL_REQUIRED");
        }

        // استهلاك رقم الاعتماد
        const result = await userActivityService.useApprovalCode(approvalCode, 'ROLE_CHANGE', currentUser?.id || '', supervisorId);
        if (!result.success) {
          throw new Error(result.message || "رقم الاعتماد غير صحيح أو منتهي الصلاحية أو مستخدم مسبقاً");
        }
      }

      // منع تغيير دور المستخدم الحالي
      if (user.id === (currentUser?.id || '')) {
        toast({
          title: "غير مسموح",
          description: "لا يمكنك تغيير دورك الخاص",
          variant: "destructive",
        });
        return false;
      }

      // Call the handler to update the role
      // إضافة كلمة المرور للتأكيد إذا كان الدور الجديد هو "owner"
      const result = await updateUserRoleHandler(
        user.id,
        newRole,
        newRole === 'owner' ? confirmPassword : undefined
      );

      if (!result.success) {
        throw new Error(result.error || "فشل تغيير دور المستخدم");
      }

      toast({
        title: "تم تغيير دور المستخدم بنجاح",
        description: `تم تغيير دور المستخدم ${user.email} إلى ${newRole === 'owner' ? 'مالك' : newRole === 'viewer' ? 'مشاهدة فقط' : 'مشرف'}`,
      });

      // Update the local user list
      setUsers(users.map(u =>
        u.id === user.id ? { ...u, role: newRole } : u
      ));

      return true;
    } catch (error: any) {
      console.error("Error changing user role:", error);

      if (error.message === "APPROVAL_REQUIRED") {
        throw error;
      }

      let errorMessage = error.message || "حدث خطأ أثناء تغيير دور المستخدم";

      toast({
        title: "خطأ في تغيير دور المستخدم",
        description: errorMessage,
        variant: "destructive",
      });
      return false;
    }
  };

  const updateUserPermissions = async (userId: string, permissions: string[]): Promise<boolean> => {
    try {
      const client = adminSupabase || supabase;
      const { error } = await client
        .from('admin_users')
        .update({ permissions, updated_at: new Date().toISOString() })
        .eq('id', userId);

      if (error) throw error;

      // Update local user list
      setUsers(prev => prev.map(u => u.id === userId ? { ...u, permissions } : u));

      toast({
        title: 'تم تحديث الصلاحيات بنجاح',
        description: 'تم حفظ صلاحيات المستخدم بنجاح',
      });
      return true;
    } catch (error: any) {
      console.error('Error updating permissions:', error);
      toast({
        title: 'خطأ في تحديث الصلاحيات',
        description: error.message || 'حدث خطأ أثناء حفظ الصلاحيات',
        variant: 'destructive',
      });
      return false;
    }
  };

  const deleteUser = async (userId: string, approvalCode?: string, supervisorId?: string) => {
    try {
      // Check if current user is owner
      if (!currentUser || currentUser.role !== 'owner') {
        if (!approvalCode) {
          throw new Error("APPROVAL_REQUIRED");
        }

        // استهلاك رقم الاعتماد
        const result = await userActivityService.useApprovalCode(approvalCode, 'USER_DELETE', currentUser?.id || '', supervisorId);
        if (!result.success) {
          throw new Error(result.message || "رقم الاعتماد غير صحيح أو منتهي الصلاحية أو مستخدم مسبقاً");
        }
      }

      // منع حذف المستخدم الحالي
      if (userId === (currentUser?.id || '')) {
        toast({
          title: "غير مسموح",
          description: "لا يمكنك حذف حسابك الخاص",
          variant: "destructive",
        });
        return false;
      }

      // Call the handler to delete the user
      const result = await deleteUserHandler(userId);

      if (!result.success) {
        throw new Error(result.error || "فشل حذف المستخدم");
      }

      toast({
        title: "تم حذف المستخدم بنجاح",
        description: `تم حذف المستخدم بنجاح`,
      });

      // Update the local user list - remove the deleted user from the UI
      setUsers(users.filter(u => u.id !== userId));

      return true;
    } catch (error: any) {
      console.error("Error deleting user:", error);

      if (error.message === "APPROVAL_REQUIRED") {
        throw error;
      }

      toast({
        title: "خطأ في حذف المستخدم",
        description: error.message || "حدث خطأ أثناء حذف المستخدم",
        variant: "destructive",
      });
      return false;
    }
  };

  return {
    users,
    loading,
    currentUser,
    fetchUsers,
    createUser,
    initiatePasswordReset,
    changeUserPassword,
    changeUserRole,
    updateUserPermissions,
    deleteUser
  };
};
