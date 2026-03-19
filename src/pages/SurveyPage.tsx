import React, { useState, useEffect } from "react";
import { useParams, Link, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { CheckCircle2, ClipboardList } from "lucide-react";

const SurveyPage = () => {
  const { surveyId } = useParams<{ surveyId: string }>();
  const [searchParams] = useSearchParams();
  const [survey, setSurvey] = useState<any>(null);
  const [questions, setQuestions] = useState<any[]>([]);
  const [answers, setAnswers] = useState<Record<string, any>>({});
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!surveyId) return;
    const load = async () => {
      const [{ data: s }, { data: qs }] = await Promise.all([
        supabase.from("admin_surveys" as any).select("*").eq("id", surveyId).eq("is_active", true).single() as any,
        supabase.from("admin_survey_questions" as any).select("*").eq("survey_id", surveyId).order("sort_order") as any,
      ]);
      if (!s) { setError("Survey not found or no longer active."); setLoading(false); return; }
      setSurvey(s);
      setQuestions((qs || []).map((q: any) => ({ ...q, options: Array.isArray(q.options) ? q.options : [] })));
      // Pre-fill from URL params (e.g. ?q=questionId&a=answer)
      const prefillQ = searchParams.get("q");
      const prefillA = searchParams.get("a");
      if (prefillQ && prefillA) {
        const matchedQ = (qs || []).find((q: any) => q.id === prefillQ);
        if (matchedQ) {
          const qType = matchedQ.question_type;
          if (qType === "rating") {
            setAnswers({ [prefillQ]: parseInt(prefillA) || prefillA });
          } else if (qType === "multiple_choice") {
            setAnswers({ [prefillQ]: [prefillA] });
          } else {
            setAnswers({ [prefillQ]: prefillA });
          }
        }
      }
      setLoading(false);
    load();
  }, [surveyId]);

  const setAnswer = (questionId: string, value: any) => {
    setAnswers(prev => ({ ...prev, [questionId]: value }));
  };

  const toggleMultiChoice = (questionId: string, option: string) => {
    setAnswers(prev => {
      const current = Array.isArray(prev[questionId]) ? prev[questionId] : [];
      return { ...prev, [questionId]: current.includes(option) ? current.filter((o: string) => o !== option) : [...current, option] };
    });
  };

  const handleSubmit = async () => {
    // Validate required
    for (const q of questions) {
      if (q.required) {
        const a = answers[q.id];
        if (a === undefined || a === "" || (Array.isArray(a) && a.length === 0)) {
          toast.error(`Please answer: "${q.question}"`);
          return;
        }
      }
    }

    setSubmitting(true);
    const { error: err } = await (supabase.from("admin_survey_responses" as any).insert({
      survey_id: surveyId,
      respondent_email: email.trim().toLowerCase(),
      answers,
    } as any) as any);

    if (err) {
      toast.error("Failed to submit. Please try again.");
      setSubmitting(false);
      return;
    }

    setSubmitted(true);
    setSubmitting(false);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <p className="text-muted-foreground">Loading survey...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background px-4">
        <Card className="max-w-md w-full">
          <CardContent className="p-8 text-center space-y-4">
            <ClipboardList className="w-12 h-12 mx-auto text-muted-foreground" />
            <h2 className="text-xl font-semibold">{error}</h2>
            <Link to="/" className="text-sm text-primary hover:underline">Go to homepage</Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background px-4">
        <Card className="max-w-md w-full">
          <CardContent className="p-8 text-center space-y-4">
            <CheckCircle2 className="w-16 h-16 mx-auto text-green-500" />
            <h2 className="text-2xl font-bold">Thank You!</h2>
            <p className="text-muted-foreground">Your response has been recorded. We appreciate your feedback.</p>
            <Link to="/" className="text-sm text-primary hover:underline">Go to homepage</Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background py-8 px-4">
      <div className="max-w-2xl mx-auto space-y-6">
        {/* Header */}
        <div className="text-center space-y-2">
          <ClipboardList className="w-10 h-10 mx-auto text-primary" />
          <h1 className="text-2xl font-bold">{survey.title}</h1>
          {survey.description && <p className="text-muted-foreground">{survey.description}</p>}
        </div>

        {/* Email (optional) */}
        <div>
          <label className="text-sm font-medium text-muted-foreground">Your email (optional)</label>
          <Input value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" className="mt-1" />
        </div>

        {/* Questions */}
        <div className="space-y-5">
          {questions.map((q, qIdx) => (
            <Card key={q.id} className="border-border/60">
              <CardContent className="p-5 space-y-3">
                <div className="flex items-start gap-2">
                  <span className="text-xs font-bold text-primary bg-primary/10 px-2 py-0.5 rounded mt-0.5">{qIdx + 1}</span>
                  <div className="flex-1">
                    <p className="font-medium">{q.question}{q.required && <span className="text-destructive ml-1">*</span>}</p>
                  </div>
                </div>

                {/* Multiple Choice */}
                {q.question_type === "multiple_choice" && (
                  <div className="space-y-2 pl-6">
                    {q.options.map((opt: string, oIdx: number) => {
                      const selected = Array.isArray(answers[q.id]) && answers[q.id].includes(opt);
                      return (
                        <button key={oIdx} onClick={() => toggleMultiChoice(q.id, opt)}
                          className={`w-full text-left px-4 py-2.5 rounded-lg border text-sm transition-all ${selected ? "border-primary bg-primary/10 text-foreground font-medium" : "border-border hover:border-primary/50 hover:bg-muted/50"}`}>
                          {opt}
                        </button>
                      );
                    })}
                    <p className="text-xs text-muted-foreground">Select all that apply</p>
                  </div>
                )}

                {/* Single Choice */}
                {q.question_type === "single_choice" && (
                  <div className="space-y-2 pl-6">
                    {q.options.map((opt: string, oIdx: number) => {
                      const selected = answers[q.id] === opt;
                      return (
                        <button key={oIdx} onClick={() => setAnswer(q.id, opt)}
                          className={`w-full text-left px-4 py-2.5 rounded-lg border text-sm transition-all ${selected ? "border-primary bg-primary/10 text-foreground font-medium" : "border-border hover:border-primary/50 hover:bg-muted/50"}`}>
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Yes / No */}
                {q.question_type === "yes_no" && (
                  <div className="flex gap-3 pl-6">
                    {["Yes", "No"].map(v => {
                      const selected = answers[q.id] === v;
                      return (
                        <button key={v} onClick={() => setAnswer(q.id, v)}
                          className={`px-6 py-2.5 rounded-lg border text-sm font-medium transition-all ${selected ? "border-primary bg-primary/10" : "border-border hover:border-primary/50 hover:bg-muted/50"}`}>
                          {v}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Rating */}
                {q.question_type === "rating" && (
                  <div className="flex gap-2 pl-6">
                    {[1, 2, 3, 4, 5].map(n => {
                      const selected = answers[q.id] === n;
                      return (
                        <button key={n} onClick={() => setAnswer(q.id, n)}
                          className={`w-11 h-11 rounded-lg border text-sm font-bold transition-all ${selected ? "border-primary bg-primary text-primary-foreground" : "border-border hover:border-primary/50 hover:bg-muted/50"}`}>
                          {n}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Free Text */}
                {q.question_type === "text" && (
                  <div className="pl-6">
                    <Textarea value={answers[q.id] || ""} onChange={e => setAnswer(q.id, e.target.value)} placeholder="Type your answer..." rows={3} />
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="text-center pt-2 pb-8">
          <Button size="lg" onClick={handleSubmit} disabled={submitting} className="px-10">
            {submitting ? "Submitting..." : "Submit Survey"}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default SurveyPage;
