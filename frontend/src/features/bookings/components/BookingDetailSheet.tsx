import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  MessageCircle,
  Pencil,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RupiahInput } from "@/components/ui/rupiah-input";
import {
  Sheet,
  SheetContent,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  SERVICE_TYPE_LABELS,
  TRANSMISSION_LABELS,
  type RentalServiceType,
  type TransmissionPreference,
} from "@/features/cars/utils/booking";
import { useSubmitLock } from "@/hooks/useSubmitLock";
import { formatRupiah } from "@/lib/utils";
import type {
  BookingItem,
  BookingStatus,
  PaymentScheme,
  PaymentStatus,
} from "../types/booking.types";
import {
  computePaymentSummary,
  hasScheduleConflict,
  yyyymmddToDdmmyyyy,
  type UpdateBookingDetailsInput,
} from "../utils/booking-admin";
import { useAdminCars } from "@/features/cars/hooks/useAdminCars";
import { BookingCalendarPicker } from "./BookingCalendarPicker";
import { BookingPaymentPanel } from "./BookingPaymentPanel";
import { BookingStatusBadge } from "./BookingStatusBadge";

interface BookingDetailSheetProps {
  booking: BookingItem | null;
  conflict: BookingItem | null;
  allBookings?: BookingItem[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onChangeStatus: (
    bookingId: string,
    nextStatus: BookingStatus,
    updates?: {
      finalPrice?: number;
      internalNote?: string;
      carUnitId?: string;
      useExternalUnit?: boolean;
      externalUnitLabel?: string;
    }
  ) => Promise<{ ok: true } | { ok: false; error: string }> | { ok: true } | { ok: false; error: string };
  onSaveDetails: (
    bookingId: string,
    updates: { finalPrice: number; internalNote: string }
  ) => Promise<unknown> | void;
  onEditBooking: (
    bookingId: string,
    patch: UpdateBookingDetailsInput
  ) => Promise<{ ok: true } | { ok: false; error: string }> | { ok: true } | { ok: false; error: string };
  onUpdatePayment?: (
    bookingId: string,
    updates: { paymentScheme: PaymentScheme; paymentStatus: PaymentStatus }
  ) => Promise<{ ok: true } | { ok: false; error: string }> | { ok: true } | { ok: false; error: string };
  onExtendBooking?: (
    bookingId: string,
    newEndDate: string
  ) => Promise<{ ok: true } | { ok: false; error: string }> | { ok: true } | { ok: false; error: string };
}

export function BookingDetailSheet({
  booking,
  conflict,
  allBookings,
  open,
  onOpenChange,
  onChangeStatus,
  onSaveDetails,
  onEditBooking,
  onUpdatePayment,
  onExtendBooking,
}: BookingDetailSheetProps) {
  const [finalPrice, setFinalPrice] = useState<number>(0);
  const [internalNote, setInternalNote] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editCarId, setEditCarId] = useState("");
  const [editStartDate, setEditStartDate] = useState("");
  const [editEndDate, setEditEndDate] = useState("");
  const [editServiceType, setEditServiceType] =
    useState<RentalServiceType>("SELF_DRIVE");
  const [editTransmission, setEditTransmission] =
    useState<TransmissionPreference>("MANUAL");
  const EXTERNAL_UNIT_VALUE = "__EXTERNAL__";
  const [selectedCarUnitId, setSelectedCarUnitId] = useState("");
  const [externalUnitLabel, setExternalUnitLabel] = useState("");
  const [confirmTransition, setConfirmTransition] = useState<
    "REJECTED" | "CANCELLED" | null
  >(null);
  const [extendEndDate, setExtendEndDate] = useState("");

  const { cars } = useAdminCars();
  const bookingCarUnits = useMemo(
    () => cars.find((c) => c.id === booking?.carId)?.units ?? [],
    [cars, booking?.carId]
  );

  const effectiveConflict = useMemo(() => {
    if (!booking) return null;
    if (selectedCarUnitId === EXTERNAL_UNIT_VALUE) return null;
    if (!allBookings) return conflict;
    return hasScheduleConflict(
      {
        ...booking,
        carUnitId: selectedCarUnitId || booking.carUnitId || null,
      },
      allBookings,
      bookingCarUnits
    );
  }, [booking, allBookings, conflict, selectedCarUnitId, bookingCarUnits]);

  useEffect(() => {
    if (!booking) return;
    setFinalPrice(booking.finalPrice);
    setInternalNote(booking.internalNote);
    setActionError(null);
    setIsEditing(false);
    setEditName(booking.customerName);
    setEditPhone(booking.customerPhone);
    setEditCarId(booking.carId);
    setEditStartDate(booking.startDate);
    setEditEndDate(booking.endDate);
    setEditServiceType(booking.serviceType);
    setEditTransmission(booking.transmissionPreference ?? "MANUAL");
    setSelectedCarUnitId(
      booking.isExternalUnit ? EXTERNAL_UNIT_VALUE : (booking.carUnitId ?? "")
    );
    setExternalUnitLabel("");
    setConfirmTransition(null);
    setExtendEndDate(booking.endDate);
  }, [booking]);

  const { isSubmitting: isActionSubmitting, runWithLock } = useSubmitLock();

  if (!booking) return null;

  const isPending = booking.status === "PENDING";
  const isEditable =
    booking.status === "PENDING" || booking.status === "CONFIRMED";
  const parsedPrice = Math.max(
    0,
    Number.isFinite(finalPrice) ? finalPrice : booking.finalPrice
  );

  const handleSaveEdit = async () => {
    setActionError(null);
    await runWithLock(async () => {
      const chosenCar = cars.find((c) => c.id === editCarId);
      const res = await onEditBooking(booking.id, {
        customerName: editName,
        customerPhone: editPhone,
        carId: chosenCar?.id ?? booking.carId,
        carName: chosenCar?.name ?? booking.carName,
        pricePerDay: chosenCar?.pricePerDay,
        startDate: editStartDate,
        endDate: editEndDate,
        serviceType: editServiceType,
        transmissionPreference: editTransmission,
      });
      if (!res.ok) {
        setActionError(res.error);
        return;
      }
      setIsEditing(false);
    });
  };

  const handleTransition = async (nextStatus: BookingStatus) => {
    setActionError(null);
    await runWithLock(async () => {
      const isExternalSelected = selectedCarUnitId === EXTERNAL_UNIT_VALUE;
      const res = await onChangeStatus(booking.id, nextStatus, {
        finalPrice: parsedPrice,
        internalNote,
        ...(nextStatus === "CONFIRMED" && isExternalSelected
          ? {
              useExternalUnit: true,
              ...(externalUnitLabel.trim()
                ? { externalUnitLabel: externalUnitLabel.trim() }
                : {}),
            }
          : nextStatus === "CONFIRMED" && selectedCarUnitId
            ? { carUnitId: selectedCarUnitId }
            : {}),
      });
      if (!res.ok) {
        setActionError(res.error);
      }
    });
  };

  const customerWaUrl = `https://wa.me/${booking.customerPhone}?text=${encodeURIComponent(
    `Halo ${booking.customerName}, terkait booking ${booking.bookingCode} (${booking.carName}, ${yyyymmddToDdmmyyyy(booking.startDate)} s/d ${yyyymmddToDdmmyyyy(booking.endDate)}).`
  )}`;

  const reviewLinkUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/ulasan?kode=${encodeURIComponent(booking.bookingCode)}`
      : `/ulasan?kode=${encodeURIComponent(booking.bookingCode)}`;

  const reviewWaUrl = `https://wa.me/${booking.customerPhone}?text=${encodeURIComponent(
    `Halo ${booking.customerName}, terima kasih sudah menyewa ${booking.carName} (${booking.bookingCode}). Boleh bantu isi ulasan singkat di link berikut: ${reviewLinkUrl}`
  )}`;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full max-w-md overflow-y-auto border-l border-gold/25 bg-carbon p-6 text-white">
        <div className="text-left">
          <div className="flex items-center gap-2.5">
            <span className="font-mono text-xs font-bold text-gold">
              {booking.bookingCode}
            </span>
            <BookingStatusBadge status={booking.status} />
          </div>
          <SheetTitle className="mt-1 font-display text-2xl font-bold text-white">
            {booking.customerName}
          </SheetTitle>
          <p className="mt-1 text-xs text-brand-muted">
            Detail permintaan sewa &amp; validasi ketersediaan jadwal.
          </p>
        </div>

        <div className="mt-5 space-y-5">
          {/* Spec Box */}
          <div className="space-y-2 rounded-xl border border-hairline bg-obsidian p-4 text-xs">
            <div className="flex items-start justify-between gap-2">
              <p className="font-display text-sm font-bold text-white">
                {booking.carName}
              </p>
              {isEditable && (
                <button
                  type="button"
                  onClick={() => {
                    setActionError(null);
                    setIsEditing((prev) => !prev);
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-hairline px-2 py-1 font-mono text-[10px] text-brand-muted transition-colors hover:border-gold/50 hover:text-gold"
                >
                  <Pencil className="h-3 w-3" aria-hidden="true" />
                  {isEditing ? "Tutup Edit" : "Edit"}
                </button>
              )}
            </div>

            {isEditing && isEditable ? (
              <div className="space-y-2.5 pt-2">
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    aria-label="Nama Pelanggan"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    placeholder="Nama pelanggan"
                    className="h-8 border-hairline bg-carbon text-xs text-white"
                  />
                  <Input
                    aria-label="No. WhatsApp"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    placeholder="No. WhatsApp"
                    className="h-8 border-hairline bg-carbon text-xs text-white"
                  />
                </div>
                <select
                  aria-label="Unit Mobil"
                  value={editCarId}
                  onChange={(e) => setEditCarId(e.target.value)}
                  className="h-8 w-full rounded-md border border-hairline bg-carbon px-2 text-xs text-white focus:border-gold focus:outline-none"
                >
                  {cars.map((car) => (
                    <option key={car.id} value={car.id}>
                      {car.name} — {formatRupiah(car.pricePerDay)}/hari
                    </option>
                  ))}
                </select>
                <BookingCalendarPicker
                  mode="range"
                  carId={editCarId || booking.carId}
                  excludeBookingId={booking.id}
                  startDate={editStartDate}
                  endDate={editEndDate}
                  onChangeRange={(nextStart, nextEnd) => {
                    setEditStartDate(nextStart);
                    setEditEndDate(nextEnd);
                  }}
                  onError={setActionError}
                />
                <select
                  aria-label="Jenis Layanan"
                  value={editServiceType}
                  onChange={(e) =>
                    setEditServiceType(e.target.value as RentalServiceType)
                  }
                  className="h-8 w-full rounded-md border border-hairline bg-carbon px-2 text-xs text-white focus:border-gold focus:outline-none"
                >
                  <option value="SELF_DRIVE">
                    {SERVICE_TYPE_LABELS.SELF_DRIVE}
                  </option>
                  <option value="WITH_DRIVER">
                    {SERVICE_TYPE_LABELS.WITH_DRIVER}
                  </option>
                </select>
                <div className="grid grid-cols-2 gap-2">
                  {(["MATIC", "MANUAL"] as TransmissionPreference[]).map(
                    (opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setEditTransmission(opt)}
                        className={`h-8 rounded-md border font-mono text-[11px] font-medium transition-colors ${
                          editTransmission === opt
                            ? "border-gold bg-gold/15 text-gold"
                            : "border-hairline bg-carbon text-brand-muted hover:text-white"
                        }`}
                      >
                        {TRANSMISSION_LABELS[opt]}
                      </button>
                    )
                  )}
                </div>
                <Button
                  type="button"
                  size="sm"
                  disabled={isActionSubmitting}
                  onClick={handleSaveEdit}
                  className="h-8 w-full bg-gold font-mono text-[11px] font-bold text-obsidian uppercase hover:bg-gold-light"
                >
                  {isActionSubmitting ? "Menyimpan..." : "Simpan Perubahan"}
                </Button>
              </div>
            ) : (
              <>
                <p className="font-mono text-[11px] text-brand-muted">
                  Jadwal: {yyyymmddToDdmmyyyy(booking.startDate)} s/d{" "}
                  {yyyymmddToDdmmyyyy(booking.endDate)} ({booking.totalDays}{" "}
                  hari)
                </p>
                <p className="font-mono text-[11px] text-brand-muted">
                  Layanan: {SERVICE_TYPE_LABELS[booking.serviceType]} •
                  Transmisi:{" "}
                  {
                    TRANSMISSION_LABELS[
                      booking.transmissionPreference ?? "MANUAL"
                    ]
                  }
                </p>
                {booking.carUnitLabel && (
                  <p className="font-mono text-[11px] font-bold text-gold">
                    Unit Fisik: {booking.carUnitLabel}
                  </p>
                )}
                {isPending && (
                  <div className="space-y-2 pt-1">
                    <label
                      htmlFor="assign-car-unit"
                      className="mb-1 block font-mono text-[10px] tracking-wider text-brand-muted uppercase"
                    >
                      Pilih Unit Fisik (Opsional / Rekanan)
                    </label>
                    <select
                      id="assign-car-unit"
                      value={selectedCarUnitId}
                      onChange={(e) => setSelectedCarUnitId(e.target.value)}
                      className="h-8 w-full rounded-md border border-hairline bg-carbon px-2 font-mono text-[11px] text-white focus:border-gold focus:outline-none"
                    >
                      <option value="">Otomatis (Unit Tersedia)</option>
                      {bookingCarUnits
                        .filter((u) => u.status === "AVAILABLE")
                        .map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.plateNumber ? `${u.plateNumber} — ` : ""}
                            {u.label} (
                            {u.transmission === "MATIC" ? "Matic" : "Manual"})
                            {u.ownership === "PARTNER" ? " [Rekanan]" : ""}
                          </option>
                        ))}
                      <option value={EXTERNAL_UNIT_VALUE}>
                        Pakai Unit Luar / Rekanan
                      </option>
                    </select>
                    {selectedCarUnitId === EXTERNAL_UNIT_VALUE && (
                      <div className="space-y-1">
                        <Input
                          value={externalUnitLabel}
                          onChange={(e) => setExternalUnitLabel(e.target.value)}
                          placeholder="Ketik catatan unit rekanan (mis. Avanza Pak Budi - DH 1234 XX)"
                          className="h-8 border-amber-400/35 bg-carbon text-xs text-white"
                        />
                        <p className="font-mono text-[10px] text-amber-300">
                          Unit rekanan tidak mengurangi ketersediaan unit milik
                          sendiri.
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}

            {isPending && (
              <div className="pt-1">
                {effectiveConflict ? (
                  <p className="flex items-start gap-1.5 font-mono text-[11px] font-bold text-red-400">
                    <AlertTriangle
                      className="mt-0.5 h-3.5 w-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>
                      Unit sedang dipakai {effectiveConflict.bookingCode} (
                      {effectiveConflict.customerName}
                      {effectiveConflict.carUnitLabel
                        ? ` · ${effectiveConflict.carUnitLabel}`
                        : ""}
                      ). Pilih unit lain atau ubah tanggal.
                    </span>
                  </p>
                ) : (
                  <p className="flex items-center gap-1.5 font-mono text-[11px] font-bold text-emerald-400">
                    <CheckCircle2
                      className="h-3.5 w-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>Unit tersedia untuk tanggal ini</span>
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Final Price */}
          <div className="space-y-1.5">
            <Label
              htmlFor="booking-final-price"
              className="font-mono text-[10px] tracking-wider text-brand-muted uppercase"
            >
              Harga Final (Rp)
              {isEditable ? " — Editable" : ""}
            </Label>
            <RupiahInput
              id="booking-final-price"
              min={0}
              disabled={!isEditable}
              value={finalPrice}
              onValueChange={setFinalPrice}
              className="border-gold/35 bg-obsidian font-mono text-sm font-bold text-gold focus-visible:border-gold focus-visible:ring-0 disabled:opacity-70"
            />
          </div>

          {/* Payment Scheme & Status (stage-aware SoC component) */}
          {onUpdatePayment && (
            <BookingPaymentPanel
              booking={booking}
              onUpdatePayment={onUpdatePayment}
              onError={setActionError}
            />
          )}

          {/* Extend Rental while IN_PROGRESS */}
          {booking.status === "IN_PROGRESS" && onExtendBooking && (
            <div className="space-y-2.5 rounded-xl border border-sky-400/30 bg-sky-400/5 p-3.5 text-xs">
              <p className="font-mono text-[10px] font-bold tracking-wider text-sky-300 uppercase">
                Perpanjang Sewa (Sedang Jalan)
              </p>
              <BookingCalendarPicker
                mode="extend-end"
                carId={booking.carId}
                excludeBookingId={booking.id}
                startDate={booking.startDate}
                endDate={extendEndDate}
                minExtendEndDate={booking.endDate}
                onChangeExtendEnd={setExtendEndDate}
                onError={setActionError}
              />
              <Button
                type="button"
                size="sm"
                disabled={
                  !extendEndDate ||
                  extendEndDate <= booking.endDate ||
                  isActionSubmitting
                }
                onClick={() =>
                  runWithLock(async () => {
                    setActionError(null);
                    const res = await onExtendBooking(booking.id, extendEndDate);
                    if (!res.ok) setActionError(res.error);
                  })
                }
                className="h-9 w-full bg-sky-500 font-mono text-[11px] font-bold text-obsidian uppercase hover:bg-sky-400 disabled:opacity-45"
              >
                {isActionSubmitting ? "Memproses..." : "Perpanjang Sewa →"}
              </Button>
            </div>
          )}

          {/* Internal Note */}
          <div className="space-y-1.5">
            <Label
              htmlFor="booking-internal-note"
              className="font-mono text-[10px] tracking-wider text-brand-muted uppercase"
            >
              Catatan Internal Admin
            </Label>
            <textarea
              id="booking-internal-note"
              rows={3}
              value={internalNote}
              onChange={(e) => setInternalNote(e.target.value)}
              placeholder="Lokasi serah terima, nama sopir, atau catatan khusus..."
              className="w-full rounded-lg border border-hairline bg-obsidian p-3 text-xs text-white placeholder:text-brand-muted/60 focus:border-gold focus:outline-none"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isActionSubmitting}
              onClick={() =>
                runWithLock(() =>
                  onSaveDetails(booking.id, {
                    finalPrice: parsedPrice,
                    internalNote,
                  })
                )
              }
              className="h-8 border-hairline bg-obsidian font-mono text-[10px] text-brand-muted hover:text-white"
            >
              {isActionSubmitting ? "Menyimpan..." : "Simpan Catatan"}
            </Button>
          </div>

          {actionError && (
            <p className="rounded-lg border border-red-400/30 bg-red-400/10 p-2.5 font-mono text-xs text-red-300">
              {actionError}
            </p>
          )}

          {/* Status Actions */}
          <div className="space-y-2.5 border-t border-hairline pt-4">
            {isPending && (
              <>
                <Button
                  type="button"
                  variant="accent"
                  disabled={Boolean(effectiveConflict) || isActionSubmitting}
                  onClick={() => handleTransition("CONFIRMED")}
                  className="h-11 w-full font-display text-xs tracking-wider uppercase"
                >
                  {isActionSubmitting ? "Memproses..." : "Konfirmasi Booking →"}
                </Button>
                <div className="grid grid-cols-2 gap-2.5">
                  <Button
                    type="button"
                    variant="outline"
                    asChild
                    className="h-10 border-hairline bg-obsidian font-mono text-[11px] font-bold text-white uppercase hover:border-gold/50 hover:text-gold"
                  >
                    <a
                      href={customerWaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      Chat WA
                    </a>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isActionSubmitting}
                    onClick={() => setConfirmTransition("REJECTED")}
                    className="h-10 border-red-400/40 bg-red-400/10 font-mono text-[11px] font-bold text-red-400 uppercase hover:bg-red-400/20 hover:text-red-300"
                  >
                    {isActionSubmitting ? "Memproses..." : "Tolak"}
                  </Button>
                </div>
              </>
            )}

            {booking.status === "CONFIRMED" && (
              <div className="space-y-2.5">
                <Button
                  type="button"
                  variant="accent"
                  disabled={isActionSubmitting}
                  onClick={() => handleTransition("IN_PROGRESS")}
                  className="h-11 w-full font-display text-xs tracking-wider uppercase"
                >
                  {isActionSubmitting ? "Memproses..." : "Mulai Sewa (Sedang Jalan) →"}
                </Button>
                <div className="grid grid-cols-2 gap-2.5">
                  <Button
                    type="button"
                    variant="outline"
                    asChild
                    className="h-10 border-hairline bg-obsidian font-mono text-[11px] font-bold text-white uppercase hover:border-gold/50 hover:text-gold"
                  >
                    <a
                      href={customerWaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      Chat WA
                    </a>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isActionSubmitting}
                    onClick={() => setConfirmTransition("CANCELLED")}
                    className="h-10 border-red-400/40 bg-red-400/10 font-mono text-[11px] font-bold text-red-400 uppercase hover:bg-red-400/20"
                  >
                    {isActionSubmitting ? "Memproses..." : "Batalkan"}
                  </Button>
                </div>
              </div>
            )}

            {booking.status === "IN_PROGRESS" &&
              (() => {
                // Payment-gated completion: tombol Tandai Selesai hanya aktif jika pembayaran sudah Lunas.
                const payment = computePaymentSummary(
                  booking.finalPrice,
                  booking.paymentScheme ?? "FULL",
                  booking.paymentStatus ?? "UNPAID",
                  booking.paidAmount
                );
                const isPaid =
                  payment.paymentStatus === "PAID" &&
                  payment.remainingAmount === 0;

                return (
                  <div className="space-y-1.5">
                    <Button
                      type="button"
                      variant="accent"
                      disabled={!isPaid || isActionSubmitting}
                      onClick={() => handleTransition("COMPLETED")}
                      className="h-11 w-full font-display text-xs tracking-wider uppercase disabled:opacity-45"
                    >
                      {isActionSubmitting ? "Memproses..." : "Tandai Selesai →"}
                    </Button>
                    {!isPaid && (
                      <p className="text-center font-mono text-[10px] text-amber-300">
                        Lunasi pembayaran untuk mengaktifkan tombol selesai.
                      </p>
                    )}
                  </div>
                );
              })()}

            {(booking.status === "COMPLETED" ||
              booking.status === "REJECTED" ||
              booking.status === "CANCELLED") && (
              <div className="space-y-2">
                {booking.status === "COMPLETED" && (
                  <Button
                    type="button"
                    variant="accent"
                    asChild
                    className="h-10 w-full font-mono text-[11px] font-bold uppercase"
                  >
                    <a
                      href={reviewWaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      Kirim Link Testimoni (WA)
                    </a>
                  </Button>
                )}
                <Button
                  type="button"
                  variant="outline"
                  asChild
                  className="h-10 w-full border-hairline bg-obsidian font-mono text-[11px] font-bold text-white uppercase hover:border-gold/50 hover:text-gold"
                >
                  <a
                    href={customerWaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    Hubungi Pelanggan via WA
                  </a>
                </Button>
              </div>
            )}
          </div>
        </div>
      </SheetContent>

      <ConfirmDialog
        open={Boolean(confirmTransition)}
        onOpenChange={(next) => {
          if (!next) setConfirmTransition(null);
        }}
        title={
          confirmTransition === "REJECTED"
            ? "Tolak Booking Ini?"
            : "Batalkan Booking Ini?"
        }
        description={
          <>
            Booking{" "}
            <span className="font-mono font-bold text-white">
              {booking.bookingCode}
            </span>{" "}
            atas nama{" "}
            <span className="font-bold text-white">{booking.customerName}</span>{" "}
            akan ditandai sebagai{" "}
            {confirmTransition === "REJECTED" ? "Ditolak" : "Dibatalkan"}.
          </>
        }
        confirmLabel={
          confirmTransition === "REJECTED" ? "Ya, Tolak" : "Ya, Batalkan"
        }
        isPending={isActionSubmitting}
        onConfirm={async () => {
          if (!confirmTransition) return;
          const next = confirmTransition;
          await handleTransition(next);
          setConfirmTransition(null);
        }}
      />
    </Sheet>
  );
}
