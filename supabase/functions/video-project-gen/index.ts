import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    // Auth check
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const token = authHeader.replace("Bearer ", "");
    const { data: claimsData, error: claimsError } = await supabase.auth.getClaims(token);
    if (claimsError || !claimsData?.claims) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Verify admin role
    const adminClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );
    const userId = claimsData.claims.sub;
    const { data: roleData } = await adminClient
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .eq("role", "admin")
      .maybeSingle();
    if (!roleData) {
      return new Response(JSON.stringify({ error: "Forbidden: admin only" }), {
        status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { prompt, existingProject } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

    const systemPrompt = `You are a professional video production assistant for MyTradingMate trading app.
When given a prompt, generate a complete video project structure.

${existingProject ? `The user has an existing project they want to edit. Here it is:
${JSON.stringify(existingProject)}

Modify this project based on the user's instructions.` : "Create a new project from scratch."}

Always respond by calling the create_video_project tool with the complete project structure.`;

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
          { role: "user", content: prompt },
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "create_video_project",
              description: "Create or update a video project with slides and settings",
              parameters: {
                type: "object",
                properties: {
                  name: { type: "string", description: "Project name" },
                  resolution: { type: "string", enum: ["1920x1080", "1080x1920", "1080x1080"] },
                  colorGrade: { type: "string", enum: ["none", "cinematic", "warm", "cool", "noir", "vintage"] },
                  musicVolume: { type: "number", minimum: 0, maximum: 100 },
                  musicFadeIn: { type: "number", minimum: 0, maximum: 10 },
                  musicFadeOut: { type: "number", minimum: 0, maximum: 10 },
                  voiceoverNotes: { type: "string" },
                  endCard: { type: "boolean" },
                  endCardText: { type: "string" },
                  slides: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        title: { type: "string" },
                        script: { type: "string", description: "Voiceover/caption text" },
                        duration: { type: "number", minimum: 1, maximum: 30 },
                        transition: { type: "string", enum: ["crossfade", "cut", "dissolve", "slide-left", "slide-right", "zoom-in", "fade-black"] },
                        transitionDuration: { type: "number", minimum: 100, maximum: 2000 },
                        notes: { type: "string", description: "Editing instructions, visual effects, camera movements" },
                      },
                      required: ["title", "script", "duration", "transition", "transitionDuration", "notes"],
                    },
                  },
                },
                required: ["name", "resolution", "colorGrade", "musicVolume", "musicFadeIn", "musicFadeOut", "endCard", "slides"],
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "create_video_project" } },
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limited, please try again shortly." }), {
          status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: "AI credits required. Add funds in Settings → Workspace → Usage." }), {
          status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const t = await response.text();
      console.error("AI error:", response.status, t);
      throw new Error("AI gateway error");
    }

    const data = await response.json();
    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall?.function?.arguments) {
      throw new Error("No structured response from AI");
    }

    const project = JSON.parse(toolCall.function.arguments);

    return new Response(JSON.stringify({ project }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("video-project-gen error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
