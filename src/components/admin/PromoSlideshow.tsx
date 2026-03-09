import { useState, useEffect, useRef } from "react";
import { Play, Pause, SkipBack, SkipForward, Maximize, Music, Volume2, VolumeX, Loader2, Save, Pencil, Check, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

import shot1 from "@/assets/promo-shot-1-clean.jpg";
import shot2 from "@/assets/promo-shot-2-clean.jpg";
import shot3 from "@/assets/promo-shot-3-clean.jpg";
import shot4 from "@/assets/promo-shot-4.jpg";
import shot5 from "@/assets/promo-shot-5.jpg";
import shot6 from "@/assets/promo-shot-6.jpg";
import shot7 from "@/assets/promo-shot-7.jpg";

const DEFAULT_SLIDES = [
  { src: shot1, title: "Dashboard Overview", duration: 4000 },
  { src: shot2, title: "Open Positions", duration: 4000 },
  { src: shot3, title: "Calculator Tools", duration: 4000 },
  { src: shot4, title: "Live Crypto Ticker", duration: 3000 },
  { src: shot5, title: "Trade Journal", duration: 4000 },
  { src: shot6, title: "Trading Goals", duration: 4000 },
  { src: shot7, title: "Health & Wellness", duration: 4000 },
];

const STORAGE_KEY = "promo_slide_titles";

const loadSavedTitles = (): Record<number, string> => {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
  } catch { return {}; }
};

const getInitialSlides = () => {
  const saved = loadSavedTitles();
  return DEFAULT_SLIDES.map((s, i) => saved[i] ? { ...s, title: saved[i] } : s);
};

interface PromoSlideshowProps {
  autoPlay?: boolean;
  showControls?: boolean;
  loop?: boolean;
  onComplete?: () => void;
}

const PromoSlideshow = ({
  autoPlay = true,
  showControls = true,
  loop = true,
  onComplete,
}: PromoSlideshowProps) => {
  const [slides, setSlides] = useState(getInitialSlides);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(autoPlay);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Music state
  const [isGeneratingMusic, setIsGeneratingMusic] = useState(false);
  const [musicUrl, setMusicUrl] = useState<string | null>(null);
  const [musicBlob, setMusicBlob] = useState<Blob | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [isMusicPlaying, setIsMusicPlaying] = useState(false);
  const [isSavingMusic, setIsSavingMusic] = useState(false);

  // Editing state
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editValue, setEditValue] = useState("");

  const containerRef = useRef<HTMLDivElement>(null);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const editInputRef = useRef<HTMLInputElement>(null);

  const totalDuration = slides.reduce((acc, s) => acc + s.duration, 0) / 1000;

  // Auto-play timer
  useEffect(() => {
    if (isPlaying) {
      intervalRef.current = setTimeout(() => {
        if (currentIndex < slides.length - 1) {
          setCurrentIndex((prev) => prev + 1);
        } else if (loop) {
          setCurrentIndex(0);
        } else {
          setIsPlaying(false);
          onComplete?.();
        }
      }, slides[currentIndex].duration);
    }
    return () => {
      if (intervalRef.current) clearTimeout(intervalRef.current);
    };
  }, [isPlaying, currentIndex, loop, onComplete, slides]);

  // Sync music with playback
  useEffect(() => {
    if (audioRef.current) {
      if (isPlaying && musicUrl && !isMuted) {
        audioRef.current.play().catch(() => {});
        setIsMusicPlaying(true);
      } else {
        audioRef.current.pause();
        setIsMusicPlaying(false);
      }
    }
  }, [isPlaying, musicUrl, isMuted]);

  // Focus input when editing
  useEffect(() => {
    if (editingIndex !== null) editInputRef.current?.focus();
  }, [editingIndex]);

  // ── Music ──

  const generateMusic = async () => {
    setIsGeneratingMusic(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token;
      if (!token) { toast.error("Please log in to generate music"); return; }

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/elevenlabs-music`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
            apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
          },
          body: JSON.stringify({
            prompt: "Upbeat inspiring corporate tech presentation music, modern electronic with subtle piano, motivational and professional, no vocals",
            duration: Math.ceil(totalDuration),
          }),
        }
      );

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || `Failed to generate music (${response.status})`);
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      setMusicBlob(blob);
      setMusicUrl(url);

      const audio = new Audio(url);
      audio.loop = loop;
      audioRef.current = audio;

      toast.success("Music generated! Press play to hear it.");
    } catch (error) {
      console.error("Music generation error:", error);
      toast.error(error instanceof Error ? error.message : "Failed to generate music");
    } finally {
      setIsGeneratingMusic(false);
    }
  };

  const saveMusic = async () => {
    if (!musicBlob) return;
    setIsSavingMusic(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const userId = sessionData?.session?.user?.id;
      if (!userId) { toast.error("Not logged in"); return; }

      const fileName = `promo-slideshow-music-${Date.now()}.mp3`;
      const filePath = `promo/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from("admin-videos")
        .upload(filePath, musicBlob, { contentType: "audio/mpeg" });
      if (uploadError) throw uploadError;

      const { error: dbError } = await supabase.from("admin_videos").insert({
        created_by: userId,
        title: "Promo Slideshow Music",
        description: "AI-generated background music for promo slideshow",
        file_name: fileName,
        file_path: filePath,
        file_size: musicBlob.size,
        mime_type: "audio/mpeg",
        category: "music",
      });
      if (dbError) throw dbError;

      toast.success("Music saved to Video Library!");
    } catch (error) {
      console.error("Save error:", error);
      toast.error("Failed to save music");
    } finally {
      setIsSavingMusic(false);
    }
  };

  const toggleMute = () => {
    setIsMuted((prev) => !prev);
    if (audioRef.current) audioRef.current.muted = !isMuted;
  };

  // ── Slide navigation ──

  const togglePlay = () => setIsPlaying((prev) => !prev);
  const goToSlide = (index: number) => { setCurrentIndex(index); if (!isPlaying) setIsPlaying(true); };
  const prevSlide = () => setCurrentIndex((prev) => (prev === 0 ? slides.length - 1 : prev - 1));
  const nextSlide = () => setCurrentIndex((prev) => (prev === slides.length - 1 ? 0 : prev + 1));

  // ── Editing ──

  const startEditing = (index: number) => {
    setIsPlaying(false);
    setEditingIndex(index);
    setEditValue(slides[index].title);
  };

  const confirmEdit = () => {
    if (editingIndex === null) return;
    const trimmed = editValue.trim();
    if (trimmed) {
      setSlides((prev) => {
        const updated = prev.map((s, i) => (i === editingIndex ? { ...s, title: trimmed } : s));
        // Persist to localStorage
        const saved = loadSavedTitles();
        saved[editingIndex] = trimmed;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
        return updated;
      });
      toast.success("Title saved");
    }
    setEditingIndex(null);
  };

  const cancelEdit = () => setEditingIndex(null);

  // ── Fullscreen ──

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen();
      setIsFullscreen(true);
    } else {
      document.exitFullscreen();
      setIsFullscreen(false);
    }
  };

  useEffect(() => {
    const handler = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", handler);
    return () => document.removeEventListener("fullscreenchange", handler);
  }, []);

  // ── Keyboard ──

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (editingIndex !== null) return;
      const tag = (e.target as HTMLElement)?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select") return;
      if (e.key === "ArrowRight" || e.key === " ") { e.preventDefault(); nextSlide(); }
      else if (e.key === "ArrowLeft") prevSlide();
      else if (e.key === "Escape" && isFullscreen) document.exitFullscreen();
      else if (e.key === "f" || e.key === "F") toggleFullscreen();
      else if (e.key === "m" || e.key === "M") toggleMute();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isFullscreen, isMuted, editingIndex]);

  // ── Cleanup ──

  useEffect(() => {
    return () => {
      if (audioRef.current) { audioRef.current.pause(); audioRef.current = null; }
      if (musicUrl) URL.revokeObjectURL(musicUrl);
    };
  }, []);

  return (
    <div className="space-y-4">
      {/* ── Player ── */}
      <div
        ref={containerRef}
        className={cn(
          "relative bg-black rounded-xl overflow-hidden select-none",
          isFullscreen ? "w-screen h-screen" : "aspect-video w-full max-w-4xl mx-auto"
        )}
      >
        {/* Slides */}
        <div className="relative w-full h-full">
          {slides.map((slide, index) => (
            <div
              key={index}
              className={cn(
                "absolute inset-0 transition-all duration-700 ease-in-out",
                index === currentIndex ? "opacity-100 scale-100" : "opacity-0 scale-105 pointer-events-none"
              )}
            >
              <img src={slide.src} alt={slide.title} className="w-full h-full object-contain" draggable={false} />
              <div className={cn(
                "absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent transition-opacity duration-500",
                index === currentIndex ? "opacity-100" : "opacity-0"
              )} />
            </div>
          ))}
        </div>

        {/* Title overlay */}
        <div className="absolute bottom-16 left-0 right-0 text-center">
          {editingIndex === currentIndex ? (
            <div className="inline-flex items-center gap-2 bg-black/70 rounded-lg px-3 py-2">
              <input
                ref={editInputRef}
                value={editValue}
                onChange={(e) => setEditValue(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") confirmEdit(); if (e.key === "Escape") cancelEdit(); }}
                className="bg-transparent text-white text-xl md:text-2xl font-semibold outline-none border-b border-primary w-64 text-center"
              />
              <button onClick={confirmEdit} className="p-1 text-green-400 hover:text-green-300"><Check className="w-5 h-5" /></button>
              <button onClick={cancelEdit} className="p-1 text-red-400 hover:text-red-300"><X className="w-5 h-5" /></button>
            </div>
          ) : (
            <div className="inline-flex items-center gap-2 group/title">
              <h3
                className="text-white text-xl md:text-2xl font-semibold drop-shadow-lg animate-fade-in"
                key={currentIndex}
              >
                {slides[currentIndex].title}
              </h3>
              <button
                onClick={() => startEditing(currentIndex)}
                className="p-1 text-white/0 group-hover/title:text-white/70 hover:!text-white transition-colors"
                title="Edit title"
              >
                <Pencil className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {/* Progress bar */}
        <div className="absolute bottom-0 left-0 right-0 h-1 bg-white/20">
          <div className="h-full bg-primary transition-all ease-linear" style={{ width: `${((currentIndex + 1) / slides.length) * 100}%` }} />
        </div>

        {/* Dots */}
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-2">
          {slides.map((_, index) => (
            <button
              key={index}
              onClick={() => goToSlide(index)}
              className={cn(
                "w-2 h-2 rounded-full transition-all duration-300",
                index === currentIndex ? "bg-primary w-6" : "bg-white/50 hover:bg-white/80"
              )}
            />
          ))}
        </div>

        {/* Controls */}
        {showControls && (
          <div className="absolute top-4 right-4 flex items-center gap-2" style={{ opacity: 1 }}>
            {!musicUrl ? (
              <button onClick={generateMusic} disabled={isGeneratingMusic} className="p-2 bg-black/50 hover:bg-black/70 rounded-full text-white transition-colors disabled:opacity-50" title="Generate background music">
                {isGeneratingMusic ? <Loader2 className="w-4 h-4 animate-spin" /> : <Music className="w-4 h-4" />}
              </button>
            ) : (
              <>
                <button onClick={toggleMute} className="p-2 bg-black/50 hover:bg-black/70 rounded-full text-white transition-colors" title={isMuted ? "Unmute" : "Mute"}>
                  {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
                <button onClick={saveMusic} disabled={isSavingMusic} className="p-2 bg-black/50 hover:bg-black/70 rounded-full text-white transition-colors disabled:opacity-50" title="Save music to Video Library">
                  {isSavingMusic ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                </button>
              </>
            )}
            <div className="w-px h-4 bg-white/30" />
            <button onClick={prevSlide} className="p-2 bg-black/50 hover:bg-black/70 rounded-full text-white transition-colors"><SkipBack className="w-4 h-4" /></button>
            <button onClick={togglePlay} className="p-2 bg-black/50 hover:bg-black/70 rounded-full text-white transition-colors">
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            </button>
            <button onClick={nextSlide} className="p-2 bg-black/50 hover:bg-black/70 rounded-full text-white transition-colors"><SkipForward className="w-4 h-4" /></button>
            <button onClick={toggleFullscreen} className="p-2 bg-black/50 hover:bg-black/70 rounded-full text-white transition-colors"><Maximize className="w-4 h-4" /></button>
          </div>
        )}

        {/* Music indicator */}
        {musicUrl && isMusicPlaying && !isMuted && (
          <div className="absolute top-4 left-16 flex items-center gap-2 px-3 py-1 bg-black/50 rounded-full text-white text-xs">
            <Music className="w-3 h-3 animate-pulse" /><span>Playing</span>
          </div>
        )}

        {/* Slide counter */}
        <div className="absolute top-4 left-4 px-3 py-1 bg-black/50 rounded-full text-white text-sm font-medium">
          {currentIndex + 1} / {slides.length}
        </div>
      </div>

      {/* ── Slide list editor ── */}
      <div className="bg-muted/30 rounded-lg p-4 max-w-4xl mx-auto">
        <h4 className="text-sm font-semibold text-muted-foreground mb-3 flex items-center gap-2">
          <Pencil className="w-4 h-4" /> Edit Slide Titles
        </h4>
        <div className="grid gap-2">
          {slides.map((slide, index) => (
            <div
              key={index}
              className={cn(
                "group flex items-center gap-3 px-3 py-2 rounded-md transition-colors cursor-pointer",
                index === currentIndex ? "bg-primary/10 border border-primary/30" : "hover:bg-muted/50"
              )}
              onClick={() => goToSlide(index)}
            >
              <span className="text-xs font-mono text-muted-foreground w-5 text-right">{index + 1}</span>
              <img src={slide.src} alt="" className="w-16 h-9 object-cover rounded" />
              {editingIndex === index ? (
                <div className="flex-1 flex items-center gap-2">
                  <input
                    value={editValue}
                    onChange={(e) => setEditValue(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") confirmEdit(); if (e.key === "Escape") cancelEdit(); }}
                    className="flex-1 bg-background border border-border rounded px-2 py-1 text-sm outline-none focus:ring-1 focus:ring-primary"
                    autoFocus
                    onClick={(e) => e.stopPropagation()}
                  />
                  <button onClick={(e) => { e.stopPropagation(); confirmEdit(); }} className="text-green-500 hover:text-green-400"><Check className="w-4 h-4" /></button>
                  <button onClick={(e) => { e.stopPropagation(); cancelEdit(); }} className="text-red-500 hover:text-red-400"><X className="w-4 h-4" /></button>
                </div>
              ) : (
                <div className="flex-1 flex items-center justify-between">
                  <span className="text-sm font-medium">{slide.title}</span>
                  <button
                    onClick={(e) => { e.stopPropagation(); startEditing(index); }}
                    className="p-1 text-muted-foreground hover:text-foreground opacity-0 group-hover:opacity-100 hover:!opacity-100 transition-opacity"
                    title="Edit title"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default PromoSlideshow;
