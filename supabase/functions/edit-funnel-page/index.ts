import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const { createClient } = await import("https://esm.sh/@supabase/supabase-js@2");
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // Verify caller is admin
    const adminClient = (await import("https://esm.sh/@supabase/supabase-js@2")).createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );
    const { data: roleData } = await adminClient
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .eq("role", "admin")
      .maybeSingle();
    if (!roleData) {
      return new Response(JSON.stringify({ error: "Forbidden: admin only" }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const { instructions, currentContent, tone, exampleUrl, isNewPage } = await req.json();
    if (!instructions || typeof instructions !== "string" || instructions.length > 2000) {
      return new Response(JSON.stringify({ error: "Invalid instructions" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      return new Response(JSON.stringify({ error: "LOVABLE_API_KEY is not configured" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const exampleContext = exampleUrl
      ? `\n\nThe user has provided an example URL for style inspiration: ${exampleUrl}\nTry to match the visual style, color palette, and layout approach from that example site.`
      : "";

    const systemPrompt = isNewPage
      ? `You are a marketing copy expert and landing page designer. The user wants to create a brand new funnel page from scratch. Generate compelling page content based on their description.${exampleContext}

Guidelines:
- Create conversion-focused, professional landing page content
- Match the tone(s): ${tone || "professional"}
- Write a punchy headline, compelling subheadline, and persuasive body copy
- Generate 3-5 relevant features with emoji icons, short titles, and brief descriptions
- Suggest appropriate CTA text and URL
- Choose a hero color that fits the brand/tone (HSL format)
- Set appropriate UTM parameters based on the page purpose`
      : `You are a marketing copy expert. The user has an existing funnel page and wants to edit it. Given the current page content and the user's edit instructions, return the updated page content using the tool provided.${exampleContext}

Guidelines:
- Only change what the user asks to change
- Keep existing content intact unless the user says otherwise
- Match the tone: ${tone || "professional"}
- Keep headlines punchy and conversion-focused
- Features should have emoji icons, short titles, and brief descriptions
- Preserve UTM parameters unless the user wants to change them`;

    const userMessage = isNewPage
      ? `Create a new landing page with these requirements: ${instructions}`
      : `Here is the current page content:\n${JSON.stringify(currentContent, null, 2)}\n\nUser's edit instructions: ${instructions}`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userMessage },
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "update_page",
              description: "Return the updated page content",
              parameters: {
                type: "object",
                properties: {
                  title: { type: "string", description: "Page title" },
                  headline: { type: "string" },
                  subheadline: { type: "string" },
                  body: { type: "string" },
                  cta_text: { type: "string" },
                  cta_url: { type: "string" },
                  hero_color: { type: "string", description: "HSL color string" },
                  features: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        icon: { type: "string" },
                        title: { type: "string" },
                        desc: { type: "string" },
                      },
                      required: ["icon", "title", "desc"],
                      additionalProperties: false,
                    },
                  },
                  utm_source: { type: "string" },
                  utm_medium: { type: "string" },
                  utm_campaign: { type: "string" },
                  utm_content: { type: "string" },
                  utm_term: { type: "string" },
                },
                required: ["title", "headline", "subheadline", "cta_text", "cta_url"],
                additionalProperties: false,
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "update_page" } },
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limit exceeded, please try again later." }), { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: "AI credits exhausted. Please add credits in Settings → Workspace → Usage." }), { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      const t = await response.text();
      console.error("AI gateway error:", response.status, t);
      return new Response(JSON.stringify({ error: "AI edit failed" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const aiData = await response.json();
    const toolCall = aiData.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall?.function?.arguments) {
      return new Response(JSON.stringify({ error: "AI did not return structured output" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const result = JSON.parse(toolCall.function.arguments);
    return new Response(JSON.stringify(result), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("edit-funnel-page error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
