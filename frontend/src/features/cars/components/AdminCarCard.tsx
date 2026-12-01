import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useSubmitLock } from "@/hooks/useSubmitLock";
import { cn, formatRupiah } from "@/lib/utils";
import type {
  CarItem,
  CarStatus,
  CarUnitItem,
  CarUnitOwnership,
} from "../types/car.types";
import {
  CAR_STATUS_LABELS,
  CAR_TRANSMISSION_LABELS,
} from "../utils/car-admin";

interface AdminCarCardProps {
  car: CarItem;
  onEdit: (car: CarItem) => void;
  onStatusChange: (carId: string, status: CarStatus) => void;
  onAddUnit?: (
    carId: string,
    input: {
      label?: string;
      plateNumber?: string | null;
      transmission: "MATIC" | "MANUAL";
      ownership?: CarUnitOwnership;
      partnerName?: string | null;
    }
  ) => Promise<void>;
  onAddUnitsBatch?: (
    carId: string,
    input: {
      count: number;
      transmission: "MATIC" | "MANUAL";
      ownership?: CarUnitOwnership;
      partnerName?: string | null;
    }
  ) => Promise<void>;
  onUpdateUnitStatus?: (unitId: string, status: CarStatus) => Promise<void>;
  onUpdateUnitPlate?: (unitId: string, plateNumber: string | null) => Promise<void>;
  onDeleteUnit?: (unitId: string) => Promise<void>;
}

const STATUS_BADGE_MAP: Record<CarStatus, string> = {
  AVAILABLE: "border-emerald-400/40 bg-emerald-400/15 text-emerald-400",
  RENTED: "border-sky-400/40 bg-sky-400/15 text-sky-400",
  MAINTENANCE: "border-red-400/40 bg-red-400/15 text-red-400",
  INACTIVE: "border-hairline bg-obsidian text-brand-muted",
};

const CAR_STATUSES: CarStatus[] = [
  "AVAILABLE",
  "RENTED",
  "MAINTENANCE",
  "INACTIVE",
];

export function AdminCarCard({
  car,
  onEdit,
  onStatusChange,
  onAddUnit,
  onAddUnitsBatch,
  onUpdateUnitStatus,
  onUpdateUnitPlate,
  onDeleteUnit,
}: AdminCarCardProps) {
  const isMaintenance = car.status === "MAINTENANCE";
  const units: CarUnitItem[] = car.units ?? [];
  const [showAddUnit, setShowAddUnit] = useState(false);
  const [unitCount, setUnitCount] = useState(1);
  const [unitLabel, setUnitLabel] = useState(`${car.name} #${units.length + 1}`);
  const [plateNumber, setPlateNumber] = useState("");
  const [unitTrans, setUnitTrans] = useState<"MATIC" | "MANUAL">(
    car.transmission === "MATIC" ? "MATIC" : "MANUAL"
  );
  const [unitOwnership, setUnitOwnership] = useState<CarUnitOwnership>("OWNED");
  const [partnerName, setPartnerName] = useState("");
  const [editingPlateUnitId, setEditingPlateUnitId] = useState<string | null>(
    null
  );
  const [editingPlateValue, setEditingPlateValue] = useState("");
  const [deletingUnit, setDeletingUnit] = useState<CarUnitItem | null>(null);
  const [isDeletingUnit, setIsDeletingUnit] = useState(false);
  const [unitError, setUnitError] = useState<string | null>(null);
  const { isSubmitting: isAddingUnit, runWithLock: runAddUnitLock } =
    useSubmitLock();

  async function handleAddUnitSubmit(e: FormEvent) {
    e.preventDefault();
    if (!onAddUnit && !onAddUnitsBatch) return;
    setUnitError(null);
    await runAddUnitLock(async () => {
      try {
        const normalizedPartner =
          unitOwnership === "PARTNER" ? partnerName.trim() || null : null;
        if (unitCount > 1 && onAddUnitsBatch) {
          await onAddUnitsBatch(car.id, {
            count: unitCount,
            transmission: unitTrans,
            ownership: unitOwnership,
            partnerName: normalizedPartner,
          });
        } else if (onAddUnit) {
          await onAddUnit(car.id, {
            label: unitLabel.trim() || undefined,
            plateNumber: plateNumber.trim().toUpperCase() || null,
            transmission: unitTrans,
            ownership: unitOwnership,
            partnerName: normalizedPartner,
          });
        }
        setUnitCount(1);
        setPlateNumber("");
        setPartnerName("");
        setUnitOwnership("OWNED");
        setShowAddUnit(false);
      } catch (err) {
        setUnitError(
          err instanceof Error ? err.message : "Gagal menambah unit fisik."
        );
      }
    });
  }

  async function handleSaveUnitPlate(unitId: string) {
    if (!onUpdateUnitPlate) return;
    setUnitError(null);
    try {
      await onUpdateUnitPlate(
        unitId,
        editingPlateValue.trim().toUpperCase() || null
      );
      setEditingPlateUnitId(null);
      setEditingPlateValue("");
    } catch (err) {
      setUnitError(
        err instanceof Error ? err.message : "Gagal memperbarui plat nomor."
      );
    }
  }

  return (
    <Card
      className={cn(
        "rounded-2xl bg-carbon text-white transition-colors",
        isMaintenance ? "border-red-400/35" : "border-hairline hover:border-gold/40"
      )}
    >
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            <div className="flex h-16 w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-hairline bg-white p-1.5">
              <img
                src={car.imageUrl}
                alt={car.name}
                width={96}
                height={64}
                className="h-full w-full object-contain"
              />
            </div>

            <div className="min-w-0">
              <p className="truncate font-mono text-[10px] tracking-widest text-brand-muted uppercase">
                {CAR_TRANSMISSION_LABELS[car.transmission ?? "BOTH"] ??
                  "Matic / Manual"}{" "}
                • {car.capacityLabel} • {units.length} Unit
              </p>
              <h3 className="mt-1 truncate font-display text-lg font-bold text-white">
                {car.name}
              </h3>
              <p className="mt-1 font-mono text-sm font-bold text-gold tabular-nums">
                {formatRupiah(car.pricePerDay)}{" "}
                <span className="text-[11px] font-normal text-brand-muted">
                  / hari
                </span>
              </p>
            </div>
          </div>

          <Badge
            className={cn(
              "shrink-0 rounded-md border font-mono text-[10px] font-bold uppercase",
              STATUS_BADGE_MAP[car.status]
            )}
          >
            {CAR_STATUS_LABELS[car.status]}
          </Badge>
        </div>

        {/* Physical Units & Plate Numbers (Admin-Only) */}
        <div className="mt-4 space-y-2 border-t border-hairline pt-3">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-bold tracking-wider text-brand-muted uppercase">
              Unit Fisik &amp; Plat Nomor
            </span>
            {onAddUnit && (
              <button
                type="button"
                onClick={() => {
                  setUnitLabel(`${car.name} #${units.length + 1}`);
                  setUnitError(null);
                  setShowAddUnit((prev) => !prev);
                }}
                className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-gold hover:text-gold-light"
              >
                <Plus className="h-3 w-3" aria-hidden="true" />
                Tambah Unit
              </button>
            )}
          </div>

          {units.map((u) => {
            const isPartner = u.ownership === "PARTNER";
            const isEditingPlate = editingPlateUnitId === u.id;
            return (
              <div
                key={u.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-hairline bg-obsidian px-2.5 py-1.5 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {isEditingPlate ? (
                      <div className="flex items-center gap-1">
                        <Input
                          value={editingPlateValue}
                          onChange={(e) => setEditingPlateValue(e.target.value)}
                          placeholder="DH 1234 AB"
                          className="h-6 w-28 border-hairline bg-carbon px-1.5 font-mono text-[11px] text-white uppercase"
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveUnitPlate(u.id)}
                          className="rounded bg-gold px-1.5 py-0.5 font-mono text-[10px] font-bold text-obsidian hover:bg-gold-light"
                        >
                          Simpan
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingPlateUnitId(null)}
                          className="px-1 font-mono text-[10px] text-brand-muted hover:text-white"
                        >
                          Batal
                        </button>
                      </div>
                    ) : (
                      <>
                        {u.plateNumber ? (
                          <span className="font-mono text-[11px] font-bold text-white">
                            {u.plateNumber}
                          </span>
                        ) : (
                          <span className="font-mono text-[10px] italic text-brand-muted">
                            Belum ada plat
                          </span>
                        )}
                        {onUpdateUnitPlate && (
                          <button
                            type="button"
                            aria-label={`Edit plat ${u.label}`}
                            onClick={() => {
                              setEditingPlateUnitId(u.id);
                              setEditingPlateValue(u.plateNumber ?? "");
                            }}
                            className="rounded p-0.5 text-brand-muted hover:text-gold"
                          >
                            <Pencil className="h-2.5 w-2.5" aria-hidden="true" />
                          </button>
                        )}
                      </>
                    )}
                    <span className="font-mono text-[10px] text-brand-muted">
                      {u.label} •{" "}
                      {u.transmission === "MATIC" ? "Matic" : "Manual"}
                    </span>
                    <span
                      className={cn(
                        "rounded px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase",
                        isPartner
                          ? "border border-amber-400/30 bg-amber-400/10 text-amber-300"
                          : "border border-emerald-400/25 bg-emerald-400/10 text-emerald-300"
                      )}
                    >
                      {isPartner
                        ? `Rekanan${u.partnerName ? ` · ${u.partnerName}` : ""}`
                        : "Milik Sendiri"}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  {onUpdateUnitStatus && (
                    <select
                      aria-label={`Status ${u.plateNumber ?? u.label}`}
                      value={u.status}
                      onChange={(e) =>
                        onUpdateUnitStatus(u.id, e.target.value as CarStatus)
                      }
                      className="h-6 rounded border border-hairline bg-carbon px-1.5 font-mono text-[10px] text-gold focus:border-gold focus:outline-none"
                    >
                      {CAR_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {CAR_STATUS_LABELS[st]}
                        </option>
                      ))}
                    </select>
                  )}
                  {onDeleteUnit && units.length > 1 && (
                    <button
                      type="button"
                      aria-label={`Hapus ${u.plateNumber ?? u.label}`}
                      onClick={() => {
                        setUnitError(null);
                        setDeletingUnit(u);
                      }}
                      className="rounded p-1 text-brand-muted hover:text-red-400"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          {showAddUnit && (
            <form
              onSubmit={handleAddUnitSubmit}
              className="space-y-2 rounded-lg border border-gold/30 bg-obsidian p-2.5"
            >
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <div>
                  <label className="mb-0.5 block font-mono text-[9px] text-brand-muted uppercase">
                    Jumlah Unit
                  </label>
                  <Input
                    type="number"
                    min={1}
                    max={20}
                    value={unitCount}
                    onChange={(e) =>
                      setUnitCount(
                        Math.min(20, Math.max(1, Number(e.target.value) || 1))
                      )
                    }
                    className="h-8 border-hairline bg-carbon font-mono text-xs text-white"
                  />
                </div>
                <div>
                  <label className="mb-0.5 block font-mono text-[9px] text-brand-muted uppercase">
                    Transmisi
                  </label>
                  <select
                    value={unitTrans}
                    onChange={(e) =>
                      setUnitTrans(e.target.value as "MATIC" | "MANUAL")
                    }
                    className="h-8 w-full rounded border border-hairline bg-carbon px-2 font-mono text-xs text-white"
                  >
                    <option value="MATIC">Matic</option>
                    <option value="MANUAL">Manual</option>
                  </select>
                </div>
                <div>
                  <label className="mb-0.5 block font-mono text-[9px] text-brand-muted uppercase">
                    Kepemilikan
                  </label>
                  <select
                    value={unitOwnership}
                    onChange={(e) =>
                      setUnitOwnership(e.target.value as CarUnitOwnership)
                    }
                    className="h-8 w-full rounded border border-hairline bg-carbon px-2 font-mono text-xs text-white"
                  >
                    <option value="OWNED">Milik Sendiri</option>
                    <option value="PARTNER">Unit Rekanan</option>
                  </select>
                </div>
                <div className="flex items-end">
                  <Button
                    type="submit"
                    size="sm"
                    disabled={isAddingUnit}
                    className="h-8 w-full bg-gold font-mono text-[10px] font-bold text-obsidian uppercase hover:bg-gold-light"
                  >
                    {isAddingUnit
                      ? "Menyimpan..."
                      : unitCount > 1
                        ? `Simpan ${unitCount} Unit`
                        : "Simpan"}
                  </Button>
                </div>
              </div>

              {unitCount === 1 && (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <Input
                    value={plateNumber}
                    onChange={(e) => setPlateNumber(e.target.value)}
                    placeholder="Plat nomor (opsional, mis. DH 1234 AB)"
                    className="h-8 border-hairline bg-carbon font-mono text-xs text-white uppercase"
                  />
                  <Input
                    value={unitLabel}
                    onChange={(e) => setUnitLabel(e.target.value)}
                    placeholder="Label unit (otomatis jika kosong)"
                    className="h-8 border-hairline bg-carbon text-xs text-white"
                  />
                </div>
              )}

              {unitOwnership === "PARTNER" && (
                <Input
                  value={partnerName}
                  onChange={(e) => setPartnerName(e.target.value)}
                  placeholder="Nama pemilik/rekanan (opsional, mis. Pak Budi)"
                  className="h-8 border-hairline bg-carbon text-xs text-white"
                />
              )}

              {unitCount > 1 && (
                <p className="font-mono text-[10px] text-brand-muted">
                  Akan membuat {unitCount} unit berlabel otomatis (plat nomor
                  bisa diisi menyusul).
                </p>
              )}
            </form>
          )}

          {unitError && (
            <p className="font-mono text-[10px] text-red-400">{unitError}</p>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2.5 border-t border-hairline pt-4">
          <Button
            type="button"
            variant="outline"
            onClick={() => onEdit(car)}
            className="h-9 flex-1 border-hairline bg-obsidian font-mono text-[11px] font-bold tracking-wider text-white uppercase hover:border-gold/50 hover:text-gold"
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            Edit Unit &amp; Harga
          </Button>

          <Select
            value={car.status}
            onValueChange={(val) => onStatusChange(car.id, val as CarStatus)}
          >
            <SelectTrigger
              aria-label={`Ubah status ${car.name}`}
              className="h-9 w-[155px] border-gold/30 bg-obsidian font-mono text-[11px] font-bold text-gold uppercase"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="border-hairline bg-carbon text-white">
              {CAR_STATUSES.map((status) => (
                <SelectItem
                  key={status}
                  value={status}
                  className="font-mono text-xs focus:bg-obsidian focus:text-gold"
                >
                  {CAR_STATUS_LABELS[status]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </CardContent>

      <ConfirmDialog
        open={Boolean(deletingUnit)}
        onOpenChange={(open) => {
          if (!open) setDeletingUnit(null);
        }}
        title="Hapus Unit Fisik?"
        description={
          <>
            Unit{" "}
            <span className="font-mono font-bold text-white">
              {deletingUnit?.label}
              {deletingUnit?.plateNumber ? ` (${deletingUnit.plateNumber})` : ""}
            </span>{" "}
            akan dihapus permanen dari {car.name}.
          </>
        }
        confirmLabel="Ya, Hapus Unit"
        isPending={isDeletingUnit}
        onConfirm={async () => {
          if (!deletingUnit || !onDeleteUnit) return;
          setIsDeletingUnit(true);
          try {
            await onDeleteUnit(deletingUnit.id);
          } catch (err) {
            setUnitError(
              err instanceof Error ? err.message : "Unit tidak dapat dihapus."
            );
          } finally {
            setIsDeletingUnit(false);
            setDeletingUnit(null);
          }
        }}
      />
    </Card>
  );
}
