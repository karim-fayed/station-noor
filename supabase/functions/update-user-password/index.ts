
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
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
};

serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);
  console.log("Handling request to update-user-password function");
  
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    console.log("Handling OPTIONS request");
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    // Create a Supabase client with the service role key
    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    // Parse request body
    let body;
    try {
      body = await req.json();
      console.log("Request body parsed successfully");
    } catch (e) {
      console.error("Error parsing request body:", e);
      throw new Error("Invalid request body");
    }
    
    const { userId, password, email, requesterId } = body;

    // Clean inputs
    const cleanUserId = userId ? String(userId).trim() : '';
    const cleanPassword = password ? String(password).trim() : '';
    const cleanEmail = email ? String(email).trim().toLowerCase() : '';
    const cleanRequesterId = requesterId ? String(requesterId).trim() : '';

    console.log("Processing request for userId:", cleanUserId);
    console.log("Request made by requesterId:", cleanRequesterId);

    if (!cleanUserId || (!cleanPassword && !cleanEmail)) {
      throw new Error("User ID and either password or email are required");
    }

    // Verify caller JWT from Authorization header
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      throw new Error("Authorization header required");
    }

    const token = authHeader.replace("Bearer ", "");
    const { data: { user: callerUser }, error: callerAuthError } = await supabaseClient.auth.getUser(token);

    if (callerAuthError || !callerUser) {
      throw new Error("Unauthorized: Invalid session token");
    }

    const callerId = callerUser.id;

    // Check caller's role in admin_users
    const { data: requesterData, error: requesterError } = await supabaseClient
      .from('admin_users')
      .select('id, role')
      .eq('id', callerId)
      .single();

    if (requesterError || !requesterData) {
      console.error("Requester not found in admin_users:", requesterError);
      throw new Error("Requester profile not found");
    }

    console.log("Verified requester role:", requesterData.role);

    // Only owners can change passwords for other users
    // Users can change their own passwords
    if (requesterData.role !== 'owner' && callerId !== cleanUserId) {
      console.error("Permission denied: only owners can change passwords for other users");
      throw new Error("Forbidden: Only owners can change passwords for other users");
    }

    // Build auth update payload (supports password and/or confirmed email update)
    const authUpdatePayload: Record<string, any> = {};
    if (cleanPassword) {
      authUpdatePayload.password = cleanPassword;
    }
    if (cleanEmail) {
      authUpdatePayload.email = cleanEmail;
      authUpdatePayload.email_confirm = true;
    }

    const { error: updateError } = await supabaseClient.auth.admin.updateUserById(
      cleanUserId,
      authUpdatePayload
    );

    if (updateError) {
      throw updateError;
    }

    if (cleanEmail) {
      await supabaseClient
        .from('admin_users')
        .update({ email: cleanEmail, updated_at: new Date().toISOString() })
        .eq('id', cleanUserId);
    }

    if (updateError) {
      console.error("Error updating password:", updateError);
      throw updateError;
    }

    console.log("Password updated successfully");

    // Update the admin_users table to track that password was changed
    try {
      const { error: updateUserError } = await supabaseClient
        .from('admin_users')
        .update({
          updated_at: new Date().toISOString(),
        })
        .eq('id', cleanUserId);

      if (updateUserError) {
        console.error("Error updating user record:", updateUserError);
        // We don't throw here as the password was already updated
      }
    } catch (e) {
      console.error("Error updating admin_users table:", e);
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: "Password updated successfully"
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      }
    );
  } catch (error) {
    console.error("Error updating password:", error);

    return new Response(
      JSON.stringify({
        success: false,
        error: error.message || "An unknown error occurred"
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 400,
      }
    );
  }
});
