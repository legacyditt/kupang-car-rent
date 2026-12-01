import type { ReactNode } from "react";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "danger" | "warning";
  isPending?: boolean;
  onConfirm: () => Promise<void> | void;
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "Hapus",
  cancelLabel = "Batal",
  variant = "danger",
  isPending = false,
  onConfirm,
}: ConfirmDialogProps) {
  const isDanger = variant === "danger";

  async function handleConfirm() {
    if (isPending) return;
    await onConfirm();
    onOpenChange(false);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!isPending) onOpenChange(next);
      }}
    >
      <DialogContent
        showCloseButton={!isPending}
        className="border-hairline bg-carbon text-white sm:max-w-md"
      >
        <DialogHeader>
          <div className="flex items-start gap-3 text-left">
            <div
              className={cn(
                "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border",
                isDanger
                  ? "border-red-400/35 bg-red-400/15 text-red-400"
                  : "border-gold/35 bg-gold/15 text-gold"
              )}
            >
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <DialogTitle className="font-display text-base font-bold text-white">
                {title}
              </DialogTitle>
              <DialogDescription className="text-xs leading-relaxed text-brand-muted">
                {description}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <DialogFooter className="mt-2 gap-2 sm:gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={isPending}
            onClick={() => onOpenChange(false)}
            className="h-9 border-hairline bg-obsidian font-mono text-[11px] font-bold text-brand-muted uppercase hover:text-white"
          >
            {cancelLabel}
          </Button>
          <Button
            type="button"
            disabled={isPending}
            onClick={handleConfirm}
            className={cn(
              "h-9 font-mono text-[11px] font-bold uppercase",
              isDanger
                ? "bg-red-500 text-white hover:bg-red-400"
                : "bg-gold text-obsidian hover:bg-gold-light"
            )}
          >
            {isPending ? "Memproses..." : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

