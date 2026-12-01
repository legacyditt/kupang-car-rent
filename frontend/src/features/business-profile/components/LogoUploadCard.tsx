import { RotateCcw, Upload } from "lucide-react";
import { useRef, useState, type ChangeEvent } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ApiError, uploadAdminImage } from "@/lib/api";
import { notifyError } from "@/lib/notify";
import {
  DEFAULT_BUSINESS_PROFILE,
  validateLogoFile,
} from "../utils/business-profile";

interface LogoUploadCardProps {
  businessName: string;
  logoPath: string;
  onLogoChange: (url: string) => Promise<void> | void;
  onResetLogo: () => Promise<void> | void;
}

export function LogoUploadCard({
  businessName,
  logoPath,
  onLogoChange,
  onResetLogo,
}: LogoUploadCardProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const isCustomLogo = logoPath !== DEFAULT_BUSINESS_PROFILE.logoPath;

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    setLogoError(null);
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const validation = validateLogoFile({ type: file.type, size: file.size });
    if (!validation.ok) {
      setLogoError(validation.error);
      notifyError("File logo tidak valid", validation.error);
      return;
    }

    setIsUploading(true);
    try {
      const uploaded = await uploadAdminImage("/admin/uploads/logo", file);
      await onLogoChange(uploaded.url);
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "Gagal mengunggah logo.";
      setLogoError(message);
      notifyError("Gagal mengunggah logo", message);
    } finally {
      setIsUploading(false);
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-col gap-3 rounded-xl border border-hairline bg-obsidian p-4 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="button"
          disabled={isUploading}
          onClick={() => inputRef.current?.click()}
          className="flex items-center gap-4 text-left transition-opacity hover:opacity-85 disabled:opacity-60"
        >
          <img
            src={logoPath}
            alt={businessName}
            className="h-14 w-auto max-w-[140px] rounded-md object-contain"
          />
          <div className="min-w-0">
            <p className="font-display text-sm font-bold text-white uppercase">
              {businessName}
            </p>
            <p className="mt-0.5 inline-flex items-center gap-1.5 font-mono text-[10px] text-gold">
              <Upload className="h-3 w-3" aria-hidden="true" />
              {isUploading
                ? "Mengunggah logo ke Cloudinary..."
                : "Klik untuk ganti logo (.png / .jpg / .webp, maks 1MB)"}
            </p>
          </div>
        </button>

        {isCustomLogo && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isUploading}
            onClick={() => {
              setLogoError(null);
              setConfirmResetOpen(true);
            }}
            className="h-8 gap-1.5 self-start border-hairline bg-carbon font-mono text-[10px] text-brand-muted hover:text-white sm:self-auto"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            Reset Default
          </Button>
        )}

        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={handleFileChange}
          className="hidden"
        />
      </div>

      {logoError && (
        <p className="font-mono text-[11px] text-red-400">{logoError}</p>
      )}

      <ConfirmDialog
        open={confirmResetOpen}
        onOpenChange={setConfirmResetOpen}
        variant="warning"
        title="Reset Logo ke Default?"
        description="Logo bisnis saat ini akan dikembalikan ke logo default Aventra Rental."
        confirmLabel="Ya, Reset Logo"
        isPending={isResetting}
        onConfirm={async () => {
          setIsResetting(true);
          try {
            await onResetLogo();
          } finally {
            setIsResetting(false);
          }
        }}
      />
    </div>
  );
}
