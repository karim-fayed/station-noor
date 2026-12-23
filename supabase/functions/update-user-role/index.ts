
/// <reference lib="deno.ns" />

declare const Deno: any;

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

serve(async (req: Request) => {
  const corsHeaders = getCorsHeaders(req);
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    // Create a Supabase client with the service role key
    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    // Parse request body
    const { userId, role, requesterId } = await req.json();

    // Clean inputs by removing any spaces
    const cleanUserId = userId ? userId.trim() : '';
    const cleanRole = role ? role.trim() : '';
    const cleanRequesterId = requesterId ? requesterId.trim() : '';

    if (!cleanUserId || !cleanRole) {
      throw new Error("User ID and role are required");
    }

    const ALLOWED_ROLES = ["owner", "admin", "viewer", "user"];
    if (!ALLOWED_ROLES.includes(cleanRole)) {
      throw new Error("Invalid role specified");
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

    // Check if the verified caller is an owner
    const { data: requesterData, error: requesterError } = await supabaseClient
      .from('admin_users')
      .select('id, role')
      .eq('id', callerUser.id)
      .single();

    if (requesterError || !requesterData) {
      throw new Error("Requester profile not found");
    }

    // Only owners can change user roles
    if (requesterData.role !== 'owner') {
      throw new Error("Forbidden: Only owners can change user roles");
    }

    // If the role is being changed to 'owner', check if there are already 2 owners
    if (cleanRole === 'owner') {
      const { data: ownersData, error: ownersError } = await supabaseClient
        .from('admin_users')
        .select('id')
        .eq('role', 'owner');

      if (ownersError) {
        throw new Error(`Error checking existing owners: ${ownersError.message}`);
      }

      // Exclude the target user from the count (in case they're already an owner)
      const currentOwnerCount = ownersData.filter((owner: { id: string }) => owner.id !== cleanUserId).length;
      
      // Allow no more than 2 owners total
      if (currentOwnerCount >= 2) {
        throw new Error("Cannot have more than two owners in the system");
      }
    }

    // Check if the user exists
    const { data: userData, error: userError } = await supabaseClient
      .from('admin_users')
      .select('*')
      .eq('id', cleanUserId)
      .single();

    if (userError) {
      throw new Error(`Error fetching user: ${userError.message}`);
    }

    if (!userData) {
      throw new Error("User not found");
    }

    // Update the user's role
    const { error: updateError } = await supabaseClient
      .from('admin_users')
      .update({
        role: cleanRole,
        updated_at: new Date().toISOString(),
      })
      .eq('id', cleanUserId);

    if (updateError) {
      throw updateError;
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: "User role updated successfully"
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      }
    );
  } catch (error) {
    console.error("Error updating user role:", error);

    return new Response(
      JSON.stringify({
        success: false,
        error: (error as Error).message || "An unknown error occurred"
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 400,
      }
    );
  }
});
