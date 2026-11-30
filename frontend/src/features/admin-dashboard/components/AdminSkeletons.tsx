import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

/** Skeleton untuk halaman Overview (/admin). */
export function AdminOverviewSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Memuat ringkasan">
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4 lg:gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className={`rounded-xl border border-hairline bg-carbon p-4 sm:p-5 ${
              i === 3 ? "col-span-2 lg:col-span-1" : ""
            }`}
          >
            <Skeleton className="h-3 w-24" />
            <Skeleton className="mt-3 h-7 w-28" />
            <Skeleton className="mt-2.5 h-3 w-32" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <section className="rounded-2xl border border-hairline bg-carbon p-5 lg:col-span-2">
          <div className="flex items-center justify-between gap-2">
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-3.5 w-20" />
          </div>
          <div className="mt-4 space-y-2.5">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="flex flex-col justify-between gap-3 rounded-xl border border-hairline bg-obsidian p-3.5 sm:flex-row sm:items-center"
              >
                <div className="space-y-2">
                  <Skeleton className="h-3.5 w-44" />
                  <Skeleton className="h-3 w-56" />
                </div>
                <div className="flex items-center gap-3">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-6 w-20 rounded-md" />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-hairline bg-carbon p-5">
          <Skeleton className="h-5 w-36" />
          <div className="mt-4 space-y-2.5">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="flex items-center justify-between rounded-xl border border-hairline bg-obsidian px-3.5 py-3"
              >
                <Skeleton className="h-3.5 w-32" />
                <Skeleton className="h-3 w-20" />
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

/** Skeleton untuk halaman Manajemen Kendaraan (/admin/mobil). */
export function AdminCarsSkeleton() {
  return (
    <div
      className="grid grid-cols-1 gap-4 md:grid-cols-2"
      aria-busy="true"
      aria-label="Memuat daftar kendaraan"
    >
      {Array.from({ length: 4 }).map((_, i) => (
        <Card
          key={i}
          className="rounded-2xl border-hairline bg-carbon py-0 text-white"
        >
          <CardContent className="space-y-4 p-5">
            <div className="flex items-start gap-4">
              <Skeleton className="h-20 w-28 shrink-0 rounded-xl" />
              <div className="min-w-0 flex-1 space-y-2">
                <Skeleton className="h-3 w-28" />
                <Skeleton className="h-5 w-40" />
                <Skeleton className="h-4 w-32" />
              </div>
            </div>
            <div className="space-y-2 border-t border-hairline pt-3">
              <Skeleton className="h-9 w-full rounded-lg" />
              <Skeleton className="h-9 w-full rounded-lg" />
            </div>
            <div className="flex gap-2.5">
              <Skeleton className="h-9 flex-1 rounded-lg" />
              <Skeleton className="h-9 w-28 rounded-lg" />
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

/** Skeleton untuk daftar booking (/admin/booking). */
export function AdminBookingsSkeleton() {
  return (
    <div
      className="space-y-3"
      aria-busy="true"
      aria-label="Memuat daftar booking"
    >
      {Array.from({ length: 5 }).map((_, i) => (
        <Card
          key={i}
          className="rounded-xl border-hairline bg-carbon py-0 text-white"
        >
          <CardContent className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center">
            <div className="space-y-2">
              <Skeleton className="h-3.5 w-48" />
              <Skeleton className="h-3 w-64" />
            </div>
            <div className="flex items-center gap-3">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-6 w-24 rounded-full" />
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

/** Skeleton untuk papan kalender sewa (/admin/kalender). */
export function AdminCalendarSkeleton() {
  return (
    <div
      className="space-y-4"
      aria-busy="true"
      aria-label="Memuat kalender armada"
    >
      <div className="flex flex-wrap gap-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-8 w-28 rounded-lg" />
        ))}
      </div>

      <div className="rounded-2xl border border-hairline bg-carbon p-4">
        <div className="grid grid-cols-7 gap-2 border-b border-hairline pb-2">
          {Array.from({ length: 7 }).map((_, i) => (
            <Skeleton key={i} className="mx-auto h-3 w-8" />
          ))}
        </div>
        <div className="mt-2 grid grid-cols-7 gap-2">
          {Array.from({ length: 35 }).map((_, i) => (
            <div
              key={i}
              className="min-h-[96px] rounded-xl border border-hairline bg-obsidian/50 p-2"
            >
              <Skeleton className="h-3 w-5" />
              {i % 3 === 0 && <Skeleton className="mt-2 h-4 w-full rounded" />}
              {i % 5 === 0 && (
                <Skeleton className="mt-1 h-4 w-4/5 rounded" />
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Skeleton untuk halaman Keuangan (/admin/keuangan). */
export function AdminFinanceSkeleton() {
  return (
    <div
      className="space-y-6"
      aria-busy="true"
      aria-label="Memuat laporan keuangan"
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Card
            key={i}
            className="rounded-2xl border-hairline bg-carbon py-0 text-white"
          >
            <CardContent className="p-5">
              <Skeleton className="h-3 w-28" />
              <Skeleton className="mt-3 h-7 w-40" />
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="overflow-hidden rounded-2xl border border-hairline bg-carbon p-4">
        <div className="space-y-3">
          <Skeleton className="h-8 w-full rounded-lg" />
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-12 w-full rounded-lg" />
          ))}
        </div>
      </div>
    </div>
  );
}

/** Skeleton untuk halaman Testimoni (/admin/testimoni). */
export function AdminTestimonialsSkeleton() {
  return (
    <div
      className="grid grid-cols-1 gap-4 md:grid-cols-2"
      aria-busy="true"
      aria-label="Memuat ulasan pelanggan"
    >
      {Array.from({ length: 4 }).map((_, i) => (
        <Card
          key={i}
          className="rounded-2xl border-hairline bg-carbon py-0 text-white"
        >
          <CardContent className="space-y-4 p-5">
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-2">
                <Skeleton className="h-4 w-36" />
                <Skeleton className="h-3 w-48" />
              </div>
              <Skeleton className="h-5 w-20 rounded-full" />
            </div>
            <Skeleton className="h-3.5 w-24" />
            <div className="space-y-2">
              <Skeleton className="h-3.5 w-full" />
              <Skeleton className="h-3.5 w-4/5" />
            </div>
            <div className="flex gap-2 border-t border-hairline pt-3">
              <Skeleton className="h-8 w-24 rounded-md" />
              <Skeleton className="h-8 w-16 rounded-md" />
              <Skeleton className="h-8 w-8 rounded-md" />
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

/** Skeleton untuk halaman Pengaturan (/admin/pengaturan). */
export function AdminSettingsSkeleton() {
  return (
    <div
      className="grid grid-cols-1 gap-5 lg:grid-cols-2"
      aria-busy="true"
      aria-label="Memuat pengaturan bisnis"
    >
      {Array.from({ length: 2 }).map((_, i) => (
        <Card
          key={i}
          className="rounded-2xl border-hairline bg-carbon text-white"
        >
          <CardContent className="space-y-5 p-6">
            <Skeleton className="h-5 w-48" />
            {Array.from({ length: 4 }).map((__, j) => (
              <div key={j} className="space-y-2">
                <Skeleton className="h-3 w-28" />
                <Skeleton className="h-10 w-full rounded-md" />
              </div>
            ))}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
