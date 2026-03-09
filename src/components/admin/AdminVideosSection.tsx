import { useState, useEffect, useRef, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Trash2, Upload, Play, Loader2, Film, Copy, Lock, Unlock, Download, Music, Pause, Volume2, PackagePlus, Presentation, Pencil, Check, X, CheckSquare, Square, Layers, ChevronDown, ChevronUp, GripVertical, ArrowUp, ArrowDown, Sparkles, Send, RotateCcw, Clapperboard } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import PromoSlideshow from "./PromoSlideshow";
import PromoExporter from "./PromoExporter";
import VideoEditStudio from "./VideoEditStudio";
import ReactMarkdown from "react-markdown";

import promoClip1 from "@/assets/promo-clip-1-dashboard.mp4";
import promoClip2 from "@/assets/promo-clip-2-journal.mp4";
import promoClip3 from "@/assets/promo-clip-3-features.mp4";
import promoOriginal from "@/assets/mytradingmate-promo.mp4";
import promoClipShot4 from "@/assets/promo-clip-shot-4.mp4";
import promoClipShot5 from "@/assets/promo-clip-shot-5.mp4";
import promoClipShot6 from "@/assets/promo-clip-shot-6.mp4";
import promoClipShot7 from "@/assets/promo-clip-shot-7.mp4";

const BUNDLED_VIDEOS = [
  { url: promoClip1, title: "Dashboard Overview", fileName: "promo-clip-1-dashboard.mp4", description: "Portfolio dashboard with charts and asset allocation" },
  { url: promoClip2, title: "Trade Journal", fileName: "promo-clip-2-journal.mp4", description: "Trade log entries with risk/reward calculator" },
  { url: promoClip3, title: "Features Montage", fileName: "promo-clip-3-features.mp4", description: "DCA, staking, budget, goals & currency converter" },
  { url: promoOriginal, title: "MyTradingMate Promo", fileName: "mytradingmate-promo.mp4", description: "Original cinematic promo video" },
  { url: promoClipShot4, title: "Live Crypto Ticker", fileName: "promo-clip-shot-4.mp4", description: "Live crypto/stock price ticker animation" },
  { url: promoClipShot5, title: "Trade Journal Table", fileName: "promo-clip-shot-5.mp4", description: "Trade journal entries with P&L tracking" },
  { url: promoClipShot6, title: "Trading Goals", fileName: "promo-clip-shot-6.mp4", description: "Trading goals and progress tracking" },
  { url: promoClipShot7, title: "Health Goals", fileName: "promo-clip-shot-7.mp4", description: "Health and wellness goals section" },
];

interface AdminVideo {
  id: string;
  title: string;
  description: string;
  file_name: string;
  file_path: string;
  file_size: number;
  mime_type: string;
  category: string;
  locked: boolean;
  created_at: string;
}

const CATEGORIES = [
  { value: "promo", label: "Promo" },
  { value: "slideshow", label: "Slideshow" },
  { value: "feature", label: "Feature Demo" },
  { value: "tutorial", label: "Tutorial" },
  { value: "social", label: "Social Media" },
  { value: "other", label: "Other" },
];

const AdminVideosSection = () => {
  const { user } = useAuth();
  const [videos, setVideos] = useState<AdminVideo[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const [newCategory, setNewCategory] = useState("promo");
  const [newDescription, setNewDescription] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const [musicPrompt, setMusicPrompt] = useState("Upbeat modern electronic cinematic corporate music, energetic and motivational, perfect for tech product promo video");
  const [musicDuration, setMusicDuration] = useState(30);
  const [generatingMusic, setGeneratingMusic] = useState(false);
  const [musicUrl, setMusicUrl] = useState<string | null>(null);
  const musicAudioRef = useRef<HTMLAudioElement | null>(null);
  const [musicPlaying, setMusicPlaying] = useState(false);
  const [importing, setImporting] = useState(false);
  const [showSlideshow, setShowSlideshow] = useState(false);

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editCategory, setEditCategory] = useState("");

  // Selection / mix state
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [mixName, setMixName] = useState("");
  const [savingMix, setSavingMix] = useState(false);

  // Section collapse & reorder state
  const SECTION_KEYS = ["editStudio", "aiAssistant", "slideshow", "savedSlideshows", "upload", "exporter", "musicGen", "savedMusic", "videos", "mixes"] as const;
  type SectionKey = typeof SECTION_KEYS[number];

  // AI Assistant state (persisted to localStorage)
  const AI_HISTORY_KEY = "video_ai_chat_history";
  type AiMsg = { role: "user" | "assistant"; content: string };
  const [aiMessages, setAiMessages] = useState<AiMsg[]>(() => {
    try { return JSON.parse(localStorage.getItem(AI_HISTORY_KEY) || "[]"); } catch { return []; }
  });

  // Persist AI messages whenever they change
  useEffect(() => {
    if (aiMessages.length > 0) {
      localStorage.setItem(AI_HISTORY_KEY, JSON.stringify(aiMessages));
    }
  }, [aiMessages]);
  const [aiInput, setAiInput] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const aiChatRef = useRef<HTMLDivElement>(null);

  const AI_QUICK_PROMPTS = [
    "Suggest 5 promo video ideas for a trading app",
    "Write a 30-second script for a feature highlight video",
    "What's the best video format for Instagram Reels?",
    "How should I structure a tutorial video?",
    "Suggest a content calendar for video marketing",
  ];

  const sendAiMessage = async (input: string) => {
    if (!input.trim() || aiLoading) return;
    const userMsg: AiMsg = { role: "user", content: input.trim() };
    setAiMessages(prev => [...prev, userMsg]);
    setAiInput("");
    setAiLoading(true);

    const videoContext = `Videos: ${videoItems.length}, Slideshows: ${slideshowVideos.length}, Music tracks: ${musicTracks.length}, Mixes: ${mixItems.length}. Categories: ${[...new Set(videos.map(v => v.category))].join(", ")}.`;

    let assistantSoFar = "";
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const resp = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/video-ai-assistant`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session?.access_token || import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
        },
        body: JSON.stringify({
          messages: [...aiMessages, userMsg],
          videoContext,
        }),
      });

      if (!resp.ok || !resp.body) {
        const errData = await resp.json().catch(() => ({}));
        throw new Error(errData.error || `Request failed (${resp.status})`);
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let textBuffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        textBuffer += decoder.decode(value, { stream: true });

        let newlineIndex: number;
        while ((newlineIndex = textBuffer.indexOf("\n")) !== -1) {
          let line = textBuffer.slice(0, newlineIndex);
          textBuffer = textBuffer.slice(newlineIndex + 1);
          if (line.endsWith("\r")) line = line.slice(0, -1);
          if (line.startsWith(":") || line.trim() === "") continue;
          if (!line.startsWith("data: ")) continue;
          const jsonStr = line.slice(6).trim();
          if (jsonStr === "[DONE]") break;
          try {
            const parsed = JSON.parse(jsonStr);
            const content = parsed.choices?.[0]?.delta?.content as string | undefined;
            if (content) {
              assistantSoFar += content;
              setAiMessages(prev => {
                const last = prev[prev.length - 1];
                if (last?.role === "assistant") {
                  return prev.map((m, i) => i === prev.length - 1 ? { ...m, content: assistantSoFar } : m);
                }
                return [...prev, { role: "assistant", content: assistantSoFar }];
              });
            }
          } catch {
            textBuffer = line + "\n" + textBuffer;
            break;
          }
        }
      }
    } catch (e: any) {
      toast({ title: "AI Assistant error", description: e.message, variant: "destructive" });
      if (!assistantSoFar) {
        setAiMessages(prev => [...prev, { role: "assistant", content: "Sorry, I encountered an error. Please try again." }]);
      }
    }
    setAiLoading(false);
    setTimeout(() => aiChatRef.current?.scrollTo({ top: aiChatRef.current.scrollHeight, behavior: "smooth" }), 100);
  };
  const STORAGE_KEY_COLLAPSE = "video_lib_collapsed";
  const STORAGE_KEY_ORDER = "video_lib_order";

  const [collapsed, setCollapsed] = useState<Record<string, boolean>>(() => {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY_COLLAPSE) || "{}"); } catch { return {}; }
  });
  const [sectionOrder, setSectionOrder] = useState<SectionKey[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY_ORDER) || "null");
      if (Array.isArray(saved) && saved.length === SECTION_KEYS.length) return saved;
    } catch {}
    return [...SECTION_KEYS];
  });
  const [reorderMode, setReorderMode] = useState(false);

  const toggleCollapse = (key: string) => {
    setCollapsed(prev => {
      const next = { ...prev, [key]: !prev[key] };
      localStorage.setItem(STORAGE_KEY_COLLAPSE, JSON.stringify(next));
      return next;
    });
  };

  const moveSection = (key: SectionKey, dir: -1 | 1) => {
    setSectionOrder(prev => {
      const idx = prev.indexOf(key);
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[idx], next[target]] = [next[target], next[idx]];
      localStorage.setItem(STORAGE_KEY_ORDER, JSON.stringify(next));
      return next;
    });
  };

  const startEditing = (video: AdminVideo) => {
    setEditingId(video.id);
    setEditTitle(video.title || video.file_name);
    setEditDescription(video.description || "");
    setEditCategory(video.category || "promo");
  };

  const confirmEdit = async () => {
    if (!editingId || !editTitle.trim()) { setEditingId(null); return; }
    await supabase.from("admin_videos").update({
      title: editTitle.trim(),
      description: editDescription.trim(),
      category: editCategory,
    } as any).eq("id", editingId);
    toast({ title: "Updated successfully" });
    setEditingId(null);
    fetchVideos();
  };

  const cancelEdit = () => setEditingId(null);

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const clearSelection = () => setSelectedIds(new Set());

  const saveMix = async () => {
    if (!user || selectedIds.size === 0) return;
    setSavingMix(true);
    const selectedItems = videos.filter(v => selectedIds.has(v.id));
    const mixData = selectedItems.map(v => ({
      id: v.id,
      title: v.title,
      file_path: v.file_path,
      mime_type: v.mime_type,
      type: v.mime_type === "audio/mpeg" || v.category === "music" ? "music" : "video",
    }));
    // Save as a "mix" entry
    await supabase.from("admin_videos").insert({
      created_by: user.id,
      title: mixName.trim() || `Mix – ${new Date().toLocaleDateString()}`,
      description: JSON.stringify(mixData),
      file_name: "mix-playlist.json",
      file_path: `mix-${crypto.randomUUID()}.json`,
      file_size: 0,
      mime_type: "application/json",
      category: "mix",
    } as any);
    toast({ title: "Mix saved!", description: `${selectedItems.length} items combined` });
    setSavingMix(false);
    setSelectedIds(new Set());
    setMixName("");
    fetchVideos();
  };

  useEffect(() => {
    fetchVideos();
  }, []);

  const fetchVideos = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("admin_videos")
      .select("*")
      .order("created_at", { ascending: false });
    setVideos((data as AdminVideo[]) || []);
    setLoading(false);
  };

  const getPublicUrl = (filePath: string) => {
    const { data } = supabase.storage.from("admin-videos").getPublicUrl(filePath);
    return data.publicUrl;
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    if (!file.type.startsWith("video/")) {
      toast({ title: "Only video files allowed", variant: "destructive" });
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      toast({ title: "Max 50MB", variant: "destructive" });
      return;
    }

    setUploading(true);
    const ext = file.name.split(".").pop() || "mp4";
    const path = `${crypto.randomUUID()}.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from("admin-videos")
      .upload(path, file, { contentType: file.type });

    if (uploadError) {
      toast({ title: "Upload failed", description: uploadError.message, variant: "destructive" });
      setUploading(false);
      return;
    }

    const { error: dbError } = await supabase.from("admin_videos").insert({
      created_by: user.id,
      title: newTitle.trim() || file.name.replace(/\.[^.]+$/, ""),
      description: newDescription.trim(),
      file_name: file.name,
      file_path: path,
      file_size: file.size,
      mime_type: file.type,
      category: newCategory,
    } as any);

    if (dbError) {
      toast({ title: "Error saving", description: dbError.message, variant: "destructive" });
    } else {
      toast({ title: "Video uploaded!" });
      setNewTitle("");
      setNewDescription("");
      setNewCategory("promo");
    }
    setUploading(false);
    if (fileRef.current) fileRef.current.value = "";
    fetchVideos();
  };

  const deleteVideo = async (video: AdminVideo) => {
    if (video.locked) { toast({ title: "Unlock before deleting" }); return; }
    if (!confirm("Delete this video?")) return;
    await supabase.storage.from("admin-videos").remove([video.file_path]);
    await supabase.from("admin_videos").delete().eq("id", video.id);
    // Track deleted bundled videos so they won't be re-imported
    const bundled = BUNDLED_VIDEOS.find(bv => bv.fileName === video.file_name);
    if (bundled) {
      const deleted: string[] = JSON.parse(localStorage.getItem("deleted_bundled_videos") || "[]");
      if (!deleted.includes(bundled.fileName)) {
        deleted.push(bundled.fileName);
        localStorage.setItem("deleted_bundled_videos", JSON.stringify(deleted));
      }
    }
    toast({ title: "Video deleted" });
    fetchVideos();
  };

  const toggleLock = async (video: AdminVideo) => {
    await supabase.from("admin_videos").update({ locked: !video.locked } as any).eq("id", video.id);
    fetchVideos();
  };

  const copyUrl = (filePath: string) => {
    navigator.clipboard.writeText(getPublicUrl(filePath));
    toast({ title: "Public URL copied" });
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const generateMusic = async () => {
    setGeneratingMusic(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;
      if (!token) throw new Error("Not authenticated");

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/elevenlabs-music`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ prompt: musicPrompt, duration: musicDuration }),
        }
      );
      if (!response.ok) throw new Error(`Failed: ${response.status}`);
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      setMusicUrl(url);
      toast({ title: "Music generated! Preview it below." });
    } catch (e: any) {
      toast({ title: "Music generation failed", description: e.message, variant: "destructive" });
    }
    setGeneratingMusic(false);
  };

  const toggleMusicPreview = () => {
    if (!musicUrl) return;
    if (!musicAudioRef.current) {
      musicAudioRef.current = new Audio(musicUrl);
      musicAudioRef.current.onended = () => setMusicPlaying(false);
    }
    if (musicPlaying) {
      musicAudioRef.current.pause();
      setMusicPlaying(false);
    } else {
      musicAudioRef.current.play();
      setMusicPlaying(true);
    }
  };

  const saveMusicToStorage = async () => {
    if (!musicUrl || !user) return;
    const resp = await fetch(musicUrl);
    const blob = await resp.blob();
    const path = `music-${crypto.randomUUID()}.mp3`;
    const { error: uploadError } = await supabase.storage.from("admin-videos").upload(path, blob, { contentType: "audio/mpeg" });
    if (uploadError) { toast({ title: "Upload failed", description: uploadError.message, variant: "destructive" }); return; }
    await supabase.from("admin_videos").insert({
      created_by: user.id,
      title: "Generated Music Track",
      description: musicPrompt.slice(0, 200),
      file_name: path,
      file_path: path,
      file_size: blob.size,
      mime_type: "audio/mpeg",
      category: "promo",
    } as any);
    toast({ title: "Music saved to library!" });
    setMusicUrl(null);
    if (musicAudioRef.current) { musicAudioRef.current.pause(); musicAudioRef.current = null; }
    setMusicPlaying(false);
    fetchVideos();
  };

  const importBundledVideos = async () => {
    if (!user) return;
    setImporting(true);
    const existingNames = videos.map(v => v.file_name);
    const deletedBundled: string[] = JSON.parse(localStorage.getItem("deleted_bundled_videos") || "[]");
    let imported = 0;
    for (const bv of BUNDLED_VIDEOS) {
      if (existingNames.includes(bv.fileName)) continue;
      if (deletedBundled.includes(bv.fileName)) continue;
      try {
        const resp = await fetch(bv.url);
        const blob = await resp.blob();
        const storagePath = `bundled-${bv.fileName}`;
        const { error: upErr } = await supabase.storage.from("admin-videos").upload(storagePath, blob, { contentType: "video/mp4" });
        if (upErr) { console.error("Upload error:", upErr.message); continue; }
        await supabase.from("admin_videos").insert({
          created_by: user.id,
          title: bv.title,
          description: bv.description,
          file_name: bv.fileName,
          file_path: storagePath,
          file_size: blob.size,
          mime_type: "video/mp4",
          category: "promo",
        } as any);
        imported++;
      } catch (e) { console.error("Import error:", e); }
    }
    toast({ title: imported > 0 ? `${imported} video(s) imported!` : "All videos already imported" });
    setImporting(false);
    fetchVideos();
  };

  if (loading) {
    return <div className="flex items-center justify-center py-12"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" /></div>;
  }

  // Section header helper
  const SectionHeader = ({ sectionKey, icon, title, count }: { sectionKey: SectionKey; icon: React.ReactNode; title: string; count?: number }) => (
    <div className="flex items-center justify-between">
      <button onClick={() => toggleCollapse(sectionKey)} className="flex items-center gap-2 flex-1 text-left">
        {icon}
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        {count !== undefined && <span className="text-[10px] bg-muted px-1.5 py-0.5 rounded-full text-muted-foreground">{count}</span>}
        {collapsed[sectionKey] ? <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" /> : <ChevronUp className="w-3.5 h-3.5 text-muted-foreground" />}
      </button>
      {reorderMode && (
        <div className="flex items-center gap-0.5 ml-2">
          <button onClick={() => moveSection(sectionKey, -1)} className="p-1 text-muted-foreground hover:text-foreground transition-colors"><ArrowUp className="w-3.5 h-3.5" /></button>
          <button onClick={() => moveSection(sectionKey, 1)} className="p-1 text-muted-foreground hover:text-foreground transition-colors"><ArrowDown className="w-3.5 h-3.5" /></button>
          <GripVertical className="w-3.5 h-3.5 text-muted-foreground" />
        </div>
      )}
    </div>
  );

  const slideshowVideos = videos.filter(v => v.category === "slideshow");
  const musicTracks = videos.filter(v => v.mime_type === "audio/mpeg" || v.category === "music");
  const videoItems = videos.filter(v => v.mime_type !== "audio/mpeg" && v.category !== "music" && v.mime_type !== "application/json" && v.category !== "slideshow");
  const mixItems = videos.filter(v => v.mime_type === "application/json" && v.category === "mix");

  const sectionMap: Record<SectionKey, React.ReactNode> = {
    editStudio: (
      <div key="editStudio" className="bg-card border border-border rounded-xl p-4 space-y-3">
        <SectionHeader sectionKey="editStudio" icon={<Clapperboard className="w-4 h-4 text-primary" />} title="Video Edit Studio" />
        {!collapsed["editStudio"] && (
          <VideoEditStudio onRequestAI={(prompt) => sendAiMessage(prompt)} slideshowVideos={slideshowVideos} />
        )}
      </div>
    ),
    aiAssistant: (
      <div key="aiAssistant" className="bg-card border border-border rounded-xl p-4 space-y-3">
        <SectionHeader sectionKey="aiAssistant" icon={<Sparkles className="w-4 h-4 text-primary" />} title="AI Video Assistant" />
        {!collapsed["aiAssistant"] && (
          <div className="space-y-3">
            <p className="text-xs text-muted-foreground">Get AI-powered help with video ideas, scripts, editing tips, and content strategy.</p>

            {/* Quick prompts */}
            {aiMessages.length === 0 && (
              <div className="flex flex-wrap gap-1.5">
                {AI_QUICK_PROMPTS.map((prompt, i) => (
                  <button key={i} onClick={() => sendAiMessage(prompt)}
                    className="px-2.5 py-1.5 text-xs bg-muted hover:bg-accent border border-border rounded-lg text-muted-foreground hover:text-foreground transition-colors">
                    {prompt}
                  </button>
                ))}
              </div>
            )}

            {/* Chat messages */}
            {aiMessages.length > 0 && (
              <div ref={aiChatRef} className="space-y-3 pr-1">
                {aiMessages.map((msg, i) => (
                  <div key={i} className={cn("flex group/msg", msg.role === "user" ? "justify-end" : "justify-start")}>
                    <div className="relative max-w-[85%]">
                      <div className={cn(
                        "rounded-xl px-3.5 py-2.5 text-sm",
                        msg.role === "user"
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted text-foreground"
                      )}>
                        {msg.role === "assistant" ? (
                          <div className="prose prose-sm dark:prose-invert max-w-none [&_p]:mb-1.5 [&_ul]:mb-1.5 [&_h1]:text-base [&_h2]:text-sm [&_h3]:text-sm [&_li]:text-sm">
                            <ReactMarkdown>{msg.content}</ReactMarkdown>
                          </div>
                        ) : (
                          <p>{msg.content}</p>
                        )}
                      </div>
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(msg.content);
                          toast({ title: "Copied to clipboard" });
                        }}
                        className={cn(
                          "absolute -bottom-2 opacity-0 group-hover/msg:opacity-100 transition-opacity rounded-md p-1 bg-background border border-border shadow-sm hover:bg-accent",
                          msg.role === "user" ? "right-1" : "left-1"
                        )}
                        title="Copy message"
                      >
                        <Copy className="w-3 h-3 text-muted-foreground" />
                      </button>
                    </div>
                  </div>
                ))}
                {aiLoading && (
                  <div className="flex justify-start">
                    <div className="bg-muted rounded-xl px-3.5 py-2.5">
                      <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Input */}
            <div className="flex items-center gap-2">
              {aiMessages.length > 0 && (
                <button onClick={() => { setAiMessages([]); localStorage.removeItem(AI_HISTORY_KEY); }} title="Clear chat"
                  className="p-2 text-muted-foreground hover:text-foreground transition-colors shrink-0">
                  <RotateCcw className="w-4 h-4" />
                </button>
              )}
              <input
                value={aiInput}
                onChange={e => setAiInput(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendAiMessage(aiInput); } }}
                placeholder="Ask about video ideas, editing tips, scripts..."
                className="flex-1 bg-muted border border-border rounded-lg px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                disabled={aiLoading}
              />
              <button onClick={() => sendAiMessage(aiInput)} disabled={aiLoading || !aiInput.trim()}
                className="p-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 disabled:opacity-50 transition-colors shrink-0">
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    ),

    slideshow: showSlideshow ? (
      <div key="slideshow" className="bg-card border border-border rounded-xl p-4 space-y-3">
        <SectionHeader sectionKey="slideshow" icon={<Presentation className="w-4 h-4 text-primary" />} title="Promo Slideshow Preview" />
        {!collapsed["slideshow"] && (
          <>
            <p className="text-xs text-muted-foreground">Auto-playing slideshow of all 7 promo screenshots. Press F for fullscreen, arrow keys to navigate.</p>
            <PromoSlideshow autoPlay={true} showControls={true} loop={true} />
          </>
        )}
      </div>
    ) : null,

    savedSlideshows: slideshowVideos.length > 0 ? (
      <div key="savedSlideshows" className="bg-card border border-border rounded-xl p-4 space-y-3">
        <SectionHeader sectionKey="savedSlideshows" icon={<Presentation className="w-4 h-4 text-primary" />} title="Saved Slideshows" count={slideshowVideos.length} />
        {!collapsed["savedSlideshows"] && (
          <>
            <p className="text-xs text-muted-foreground">Exported slideshow videos saved to your library. Click to play, edit details, or copy link to embed.</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {slideshowVideos.map(video => (
                <div key={video.id} className="bg-muted/30 border border-border rounded-xl overflow-hidden">
                  <div className="relative aspect-video bg-black/80">
                    {playingId === video.id ? (
                      <video src={getPublicUrl(video.file_path)} controls autoPlay className="w-full h-full object-contain" onEnded={() => setPlayingId(null)} />
                    ) : (
                      <button onClick={() => setPlayingId(video.id)} className="w-full h-full flex items-center justify-center group">
                        <video src={getPublicUrl(video.file_path)} className="w-full h-full object-contain pointer-events-none" muted preload="metadata" />
                        <div className="absolute inset-0 bg-black/30 flex items-center justify-center group-hover:bg-black/20 transition-colors">
                          <div className="w-14 h-14 rounded-full bg-primary/90 flex items-center justify-center group-hover:scale-110 transition-transform">
                            <Play className="w-6 h-6 text-primary-foreground ml-0.5" />
                          </div>
                        </div>
                      </button>
                    )}
                  </div>
                  <div className="p-3 space-y-2">
                    {editingId === video.id ? (
                      /* Full edit panel */
                      <div className="space-y-2 animate-fade-in">
                        <div>
                          <label className="text-[10px] text-muted-foreground">Title</label>
                          <input value={editTitle} onChange={e => setEditTitle(e.target.value)}
                            onKeyDown={e => { if (e.key === "Enter") confirmEdit(); if (e.key === "Escape") cancelEdit(); }}
                            className="w-full bg-background border border-border rounded px-2 py-1.5 text-sm outline-none focus:ring-1 focus:ring-primary" autoFocus />
                        </div>
                        <div>
                          <label className="text-[10px] text-muted-foreground">Description</label>
                          <textarea value={editDescription} onChange={e => setEditDescription(e.target.value)} rows={2}
                            className="w-full bg-background border border-border rounded px-2 py-1.5 text-sm outline-none focus:ring-1 focus:ring-primary resize-none" />
                        </div>
                        <div>
                          <label className="text-[10px] text-muted-foreground">Category</label>
                          <select value={editCategory} onChange={e => setEditCategory(e.target.value)}
                            className="w-full bg-background border border-border rounded px-2 py-1.5 text-sm outline-none focus:ring-1 focus:ring-primary">
                            {CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                          </select>
                        </div>
                        <div className="flex gap-1.5 pt-1">
                          <button onClick={confirmEdit} className="flex items-center gap-1 px-2.5 py-1 rounded-md text-xs bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"><Check className="w-3 h-3" /> Save</button>
                          <button onClick={cancelEdit} className="flex items-center gap-1 px-2.5 py-1 rounded-md text-xs bg-muted text-muted-foreground hover:text-foreground transition-colors"><X className="w-3 h-3" /> Cancel</button>
                        </div>
                      </div>
                    ) : (
                      /* Display mode */
                      <>
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 group/title">
                              <h4 className="font-semibold text-sm text-foreground truncate">{video.title || video.file_name}</h4>
                              <button onClick={() => startEditing(video)} className="p-0.5 text-muted-foreground opacity-0 group-hover/title:opacity-100 hover:text-foreground transition-all" title="Edit"><Pencil className="w-3 h-3" /></button>
                            </div>
                            {video.description && <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">{video.description}</p>}
                          </div>
                          <span className="shrink-0 px-2 py-0.5 rounded-md text-[10px] font-medium bg-primary/20 text-primary">Slideshow</span>
                        </div>
                        <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                          <span>{formatSize(video.file_size)} · {new Date(video.created_at).toLocaleDateString()}</span>
                        </div>
                      </>
                    )}
                    {editingId !== video.id && (
                      <div className="flex items-center gap-1 pt-1 border-t border-border">
                        <button onClick={() => startEditing(video)} title="Edit" className="p-1.5 text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1 text-xs"><Pencil className="w-3.5 h-3.5" /><span className="hidden sm:inline">Edit</span></button>
                        <button onClick={() => copyUrl(video.file_path)} title="Copy embed link" className="p-1.5 text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1 text-xs"><Copy className="w-3.5 h-3.5" /><span className="hidden sm:inline">Embed</span></button>
                        <a href={getPublicUrl(video.file_path)} download={video.file_name} title="Download" className="p-1.5 text-muted-foreground hover:text-foreground transition-colors"><Download className="w-3.5 h-3.5" /></a>
                        <button onClick={() => toggleLock(video)} title={video.locked ? "Unlock" : "Lock"} className={cn("p-1.5 transition-colors", video.locked ? "text-yellow-400 hover:text-yellow-300" : "text-muted-foreground hover:text-foreground")}>{video.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}</button>
                        <button onClick={() => deleteVideo(video)} title="Delete" className="p-1.5 text-muted-foreground hover:text-destructive transition-colors ml-auto"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    ) : null,

    upload: (
      <div key="upload" className="bg-card border border-border rounded-xl p-4 space-y-3">
        <SectionHeader sectionKey="upload" icon={<Upload className="w-4 h-4 text-primary" />} title="Upload New Video" />
        {!collapsed["upload"] && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input value={newTitle} onChange={e => setNewTitle(e.target.value)} placeholder="Video title (optional)" className="bg-muted border border-border rounded-lg px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50" />
              <select value={newCategory} onChange={e => setNewCategory(e.target.value)} className="bg-muted border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50">
                {CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
              </select>
            </div>
            <input value={newDescription} onChange={e => setNewDescription(e.target.value)} placeholder="Description (optional)" className="w-full bg-muted border border-border rounded-lg px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50" />
            <div className="flex items-center gap-3">
              <input ref={fileRef} type="file" accept="video/*" onChange={handleUpload} className="hidden" />
              <button onClick={() => fileRef.current?.click()} disabled={uploading} className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:bg-primary/90 disabled:opacity-50 transition-colors">
                {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                {uploading ? "Uploading..." : "Choose & Upload Video"}
              </button>
              <span className="text-xs text-muted-foreground">Max 50 MB · MP4, WebM, MOV</span>
            </div>
          </>
        )}
      </div>
    ),

    exporter: (
      <div key="exporter" className="bg-card border border-border rounded-xl p-4 space-y-3">
        <SectionHeader sectionKey="exporter" icon={<Film className="w-4 h-4 text-primary" />} title="Export Promo Video" />
        {!collapsed["exporter"] && (
          <PromoExporter
            musicTracks={musicTracks.map(v => ({ id: v.id, title: v.title, file_path: v.file_path }))}
            getPublicUrl={getPublicUrl}
            onVideoSaved={fetchVideos}
          />
        )}
      </div>
    ),

    musicGen: (
      <div key="musicGen" className="bg-card border border-border rounded-xl p-4 space-y-3">
        <SectionHeader sectionKey="musicGen" icon={<Music className="w-4 h-4 text-primary" />} title="Generate Background Music" />
        {!collapsed["musicGen"] && (
          <>
            <textarea value={musicPrompt} onChange={e => setMusicPrompt(e.target.value)} placeholder="Describe the music style..." rows={2} className="w-full bg-muted border border-border rounded-lg px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 resize-none" />
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <label className="text-xs text-muted-foreground">Duration:</label>
                <select value={musicDuration} onChange={e => setMusicDuration(Number(e.target.value))} className="bg-muted border border-border rounded-lg px-2 py-1.5 text-xs text-foreground">
                  <option value={10}>10s</option><option value={15}>15s</option><option value={20}>20s</option><option value={30}>30s</option>
                </select>
              </div>
              <button onClick={generateMusic} disabled={generatingMusic || !musicPrompt.trim()} className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:bg-primary/90 disabled:opacity-50 transition-colors">
                {generatingMusic ? <Loader2 className="w-4 h-4 animate-spin" /> : <Music className="w-4 h-4" />}
                {generatingMusic ? "Generating..." : "Generate Music"}
              </button>
            </div>
            {musicUrl && (
              <div className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg border border-border">
                <Volume2 className="w-5 h-5 text-primary shrink-0" />
                <div className="flex-1 space-y-1.5">
                  <p className="text-xs font-medium text-foreground">Generated track · {musicDuration}s · MP3</p>
                  <audio controls src={musicUrl} className="w-full h-8" preload="auto" />
                </div>
                <button onClick={saveMusicToStorage} className="px-3 py-1.5 bg-primary text-primary-foreground rounded-lg text-xs font-medium hover:bg-primary/90 transition-colors shrink-0">Save to Library</button>
              </div>
            )}
          </>
        )}
      </div>
    ),

    savedMusic: musicTracks.length > 0 ? (
      <div key="savedMusic" className="bg-card border border-border rounded-xl p-4 space-y-3">
        <SectionHeader sectionKey="savedMusic" icon={<Volume2 className="w-4 h-4 text-primary" />} title="Saved Music Tracks" count={musicTracks.length} />
        {!collapsed["savedMusic"] && (
          <>
            <p className="text-xs text-muted-foreground">Generated music tracks saved to your library</p>
            <div className="grid grid-cols-1 gap-3">
              {musicTracks.map(track => (
                <div key={track.id} className="flex items-center gap-3 p-3 bg-muted/30 rounded-lg border border-border">
                  <button onClick={() => toggleSelect(track.id)} className="p-0.5 shrink-0 text-muted-foreground hover:text-primary transition-colors">
                    {selectedIds.has(track.id) ? <CheckSquare className="w-4 h-4 text-primary" /> : <Square className="w-4 h-4" />}
                  </button>
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0"><Music className="w-5 h-5 text-primary" /></div>
                  <div className="flex-1 min-w-0 space-y-1">
                    {editingId === track.id ? (
                      <div className="flex items-center gap-1.5">
                        <input value={editTitle} onChange={e => setEditTitle(e.target.value)} onKeyDown={e => { if (e.key === "Enter") confirmEdit(); if (e.key === "Escape") cancelEdit(); }} className="flex-1 bg-background border border-border rounded px-2 py-1 text-sm outline-none focus:ring-1 focus:ring-primary" autoFocus />
                        <button onClick={confirmEdit} className="p-1 text-green-500 hover:text-green-400"><Check className="w-3.5 h-3.5" /></button>
                        <button onClick={cancelEdit} className="p-1 text-red-500 hover:text-red-400"><X className="w-3.5 h-3.5" /></button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 group/title">
                        <h4 className="text-sm font-semibold text-foreground truncate">{track.title || track.file_name}</h4>
                        <button onClick={() => startEditing(track)} className="p-0.5 text-muted-foreground opacity-0 group-hover/title:opacity-100 hover:text-foreground transition-all" title="Rename"><Pencil className="w-3 h-3" /></button>
                      </div>
                    )}
                    {track.description && <p className="text-xs text-muted-foreground line-clamp-1">{track.description}</p>}
                    <audio controls src={getPublicUrl(track.file_path)} className="w-full h-8" preload="metadata" />
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <span className="text-[10px] text-muted-foreground">{formatSize(track.file_size)} · {new Date(track.created_at).toLocaleDateString()}</span>
                    <div className="flex items-center gap-1">
                      <button onClick={() => copyUrl(track.file_path)} title="Copy URL" className="p-1 text-muted-foreground hover:text-foreground transition-colors"><Copy className="w-3.5 h-3.5" /></button>
                      <a href={getPublicUrl(track.file_path)} download={track.file_name} title="Download" className="p-1 text-muted-foreground hover:text-foreground transition-colors"><Download className="w-3.5 h-3.5" /></a>
                      <button onClick={() => toggleLock(track)} title={track.locked ? "Unlock" : "Lock"} className={cn("p-1 transition-colors", track.locked ? "text-yellow-400 hover:text-yellow-300" : "text-muted-foreground hover:text-foreground")}>{track.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}</button>
                      <button onClick={() => deleteVideo(track)} title="Delete" className="p-1 text-muted-foreground hover:text-destructive transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    ) : null,

    videos: (
      <div key="videos" className="bg-card border border-border rounded-xl p-4 space-y-3">
        <SectionHeader sectionKey="videos" icon={<Film className="w-4 h-4 text-primary" />} title="Videos" count={videoItems.length} />
        {!collapsed["videos"] && (
          videoItems.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground text-sm flex flex-col items-center gap-2">
              <Film className="w-8 h-8 opacity-40" />
              No videos yet. Upload one above.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {videoItems.map(video => (
                <div key={video.id} className={cn("bg-card border rounded-xl overflow-hidden transition-colors", selectedIds.has(video.id) ? "border-primary ring-1 ring-primary/30" : "border-border")}>
                  <div className="relative aspect-video bg-black/80">
                    <button onClick={(e) => { e.stopPropagation(); toggleSelect(video.id); }} className="absolute top-2 left-2 z-10 p-1 bg-black/60 rounded-md text-white hover:bg-black/80 transition-colors" title="Select for mix">
                      {selectedIds.has(video.id) ? <CheckSquare className="w-4 h-4 text-primary" /> : <Square className="w-4 h-4" />}
                    </button>
                    {playingId === video.id ? (
                      <video src={getPublicUrl(video.file_path)} controls autoPlay className="w-full h-full object-contain" onEnded={() => setPlayingId(null)} />
                    ) : (
                      <button onClick={() => setPlayingId(video.id)} className="w-full h-full flex items-center justify-center group">
                        <video src={getPublicUrl(video.file_path)} className="w-full h-full object-contain pointer-events-none" muted preload="metadata" />
                        <div className="absolute inset-0 bg-black/30 flex items-center justify-center group-hover:bg-black/20 transition-colors">
                          <div className="w-14 h-14 rounded-full bg-primary/90 flex items-center justify-center group-hover:scale-110 transition-transform">
                            <Play className="w-6 h-6 text-primary-foreground ml-0.5" />
                          </div>
                        </div>
                      </button>
                    )}
                  </div>
                  <div className="p-3 space-y-2">
                    {editingId === video.id ? (
                      <div className="space-y-2 animate-fade-in">
                        <div>
                          <label className="text-[10px] text-muted-foreground">Title</label>
                          <input value={editTitle} onChange={e => setEditTitle(e.target.value)}
                            onKeyDown={e => { if (e.key === "Enter") confirmEdit(); if (e.key === "Escape") cancelEdit(); }}
                            className="w-full bg-background border border-border rounded px-2 py-1.5 text-sm outline-none focus:ring-1 focus:ring-primary" autoFocus />
                        </div>
                        <div>
                          <label className="text-[10px] text-muted-foreground">Description</label>
                          <textarea value={editDescription} onChange={e => setEditDescription(e.target.value)} rows={2}
                            className="w-full bg-background border border-border rounded px-2 py-1.5 text-sm outline-none focus:ring-1 focus:ring-primary resize-none" />
                        </div>
                        <div>
                          <label className="text-[10px] text-muted-foreground">Category</label>
                          <select value={editCategory} onChange={e => setEditCategory(e.target.value)}
                            className="w-full bg-background border border-border rounded px-2 py-1.5 text-sm outline-none focus:ring-1 focus:ring-primary">
                            {CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                          </select>
                        </div>
                        <div className="flex gap-1.5 pt-1">
                          <button onClick={confirmEdit} className="flex items-center gap-1 px-2.5 py-1 rounded-md text-xs bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"><Check className="w-3 h-3" /> Save</button>
                          <button onClick={cancelEdit} className="flex items-center gap-1 px-2.5 py-1 rounded-md text-xs bg-muted text-muted-foreground hover:text-foreground transition-colors"><X className="w-3 h-3" /> Cancel</button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 group/title">
                              <h4 className="font-semibold text-sm text-foreground truncate">{video.title || video.file_name}</h4>
                              <button onClick={() => startEditing(video)} className="p-0.5 text-muted-foreground opacity-0 group-hover/title:opacity-100 hover:text-foreground transition-all" title="Edit"><Pencil className="w-3 h-3" /></button>
                            </div>
                            {video.description && <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">{video.description}</p>}
                          </div>
                          <span className={cn("shrink-0 px-2 py-0.5 rounded-md text-[10px] font-medium",
                            video.category === "promo" ? "bg-primary/20 text-primary" :
                            video.category === "feature" ? "bg-blue-500/20 text-blue-400" :
                            video.category === "social" ? "bg-pink-500/20 text-pink-400" :
                            "bg-muted text-muted-foreground"
                          )}>
                            {CATEGORIES.find(c => c.value === video.category)?.label || video.category}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                          <span>{formatSize(video.file_size)} · {new Date(video.created_at).toLocaleDateString()}</span>
                        </div>
                        <div className="flex items-center gap-1 pt-1 border-t border-border">
                          <button onClick={() => startEditing(video)} title="Edit" className="p-1.5 text-muted-foreground hover:text-foreground transition-colors"><Pencil className="w-3.5 h-3.5" /></button>
                          <button onClick={() => copyUrl(video.file_path)} title="Copy public URL" className="p-1.5 text-muted-foreground hover:text-foreground transition-colors"><Copy className="w-3.5 h-3.5" /></button>
                          <a href={getPublicUrl(video.file_path)} download={video.file_name} title="Download" className="p-1.5 text-muted-foreground hover:text-foreground transition-colors"><Download className="w-3.5 h-3.5" /></a>
                          <button onClick={() => toggleLock(video)} title={video.locked ? "Unlock" : "Lock"} className={cn("p-1.5 transition-colors", video.locked ? "text-yellow-400 hover:text-yellow-300" : "text-muted-foreground hover:text-foreground")}>{video.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}</button>
                          <button onClick={() => deleteVideo(video)} title="Delete" className="p-1.5 text-muted-foreground hover:text-destructive transition-colors ml-auto"><Trash2 className="w-3.5 h-3.5" /></button>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )
        )}
      </div>
    ),

    mixes: mixItems.length > 0 ? (
      <div key="mixes" className="bg-card border border-border rounded-xl p-4 space-y-3">
        <SectionHeader sectionKey="mixes" icon={<Layers className="w-4 h-4 text-primary" />} title="Saved Mixes" count={mixItems.length} />
        {!collapsed["mixes"] && (
          <>
            <p className="text-xs text-muted-foreground">Click a mix to open the slideshow with its music pre-selected.</p>
            <div className="grid gap-2">
              {mixItems.map(mix => {
                let items: any[] = [];
                try { items = JSON.parse(mix.description || "[]"); } catch {}
                const musicItem = items.find((i: any) => i.type === "music");
                const videoCount = items.filter((i: any) => i.type === "video").length;
                const musicCount = items.filter((i: any) => i.type === "music").length;
                return (
                  <div key={mix.id} className="flex items-center justify-between gap-3 p-3 bg-muted/30 rounded-lg border border-border hover:border-primary/40 hover:bg-muted/50 transition-colors cursor-pointer"
                    onClick={() => { setShowSlideshow(true); toast({ title: `Loaded mix: ${mix.title}`, description: musicItem ? `Music: ${musicItem.title}` : "No music track in this mix" }); }}>
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0"><Layers className="w-4 h-4 text-primary" /></div>
                      <div className="min-w-0">
                        {editingId === mix.id ? (
                          <div className="flex items-center gap-1.5">
                            <input value={editTitle} onChange={e => setEditTitle(e.target.value)} onKeyDown={e => { if (e.key === "Enter") confirmEdit(); if (e.key === "Escape") cancelEdit(); }} className="bg-background border border-border rounded px-2 py-1 text-sm outline-none focus:ring-1 focus:ring-primary" autoFocus onClick={e => e.stopPropagation()} />
                            <button onClick={e => { e.stopPropagation(); confirmEdit(); }} className="p-1 text-green-500"><Check className="w-3.5 h-3.5" /></button>
                            <button onClick={e => { e.stopPropagation(); cancelEdit(); }} className="p-1 text-red-500"><X className="w-3.5 h-3.5" /></button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5 group/title">
                            <h4 className="text-sm font-semibold text-foreground">{mix.title}</h4>
                            <button onClick={e => { e.stopPropagation(); startEditing(mix); }} className="p-0.5 text-muted-foreground opacity-0 group-hover/title:opacity-100 hover:text-foreground transition-all"><Pencil className="w-3 h-3" /></button>
                          </div>
                        )}
                        <p className="text-xs text-muted-foreground mt-0.5">{videoCount} video(s), {musicCount} music · {new Date(mix.created_at).toLocaleDateString()}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button onClick={e => { e.stopPropagation(); toggleLock(mix); }} className={cn("p-1 transition-colors", mix.locked ? "text-yellow-400" : "text-muted-foreground hover:text-foreground")}>{mix.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}</button>
                      <button onClick={e => { e.stopPropagation(); deleteVideo(mix); }} className="p-1 text-muted-foreground hover:text-destructive transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    ) : null,
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h2 className="text-lg font-bold text-foreground flex items-center gap-2">🎬 Video Library</h2>
          <p className="text-xs text-muted-foreground">Upload & manage promo videos for sales, marketing & social media</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setReorderMode(prev => !prev)}
            className={cn("flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors", reorderMode ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground")}
          >
            <GripVertical className="w-3.5 h-3.5" />
            {reorderMode ? "Done" : "Reorder"}
          </button>
          <button onClick={importBundledVideos} disabled={importing} className="flex items-center gap-2 px-3 py-2 bg-primary/10 text-primary rounded-lg text-xs font-medium hover:bg-primary/20 disabled:opacity-50 transition-colors">
            {importing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <PackagePlus className="w-3.5 h-3.5" />}
            {importing ? "Importing..." : "Import Promo Clips"}
          </button>
          <button onClick={() => setShowSlideshow(prev => !prev)} className="flex items-center gap-2 px-3 py-2 bg-accent/10 text-accent-foreground rounded-lg text-xs font-medium hover:bg-accent/20 transition-colors">
            <Presentation className="w-3.5 h-3.5" />
            {showSlideshow ? "Hide Slideshow" : "Promo Slideshow"}
          </button>
        </div>
      </div>

      {sectionOrder.map(key => sectionMap[key]).filter(Boolean)}

      {/* Mix & Match floating panel */}
      {selectedIds.size > 0 && (
        <div className="sticky bottom-4 z-30 mx-auto max-w-2xl bg-card border border-primary/30 rounded-xl p-4 shadow-lg space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Layers className="w-4 h-4 text-primary" />
              {selectedIds.size} item(s) selected
            </h4>
            <button onClick={clearSelection} className="text-xs text-muted-foreground hover:text-foreground transition-colors">Clear</button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {videos.filter(v => selectedIds.has(v.id)).map(v => (
              <span key={v.id} className={cn(
                "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium",
                v.mime_type === "audio/mpeg" || v.category === "music" ? "bg-primary/10 text-primary" : "bg-accent/50 text-accent-foreground"
              )}>
                {v.mime_type === "audio/mpeg" || v.category === "music" ? <Music className="w-3 h-3" /> : <Film className="w-3 h-3" />}
                {v.title || v.file_name}
                <button onClick={() => toggleSelect(v.id)} className="ml-0.5 hover:text-destructive"><X className="w-3 h-3" /></button>
              </span>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <input value={mixName} onChange={e => setMixName(e.target.value)} placeholder="Mix name (optional)" className="flex-1 bg-muted border border-border rounded-lg px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary" />
            <button onClick={saveMix} disabled={savingMix} className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:bg-primary/90 disabled:opacity-50 transition-colors">
              {savingMix ? <Loader2 className="w-4 h-4 animate-spin" /> : <Layers className="w-4 h-4" />}
              Save Mix
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminVideosSection;
