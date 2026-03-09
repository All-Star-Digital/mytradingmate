import { useState, useEffect, useRef } from "react";
import { Play, Pause, SkipBack, SkipForward, Maximize, Download } from "lucide-react";
import { cn } from "@/lib/utils";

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
  const containerRef = useRef<HTMLDivElement>(null);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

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
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isFullscreen]);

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

      {/* Slide counter */}
      <div className="absolute top-4 left-4 px-3 py-1 bg-black/50 rounded-full text-white text-sm font-medium">
        {currentIndex + 1} / {SLIDES.length}
      </div>
    </div>
  );
};

export default PromoSlideshow;
