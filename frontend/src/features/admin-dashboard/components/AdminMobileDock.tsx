import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import * as m from "motion/react-m";
import {
  CalendarDays,
  CarFront,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  LayoutDashboard,
  MessageSquareQuote,
  Settings,
  Wallet,
} from "lucide-react";
import { useAdminBookings } from "@/features/bookings/hooks/useAdminBookings";
import { TAP_SPRING } from "@/lib/motion";
import { cn } from "@/lib/utils";

const MOBILE_ADMIN_ITEMS = [
  { to: "/admin", label: "Home", icon: LayoutDashboard },
  { to: "/admin/mobil", label: "Unit", icon: CarFront },
  { to: "/admin/booking", label: "Booking", icon: ClipboardList },
  { to: "/admin/kalender", label: "Jadwal", icon: CalendarDays },
  { to: "/admin/keuangan", label: "Keuangan", icon: Wallet },
  { to: "/admin/testimoni", label: "Testimoni", icon: MessageSquareQuote },
  { to: "/admin/pengaturan", label: "Pengaturan", icon: Settings },
] as const;

export function AdminMobileDock() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { counts } = useAdminBookings();
  const pendingCount = counts.PENDING ?? 0;

  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  const updateScrollButtons = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    updateScrollButtons();
    window.addEventListener("resize", updateScrollButtons);
    return () => window.removeEventListener("resize", updateScrollButtons);
  }, [updateScrollButtons]);

  function scrollByDirection(direction: "left" | "right") {
    const el = scrollRef.current;
    if (!el) return;
    const step = Math.max(150, Math.round(el.clientWidth * 0.7));
    el.scrollBy({
      left: direction === "right" ? step : -step,
      behavior: "smooth",
    });
  }

  return (
    <nav
      aria-label="Navigasi Admin Mobile"
      className="fixed inset-x-3 bottom-3 z-40 mx-auto max-w-[420px] md:hidden"
    >
      <div className="flex items-center gap-1 rounded-full border border-gold/25 bg-carbon/92 p-1.5 shadow-[0_12px_32px_rgba(0,0,0,0.65)] backdrop-blur-md">
        {canScrollLeft && (
          <button
            type="button"
            aria-label="Geser menu ke kiri"
            onClick={() => scrollByDirection("left")}
            className="flex h-9 w-7 shrink-0 items-center justify-center rounded-full border border-hairline bg-obsidian/80 text-gold transition-colors hover:border-gold/50"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
        )}

        <div
          ref={scrollRef}
          onScroll={updateScrollButtons}
          className="flex flex-1 snap-x snap-mandatory items-center gap-1 overflow-x-auto scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {MOBILE_ADMIN_ITEMS.map((item) => {
            const isActive =
              item.to === "/admin"
                ? pathname === "/admin" || pathname === "/admin/"
                : pathname.startsWith(item.to);
            const Icon = item.icon;
            const displayLabel =
              item.to === "/admin/booking" && pendingCount > 0
                ? `${item.label} (${pendingCount})`
                : item.label;

            return (
              <m.div
                key={item.to}
                whileTap={TAP_SPRING}
                className="min-w-[76px] flex-1 shrink-0 snap-start"
              >
                <Link
                  to={item.to}
                  className={cn(
                    "relative flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-full px-2 py-1.5 text-[10px] font-medium tracking-wide transition-colors",
                    isActive
                      ? "text-obsidian"
                      : "text-brand-muted hover:text-white"
                  )}
                >
                  {isActive && (
                    <m.span
                      layoutId="admin-mobile-dock-pill"
                      transition={{
                        type: "spring",
                        stiffness: 420,
                        damping: 32,
                      }}
                      className="absolute inset-0 rounded-full bg-gold"
                    />
                  )}
                  <Icon
                    className="relative z-10 h-4 w-4"
                    strokeWidth={isActive ? 2.2 : 1.75}
                    aria-hidden="true"
                  />
                  <span className="relative z-10 whitespace-nowrap font-mono text-[9px] uppercase">
                    {displayLabel}
                  </span>
                </Link>
              </m.div>
            );
          })}
        </div>

        <button
          type="button"
          aria-label="Geser menu ke kanan"
          disabled={!canScrollRight}
          onClick={() => scrollByDirection("right")}
          className={cn(
            "flex h-9 w-7 shrink-0 items-center justify-center rounded-full border border-hairline bg-obsidian/80 transition-colors",
            canScrollRight
              ? "text-gold hover:border-gold/50"
              : "cursor-default text-brand-muted/35"
          )}
        >
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
}
