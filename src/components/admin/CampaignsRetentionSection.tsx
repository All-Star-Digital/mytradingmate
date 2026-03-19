import { useState, useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import {
  Megaphone, ChevronDown, Plus, Pencil, Save, Trash2, X, Lock, Unlock,
  Rocket, CheckCircle2, Circle, Eye, Edit2, ArrowRight, FolderPlus, Folder,
  ToggleLeft, ToggleRight, GripVertical, UserPlus, Clock, Users, Sparkles, Loader2, Mail, UserX, Timer, Globe, Copy, ClipboardCheck, Download, ClipboardList
} from "lucide-react";
import TrialSignupsSection from "./TrialSignupsSection";
import CampaignEmailAIAssistant from "./CampaignEmailAIAssistant";
import InlineEmojiButton from "@/components/admin/InlineEmojiButton";
import EmailLogsSection from "./EmailLogsSection";

import BudgetEmojiPicker from "@/components/budget/BudgetEmojiPicker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { DeleteConfirmDialog, useDeleteConfirm } from "@/components/ui/delete-confirm-dialog";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface CampaignCategory {
  id: string;
  name: string;
  icon: string;
  sort_order: number;
}

interface CampaignStep {
  id: string;
  title: string;
  message: string;
  day_number: number;
  confirmed: boolean;
  icon?: string;
  cta_url?: string;
}

interface FunnelPageOption {
  id: string;
  slug: string;
  title: string;
  template: string;
  is_published: boolean;
}

interface Campaign {
  id: string;
  category_id: string | null;
  name: string;
  description: string;
  status: string;
  locked: boolean;
  is_active: boolean;
  flow_type: string;
  steps: CampaignStep[];
  created_at: string;
  icon: string;
}

const CampaignsRetentionSection = () => {
  const { user } = useAuth();
  const [categories, setCategories] = useState<CampaignCategory[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(true);

  // Category add
  const [addingCategory, setAddingCategory] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [newCatIcon, setNewCatIcon] = useState("📧");
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editCatName, setEditCatName] = useState("");
  const [editCatIcon, setEditCatIcon] = useState("");

  // Campaign add/edit
  const [addingCampaign, setAddingCampaign] = useState(false);
  const [newCampName, setNewCampName] = useState("");
  const [newCampDesc, setNewCampDesc] = useState("");
  const [newCampCatId, setNewCampCatId] = useState<string | null>(null);
  const [newCampType, setNewCampType] = useState("drip");
  const [newCampIcon, setNewCampIcon] = useState("📧");

  // Opened campaign for review
  const [openCampaignId, setOpenCampaignId] = useState<string | null>(null);
  const [reviewStep, setReviewStep] = useState(0);
  const [editingStepIdx, setEditingStepIdx] = useState<number | null>(null);
  const [stepTitle, setStepTitle] = useState("");
  const [stepMessage, setStepMessage] = useState("");
  const [stepDay, setStepDay] = useState(1);
  const [addingStep, setAddingStep] = useState(false);
  const stepMessageRef = useRef<HTMLTextAreaElement>(null);
  const [stepIcon, setStepIcon] = useState("📧");
  const [stepCtaUrl, setStepCtaUrl] = useState("");

  // Funnel pages for CTA picker
  const [funnelPages, setFunnelPages] = useState<FunnelPageOption[]>([]);
  const [emailCtas, setEmailCtas] = useState<{ id: string; name: string; button_url: string; cta_type: string }[]>([]);
  const [surveys, setSurveys] = useState<{ id: string; title: string }[]>([]);

  // Edit campaign meta
  const [editingCampaignId, setEditingCampaignId] = useState<string | null>(null);
  const [editCampName, setEditCampName] = useState("");
  const [editCampDesc, setEditCampDesc] = useState("");
  const [editCampCatId, setEditCampCatId] = useState<string | null>(null);
  const [editCampIcon, setEditCampIcon] = useState("📧");

  const deleteConfirm = useDeleteConfirm();
  const [pendingDeleteFn, setPendingDeleteFn] = useState<(() => void) | null>(null);

  // Email config reference
  const [showEmailConfig, setShowEmailConfig] = useState(false);

  // Filter
  const [filterCatId, setFilterCatId] = useState<string | null>(null);

  // Import from drip flow
  const [showDripImport, setShowDripImport] = useState(false);
  const [dripMessages, setDripMessages] = useState<{ id: string; day_number: number; title: string; message: string }[]>([]);
  const [loadingDrip, setLoadingDrip] = useState(false);
  const [selectedDripIds, setSelectedDripIds] = useState<Set<string>>(new Set());

  // Import from another campaign
  const [showCampaignImport, setShowCampaignImport] = useState(false);
  const [importSourceCampaignId, setImportSourceCampaignId] = useState<string | null>(null);
  const [selectedImportStepIds, setSelectedImportStepIds] = useState<Set<string>>(new Set());

  // AI customization
  const [aiPromptStepId, setAiPromptStepId] = useState<string | null>(null);
  const [aiInstruction, setAiInstruction] = useState("");
  const [lastAiInstruction, setLastAiInstruction] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiPreview, setAiPreview] = useState<{ title: string; message: string } | null>(null);

  // Email send rules
  interface EmailSendRule { id?: string; campaign_id: string; send_time: string; cooldown_hours: number; timezone_mode: string; fixed_timezone: string; send_first_immediately?: boolean; timing_mode?: string; locked?: boolean; }
  const [emailRules, setEmailRules] = useState<Record<string, EmailSendRule>>({});
  const [showEmailRules, setShowEmailRules] = useState<string | null>(null);
  const [selectedRuleCampaign, setSelectedRuleCampaign] = useState("__global__");
  const [cooldownUnit, setCooldownUnit] = useState("hours");
  const [cooldownInputValue, setCooldownInputValue] = useState<string>("");
  const [cooldownInputFocused, setCooldownInputFocused] = useState(false);

  useEffect(() => { fetchAll(); }, []);

  const fetchAll = async () => {
    setLoading(true);
    const [{ data: cats }, { data: camps }, { data: rules }, { data: pages }, { data: ctas }, { data: surveyData }] = await Promise.all([
      supabase.from("admin_campaign_categories").select("*").order("sort_order"),
      supabase.from("admin_campaigns").select("*").order("created_at", { ascending: false }),
      supabase.from("email_send_rules" as any).select("*"),
      supabase.from("funnel_pages").select("id, slug, title, template, is_published").is("deleted_at", null).order("sort_order"),
      supabase.from("admin_email_ctas").select("id, name, button_url, cta_type").order("sort_order"),
      supabase.from("admin_surveys" as any).select("id, title").eq("is_active", true).order("sort_order") as any,
    ]);
    if (cats) setCategories(cats as any);
    if (camps) setCampaigns((camps as any).map((c: any) => ({ ...c, steps: Array.isArray(c.steps) ? c.steps : [] })));
    if (rules) {
      const map: Record<string, any> = {};
      (rules as any[]).forEach((r: any) => { map[r.campaign_id] = r; });
      setEmailRules(map);
    }
    if (pages) setFunnelPages(pages as any);
    if (ctas) setEmailCtas(ctas as any);
    if (surveyData) setSurveys(surveyData as any);
    setLoading(false);
  };

  const saveEmailRule = async (campaignId: string, rule: Partial<EmailSendRule>) => {
    if (!user) return;
    const existing = emailRules[campaignId];
    const data = {
      campaign_id: campaignId,
      send_time: rule.send_time || '09:00',
      cooldown_hours: rule.cooldown_hours ?? 24,
      timezone_mode: rule.timezone_mode || 'recipient',
      fixed_timezone: rule.fixed_timezone || 'UTC',
      send_first_immediately: rule.send_first_immediately !== false,
      timing_mode: (rule as any).timing_mode || 'cooldown',
      locked: (rule as any).locked || false,
      created_by: user.id,
    };
    if (existing?.id) {
      await supabase.from("email_send_rules" as any).update(data as any).eq("id", existing.id);
    } else {
      const { data: inserted } = await supabase.from("email_send_rules" as any).insert(data as any).select("*").single();
      if (inserted) (data as any).id = (inserted as any).id;
    }
    setEmailRules(prev => ({ ...prev, [campaignId]: { ...data, id: existing?.id || (data as any).id } as any }));
    toast.success("Email rules saved ✅");
  };

  // ── Category CRUD ──
  const addCategory = async () => {
    if (!newCatName.trim() || !user) return;
    const { data } = await supabase.from("admin_campaign_categories").insert({
      name: newCatName.trim(), icon: newCatIcon, sort_order: categories.length, created_by: user.id
    } as any).select("*").single();
    if (data) { setCategories(prev => [...prev, data as any]); setNewCatName(""); setNewCatIcon("📧"); setAddingCategory(false); toast.success("Category added"); }
  };

  const saveEditCategory = async () => {
    if (!editingCatId || !editCatName.trim()) return;
    await supabase.from("admin_campaign_categories").update({ name: editCatName.trim(), icon: editCatIcon } as any).eq("id", editingCatId);
    setCategories(prev => prev.map(c => c.id === editingCatId ? { ...c, name: editCatName.trim(), icon: editCatIcon } : c));
    setEditingCatId(null); toast.success("Category updated");
  };

  const deleteCategory = async (id: string) => {
    await supabase.from("admin_campaign_categories").delete().eq("id", id);
    setCategories(prev => prev.filter(c => c.id !== id));
    setCampaigns(prev => prev.map(c => c.category_id === id ? { ...c, category_id: null } : c));
    if (filterCatId === id) setFilterCatId(null);
    toast.success("Category removed");
  };

  // ── Campaign CRUD ──
  const addCampaign = async () => {
    if (!newCampName.trim() || !user) return;
    const { data } = await supabase.from("admin_campaigns").insert({
      name: newCampName.trim(), description: newCampDesc.trim(), category_id: newCampCatId, flow_type: newCampType, created_by: user.id, steps: [], icon: newCampIcon
    } as any).select("*").single();
    if (data) { setCampaigns(prev => [{ ...(data as any), steps: [] }, ...prev]); setOpenCampaignId((data as any).id); setNewCampName(""); setNewCampDesc(""); setNewCampCatId(null); setNewCampIcon("📧"); setAddingCampaign(false); toast.success("Campaign created — add your first step below"); }
  };

  const saveEditCampaign = async () => {
    if (!editingCampaignId) return;
    await supabase.from("admin_campaigns").update({ name: editCampName.trim(), description: editCampDesc.trim(), category_id: editCampCatId, icon: editCampIcon } as any).eq("id", editingCampaignId);
    setCampaigns(prev => prev.map(c => c.id === editingCampaignId ? { ...c, name: editCampName.trim(), description: editCampDesc.trim(), category_id: editCampCatId, icon: editCampIcon } : c));
    setEditingCampaignId(null); toast.success("Campaign updated");
  };

  const deleteCampaign = async (id: string) => {
    await supabase.from("admin_campaigns").delete().eq("id", id);
    setCampaigns(prev => prev.filter(c => c.id !== id));
    if (openCampaignId === id) setOpenCampaignId(null);
    toast.success("Campaign removed");
  };

  const toggleCampaignLock = async (c: Campaign) => {
    const newLocked = !c.locked;
    await supabase.from("admin_campaigns").update({ locked: newLocked } as any).eq("id", c.id);
    setCampaigns(prev => prev.map(camp => camp.id === c.id ? { ...camp, locked: newLocked } : camp));
    toast.success(newLocked ? "Campaign locked 🔒" : "Campaign unlocked 🔓");
  };

  const toggleCampaignActive = async (c: Campaign) => {
    if (c.locked) return;
    const newActive = !c.is_active;
    const newStatus = newActive ? "active" : "draft";
    await supabase.from("admin_campaigns").update({ is_active: newActive, status: newStatus } as any).eq("id", c.id);
    setCampaigns(prev => prev.map(camp => camp.id === c.id ? { ...camp, is_active: newActive, status: newStatus } : camp));
    toast.success(newActive ? "Campaign activated" : "Campaign deactivated");
  };

  // ── Steps ──
  const openCampaign = campaigns.find(c => c.id === openCampaignId);

  const updateSteps = async (campaignId: string, steps: CampaignStep[]) => {
    await supabase.from("admin_campaigns").update({ steps: steps as any } as any).eq("id", campaignId);
    setCampaigns(prev => prev.map(c => c.id === campaignId ? { ...c, steps } : c));
  };

  const fetchDripMessages = async () => {
    setLoadingDrip(true);
    const { data } = await supabase.from("drip_messages" as any).select("id, day_number, title, message").order("day_number");
    if (data) setDripMessages(data as any);
    setLoadingDrip(false);
  };

  const importDripToSteps = async (campaignId: string) => {
    const camp = campaigns.find(c => c.id === campaignId);
    if (!camp) return;
    const toImport = dripMessages.filter(d => selectedDripIds.has(d.id));
    if (toImport.length === 0) { toast.error("Select at least one email to import"); return; }
    const newSteps: CampaignStep[] = toImport.map(d => ({
      id: crypto.randomUUID(),
      title: d.title,
      message: d.message,
      day_number: d.day_number,
      confirmed: false,
      icon: "📧",
    }));
    const merged = [...camp.steps, ...newSteps].sort((a, b) => a.day_number - b.day_number);
    await updateSteps(campaignId, merged);
    toast.success(`Imported ${toImport.length} email(s) into campaign ✅`);
    setShowDripImport(false);
    setSelectedDripIds(new Set());
  };

  const importFromCampaign = async (targetCampaignId: string) => {
    const target = campaigns.find(c => c.id === targetCampaignId);
    const source = campaigns.find(c => c.id === importSourceCampaignId);
    if (!target || !source) return;
    const toImport = source.steps.filter(s => selectedImportStepIds.has(s.id));
    if (toImport.length === 0) { toast.error("Select at least one email to import"); return; }
    const newSteps: CampaignStep[] = toImport.map(s => ({
      id: crypto.randomUUID(),
      title: s.title,
      message: s.message,
      day_number: s.day_number,
      confirmed: false,
      icon: s.icon || "📧",
      cta_url: s.cta_url,
    }));
    const merged = [...target.steps, ...newSteps].sort((a, b) => a.day_number - b.day_number);
    await updateSteps(targetCampaignId, merged);
    toast.success(`Imported ${toImport.length} email(s) from "${source.name}" ✅`);
    setShowCampaignImport(false);
    setImportSourceCampaignId(null);
    setSelectedImportStepIds(new Set());
  };

  const insertAtCursor = (text: string) => {
    const ta = stepMessageRef.current;
    if (ta) {
      const start = ta.selectionStart ?? ta.value.length;
      const end = ta.selectionEnd ?? start;
      const before = ta.value.substring(0, start);
      const after = ta.value.substring(end);
      const newValue = before + text + after;
      setStepMessage(newValue);
      requestAnimationFrame(() => {
        ta.focus();
        const pos = start + text.length;
        ta.setSelectionRange(pos, pos);
      });
    } else {
      setStepMessage(prev => prev + text);
    }
  };

  const insertSurveyIntoBody = async (surveyId: string, surveyTitle: string) => {
    const { data: qs } = await (supabase.from("admin_survey_questions" as any).select("*").eq("survey_id", surveyId).order("sort_order") as any);
    const questions: any[] = (qs || []).map((q: any) => ({ ...q, options: Array.isArray(q.options) ? q.options : [] }));
    const surveyUrl = `${window.location.origin}/survey/${surveyId}`;

    if (!questions.length) {
      const insertText = `\n\n📋 ${surveyTitle}\n👉 Take the survey: ${surveyUrl}\n`;
      insertAtCursor(insertText);
      toast.success(`Survey inserted (no questions found, link added)`);
      return;
    }

    let body = `\n\n━━━━━━━━━━━━━━━━━━━━\n📋 ${surveyTitle}\n━━━━━━━━━━━━━━━━━━━━\n`;

    questions.forEach((q, i) => {
      body += `\n${i + 1}. ${q.question}${q.required ? " *" : ""}\n`;

      if (q.question_type === "single_choice" || q.question_type === "multiple_choice") {
        q.options.forEach((opt: string) => {
          const link = `${surveyUrl}?q=${q.id}&a=${encodeURIComponent(opt)}`;
          body += `   ▸ ${opt}  →  ${link}\n`;
        });
        if (q.question_type === "multiple_choice") body += `   (select all that apply)\n`;
      } else if (q.question_type === "yes_no") {
        ["Yes", "No"].forEach(v => {
          const link = `${surveyUrl}?q=${q.id}&a=${encodeURIComponent(v)}`;
          body += `   ▸ ${v}  →  ${link}\n`;
        });
      } else if (q.question_type === "rating") {
        [1, 2, 3, 4, 5].forEach(n => {
          const link = `${surveyUrl}?q=${q.id}&a=${n}`;
          body += `   ${n}⭐  →  ${link}\n`;
        });
      } else if (q.question_type === "text") {
        body += `   ✏️ Click to answer: ${surveyUrl}#q-${q.id}\n`;
      }
    });

    body += `\n━━━━━━━━━━━━━━━━━━━━\n`;
    insertAtCursor(body);
    toast.success(`Survey "${surveyTitle}" with ${questions.length} question(s) inserted`);
  };

  const addStep = async () => {
    if (!openCampaign || !stepTitle.trim()) return;
    const newStep: CampaignStep = { id: crypto.randomUUID(), title: stepTitle.trim(), message: stepMessage.trim(), day_number: stepDay, confirmed: false, icon: stepIcon, cta_url: stepCtaUrl.trim() || undefined };
    const newSteps = [...openCampaign.steps, newStep].sort((a, b) => a.day_number - b.day_number);
    await updateSteps(openCampaign.id, newSteps);
    setStepTitle(""); setStepMessage(""); setStepDay(Math.max(...newSteps.map(s => s.day_number), 0) + 1); setStepIcon("📧"); setStepCtaUrl(""); setAddingStep(false);
    toast.success("Step added");
  };

  const saveStepEdit = async (idx: number) => {
    if (!openCampaign) return;
    const newSteps = [...openCampaign.steps];
    newSteps[idx] = { ...newSteps[idx], title: stepTitle.trim(), message: stepMessage.trim(), day_number: stepDay, icon: stepIcon, cta_url: stepCtaUrl.trim() || undefined };
    newSteps.sort((a, b) => a.day_number - b.day_number);
    await updateSteps(openCampaign.id, newSteps);
    setEditingStepIdx(null); setStepCtaUrl(""); toast.success("Step updated");
  };

  const deleteStep = async (idx: number) => {
    if (!openCampaign) return;
    const newSteps = openCampaign.steps.filter((_, i) => i !== idx);
    await updateSteps(openCampaign.id, newSteps);
    toast.success("Step removed");
  };

  const confirmStep = async (idx: number) => {
    if (!openCampaign) return;
    const newSteps = [...openCampaign.steps];
    newSteps[idx] = { ...newSteps[idx], confirmed: true };
    await updateSteps(openCampaign.id, newSteps);
  };

  const allStepsConfirmed = openCampaign && openCampaign.steps.length > 0 && openCampaign.steps.every(s => s.confirmed);

  const launchCampaign = async () => {
    if (!openCampaign) return;
    await supabase.from("admin_campaigns").update({ is_active: true, status: "active", locked: true } as any).eq("id", openCampaign.id);
    setCampaigns(prev => prev.map(c => c.id === openCampaign.id ? { ...c, is_active: true, status: "active", locked: true } : c));
    toast.success("🚀 Campaign launched and locked!", { description: `${openCampaign.steps.length} steps activated.`, duration: 5000 });
    setOpenCampaignId(null);
  };

  // ── Filtered campaigns ──
  const filteredCampaigns = filterCatId ? campaigns.filter(c => c.category_id === filterCatId) : campaigns;
  const uncategorized = campaigns.filter(c => !c.category_id);
  const getCatName = (id: string | null) => categories.find(c => c.id === id)?.name || "Uncategorized";
  const getCatIcon = (id: string | null) => categories.find(c => c.id === id)?.icon || "📁";

  // ── AI Email Customization for campaign steps ──
  const handleAiCustomizeStep = async (campaign: Campaign, stepIdx: number) => {
    const step = campaign.steps[stepIdx];
    if (!aiInstruction.trim()) { toast.error("Enter an instruction for AI"); return; }
    setAiLoading(true);
    setAiPreview(null);
    try {
      const { data, error } = await supabase.functions.invoke("admin-ai-tasks", {
        body: {
          action: "customize_email",
          context: {
            instruction: aiInstruction.trim(),
            currentTitle: step.title,
            currentMessage: step.message,
            dayNumber: step.day_number,
          },
        },
      });
      if (error) throw error;
      if (data?.email?.title && data?.email?.message) {
        setAiPreview(data.email);
        toast.success("AI suggestion ready — review below");
      } else {
        toast.error("AI returned empty response");
      }
    } catch (e: any) {
      if (e?.status === 429) toast.error("Rate limit exceeded, try again shortly");
      else if (e?.status === 402) toast.error("AI credits depleted");
      else toast.error("AI customization failed");
    }
    setAiLoading(false);
  };

  const applyAiStepSuggestion = async (campaign: Campaign, stepIdx: number) => {
    if (!aiPreview) return;
    const newSteps = [...campaign.steps];
    newSteps[stepIdx] = { ...newSteps[stepIdx], title: aiPreview.title, message: aiPreview.message };
    await updateSteps(campaign.id, newSteps);
    setAiPreview(null);
    setAiPromptStepId(null);
    setLastAiInstruction(aiInstruction);
    setAiInstruction("");
    toast.success("AI changes applied ✅");
  };

  const statusBadge = (status: string) => {
    switch (status) {
      case "active": return "bg-profit/10 text-profit";
      case "paused": return "bg-yellow-500/10 text-yellow-500";
      default: return "bg-muted text-muted-foreground";
    }
  };

  return (
    <div className="bg-card border border-border rounded-xl overflow-hidden">
      <button onClick={() => setExpanded(!expanded)} className="w-full p-4 border-b border-border flex items-center justify-between hover:bg-muted/30 transition-colors">
        <h2 className="font-semibold text-foreground flex items-center gap-2">
          <Megaphone className="w-5 h-5 text-primary" />
          Campaigns & Retention
          <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-bold">{campaigns.length}</span>
        </h2>
        <ChevronDown className={cn("w-5 h-5 text-muted-foreground transition-transform", expanded && "rotate-180")} />
      </button>

      {expanded && !loading && (
        <div className="p-4 space-y-4">
          {/* ── Email Sender Configuration Reference ── */}
          <div className="border border-border rounded-lg bg-muted/30 p-3">
            <button
              onClick={() => setShowEmailConfig(!showEmailConfig)}
              className="w-full flex items-center justify-between text-sm font-medium text-foreground"
            >
              <span className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-primary" />
                Email Sender Addresses
              </span>
              <ChevronDown className={cn("w-4 h-4 text-muted-foreground transition-transform", showEmailConfig && "rotate-180")} />
            </button>
            {showEmailConfig && (
              <div className="mt-3 space-y-2">
                <p className="text-xs text-muted-foreground">These are the verified sender addresses used across the platform (domain: <span className="font-mono text-foreground">mytradingmate.app</span>):</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {[
                    { type: "hello", address: "hello@mytradingmate.app", usage: "Trial drips, follow-ups, welcome emails" },
                    { type: "alerts", address: "alerts@mytradingmate.app", usage: "Trade, goal & streak reminders" },
                    { type: "support", address: "support@mytradingmate.app", usage: "Admin replies to contact submissions" },
                    { type: "info", address: "info@mytradingmate.app", usage: "Auth emails & default fallback" },
                  ].map(s => (
                    <div key={s.type} className="bg-card border border-border rounded-md px-3 py-2">
                      <p className="text-xs font-semibold text-foreground font-mono">{s.address}</p>
                      <p className="text-[11px] text-muted-foreground mt-0.5">{s.usage}</p>
                      <span className="inline-block mt-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-primary/10 text-primary">sender_type: "{s.type}"</span>
                    </div>
                  ))}
                </div>
                <p className="text-[11px] text-muted-foreground">⚠️ All addresses must be verified in Resend under the <span className="font-mono">mytradingmate.app</span> domain for emails to send successfully.</p>
              </div>
            )}
          </div>

          {/* ── Email Send Rules ── */}
          <div className="border border-border rounded-lg bg-muted/30">
            <button
              onClick={() => setShowEmailRules(showEmailRules === "__global__" ? null : "__global__")}
              className="w-full p-3 flex items-center justify-between text-sm font-medium text-foreground"
            >
              <span className="flex items-center gap-2">
                <Timer className="w-4 h-4 text-primary" />
                Email Send Rules
                {Object.keys(emailRules).length > 0 && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-profit/10 text-profit font-bold">{Object.keys(emailRules).length} rule{Object.keys(emailRules).length !== 1 ? 's' : ''}</span>
                )}
              </span>
              <ChevronDown className={cn("w-4 h-4 text-muted-foreground transition-transform", showEmailRules === "__global__" && "rotate-180")} />
            </button>
            {showEmailRules === "__global__" && (
              <div className="px-3 pb-3 space-y-4 animate-fade-in">
                <p className="text-[11px] text-muted-foreground">Configure email timing, cooldown, and first-email rules per campaign or globally.</p>

                {/* Campaign selector */}
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block flex items-center gap-1.5">
                    <Megaphone className="w-3 h-3" /> Apply rules to
                  </label>
                  <select
                    value={selectedRuleCampaign}
                    onChange={e => setSelectedRuleCampaign(e.target.value)}
                    className="w-full h-9 text-xs rounded-md border border-input bg-background px-2 text-foreground"
                  >
                    <option value="__global__">🌐 Global (all campaigns)</option>
                    <optgroup label="Built-in sequences">
                      <option value="__trial_drip__">🚀 Trial Drip Sequence</option>
                      <option value="__newsletter__">📬 Mailing List / Newsletter</option>
                    </optgroup>
                    {campaigns.length > 0 && (
                      <optgroup label="Custom campaigns">
                        {campaigns.map(c => (
                          <option key={c.id} value={c.id}>{c.icon} {c.name}</option>
                        ))}
                      </optgroup>
                    )}
                  </select>
                  {selectedRuleCampaign !== "__global__" && emailRules[selectedRuleCampaign] && (
                    <p className="text-[10px] text-profit mt-1">✓ This campaign has its own rules configured</p>
                  )}
                </div>

                {(() => {
                  const ruleKey = selectedRuleCampaign;
                  const rule = emailRules[ruleKey] || { send_time: '09:00', cooldown_hours: 24, timezone_mode: 'recipient', fixed_timezone: 'UTC', send_first_immediately: true, timing_mode: 'cooldown', locked: false };
                  const isLocked = !!(rule as any).locked;
                  return (
                    <div className="space-y-3">
                      {isLocked && (
                        <div className="flex items-center gap-2 p-2 rounded-md bg-muted border border-border">
                          <Lock className="w-3.5 h-3.5 text-muted-foreground" />
                          <p className="text-[11px] text-muted-foreground">This rule is locked. Unlock to make changes.</p>
                        </div>
                      )}
                      {/* First email immediately rule */}
                      <div className="flex items-start gap-3 p-2.5 rounded-md border border-border bg-background">
                        <button
                          type="button"
                          disabled={isLocked}
                          onClick={() => setEmailRules(prev => ({ ...prev, [ruleKey]: { ...rule, campaign_id: ruleKey, ...prev[ruleKey], send_first_immediately: !(rule as any).send_first_immediately } }))}
                          className="mt-0.5 shrink-0 disabled:opacity-50"
                        >
                          {(rule as any).send_first_immediately !== false ? (
                            <ToggleRight className="w-5 h-5 text-profit" />
                          ) : (
                            <ToggleLeft className="w-5 h-5 text-muted-foreground" />
                          )}
                        </button>
                        <div>
                          <p className="text-xs font-medium text-foreground">Send first email immediately</p>
                          <p className="text-[10px] text-muted-foreground">When a user subscribes, upgrades, or starts a trial, send the Day 1 welcome email right away instead of waiting for the scheduled time.</p>
                        </div>
                      </div>

                      {/* Timing mode selector */}
                      <div>
                        <label className="text-xs text-muted-foreground mb-1.5 block">Email timing method</label>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={isLocked}
                            onClick={() => setEmailRules(prev => ({ ...prev, [ruleKey]: { ...rule, campaign_id: ruleKey, ...prev[ruleKey], timing_mode: 'cooldown' } as any }))}
                            className={cn("flex-1 p-2.5 rounded-md border text-xs font-medium transition-colors disabled:opacity-50", (rule as any).timing_mode !== 'set_time' ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:text-foreground")}
                          >
                            <Timer className="w-3.5 h-3.5 mx-auto mb-1" />
                            Cooldown
                          </button>
                          <button
                            type="button"
                            disabled={isLocked}
                            onClick={() => setEmailRules(prev => ({ ...prev, [ruleKey]: { ...rule, campaign_id: ruleKey, ...prev[ruleKey], timing_mode: 'set_time' } as any }))}
                            className={cn("flex-1 p-2.5 rounded-md border text-xs font-medium transition-colors disabled:opacity-50", (rule as any).timing_mode === 'set_time' ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:text-foreground")}
                          >
                            <Clock className="w-3.5 h-3.5 mx-auto mb-1" />
                            Set Time
                          </button>
                        </div>
                      </div>

                      {(rule as any).timing_mode === 'set_time' ? (
                        <div>
                          <label className="text-xs text-muted-foreground mb-1 block flex items-center gap-1.5">
                            <Clock className="w-3 h-3" /> Send emails at
                          </label>
                          <input
                            type="time"
                            disabled={isLocked}
                            value={rule.send_time}
                            onChange={e => setEmailRules(prev => ({ ...prev, [ruleKey]: { ...rule, campaign_id: ruleKey, ...prev[ruleKey], send_time: e.target.value } }))}
                            className="w-full h-9 px-3 text-sm bg-background border border-input rounded-md text-foreground disabled:opacity-50"
                          />
                          <p className="text-[10px] text-muted-foreground mt-1">All emails will be scheduled for this specific time each day.</p>
                        </div>
                      ) : (
                        <div>
                          <label className="text-xs text-muted-foreground mb-1 block flex items-center gap-1.5">
                            <Timer className="w-3 h-3" /> Cooldown (minimum gap between emails)
                          </label>
                          {(() => {
                            const hours = rule.cooldown_hours;
                            const units = [
                              { label: 'Minutes', value: 'minutes', factor: 1/60 },
                              { label: 'Hours', value: 'hours', factor: 1 },
                              { label: 'Days', value: 'days', factor: 24 },
                              { label: 'Weeks', value: 'weeks', factor: 168 },
                            ];
                            const currentFactor = units.find(u => u.value === cooldownUnit)?.factor || 1;
                            const displayValue = Math.round((hours / currentFactor) * 100) / 100;

                            const shownValue = cooldownInputFocused ? cooldownInputValue : String(displayValue);
                            const commitValue = (val: string) => {
                              const parsed = parseFloat(val);
                              if (!isNaN(parsed) && parsed > 0) {
                                const newHours = Math.max(1, Math.round(parsed * currentFactor));
                                setEmailRules(prev => ({ ...prev, [ruleKey]: { ...rule, campaign_id: ruleKey, ...prev[ruleKey], cooldown_hours: newHours } }));
                              }
                            };
                            return (
                              <>
                                <div className="flex gap-2">
                                  <input
                                    type="number"
                                    disabled={isLocked}
                                    min={1}
                                    step={cooldownUnit === 'minutes' ? 15 : 1}
                                    value={shownValue}
                                    onFocus={() => {
                                      setCooldownInputFocused(true);
                                      setCooldownInputValue(String(displayValue));
                                    }}
                                    onChange={e => {
                                      setCooldownInputValue(e.target.value);
                                    }}
                                    onBlur={() => {
                                      commitValue(cooldownInputValue);
                                      setCooldownInputFocused(false);
                                    }}
                                    onKeyDown={e => {
                                      if (e.key === 'Enter') {
                                        commitValue(cooldownInputValue);
                                        setCooldownInputFocused(false);
                                        (e.target as HTMLInputElement).blur();
                                      }
                                    }}
                                    className="flex-1 h-9 px-3 text-sm bg-background border border-input rounded-md text-foreground font-mono disabled:opacity-50"
                                  />
                                  <select
                                    disabled={isLocked}
                                    value={cooldownUnit}
                                    onChange={e => {
                                      setCooldownUnit(e.target.value);
                                      setCooldownInputFocused(false);
                                    }}
                                    className="w-28 h-9 px-2 text-sm bg-background border border-input rounded-md text-foreground disabled:opacity-50"
                                  >
                                    {units.map(u => (
                                      <option key={u.value} value={u.value}>{u.label}</option>
                                    ))}
                                  </select>
                                </div>
                                <p className="text-[10px] text-muted-foreground mt-1">
                                  = {rule.cooldown_hours} hour{rule.cooldown_hours !== 1 ? 's' : ''} ({Math.round(rule.cooldown_hours / 24 * 10) / 10} day{Math.round(rule.cooldown_hours / 24 * 10) / 10 !== 1 ? 's' : ''})
                                </p>
                              </>
                            );
                          })()}
                        </div>
                      )}
                      <div>
                        <label className="text-xs text-muted-foreground mb-1 block flex items-center gap-1.5">
                          <Globe className="w-3 h-3" /> Timezone
                        </label>
                        <div className="flex gap-2 flex-wrap">
                          <select
                            disabled={isLocked}
                            value={rule.timezone_mode}
                            onChange={e => setEmailRules(prev => ({ ...prev, [ruleKey]: { ...rule, campaign_id: ruleKey, ...prev[ruleKey], timezone_mode: e.target.value } }))}
                            className="h-9 text-xs rounded-md border border-input bg-background px-2 text-foreground disabled:opacity-50"
                          >
                            <option value="recipient">Recipient's timezone</option>
                            <option value="fixed">Fixed timezone</option>
                          </select>
                          {rule.timezone_mode === 'fixed' && (
                            <select
                              disabled={isLocked}
                              value={rule.fixed_timezone}
                              onChange={e => setEmailRules(prev => ({ ...prev, [ruleKey]: { ...rule, campaign_id: ruleKey, ...prev[ruleKey], fixed_timezone: e.target.value } }))}
                              className="h-9 text-xs rounded-md border border-input bg-background px-2 text-foreground disabled:opacity-50"
                            >
                              {['UTC', 'America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles', 'Europe/London', 'Europe/Paris', 'Europe/Berlin', 'Asia/Tokyo', 'Asia/Shanghai', 'Asia/Kolkata', 'Australia/Sydney', 'Australia/Melbourne', 'Pacific/Auckland'].map(tz => (
                                <option key={tz} value={tz}>{tz.replace('_', ' ')}</option>
                              ))}
                            </select>
                          )}
                        </div>
                        {rule.timezone_mode === 'recipient' && (
                          <p className="text-[10px] text-muted-foreground mt-1">Emails will be sent at {rule.send_time} in the recipient's local timezone (stored in their profile).</p>
                        )}
                      </div>
                      <div className="flex gap-2 flex-wrap">
                        {!isLocked && (
                          <Button
                            size="sm"
                            onClick={() => saveEmailRule(ruleKey, { ...emailRules[ruleKey] || rule, send_first_immediately: (rule as any).send_first_immediately, timing_mode: (rule as any).timing_mode, locked: (rule as any).locked } as any)}
                            className="gap-1.5 h-8 text-xs"
                          >
                            <Save className="w-3.5 h-3.5" /> Save Rules
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={async () => {
                            const newLocked = !isLocked;
                            setEmailRules(prev => ({ ...prev, [ruleKey]: { ...rule, campaign_id: ruleKey, ...prev[ruleKey], locked: newLocked } as any }));
                            if (emailRules[ruleKey]?.id) {
                              await supabase.from("email_send_rules" as any).update({ locked: newLocked } as any).eq("id", emailRules[ruleKey].id);
                              toast.success(newLocked ? "Rule locked 🔒" : "Rule unlocked 🔓");
                            }
                          }}
                          className="gap-1.5 h-8 text-xs"
                        >
                          {isLocked ? <><Lock className="w-3.5 h-3.5" /> Unlock</> : <><Unlock className="w-3.5 h-3.5" /> Lock</>}
                        </Button>
                        {ruleKey !== "__global__" && emailRules[ruleKey] && !isLocked && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={async () => {
                              if (emailRules[ruleKey]?.id) {
                                await supabase.from("email_send_rules" as any).delete().eq("id", emailRules[ruleKey].id);
                              }
                              setEmailRules(prev => { const next = { ...prev }; delete next[ruleKey]; return next; });
                              toast.success("Campaign rule removed, will use global rules");
                            }}
                            className="gap-1.5 h-8 text-xs text-destructive"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Remove Override
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })()}

                {/* Summary of all configured rules */}
                {Object.keys(emailRules).length > 0 && (
                  <div className="border-t border-border pt-3 mt-2">
                    <p className="text-[11px] font-medium text-muted-foreground mb-2">Configured Rules</p>
                    <div className="space-y-1.5">
                      {Object.entries(emailRules).map(([key, r]) => {
                        const campName = key === "__global__" ? "🌐 Global" : key === "__trial_drip__" ? "🚀 Trial Drip" : key === "__newsletter__" ? "📬 Newsletter" : (() => { const c = campaigns.find(c => c.id === key); return c ? `${c.icon} ${c.name}` : key; })();
                        return (
                          <button
                            key={key}
                            onClick={() => setSelectedRuleCampaign(key)}
                            className={cn("w-full text-left flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md text-[11px] border transition-colors", selectedRuleCampaign === key ? "border-primary bg-primary/5" : "border-transparent hover:bg-muted")}
                          >
                            <span className="flex items-center gap-2 truncate">
                              <span className="truncate font-medium text-foreground">{campName}</span>
                              {(r as any).locked && <Lock className="w-3 h-3 text-muted-foreground shrink-0" />}
                            </span>
                            <span className="text-muted-foreground shrink-0">
                              {(r as any).timing_mode === 'set_time' ? `at ${r.send_time}` : `${r.cooldown_hours}h cooldown`}
                              {(r as any).send_first_immediately !== false && ' · Day 1 instant'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* ── Categories bar ── */}
          <div className="flex items-center gap-2 flex-wrap">
            <button onClick={() => setFilterCatId(null)} className={cn("px-3 py-1.5 rounded-full text-xs font-medium border transition-colors", !filterCatId ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:text-foreground")}>
              All ({campaigns.length})
            </button>
            {categories.map(cat => {
              const count = campaigns.filter(c => c.category_id === cat.id).length;
              return (
                <div key={cat.id} className="flex items-center gap-0.5">
                  <button onClick={() => setFilterCatId(cat.id)} className={cn("px-3 py-1.5 rounded-full text-xs font-medium border transition-colors", filterCatId === cat.id ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:text-foreground")}>
                    {cat.icon} {cat.name} ({count})
                  </button>
                  {/* Edit / delete category */}
                  {editingCatId === cat.id ? (
                    <div className="flex items-center gap-1 ml-1">
                      <BudgetEmojiPicker value={editCatIcon} onChange={setEditCatIcon} className="w-10 h-7 text-sm" />
                      <Input value={editCatName} onChange={e => setEditCatName(e.target.value)} className="w-24 h-7 text-xs" />
                      <Button size="icon" variant="ghost" className="h-6 w-6" onClick={saveEditCategory}><Save className="w-3 h-3" /></Button>
                      <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => setEditingCatId(null)}><X className="w-3 h-3" /></Button>
                    </div>
                  ) : (
                    <div className="flex gap-0.5 ml-0.5">
                      <button onClick={() => { setEditingCatId(cat.id); setEditCatName(cat.name); setEditCatIcon(cat.icon); }} className="text-muted-foreground hover:text-foreground"><Pencil className="w-3 h-3" /></button>
                      <button onClick={() => { setPendingDeleteFn(() => () => deleteCategory(cat.id)); deleteConfirm.requestDelete(cat.id); }} className="text-muted-foreground hover:text-destructive"><Trash2 className="w-3 h-3" /></button>
                    </div>
                  )}
                </div>
              );
            })}
            {/* Add category */}
            {addingCategory ? (
              <div className="flex items-center gap-1">
                <BudgetEmojiPicker value={newCatIcon} onChange={setNewCatIcon} className="w-10 h-7 text-sm" />
                <Input value={newCatName} onChange={e => setNewCatName(e.target.value)} className="w-28 h-7 text-xs" placeholder="Category name" autoFocus />
                <Button size="icon" variant="ghost" className="h-6 w-6" onClick={addCategory}><Save className="w-3 h-3" /></Button>
                <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => setAddingCategory(false)}><X className="w-3 h-3" /></Button>
              </div>
            ) : (
              <button onClick={() => setAddingCategory(true)} className="flex items-center gap-1 px-2 py-1.5 rounded-full text-xs text-muted-foreground hover:text-foreground border border-dashed border-border hover:border-primary/30 transition-colors">
                <FolderPlus className="w-3 h-3" /> Add Category
              </button>
            )}
          </div>

          {/* ── Add Campaign ── */}
          {addingCampaign ? (
            <div className="border border-border rounded-xl p-4 space-y-3 bg-muted/30">
              <p className="text-sm font-semibold text-foreground">New Campaign</p>
              <div className="flex items-center gap-2">
                <BudgetEmojiPicker value={newCampIcon} onChange={setNewCampIcon} className="w-12 h-10 text-lg" />
                <Input value={newCampName} onChange={e => setNewCampName(e.target.value)} placeholder="Campaign name" className="text-sm" autoFocus />
              </div>
              <Textarea value={newCampDesc} onChange={e => setNewCampDesc(e.target.value)} placeholder="Description (optional)" className="text-sm min-h-[60px]" />
              <div className="flex gap-3 flex-wrap">
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">Category</label>
                  <select value={newCampCatId || ""} onChange={e => setNewCampCatId(e.target.value || null)} className="h-8 text-xs rounded-md border border-input bg-background px-2">
                    <option value="">Uncategorized</option>
                    {categories.map(c => <option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">Flow Type</label>
                  <select value={newCampType} onChange={e => setNewCampType(e.target.value)} className="h-8 text-xs rounded-md border border-input bg-background px-2">
                    <option value="drip">Drip / Email</option>
                    <option value="onboarding">Onboarding</option>
                    <option value="retention">Retention</option>
                    <option value="reactivation">Reactivation</option>
                    <option value="upsell">Upsell</option>
                  </select>
                </div>
              </div>
              <div className="flex gap-2">
                <Button size="sm" onClick={addCampaign} className="gap-1.5 h-8 text-xs"><Save className="w-3.5 h-3.5" /> Create</Button>
                <Button size="sm" variant="ghost" onClick={() => setAddingCampaign(false)} className="h-8 text-xs">Cancel</Button>
              </div>
            </div>
          ) : (
            <Button size="sm" variant="outline" onClick={() => setAddingCampaign(true)} className="gap-1.5 text-xs">
              <Plus className="w-3.5 h-3.5" /> New Campaign
            </Button>
          )}

          {/* ── Campaign Cards Grid ── */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {/* Trial Signups Card */}
            <div
              className={cn(
                "rounded-xl border border-border bg-card cursor-pointer transition-all hover:border-primary/30 hover:shadow-md",
                openCampaignId === "__trial_signups__" && "col-span-full ring-2 ring-primary/30"
              )}
            >
              <div
                className="p-4 flex items-center justify-between gap-3"
                onClick={() => setOpenCampaignId(openCampaignId === "__trial_signups__" ? null : "__trial_signups__")}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-primary/10 text-lg shrink-0">
                    <UserPlus className="w-5 h-5 text-primary" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground">Trial Signups & Mailing List</p>
                    <p className="text-[10px] text-muted-foreground">Manage trial signups, conversions & drip flow</p>
                  </div>
                </div>
                <ChevronDown className={cn("w-4 h-4 text-muted-foreground transition-transform shrink-0", openCampaignId === "__trial_signups__" && "rotate-180")} />
              </div>
              {openCampaignId === "__trial_signups__" && (
                <div className="border-t border-border animate-fade-in">
                  <TrialSignupsSection />
                </div>
              )}
            </div>

            {/* Email Delivery Log Card */}
            <div
              className={cn(
                "rounded-xl border border-border bg-card cursor-pointer transition-all hover:border-primary/30 hover:shadow-md",
                openCampaignId === "__email_logs__" && "col-span-full ring-2 ring-primary/30"
              )}
            >
              <div
                className="p-4 flex items-center justify-between gap-3"
                onClick={() => setOpenCampaignId(openCampaignId === "__email_logs__" ? null : "__email_logs__")}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-primary/10 text-lg shrink-0">
                    <Mail className="w-5 h-5 text-primary" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground">Email Delivery Log</p>
                    <p className="text-[10px] text-muted-foreground">Track all sent emails, status & delivery</p>
                  </div>
                </div>
                <ChevronDown className={cn("w-4 h-4 text-muted-foreground transition-transform shrink-0", openCampaignId === "__email_logs__" && "rotate-180")} />
              </div>
              {openCampaignId === "__email_logs__" && (
                <div className="border-t border-border animate-fade-in">
                  <EmailLogsSection />
                </div>
              )}
            </div>




            {/* Campaign Cards */}
            {filteredCampaigns.map(camp => (
              <div
                key={camp.id}
                className={cn(
                  "rounded-xl border transition-all hover:shadow-md",
                  camp.locked ? "border-primary/20 bg-primary/5" : "border-border bg-card",
                  openCampaignId === camp.id && "col-span-full ring-2 ring-primary/30"
                )}
              >
                {/* Campaign card header */}
                {editingCampaignId === camp.id ? (
                  <div className="p-3 space-y-2">
                    <div className="flex items-center gap-2">
                      <BudgetEmojiPicker value={editCampIcon} onChange={setEditCampIcon} className="w-12 h-10 text-lg" />
                      <Input value={editCampName} onChange={e => setEditCampName(e.target.value)} className="text-sm h-8 flex-1" />
                    </div>
                    <Textarea value={editCampDesc} onChange={e => setEditCampDesc(e.target.value)} className="text-sm min-h-[50px]" />
                    <select value={editCampCatId || ""} onChange={e => setEditCampCatId(e.target.value || null)} className="h-8 text-xs rounded-md border border-input bg-background px-2">
                      <option value="">Uncategorized</option>
                      {categories.map(c => <option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}
                    </select>
                    <div className="flex gap-2">
                      <Button size="sm" onClick={saveEditCampaign} className="gap-1 h-7 text-xs"><Save className="w-3 h-3" /> Save</Button>
                      <Button size="sm" variant="ghost" onClick={() => setEditingCampaignId(null)} className="h-7 text-xs">Cancel</Button>
                    </div>
                  </div>
                ) : (
                  <div className="p-4">
                    <div className="flex items-center justify-between gap-2 cursor-pointer" onClick={() => setOpenCampaignId(openCampaignId === camp.id ? null : camp.id)}>
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-primary/10 text-lg shrink-0">{camp.icon || getCatIcon(camp.category_id)}</div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-foreground truncate">{camp.name}</p>
                          <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                            <span>{getCatName(camp.category_id)}</span>
                            <span>•</span>
                            <span className="capitalize">{camp.flow_type}</span>
                            <span>•</span>
                            <span>{camp.steps.length} steps</span>
                          </div>
                        </div>
                      </div>
                      <ChevronDown className={cn("w-4 h-4 text-muted-foreground transition-transform shrink-0", openCampaignId === camp.id && "rotate-180")} />
                    </div>
                    {/* Card footer actions */}
                    <div className="flex items-center gap-1 mt-3 pt-2 border-t border-border/50">
                      <span className={cn("px-2 py-0.5 rounded-full text-[10px] font-bold capitalize", statusBadge(camp.status))}>{camp.status}</span>
                      <div className="ml-auto flex items-center gap-1">
                        <button onClick={(e) => { e.stopPropagation(); toggleCampaignActive(camp); }} className="p-1 rounded hover:bg-muted transition-colors" title={camp.is_active ? "Deactivate" : "Activate"}>
                          {camp.is_active ? <ToggleRight className="w-4 h-4 text-profit" /> : <ToggleLeft className="w-4 h-4 text-muted-foreground" />}
                        </button>
                        <button onClick={(e) => { e.stopPropagation(); toggleCampaignLock(camp); }} className="p-1 rounded hover:bg-muted transition-colors">
                          {camp.locked ? <Lock className="w-4 h-4 text-primary" /> : <Unlock className="w-4 h-4 text-muted-foreground" />}
                        </button>
                        {!camp.locked && (
                          <>
                            <button onClick={(e) => { e.stopPropagation(); setEditingCampaignId(camp.id); setEditCampName(camp.name); setEditCampDesc(camp.description); setEditCampCatId(camp.category_id); setEditCampIcon(camp.icon || '📧'); }} className="p-1 rounded hover:bg-muted transition-colors"><Pencil className="w-3.5 h-3.5 text-muted-foreground" /></button>
                            <button onClick={(e) => { e.stopPropagation(); setPendingDeleteFn(() => () => deleteCampaign(camp.id)); deleteConfirm.requestDelete(camp.id); }} className="p-1 rounded hover:bg-muted transition-colors"><Trash2 className="w-3.5 h-3.5 text-muted-foreground hover:text-destructive" /></button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* ── Expanded: Steps Review ── */}
                {openCampaignId === camp.id && (
                  <div className="border-t border-border p-4 space-y-3 animate-fade-in">
                    {camp.description && <p className="text-xs text-muted-foreground">{camp.description}</p>}

                    {camp.steps.length === 0 ? (
                      <p className="text-center text-muted-foreground text-xs py-4">No steps yet. Add your first step below.</p>
                    ) : (
                      <div className="space-y-2">
                        {/* Progress */}
                        <div className="flex gap-1">
                          {camp.steps.map((s, i) => (
                            <button key={s.id} onClick={() => setReviewStep(i)} className={cn("h-2 flex-1 rounded-full transition-colors", s.confirmed ? "bg-profit" : i === reviewStep ? "bg-primary" : "bg-muted")} />
                          ))}
                        </div>

                        {camp.steps.map((step, idx) => (
                          <div key={step.id} className={cn("rounded-lg border p-3 transition-all", step.confirmed ? "border-profit/30 bg-profit/5" : "border-border bg-card")}>
                            {editingStepIdx === idx ? (
                              <div className="space-y-2">
                                <div className="flex items-center gap-2">
                                  <BudgetEmojiPicker value={stepIcon} onChange={setStepIcon} className="w-10 h-7 text-sm" />
                                  <label className="text-xs text-muted-foreground">Day</label>
                                  <Input type="number" min={1} value={stepDay} onChange={e => setStepDay(parseInt(e.target.value) || 1)} className="w-16 h-7 text-xs" />
                                </div>
                                <Input value={stepTitle} onChange={e => setStepTitle(e.target.value)} placeholder="Step title" className="text-sm h-8" />
                                <div className="flex items-center justify-between">
                                  <label className="text-xs text-muted-foreground">Content / email body</label>
                                  <div className="flex items-center gap-1">
                                    {surveys.length > 0 && (
                                      <div className="relative group">
                                        <button className="flex items-center gap-1 text-[10px] text-primary hover:text-primary/80 font-medium px-1.5 py-0.5 rounded hover:bg-primary/10 transition-colors">
                                          <ClipboardList className="w-3 h-3" /> Insert Survey
                                        </button>
                                        <div className="absolute right-0 top-full mt-1 bg-popover border rounded-md shadow-lg z-50 min-w-[200px] hidden group-hover:block">
                                          {surveys.map(s => (
                                            <button key={s.id} onClick={() => insertSurveyIntoBody(s.id, s.title)} className="w-full text-left px-3 py-1.5 text-xs hover:bg-muted transition-colors">
                                              📋 {s.title}
                                            </button>
                                          ))}
                                        </div>
                                      </div>
                                    )}
                                    <InlineEmojiButton onInsert={(emoji) => setStepMessage(prev => prev + emoji)} textareaRef={stepMessageRef} stateSetter={setStepMessage} />
                                  </div>
                                </div>
                                <Textarea ref={stepMessageRef} value={stepMessage} onChange={e => setStepMessage(e.target.value)} placeholder="Content / email body" className="text-sm min-h-[80px]" />
                                {/* Funnel Page CTA Picker */}
                                <div>
                                  <label className="text-[10px] text-muted-foreground font-medium uppercase tracking-wider mb-1 block">CTA Link (Funnel Page)</label>
                                  <div className="flex items-center gap-2">
                                    <select
                                      value={stepCtaUrl}
                                      onChange={e => setStepCtaUrl(e.target.value)}
                                      className="flex-1 h-8 text-xs rounded-md border border-input bg-background px-2"
                                    >
                                      <option value="">No CTA link</option>
                                      <option value="/sales">📄 /sales (Sales Page)</option>
                                      <option value="/auth">🔐 /auth (Sign Up)</option>
                                      <option value="/checkitout">👀 /checkitout (Check It Out)</option>
                                      {funnelPages.filter(p => p.template !== 'external-link').map(fp => (
                                        <option key={fp.id} value={`/go/${fp.slug}`}>
                                          {fp.is_published ? '🟢' : '🔴'} /go/{fp.slug} — {fp.title}
                                        </option>
                                      ))}
                                      {funnelPages.filter(p => p.template === 'external-link').map(fp => (
                                        <option key={fp.id} value={`/go/${fp.slug}`}>
                                          🔗 {fp.title} (external)
                                        </option>
                                      ))}
                                      {emailCtas.length > 0 && (
                                        <optgroup label="📩 Email CTAs">
                                          {emailCtas.map(cta => (
                                            <option key={cta.id} value={cta.button_url}>
                                              📩 {cta.name} → {cta.button_url}
                                            </option>
                                          ))}
                                        </optgroup>
                                      )}
                                      {surveys.length > 0 && (
                                        <optgroup label="📋 Surveys">
                                          {surveys.map(s => (
                                            <option key={s.id} value={`/survey/${s.id}`}>
                                              📋 {s.title}
                                            </option>
                                          ))}
                                        </optgroup>
                                      )}
                                    </select>
                                    {stepCtaUrl && (
                                      <button onClick={() => setStepCtaUrl("")} className="text-muted-foreground hover:text-destructive"><X className="w-3.5 h-3.5" /></button>
                                    )}
                                  </div>
                                  {stepCtaUrl && (
                                    <p className="text-[10px] text-muted-foreground mt-1">CTA will link to: <span className="font-mono text-foreground">{stepCtaUrl}</span></p>
                                  )}
                                </div>
                                <div className="flex gap-2">
                                  <Button size="sm" onClick={() => saveStepEdit(idx)} className="gap-1 h-7 text-xs"><Save className="w-3 h-3" /> Save</Button>
                                  <Button size="sm" variant="ghost" onClick={() => setEditingStepIdx(null)} className="h-7 text-xs">Cancel</Button>
                                </div>
                              </div>
                            ) : (
                              <div className="space-y-2">
                                <div className="flex items-start justify-between gap-2">
                                  <div className="flex items-center gap-2 min-w-0">
                                    <div className="flex items-center justify-center w-7 h-7 rounded-full bg-primary/10 text-primary text-[10px] font-bold shrink-0">{step.icon || '📧'}</div>
                                    <div className="min-w-0">
                                      <p className="text-sm font-medium text-foreground truncate">{step.title}</p>
                                      {step.message && <p className="text-[10px] text-muted-foreground line-clamp-1">{step.message}</p>}
                                      {step.cta_url && (
                                        <p className="text-[10px] text-primary font-medium flex items-center gap-1 mt-0.5">
                                          <ArrowRight className="w-3 h-3" />
                                          <span className="font-mono">{step.cta_url}</span>
                                        </p>
                                      )}
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-1 shrink-0">
                                    {step.confirmed ? (
                                      <span className="flex items-center gap-0.5 text-[10px] text-profit font-bold"><CheckCircle2 className="w-3.5 h-3.5" /> Ready</span>
                                    ) : (
                                      <Button size="sm" variant="outline" onClick={() => confirmStep(idx)} className="gap-1 h-6 text-[10px] px-2">
                                        <CheckCircle2 className="w-3 h-3" /> Confirm
                                      </Button>
                                    )}
                                    <button
                                      onClick={() => {
                                        const emailText = `Subject: ${step.title}\n\n${step.message}${step.cta_url ? `\n\nCTA: ${step.cta_url}` : ''}`;
                                        navigator.clipboard.writeText(emailText);
                                        toast.success("Email copied to clipboard ✅");
                                      }}
                                      className="p-1 hover:bg-muted rounded"
                                      title="Copy email"
                                    >
                                      <Copy className="w-3 h-3 text-muted-foreground hover:text-primary" />
                                    </button>
                                    {!camp.locked && (
                                      <>
                                        <button onClick={() => { setAiPromptStepId(step.id); setAiInstruction(lastAiInstruction); setAiPreview(null); }} className="p-1 hover:bg-muted rounded" title="AI Customize"><Sparkles className="w-3 h-3 text-primary" /></button>
                                        <button onClick={() => { setEditingStepIdx(idx); setStepTitle(step.title); setStepMessage(step.message); setStepDay(step.day_number); setStepIcon(step.icon || '📧'); setStepCtaUrl(step.cta_url || ''); }} className="p-1 hover:bg-muted rounded"><Pencil className="w-3 h-3 text-muted-foreground" /></button>
                                        <button onClick={() => { setPendingDeleteFn(() => () => deleteStep(idx)); deleteConfirm.requestDelete(step.id); }} className="p-1 hover:bg-muted rounded"><Trash2 className="w-3 h-3 text-muted-foreground hover:text-destructive" /></button>
                                      </>
                                    )}
                                  </div>
                                </div>

                                {/* AI Customization Panel */}
                                {aiPromptStepId === step.id && (
                                  <div className="bg-muted/50 border border-border rounded-lg p-3 space-y-3 animate-fade-in">
                                    <p className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                                      <Sparkles className="w-3.5 h-3.5 text-primary" /> AI Email Customization
                                    </p>
                                    {/* Tone presets */}
                                    <div className="space-y-1">
                                      <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-wider">Quick Tones</p>
                                      <div className="flex flex-wrap gap-1.5">
                                        {[
                                          { label: "🔥 Urgent", value: "Make the tone more urgent with a sense of FOMO and countdown pressure" },
                                          { label: "😊 Friendly", value: "Make it warm, friendly and conversational like a helpful friend" },
                                          { label: "💼 Professional", value: "Make it professional and polished, suitable for business users" },
                                          { label: "🎉 Excited", value: "Make it enthusiastic and exciting, celebrating the opportunity" },
                                          { label: "✂️ Shorter", value: "Make it significantly shorter and more concise, keep only the essentials" },
                                          { label: "💡 Educational", value: "Make it educational and informative, focus on value and learning" },
                                          { label: "🤝 Personal", value: "Add a personal touch, make it feel like a 1-on-1 message" },
                                          { label: "⚡ Action", value: "Make it action-oriented with a strong clear call-to-action" },
                                        ].map(tone => (
                                          <button
                                            key={tone.label}
                                            onClick={() => setAiInstruction(tone.value)}
                                            className={cn(
                                              "px-2 py-1 rounded-full text-[10px] font-medium border transition-colors",
                                              aiInstruction === tone.value
                                                ? "border-primary bg-primary/10 text-primary"
                                                : "border-border text-muted-foreground hover:text-foreground hover:border-primary/30"
                                            )}
                                          >
                                            {tone.label}
                                          </button>
                                        ))}
                                      </div>
                                    </div>
                                    <div>
                                      <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-wider mb-1">Or type custom instructions</p>
                                      <Textarea
                                        value={aiInstruction}
                                        onChange={e => setAiInstruction(e.target.value)}
                                        placeholder="e.g. Make it more urgent, add a countdown feel, shorten it, make it friendlier..."
                                        className="text-sm min-h-[60px]"
                                      />
                                    </div>
                                    <div className="flex gap-2">
                                      <Button size="sm" onClick={() => handleAiCustomizeStep(camp, idx)} disabled={aiLoading || !aiInstruction.trim()} className="gap-1.5 h-7 text-xs">
                                        {aiLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                                        {aiLoading ? "Generating…" : "Generate"}
                                      </Button>
                                      <Button size="sm" variant="ghost" onClick={() => { setAiPromptStepId(null); setAiInstruction(""); setAiPreview(null); }} className="h-7 text-xs">Cancel</Button>
                                    </div>

                                    {/* AI Preview */}
                                    {aiPreview && (
                                      <div className="mt-2 rounded-lg border-2 border-primary/30 bg-primary/5 p-3 space-y-2 animate-fade-in">
                                        <p className="text-[10px] font-bold text-primary uppercase tracking-wide">AI Suggestion</p>
                                        <div className="bg-card border border-border rounded-lg p-3">
                                          <p className="text-[10px] text-muted-foreground">SUBJECT: <span className="text-foreground font-medium">{aiPreview.title}</span></p>
                                          <p className="text-sm text-foreground whitespace-pre-wrap leading-relaxed mt-2">{aiPreview.message}</p>
                                        </div>
                                        <div className="flex gap-2">
                                          <Button size="sm" onClick={() => applyAiStepSuggestion(camp, idx)} className="gap-1.5 h-7 text-xs bg-profit text-white hover:bg-profit/90">
                                            <CheckCircle2 className="w-3.5 h-3.5" /> Apply Changes
                                          </Button>
                                          <Button size="sm" variant="ghost" onClick={() => setAiPreview(null)} className="h-7 text-xs">Discard</Button>
                                          <Button size="sm" variant="outline" onClick={() => setAiPreview(null)} className="h-7 text-xs">Try Again</Button>
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Save & Copy All */}
                    {camp.steps.length > 0 && (
                      <div className="flex gap-2 flex-wrap pt-1">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={async () => {
                            await supabase.from("admin_campaigns").update({ steps: camp.steps as any } as any).eq("id", camp.id);
                            toast.success("Campaign saved ✅");
                          }}
                          className="gap-1.5 h-8 text-xs"
                        >
                          <Save className="w-3.5 h-3.5" /> Save Campaign
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            const allEmails = camp.steps
                              .map((s, i) => `--- Step ${i + 1} (Day ${s.day_number}) ---\nSubject: ${s.title}\n\n${s.message}${s.cta_url ? `\n\nCTA: ${s.cta_url}` : ''}`)
                              .join('\n\n');
                            navigator.clipboard.writeText(allEmails);
                            toast.success(`All ${camp.steps.length} emails copied to clipboard ✅`);
                          }}
                          className="gap-1.5 h-8 text-xs"
                        >
                          <Copy className="w-3.5 h-3.5" /> Copy All Emails
                        </Button>
                      </div>
                    )}

                    {/* Add step */}
                    {!camp.locked && (
                      <>
                        {addingStep ? (
                          <div className="border border-dashed border-border rounded-lg p-3 space-y-2 bg-muted/20">
                            <div className="flex items-center gap-2">
                              <BudgetEmojiPicker value={stepIcon} onChange={setStepIcon} className="w-10 h-7 text-sm" />
                              <label className="text-xs text-muted-foreground">Day</label>
                              <Input type="number" min={1} value={stepDay} onChange={e => setStepDay(parseInt(e.target.value) || 1)} className="w-16 h-7 text-xs" />
                            </div>
                            <Input value={stepTitle} onChange={e => setStepTitle(e.target.value)} placeholder="Step title" className="text-sm h-8" autoFocus />
                            <div className="flex items-center justify-between">
                              <label className="text-xs text-muted-foreground">Content / email body</label>
                              <div className="flex items-center gap-1">
                                {surveys.length > 0 && (
                                  <div className="relative group">
                                    <button className="flex items-center gap-1 text-[10px] text-primary hover:text-primary/80 font-medium px-1.5 py-0.5 rounded hover:bg-primary/10 transition-colors">
                                      <ClipboardList className="w-3 h-3" /> Insert Survey
                                    </button>
                                    <div className="absolute right-0 top-full mt-1 bg-popover border rounded-md shadow-lg z-50 min-w-[200px] hidden group-hover:block">
                                      {surveys.map(s => (
                                        <button key={s.id} onClick={() => insertSurveyIntoBody(s.id, s.title)} className="w-full text-left px-3 py-1.5 text-xs hover:bg-muted transition-colors">
                                          📋 {s.title}
                                        </button>
                                      ))}
                                    </div>
                                  </div>
                                )}
                                <InlineEmojiButton onInsert={(emoji) => setStepMessage(prev => prev + emoji)} textareaRef={stepMessageRef} stateSetter={setStepMessage} />
                              </div>
                            </div>
                            <Textarea ref={stepMessageRef} value={stepMessage} onChange={e => setStepMessage(e.target.value)} placeholder="Content / email body" className="text-sm min-h-[60px]" />
                            {/* Funnel Page CTA Picker */}
                            <div>
                              <label className="text-[10px] text-muted-foreground font-medium uppercase tracking-wider mb-1 block">CTA Link (Funnel Page)</label>
                              <select
                                value={stepCtaUrl}
                                onChange={e => setStepCtaUrl(e.target.value)}
                                className="w-full h-8 text-xs rounded-md border border-input bg-background px-2"
                              >
                                <option value="">No CTA link</option>
                                <option value="/sales">📄 /sales (Sales Page)</option>
                                <option value="/auth">🔐 /auth (Sign Up)</option>
                                <option value="/checkitout">👀 /checkitout (Check It Out)</option>
                                {funnelPages.filter(p => p.template !== 'external-link').map(fp => (
                                  <option key={fp.id} value={`/go/${fp.slug}`}>
                                    {fp.is_published ? '🟢' : '🔴'} /go/{fp.slug} — {fp.title}
                                  </option>
                                ))}
                                {funnelPages.filter(p => p.template === 'external-link').map(fp => (
                                  <option key={fp.id} value={`/go/${fp.slug}`}>
                                    🔗 {fp.title} (external)
                                  </option>
                                ))}
                                {emailCtas.length > 0 && (
                                  <optgroup label="📩 Email CTAs">
                                    {emailCtas.map(cta => (
                                      <option key={cta.id} value={cta.button_url}>
                                        📩 {cta.name} → {cta.button_url}
                                      </option>
                                    ))}
                                  </optgroup>
                                )}
                                {surveys.length > 0 && (
                                  <optgroup label="📋 Surveys">
                                    {surveys.map(s => (
                                      <option key={s.id} value={`/survey/${s.id}`}>
                                        📋 {s.title}
                                      </option>
                                    ))}
                                  </optgroup>
                                )}
                              </select>
                            </div>
                            <div className="flex gap-2">
                              <Button size="sm" onClick={addStep} className="gap-1 h-7 text-xs"><Plus className="w-3 h-3" /> Add Step</Button>
                              <Button size="sm" variant="ghost" onClick={() => { setAddingStep(false); setStepTitle(""); setStepMessage(""); setStepIcon("📧"); setStepCtaUrl(""); }} className="h-7 text-xs">Cancel</Button>
                            </div>
                          </div>
                        ) : (
                          <>
                          <div className="flex gap-2">
                            <button onClick={() => { setAddingStep(true); setStepDay(Math.max(...(camp.steps.map(s => s.day_number)), 0) + 1); }} className="flex-1 py-2 border border-dashed border-border rounded-lg text-xs text-muted-foreground hover:text-foreground hover:border-primary/30 transition-colors flex items-center justify-center gap-1">
                              <Plus className="w-3.5 h-3.5" /> Add Step
                            </button>
                            <button
                              onClick={() => { setShowDripImport(true); fetchDripMessages(); }}
                              className="flex-1 py-2 border border-dashed border-primary/30 rounded-lg text-xs text-primary hover:bg-primary/5 transition-colors flex items-center justify-center gap-1"
                            >
                              <Download className="w-3.5 h-3.5" /> Import from Drip Flow
                            </button>
                            <button
                              onClick={() => { setShowCampaignImport(true); setImportSourceCampaignId(null); setSelectedImportStepIds(new Set()); }}
                              className="flex-1 py-2 border border-dashed border-primary/30 rounded-lg text-xs text-primary hover:bg-primary/5 transition-colors flex items-center justify-center gap-1"
                            >
                              <Download className="w-3.5 h-3.5" /> Import from Campaign
                            </button>
                          </div>
                          <CampaignEmailAIAssistant
                            campaignName={camp.name}
                            campaignType={camp.flow_type}
                            existingStepCount={camp.steps.length}
                            onApply={async (title, message) => {
                              const newStep = {
                                id: crypto.randomUUID(),
                                title,
                                message,
                                day_number: Math.max(...camp.steps.map(s => s.day_number), 0) + 1,
                                confirmed: false,
                                icon: "✨",
                              };
                              const newSteps = [...camp.steps, newStep].sort((a, b) => a.day_number - b.day_number);
                              await updateSteps(camp.id, newSteps);
                            }}
                          />
                          </>
                        )}

                        {/* Drip Import Picker */}
                        {showDripImport && (
                          <div className="border border-primary/30 rounded-lg p-3 bg-primary/5 space-y-3 animate-fade-in">
                            <div className="flex items-center justify-between">
                              <p className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                                <Download className="w-3.5 h-3.5 text-primary" /> Import from Trial Notification Flow
                              </p>
                              <button onClick={() => { setShowDripImport(false); setSelectedDripIds(new Set()); }} className="text-muted-foreground hover:text-foreground">
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                            {loadingDrip ? (
                              <p className="text-xs text-muted-foreground text-center py-3">Loading drip emails...</p>
                            ) : dripMessages.length === 0 ? (
                              <p className="text-xs text-muted-foreground text-center py-3">No drip emails found</p>
                            ) : (
                              <>
                                <div className="flex items-center gap-2 mb-1">
                                  <button
                                    onClick={() => {
                                      if (selectedDripIds.size === dripMessages.length) setSelectedDripIds(new Set());
                                      else setSelectedDripIds(new Set(dripMessages.map(d => d.id)));
                                    }}
                                    className="text-[10px] text-primary hover:underline"
                                  >
                                    {selectedDripIds.size === dripMessages.length ? "Deselect all" : "Select all"}
                                  </button>
                                  <span className="text-[10px] text-muted-foreground">{selectedDripIds.size} selected</span>
                                </div>
                                <div className="space-y-1.5 max-h-[250px] overflow-y-auto">
                                  {dripMessages.map(d => (
                                    <button
                                      key={d.id}
                                      onClick={() => {
                                        const next = new Set(selectedDripIds);
                                        if (next.has(d.id)) next.delete(d.id); else next.add(d.id);
                                        setSelectedDripIds(next);
                                      }}
                                      className={cn(
                                        "w-full text-left flex items-start gap-2.5 p-2.5 rounded-md border transition-colors",
                                        selectedDripIds.has(d.id) ? "border-primary bg-primary/10" : "border-border bg-card hover:border-primary/30"
                                      )}
                                    >
                                      <div className="flex items-center justify-center w-7 h-7 rounded-full bg-primary/10 text-primary text-[10px] font-bold shrink-0 mt-0.5">
                                        {d.day_number}
                                      </div>
                                      <div className="min-w-0 flex-1">
                                        <p className="text-xs font-medium text-foreground truncate">{d.title}</p>
                                        <p className="text-[10px] text-muted-foreground line-clamp-1">{d.message}</p>
                                      </div>
                                      {selectedDripIds.has(d.id) && <CheckCircle2 className="w-4 h-4 text-primary shrink-0 mt-0.5" />}
                                    </button>
                                  ))}
                                </div>
                                <div className="flex gap-2">
                                  <Button
                                    size="sm"
                                    onClick={() => importDripToSteps(camp.id)}
                                    disabled={selectedDripIds.size === 0}
                                    className="gap-1.5 h-8 text-xs"
                                  >
                                    <Download className="w-3.5 h-3.5" /> Import {selectedDripIds.size > 0 ? `${selectedDripIds.size} Email(s)` : ''}
                                  </Button>
                                  <Button size="sm" variant="ghost" onClick={() => { setShowDripImport(false); setSelectedDripIds(new Set()); }} className="h-8 text-xs">Cancel</Button>
                                </div>
                              </>
                            )}
                          </div>
                        )}

                        {/* Campaign Import Picker */}
                        {showCampaignImport && (
                          <div className="border border-primary/30 rounded-lg p-3 bg-primary/5 space-y-3 animate-fade-in">
                            <div className="flex items-center justify-between">
                              <p className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                                <Download className="w-3.5 h-3.5 text-primary" /> Import from Another Campaign
                              </p>
                              <button onClick={() => { setShowCampaignImport(false); setImportSourceCampaignId(null); setSelectedImportStepIds(new Set()); }} className="text-muted-foreground hover:text-foreground">
                                <X className="w-4 h-4" />
                              </button>
                            </div>

                            {/* Source campaign selector */}
                            <div>
                              <label className="text-[10px] text-muted-foreground font-medium uppercase tracking-wider mb-1 block">Select source campaign</label>
                              <select
                                value={importSourceCampaignId || ""}
                                onChange={e => { setImportSourceCampaignId(e.target.value || null); setSelectedImportStepIds(new Set()); }}
                                className="w-full h-9 text-xs rounded-md border border-input bg-background px-2 text-foreground"
                              >
                                <option value="">— Choose a campaign —</option>
                                {campaigns.filter(c => c.id !== camp.id && c.steps.length > 0).map(c => (
                                  <option key={c.id} value={c.id}>{c.icon} {c.name} ({c.steps.length} emails)</option>
                                ))}
                              </select>
                            </div>

                            {/* Steps from selected source */}
                            {importSourceCampaignId && (() => {
                              const sourceCamp = campaigns.find(c => c.id === importSourceCampaignId);
                              if (!sourceCamp || sourceCamp.steps.length === 0) return <p className="text-xs text-muted-foreground text-center py-3">No emails in this campaign</p>;
                              return (
                                <>
                                  <div className="flex items-center gap-2 mb-1">
                                    <button
                                      onClick={() => {
                                        if (selectedImportStepIds.size === sourceCamp.steps.length) setSelectedImportStepIds(new Set());
                                        else setSelectedImportStepIds(new Set(sourceCamp.steps.map(s => s.id)));
                                      }}
                                      className="text-[10px] text-primary hover:underline"
                                    >
                                      {selectedImportStepIds.size === sourceCamp.steps.length ? "Deselect all" : "Select all"}
                                    </button>
                                    <span className="text-[10px] text-muted-foreground">{selectedImportStepIds.size} selected</span>
                                  </div>
                                  <div className="space-y-1.5 max-h-[250px] overflow-y-auto">
                                    {sourceCamp.steps.map(s => (
                                      <button
                                        key={s.id}
                                        onClick={() => {
                                          const next = new Set(selectedImportStepIds);
                                          if (next.has(s.id)) next.delete(s.id); else next.add(s.id);
                                          setSelectedImportStepIds(next);
                                        }}
                                        className={cn(
                                          "w-full text-left flex items-start gap-2.5 p-2.5 rounded-md border transition-colors",
                                          selectedImportStepIds.has(s.id) ? "border-primary bg-primary/10" : "border-border bg-card hover:border-primary/30"
                                        )}
                                      >
                                        <div className="flex items-center justify-center w-7 h-7 rounded-full bg-primary/10 text-primary text-[10px] font-bold shrink-0 mt-0.5">
                                          {s.day_number}
                                        </div>
                                        <div className="min-w-0 flex-1">
                                          <p className="text-xs font-medium text-foreground truncate">{s.icon || '📧'} {s.title}</p>
                                          <p className="text-[10px] text-muted-foreground line-clamp-1">{s.message}</p>
                                          {s.cta_url && <p className="text-[10px] text-primary mt-0.5 font-mono">{s.cta_url}</p>}
                                        </div>
                                        {selectedImportStepIds.has(s.id) && <CheckCircle2 className="w-4 h-4 text-primary shrink-0 mt-0.5" />}
                                      </button>
                                    ))}
                                  </div>
                                  <div className="flex gap-2">
                                    <Button
                                      size="sm"
                                      onClick={() => importFromCampaign(camp.id)}
                                      disabled={selectedImportStepIds.size === 0}
                                      className="gap-1.5 h-8 text-xs"
                                    >
                                      <Download className="w-3.5 h-3.5" /> Import {selectedImportStepIds.size > 0 ? `${selectedImportStepIds.size} Email(s)` : ''}
                                    </Button>
                                    <Button size="sm" variant="ghost" onClick={() => { setShowCampaignImport(false); setImportSourceCampaignId(null); setSelectedImportStepIds(new Set()); }} className="h-8 text-xs">Cancel</Button>
                                  </div>
                                </>
                              );
                            })()}
                          </div>
                        )}
                      </>
                    )}

                    {/* Launch */}
                    {allStepsConfirmed && !camp.is_active && (
                      <div className="bg-gradient-to-r from-primary/10 to-profit/10 border border-primary/30 rounded-xl p-4 text-center space-y-2 animate-fade-in">
                        <div className="flex items-center justify-center gap-2 text-primary">
                          <Rocket className="w-5 h-5" />
                          <p className="font-bold text-foreground">All {camp.steps.length} steps confirmed!</p>
                        </div>
                        <p className="text-[10px] text-muted-foreground">Launching will activate and lock this campaign.</p>
                        <Button size="sm" onClick={launchCampaign} className="gap-2 px-6 bg-primary text-primary-foreground hover:bg-primary/90 font-bold">
                          <Rocket className="w-4 h-4" /> Launch Campaign 🚀
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>

          {filteredCampaigns.length === 0 && (
            <p className="text-center text-muted-foreground py-4 text-sm">No campaigns yet. Create one above.</p>
          )}
        </div>
      )}

      {loading && expanded && <div className="p-6 text-center text-muted-foreground text-sm">Loading...</div>}
      <DeleteConfirmDialog open={deleteConfirm.isOpen} onOpenChange={(open) => { if (!open) deleteConfirm.cancelDelete(); }} onConfirm={() => { if (pendingDeleteFn) { pendingDeleteFn(); setPendingDeleteFn(null); } deleteConfirm.cancelDelete(); }} />
    </div>
  );
};

export default CampaignsRetentionSection;
