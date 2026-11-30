import { useQuery } from "@tanstack/react-query";
import type { FinanceReport } from "../utils/finance-report";
import { apiFetch } from "@/lib/api";

export const ADMIN_FINANCE_QUERY_KEY = ["admin-finance"] as const;

export interface AdminFinanceSummary extends FinanceReport {
  availableMonths: string[];
}

export function useAdminFinance(monthFilter: string) {
  return useQuery({
    queryKey: [...ADMIN_FINANCE_QUERY_KEY, monthFilter],
    queryFn: () =>
      apiFetch<AdminFinanceSummary>(
        `/admin/finance/summary?month=${encodeURIComponent(monthFilter)}`
      ),
  });
}

