import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { hashPassword } from "better-auth/crypto";
import { PrismaClient } from "../src/generated/prisma/client.js";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL is required to run seed");
}

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

const SEED_CARS = [
  {
    id: "car-avanza",
    slug: "toyota-avanza",
    name: "Toyota Avanza",
    brand: "Toyota",
    transmission: "BOTH",
    capacityLabel: "7 Kursi",
    pricePerDay: 300000,
    imageUrl:
      "https://res.cloudinary.com/aup5qage/image/upload/v1796057471/aventra-rental/cars/1796057470219-avanza.jpg",
    status: "AVAILABLE" as const,
    units: Array.from({ length: 5 }, (_, idx) => ({
      id: idx === 0 ? "unit-car-avanza" : `unit-car-avanza-${idx + 1}`,
      label: `Avanza #${idx + 1}`,
      plateNumber: null,
      transmission: (idx < 2 ? "MATIC" : "MANUAL") as "MATIC" | "MANUAL",
      ownership: "OWNED" as const,
      status: "AVAILABLE" as const,
    })),
  },
  {
    id: "car-innova-reborn",
    slug: "toyota-innova-reborn",
    name: "Toyota Innova Reborn",
    brand: "Toyota",
    transmission: "MATIC",
    capacityLabel: "7 Kursi",
    pricePerDay: 400000,
    imageUrl:
      "https://res.cloudinary.com/aup5qage/image/upload/v1796057471/aventra-rental/cars/1796057472028-innova-reborn.jpg",
    status: "AVAILABLE" as const,
    units: Array.from({ length: 4 }, (_, idx) => ({
      id:
        idx === 0
          ? "unit-car-innova-reborn"
          : `unit-car-innova-reborn-${idx + 1}`,
      label: `Innova #${idx + 1}`,
      plateNumber: null,
      transmission: "MATIC" as const,
      ownership: "OWNED" as const,
      status: "AVAILABLE" as const,
    })),
  },
  {
    id: "car-brio",
    slug: "honda-brio",
    name: "Honda Brio",
    brand: "Honda",
    transmission: "MATIC",
    capacityLabel: "5 Kursi",
    pricePerDay: 250000,
    imageUrl:
      "https://res.cloudinary.com/aup5qage/image/upload/v1796057472/aventra-rental/cars/1796057472829-brio.jpg",
    status: "AVAILABLE" as const,
    units: [
      {
        id: "unit-car-brio",
        label: "Brio #1",
        plateNumber: null,
        transmission: "MATIC" as const,
        ownership: "OWNED" as const,
        status: "AVAILABLE" as const,
      },
    ],
  },
  {
    id: "car-hilux",
    slug: "toyota-hilux",
    name: "Toyota Hilux",
    brand: "Toyota",
    transmission: "MANUAL",
    capacityLabel: "5 Kursi",
    pricePerDay: 1000000,
    imageUrl:
      "https://res.cloudinary.com/aup5qage/image/upload/v1796057474/aventra-rental/cars/1796057474383-hilux.jpg",
    status: "AVAILABLE" as const,
    units: [
      {
        id: "unit-car-hilux",
        label: "Hilux #1",
        plateNumber: null,
        transmission: "MANUAL" as const,
        ownership: "OWNED" as const,
        status: "AVAILABLE" as const,
      },
    ],
  },
];

async function main() {
  if (process.argv.includes("--reset")) {
    await prisma.testimonial.deleteMany();
    await prisma.booking.deleteMany();
    await prisma.carUnit.deleteMany();
    await prisma.car.deleteMany();
    console.log("[seed] Cleared existing testimonials, bookings, units, and cars.");
  }

  // 1. Seed 4 model mobil + 11 unit fisik milik rental (plateNumber opsional)
  for (const { units, ...carData } of SEED_CARS) {
    await prisma.car.upsert({
      where: { slug: carData.slug },
      update: {
        name: carData.name,
        brand: carData.brand,
        transmission: carData.transmission,
        capacityLabel: carData.capacityLabel,
        pricePerDay: carData.pricePerDay,
        imageUrl: carData.imageUrl,
      },
      create: carData,
    });

    for (const unit of units) {
      await prisma.carUnit.upsert({
        where: { id: unit.id },
        update: {
          label: unit.label,
          plateNumber: unit.plateNumber,
          transmission: unit.transmission,
          ownership: unit.ownership,
          status: unit.status,
        },
        create: {
          ...unit,
          carId: carData.id,
        },
      });
    }
  }

  // 2. Seed BusinessProfile default
  await prisma.businessProfile.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      name: "Aventra Rental",
      tagline: "Driven in Gold Standard",
      description:
        "Sewa mobil harian di Kota Kupang. Avanza, Innova Reborn, Brio, dan Hilux — lepas kunci atau dengan sopir.",
      location: "Kota Kupang, Nusa Tenggara Timur",
      operatingHours: "24 Jam / Setiap Hari (Antar-Jemput Bandara El Tari)",
      whatsappNumber: "6281238989891",
      logoPath: "/logo-aventra.jpg",
    },
  });

  // 3. Seed Admin user (Better Auth credential account)
  const adminEmail = (
    process.env.SEED_ADMIN_EMAIL ?? "admin@aventrarental.id"
  ).toLowerCase();
  const adminUsername = (
    process.env.SEED_ADMIN_USERNAME ?? "admin"
  ).toLowerCase();
  if (
    process.env.NODE_ENV === "production" &&
    !process.env.SEED_ADMIN_PASSWORD
  ) {
    throw new Error(
      "SEED_ADMIN_PASSWORD wajib diisi saat menjalankan seed di production."
    );
  }
  const adminPassword =
    process.env.SEED_ADMIN_PASSWORD ?? "aventra-admin-2026";

  const existingAdmin = await prisma.user.findUnique({
    where: { email: adminEmail },
  });

  if (!existingAdmin) {
    const userId = "admin-seed-user";
    const passwordHash = await hashPassword(adminPassword);

    await prisma.user.create({
      data: {
        id: userId,
        name: "Admin Aventra",
        email: adminEmail,
        emailVerified: true,
        username: adminUsername,
        displayUsername: adminUsername,
        role: "ADMIN",
        accounts: {
          create: {
            id: "admin-seed-account",
            accountId: userId,
            providerId: "credential",
            password: passwordHash,
          },
        },
      },
    });
  }

  const totalUnits = SEED_CARS.reduce((sum, c) => sum + c.units.length, 0);
  console.log(
    `[seed] Seeded ${SEED_CARS.length} car models (${totalUnits} owned physical units), BusinessProfile, and admin user.`
  );
}

main()
  .catch((err) => {
    console.error("[seed] Failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
