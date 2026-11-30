import type {
  Booking,
  BookingStatus,
  Car,
  CarUnit,
  PaymentScheme,
  PaymentStatus,
  Prisma,
  PrismaClient,
  RentalServiceType,
  TransmissionPreference,
} from "../../generated/prisma/client.js";

type DbClient = PrismaClient | Prisma.TransactionClient;

export const BOOKING_LIST_SELECT = {
  id: true,
  bookingCode: true,
  customerName: true,
  customerPhone: true,
  carId: true,
  carNameSnapshot: true,
  carUnitId: true,
  carUnitLabelSnapshot: true,
  isExternalUnit: true,
  startDate: true,
  endDate: true,
  totalDays: true,
  serviceType: true,
  transmissionPreference: true,
  pickupLocation: true,
  customerNotes: true,
  pricePerDaySnapshot: true,
  estimatedPrice: true,
  additionalFee: true,
  finalPrice: true,
  paymentScheme: true,
  paymentStatus: true,
  paidAmount: true,
  status: true,
  internalNote: true,
  createdAt: true,
} satisfies Prisma.BookingSelect;

export type BookingListRow = Prisma.BookingGetPayload<{
  select: typeof BOOKING_LIST_SELECT;
}>;

export class BookingRepository {
  constructor(private readonly prisma: PrismaClient) {}

  transaction<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    return this.prisma.$transaction(fn);
  }

  findCarById(id: string, db: DbClient = this.prisma): Promise<Car | null> {
    return db.car.findUnique({ where: { id } });
  }

  findCarUnits(
    carId: string,
    db: DbClient = this.prisma
  ): Promise<CarUnit[]> {
    return db.carUnit.findMany({
      where: { carId },
      orderBy: { createdAt: "asc" },
    });
  }

  findUnitById(id: string, db: DbClient = this.prisma): Promise<CarUnit | null> {
    return db.carUnit.findUnique({ where: { id } });
  }

  async findBusyUnitIds(
    params: {
      excludeBookingId: string;
      unitIds: string[];
      startDate: Date;
      endDate: Date;
    },
    db: DbClient = this.prisma
  ): Promise<Set<string>> {
    if (params.unitIds.length === 0) return new Set();
    const rows = await db.booking.findMany({
      where: {
        id: { not: params.excludeBookingId },
        carUnitId: { in: params.unitIds },
        status: { in: ["CONFIRMED", "IN_PROGRESS"] },
        startDate: { lte: params.endDate },
        endDate: { gte: params.startDate },
      },
      select: { carUnitId: true },
    });
    return new Set(
      rows.map((r) => r.carUnitId).filter((id): id is string => Boolean(id))
    );
  }

  findById(id: string, db: DbClient = this.prisma): Promise<Booking | null> {
    return db.booking.findUnique({ where: { id } });
  }

  findByBookingCode(
    bookingCode: string,
    db: DbClient = this.prisma
  ): Promise<Booking | null> {
    return db.booking.findUnique({ where: { bookingCode } });
  }

  findByIdempotencyKey(
    idempotencyKey: string,
    db: DbClient = this.prisma
  ): Promise<Booking | null> {
    return db.booking.findUnique({ where: { idempotencyKey } });
  }

  async listAll(
    filter: {
      status?: BookingStatus;
      query?: string;
      page?: number;
      limit?: number;
    },
    db: DbClient = this.prisma
  ): Promise<{ rows: BookingListRow[]; total: number; page: number; limit: number }> {
    const q = filter.query?.trim();
    const page = Math.max(1, filter.page ?? 1);
    const limit = Math.min(200, Math.max(1, filter.limit ?? 100));
    const where: Prisma.BookingWhereInput = {
      ...(filter.status ? { status: filter.status } : {}),
      ...(q
        ? {
            OR: [
              { bookingCode: { contains: q, mode: "insensitive" } },
              { customerName: { contains: q, mode: "insensitive" } },
              { carNameSnapshot: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    const [rows, total] = await Promise.all([
      db.booking.findMany({
        where,
        select: BOOKING_LIST_SELECT,
        orderBy: { createdAt: "desc" },
        take: limit,
        skip: (page - 1) * limit,
      }),
      db.booking.count({ where }),
    ]);

    return { rows, total, page, limit };
  }

  countByCodePrefix(prefix: string, db: DbClient = this.prisma): Promise<number> {
    return db.booking.count({
      where: { bookingCode: { startsWith: prefix } },
    });
  }

  create(
    data: {
      bookingCode: string;
      idempotencyKey?: string;
      carId: string;
      carNameSnapshot: string;
      customerName: string;
      customerPhone: string;
      startDate: Date;
      endDate: Date;
      totalDays: number;
      serviceType: RentalServiceType;
      transmissionPreference: TransmissionPreference;
      pickupLocation?: string;
      customerNotes?: string;
      pricePerDaySnapshot: number;
      estimatedPrice: number;
      additionalFee: number;
      finalPrice: number;
      paymentScheme: PaymentScheme;
      paymentStatus: PaymentStatus;
      paidAmount: number;
      status: BookingStatus;
      internalNote: string;
    },
    db: DbClient = this.prisma
  ): Promise<Booking> {
    return db.booking.create({ data });
  }

  update(
    id: string,
    data: Prisma.BookingUpdateInput,
    db: DbClient = this.prisma
  ): Promise<Booking> {
    return db.booking.update({ where: { id }, data });
  }

  findScheduleConflict(
    params: {
      excludeBookingId: string;
      carId: string;
      carUnitId?: string | null;
      startDate: Date;
      endDate: Date;
    },
    db: DbClient = this.prisma
  ): Promise<Booking | null> {
    return db.booking.findFirst({
      where: {
        id: { not: params.excludeBookingId },
        ...(params.carUnitId
          ? { carUnitId: params.carUnitId }
          : { carId: params.carId }),
        status: { in: ["CONFIRMED", "IN_PROGRESS"] },
        startDate: { lte: params.endDate },
        endDate: { gte: params.startDate },
      },
    });
  }
}

