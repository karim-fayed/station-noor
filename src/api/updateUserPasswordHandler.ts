
import { supabase } from "@/integrations/supabase/client";

/**
 * Handler for updating user passwords
 * This is used to update passwords for users by the owner
 */
export async function updateUserPasswordHandler(
  userId: string,
  password?: string,
  email?: string
) {
  try {
    console.log("Starting updateUserPasswordHandler");

    const cleanUserId = userId ? userId.trim() : '';
    const cleanPassword = password ? password.trim() : '';
    const cleanEmail = email ? email.trim().toLowerCase() : '';

    if (!cleanUserId || (!cleanPassword && !cleanEmail)) {
      throw new Error("User ID and either email or password are required");
    }

    // Get current user session to verify permissions
    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();

    if (sessionError) {
      console.error("Session error:", sessionError);
      throw new Error("You must be logged in to update credentials");
    }

    if (!sessionData.session) {
      console.error("No session data found");
      throw new Error("You must be logged in to update credentials");
    }

    const requesterId = sessionData.session.user.id;
    console.log("Requester ID:", requesterId);

    // استدعاء Edge Function لتحديث البريد الإلكتروني و/أو كلمة المرور
    try {
      console.log("Invoking Edge Function");
      const { data, error } = await supabase.functions.invoke('update-user-password', {
        body: JSON.stringify({
          userId: cleanUserId,
          ...(cleanPassword ? { password: cleanPassword } : {}),
          ...(cleanEmail ? { email: cleanEmail } : {}),
          requesterId: requesterId
        }),
      });

      if (error) {
        console.error("Edge Function error:", error);
        throw error;
      }

      if (data && (data.error || data.success === false)) {
        throw new Error(data.error || data.message || "فشل تحديث بيانات الدخول");
      }

      console.log("Edge Function response:", data);

      // طريقة بديلة إذا كان المستخدم يحدّث بياناته الشخصية
      if (requesterId === cleanUserId) {
        try {
          const authUpdates: { password?: string; email?: string } = {};
          if (cleanPassword) authUpdates.password = cleanPassword;
          if (cleanEmail) authUpdates.email = cleanEmail;

          const { error: updateError } = await supabase.auth.updateUser(authUpdates);
          if (updateError) {
            console.warn("SDK update warning:", updateError);
          } else {
            await supabase.auth.refreshSession();
          }
        } catch (authError) {
          console.warn("Error during self auth flow:", authError);
        }
      }

      // تحديث سجل المستخدم في admin_users
      try {
        const dbUpdate: Record<string, any> = {
          updated_at: new Date().toISOString(),
        };
        if (cleanEmail) dbUpdate.email = cleanEmail;

        const { error: updateUserError } = await supabase
          .from('admin_users')
          .update(dbUpdate)
          .eq('id', cleanUserId);

        if (updateUserError) {
          console.warn("تم تحديث بيانات الدخول ولكن تعذر تحديث سجل المستخدم:", updateUserError);
        }
      } catch (dbError) {
        console.warn("Error updating user record:", dbError);
      }

      return { success: true, data: { message: "تم تحديث بيانات الدخول بنجاح" } };
    } catch (functionError) {
      console.error("Error invoking function:", functionError);
      throw functionError;
    }
  } catch (error: any) {
    console.error("Error in updateUserPasswordHandler:", error);
    return {
      success: false,
      error: error.message || "Unknown error occurred"
    };
  }
}
