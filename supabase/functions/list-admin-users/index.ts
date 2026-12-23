import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.38.4";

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
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ success: false, error: "Authorization header required" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 401 }
      );
    }

    const token = authHeader.replace("Bearer ", "");
    const { data: { user: callerUser }, error: callerError } = await supabaseClient.auth.getUser(token);

    if (callerError || !callerUser) {
      return new Response(
        JSON.stringify({ success: false, error: "Unauthorized: Invalid session token" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 401 }
      );
    }

    // Verify caller is admin or owner
    const { data: callerData, error: callerRoleError } = await supabaseClient
      .from('admin_users')
      .select('id, role')
      .eq('id', callerUser.id)
      .single();

    if (callerRoleError || !callerData || (callerData.role !== 'admin' && callerData.role !== 'owner')) {
      return new Response(
        JSON.stringify({ success: false, error: "Forbidden: Admin access required" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 403 }
      );
    }

    // جلب المستخدمين من جدول admin_users
    const { data: adminUsers, error: adminError } = await supabaseClient
      .from('admin_users')
      .select('*');
    if (adminError) throw adminError;

    // جلب جميع المستخدمين من auth
    const { data: authList, error: authError } = await supabaseClient.auth.admin.listUsers();
    if (authError) throw authError;

    // دمج بيانات last_sign_in_at من auth مع admin_users
    const usersWithAuth = (adminUsers || []).map((user) => {
      const authUser = authList?.users?.find((u) => u.id === user.id);
      return {
        ...user,
        last_sign_in_at: authUser?.last_sign_in_at || null,
        email: authUser?.email || user.email,
      };
    });

    return new Response(
      JSON.stringify({ success: true, users: usersWithAuth }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 400,
      }
    );
  }
}); 