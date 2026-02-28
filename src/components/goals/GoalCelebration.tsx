import { useEffect, useState, useCallback } from "react";
import { cn } from "@/lib/utils";

type CelebrationLevel = "daily" | "weekly" | "monthly" | "quarterly" | "yearly";

interface GoalCelebrationProps {
  level: CelebrationLevel | null;
  onComplete: () => void;
}

const CELEBRATION_CONFIG: Record<CelebrationLevel, {
  emoji: string[];
  title: string;
  subtitle: string;
  duration: number;
  particleCount: number;
  colors: string[];
}> = {
  daily: {
    emoji: ["⭐", "✨"],
    title: "Nice one!",
    subtitle: "Small steps, big results",
    duration: 1800,
    particleCount: 8,
    colors: ["#fbbf24", "#f59e0b", "#d97706"],
  },
  weekly: {
    emoji: ["🔥", "💪", "⚡"],
    title: "Crushing it!",
    subtitle: "Another great week in the books",
    duration: 2500,
    particleCount: 16,
    colors: ["#f97316", "#ef4444", "#eab308"],
  },
  monthly: {
    emoji: ["🏆", "🎯", "💎"],
    title: "Monthly Champion!",
    subtitle: "Consistency is your superpower",
    duration: 3000,
    particleCount: 24,
    colors: ["#3b82f6", "#8b5cf6", "#06b6d4"],
  },
  quarterly: {
    emoji: ["🚀", "🌟", "👑", "💫"],
    title: "Quarter Conquered!",
    subtitle: "You're building something incredible",
    duration: 3500,
    particleCount: 36,
    colors: ["#8b5cf6", "#a855f7", "#d946ef", "#ec4899"],
  },
  yearly: {
    emoji: ["🎆", "🎇", "🏅", "🎊", "🎉"],
    title: "YOU DID IT!",
    subtitle: "A whole year of goals — SMASHED!",
    duration: 5000,
    particleCount: 60,
    colors: ["#fbbf24", "#f59e0b", "#ef4444", "#8b5cf6", "#3b82f6", "#10b981"],
  },
};

interface Particle {
  id: number;
  x: number;
  y: number;
  color: string;
  size: number;
  angle: number;
  speed: number;
  spin: number;
  type: "confetti" | "spark" | "firework";
  delay: number;
}

const GoalCelebration = ({ level, onComplete }: GoalCelebrationProps) => {
  const [visible, setVisible] = useState(false);
  const [particles, setParticles] = useState<Particle[]>([]);
  const [phase, setPhase] = useState<"enter" | "hold" | "exit">("enter");

  const generateParticles = useCallback((config: typeof CELEBRATION_CONFIG["daily"]) => {
    const newParticles: Particle[] = [];
    for (let i = 0; i < config.particleCount; i++) {
      newParticles.push({
        id: i,
        x: 50 + (Math.random() - 0.5) * 60,
        y: 50 + (Math.random() - 0.5) * 40,
        color: config.colors[Math.floor(Math.random() * config.colors.length)],
        size: 4 + Math.random() * 8,
        angle: Math.random() * 360,
        speed: 1 + Math.random() * 3,
        spin: (Math.random() - 0.5) * 720,
        type: level === "yearly" ? "firework" : level === "quarterly" ? "spark" : "confetti",
        delay: Math.random() * 0.5,
      });
    }
    return newParticles;
  }, [level]);

  useEffect(() => {
    if (!level) {
      setVisible(false);
      return;
    }

    const config = CELEBRATION_CONFIG[level];
    setPhase("enter");
    setVisible(true);
    setParticles(generateParticles(config));

    const holdTimer = setTimeout(() => setPhase("hold"), 300);
    const exitTimer = setTimeout(() => setPhase("exit"), config.duration - 500);
    const doneTimer = setTimeout(() => {
      setVisible(false);
      onComplete();
    }, config.duration);

    return () => {
      clearTimeout(holdTimer);
      clearTimeout(exitTimer);
      clearTimeout(doneTimer);
    };
  }, [level, onComplete, generateParticles]);

  if (!visible || !level) return null;

  const config = CELEBRATION_CONFIG[level];
  const isYearly = level === "yearly";
  const isQuarterly = level === "quarterly";

  return (
    <div className="fixed inset-0 z-[100] pointer-events-none flex items-center justify-center">
      {/* Backdrop */}
      <div
        className={cn(
          "absolute inset-0 transition-opacity duration-500",
          isYearly ? "bg-black/60" : isQuarterly ? "bg-black/40" : "bg-black/20",
          phase === "exit" ? "opacity-0" : "opacity-100"
        )}
      />

      {/* Particles */}
      {particles.map((p) => (
        <div
          key={p.id}
          className="absolute"
          style={{
            left: `${p.x}%`,
            top: `${p.y}%`,
            width: p.size,
            height: p.size,
            backgroundColor: p.color,
            borderRadius: p.type === "spark" ? "50%" : p.type === "firework" ? "50%" : "2px",
            boxShadow: p.type === "firework" ? `0 0 ${p.size * 2}px ${p.color}` : "none",
            animation: `goal-particle-${p.type} ${1 + p.speed * 0.5}s ease-out ${p.delay}s forwards`,
            opacity: phase === "exit" ? 0 : 1,
            transition: "opacity 0.3s",
          }}
        />
      ))}

      {/* Main celebration text */}
      <div
        className={cn(
          "relative z-10 text-center transition-all",
          phase === "enter" && "animate-scale-in",
          phase === "exit" && "animate-scale-out opacity-0"
        )}
      >
        {/* Emoji ring */}
        <div className={cn(
          "flex items-center justify-center gap-2 mb-3",
          isYearly ? "text-5xl" : isQuarterly ? "text-4xl" : level === "monthly" ? "text-3xl" : "text-2xl"
        )}>
          {config.emoji.map((e, i) => (
            <span
              key={i}
              className="inline-block"
              style={{
                animation: `goal-emoji-bounce 0.6s ease-out ${0.1 * i}s both`,
              }}
            >
              {e}
            </span>
          ))}
        </div>

        {/* Title */}
        <h2
          className={cn(
            "font-black tracking-tight text-white drop-shadow-lg",
            isYearly ? "text-5xl md:text-6xl" : isQuarterly ? "text-3xl md:text-4xl" : level === "monthly" ? "text-2xl md:text-3xl" : "text-xl md:text-2xl"
          )}
          style={{
            textShadow: isYearly
              ? "0 0 40px rgba(251, 191, 36, 0.8), 0 0 80px rgba(251, 191, 36, 0.4)"
              : isQuarterly
              ? "0 0 30px rgba(139, 92, 246, 0.6)"
              : "0 2px 10px rgba(0,0,0,0.5)",
          }}
        >
          {config.title}
        </h2>

        {/* Subtitle */}
        <p className={cn(
          "mt-2 text-white/80 font-medium",
          isYearly ? "text-lg" : "text-sm"
        )}>
          {config.subtitle}
        </p>

        {/* Yearly firework rings */}
        {isYearly && (
          <>
            <div className="absolute inset-0 -z-10" style={{
              animation: "goal-ring-expand 2s ease-out 0.2s both",
              border: "3px solid rgba(251, 191, 36, 0.4)",
              borderRadius: "50%",
              width: "200%",
              height: "200%",
              left: "-50%",
              top: "-50%",
            }} />
            <div className="absolute inset-0 -z-10" style={{
              animation: "goal-ring-expand 2s ease-out 0.5s both",
              border: "2px solid rgba(139, 92, 246, 0.3)",
              borderRadius: "50%",
              width: "300%",
              height: "300%",
              left: "-100%",
              top: "-100%",
            }} />
          </>
        )}
      </div>

      <style>{`
        @keyframes goal-particle-confetti {
          0% { transform: translateY(0) rotate(0deg) scale(1); opacity: 1; }
          100% { transform: translateY(${Math.random() > 0.5 ? '-' : ''}${80 + Math.random() * 120}px) translateX(${(Math.random() - 0.5) * 200}px) rotate(${360 + Math.random() * 720}deg) scale(0); opacity: 0; }
        }
        @keyframes goal-particle-spark {
          0% { transform: scale(0) rotate(0deg); opacity: 1; }
          50% { transform: scale(1.5) rotate(180deg); opacity: 1; }
          100% { transform: scale(0) rotate(360deg) translateY(-${60 + Math.random() * 100}px); opacity: 0; }
        }
        @keyframes goal-particle-firework {
          0% { transform: scale(0); opacity: 1; }
          30% { transform: scale(2); opacity: 1; }
          60% { transform: scale(1.5) translateY(-${40 + Math.random() * 80}px); opacity: 0.8; }
          100% { transform: scale(0) translateY(-${100 + Math.random() * 150}px); opacity: 0; }
        }
        @keyframes goal-emoji-bounce {
          0% { transform: scale(0) rotate(-20deg); }
          60% { transform: scale(1.3) rotate(5deg); }
          100% { transform: scale(1) rotate(0deg); }
        }
        @keyframes goal-ring-expand {
          0% { transform: scale(0); opacity: 0.8; }
          100% { transform: scale(1); opacity: 0; }
        }
      `}</style>
    </div>
  );
};

export default GoalCelebration;
