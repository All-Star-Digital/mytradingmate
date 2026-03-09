import { useState, useCallback } from "react";
import { Film, Plus, Pencil, Trash2, GripVertical, Clock, Shuffle, Music, Volume2, VolumeX, Type, Clapperboard, Sparkles, Save, Play, ChevronDown, ChevronUp, Copy, X, Wand2, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

/* ──────────────── Types ──────────────── */

type TransitionType = "crossfade" | "cut" | "dissolve" | "slide-left" | "slide-right" | "zoom-in" | "fade-black";

interface Slide {
  id: string;
  title: string;
  script: string;
  duration: number;
  transition: TransitionType;
  transitionDuration: number;
  notes: string;
}

interface ProjectSettings {
  name: string;
  resolution: "1920x1080" | "1080x1920" | "1080x1080";
  musicFadeIn: number;
  musicFadeOut: number;
  musicVolume: number;
  voiceoverNotes: string;
  colorGrade: string;
  endCard: boolean;
  endCardText: string;
  watermark: boolean;
}

interface SavedProject {
  id: string;
  name: string;
  slides: Slide[];
  settings: ProjectSettings;
  updatedAt: string;
}

const TRANSITIONS: { value: TransitionType; label: string; icon: string }[] = [
  { value: "crossfade", label: "Cross-fade", icon: "🔀" },
  { value: "cut", label: "Hard Cut", icon: "✂️" },
  { value: "dissolve", label: "Dissolve", icon: "💫" },
  { value: "slide-left", label: "Slide Left", icon: "⬅️" },
  { value: "slide-right", label: "Slide Right", icon: "➡️" },
  { value: "zoom-in", label: "Zoom In", icon: "🔍" },
  { value: "fade-black", label: "Fade to Black", icon: "🌑" },
];

const RESOLUTIONS = [
  { value: "1920x1080", label: "1920×1080 (Landscape)" },
  { value: "1080x1920", label: "1080×1920 (Portrait / Reels)" },
  { value: "1080x1080", label: "1080×1080 (Square)" },
];

const COLOR_GRADES = [
  { value: "none", label: "None" },
  { value: "cinematic", label: "🎬 Cinematic" },
  { value: "warm", label: "☀️ Warm" },
  { value: "cool", label: "❄️ Cool" },
  { value: "noir", label: "🖤 Noir" },
  { value: "vintage", label: "📷 Vintage" },
];

const STORAGE_KEY = "video_edit_projects";

const defaultSlide = (): Slide => ({
  id: crypto.randomUUID(),
  title: "",
  script: "",
  duration: 4,
  transition: "crossfade",
  transitionDuration: 700,
  notes: "",
});

const defaultSettings = (): ProjectSettings => ({
  name: "",
  resolution: "1920x1080",
  musicFadeIn: 2,
  musicFadeOut: 3,
  musicVolume: 70,
  voiceoverNotes: "",
  colorGrade: "none",
  endCard: true,
  endCardText: "mytradingmate.com",
  watermark: false,
});

/* ──────────────── Component ──────────────── */

interface SlideshowVideo {
  id: string;
  title: string;
  description: string;
  file_name: string;
  created_at: string;
}

interface VideoEditStudioProps {
  onRequestAI?: (prompt: string) => void;
  slideshowVideos?: SlideshowVideo[];
}

const VideoEditStudio = ({ onRequestAI, slideshowVideos = [] }: VideoEditStudioProps) => {
  const [slides, setSlides] = useState<Slide[]>([defaultSlide()]);
  const [settings, setSettings] = useState<ProjectSettings>(defaultSettings());
  const [activeSlideId, setActiveSlideId] = useState<string | null>(null);
  const [savedProjects, setSavedProjects] = useState<SavedProject[]>(() => {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); } catch { return []; }
  });
  const [showSettings, setShowSettings] = useState(true);
  const [showSaved, setShowSaved] = useState(false);
  const [mode, setMode] = useState<"create" | "edit">("create");
  const [currentProjectId, setCurrentProjectId] = useState<string | null>(null);

  // AI Prompt state
  const [promptText, setPromptText] = useState("");
  const [promptMode, setPromptMode] = useState<"create" | "edit">("create");
  const [generating, setGenerating] = useState(false);

  const totalDuration = slides.reduce((a, s) => a + s.duration, 0);

  /* ── Slide CRUD ── */
  const addSlide = () => {
    const ns = defaultSlide();
    setSlides(prev => [...prev, ns]);
    setActiveSlideId(ns.id);
  };

  const removeSlide = (id: string) => {
    if (slides.length <= 1) return;
    setSlides(prev => prev.filter(s => s.id !== id));
    if (activeSlideId === id) setActiveSlideId(null);
  };

  const updateSlide = (id: string, patch: Partial<Slide>) => {
    setSlides(prev => prev.map(s => s.id === id ? { ...s, ...patch } : s));
  };

  const moveSlide = (idx: number, dir: -1 | 1) => {
    const t = idx + dir;
    if (t < 0 || t >= slides.length) return;
    setSlides(prev => {
      const next = [...prev];
      [next[idx], next[t]] = [next[t], next[idx]];
      return next;
    });
  };

  const duplicateSlide = (slide: Slide) => {
    const ns = { ...slide, id: crypto.randomUUID(), title: slide.title + " (copy)" };
    setSlides(prev => [...prev, ns]);
    setActiveSlideId(ns.id);
  };

  /* ── Save / Load ── */
  const saveProject = () => {
    const name = settings.name.trim() || `Project ${savedProjects.length + 1}`;
    if (currentProjectId) {
      // Update existing project
      const next = savedProjects.map(p =>
        p.id === currentProjectId
          ? { ...p, name, slides, settings: { ...settings, name }, updatedAt: new Date().toISOString() }
          : p
      );
      setSavedProjects(next);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      toast({ title: "Project updated!", description: `"${name}" saved with ${slides.length} slides` });
    } else {
      const project: SavedProject = {
        id: crypto.randomUUID(),
        name,
        slides,
        settings: { ...settings, name },
        updatedAt: new Date().toISOString(),
      };
      setCurrentProjectId(project.id);
      const next = [project, ...savedProjects];
      setSavedProjects(next);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      toast({ title: "Project saved!", description: `"${name}" saved with ${slides.length} slides` });
    }
  };

  const loadProject = (project: SavedProject) => {
    setSlides(project.slides);
    setSettings(project.settings);
    setActiveSlideId(null);
    setMode("edit");
    setCurrentProjectId(project.id);
    toast({ title: "Project loaded", description: project.name });
  };

  const deleteProject = (id: string) => {
    const next = savedProjects.filter(p => p.id !== id);
    setSavedProjects(next);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    if (currentProjectId === id) setCurrentProjectId(null);
    toast({ title: "Project deleted" });
  };

  const newProject = () => {
    setSlides([defaultSlide()]);
    setSettings(defaultSettings());
    setActiveSlideId(null);
    setMode("create");
    setCurrentProjectId(null);
  };

  /* ── AI Prompt Generation ── */
  const handleGenerateFromPrompt = async () => {
    if (!promptText.trim() || generating) return;
    setGenerating(true);

    try {
      const body: any = { prompt: promptText.trim() };

      // If editing, send current project for context
      if (promptMode === "edit") {
        body.existingProject = { slides, settings };
      }

      const { data, error } = await supabase.functions.invoke("video-project-gen", { body });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      const project = data.project;
      if (!project?.slides?.length) throw new Error("AI returned an empty project");

      // Apply the generated project
      const newSlides: Slide[] = project.slides.map((s: any) => ({
        id: crypto.randomUUID(),
        title: s.title || "",
        script: s.script || "",
        duration: s.duration || 4,
        transition: s.transition || "crossfade",
        transitionDuration: s.transitionDuration || 700,
        notes: s.notes || "",
      }));

      setSlides(newSlides);
      setSettings(prev => ({
        ...prev,
        name: project.name || prev.name,
        resolution: project.resolution || prev.resolution,
        colorGrade: project.colorGrade || prev.colorGrade,
        musicVolume: project.musicVolume ?? prev.musicVolume,
        musicFadeIn: project.musicFadeIn ?? prev.musicFadeIn,
        musicFadeOut: project.musicFadeOut ?? prev.musicFadeOut,
        voiceoverNotes: project.voiceoverNotes || prev.voiceoverNotes,
        endCard: project.endCard ?? prev.endCard,
        endCardText: project.endCardText || prev.endCardText,
      }));
      setActiveSlideId(null);
      setMode(promptMode === "edit" ? "edit" : "create");

      toast({
        title: promptMode === "edit" ? "✨ Project Updated" : "✨ Project Generated",
        description: `${newSlides.length} slides created from your prompt`,
      });
      setPromptText("");
    } catch (err: any) {
      console.error("AI generate error:", err);
      toast({ title: "Generation failed", description: err.message || "Please try again", variant: "destructive" });
    } finally {
      setGenerating(false);
    }
  };

  /* ── AI helpers (chat-based) ── */
  const askAIForScript = () => {
    const prompt = `Write a professional video script for a ${totalDuration}-second promo video with ${slides.length} slides for MyTradingMate trading app. Slides: ${slides.map((s, i) => `Slide ${i + 1}: "${s.title || "Untitled"}" (${s.duration}s)`).join(", ")}. Include voiceover text per slide and timing cues.`;
    onRequestAI?.(prompt);
  };

  const askAIForDirection = () => {
    const prompt = `Give creative direction for a ${settings.resolution} promo video, ${totalDuration}s long, ${slides.length} slides. Suggest transition types, music mood, pacing, color grading, and any visual effects for a professional trading app promotional video.`;
    onRequestAI?.(prompt);
  };

  /* ── Export summary ── */
  const copyEditBrief = () => {
    const brief = [
      `📋 VIDEO EDIT BRIEF: ${settings.name || "Untitled Project"}`,
      `Resolution: ${settings.resolution} | Total: ${totalDuration}s | Slides: ${slides.length}`,
      `Color Grade: ${settings.colorGrade} | End Card: ${settings.endCard ? settings.endCardText : "None"}`,
      `Music: Vol ${settings.musicVolume}% | Fade In: ${settings.musicFadeIn}s | Fade Out: ${settings.musicFadeOut}s`,
      settings.voiceoverNotes ? `\nVoiceover Notes: ${settings.voiceoverNotes}` : "",
      `\n${"─".repeat(40)}`,
      ...slides.map((s, i) => [
        `\nSlide ${i + 1}: ${s.title || "Untitled"} (${s.duration}s)`,
        `Transition: ${s.transition} (${s.transitionDuration}ms)`,
        s.script ? `Script: "${s.script}"` : "",
        s.notes ? `Notes: ${s.notes}` : "",
      ].filter(Boolean).join("\n")),
    ].filter(Boolean).join("\n");
    navigator.clipboard.writeText(brief);
    toast({ title: "Edit brief copied!", description: "Paste into any editor or share with your team" });
  };

  const activeSlide = slides.find(s => s.id === activeSlideId);

  return (
    <div className="space-y-4">
      {/* ── AI Prompt Box ── */}
      <div className="bg-gradient-to-br from-primary/5 to-primary/10 border border-primary/20 rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Wand2 className="w-4 h-4 text-primary" />
            <h4 className="text-sm font-semibold text-foreground">AI Video Project Generator</h4>
          </div>
          <div className="flex items-center gap-1 bg-muted rounded-lg p-0.5">
            <button
              onClick={() => setPromptMode("create")}
              className={cn(
                "px-3 py-1 rounded-md text-xs font-medium transition-all",
                promptMode === "create" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
              )}
            >
              Create New
            </button>
            <button
              onClick={() => setPromptMode("edit")}
              className={cn(
                "px-3 py-1 rounded-md text-xs font-medium transition-all",
                promptMode === "edit" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
              )}
            >
              Edit Current
            </button>
          </div>
        </div>
        <p className="text-xs text-muted-foreground">
          {promptMode === "create"
            ? "Describe the video you want to create and AI will generate a complete project with slides, scripts, transitions, and settings."
            : "Describe what changes you want to make to the current project. AI will modify slides, scripts, and settings accordingly."}
        </p>
        <Textarea
          value={promptText}
          onChange={e => setPromptText(e.target.value)}
          placeholder={promptMode === "create"
            ? "e.g. Create a 30-second cinematic promo for MyTradingMate showing the dashboard, trade journal, and risk calculator. Use dramatic transitions, warm color grading, and include voiceover scripts for each slide."
            : "e.g. Make the transitions more dynamic, add a new slide about the mobile app, shorten slide 3 to 3 seconds, change color grade to noir..."}
          rows={3}
          className="min-h-0 resize-none text-sm bg-background/50"
          disabled={generating}
        />
        <div className="flex items-center justify-between">
          <span className="text-[10px] text-muted-foreground">
            {promptMode === "edit" && `Current project: ${slides.length} slides, ${totalDuration}s`}
          </span>
          <Button
            size="sm"
            onClick={handleGenerateFromPrompt}
            disabled={!promptText.trim() || generating}
            className="gap-1.5"
          >
            {generating ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Generating...
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                {promptMode === "create" ? "Generate Project" : "Apply Changes"}
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Top bar */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={newProject} className="gap-1.5">
            <Plus className="w-3.5 h-3.5" /> New Project
          </Button>
          <Button variant="outline" size="sm" onClick={() => setShowSaved(!showSaved)} className="gap-1.5">
            <Film className="w-3.5 h-3.5" /> Saved ({savedProjects.length})
          </Button>
          {/* Project selector dropdown */}
          {(savedProjects.length > 0 || slideshowVideos.length > 0) && (
            <div className="relative">
              <select
                value={currentProjectId || ""}
                onChange={e => {
                  const val = e.target.value;
                  const proj = savedProjects.find(p => p.id === val);
                  if (proj) {
                    loadProject(proj);
                    return;
                  }
                  // Load slideshow video as a single-slide project
                  const sv = slideshowVideos.find(v => v.id === val);
                  if (sv) {
                    const slide = { ...defaultSlide(), title: sv.title, notes: sv.description };
                    setSlides([slide]);
                    setSettings(prev => ({ ...prev, name: sv.title }));
                    setActiveSlideId(null);
                    setMode("edit");
                    setCurrentProjectId(sv.id);
                    toast({ title: "Slideshow loaded", description: sv.title });
                  }
                }}
                className="bg-muted border border-border rounded-lg px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 min-w-[160px]"
              >
                <option value="" disabled>Load saved project…</option>
                {savedProjects.length > 0 && (
                  <optgroup label="Edit Studio Projects">
                    {savedProjects.map(p => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.slides.length} slides)
                      </option>
                    ))}
                  </optgroup>
                )}
                {slideshowVideos.length > 0 && (
                  <optgroup label="Saved Slideshows">
                    {slideshowVideos.map(v => (
                      <option key={v.id} value={v.id}>
                        {v.title || v.file_name}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </div>
          )}
        </div>
        <div className="flex items-center gap-2">
          {onRequestAI && (
            <Button variant="outline" size="sm" onClick={askAIForDirection} className="gap-1.5 text-primary border-primary/30">
              <Sparkles className="w-3.5 h-3.5" /> AI Direction
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={copyEditBrief} className="gap-1.5">
            <Copy className="w-3.5 h-3.5" /> Copy Brief
          </Button>
          <Button size="sm" onClick={saveProject} className="gap-1.5">
            <Save className="w-3.5 h-3.5" /> Save Project
          </Button>
        </div>
      </div>

      {/* Saved projects drawer */}
      {showSaved && savedProjects.length > 0 && (
        <div className="bg-muted/30 border border-border rounded-xl p-3 space-y-2 animate-fade-in">
          <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Saved Projects</h4>
          <div className="grid gap-2">
            {savedProjects.map(p => (
              <div key={p.id} className={cn(
                "flex items-center justify-between gap-2 p-2 bg-card border rounded-lg hover:border-primary/30 transition-colors",
                currentProjectId === p.id ? "border-primary ring-1 ring-primary/20" : "border-border"
              )}>
                <button onClick={() => loadProject(p)} className="flex-1 text-left min-w-0">
                  <p className="text-sm font-medium text-foreground truncate">{p.name}</p>
                  <p className="text-[10px] text-muted-foreground">{p.slides.length} slides · {new Date(p.updatedAt).toLocaleDateString()}</p>
                </button>
                <button onClick={() => deleteProject(p.id)} className="p-1 text-muted-foreground hover:text-destructive transition-colors shrink-0">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Project settings */}
      <div className="bg-muted/20 border border-border rounded-xl overflow-hidden">
        <button onClick={() => setShowSettings(!showSettings)} className="w-full flex items-center justify-between px-4 py-3 hover:bg-muted/30 transition-colors">
          <div className="flex items-center gap-2">
            <Clapperboard className="w-4 h-4 text-primary" />
            <span className="text-sm font-semibold text-foreground">Project Settings</span>
            <span className="px-2 py-0.5 rounded-full text-[10px] bg-primary/10 text-primary font-medium">{mode === "create" ? "New" : "Editing"}</span>
          </div>
          {showSettings ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
        </button>
        {showSettings && (
          <div className="px-4 pb-4 space-y-3 border-t border-border pt-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">Project Name</label>
                <input value={settings.name} onChange={e => setSettings(s => ({ ...s, name: e.target.value }))}
                  placeholder="My Promo Video" className="w-full bg-muted border border-border rounded-lg px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50" />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">Resolution</label>
                <select value={settings.resolution} onChange={e => setSettings(s => ({ ...s, resolution: e.target.value as any }))}
                  className="w-full bg-muted border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50">
                  {RESOLUTIONS.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">Color Grade</label>
                <select value={settings.colorGrade} onChange={e => setSettings(s => ({ ...s, colorGrade: e.target.value }))}
                  className="w-full bg-muted border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50">
                  {COLOR_GRADES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                </select>
              </div>
            </div>

            {/* Music controls */}
            <div className="space-y-1">
              <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                <Music className="w-3 h-3" /> Music & Audio
              </label>
              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] text-muted-foreground">Volume</label>
                  <div className="flex items-center gap-2">
                    {settings.musicVolume === 0 ? <VolumeX className="w-3.5 h-3.5 text-muted-foreground" /> : <Volume2 className="w-3.5 h-3.5 text-primary" />}
                    <input type="range" min={0} max={100} value={settings.musicVolume}
                      onChange={e => setSettings(s => ({ ...s, musicVolume: Number(e.target.value) }))}
                      className="flex-1 accent-primary h-1.5" />
                    <span className="text-[10px] text-muted-foreground w-8 text-right">{settings.musicVolume}%</span>
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] text-muted-foreground">Fade In</label>
                  <div className="flex items-center gap-1.5">
                    <input type="number" min={0} max={10} step={0.5} value={settings.musicFadeIn}
                      onChange={e => setSettings(s => ({ ...s, musicFadeIn: Number(e.target.value) }))}
                      className="w-full bg-muted border border-border rounded px-2 py-1.5 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none" />
                    <span className="text-[10px] text-muted-foreground shrink-0">sec</span>
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] text-muted-foreground">Fade Out</label>
                  <div className="flex items-center gap-1.5">
                    <input type="number" min={0} max={10} step={0.5} value={settings.musicFadeOut}
                      onChange={e => setSettings(s => ({ ...s, musicFadeOut: Number(e.target.value) }))}
                      className="w-full bg-muted border border-border rounded px-2 py-1.5 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none" />
                    <span className="text-[10px] text-muted-foreground shrink-0">sec</span>
                  </div>
                </div>
              </div>
            </div>

            {/* End card & extras */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="flex items-center gap-2 text-[10px] font-medium text-muted-foreground uppercase tracking-wider cursor-pointer">
                  <input type="checkbox" checked={settings.endCard} onChange={e => setSettings(s => ({ ...s, endCard: e.target.checked }))}
                    className="rounded border-border accent-primary" />
                  End Card
                </label>
                {settings.endCard && (
                  <input value={settings.endCardText} onChange={e => setSettings(s => ({ ...s, endCardText: e.target.value }))}
                    placeholder="End card text" className="w-full bg-muted border border-border rounded px-2 py-1.5 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary" />
                )}
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">Voiceover Notes</label>
                <Textarea value={settings.voiceoverNotes} onChange={e => setSettings(s => ({ ...s, voiceoverNotes: e.target.value }))}
                  placeholder="Tone, pacing, emphasis points..." rows={2} className="min-h-0 resize-none text-sm" />
              </div>
            </div>

            {/* Save button for settings section */}
            <div className="flex justify-end pt-2 border-t border-border">
              <Button size="sm" onClick={saveProject} className="gap-1.5 text-xs">
                <Save className="w-3.5 h-3.5" /> Save Settings
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Timeline / Slide list */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h4 className="text-sm font-semibold text-foreground">Timeline</h4>
            <span className="px-2 py-0.5 rounded-full text-[10px] bg-muted text-muted-foreground font-medium">
              {slides.length} slides · {totalDuration}s total
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            {onRequestAI && (
              <Button variant="ghost" size="sm" onClick={askAIForScript} className="gap-1.5 text-xs text-primary">
                <Sparkles className="w-3.5 h-3.5" /> AI Script
              </Button>
            )}
            <Button variant="outline" size="sm" onClick={addSlide} className="gap-1.5 text-xs">
              <Plus className="w-3.5 h-3.5" /> Add Slide
            </Button>
          </div>
        </div>

        {/* Visual timeline bar */}
        <div className="flex items-center gap-0.5 h-8 rounded-lg overflow-hidden bg-muted/30 border border-border">
          {slides.map((slide, i) => {
            const pct = (slide.duration / totalDuration) * 100;
            return (
              <button key={slide.id} onClick={() => setActiveSlideId(activeSlideId === slide.id ? null : slide.id)}
                className={cn(
                  "h-full flex items-center justify-center text-[10px] font-medium transition-all relative group",
                  activeSlideId === slide.id
                    ? "bg-primary text-primary-foreground ring-1 ring-primary"
                    : "bg-primary/20 text-primary hover:bg-primary/30"
                )}
                style={{ width: `${Math.max(pct, 5)}%` }}
                title={`${slide.title || `Slide ${i + 1}`} · ${slide.duration}s`}
              >
                <span className="truncate px-1">{i + 1}</span>
              </button>
            );
          })}
        </div>

        {/* Slide cards */}
        <div className="grid gap-2">
          {slides.map((slide, idx) => (
            <div key={slide.id}
              className={cn(
                "border rounded-xl overflow-hidden transition-all",
                activeSlideId === slide.id ? "border-primary bg-card shadow-md" : "border-border bg-card/50 hover:border-primary/30"
              )}
            >
              {/* Slide header */}
              <button onClick={() => setActiveSlideId(activeSlideId === slide.id ? null : slide.id)}
                className="w-full flex items-center gap-2 px-3 py-2.5 text-left">
                <GripVertical className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                <span className="w-6 h-6 rounded-md bg-primary/10 text-primary text-xs font-bold flex items-center justify-center shrink-0">{idx + 1}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground truncate">{slide.title || `Slide ${idx + 1}`}</p>
                  <p className="text-[10px] text-muted-foreground">{slide.duration}s · {TRANSITIONS.find(t => t.value === slide.transition)?.label}</p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button onClick={e => { e.stopPropagation(); moveSlide(idx, -1); }} disabled={idx === 0}
                    className="p-1 text-muted-foreground hover:text-foreground disabled:opacity-30 transition-colors">
                    <ChevronUp className="w-3.5 h-3.5" />
                  </button>
                  <button onClick={e => { e.stopPropagation(); moveSlide(idx, 1); }} disabled={idx === slides.length - 1}
                    className="p-1 text-muted-foreground hover:text-foreground disabled:opacity-30 transition-colors">
                    <ChevronDown className="w-3.5 h-3.5" />
                  </button>
                  <button onClick={e => { e.stopPropagation(); duplicateSlide(slide); }}
                    className="p-1 text-muted-foreground hover:text-foreground transition-colors" title="Duplicate">
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button onClick={e => { e.stopPropagation(); removeSlide(slide.id); }} disabled={slides.length <= 1}
                    className="p-1 text-muted-foreground hover:text-destructive disabled:opacity-30 transition-colors" title="Remove">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </button>

              {/* Expanded editor */}
              {activeSlideId === slide.id && (
                <div className="px-3 pb-3 space-y-3 border-t border-border pt-3 animate-fade-in">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">Slide Title</label>
                      <input value={slide.title} onChange={e => updateSlide(slide.id, { title: e.target.value })}
                        placeholder="e.g. Dashboard Overview" className="w-full bg-muted border border-border rounded-lg px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50" />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                          <Clock className="w-3 h-3" /> Duration
                        </label>
                        <div className="flex items-center gap-1.5">
                          <input type="number" min={1} max={30} step={0.5} value={slide.duration}
                            onChange={e => updateSlide(slide.id, { duration: Number(e.target.value) })}
                            className="w-full bg-muted border border-border rounded px-2 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none" />
                          <span className="text-[10px] text-muted-foreground shrink-0">sec</span>
                        </div>
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">Trans. Speed</label>
                        <div className="flex items-center gap-1.5">
                          <input type="number" min={100} max={2000} step={100} value={slide.transitionDuration}
                            onChange={e => updateSlide(slide.id, { transitionDuration: Number(e.target.value) })}
                            className="w-full bg-muted border border-border rounded px-2 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none" />
                          <span className="text-[10px] text-muted-foreground shrink-0">ms</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Transition picker */}
                  <div className="space-y-1">
                    <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                      <Shuffle className="w-3 h-3" /> Transition
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {TRANSITIONS.map(t => (
                        <button key={t.value} onClick={() => updateSlide(slide.id, { transition: t.value })}
                          className={cn(
                            "px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-all",
                            slide.transition === t.value
                              ? "bg-primary text-primary-foreground border-primary"
                              : "bg-muted text-muted-foreground border-border hover:border-primary/40 hover:text-foreground"
                          )}>
                          {t.icon} {t.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Script */}
                  <div className="space-y-1">
                    <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                      <Type className="w-3 h-3" /> Script / Voiceover
                    </label>
                    <Textarea value={slide.script} onChange={e => updateSlide(slide.id, { script: e.target.value })}
                      placeholder="Write the voiceover or caption text for this slide..."
                      rows={3} className="min-h-0 resize-none text-sm" />
                  </div>

                  {/* Notes */}
                  <div className="space-y-1">
                    <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                      <Pencil className="w-3 h-3" /> Editing Notes
                    </label>
                    <Textarea value={slide.notes} onChange={e => updateSlide(slide.id, { notes: e.target.value })}
                      placeholder="e.g. Zoom into chart area, add subtle glow effect, overlay CTA text..."
                      rows={2} className="min-h-0 resize-none text-sm" />
                  </div>

                  {/* Save button for slide */}
                  <div className="flex justify-end pt-2 border-t border-border">
                    <Button size="sm" onClick={saveProject} className="gap-1.5 text-xs">
                      <Save className="w-3.5 h-3.5" /> Save Slide Changes
                    </Button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Summary footer */}
      <div className="bg-muted/30 border border-border rounded-xl p-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-4 text-xs text-muted-foreground">
            <span className="flex items-center gap-1"><Film className="w-3.5 h-3.5" /> {slides.length} slides</span>
            <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> {totalDuration}s</span>
            <span className="flex items-center gap-1"><Music className="w-3.5 h-3.5" /> Vol {settings.musicVolume}%</span>
            <span>{settings.resolution}</span>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={copyEditBrief} className="gap-1.5 text-xs">
              <Copy className="w-3.5 h-3.5" /> Export Brief
            </Button>
            <Button size="sm" onClick={saveProject} className="gap-1.5 text-xs">
              <Save className="w-3.5 h-3.5" /> Save
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default VideoEditStudio;
