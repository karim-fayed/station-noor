// @ts-ignore
import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
// @ts-ignore
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.38.4";

// @ts-ignore
declare const Deno: {
  env: {
    get(key: string): string | undefined;
  };
};

const ALLOWED_ORIGINS = [
  "https://www.noorstations.com",
  "https://noorstations.com",
  ...(Deno.env.get("ALLOWED_ORIGIN") ? [Deno.env.get("ALLOWED_ORIGIN")!] : []),
];

const getCorsHeaders = (req: Request) => {
  const origin = req.headers.get("Origin") || "";
  const isLocalhost = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);
  const allowedOrigin = ALLOWED_ORIGINS.includes(origin) || isLocalhost
    ? origin
    : ALLOWED_ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": allowedOrigin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Vary": "Origin",
  };
};

serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    // Verify caller JWT from Authorization header
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      throw new Error("Authorization header required: Only system owners can create admins");
    }

    const token = authHeader.replace("Bearer ", "");
    const { data: { user: callerUser }, error: callerAuthError } = await supabaseClient.auth.getUser(token);

    if (callerAuthError || !callerUser) {
      throw new Error("Unauthorized: Invalid session token");
    }

    // Verify caller has 'owner' role
    const { data: callerProfile, error: callerProfileError } = await supabaseClient
      .from('admin_users')
      .select('role')
      .eq('id', callerUser.id)
      .single();

    if (callerProfileError || !callerProfile || callerProfile.role !== 'owner') {
      throw new Error("Forbidden: Only system owners can create admin accounts");
    }

    // قراءة بيانات المستخدم من body الطلب
    const body = await req.json();
    const { email, password, role, name, permissions } = body;
    if (!email || !password || !role) {
      throw new Error("يجب توفير البريد الإلكتروني وكلمة المرور والدور");
    }

    const ALLOWED_ROLES = ["owner", "admin", "viewer", "inspector", "user"];
    if (!ALLOWED_ROLES.includes(String(role).trim())) {
      throw new Error("الدور المحدد غير صالح");
    }
    const safePermissions = Array.isArray(permissions) ? permissions : [];

    // التحقق من عدم وجود المستخدم مسبقًا
    const { data: existingUsers, error: searchError } = await supabaseClient.auth.admin.listUsers();
    if (searchError) {
      throw new Error(`Error searching for existing users: ${searchError.message}`);
    }
    const existingUser = existingUsers?.users?.find(u => u.email === email);
    if (existingUser) {
      // إضافة للسجل الإداري إذا لم يكن موجودًا
      const { data: adminData } = await supabaseClient
        .from('admin_users')
        .select('*')
        .eq('id', existingUser.id)
        .single();
      if (!adminData) {
        const { error: insertError } = await supabaseClient
          .from('admin_users')
          .insert({
            id: existingUser.id,
            email: existingUser.email,
            name: name || "Admin User",
            role,
            permissions: safePermissions,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          });
        if (insertError) {
          throw insertError;
        }
      }
      return new Response(
        JSON.stringify({ 
          success: true, 
          message: "User already exists and is now in admin_users table",
          user: existingUser
        }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 200,
        }
      );
    }

    // إنشاء المستخدم الجديد
    const { data: userData, error: createError } = await supabaseClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true
    });
    if (createError) {
      throw createError;
    }
    if (userData.user) {
      const { error: insertError } = await supabaseClient
        .from('admin_users')
        .insert({
          id: userData.user.id,
          email: userData.user.email,
          name: name || "Admin User",
          role,
          permissions: safePermissions,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        });
      if (insertError) {
        throw insertError;
      }
    }
    return new Response(
      JSON.stringify({ 
        success: true, 
        message: "Admin user created successfully",
        user: userData.user
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: error.message
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 400,
      }
    );
  }
});
