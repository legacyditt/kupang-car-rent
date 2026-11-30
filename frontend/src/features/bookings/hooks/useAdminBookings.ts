import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { ApiError, apiFetch } from "@/lib/api";
import { notifyError, notifySuccess, notifyWarning } from "@/lib/notify";
import {
  ADMIN_CARS_QUERY_KEY,
  PUBLIC_CARS_QUERY_KEY,
} from "@/features/cars/hooks/useAdminCars";
import type { CarItem } from "@/features/cars/types/car.types";
import type {
  BookingItem,
  BookingStatus,
  PaymentScheme,
  PaymentStatus,
} from "../types/booking.types";
import {
  BOOKING_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  countBookingsByStatus,
  filterBookings,
  hasScheduleConflict,
  type BookingFilterTab,
  type CreateBookingInput,
  type UpdateBookingDetailsInput,
} from "../utils/booking-admin";

export const ADMIN_BOOKINGS_QUERY_KEY = ["admin-bookings"] as const;
const ADMIN_DASHBOARD_QUERY_KEY = ["admin-dashboard"] as const;
const ADMIN_FINANCE_QUERY_KEY = ["admin-finance"] as const;
const ADMIN_CALENDAR_QUERY_KEY = ["admin-calendar"] as const;

function failMutation(
  err: unknown,
  title: string,
  fallback: string
): { ok: false; error: string } {
  const message = err instanceof ApiError ? err.message : fallback;
  notifyError(title, message);
  return { ok: false, error: message };
}

export function useBookingMutations(knownBookings?: BookingItem[]) {
  const qc = useQueryClient();

  /** Invalidates booking-derived views without refetching car catalog/public availability. */
  const invalidateBookingViews = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ADMIN_BOOKINGS_QUERY_KEY }),
      qc.invalidateQueries({ queryKey: ADMIN_DASHBOARD_QUERY_KEY }),
      qc.invalidateQueries({ queryKey: ADMIN_FINANCE_QUERY_KEY }),
      qc.invalidateQueries({ queryKey: ADMIN_CALENDAR_QUERY_KEY }),
    ]);
  };

  /** Invalidates both booking views and fleet/public availability when dates or status change. */
  const invalidateAll = async () => {
    await Promise.all([
      invalidateBookingViews(),
      qc.invalidateQueries({ queryKey: ADMIN_CARS_QUERY_KEY }),
      qc.invalidateQueries({ queryKey: PUBLIC_CARS_QUERY_KEY }),
    ]);
  };

  const changeStatus = async (
    bookingId: string,
    nextStatus: BookingStatus,
    updates?: {
      finalPrice?: number;
      internalNote?: string;
      carUnitId?: string;
      useExternalUnit?: boolean;
      externalUnitLabel?: string;
    }
  ): Promise<{ ok: true } | { ok: false; error: string }> => {
    try {
      await apiFetch<BookingItem>(`/admin/bookings/${bookingId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus, ...updates }),
      });
      await invalidateAll();
      notifySuccess(`Status diubah ke ${BOOKING_STATUS_LABELS[nextStatus]}`);
      return { ok: true };
    } catch (err) {
      return failMutation(err, "Gagal mengubah status", "Gagal mengubah status.");
    }
  };

  const saveNotesAndPrice = async (
    bookingId: string,
    updates: { finalPrice: number; internalNote: string }
  ): Promise<{ ok: true } | { ok: false; error: string }> => {
    try {
      await apiFetch<BookingItem>(`/admin/bookings/${bookingId}`, {
        method: "PATCH",
        body: JSON.stringify(updates),
      });
      await invalidateBookingViews();
      notifySuccess("Catatan & harga disimpan");
      return { ok: true };
    } catch (err) {
      return failMutation(
        err,
        "Gagal menyimpan perubahan",
        "Gagal menyimpan perubahan."
      );
    }
  };

  const addBooking = async (
    input: CreateBookingInput
  ): Promise<
    | { ok: true; booking: BookingItem; conflict: BookingItem | null }
    | { ok: false; error: string }
  > => {
    try {
      const booking = await apiFetch<BookingItem>("/admin/bookings", {
        method: "POST",
        body: JSON.stringify({
          carId: input.carId,
          customerName: input.customerName,
          customerPhone: input.customerPhone,
          startDate: input.startDate,
          endDate: input.endDate,
          serviceType: input.serviceType,
          transmissionPreference: input.transmissionPreference ?? "MANUAL",
          paymentScheme: input.paymentScheme,
          finalPrice: input.finalPrice,
          internalNote: input.internalNote,
        }),
      });
      await invalidateAll();
      const snapshot =
        knownBookings ??
        qc.getQueryData<BookingItem[]>(ADMIN_BOOKINGS_QUERY_KEY) ??
        [];
      const conflict = hasScheduleConflict(booking, snapshot);
      if (conflict) {
        notifyWarning(
          "Booking ditambahkan dengan bentrok jadwal",
          `Kode ${booking.bookingCode} bentrok dengan ${conflict.bookingCode}.`
        );
      } else {
        notifySuccess(
          "Booking berhasil ditambahkan",
          `Kode ${booking.bookingCode}`
        );
      }
      return { ok: true, booking, conflict };
    } catch (err) {
      return failMutation(
        err,
        "Gagal menambahkan booking",
        "Gagal menambahkan booking."
      );
    }
  };

  const editBooking = async (
    bookingId: string,
    patch: UpdateBookingDetailsInput
  ): Promise<{ ok: true } | { ok: false; error: string }> => {
    try {
      await apiFetch<BookingItem>(`/admin/bookings/${bookingId}`, {
        method: "PATCH",
        body: JSON.stringify({
          customerName: patch.customerName,
          customerPhone: patch.customerPhone,
          carId: patch.carId,
          startDate: patch.startDate,
          endDate: patch.endDate,
          serviceType: patch.serviceType,
          transmissionPreference: patch.transmissionPreference,
          finalPrice: patch.finalPrice,
          internalNote: patch.internalNote,
        }),
      });
      await invalidateAll();
      notifySuccess("Detail booking diperbarui");
      return { ok: true };
    } catch (err) {
      return failMutation(err, "Gagal mengedit booking", "Gagal mengedit booking.");
    }
  };

  const updatePayment = async (
    bookingId: string,
    updates: { paymentScheme: PaymentScheme; paymentStatus: PaymentStatus }
  ): Promise<{ ok: true } | { ok: false; error: string }> => {
    try {
      await apiFetch<BookingItem>(`/admin/bookings/${bookingId}/payment`, {
        method: "PATCH",
        body: JSON.stringify(updates),
      });
      await invalidateBookingViews();
      notifySuccess(
        "Pembayaran diperbarui",
        `Status: ${PAYMENT_STATUS_LABELS[updates.paymentStatus]}`
      );
      return { ok: true };
    } catch (err) {
      return failMutation(
        err,
        "Gagal mengubah pembayaran",
        "Gagal mengubah pembayaran."
      );
    }
  };

  const extendBooking = async (
    bookingId: string,
    newEndDate: string,
    overrideFinalPrice?: number
  ): Promise<{ ok: true } | { ok: false; error: string }> => {
    try {
      await apiFetch<BookingItem>(`/admin/bookings/${bookingId}/extend`, {
        method: "POST",
        body: JSON.stringify({ newEndDate, overrideFinalPrice }),
      });
      await invalidateAll();
      notifySuccess(
        "Sewa berhasil diperpanjang",
        `Tanggal selesai baru: ${newEndDate}`
      );
      return { ok: true };
    } catch (err) {
      return failMutation(
        err,
        "Gagal memperpanjang sewa",
        "Gagal memperpanjang sewa."
      );
    }
  };

  return {
    changeStatus,
    saveNotesAndPrice,
    addBooking,
    editBooking,
    updatePayment,
    extendBooking,
  };
}

export function useAdminBookings() {
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<BookingFilterTab>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const { data: bookings = [], isLoading } = useQuery({
    queryKey: ADMIN_BOOKINGS_QUERY_KEY,
    queryFn: () => apiFetch<BookingItem[]>("/admin/bookings"),
  });

  const mutations = useBookingMutations(bookings);

  const counts = useMemo(() => countBookingsByStatus(bookings), [bookings]);

  const filteredBookings = useMemo(
    () => filterBookings(bookings, statusFilter, searchQuery),
    [bookings, statusFilter, searchQuery]
  );

  const selectedBooking = useMemo(
    () => bookings.find((b) => b.id === selectedId) ?? null,
    [bookings, selectedId]
  );

  const selectedConflict = useMemo(() => {
    if (!selectedBooking) return null;
    const cars = qc.getQueryData<CarItem[]>(ADMIN_CARS_QUERY_KEY) ?? [];
    const units = cars.find((c) => c.id === selectedBooking.carId)?.units;
    return hasScheduleConflict(selectedBooking, bookings, units);
  }, [selectedBooking, bookings, qc]);

  return {
    bookings,
    isLoading,
    filteredBookings,
    counts,
    statusFilter,
    setStatusFilter,
    searchQuery,
    setSearchQuery,
    selectedBooking,
    selectedConflict,
    setSelectedId,
    ...mutations,
  };
}
