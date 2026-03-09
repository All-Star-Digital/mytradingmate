import { useState, useRef, useCallback, useEffect } from "react";
import { Download, Loader2, Play, Square, Music, Film, Volume2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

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

interface MusicTrack {
  id: string;
  title: string;
  file_path: string;
}

interface PromoExporterProps {
  musicTracks: MusicTrack[];
  getPublicUrl: (path: string) => string;
}

const PromoExporter = ({ musicTracks, getPublicUrl }: PromoExporterProps) => {
  const [selectedMusicId, setSelectedMusicId] = useState<string>("");
  const [isExporting, setIsExporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [exportPhase, setExportPhase] = useState("");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [previewAudioUrl, setPreviewAudioUrl] = useState<string | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);

  // Preload images
  const loadImage = (src: string): Promise<HTMLImageElement> =>
    new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = src;
    });

  const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

  const drawSlideToCanvas = (
    ctx: CanvasRenderingContext2D,
    img: HTMLImageElement,
    title: string,
    width: number,
    height: number
  ) => {
    // Black background
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, width, height);

    // Draw image (contain)
    const scale = Math.min(width / img.naturalWidth, height / img.naturalHeight);
    const iw = img.naturalWidth * scale;
    const ih = img.naturalHeight * scale;
    ctx.drawImage(img, (width - iw) / 2, (height - ih) / 2, iw, ih);

    // Gradient overlay at bottom
    const grad = ctx.createLinearGradient(0, height * 0.7, 0, height);
    grad.addColorStop(0, "rgba(0,0,0,0)");
    grad.addColorStop(1, "rgba(0,0,0,0.5)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Title text
    ctx.fillStyle = "#fff";
    ctx.font = `bold ${Math.round(height * 0.04)}px system-ui, -apple-system, sans-serif`;
    ctx.textAlign = "center";
    ctx.shadowColor = "rgba(0,0,0,0.7)";
    ctx.shadowBlur = 8;
    ctx.fillText(title, width / 2, height - height * 0.08);
    ctx.shadowBlur = 0;
  };

  // Cross-fade: draw two slides with alpha blending
  const drawCrossfade = (
    ctx: CanvasRenderingContext2D,
    imgA: HTMLImageElement,
    titleA: string,
    imgB: HTMLImageElement,
    titleB: string,
    t: number, // 0-1 transition progress
    width: number,
    height: number
  ) => {
    ctx.globalAlpha = 1 - t;
    drawSlideToCanvas(ctx, imgA, titleA, width, height);
    ctx.globalAlpha = t;
    drawSlideToCanvas(ctx, imgB, titleB, width, height);
    ctx.globalAlpha = 1;
  };

  const exportVideo = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    setIsExporting(true);
    setProgress(0);
    setExportPhase("Loading images...");

    try {
      // Load all slide images
      const images = await Promise.all(SLIDES.map(s => loadImage(s.src)));

      const WIDTH = 1920;
      const HEIGHT = 1080;
      canvas.width = WIDTH;
      canvas.height = HEIGHT;
      const ctx = canvas.getContext("2d")!;

      // Set up audio context for mixing
      let audioDestination: MediaStreamAudioDestinationNode | null = null;
      let audioCtx: AudioContext | null = null;
      let audioSource: AudioBufferSourceNode | null = null;

      if (selectedMusicId) {
        setExportPhase("Loading music...");
        const track = musicTracks.find(t => t.id === selectedMusicId);
        if (track) {
          const musicUrl = getPublicUrl(track.file_path);
          const resp = await fetch(musicUrl);
          const arrayBuffer = await resp.arrayBuffer();

          audioCtx = new AudioContext();
          audioDestination = audioCtx.createMediaStreamDestination();
          const audioBuffer = await audioCtx.decodeAudioData(arrayBuffer);
          audioSource = audioCtx.createBufferSource();
          audioSource.buffer = audioBuffer;
          audioSource.connect(audioDestination);
        }
      }

      // Create MediaRecorder
      const videoStream = canvas.captureStream(30);

      // Combine video + audio streams
      const combinedTracks = [...videoStream.getTracks()];
      if (audioDestination) {
        audioDestination.stream.getTracks().forEach(t => combinedTracks.push(t));
      }
      const combinedStream = new MediaStream(combinedTracks);

      const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9,opus")
        ? "video/webm;codecs=vp9,opus"
        : MediaRecorder.isTypeSupported("video/webm;codecs=vp8,opus")
          ? "video/webm;codecs=vp8,opus"
          : "video/webm";

      const recorder = new MediaRecorder(combinedStream, {
        mimeType,
        videoBitsPerSecond: 5_000_000,
      });

      const chunks: Blob[] = [];
      recorder.ondataavailable = e => { if (e.data.size > 0) chunks.push(e.data); };

      const recordingDone = new Promise<Blob>(resolve => {
        recorder.onstop = () => {
          resolve(new Blob(chunks, { type: mimeType }));
        };
      });

      // Start recording
      recorder.start(100);
      if (audioSource) audioSource.start(0);

      setExportPhase("Recording slideshow...");

      const TRANSITION_MS = 700; // cross-fade duration
      const FPS = 30;
      const FRAME_MS = 1000 / FPS;
      const totalDuration = SLIDES.reduce((a, s) => a + s.duration, 0);
      let elapsed = 0;

      // Render frame by frame
      for (let slideIdx = 0; slideIdx < SLIDES.length; slideIdx++) {
        const slideDuration = SLIDES[slideIdx].duration;
        const slideStart = elapsed;

        // Render this slide's frames
        for (let t = 0; t < slideDuration; t += FRAME_MS) {
          const isTransitioning = slideIdx < SLIDES.length - 1 && t > slideDuration - TRANSITION_MS;

          if (isTransitioning) {
            const transProgress = (t - (slideDuration - TRANSITION_MS)) / TRANSITION_MS;
            drawCrossfade(
              ctx,
              images[slideIdx], SLIDES[slideIdx].title,
              images[slideIdx + 1], SLIDES[slideIdx + 1].title,
              transProgress, WIDTH, HEIGHT
            );
          } else {
            drawSlideToCanvas(ctx, images[slideIdx], SLIDES[slideIdx].title, WIDTH, HEIGHT);
          }

          // Allow browser to capture the frame
          await sleep(FRAME_MS);
          elapsed += FRAME_MS;
          setProgress(Math.min(99, Math.round((elapsed / totalDuration) * 100)));
        }
      }

      // Hold last frame briefly
      await sleep(500);

      // Stop recording
      recorder.stop();
      if (audioSource) {
        try { audioSource.stop(); } catch {}
      }
      if (audioCtx) {
        await audioCtx.close();
      }

      setExportPhase("Finalizing...");
      const videoBlob = await recordingDone;

      // Download
      const url = URL.createObjectURL(videoBlob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `mytradingmate-promo-${Date.now()}.webm`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      setProgress(100);
      setExportPhase("Done!");
      toast({ title: "Video exported!", description: "Your promo video has been downloaded." });

    } catch (error) {
      console.error("Export error:", error);
      toast({ title: "Export failed", description: error instanceof Error ? error.message : "Unknown error", variant: "destructive" });
    } finally {
      setTimeout(() => {
        setIsExporting(false);
        setProgress(0);
        setExportPhase("");
      }, 2000);
    }
  }, [selectedMusicId, musicTracks, getPublicUrl]);

  // Preview selected music
  useEffect(() => {
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      previewAudioRef.current = null;
    }
    if (selectedMusicId) {
      const track = musicTracks.find(t => t.id === selectedMusicId);
      if (track) setPreviewAudioUrl(getPublicUrl(track.file_path));
      else setPreviewAudioUrl(null);
    } else {
      setPreviewAudioUrl(null);
    }
  }, [selectedMusicId, musicTracks, getPublicUrl]);

  return (
    <div className="bg-card border border-border rounded-xl p-4 space-y-4">
      <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
        <Film className="w-4 h-4 text-primary" /> Export Promo Video
      </h3>
      <p className="text-xs text-muted-foreground">
        Combine your slideshow with a music track and export as a downloadable video file ready for upload.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Music selection */}
        <div className="space-y-2">
          <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
            <Music className="w-3.5 h-3.5" /> Background Music
          </label>
          <Select value={selectedMusicId} onValueChange={setSelectedMusicId}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="No music (silent)" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">No music (silent)</SelectItem>
              {musicTracks.map(track => (
                <SelectItem key={track.id} value={track.id}>
                  {track.title || "Untitled Track"}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {previewAudioUrl && selectedMusicId && selectedMusicId !== "none" && (
            <audio controls src={previewAudioUrl} className="w-full h-8 mt-1" preload="metadata" />
          )}
        </div>

        {/* Export info */}
        <div className="space-y-2">
          <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
            <Film className="w-3.5 h-3.5" /> Output
          </label>
          <div className="bg-muted/50 rounded-lg p-3 text-xs text-muted-foreground space-y-1">
            <p>• {SLIDES.length} slides with cross-fade transitions</p>
            <p>• 1920×1080 HD resolution</p>
            <p>• ~{Math.round(SLIDES.reduce((a, s) => a + s.duration, 0) / 1000)}s duration</p>
            <p>• WebM format (uploadable to YouTube, social media)</p>
          </div>
        </div>
      </div>

      {/* Export button + progress */}
      <div className="flex items-center gap-3">
        <button
          onClick={exportVideo}
          disabled={isExporting}
          className="flex items-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground rounded-lg text-sm font-semibold hover:bg-primary/90 disabled:opacity-50 transition-colors"
        >
          {isExporting ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Download className="w-4 h-4" />
          )}
          {isExporting ? exportPhase : "Export Video"}
        </button>

        {isExporting && (
          <div className="flex-1 space-y-1">
            <div className="h-2 bg-muted rounded-full overflow-hidden">
              <div
                className="h-full bg-primary transition-all duration-300 rounded-full"
                style={{ width: `${progress}%` }}
              />
            </div>
            <p className="text-[10px] text-muted-foreground">{progress}%</p>
          </div>
        )}
      </div>

      {/* Hidden canvas for recording */}
      <canvas ref={canvasRef} className="hidden" />
    </div>
  );
};

export default PromoExporter;
