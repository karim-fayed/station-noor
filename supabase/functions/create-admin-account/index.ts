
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
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

    // Verify caller JWT from Authorization header
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ success: false, error: "Authorization required: Only owners can create admin accounts" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 401 }
      );
    }

    const token = authHeader.replace("Bearer ", "");
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { data: { user: callerUser }, error: callerAuthError } = await supabase.auth.getUser(token);
    if (callerAuthError || !callerUser) {
      return new Response(
        JSON.stringify({ success: false, error: "Unauthorized: Invalid session token" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 401 }
      );
    }

    const { data: callerProfile } = await supabase
      .from('admin_users')
      .select('role')
      .eq('id', callerUser.id)
      .single();

    if (!callerProfile || callerProfile.role !== 'owner') {
      return new Response(
        JSON.stringify({ success: false, error: "Forbidden: Only system owners can create admin accounts" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 403 }
      );
    }

    // Get request body
    let email, password, name;
    try {
      const body = await req.json();
      email = body.email;
      password = body.password;
      name = body.name;
    } catch (e) {
      console.error("Error parsing request body:", e);
      return new Response(
        JSON.stringify({
          success: false,
          error: "Invalid request body format"
        }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 400
        }
      );
    }

    // Validate required fields
    if (!email || !password) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Email and password are required"
        }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 400
        }
      );
    }

    // Remove any spaces in the inputs
    const cleanEmail = email.replace(/\s/g, '');
    const cleanPassword = password.replace(/\s/g, '');
    const cleanName = name ? name.trim() : 'Admin';

    if (!supabaseUrl || !supabaseServiceKey) {
      console.error("Missing Supabase environment variables");
      return new Response(
        JSON.stringify({
          success: false,
          error: "Missing Supabase environment variables"
        }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 500
        }
      );
    }

    console.log(`Creating admin user with email: ${cleanEmail}`);

    // Try to get the user first
    console.log(`Checking if user exists with email: ${cleanEmail}`);
    const { data: existingUsers, error: getUserError } = await supabase.auth.admin.listUsers();

    let user;

    if (getUserError) {
      console.error("Error getting users:", getUserError);
      return new Response(
        JSON.stringify({
          success: false,
          error: `Error getting users: ${getUserError.message}`
        }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 500
        }
      );
    } else if (existingUsers) {
      user = existingUsers.users.find(u => u.email === cleanEmail);
    }

    // If user doesn't exist, create one
    if (!user) {
      const { data: userData, error: createError } = await supabase.auth.admin.createUser({
        email: cleanEmail,
        password: cleanPassword,
        email_confirm: true,
        user_metadata: { name: cleanName, role: "admin" }
      });

      if (createError) {
        console.error("Error creating user:", createError);
        return new Response(
          JSON.stringify({
            success: false,
            error: createError.message
          }),
          {
            headers: { ...corsHeaders, "Content-Type": "application/json" },
            status: 500
          }
        );
      }

      user = userData.user;
      console.log("User created successfully");
    } else {
      console.log("User already exists");

      // Update the existing user's password if needed
      const { error: updateError } = await supabase.auth.admin.updateUserById(
        user.id,
        { password: cleanPassword }
      );

      if (updateError) {
        console.error("Error updating user password:", updateError);
      } else {
        console.log("User password updated successfully");
      }
    }

    // Now ensure the user exists in the admin_users table
    if (user) {
      const { data: existingAdminUser } = await supabase
        .from('admin_users')
        .select('*')
        .eq('id', user.id)
        .single();

      if (!existingAdminUser) {
        const { error: insertError } = await supabase
          .from('admin_users')
          .upsert({
            id: user.id,
            email: cleanEmail,
            name: cleanName,
            role: "admin",
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          });

        if (insertError) {
          console.error("Error inserting admin user:", insertError);
          return new Response(
            JSON.stringify({
              success: false,
              error: insertError.message,
              note: "User was created but failed to add to admin_users table"
            }),
            {
              headers: { ...corsHeaders, "Content-Type": "application/json" },
              status: 500
            }
          );
        }

        console.log("Admin user added to admin_users table");
      } else {
        console.log("User already exists in admin_users table");
      }

      return new Response(
        JSON.stringify({
          success: true,
          user: {
            id: user.id,
            email: cleanEmail,
            name: cleanName
          }
        }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 200
        }
      );
    } else {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Failed to create or find user"
        }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 500
        }
      );
    }
  } catch (error) {
    console.error("Unexpected error:", error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message || "Unexpected error occurred",
        details: error.stack || "No additional details"
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 500
      }
    );
  }
});
