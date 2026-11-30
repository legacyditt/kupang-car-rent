import type { PrismaClient } from "../../generated/prisma/client.js";
import { formatUtcDateYyyyMmDd } from "../../utils/date.js";
import { BOOKING_LIST_SELECT } from "../bookings/booking.repository.js";
import type { CalendarQuery } from "./calendar.schema.js";

export class CalendarService {
  constructor(private readonly prisma: PrismaClient) {}

  async getMonthlyCalendar(query: CalendarQuery) {
    const now = new Date();
    const defaultMonth = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
    const month = query.month ?? defaultMonth;
    const [yearStr, monthStr] = month.split("-");
    const year = Number(yearStr);
    const monthIdx = Number(monthStr) - 1;

    const monthStart = new Date(Date.UTC(year, monthIdx, 1));
    const monthEnd = new Date(Date.UTC(year, monthIdx + 1, 0));

    const [cars, bookings] = await Promise.all([
      this.prisma.car.findMany({
        orderBy: { createdAt: "asc" },
        select: { id: true, name: true, slug: true, status: true },
      }),
      this.prisma.booking.findMany({
        where: {
          ...(query.carId ? { carId: query.carId } : {}),
          status: { in: ["PENDING", "CONFIRMED", "IN_PROGRESS", "COMPLETED"] },
          startDate: { lte: monthEnd },
          endDate: { gte: monthStart },
        },
        select: BOOKING_LIST_SELECT,
        orderBy: { startDate: "asc" },
      }),
    ]);

    return {
      month,
      cars,
      bookings: bookings.map((b) => ({
        id: b.id,
        bookingCode: b.bookingCode,
        carId: b.carId,
        carName: b.carNameSnapshot,
        carUnitId: b.carUnitId,
        carUnitLabel: b.carUnitLabelSnapshot,
        customerName: b.customerName,
        customerPhone: b.customerPhone,
        startDate: formatUtcDateYyyyMmDd(b.startDate),
        endDate: formatUtcDateYyyyMmDd(b.endDate),
        totalDays: b.totalDays,
        serviceType: b.serviceType,
        transmissionPreference: b.transmissionPreference,
        pickupLocation: b.pickupLocation,
        customerNotes: b.customerNotes,
        pricePerDaySnapshot: b.pricePerDaySnapshot,
        estimatedPrice: b.estimatedPrice,
        additionalFee: b.additionalFee,
        finalPrice: b.finalPrice,
        paymentScheme: b.paymentScheme,
        paymentStatus: b.paymentStatus,
        paidAmount: b.paidAmount,
        status: b.status,
        internalNote: b.internalNote,
        createdAt: formatUtcDateYyyyMmDd(b.createdAt),
      })),
    };
  }
}

