import React, { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Plus, Trash2, Copy, ArrowLeft, GripVertical, Lock, Unlock, BarChart3, ClipboardList, Eye, PieChart, RefreshCw, Users } from "lucide-react";
import { DeleteConfirmDialog, useDeleteConfirm } from "@/components/ui/delete-confirm-dialog";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, PieChart as RechartsPie, Pie } from "recharts";

interface SurveyQuestion {
  id?: string;
  survey_id?: string;
  question: string;
  question_type: string;
  options: string[];
  sort_order: number;
  required: boolean;
}

interface Survey {
  id: string;
  title: string;
  description: string;
  is_active: boolean;
  locked: boolean;
  sort_order: number;
  created_at: string;
  questions?: SurveyQuestion[];
  response_count?: number;
}

type View = "list" | "create" | "edit" | "responses" | "analytics";

const QUESTION_TYPES = [
  { value: "multiple_choice", label: "Multiple Choice" },
  { value: "single_choice", label: "Single Choice" },
  { value: "text", label: "Free Text" },
  { value: "rating", label: "Rating (1-5)" },
  { value: "yes_no", label: "Yes / No" },
];

const AdminSurveysSection = () => {
  const { user } = useAuth();
  const [view, setView] = useState<View>("list");
  const [surveys, setSurveys] = useState<Survey[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingSurvey, setEditingSurvey] = useState<Survey | null>(null);
  const [responseSurvey, setResponseSurvey] = useState<Survey | null>(null);
  const [responses, setResponses] = useState<any[]>([]);
  const [analyticsSurvey, setAnalyticsSurvey] = useState<Survey | null>(null);
  const [analyticsQuestions, setAnalyticsQuestions] = useState<any[]>([]);
  const [analyticsResponses, setAnalyticsResponses] = useState<any[]>([]);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);

  // Form state
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [questions, setQuestions] = useState<SurveyQuestion[]>([]);

  const { deleteId, requestDelete, cancelDelete, confirmDelete, isOpen: deleteOpen } = useDeleteConfirm();

  const fetchSurveys = async () => {
    setLoading(true);
    const { data: surveyData } = await (supabase.from("admin_surveys" as any).select("*").order("sort_order") as any);
    if (surveyData) {
      // Get response counts
      const { data: responseCounts } = await (supabase.from("admin_survey_responses" as any).select("survey_id") as any);
      const countMap: Record<string, number> = {};
      (responseCounts || []).forEach((r: any) => {
        countMap[r.survey_id] = (countMap[r.survey_id] || 0) + 1;
      });
      setSurveys(surveyData.map((s: any) => ({ ...s, response_count: countMap[s.id] || 0 })));
    }
    setLoading(false);
  };

  useEffect(() => { fetchSurveys(); }, []);

  const resetForm = () => {
    setTitle("");
    setDescription("");
    setIsActive(true);
    setQuestions([]);
    setEditingSurvey(null);
  };

  const addQuestion = () => {
    setQuestions(prev => [...prev, {
      question: "",
      question_type: "multiple_choice",
      options: ["Option 1", "Option 2"],
      sort_order: prev.length,
      required: true,
    }]);
  };

  const updateQuestion = (idx: number, field: string, value: any) => {
    setQuestions(prev => prev.map((q, i) => i === idx ? { ...q, [field]: value } : q));
  };

  const removeQuestion = (idx: number) => {
    setQuestions(prev => prev.filter((_, i) => i !== idx));
  };

  const addOption = (qIdx: number) => {
    setQuestions(prev => prev.map((q, i) =>
      i === qIdx ? { ...q, options: [...q.options, `Option ${q.options.length + 1}`] } : q
    ));
  };

  const updateOption = (qIdx: number, oIdx: number, value: string) => {
    setQuestions(prev => prev.map((q, i) =>
      i === qIdx ? { ...q, options: q.options.map((o: string, j: number) => j === oIdx ? value : o) } : q
    ));
  };

  const removeOption = (qIdx: number, oIdx: number) => {
    setQuestions(prev => prev.map((q, i) =>
      i === qIdx ? { ...q, options: q.options.filter((_: string, j: number) => j !== oIdx) } : q
    ));
  };

  const saveSurvey = async () => {
    if (!title.trim()) { toast.error("Survey title is required"); return; }
    if (questions.length === 0) { toast.error("Add at least one question"); return; }
    if (!user) return;

    try {
      if (editingSurvey) {
        // Update survey
        await (supabase.from("admin_surveys" as any).update({
          title, description, is_active: isActive,
        } as any).eq("id", editingSurvey.id) as any);

        // Delete existing questions and re-insert
        await (supabase.from("admin_survey_questions" as any).delete().eq("survey_id", editingSurvey.id) as any);

        const questionRows = questions.map((q, i) => ({
          survey_id: editingSurvey.id,
          question: q.question,
          question_type: q.question_type,
          options: q.options,
          sort_order: i,
          required: q.required,
        }));
        await (supabase.from("admin_survey_questions" as any).insert(questionRows as any) as any);

        toast.success("Survey updated");
      } else {
        // Create survey
        const { data: newSurvey, error } = await (supabase.from("admin_surveys" as any).insert({
          title, description, is_active: isActive, created_by: user.id, sort_order: surveys.length,
        } as any).select().single() as any);

        if (error) throw error;

        const questionRows = questions.map((q, i) => ({
          survey_id: (newSurvey as any).id,
          question: q.question,
          question_type: q.question_type,
          options: q.options,
          sort_order: i,
          required: q.required,
        }));
        await (supabase.from("admin_survey_questions" as any).insert(questionRows as any) as any);

        toast.success("Survey created");
      }

      resetForm();
      setView("list");
      fetchSurveys();
    } catch (err: any) {
      toast.error(err.message || "Failed to save survey");
    }
  };

  const deleteSurvey = async (id: string) => {
    await (supabase.from("admin_surveys" as any).delete().eq("id", id) as any);
    toast.success("Survey deleted");
    fetchSurveys();
  };

  const toggleLock = async (survey: Survey) => {
    await (supabase.from("admin_surveys" as any).update({ locked: !survey.locked } as any).eq("id", survey.id) as any);
    fetchSurveys();
  };

  const openEdit = async (survey: Survey) => {
    const { data: qs } = await (supabase.from("admin_survey_questions" as any).select("*").eq("survey_id", survey.id).order("sort_order") as any);
    setEditingSurvey(survey);
    setTitle(survey.title);
    setDescription(survey.description);
    setIsActive(survey.is_active);
    setQuestions((qs || []).map((q: any) => ({
      ...q,
      options: Array.isArray(q.options) ? q.options : [],
    })));
    setView("edit");
  };

  const openResponses = async (survey: Survey) => {
    setResponseSurvey(survey);
    const [{ data: qs }, { data: resps }] = await Promise.all([
      supabase.from("admin_survey_questions" as any).select("*").eq("survey_id", survey.id).order("sort_order") as any,
      supabase.from("admin_survey_responses" as any).select("*").eq("survey_id", survey.id).order("created_at", { ascending: false }) as any,
    ]);
    setEditingSurvey({ ...survey, questions: qs || [] });
    setResponses(resps || []);
    setView("responses");
  };

  const getSurveyLink = (surveyId: string) => {
    const base = window.location.origin;
    return `${base}/survey/${surveyId}`;
  };

  const copySurveyLink = (surveyId: string) => {
    navigator.clipboard.writeText(getSurveyLink(surveyId));
    toast.success("Survey link copied to clipboard");
  };

  const copySurveyHtmlButton = (survey: Survey) => {
    const link = getSurveyLink(survey.id);
    const html = `<div style="text-align:center;padding:20px 0"><a href="${link}" style="background-color:#6366f1;color:#fff;padding:14px 32px;border-radius:8px;text-decoration:none;font-weight:600;font-size:16px;display:inline-block">📋 Take Our Quick Survey</a></div>`;
    navigator.clipboard.writeText(html);
    toast.success("HTML email button copied");
  };

  // Render form (shared for create/edit)
  const renderForm = () => (
    <div className="space-y-6 max-w-3xl">
      <button onClick={() => { resetForm(); setView("list"); }} className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
        <ArrowLeft className="w-4 h-4" /> Back to Surveys
      </button>

      <h3 className="text-lg font-semibold">{editingSurvey ? "Edit Survey" : "Create Survey"}</h3>

      <div className="space-y-4">
        <div>
          <label className="text-sm font-medium text-muted-foreground">Survey Title</label>
          <Input value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. User Satisfaction Survey" className="mt-1" />
        </div>
        <div>
          <label className="text-sm font-medium text-muted-foreground">Description (optional)</label>
          <Textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="Brief description shown at the top of the survey" className="mt-1" rows={2} />
        </div>
        <div className="flex items-center gap-2">
          <Switch checked={isActive} onCheckedChange={setIsActive} />
          <span className="text-sm">{isActive ? "Active" : "Inactive"}</span>
        </div>
      </div>

      <div className="border-t pt-4">
        <div className="flex items-center justify-between mb-4">
          <h4 className="font-medium">Questions ({questions.length})</h4>
          <Button size="sm" onClick={addQuestion}><Plus className="w-4 h-4 mr-1" /> Add Question</Button>
        </div>

        {questions.length === 0 && (
          <p className="text-sm text-muted-foreground italic">No questions yet. Click "Add Question" to start building your survey.</p>
        )}

        <div className="space-y-4">
          {questions.map((q, qIdx) => (
            <Card key={qIdx} className="border-border/60">
              <CardContent className="p-4 space-y-3">
                <div className="flex items-start gap-2">
                  <GripVertical className="w-4 h-4 mt-3 text-muted-foreground/40 shrink-0" />
                  <div className="flex-1 space-y-3">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-muted-foreground bg-muted px-2 py-0.5 rounded">Q{qIdx + 1}</span>
                      <Input value={q.question} onChange={e => updateQuestion(qIdx, "question", e.target.value)} placeholder="Enter your question" className="flex-1" />
                      <Button variant="ghost" size="icon" onClick={() => removeQuestion(qIdx)} className="text-destructive/60 hover:text-destructive shrink-0">
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>

                    <div className="flex items-center gap-4">
                      <select value={q.question_type} onChange={e => updateQuestion(qIdx, "question_type", e.target.value)} className="text-sm border rounded px-2 py-1.5 bg-background">
                        {QUESTION_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                      </select>
                      <label className="flex items-center gap-1.5 text-sm">
                        <Switch checked={q.required} onCheckedChange={v => updateQuestion(qIdx, "required", v)} />
                        Required
                      </label>
                    </div>

                    {(q.question_type === "multiple_choice" || q.question_type === "single_choice") && (
                      <div className="pl-4 space-y-2">
                        {q.options.map((opt: string, oIdx: number) => (
                          <div key={oIdx} className="flex items-center gap-2">
                            <span className="w-5 h-5 rounded-full border border-muted-foreground/30 shrink-0 flex items-center justify-center text-[10px] text-muted-foreground">{oIdx + 1}</span>
                            <Input value={opt} onChange={e => updateOption(qIdx, oIdx, e.target.value)} className="flex-1 h-8 text-sm" />
                            {q.options.length > 2 && (
                              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => removeOption(qIdx, oIdx)}>
                                <Trash2 className="w-3 h-3" />
                              </Button>
                            )}
                          </div>
                        ))}
                        <Button variant="ghost" size="sm" onClick={() => addOption(qIdx)} className="text-xs">
                          <Plus className="w-3 h-3 mr-1" /> Add Option
                        </Button>
                      </div>
                    )}

                    {q.question_type === "yes_no" && (
                      <div className="pl-4 flex gap-3 text-sm text-muted-foreground">
                        <span className="border rounded px-3 py-1">Yes</span>
                        <span className="border rounded px-3 py-1">No</span>
                      </div>
                    )}

                    {q.question_type === "rating" && (
                      <div className="pl-4 flex gap-2 text-sm text-muted-foreground">
                        {[1,2,3,4,5].map(n => (
                          <span key={n} className="border rounded w-8 h-8 flex items-center justify-center">{n}</span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      <div className="flex gap-2 pt-2">
        <Button onClick={saveSurvey}>{editingSurvey ? "Save Changes" : "Create Survey"}</Button>
        <Button variant="outline" onClick={() => { resetForm(); setView("list"); }}>Cancel</Button>
      </div>
    </div>
  );

  // Render responses view
  const renderResponses = () => {
    const qs = editingSurvey?.questions || [];
    return (
      <div className="space-y-4 max-w-4xl">
        <button onClick={() => { setView("list"); setResponseSurvey(null); }} className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
          <ArrowLeft className="w-4 h-4" /> Back to Surveys
        </button>
        <h3 className="text-lg font-semibold">Responses — {responseSurvey?.title} ({responses.length})</h3>

        {responses.length === 0 ? (
          <p className="text-sm text-muted-foreground italic">No responses yet.</p>
        ) : (
          <div className="space-y-3">
            {responses.map((r: any, rIdx: number) => (
              <Card key={r.id} className="border-border/60">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium">{r.respondent_email || "Anonymous"}</span>
                    <span className="text-xs text-muted-foreground">{new Date(r.created_at).toLocaleString()}</span>
                  </div>
                  <div className="space-y-1.5">
                    {qs.map((q: any, qIdx: number) => {
                      const answer = r.answers?.[q.id] ?? r.answers?.[`q${qIdx}`] ?? "—";
                      return (
                        <div key={qIdx} className="text-sm">
                          <span className="text-muted-foreground">Q{qIdx + 1}: {q.question}</span>
                          <p className="font-medium">{Array.isArray(answer) ? answer.join(", ") : String(answer)}</p>
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    );
  };

  const CHART_COLORS = ["hsl(var(--primary))", "hsl(var(--chart-2))", "hsl(var(--chart-3))", "hsl(var(--chart-4))", "hsl(var(--chart-5))", "#6366f1", "#f59e0b", "#10b981", "#ef4444", "#8b5cf6"];

  const openAnalytics = async (survey: Survey) => {
    setAnalyticsSurvey(survey);
    setAnalyticsLoading(true);
    setView("analytics");
    const [{ data: qs }, { data: resps }] = await Promise.all([
      supabase.from("admin_survey_questions" as any).select("*").eq("survey_id", survey.id).order("sort_order") as any,
      supabase.from("admin_survey_responses" as any).select("*").eq("survey_id", survey.id).order("created_at", { ascending: false }) as any,
    ]);
    setAnalyticsQuestions((qs || []).map((q: any) => ({ ...q, options: Array.isArray(q.options) ? q.options : [] })));
    setAnalyticsResponses(resps || []);
    setAnalyticsLoading(false);
  };

  const refreshAnalytics = async () => {
    if (!analyticsSurvey) return;
    setAnalyticsLoading(true);
    const { data: resps } = await (supabase.from("admin_survey_responses" as any).select("*").eq("survey_id", analyticsSurvey.id).order("created_at", { ascending: false }) as any);
    setAnalyticsResponses(resps || []);
    setAnalyticsLoading(false);
    toast.success("Analytics refreshed");
  };

  const getQuestionAnalytics = (question: any) => {
    const type = question.question_type;
    const allAnswers = analyticsResponses.map(r => r.answers?.[question.id]).filter(a => a !== undefined && a !== "" && a !== null);
    const total = allAnswers.length;

    if (type === "multiple_choice" || type === "single_choice") {
      const counts: Record<string, number> = {};
      question.options.forEach((o: string) => { counts[o] = 0; });
      allAnswers.forEach(a => {
        if (Array.isArray(a)) a.forEach((v: string) => { counts[v] = (counts[v] || 0) + 1; });
        else counts[String(a)] = (counts[String(a)] || 0) + 1;
      });
      return { type: "bar", data: Object.entries(counts).map(([name, value]) => ({ name, value, pct: total ? Math.round((value / total) * 100) : 0 })), total };
    }
    if (type === "yes_no") {
      const yes = allAnswers.filter(a => a === "Yes").length;
      const no = allAnswers.filter(a => a === "No").length;
      return { type: "pie", data: [{ name: "Yes", value: yes }, { name: "No", value: no }], total };
    }
    if (type === "rating") {
      const counts: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
      allAnswers.forEach(a => { counts[Number(a)] = (counts[Number(a)] || 0) + 1; });
      const avg = total ? (allAnswers.reduce((s: number, a: any) => s + Number(a), 0) / total).toFixed(1) : "0";
      return { type: "rating", data: Object.entries(counts).map(([name, value]) => ({ name: `★${name}`, value })), total, avg };
    }
    // text
    return { type: "text", data: allAnswers.map(a => String(a)), total };
  };

  const renderAnalytics = () => {
    if (!analyticsSurvey) return null;
    return (
      <div className="space-y-6 max-w-4xl">
        <button onClick={() => { setView("list"); setAnalyticsSurvey(null); }} className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
          <ArrowLeft className="w-4 h-4" /> Back to Surveys
        </button>

        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-semibold flex items-center gap-2">
              <PieChart className="w-5 h-5 text-primary" /> Survey Analytics
            </h3>
            <p className="text-sm text-muted-foreground">{analyticsSurvey.title} — {analyticsResponses.length} total responses</p>
          </div>
          <Button size="sm" variant="outline" onClick={refreshAnalytics} disabled={analyticsLoading} className="gap-1.5">
            <RefreshCw className={`w-3.5 h-3.5 ${analyticsLoading ? "animate-spin" : ""}`} /> Refresh
          </Button>
        </div>

        {/* Summary cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Card className="border-border/60">
            <CardContent className="p-4 text-center">
              <p className="text-2xl font-bold">{analyticsResponses.length}</p>
              <p className="text-xs text-muted-foreground">Total Responses</p>
            </CardContent>
          </Card>
          <Card className="border-border/60">
            <CardContent className="p-4 text-center">
              <p className="text-2xl font-bold">{analyticsQuestions.length}</p>
              <p className="text-xs text-muted-foreground">Questions</p>
            </CardContent>
          </Card>
          <Card className="border-border/60">
            <CardContent className="p-4 text-center">
              <p className="text-2xl font-bold">{analyticsResponses.filter(r => r.respondent_email).length}</p>
              <p className="text-xs text-muted-foreground">With Email</p>
            </CardContent>
          </Card>
          <Card className="border-border/60">
            <CardContent className="p-4 text-center">
              <p className="text-2xl font-bold">
                {analyticsResponses.length > 0 ? new Date(analyticsResponses[0].created_at).toLocaleDateString() : "—"}
              </p>
              <p className="text-xs text-muted-foreground">Latest Response</p>
            </CardContent>
          </Card>
        </div>

        {analyticsLoading ? (
          <p className="text-sm text-muted-foreground text-center py-8">Loading analytics...</p>
        ) : analyticsResponses.length === 0 ? (
          <p className="text-sm text-muted-foreground italic text-center py-8">No responses yet. Share your survey to start collecting data.</p>
        ) : (
          <div className="space-y-5">
            {analyticsQuestions.map((q, qIdx) => {
              const analytics = getQuestionAnalytics(q);
              return (
                <Card key={q.id} className="border-border/60">
                  <CardHeader className="pb-2 pt-4 px-4">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-primary bg-primary/10 px-2 py-0.5 rounded">Q{qIdx + 1}</span>
                      <CardTitle className="text-sm font-medium">{q.question}</CardTitle>
                    </div>
                    <p className="text-xs text-muted-foreground">{analytics.total} answer{analytics.total !== 1 ? "s" : ""} · {q.question_type.replace("_", " ")}</p>
                  </CardHeader>
                  <CardContent className="px-4 pb-4">
                    {(analytics.type === "bar") && (
                      <div className="space-y-3">
                        <ResponsiveContainer width="100%" height={Math.max(120, analytics.data.length * 40)}>
                          <BarChart data={analytics.data} layout="vertical" margin={{ left: 0, right: 30 }}>
                            <XAxis type="number" hide />
                            <YAxis type="category" dataKey="name" width={140} tick={{ fontSize: 12 }} />
                            <Tooltip formatter={(v: number) => [`${v} responses`, "Count"]} />
                            <Bar dataKey="value" radius={[0, 6, 6, 0]}>
                              {analytics.data.map((_: any, i: number) => (
                                <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                              ))}
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                        <div className="flex flex-wrap gap-2">
                          {analytics.data.map((d: any, i: number) => (
                            <span key={i} className="text-xs bg-muted px-2 py-1 rounded">
                              {d.name}: <strong>{d.value}</strong> ({d.pct}%)
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {analytics.type === "pie" && (
                      <div className="flex items-center gap-6">
                        <ResponsiveContainer width={140} height={140}>
                          <RechartsPie>
                            <Pie data={analytics.data} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={30} outerRadius={60} paddingAngle={3}>
                              <Cell fill="hsl(var(--chart-2))" />
                              <Cell fill="hsl(var(--chart-5))" />
                            </Pie>
                            <Tooltip />
                          </RechartsPie>
                        </ResponsiveContainer>
                        <div className="space-y-2">
                          {analytics.data.map((d: any, i: number) => (
                            <div key={i} className="flex items-center gap-2 text-sm">
                              <span className="w-3 h-3 rounded-full" style={{ backgroundColor: i === 0 ? "hsl(var(--chart-2))" : "hsl(var(--chart-5))" }} />
                              <span>{d.name}: <strong>{d.value}</strong> ({analytics.total ? Math.round((d.value / analytics.total) * 100) : 0}%)</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {analytics.type === "rating" && (
                      <div className="space-y-3">
                        <div className="flex items-center gap-3">
                          <span className="text-3xl font-bold text-primary">{analytics.avg}</span>
                          <span className="text-sm text-muted-foreground">average rating out of 5</span>
                        </div>
                        <ResponsiveContainer width="100%" height={120}>
                          <BarChart data={analytics.data} margin={{ left: 0, right: 10 }}>
                            <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                            <YAxis hide />
                            <Tooltip formatter={(v: number) => [`${v} responses`, "Count"]} />
                            <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                              {analytics.data.map((_: any, i: number) => (
                                <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                              ))}
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    )}

                    {analytics.type === "text" && (
                      <div className="space-y-1.5 max-h-[200px] overflow-y-auto">
                        {(analytics.data as any[]).slice(0, 20).map((text: any, i: number) => (
                          <div key={i} className="text-sm bg-muted/50 rounded px-3 py-1.5">"{String(text)}"</div>
                        ))}
                        {analytics.data.length > 20 && (
                          <p className="text-xs text-muted-foreground">...and {analytics.data.length - 20} more</p>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  if (view === "create" || view === "edit") return renderForm();
  if (view === "responses") return renderResponses();
  if (view === "analytics") return renderAnalytics();

  // List view
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold flex items-center gap-2"><ClipboardList className="w-5 h-5" /> Surveys</h3>
        <Button size="sm" onClick={() => { resetForm(); setView("create"); }}><Plus className="w-4 h-4 mr-1" /> New Survey</Button>
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading...</p>
      ) : surveys.length === 0 ? (
        <p className="text-sm text-muted-foreground italic">No surveys created yet.</p>
      ) : (
        <div className="space-y-3">
          {surveys.map(s => (
            <Card key={s.id} className="border-border/60">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <h4 className="font-medium truncate">{s.title || "Untitled"}</h4>
                      {!s.is_active && <span className="text-[10px] bg-muted text-muted-foreground px-1.5 py-0.5 rounded">Inactive</span>}
                    </div>
                    {s.description && <p className="text-sm text-muted-foreground truncate">{s.description}</p>}
                    <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                      <span>{s.response_count || 0} responses</span>
                      <span>{new Date(s.created_at).toLocaleDateString()}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0 ml-3">
                    <Button variant="ghost" size="icon" title="Copy survey link" onClick={() => copySurveyLink(s.id)}>
                      <Copy className="w-4 h-4" />
                    </Button>
                    <Button variant="ghost" size="icon" title="Copy HTML email button" onClick={() => copySurveyHtmlButton(s)}>
                      <ClipboardList className="w-4 h-4" />
                    </Button>
                    <Button variant="ghost" size="icon" title="View responses" onClick={() => openResponses(s)}>
                      <BarChart3 className="w-4 h-4" />
                    </Button>
                    <Button variant="ghost" size="icon" title="Survey analytics" onClick={() => openAnalytics(s)}>
                      <PieChart className="w-4 h-4" />
                    </Button>
                    <Button variant="ghost" size="icon" title={s.locked ? "Unlock" : "Lock"} onClick={() => toggleLock(s)}>
                      {s.locked ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
                    </Button>
                    {!s.locked && (
                      <>
                        <Button variant="ghost" size="icon" onClick={() => openEdit(s)}>
                          <Eye className="w-4 h-4" />
                        </Button>
                        <Button variant="ghost" size="icon" className="text-destructive/60 hover:text-destructive" onClick={() => requestDelete(s.id)}>
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      <DeleteConfirmDialog open={deleteOpen} onOpenChange={(v) => { if (!v) cancelDelete(); }} onConfirm={() => confirmDelete(deleteSurvey)} />
    </div>
  );
};

export default AdminSurveysSection;
