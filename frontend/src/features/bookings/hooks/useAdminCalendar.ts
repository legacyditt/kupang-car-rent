import { useQuery } from "@tanstack/react-query";
import type { CarStatus } from "@/features/cars/types/car.types";
import { apiFetch } from "@/lib/api";
import type { BookingItem } from "../types/booking.types";

export const ADMIN_CALENDAR_QUERY_KEY = ["admin-calendar"] as const;

export interface CalendarCarSummary {
  id: string;
  name: string;
  slug: string;
  status: CarStatus;
}

export interface AdminCalendarResponse {
  month: string;
  cars: CalendarCarSummary[];
  bookings: BookingItem[];
}

export function useAdminCalendar(monthKey: string, carId: string) {
  const params = new URLSearchParams({ month: monthKey });
  if (carId !== "ALL") {
    params.set("carId", carId);
  }

  return useQuery({
    queryKey: [...ADMIN_CALENDAR_QUERY_KEY, monthKey, carId],
    queryFn: () =>
      apiFetch<AdminCalendarResponse>(`/admin/calendar?${params.toString()}`),
  });
}

