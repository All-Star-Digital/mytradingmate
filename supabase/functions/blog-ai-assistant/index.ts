import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: authError } = await userClient.auth.getUser();
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const adminClient = createClient(supabaseUrl, serviceKey);
    const { data: roleData } = await adminClient
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .eq("role", "admin")
      .maybeSingle();

    if (!roleData) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { action, prompt, existingContent, tone } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      return new Response(JSON.stringify({ error: "AI not configured" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const toneInstructions: Record<string, string> = {
      professional: "Use a professional, authoritative tone suitable for business audiences.",
      casual: "Use a friendly, conversational tone that feels approachable.",
      educational: "Use an educational, informative tone that teaches the reader.",
      motivational: "Use an inspiring, motivational tone that energizes the reader.",
      technical: "Use a precise, technical tone with clear explanations.",
    };

    const toneText = toneInstructions[tone] || toneInstructions.professional;

    let systemPrompt = "";
    let userPrompt = "";

    switch (action) {
      case "generate":
        systemPrompt = `You are an expert blog writer for a trading and finance platform called MyTradingMate. ${toneText} Write well-structured blog posts using markdown formatting with headers, bullet points, and emphasis where appropriate. Include engaging introductions and clear conclusions.`;
        userPrompt = prompt;
        break;
      case "improve":
        systemPrompt = `You are an expert blog editor. ${toneText} Improve the given blog content: enhance clarity, fix grammar, improve structure, and make it more engaging. Keep the same core message. Return the improved version in markdown.`;
        userPrompt = `Improve this blog post:\n\n${existingContent}${prompt ? `\n\nAdditional instructions: ${prompt}` : ""}`;
        break;
      case "summarize":
        systemPrompt = `You are a content summarizer. Create a concise summary of the blog post.`;
        userPrompt = `Summarize this blog post:\n\n${existingContent}`;
        break;
      case "expand":
        systemPrompt = `You are an expert blog writer. ${toneText} Expand on the given content with more detail, examples, and insights. Return in markdown.`;
        userPrompt = `Expand on this content:\n\n${existingContent}${prompt ? `\n\nFocus on: ${prompt}` : ""}`;
        break;
      case "title":
        systemPrompt = `You are a headline expert. Generate 5 compelling blog post titles based on the content or topic. Return them as a numbered list.`;
        userPrompt = existingContent || prompt;
        break;
      default:
        systemPrompt = `You are a helpful blog writing assistant. ${toneText}`;
        userPrompt = prompt;
    }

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
          { role: "user", content: userPrompt },
        ],
        stream: true,
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limit exceeded, please try again later." }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: "AI credits exhausted. Add funds in Settings > Workspace > Usage." }), {
          status: 402,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const t = await response.text();
      console.error("AI gateway error:", response.status, t);
      return new Response(JSON.stringify({ error: "AI gateway error" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(response.body, {
      headers: { ...corsHeaders, "Content-Type": "text/event-stream" },
    });
  } catch (e) {
    console.error("blog-ai-assistant error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
