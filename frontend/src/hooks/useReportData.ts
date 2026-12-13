"use client";

import { useQuery } from "@tanstack/react-query";
import {
  fetchPBXReport,
  fetchPBXMetricDetail,
  fetchEmployeesReport,
  fetchEmployeeProfile,
} from "@/lib/api";

export const DEFAULT_REFRESH_INTERVAL = 10000;

export function usePBXReport(
  fromDate?: string,
  toDate?: string,
  refreshInterval: number | false = DEFAULT_REFRESH_INTERVAL
) {
  return useQuery({
    queryKey: ["pbx-report", fromDate, toDate],
    queryFn: () => fetchPBXReport(fromDate, toDate),
    refetchInterval: refreshInterval,
    refetchIntervalInBackground: false,
  });
}

export function usePBXMetricDetail(
  metricId: string | null,
  refreshInterval: number | false = DEFAULT_REFRESH_INTERVAL
) {
  return useQuery({
    queryKey: ["pbx-metric-detail", metricId],
    queryFn: () => fetchPBXMetricDetail(metricId!),
    enabled: Boolean(metricId),
    refetchInterval: refreshInterval,
    refetchIntervalInBackground: false,
  });
}

export function useEmployeesReport(
  date?: string,
  refreshInterval: number | false = DEFAULT_REFRESH_INTERVAL
) {
  return useQuery({
    queryKey: ["employees-report", date],
    queryFn: () => fetchEmployeesReport(date),
    refetchInterval: refreshInterval,
    refetchIntervalInBackground: false,
  });
}

export function useEmployeeProfile(
  employeeId: string | null,
  date?: string,
  refreshInterval: number | false = false
) {
  return useQuery({
    queryKey: ["employee-profile", employeeId, date],
    queryFn: () => fetchEmployeeProfile(employeeId!, date),
    enabled: Boolean(employeeId),
    refetchInterval: refreshInterval,
    refetchIntervalInBackground: false,
  });
}