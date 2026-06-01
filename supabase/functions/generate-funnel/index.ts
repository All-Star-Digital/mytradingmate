import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

// Block private, loopback, link-local and other non-public IP ranges to prevent SSRF.
function isPrivateHostname(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".internal") || host.endsWith(".local")) {
    return true;
  }
  // IPv6 loopback / unique-local / link-local
  if (host === "::1" || host.startsWith("fc") || host.startsWith("fd") || host.startsWith("fe80")) {
    return true;
  }
  // IPv4 ranges
  const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
    if (a === 10) return true; // 10.0.0.0/8
    if (a === 127) return true; // loopback
    if (a === 0) return true; // 0.0.0.0/8
    if (a === 169 && b === 254) return true; // link-local / cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
    if (a === 192 && b === 168) return true; // 192.168.0.0/16
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT 100.64.0.0/10
  }
  return false;
}

function isAllowedUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    // Only public https/http URLs; reject other protocols (file:, gopher:, etc.)
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return false;
    if (isPrivateHostname(parsed.hostname)) return false;
    return true;
  } catch {
    return false;
  }
}

async function fetchUrlContent(url: string): Promise<string> {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; FunnelBot/1.0)" },
      redirect: "manual",
    });
    // Reject redirects so we can't be bounced to an internal address.
    if (res.status >= 300 && res.status < 400) {
      return `[Could not fetch ${url}: redirects are not allowed]`;
    }
    if (!res.ok) return `[Could not fetch ${url}: ${res.status}]`;
    const html = await res.text();
    // Strip scripts/styles, extract text content
    const stripped = html
      .replace(/<script[\s\S]*?<\/script>/gi, "")
      .replace(/<style[\s\S]*?<\/style>/gi, "")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    // Limit to ~4000 chars to avoid token overflow
    return stripped.slice(0, 4000);
  } catch (e) {
    return `[Error fetching ${url}: ${e instanceof Error ? e.message : "unknown"}]`;
  }
}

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
    const adminClient = createClient(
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

    const { instructions, tone, referenceUrls } = await req.json();
    if (!instructions || typeof instructions !== "string" || instructions.length > 2000) {
      return new Response(JSON.stringify({ error: "Invalid instructions" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // Validate and fetch reference URLs (max 3)
    let referenceContent = "";
    if (Array.isArray(referenceUrls) && referenceUrls.length > 0) {
      const validUrls = referenceUrls
        .filter((u: unknown): u is string => typeof u === "string" && isAllowedUrl(u))
        .slice(0, 3);
      
      if (validUrls.length > 0) {
        const contents = await Promise.all(validUrls.map(async (url: string) => {
          const content = await fetchUrlContent(url);
          return `\n--- Reference from ${url} ---\n${content}\n---`;
        }));
        referenceContent = "\n\nThe user provided reference web pages. Use their content, structure, and messaging as inspiration:\n" + contents.join("\n");
      }
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      return new Response(JSON.stringify({ error: "LOVABLE_API_KEY is not configured" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const systemPrompt = `You are a marketing funnel expert. Given the user's instructions, generate a complete landing page funnel. Return ONLY a JSON object using the tool provided. 

Guidelines:
- Create a compelling, conversion-focused landing page
- The slug should be URL-friendly (lowercase, hyphens only)
- Include 3-6 feature cards if the template is "features-grid" or "hero-cta"
- Match the tone: ${tone || "professional"}
- CTA should drive action
- UTM params should match the campaign theme
- If reference pages are provided, draw inspiration from their content, headlines, features, and structure`;

    const userMessage = instructions + referenceContent;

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
              name: "create_funnel",
              description: "Create a complete funnel with landing page content",
              parameters: {
                type: "object",
                properties: {
                  funnel_name: { type: "string", description: "Name for the funnel" },
                  funnel_description: { type: "string", description: "Brief description of the funnel purpose" },
                  pages: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        title: { type: "string" },
                        slug: { type: "string", description: "URL slug (lowercase, hyphens)" },
                        template: { type: "string", enum: ["hero-cta", "features-grid", "minimal"] },
                        headline: { type: "string" },
                        subheadline: { type: "string" },
                        body: { type: "string" },
                        cta_text: { type: "string" },
                        cta_url: { type: "string" },
                        hero_color: { type: "string", description: "HSL color string e.g. hsl(217, 91%, 60%)" },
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
                      },
                      required: ["title", "slug", "template", "headline", "subheadline", "cta_text", "cta_url"],
                      additionalProperties: false,
                    },
                  },
                },
                required: ["funnel_name", "funnel_description", "pages"],
                additionalProperties: false,
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "create_funnel" } },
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
      return new Response(JSON.stringify({ error: "AI generation failed" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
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
    console.error("generate-funnel error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
