import type {
  RentalServiceType,
  TransmissionPreference,
} from "../../cars/utils/booking";
import type { CarUnitItem } from "../../cars/types/car.types";
import type {
  BookingItem,
  BookingStatus,
  PaymentScheme,
  PaymentStatus,
} from "../types/booking.types";

export type BookingFilterTab = "ALL" | BookingStatus;

export const BOOKING_STATUS_LABELS: Record<BookingStatus, string> = {
  PENDING: "Menunggu",
  CONFIRMED: "Dikonfirmasi",
  IN_PROGRESS: "Sedang Jalan",
  COMPLETED: "Selesai",
  REJECTED: "Ditolak",
  CANCELLED: "Dibatalkan",
};

export const ALLOWED_STATUS_TRANSITIONS: Record<
  BookingStatus,
  BookingStatus[]
> = {
  PENDING: ["CONFIRMED", "REJECTED", "CANCELLED"],
  CONFIRMED: ["IN_PROGRESS", "CANCELLED"],
  IN_PROGRESS: ["COMPLETED"],
  COMPLETED: [],
  REJECTED: [],
  CANCELLED: [],
};

export function canTransitionStatus(
  from: BookingStatus,
  to: BookingStatus
): boolean {
  return ALLOWED_STATUS_TRANSITIONS[from].includes(to);
}

/**
 * Checks if `target` overlaps any CONFIRMED or IN_PROGRESS booking on the same physical unit
 * (or exhausts all matching available units when no specific `carUnitId` is assigned yet).
 */
export function hasScheduleConflict(
  target: BookingItem,
  allBookings: BookingItem[],
  carUnits?: CarUnitItem[]
): BookingItem | null {
  const overlapping = allBookings.filter(
    (other) =>
      other.id !== target.id &&
      other.carId === target.carId &&
      (other.status === "CONFIRMED" || other.status === "IN_PROGRESS") &&
      other.startDate <= target.endDate &&
      other.endDate >= target.startDate
  );

  if (overlapping.length === 0) return null;

  if (target.carUnitId) {
    const activeUnitCount =
      carUnits?.filter((u) => u.status === "AVAILABLE").length ?? 0;
    return (
      overlapping.find(
        (other) =>
          other.carUnitId === target.carUnitId ||
          (!other.carUnitId && activeUnitCount <= 1)
      ) ?? null
    );
  }

  const availableUnits = (carUnits ?? []).filter(
    (u) => u.status === "AVAILABLE"
  );
  if (availableUnits.length > 0) {
    const matchingUnits =
      target.transmissionPreference === "MATIC" ||
      target.transmissionPreference === "MANUAL"
        ? availableUnits.filter(
            (u) => u.transmission === target.transmissionPreference
          )
        : availableUnits;

    const candidateUnits =
      matchingUnits.length > 0 ? matchingUnits : availableUnits;
    const occupiedUnitIds = new Set(
      overlapping.map((o) => o.carUnitId).filter((id): id is string => Boolean(id))
    );
    const unassignedSamePref = overlapping.filter(
      (o) =>
        !o.carUnitId &&
        (!target.transmissionPreference ||
          o.transmissionPreference === target.transmissionPreference)
    );
    const freeUnits = candidateUnits.filter((u) => !occupiedUnitIds.has(u.id));
    if (freeUnits.length - unassignedSamePref.length > 0) {
      return null;
    }
  }

  return overlapping[0] ?? null;
}

export function filterBookings(
  bookings: BookingItem[],
  statusFilter: BookingFilterTab,
  query: string
): BookingItem[] {
  const normalizedQuery = query.trim().toLowerCase();

  return bookings.filter((item) => {
    const matchesStatus =
      statusFilter === "ALL" || item.status === statusFilter;
    if (!matchesStatus) return false;
    if (!normalizedQuery) return true;

    return (
      item.bookingCode.toLowerCase().includes(normalizedQuery) ||
      item.customerName.toLowerCase().includes(normalizedQuery) ||
      item.carName.toLowerCase().includes(normalizedQuery)
    );
  });
}

export function countBookingsByStatus(
  bookings: BookingItem[]
): Record<BookingFilterTab, number> {
  return bookings.reduce<Record<BookingFilterTab, number>>(
    (acc, item) => {
      acc.ALL += 1;
      acc[item.status] += 1;
      return acc;
    },
    {
      ALL: 0,
      PENDING: 0,
      CONFIRMED: 0,
      IN_PROGRESS: 0,
      COMPLETED: 0,
      REJECTED: 0,
      CANCELLED: 0,
    }
  );
}

export function transitionBookingStatus(
  bookings: BookingItem[],
  bookingId: string,
  nextStatus: BookingStatus,
  updates?: { finalPrice?: number; internalNote?: string }
): { ok: true; bookings: BookingItem[] } | { ok: false; error: string } {
  const target = bookings.find((b) => b.id === bookingId);
  if (!target) {
    return { ok: false, error: "Data booking tidak ditemukan." };
  }

  if (!canTransitionStatus(target.status, nextStatus)) {
    return {
      ok: false,
      error: `Status ${BOOKING_STATUS_LABELS[target.status]} tidak dapat diubah ke ${BOOKING_STATUS_LABELS[nextStatus]}.`,
    };
  }

  if (nextStatus === "CONFIRMED") {
    const conflict = hasScheduleConflict(target, bookings);
    if (conflict) {
      return {
        ok: false,
        error: `Jadwal bentrok dengan ${conflict.bookingCode} (${conflict.customerName}, ${conflict.startDate} s/d ${conflict.endDate}).`,
      };
    }
  }

  // Payment-gated completion: cegah booking ditutup SELESAI jika masih ada sisa tagihan.
  if (nextStatus === "COMPLETED") {
    const payment = computePaymentSummary(
      target.finalPrice,
      target.paymentScheme ?? "FULL",
      target.paymentStatus ?? "UNPAID",
      target.paidAmount
    );
    if (payment.paymentStatus !== "PAID" || payment.remainingAmount > 0) {
      return {
        ok: false,
        error:
          "Lunasi pembayaran terlebih dahulu sebelum menandai booking selesai.",
      };
    }
  }

  const nextBookings = bookings.map((item) =>
    item.id === bookingId
      ? {
          ...item,
          status: nextStatus,
          finalPrice: updates?.finalPrice ?? item.finalPrice,
          internalNote: updates?.internalNote ?? item.internalNote,
        }
      : item
  );

  return { ok: true, bookings: nextBookings };
}

export function normalizeWhatsAppPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("0")) return `62${digits.slice(1)}`;
  if (digits.startsWith("62")) return digits;
  return `62${digits}`;
}

export function calculateInclusiveDays(
  startDate: string,
  endDate: string
): number {
  if (!startDate || !endDate || endDate < startDate) return 0;
  const [sy, sm, sd] = startDate.split("-").map(Number);
  const [ey, em, ed] = endDate.split("-").map(Number);
  const startMs = Date.UTC(sy, sm - 1, sd);
  const endMs = Date.UTC(ey, em - 1, ed);
  return Math.max(1, Math.round((endMs - startMs) / 86_400_000));
}

export function ddmmyyyyToYyyymmdd(ddmmyyyy: string): string {
  const [d, m, y] = ddmmyyyy.split("-");
  if (!d || !m || !y) return ddmmyyyy;
  return `${y}-${m}-${d}`;
}

export function yyyymmddToDdmmyyyy(yyyymmdd: string): string {
  const [y, m, d] = yyyymmdd.split("-");
  if (!y || !m || !d) return yyyymmdd;
  return `${d}-${m}-${y}`;
}

function formatTodayYyyymmdd(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function generateBookingCode(existingBookings: BookingItem[]): string {
  const todayCompact = formatTodayYyyymmdd().replace(/-/g, "");
  let seq = existingBookings.length + 1;
  let candidate = `BK-${todayCompact}-A${String(seq).padStart(3, "0")}`;
  const existingCodes = new Set(existingBookings.map((b) => b.bookingCode));
  while (existingCodes.has(candidate)) {
    seq += 1;
    candidate = `BK-${todayCompact}-A${String(seq).padStart(3, "0")}`;
  }
  return candidate;
}

export const PAYMENT_SCHEME_LABELS: Record<PaymentScheme, string> = {
  FULL: "Bayar Penuh",
  DP_50: "DP 50%",
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  UNPAID: "Belum Bayar",
  DP_PAID: "DP Masuk",
  PAID: "Lunas",
};

export const DOWN_PAYMENT_MIN_DAYS = 3;

export function canUseDownPayment(totalDays: number): boolean {
  return totalDays >= DOWN_PAYMENT_MIN_DAYS;
}

export function computePaymentSummary(
  finalPrice: number,
  paymentScheme: PaymentScheme = "FULL",
  paymentStatus: PaymentStatus = "UNPAID",
  explicitPaidAmount?: number
): {
  paymentScheme: PaymentScheme;
  paymentStatus: PaymentStatus;
  dpAmount: number;
  paidAmount: number;
  remainingAmount: number;
} {
  const safePrice = Math.max(0, finalPrice);
  const dpAmount =
    paymentScheme === "DP_50" ? Math.round(safePrice * 0.5) : safePrice;

  let paidAmount = 0;
  if (explicitPaidAmount !== undefined && Number.isFinite(explicitPaidAmount)) {
    paidAmount = Math.max(0, Math.min(safePrice, explicitPaidAmount));
  } else if (paymentStatus === "PAID") {
    paidAmount = safePrice;
  } else if (paymentStatus === "DP_PAID") {
    paidAmount = dpAmount;
  }

  return {
    paymentScheme,
    paymentStatus,
    dpAmount,
    paidAmount,
    remainingAmount: Math.max(0, safePrice - paidAmount),
  };
}

export interface CreateBookingInput {
  customerName: string;
  customerPhone: string;
  carId: string;
  carName: string;
  pricePerDay: number;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  serviceType: RentalServiceType;
  transmissionPreference?: TransmissionPreference;
  paymentScheme?: PaymentScheme;
  finalPrice?: number;
  internalNote?: string;
}

export function createBookingRecord(
  input: CreateBookingInput,
  existingBookings: BookingItem[]
):
  | {
      ok: true;
      booking: BookingItem;
      bookings: BookingItem[];
      conflict: BookingItem | null;
    }
  | { ok: false; error: string } {
  const customerName = input.customerName.trim();
  const customerPhone = normalizeWhatsAppPhone(input.customerPhone);
  if (!customerName) {
    return { ok: false, error: "Nama pelanggan wajib diisi." };
  }
  if (customerPhone.length < 10) {
    return { ok: false, error: "Nomor WhatsApp pelanggan tidak valid." };
  }
  if (!input.carId || !input.carName) {
    return { ok: false, error: "Unit mobil wajib dipilih." };
  }
  const totalDays = calculateInclusiveDays(input.startDate, input.endDate);
  if (totalDays <= 0) {
    return {
      ok: false,
      error: "Tanggal selesai harus sama atau setelah tanggal mulai.",
    };
  }

  const estimatedPrice = totalDays * Math.max(0, input.pricePerDay);
  const finalPrice =
    input.finalPrice !== undefined && Number.isFinite(input.finalPrice)
      ? Math.max(0, input.finalPrice)
      : estimatedPrice;
  const paymentScheme: PaymentScheme =
    input.paymentScheme === "DP_50" && canUseDownPayment(totalDays)
      ? "DP_50"
      : "FULL";

  const booking: BookingItem = {
    id: `bk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    bookingCode: generateBookingCode(existingBookings),
    customerName,
    customerPhone,
    carId: input.carId,
    carName: input.carName,
    startDate: input.startDate,
    endDate: input.endDate,
    totalDays,
    serviceType: input.serviceType,
    estimatedPrice,
    finalPrice,
    paymentScheme,
    paymentStatus: "UNPAID",
    paidAmount: 0,
    status: "PENDING",
    internalNote: input.internalNote?.trim() ?? "",
    createdAt: formatTodayYyyymmdd(),
  };

  const conflict = hasScheduleConflict(booking, existingBookings);
  return {
    ok: true,
    booking,
    bookings: [booking, ...existingBookings],
    conflict,
  };
}

export interface UpdateBookingDetailsInput {
  customerName?: string;
  customerPhone?: string;
  carId?: string;
  carName?: string;
  pricePerDay?: number;
  startDate?: string;
  endDate?: string;
  serviceType?: RentalServiceType;
  transmissionPreference?: TransmissionPreference;
  finalPrice?: number;
  internalNote?: string;
}

export function updateBookingDetails(
  bookings: BookingItem[],
  bookingId: string,
  patch: UpdateBookingDetailsInput
): { ok: true; bookings: BookingItem[] } | { ok: false; error: string } {
  const target = bookings.find((b) => b.id === bookingId);
  if (!target) {
    return { ok: false, error: "Data booking tidak ditemukan." };
  }
  if (target.status !== "PENDING" && target.status !== "CONFIRMED") {
    return {
      ok: false,
      error: `Booking berstatus ${BOOKING_STATUS_LABELS[target.status]} tidak dapat diedit.`,
    };
  }

  const customerName =
    patch.customerName !== undefined
      ? patch.customerName.trim()
      : target.customerName;
  const customerPhone =
    patch.customerPhone !== undefined
      ? normalizeWhatsAppPhone(patch.customerPhone)
      : target.customerPhone;
  if (!customerName) {
    return { ok: false, error: "Nama pelanggan wajib diisi." };
  }
  if (patch.customerPhone !== undefined && customerPhone.length < 10) {
    return { ok: false, error: "Nomor WhatsApp pelanggan tidak valid." };
  }

  const startDate = patch.startDate ?? target.startDate;
  const endDate = patch.endDate ?? target.endDate;
  const totalDays = calculateInclusiveDays(startDate, endDate);
  if (totalDays <= 0) {
    return {
      ok: false,
      error: "Tanggal selesai harus sama atau setelah tanggal mulai.",
    };
  }

  const inferredDailyRate =
    target.totalDays > 0 ? target.estimatedPrice / target.totalDays : 0;
  const pricePerDay = patch.pricePerDay ?? inferredDailyRate;
  const estimatedPrice = totalDays * Math.max(0, pricePerDay);

  const wasOverridden = target.finalPrice !== target.estimatedPrice;
  const finalPrice =
    patch.finalPrice !== undefined && Number.isFinite(patch.finalPrice)
      ? Math.max(0, patch.finalPrice)
      : wasOverridden
        ? target.finalPrice
        : estimatedPrice;

  const updated: BookingItem = {
    ...target,
    customerName,
    customerPhone,
    carId: patch.carId ?? target.carId,
    carName: patch.carName ?? target.carName,
    startDate,
    endDate,
    totalDays,
    serviceType: patch.serviceType ?? target.serviceType,
    estimatedPrice,
    finalPrice,
    internalNote: patch.internalNote ?? target.internalNote,
  };

  if (updated.status === "CONFIRMED") {
    const conflict = hasScheduleConflict(updated, bookings);
    if (conflict) {
      return {
        ok: false,
        error: `Jadwal bentrok dengan ${conflict.bookingCode} (${conflict.customerName}, ${conflict.startDate} s/d ${conflict.endDate}).`,
      };
    }
  }

  return {
    ok: true,
    bookings: bookings.map((item) => (item.id === bookingId ? updated : item)),
  };
}

export function getBookedCalendarDatesForCar(
  carId: string,
  bookings: BookingItem[],
  fallbackDates: string[] = []
): string[] {
  const result = new Set<string>(fallbackDates);

  for (const booking of bookings) {
    if (
      booking.carId !== carId ||
      (booking.status !== "CONFIRMED" && booking.status !== "IN_PROGRESS")
    ) {
      continue;
    }

    const [sy, sm, sd] = booking.startDate.split("-").map(Number);
    const [ey, em, ed] = booking.endDate.split("-").map(Number);
    const cursor = new Date(Date.UTC(sy, sm - 1, sd));
    const end = new Date(Date.UTC(ey, em - 1, ed));

    while (cursor <= end) {
      const y = cursor.getUTCFullYear();
      const m = String(cursor.getUTCMonth() + 1).padStart(2, "0");
      const d = String(cursor.getUTCDate()).padStart(2, "0");
      result.add(`${d}-${m}-${y}`);
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
  }

  return Array.from(result);
}

/**
 * Menentukan daftar status pembayaran yang boleh dipilih admin sesuai tahap booking.
 * Pada IN_PROGRESS, DP yang sudah masuk tidak boleh mundur ke UNPAID/DP_PAID — hanya tersisa pelunasan (PAID).
 */
export function getAllowedPaymentStatuses(
  bookingStatus: BookingStatus,
  paymentScheme: PaymentScheme = "FULL",
  currentPaymentStatus: PaymentStatus = "UNPAID"
): PaymentStatus[] {
  if (bookingStatus === "CONFIRMED") {
    return paymentScheme === "DP_50"
      ? ["UNPAID", "DP_PAID", "PAID"]
      : ["UNPAID", "PAID"];
  }

  if (bookingStatus === "IN_PROGRESS") {
    if (currentPaymentStatus === "PAID") return ["PAID"];
    if (currentPaymentStatus === "DP_PAID") return ["PAID"];
    return paymentScheme === "DP_50"
      ? ["UNPAID", "DP_PAID", "PAID"]
      : ["UNPAID", "PAID"];
  }

  return [currentPaymentStatus];
}

export function updateBookingPayment(
  bookings: BookingItem[],
  bookingId: string,
  updates: {
    paymentScheme: PaymentScheme;
    paymentStatus: PaymentStatus;
  }
): { ok: true; bookings: BookingItem[] } | { ok: false; error: string } {
  const target = bookings.find((b) => b.id === bookingId);
  if (!target) {
    return { ok: false, error: "Data booking tidak ditemukan." };
  }
  if (
    target.status === "COMPLETED" ||
    target.status === "REJECTED" ||
    target.status === "CANCELLED"
  ) {
    return {
      ok: false,
      error: "Status pembayaran tidak dapat diubah pada booking yang sudah selesai, ditolak, atau dibatalkan.",
    };
  }

  const effectiveScheme: PaymentScheme = canUseDownPayment(target.totalDays)
    ? updates.paymentScheme
    : "FULL";
  const currentPayStatus: PaymentStatus = target.paymentStatus ?? "UNPAID";
  const effectiveStatus: PaymentStatus =
    target.status === "PENDING" ? "UNPAID" : updates.paymentStatus;

  if (target.status !== "PENDING" && effectiveStatus !== currentPayStatus) {
    const allowed = getAllowedPaymentStatuses(
      target.status,
      effectiveScheme,
      currentPayStatus
    );
    if (!allowed.includes(effectiveStatus)) {
      return {
        ok: false,
        error:
          "Status pembayaran tidak dapat dikembalikan ke tahap sebelumnya saat sewa sedang jalan.",
      };
    }
  }

  const summary = computePaymentSummary(
    target.finalPrice,
    effectiveScheme,
    effectiveStatus
  );

  return {
    ok: true,
    bookings: bookings.map((item) =>
      item.id === bookingId
        ? {
            ...item,
            paymentScheme: summary.paymentScheme,
            paymentStatus: summary.paymentStatus,
            paidAmount: summary.paidAmount,
          }
        : item
    ),
  };
}

export function extendInProgressBooking(
  bookings: BookingItem[],
  bookingId: string,
  newEndDate: string,
  overrideFinalPrice?: number
): { ok: true; bookings: BookingItem[] } | { ok: false; error: string } {
  const target = bookings.find((b) => b.id === bookingId);
  if (!target) {
    return { ok: false, error: "Data booking tidak ditemukan." };
  }
  if (target.status !== "IN_PROGRESS") {
    return {
      ok: false,
      error: "Perpanjang sewa hanya tersedia untuk booking berstatus Sedang Jalan.",
    };
  }
  if (!newEndDate || newEndDate <= target.endDate) {
    return {
      ok: false,
      error: "Tanggal selesai baru harus setelah tanggal selesai saat ini.",
    };
  }

  const totalDays = calculateInclusiveDays(target.startDate, newEndDate);
  const dailyRate =
    target.totalDays > 0 ? Math.round(target.estimatedPrice / target.totalDays) : 0;
  const estimatedPrice = totalDays * dailyRate;
  const wasOverridden = target.finalPrice !== target.estimatedPrice;
  const extraDays = totalDays - target.totalDays;
  const finalPrice =
    overrideFinalPrice !== undefined && Number.isFinite(overrideFinalPrice)
      ? Math.max(0, overrideFinalPrice)
      : wasOverridden
        ? target.finalPrice + extraDays * dailyRate
        : estimatedPrice;

  const prevPaid = computePaymentSummary(
    target.finalPrice,
    target.paymentScheme ?? "FULL",
    target.paymentStatus ?? "UNPAID",
    target.paidAmount
  ).paidAmount;

  let nextPaymentStatus: PaymentStatus = target.paymentStatus ?? "UNPAID";
  if (nextPaymentStatus === "PAID" && finalPrice > prevPaid) {
    nextPaymentStatus = prevPaid > 0 ? "DP_PAID" : "UNPAID";
  }

  const extended: BookingItem = {
    ...target,
    endDate: newEndDate,
    totalDays,
    estimatedPrice,
    finalPrice,
    paymentStatus: nextPaymentStatus,
    paidAmount: prevPaid,
  };

  const conflict = hasScheduleConflict(extended, bookings);
  if (conflict) {
    return {
      ok: false,
      error: `Perpanjangan bentrok dengan ${conflict.bookingCode} (${conflict.customerName}, ${conflict.startDate} s/d ${conflict.endDate}).`,
    };
  }

  return {
    ok: true,
    bookings: bookings.map((item) => (item.id === bookingId ? extended : item)),
  };
}

