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

    // Verify user is admin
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

    const { action, context, automationId } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      return new Response(JSON.stringify({ error: "AI not configured" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let systemPrompt = "";
    let userPrompt = "";

    if (action === "suggest_tasks") {
      // Fetch current context for smart suggestions
      const [tasksRes, expensesRes, subsRes] = await Promise.all([
        adminClient.from("admin_tasks").select("title, status, category, due_date").order("created_at", { ascending: false }).limit(20),
        adminClient.from("admin_expenses").select("name, next_payment_date, amount").eq("is_recurring", true).limit(20),
        adminClient.from("contact_admin_submissions").select("category, status, created_at").in("status", ["open", "in_progress"]).limit(20),
      ]);

      systemPrompt = `You are an admin task assistant for a SaaS trading app. Analyze the current state and suggest actionable tasks to reduce workload. Focus on: upcoming payments, unanswered support tickets, feature deadlines, and recurring operational needs. Be specific and practical.`;

      userPrompt = `Here is the current admin context:

Open tasks: ${JSON.stringify(tasksRes.data || [])}
Upcoming expenses: ${JSON.stringify(expensesRes.data || [])}
Open support tickets: ${JSON.stringify(subsRes.data || [])}
${context ? `Additional context: ${context}` : ""}

Suggest 3-5 prioritized tasks I should do today/this week. For each, provide a clear title, description, priority (high/medium/low), category, and suggested due date.`;
    } else if (action === "generate_flow") {
      systemPrompt = `You are an admin workflow assistant. Create a detailed task flow (parent task + subtasks) for the given objective. Each task should be actionable and specific.`;
      userPrompt = context || "Create a weekly review checklist for the admin dashboard";
    } else if (action === "suggest_automations") {
      const [tasksRes] = await Promise.all([
        adminClient.from("admin_tasks").select("title, category, is_recurring, recurrence_frequency").limit(50),
      ]);

      systemPrompt = `You are an automation advisor for a SaaS admin. Analyze recurring patterns and suggest automation workflows that could save time. Think about: scheduled checks, automated reports, recurring maintenance, proactive monitoring.`;
      userPrompt = `Current tasks: ${JSON.stringify(tasksRes.data || [])}
${context ? `Additional context: ${context}` : ""}

Suggest 3-5 automation ideas. For each provide: name, description, a prompt that an AI agent could use to execute it, recommended frequency (daily/weekly/monthly), and category.`;
    } else if (action === "customize_email") {
      const { instruction, currentTitle, currentMessage, dayNumber } = context || {};
      systemPrompt = `You are an expert email copywriter for a SaaS trading app called MyTradingMate. You write engaging, concise drip campaign emails that drive trial users to convert. Maintain a friendly, professional tone. Use the user's first name placeholder {{first_name}} where appropriate. Keep emails under 200 words unless asked otherwise.`;
      userPrompt = `Here is an existing trial drip email (Day ${dayNumber || "?"}):

Subject: ${currentTitle || "(none)"}
Body:
${currentMessage || "(none)"}

Instruction from admin: ${instruction || "Improve this email"}

Rewrite the email following the instruction. Return a new subject line and body.`;
    } else if (action === "generate_process") {
      const { instruction, currentTitle, currentContent } = context || {};
      systemPrompt = `You are a technical writer for a SaaS trading app admin team. You create clear, detailed step-by-step process documents (SOPs) with numbered steps, sub-steps, and markdown formatting (## headings, **bold**, numbered lists). Be thorough and practical. Include tips and common pitfalls where relevant.`;
      if (currentContent) {
        userPrompt = `Here is an existing process document:

Title: ${currentTitle || "(none)"}
Content:
${currentContent || "(none)"}

Instruction from admin: ${instruction || "Improve this process"}

Rewrite/enhance the process following the instruction. Return a new title and full content.`;
      } else {
        userPrompt = `Create a detailed step-by-step process document for the following topic:

${instruction || "General admin workflow"}

Return a clear title and comprehensive content with numbered steps, sub-steps, and markdown formatting.`;
      }
    } else if (action === "create_email") {
      const { instruction, tone } = context || {};
      systemPrompt = `You are an expert email designer for My Trading Mate, a SaaS trading journal & portfolio management app. Create beautiful, professional HTML emails with inline CSS styles. Use the brand: primary blue hsl(210, 100%, 50%), dark text hsl(220, 40%, 15%), muted text hsl(220, 10%, 40%), font-family: 'DM Sans', Arial, sans-serif. Include the logo: <img src="https://mytradingmate.lovable.app/icon-192.png" width="48" height="48" alt="My Trading Mate" style="margin-bottom:20px;" />. Use a CTA button styled: background-color: hsl(210, 100%, 50%); color: #ffffff; padding: 12px 24px; border-radius: 4px; text-decoration: none; font-weight: 600; display: inline-block.`;
      userPrompt = `Create an email with the following requirements:
${instruction || "A general marketing email"}
Tone: ${tone || "friendly, warm, casual"}

Return the subject line and full HTML email body.`;
    } else {
      return new Response(JSON.stringify({ error: "Invalid action" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Build tools and tool_choice based on action
    const isEmailAction = action === "customize_email" || action === "create_email";
    const isProcessAction = action === "generate_process";
    const tools = isEmailAction ? [
      {
        type: "function",
        function: {
          name: "return_email",
          description: "Return the rewritten email subject and body",
          parameters: {
            type: "object",
            properties: {
              title: { type: "string", description: "New email subject line" },
              message: { type: "string", description: "New email body text" },
            },
            required: ["title", "message"],
            additionalProperties: false,
          },
        },
      },
    ] : isProcessAction ? [
      {
        type: "function",
        function: {
          name: "return_process",
          description: "Return the generated/rewritten process document",
          parameters: {
            type: "object",
            properties: {
              title: { type: "string", description: "Process document title" },
              content: { type: "string", description: "Full process content with markdown formatting" },
              category: { type: "string", description: "Suggested category" },
              icon: { type: "string", description: "Suggested emoji icon" },
            },
            required: ["title", "content"],
            additionalProperties: false,
          },
        },
      },
    ] : [
      {
        type: "function",
        function: {
          name: "return_tasks",
          description: "Return structured task suggestions or automation ideas",
          parameters: {
            type: "object",
            properties: {
              items: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    title: { type: "string" },
                    description: { type: "string" },
                    priority: { type: "string", enum: ["high", "medium", "low"] },
                    category: { type: "string" },
                    due_date: { type: "string", description: "ISO date string or null" },
                    frequency: { type: "string", description: "For automations: daily/weekly/monthly" },
                    prompt: { type: "string", description: "For automations: the AI prompt to execute" },
                    subtasks: {
                      type: "array",
                      items: {
                        type: "object",
                        properties: {
                          title: { type: "string" },
                          description: { type: "string" },
                        },
                        required: ["title"],
                        additionalProperties: false,
                      },
                    },
                  },
                  required: ["title", "description"],
                  additionalProperties: false,
                },
              },
            },
            required: ["items"],
            additionalProperties: false,
          },
        },
      },
    ];
    const tool_choice = isEmailAction
      ? { type: "function", function: { name: "return_email" } }
      : isProcessAction
      ? { type: "function", function: { name: "return_process" } }
      : { type: "function", function: { name: "return_tasks" } };

    const aiResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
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
        tools,
        tool_choice,
      }),
    });

    if (!aiResponse.ok) {
      if (aiResponse.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limit exceeded, please try again later." }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (aiResponse.status === 402) {
        return new Response(JSON.stringify({ error: "AI credits depleted. Please add funds." }), {
          status: 402,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const errText = await aiResponse.text();
      console.error("AI error:", aiResponse.status, errText);
      return new Response(JSON.stringify({ error: "AI request failed" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const aiData = await aiResponse.json();
    const toolCall = aiData.choices?.[0]?.message?.tool_calls?.[0];

    if (isEmailAction) {
      let email = { title: "", message: "" };
      if (toolCall?.function?.arguments) {
        try { email = JSON.parse(toolCall.function.arguments); } catch { console.error("Failed to parse AI email response"); }
      }
      return new Response(JSON.stringify({ email }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (isProcessAction) {
      let process = { title: "", content: "", category: "General", icon: "📋" };
      if (toolCall?.function?.arguments) {
        try { process = { ...process, ...JSON.parse(toolCall.function.arguments) }; } catch { console.error("Failed to parse AI process response"); }
      }
      return new Response(JSON.stringify({ process }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let items: any[] = [];
    if (toolCall?.function?.arguments) {
      try {
        const parsed = JSON.parse(toolCall.function.arguments);
        items = parsed.items || [];
      } catch { console.error("Failed to parse AI response"); }
    }

    return new Response(JSON.stringify({ items }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("admin-ai-tasks error:", error);
    return new Response(JSON.stringify({ error: "Internal error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
