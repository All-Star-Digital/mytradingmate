import { useState, useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { ChevronDown, ChevronRight, Lock, Trash2, Clock, ImagePlus, X } from "lucide-react";
import { DeleteConfirmDialog, useDeleteConfirm } from "@/components/ui/delete-confirm-dialog";
import { format } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

const DREAM_PROMPTS: { emoji: string; label: string; color: string; textColor: string; question: string; placeholder: string }[] = [
  { emoji: "🏖️", label: "Dream Holiday", color: "from-cyan-500/20 to-blue-500/20 border-cyan-500/30", textColor: "text-cyan-400", question: "🌴 Where will you go and why?", placeholder: "e.g. Maldives — crystal clear water, overwater bungalow, total peace..." },
  { emoji: "🏡", label: "Dream Home", color: "from-green-500/20 to-emerald-500/20 border-green-500/30", textColor: "text-green-400", question: "🏠 Describe your dream home. Where is it? What does it look like?", placeholder: "e.g. A modern farmhouse on acreage with mountain views, huge kitchen, wrap-around porch..." },
  { emoji: "🚗", label: "Dream Car", color: "from-orange-500/20 to-amber-500/20 border-orange-500/30", textColor: "text-orange-400", question: "🏎️ What car would you drive? How would it feel behind the wheel?", placeholder: "e.g. Porsche 911 GT3 — the sound of that engine, weekend drives on the coast..." },
  { emoji: "💼", label: "Quit My Job", color: "from-purple-500/20 to-violet-500/20 border-purple-500/30", textColor: "text-purple-400", question: "🎉 What would it feel like to hand in your resignation? What would that day look like?", placeholder: "e.g. Walking out with a smile, no alarm the next morning, finally free to build my own future..." },
  { emoji: "🧘", label: "No More Stress", color: "from-pink-500/20 to-rose-500/20 border-pink-500/30", textColor: "text-pink-400", question: "😌 What does a stress-free life look like for you? What would change?", placeholder: "e.g. Sleeping through the night, no Sunday scaries, choosing peace over pressure..." },
  { emoji: "👨‍👩‍👧‍👦", label: "Family Security", color: "from-yellow-500/20 to-amber-500/20 border-yellow-500/30", textColor: "text-yellow-400", question: "❤️ What does financial security mean for your family? How would their lives change?", placeholder: "e.g. Kids never worry about money, family holidays every year, parents fully taken care of..." },
  { emoji: "🌍", label: "Travel The World", color: "from-teal-500/20 to-cyan-500/20 border-teal-500/30", textColor: "text-teal-400", question: "✈️ Where would you go first? What experiences are on your bucket list?", placeholder: "e.g. Start in Japan during cherry blossom season, then Europe by train, then South America..." },
  { emoji: "📚", label: "Financial Education", color: "from-indigo-500/20 to-blue-500/20 border-indigo-500/30", textColor: "text-indigo-400", question: "🧠 What would you learn? How would better knowledge change your trading?", placeholder: "e.g. Master options strategies, attend trading bootcamps, learn from the best mentors..." },
  { emoji: "🎓", label: "Kids' Education", color: "from-sky-500/20 to-blue-500/20 border-sky-500/30", textColor: "text-sky-400", question: "👩‍🎓 What kind of education do you dream of for your kids?", placeholder: "e.g. Best private school, university fund fully covered, study abroad if they want..." },
  { emoji: "🏄", label: "Live By The Beach", color: "from-blue-500/20 to-sky-500/20 border-blue-500/30", textColor: "text-blue-400", question: "🌊 Where is your dream beach? What would your daily life look like there?", placeholder: "e.g. Byron Bay — morning surf, coffee by the ocean, trading with the waves in the background..." },
  { emoji: "🎸", label: "Follow My Passion", color: "from-red-500/20 to-rose-500/20 border-red-500/30", textColor: "text-red-400", question: "🔥 What passion would you finally pursue full-time?", placeholder: "e.g. Start a music studio, paint every day, build that app I've been dreaming of..." },
  { emoji: "🤲", label: "Give Back / Charity", color: "from-lime-500/20 to-green-500/20 border-lime-500/30", textColor: "text-lime-400", question: "💚 How would you give back? What cause is close to your heart?", placeholder: "e.g. Build a school in my hometown, fund scholarships, support animal rescue shelters..." },
];

const FREEDOM_PROMPTS = [
  { emoji: "☀️", label: "Wake up without an alarm", question: "🌅 Imagine no alarm, no rush. What does your perfect morning look like?", placeholder: "e.g. Slow coffee on the balcony, sunrise yoga, breakfast with the family..." },
  { emoji: "🛫", label: "Book a flight on a whim", question: "✈️ You see a cheap fare — you just book it. Where are you going and who with?", placeholder: "e.g. Surprise weekend in Bali with my partner, or a solo trip to Tokyo..." },
  { emoji: "🍽️", label: "Never check a menu price", question: "🥂 You sit down at a nice restaurant and just order what you want. How does that feel?", placeholder: "e.g. Pure freedom — ordering the wagyu, the wine, the dessert without a second thought..." },
  { emoji: "🎁", label: "Spoil the people I love", question: "💝 Who would you spoil first and how? What would their face look like?", placeholder: "e.g. Pay off mum's mortgage, surprise my best friend with concert tickets, treat my kids..." },
  { emoji: "🕐", label: "Own my time completely", question: "⏰ Your calendar is empty. You decide every hour. What does your ideal day look like?", placeholder: "e.g. Morning surf, lunch with friends, afternoon trading, evening with family..." },
  { emoji: "🏋️", label: "Focus on my health", question: "💪 With unlimited time and resources, how would you transform your health?", placeholder: "e.g. Personal trainer, meal prep chef, daily meditation, run a marathon..." },
  { emoji: "🌱", label: "Invest in my growth", question: "🧠 What would you learn or master if money and time weren't barriers?", placeholder: "e.g. Learn a new language, get a pilot's license, study psychology, write a book..." },
  { emoji: "🐕", label: "Rescue animals", question: "🐾 How would you help animals? What would your rescue dream look like?", placeholder: "e.g. Buy land for a sanctuary, foster dogs, fund local shelters, adopt a dozen cats..." },
];

const FireMeUpGoals = () => {
  const { user } = useAuth();
  const [selectedDreams, setSelectedDreams] = useState<Record<string, string>>({});
  const [dreamAnswers, setDreamAnswers] = useState<Record<string, string>>({});
  const [dreamImages, setDreamImages] = useState<Record<string, string>>({});
  const [uploadingFor, setUploadingFor] = useState<string | null>(null);
  const [lockedDreams, setLockedDreams] = useState<Record<string, boolean>>({});
  const [selectedFreedoms, setSelectedFreedoms] = useState<Record<string, string>>({});
  const [freedomAnswers, setFreedomAnswers] = useState<Record<string, string>>({});
  const [lockedFreedoms, setLockedFreedoms] = useState<Record<string, boolean>>({});
  const [customDreams, setCustomDreams] = useState<{ label: string; answer: string; image?: string; addedAt: string }[]>([]);
  const [customDreamInput, setCustomDreamInput] = useState("");
  const [uploadingCustomIdx, setUploadingCustomIdx] = useState<number | null>(null);
  const [dreamsOpen, setDreamsOpen] = useState(true);
  const [freedomOpen, setFreedomOpen] = useState(false);
  const fireDeleteConfirm = useDeleteConfirm();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const customFileInputRef = useRef<HTMLInputElement>(null);

  const handleImageUpload = async (file: File, dreamLabel: string) => {
    if (!user) return;
    if (file.size > 5 * 1024 * 1024) { toast.error("Image must be under 5MB"); return; }
    setUploadingFor(dreamLabel);
    const ext = file.name.split(".").pop();
    const path = `${user.id}/${Date.now()}-${dreamLabel.replace(/[^a-zA-Z0-9]/g, "_")}.${ext}`;
    const { error } = await supabase.storage.from("goal-images").upload(path, file);
    if (error) { toast.error("Upload failed"); setUploadingFor(null); return; }
    const { data: signedData } = await supabase.storage.from("goal-images").createSignedUrl(path, 3600);
    setDreamImages(prev => ({ ...prev, [dreamLabel]: signedData?.signedUrl || path }));
    setUploadingFor(null);
    toast.success("Photo uploaded! 📸");
  };

  const handleCustomImageUpload = async (file: File, idx: number) => {
    if (!user) return;
    if (file.size > 5 * 1024 * 1024) { toast.error("Image must be under 5MB"); return; }
    setUploadingCustomIdx(idx);
    const ext = file.name.split(".").pop();
    const path = `${user.id}/${Date.now()}-custom-${idx}.${ext}`;
    const { error } = await supabase.storage.from("goal-images").upload(path, file);
    if (error) { toast.error("Upload failed"); setUploadingCustomIdx(null); return; }
    const { data: signedData } = await supabase.storage.from("goal-images").createSignedUrl(path, 3600);
    setCustomDreams(prev => prev.map((d, i) => i === idx ? { ...d, image: signedData?.signedUrl || path } : d));
    setUploadingCustomIdx(null);
    toast.success("Photo uploaded! 📸");
  };

  const toggleDream = (label: string) => {
    setSelectedDreams(prev => {
      if (prev[label]) { const next = { ...prev }; delete next[label]; return next; }
      return { ...prev, [label]: new Date().toISOString() };
    });
  };

  const removeDream = (label: string) => {
    setSelectedDreams(prev => { const n = { ...prev }; delete n[label]; return n; });
    setDreamAnswers(prev => { const n = { ...prev }; delete n[label]; return n; });
    setDreamImages(prev => { const n = { ...prev }; delete n[label]; return n; });
  };

  const toggleFreedom = (label: string) => {
    setSelectedFreedoms(prev => {
      if (prev[label]) { const next = { ...prev }; delete next[label]; return next; }
      return { ...prev, [label]: new Date().toISOString() };
    });
  };

  const removeFreedom = (label: string) => {
    setSelectedFreedoms(prev => { const n = { ...prev }; delete n[label]; return n; });
    setFreedomAnswers(prev => { const n = { ...prev }; delete n[label]; return n; });
  };

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <div className="text-center space-y-1">
        <h2 className="text-2xl font-bold text-foreground">🔥 Fire Me Up Goals</h2>
        <p className="text-sm text-muted-foreground">What drives you? Let your dreams fuel your discipline</p>
      </div>

      {/* Dream Bubbles */}
      <Card className="border-cyan-500/20 bg-gradient-to-br from-cyan-500/5 to-teal-500/10">
        <CardHeader className="cursor-pointer select-none" onClick={() => setDreamsOpen(!dreamsOpen)}>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-xl">✨ What Are You Dreaming Of?</CardTitle>
            {dreamsOpen ? <ChevronDown className="w-5 h-5 text-muted-foreground" /> : <ChevronRight className="w-5 h-5 text-muted-foreground" />}
          </div>
          <p className="text-sm text-muted-foreground">Tap the dreams that fire you up! Select as many as you want 🔥</p>
        </CardHeader>
        {dreamsOpen && (
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-3">
              {DREAM_PROMPTS.map(dream => {
                const isSelected = !!selectedDreams[dream.label];
                return (
                  <button
                    key={dream.label}
                    onClick={() => toggleDream(dream.label)}
                    className={`px-4 py-2.5 rounded-2xl text-sm font-medium border transition-all duration-200 ${
                      isSelected
                        ? `bg-gradient-to-r ${dream.color} ${dream.textColor} border-current scale-105 shadow-lg`
                        : "bg-muted/50 border-border text-muted-foreground hover:text-foreground hover:border-muted-foreground/50 hover:scale-102"
                    }`}
                  >
                    <span className="text-lg mr-1.5">{dream.emoji}</span>
                    {dream.label}
                  </button>
                );
              })}
            </div>

            {Object.keys(selectedDreams).length > 0 && (
              <div className="space-y-3 pt-2">
                {Object.entries(selectedDreams).map(([dreamLabel, timestamp]) => {
                  const dream = DREAM_PROMPTS.find(d => d.label === dreamLabel);
                  if (!dream) return null;
                  const imageUrl = dreamImages[dreamLabel];
                  return (
                    <div key={dreamLabel} className={`rounded-xl border p-4 space-y-3 bg-gradient-to-r ${dream.color}`}>
                      <div className="flex items-center justify-between">
                        <p className={`text-sm font-semibold ${dream.textColor}`}>{dream.question}</p>
                        <div className="flex gap-1">
                          {lockedDreams[dreamLabel] && (
                            <button onClick={() => { setLockedDreams(prev => ({ ...prev, [dreamLabel]: false })); toast("Dream unlocked for editing 🔓"); }}
                              className="flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] text-muted-foreground hover:text-foreground border border-border hover:bg-accent transition-colors">
                              <Lock className="w-3 h-3" /> Unlock
                            </button>
                          )}
                          <button onClick={() => fireDeleteConfirm.requestDelete(`dream:${dreamLabel}`)} className="p-1 rounded-md text-muted-foreground hover:text-destructive transition-colors"><Trash2 className="w-4 h-4" /></button>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                        <Clock className="w-3 h-3" /><span>Added {format(new Date(timestamp), "dd MMM yyyy 'at' h:mm a")}</span>
                      </div>
                      {lockedDreams[dreamLabel] ? (
                        <div className="bg-gradient-to-r from-primary/10 via-secondary/10 to-primary/10 rounded-lg p-4 border border-primary/20">
                          <p className="text-base font-semibold text-foreground whitespace-pre-wrap leading-relaxed italic">"{dreamAnswers[dreamLabel]}"</p>
                        </div>
                      ) : (
                        <>
                          <Textarea placeholder={dream.placeholder} value={dreamAnswers[dreamLabel] || ""} onChange={e => setDreamAnswers(prev => ({ ...prev, [dreamLabel]: e.target.value }))} className="bg-background/50 border-border min-h-[80px] text-sm" />
                          {(dreamAnswers[dreamLabel] || "").trim() && (
                            <Button size="sm" onClick={() => { setLockedDreams(prev => ({ ...prev, [dreamLabel]: true })); toast.success("Dream saved & locked! ✨🔒"); }} className="w-full">
                              <Lock className="w-4 h-4 mr-2" /> Save & Lock 🔒
                            </Button>
                          )}
                        </>
                      )}
                      {imageUrl ? (
                        <div className="relative group">
                          <img src={imageUrl} alt={dreamLabel} className="w-full max-h-48 object-cover rounded-lg border border-border" />
                          <button onClick={() => setDreamImages(prev => { const n = { ...prev }; delete n[dreamLabel]; return n; })} className="absolute top-2 right-2 p-1 rounded-full bg-background/80 text-muted-foreground hover:text-foreground opacity-0 group-hover:opacity-100 transition-opacity"><X className="w-4 h-4" /></button>
                        </div>
                      ) : (
                        <button onClick={() => { if (fileInputRef.current) { fileInputRef.current.setAttribute("data-dream", dreamLabel); fileInputRef.current.click(); } }} disabled={uploadingFor === dreamLabel}
                          className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium border border-dashed transition-all ${dream.textColor} border-current/30 hover:bg-background/30`}>
                          <ImagePlus className="w-4 h-4" /> {uploadingFor === dreamLabel ? "Uploading..." : "📸 Add a photo of your dream"}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={e => { const file = e.target.files?.[0]; const dreamLabel = fileInputRef.current?.getAttribute("data-dream"); if (file && dreamLabel) handleImageUpload(file, dreamLabel); e.target.value = ""; }} />

            {customDreams.length > 0 && (
              <div className="space-y-3 pt-2">
                {customDreams.map((cd, idx) => (
                  <div key={idx} className="rounded-xl border border-primary/20 bg-primary/5 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-semibold text-primary">✨ {cd.label}</p>
                      <button onClick={() => fireDeleteConfirm.requestDelete(`custom:${idx}`)} className="p-1 rounded-md text-muted-foreground hover:text-destructive transition-colors"><Trash2 className="w-4 h-4" /></button>
                    </div>
                    <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground"><Clock className="w-3 h-3" /><span>Added {format(new Date(cd.addedAt), "dd MMM yyyy 'at' h:mm a")}</span></div>
                    <p className="text-xs text-muted-foreground">Tell us more — what does this dream look like and how would it feel? 💭</p>
                    <Textarea placeholder="Describe your dream in detail..." value={cd.answer} onChange={e => setCustomDreams(prev => prev.map((d, i) => i === idx ? { ...d, answer: e.target.value } : d))} className="bg-background/50 border-border min-h-[80px] text-sm" />
                    {cd.image ? (
                      <div className="relative group">
                        <img src={cd.image} alt={cd.label} className="w-full max-h-48 object-cover rounded-lg border border-border" />
                        <button onClick={() => setCustomDreams(prev => prev.map((d, i) => i === idx ? { ...d, image: undefined } : d))} className="absolute top-2 right-2 p-1 rounded-full bg-background/80 text-muted-foreground hover:text-foreground opacity-0 group-hover:opacity-100 transition-opacity"><X className="w-4 h-4" /></button>
                      </div>
                    ) : (
                      <button onClick={() => { if (customFileInputRef.current) { customFileInputRef.current.setAttribute("data-idx", String(idx)); customFileInputRef.current.click(); } }} disabled={uploadingCustomIdx === idx}
                        className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium border border-dashed border-primary/30 text-primary hover:bg-primary/10 transition-all">
                        <ImagePlus className="w-4 h-4" /> {uploadingCustomIdx === idx ? "Uploading..." : "📸 Add a photo of your dream"}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}

            <input ref={customFileInputRef} type="file" accept="image/*" className="hidden" onChange={e => { const file = e.target.files?.[0]; const idx = customFileInputRef.current?.getAttribute("data-idx"); if (file && idx != null) handleCustomImageUpload(file, parseInt(idx)); e.target.value = ""; }} />

            <div className="flex gap-2">
              <Input placeholder="✍️ Add your own dream..." value={customDreamInput} onChange={e => setCustomDreamInput(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter" && customDreamInput.trim()) { setCustomDreams(prev => [...prev, { label: customDreamInput.trim(), answer: "", addedAt: new Date().toISOString() }]); setCustomDreamInput(""); } }}
                className="bg-muted border-border flex-1" />
              <button onClick={() => { if (customDreamInput.trim()) { setCustomDreams(prev => [...prev, { label: customDreamInput.trim(), answer: "", addedAt: new Date().toISOString() }]); setCustomDreamInput(""); } }}
                className="px-3 py-2 rounded-lg bg-primary/10 text-primary border border-primary/20 hover:bg-primary/20 transition-colors font-medium text-lg">+</button>
            </div>
            {customDreamInput && <p className="text-xs text-muted-foreground">Press Enter or + to add</p>}
          </CardContent>
        )}
      </Card>

      {/* Financial Freedom */}
      <Card className="border-amber-500/20 bg-gradient-to-br from-amber-500/5 to-yellow-500/10">
        <CardHeader className="cursor-pointer select-none" onClick={() => setFreedomOpen(!freedomOpen)}>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-xl">🦋 What Does Financial Freedom Look Like?</CardTitle>
            {freedomOpen ? <ChevronDown className="w-5 h-5 text-muted-foreground" /> : <ChevronRight className="w-5 h-5 text-muted-foreground" />}
          </div>
          <p className="text-sm text-muted-foreground">Pick the ones that make your heart sing 💛</p>
        </CardHeader>
        {freedomOpen && (
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {FREEDOM_PROMPTS.map(item => {
                const isSelected = !!selectedFreedoms[item.label];
                return (
                  <button key={item.label} onClick={() => toggleFreedom(item.label)}
                    className={`flex items-center gap-3 px-4 py-3 rounded-xl border text-left text-sm font-medium transition-all duration-200 ${
                      isSelected ? "bg-amber-500/10 border-amber-500/30 text-amber-400 shadow-md" : "bg-muted/50 border-border text-muted-foreground hover:text-foreground hover:bg-muted"
                    }`}>
                    <span className="text-2xl">{item.emoji}</span><span>{item.label}</span>
                    {isSelected && <span className="ml-auto text-lg">✅</span>}
                  </button>
                );
              })}
            </div>

            {Object.keys(selectedFreedoms).length > 0 && (
              <div className="space-y-3 pt-2">
                {Object.entries(selectedFreedoms).map(([freedomLabel, timestamp]) => {
                  const freedom = FREEDOM_PROMPTS.find(f => f.label === freedomLabel);
                  if (!freedom) return null;
                  return (
                    <div key={freedomLabel} className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-4 space-y-2">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-semibold text-amber-400">{freedom.question}</p>
                        <div className="flex gap-1">
                          {lockedFreedoms[freedomLabel] && (
                            <button onClick={() => { setLockedFreedoms(prev => ({ ...prev, [freedomLabel]: false })); toast("Freedom unlocked for editing 🔓"); }}
                              className="flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] text-muted-foreground hover:text-foreground border border-border hover:bg-accent transition-colors">
                              <Lock className="w-3 h-3" /> Unlock
                            </button>
                          )}
                          <button onClick={() => fireDeleteConfirm.requestDelete(`freedom:${freedomLabel}`)} className="p-1 rounded-md text-muted-foreground hover:text-destructive transition-colors"><Trash2 className="w-4 h-4" /></button>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground"><Clock className="w-3 h-3" /><span>Added {format(new Date(timestamp), "dd MMM yyyy 'at' h:mm a")}</span></div>
                      {lockedFreedoms[freedomLabel] ? (
                        <div className="bg-gradient-to-r from-primary/10 via-secondary/10 to-primary/10 rounded-lg p-4 border border-primary/20">
                          <p className="text-base font-semibold text-foreground whitespace-pre-wrap leading-relaxed italic">"{freedomAnswers[freedomLabel]}"</p>
                        </div>
                      ) : (
                        <>
                          <Textarea placeholder={freedom.placeholder} value={freedomAnswers[freedomLabel] || ""} onChange={e => setFreedomAnswers(prev => ({ ...prev, [freedomLabel]: e.target.value }))} className="bg-background/50 border-border min-h-[80px] text-sm" />
                          {(freedomAnswers[freedomLabel] || "").trim() && (
                            <Button size="sm" onClick={() => { setLockedFreedoms(prev => ({ ...prev, [freedomLabel]: true })); toast.success("Freedom saved & locked! 🦋🔒"); }} className="w-full">
                              <Lock className="w-4 h-4 mr-2" /> Save & Lock 🔒
                            </Button>
                          )}
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        )}
      </Card>

      <div className="text-center py-6 space-y-2">
        <p className="text-2xl">🌟 Keep your eyes on the prize 🌟</p>
        <p className="text-sm text-muted-foreground">Every trade brings you one step closer to your dreams</p>
        <div className="flex justify-center gap-2 text-2xl pt-2">🎯 📈 💪 🔥 🚀</div>
      </div>
      <DeleteConfirmDialog
        open={fireDeleteConfirm.isOpen}
        onOpenChange={() => fireDeleteConfirm.cancelDelete()}
        onConfirm={() => fireDeleteConfirm.confirmDelete((id) => {
          if (id.startsWith('dream:')) removeDream(id.replace('dream:', ''));
          else if (id.startsWith('custom:')) setCustomDreams(prev => prev.filter((_, i) => i !== Number(id.replace('custom:', ''))));
          else if (id.startsWith('freedom:')) removeFreedom(id.replace('freedom:', ''));
        })}
        title="Delete Item"
        description="Are you sure you want to delete this? This action cannot be undone."
      />
    </div>
  );
};

export default FireMeUpGoals;
