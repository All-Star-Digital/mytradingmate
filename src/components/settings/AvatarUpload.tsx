import { useState, useRef } from "react";
import { Camera, Loader2 } from "lucide-react";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface AvatarUploadProps {
  userId: string;
  avatarUrl: string;
  displayName: string;
  onAvatarChange: (url: string) => void;
}

const AvatarUpload = ({ userId, avatarUrl, displayName, onAvatarChange }: AvatarUploadProps) => {
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const getInitials = (name: string) => {
    if (!name) return "👤";
    return name.slice(0, 2).toUpperCase();
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Please upload an image file");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image must be under 5MB");
      return;
    }

    setUploading(true);
    const ext = file.name.split(".").pop();
    const filePath = `${userId}/avatar.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from("avatars")
      .upload(filePath, file, { upsert: true });

    if (uploadError) {
      toast.error("Failed to upload avatar");
      setUploading(false);
      return;
    }

    // Store only the file path (bucket is private, use signed URLs to display)
    const avatarPath = filePath;

    const { error: updateError } = await supabase
      .from("profiles")
      .update({ avatar_url: avatarPath } as any)
      .eq("user_id", userId);

    setUploading(false);
    if (updateError) {
      toast.error("Failed to save avatar");
    } else {
      // Generate a signed URL for immediate display
      const { data: signedData } = await supabase.storage
        .from("avatars")
        .createSignedUrl(avatarPath, 3600);
      onAvatarChange(signedData?.signedUrl || "");
      toast.success("🖼️ Profile picture updated!");
    }
  };

  return (
    <div className="flex flex-col items-center gap-3">
      <div
        className="relative group cursor-pointer"
        onClick={() => fileInputRef.current?.click()}
      >
        <Avatar className="h-24 w-24 border-2 border-primary/30">
          {avatarUrl ? (
            <AvatarImage src={avatarUrl} alt="Profile" />
          ) : null}
          <AvatarFallback className="text-lg font-bold bg-primary/10 text-primary">
            {getInitials(displayName)}
          </AvatarFallback>
        </Avatar>
        <div className="absolute inset-0 flex items-center justify-center rounded-full bg-background/60 opacity-0 group-hover:opacity-100 transition-opacity">
          {uploading ? (
            <Loader2 className="w-6 h-6 animate-spin text-primary" />
          ) : (
            <Camera className="w-6 h-6 text-primary" />
          )}
        </div>
      </div>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleUpload}
        disabled={uploading}
      />
      <p className="text-xs text-muted-foreground">Click to upload photo</p>
    </div>
  );
};

export default AvatarUpload;
