// وظيفة Supabase Edge Function لإضافة مدينة جديدة
// هذه الوظيفة تستخدم مفتاح الخدمة (service role key) الذي يتجاوز سياسات أمان الصفوف

// @ts-ignore: Deno environment
import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
// @ts-ignore: Deno environment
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
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };
};

interface CityData {
  name_ar: string;
  name_en: string;
  latitude: number;
  longitude: number;
  zoom?: number;
}

serve(async (req: Request) => {
  const corsHeaders = getCorsHeaders(req);
  // التعامل مع طلبات CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: corsHeaders
    });
  }

  try {
    // إنشاء عميل Supabase باستخدام مفتاح الخدمة
    const supabaseClient = createClient(
      // @ts-ignore: Deno environment
      Deno.env.get("SUPABASE_URL") ?? "",
      // @ts-ignore: Deno environment
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    // التحقق من طريقة الطلب
    if (req.method !== "POST") {
      return new Response(
        JSON.stringify({ error: "Method not allowed" }),
        {
          status: 405,
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        }
      );
    }

    // استخراج بيانات المدينة من الطلب
    const cityData: CityData = await req.json();

    // التحقق من وجود البيانات المطلوبة
    if (!cityData.name_ar || !cityData.name_en || cityData.latitude === undefined || cityData.longitude === undefined) {
      return new Response(
        JSON.stringify({ error: "Missing required fields" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        }
      );
    }

    // التحقق من صلاحيات المستخدم
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        }
      );
    }

    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabaseClient.auth.getUser(token);

    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: "Unauthorized", details: authError }),
        {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        }
      );
    }

    // التحقق من أن المستخدم مشرف أو مالك
    const { data: adminData, error: adminError } = await supabaseClient
      .from('admin_users')
      .select('role')
      .eq('id', user.id)
      .single();

    if (adminError || !adminData || (adminData.role !== 'admin' && adminData.role !== 'owner')) {
      return new Response(
        JSON.stringify({ error: "Forbidden: Only admins can add cities" }),
        {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        }
      );
    }

    // إضافة المدينة إلى قاعدة البيانات
    const { data, error } = await supabaseClient
      .from('cities')
      .insert({
        name_ar: cityData.name_ar,
        name_en: cityData.name_en,
        latitude: cityData.latitude,
        longitude: cityData.longitude,
        zoom: cityData.zoom || 10,
      })
      .select()
      .single();

    if (error) {
      return new Response(
        JSON.stringify({ error: "Failed to add city" }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        }
      );
    }

    // إرجاع البيانات المضافة
    return new Response(
      JSON.stringify({ success: true, data }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      }
    );

  } catch (error) {
    // التعامل مع الأخطاء غير المتوقعة
    console.error("Error in add-city:", error);
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      }
    );
  }
});
