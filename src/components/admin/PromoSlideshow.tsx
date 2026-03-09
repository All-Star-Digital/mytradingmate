import { useState, useEffect, useRef } from "react";
import { Play, Pause, SkipBack, SkipForward, Maximize, Music, Volume2, VolumeX, Loader2, Save } from "lucide-react";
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

const SLIDES = [
  { src: shot1, title: "Dashboard Overview", duration: 4000 },
  { src: shot2, title: "Open Positions", duration: 4000 },
  { src: shot3, title: "Calculator Tools", duration: 4000 },
  { src: shot4, title: "Live Crypto Ticker", duration: 3000 },
  { src: shot5, title: "Trade Journal", duration: 4000 },
  { src: shot6, title: "Trading Goals", duration: 4000 },
  { src: shot7, title: "Health & Wellness", duration: 4000 },
];

const TOTAL_DURATION = SLIDES.reduce((acc, s) => acc + s.duration, 0) / 1000; // ~27 seconds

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
  onComplete 
}: PromoSlideshowProps) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(autoPlay);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isGeneratingMusic, setIsGeneratingMusic] = useState(false);
  const [musicUrl, setMusicUrl] = useState<string | null>(null);
  const [musicBlob, setMusicBlob] = useState<Blob | null>(null);
  const [isMusicPlaying, setIsMusicPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isSavingMusic, setIsSavingMusic] = useState(false);
  
  const containerRef = useRef<HTMLDivElement>(null);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (isPlaying) {
      intervalRef.current = setTimeout(() => {
        if (currentIndex < SLIDES.length - 1) {
          setCurrentIndex(prev => prev + 1);
        } else if (loop) {
          setCurrentIndex(0);
        } else {
          setIsPlaying(false);
          onComplete?.();
        }
      }, SLIDES[currentIndex].duration);
    }

    return () => {
      if (intervalRef.current) clearTimeout(intervalRef.current);
    };
  }, [isPlaying, currentIndex, loop, onComplete]);

  // Sync music playback with slideshow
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

  const generateMusic = async () => {
    setIsGeneratingMusic(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token;
      
      if (!token) {
        toast.error("Please log in to generate music");
        return;
      }

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/elevenlabs-music`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${token}`,
            "apikey": import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
          },
          body: JSON.stringify({
            prompt: "Upbeat inspiring corporate tech presentation music, modern electronic with subtle piano, motivational and professional, no vocals",
            duration: Math.ceil(TOTAL_DURATION),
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
      
      // Create audio element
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
    setIsMuted(prev => !prev);
    if (audioRef.current) {
      audioRef.current.muted = !isMuted;
    }
  };

  const togglePlay = () => setIsPlaying(prev => !prev);
  
  const goToSlide = (index: number) => {
    setCurrentIndex(index);
    if (!isPlaying) setIsPlaying(true);
  };

  const prevSlide = () => {
    setCurrentIndex(prev => (prev === 0 ? SLIDES.length - 1 : prev - 1));
  };

  const nextSlide = () => {
    setCurrentIndex(prev => (prev === SLIDES.length - 1 ? 0 : prev + 1));
  };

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
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, []);

  // Keyboard controls
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === " ") {
        e.preventDefault();
        nextSlide();
      } else if (e.key === "ArrowLeft") {
        prevSlide();
      } else if (e.key === "Escape" && isFullscreen) {
        document.exitFullscreen();
      } else if (e.key === "f" || e.key === "F") {
        toggleFullscreen();
      } else if (e.key === "m" || e.key === "M") {
        toggleMute();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isFullscreen, isMuted]);

  // Cleanup audio on unmount
  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if (musicUrl) {
        URL.revokeObjectURL(musicUrl);
      }
    };
  }, []);

  return (
    <div 
      ref={containerRef}
      className={cn(
        "relative bg-black rounded-xl overflow-hidden select-none",
        isFullscreen ? "w-screen h-screen" : "aspect-video w-full max-w-4xl mx-auto"
      )}
    >
      {/* Slides */}
      <div className="relative w-full h-full">
        {SLIDES.map((slide, index) => (
          <div
            key={index}
            className={cn(
              "absolute inset-0 transition-all duration-700 ease-in-out",
              index === currentIndex 
                ? "opacity-100 scale-100" 
                : "opacity-0 scale-105 pointer-events-none"
            )}
          >
            <img
              src={slide.src}
              alt={slide.title}
              className="w-full h-full object-contain"
              draggable={false}
            />
            
            {/* Ken Burns effect overlay */}
            <div 
              className={cn(
                "absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent",
                "transition-opacity duration-500",
                index === currentIndex ? "opacity-100" : "opacity-0"
              )}
            />
          </div>
        ))}
      </div>

      {/* Title overlay */}
      <div className="absolute bottom-16 left-0 right-0 text-center">
        <h3 
          className={cn(
            "text-white text-xl md:text-2xl font-semibold drop-shadow-lg",
            "transition-all duration-500 transform",
            "animate-fade-in"
          )}
          key={currentIndex}
        >
          {SLIDES[currentIndex].title}
        </h3>
      </div>

      {/* Progress bar */}
      <div className="absolute bottom-0 left-0 right-0 h-1 bg-white/20">
        <div 
          className="h-full bg-primary transition-all ease-linear"
          style={{ 
            width: `${((currentIndex + 1) / SLIDES.length) * 100}%`,
          }}
        />
      </div>

      {/* Slide indicators */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-2">
        {SLIDES.map((_, index) => (
          <button
            key={index}
            onClick={() => goToSlide(index)}
            className={cn(
              "w-2 h-2 rounded-full transition-all duration-300",
              index === currentIndex 
                ? "bg-primary w-6" 
                : "bg-white/50 hover:bg-white/80"
            )}
          />
        ))}
      </div>

      {/* Controls */}
      {showControls && (
        <div 
          className={cn(
            "absolute top-4 right-4 flex items-center gap-2",
            "opacity-0 hover:opacity-100 transition-opacity duration-300",
            "group-hover:opacity-100"
          )}
          style={{ opacity: 1 }}
        >
          {/* Music controls */}
          {!musicUrl ? (
            <button
              onClick={generateMusic}
              disabled={isGeneratingMusic}
              className="p-2 bg-black/50 hover:bg-black/70 rounded-full text-white transition-colors disabled:opacity-50"
              title="Generate background music"
            >
              {isGeneratingMusic ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Music className="w-4 h-4" />
              )}
            </button>
          ) : (
            <>
              <button
                onClick={toggleMute}
                className="p-2 bg-black/50 hover:bg-black/70 rounded-full text-white transition-colors"
                title={isMuted ? "Unmute" : "Mute"}
              >
                {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <button
                onClick={saveMusic}
                disabled={isSavingMusic}
                className="p-2 bg-black/50 hover:bg-black/70 rounded-full text-white transition-colors disabled:opacity-50"
                title="Save music to storage"
              >
                {isSavingMusic ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
              </button>
            </>
          )}
          
          <div className="w-px h-4 bg-white/30" />
          
          <button
            onClick={prevSlide}
            className="p-2 bg-black/50 hover:bg-black/70 rounded-full text-white transition-colors"
          >
            <SkipBack className="w-4 h-4" />
          </button>
          <button
            onClick={togglePlay}
            className="p-2 bg-black/50 hover:bg-black/70 rounded-full text-white transition-colors"
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          </button>
          <button
            onClick={nextSlide}
            className="p-2 bg-black/50 hover:bg-black/70 rounded-full text-white transition-colors"
          >
            <SkipForward className="w-4 h-4" />
          </button>
          <button
            onClick={toggleFullscreen}
            className="p-2 bg-black/50 hover:bg-black/70 rounded-full text-white transition-colors"
          >
            <Maximize className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Music indicator */}
      {musicUrl && isMusicPlaying && !isMuted && (
        <div className="absolute top-4 left-16 flex items-center gap-2 px-3 py-1 bg-black/50 rounded-full text-white text-xs">
          <Music className="w-3 h-3 animate-pulse" />
          <span>Playing</span>
        </div>
      )}

      {/* Slide counter */}
      <div className="absolute top-4 left-4 px-3 py-1 bg-black/50 rounded-full text-white text-sm font-medium">
        {currentIndex + 1} / {SLIDES.length}
      </div>
    </div>
  );
};

export default PromoSlideshow;
