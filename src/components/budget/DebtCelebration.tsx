import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { useEffect, useRef } from 'react';

interface DebtCelebrationProps {
  open: boolean;
  onClose: () => void;
  debtName: string;
}

export default function DebtCelebration({ open, onClose, debtName }: DebtCelebrationProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!open || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = canvas.offsetWidth;
    canvas.height = canvas.offsetHeight;

    const particles: { x: number; y: number; vx: number; vy: number; color: string; size: number; life: number; gravity: number }[] = [];
    const colors = ['#FFD700', '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7', '#DDA0DD', '#FF8C00', '#00CED1', '#FF69B4'];

    function burst(cx: number, cy: number) {
      for (let i = 0; i < 60; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = Math.random() * 6 + 2;
        particles.push({
          x: cx, y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 2,
          color: colors[Math.floor(Math.random() * colors.length)],
          size: Math.random() * 4 + 2,
          life: 1,
          gravity: 0.05 + Math.random() * 0.03,
        });
      }
    }

    // Initial bursts
    burst(canvas.width * 0.3, canvas.height * 0.4);
    burst(canvas.width * 0.7, canvas.height * 0.3);
    burst(canvas.width * 0.5, canvas.height * 0.5);

    const intervals = [
      setTimeout(() => burst(canvas.width * 0.2, canvas.height * 0.3), 400),
      setTimeout(() => burst(canvas.width * 0.8, canvas.height * 0.4), 700),
      setTimeout(() => burst(canvas.width * 0.5, canvas.height * 0.2), 1000),
    ];

    let animId: number;
    function animate() {
      ctx!.clearRect(0, 0, canvas.width, canvas.height);
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.vy += p.gravity;
        p.y += p.vy;
        p.life -= 0.012;
        if (p.life <= 0) { particles.splice(i, 1); continue; }
        ctx!.globalAlpha = p.life;
        ctx!.fillStyle = p.color;
        ctx!.beginPath();
        ctx!.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx!.fill();
      }
      ctx!.globalAlpha = 1;
      if (particles.length > 0) animId = requestAnimationFrame(animate);
    }
    animId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(animId);
      intervals.forEach(clearTimeout);
    };
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="sm:max-w-md overflow-hidden p-0 border-0 bg-transparent shadow-none">
        <div className="relative rounded-lg overflow-hidden">
          <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none z-10" />
          <div className="relative z-20 bg-card/95 backdrop-blur-xl border border-border rounded-lg p-8 text-center space-y-4">
            <div className="text-6xl animate-bounce">🎉</div>
            <h2 className="text-2xl font-bold text-primary">Congratulations!</h2>
            <p className="text-lg text-foreground">
              You've completely paid off <span className="font-bold text-primary">{debtName}</span>!
            </p>
            <p className="text-sm text-muted-foreground">
              This debt has been removed from your list. One step closer to financial freedom! 🚀
            </p>
            <Button onClick={onClose} className="w-full mt-4" size="lg">
              🎊 Keep Going!
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
