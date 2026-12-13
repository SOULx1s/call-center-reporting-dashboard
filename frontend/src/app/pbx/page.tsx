"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import * as XLSX from "xlsx";
import { toPng } from "html-to-image";
import { jsPDF } from "jspdf";
import {
  AlertCircle,
  ArrowRight,
  Award,
  BarChart3,
  Calendar,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileDown,
  FileSpreadsheet,
  ListChecks,
  Loader2,
  MessageSquare,
  PhoneCall,
  PhoneMissed,
  RefreshCw,
  Save,
  Search,
  Settings,
  TrendingDown,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import {
  DEFAULT_REFRESH_INTERVAL,
  useEmployeeProfile,
  useEmployeesReport,
} from "@/hooks/useReportData";
import { API_BASE_URL } from "@/lib/api";
import {
  EmployeesDailyReportResponse,
  MetricTrendSeries,
  WeeklyCurvePoint,
} from "@/types/report";
import BarChart from "@/components/charts/BarChart";
import ExportPinModal, {
  useExportPinGuard,
} from "@/components/ui/ExportPinModal";

type ActiveKpiKey =
  | "documented_calls"
  | "completed_rate"
  | "peak_hour"
  | "after_5pm_rate"
  | "call_reasons"
  | null;

interface EmployeeProfile {
  id: string;
  name: string;
  job_title: string;
  department: string;
  extension: string;
  notes: string;
  avatar_url?: string | null;
  channel: string;
  status_label?: string | null;
  today_calls: number;
  today_incomplete: number;
  yesterday_calls: number;
  change_percent: number;
  current_rank?: number | null;
  weekly_total_calls: number;
  top_3_count: number;
  top_3_days: string[];
  weekly_curve: WeeklyCurvePoint[];
}

function resolveAvatarUrl(url?: string | null): string | null {
  if (!url) return null;
  if (url.startsWith("http://") || url.startsWith("https://")) return url;
  return `${API_BASE_URL}${url.startsWith("/") ? "" : "/"}${url}`;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ""}${parts[1][0] || ""}`.toUpperCase();
}

// ============================================================================
// منحنى الأداء الشهري للمؤشرات العامة (مطابق لتصميم صفحة الموظف)
// ============================================================================
function MetricMonthlyCurve({
  data,
  monthLabel,
  unit,
}: {
  data: WeeklyCurvePoint[];
  monthLabel?: string;
  unit?: string;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const chartMetrics = useMemo(() => {
    const svgW = 920;
    const svgH = 240;
    const padLeft = 46;
    const padRight = 24;
    const padTop = 26;
    const padBottom = 34;

    const plotW = svgW - padLeft - padRight;
    const plotH = svgH - padTop - padBottom;

    const rawMax = Math.max(...data.map((d) => d.value), 0);
    const step =
      rawMax <= 30
        ? 5
        : rawMax <= 90
        ? 15
        : rawMax <= 180
        ? 30
        : Math.ceil(rawMax / 5 / 10) * 10;
    const yMax = Math.max(step * 5, 30);
    const yTicks = [0, 1, 2, 3, 4, 5].map((i) => i * step);

    const count = data.length;
    const points = data.map((pt, idx) => {
      const x =
        count <= 1
          ? padLeft + plotW / 2
          : padLeft + (idx / (count - 1)) * plotW;
      const y = padTop + plotH - (pt.value / yMax) * plotH;
      return { ...pt, x, y, index: idx };
    });

    let linePath = "";
    if (points.length === 1) {
      linePath = `M ${points[0].x} ${points[0].y}`;
    } else if (points.length > 1) {
      linePath = `M ${points[0].x} ${points[0].y}`;
      for (let i = 0; i < points.length - 1; i++) {
        const p0 = points[i === 0 ? i : i - 1];
        const p1 = points[i];
        const p2 = points[i + 1];
        const p3 = points[i + 2 < points.length ? i + 2 : i + 1];

        const cp1x = p1.x + (p2.x - p0.x) / 6;
        const cp1y = Math.max(
          padTop,
          Math.min(padTop + plotH, p1.y + (p2.y - p0.y) / 6)
        );
        const cp2x = p2.x - (p3.x - p1.x) / 6;
        const cp2y = Math.max(
          padTop,
          Math.min(padTop + plotH, p2.y - (p3.y - p1.y) / 6)
        );

        linePath += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p2.x} ${p2.y}`;
      }
    }

    const baseY = padTop + plotH;
    const areaPath =
      points.length > 1
        ? `${linePath} L ${points[points.length - 1].x} ${baseY} L ${points[0].x} ${baseY} Z`
        : "";

    let peakPoint = points[0] || null;
    for (const p of points) {
      if (peakPoint && p.value > peakPoint.value) {
        peakPoint = p;
      }
    }

    return {
      svgW,
      svgH,
      padLeft,
      padRight,
      padTop,
      plotW,
      plotH,
      baseY,
      yMax,
      yTicks,
      points,
      linePath,
      areaPath,
      peakPoint: peakPoint && peakPoint.value > 0 ? peakPoint : null,
    };
  }, [data]);

  if (!data || data.length === 0) {
    return (
      <div className="py-10 text-center text-xs text-slate-400">
        لا توجد بيانات شهرية مسجلة لهذه الفترة.
      </div>
    );
  }

  const activePoint =
    hoveredIdx !== null ? chartMetrics.points[hoveredIdx] : null;

  return (
    <div className="relative w-full select-none" dir="ltr">
      {activePoint && (
        <div
          style={{
            left: `${Math.min(
              Math.max((activePoint.x / chartMetrics.svgW) * 100, 10),
              90
            )}%`,
          }}
          className="pointer-events-none absolute -top-2 -translate-x-1/2 z-20 rounded-xl bg-[#0B1437]/95 border border-blue-400/40 px-3 py-1.5 shadow-xl text-center whitespace-nowrap"
        >
          <p className="text-[11px] font-bold text-slate-300">
            {monthLabel
              ? `${monthLabel}-${activePoint.day_label}`
              : `Day ${activePoint.day_label}`}
          </p>
          <p className="text-xs font-extrabold text-white">
            {activePoint.display_value || `${activePoint.value} ${unit || ""}`}
          </p>
        </div>
      )}

      <svg
        viewBox={`0 0 ${chartMetrics.svgW} ${chartMetrics.svgH}`}
        className="w-full h-62.5 overflow-visible"
      >
        <defs>
          <linearGradient id="centerMonthlyStroke" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#3B82F6" />
            <stop offset="55%" stopColor="#6366F1" />
            <stop offset="100%" stopColor="#A855F7" />
          </linearGradient>
          <linearGradient id="centerMonthlyFill" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#6366F1" stopOpacity="0.38" />
            <stop offset="75%" stopColor="#3B82F6" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#0B1437" stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {chartMetrics.yTicks.map((tick) => {
          const yPos =
            chartMetrics.padTop +
            chartMetrics.plotH -
            (tick / chartMetrics.yMax) * chartMetrics.plotH;
          return (
            <g key={tick}>
              <line
                x1={chartMetrics.padLeft}
                x2={chartMetrics.svgW - chartMetrics.padRight}
                y1={yPos}
                y2={yPos}
                stroke="rgba(255,255,255,0.07)"
                strokeWidth="1"
              />
              <text
                x={chartMetrics.padLeft - 10}
                y={yPos + 4}
                textAnchor="end"
                fill="#94A3B8"
                fontSize="11"
                fontWeight="600"
              >
                {tick}
              </text>
            </g>
          );
        })}

        {chartMetrics.areaPath && (
          <path d={chartMetrics.areaPath} fill="url(#centerMonthlyFill)" />
        )}

        {chartMetrics.linePath && (
          <path
            d={chartMetrics.linePath}
            fill="none"
            stroke="url(#centerMonthlyStroke)"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {activePoint && (
          <line
            x1={activePoint.x}
            x2={activePoint.x}
            y1={chartMetrics.padTop}
            y2={chartMetrics.baseY}
            stroke="rgba(147, 197, 253, 0.35)"
            strokeWidth="1.5"
            strokeDasharray="4 4"
          />
        )}

        {chartMetrics.points.map((pt) => {
          const isPeak = chartMetrics.peakPoint?.index === pt.index;
          const isHovered = hoveredIdx === pt.index;
          const showXLabel =
            pt.index === 0 ||
            pt.index === chartMetrics.points.length - 1 ||
            (pt.index + 1) % 2 === 1;

          return (
            <g key={pt.day_label}>
              {showXLabel && (
                <text
                  x={pt.x}
                  y={chartMetrics.baseY + 20}
                  textAnchor="middle"
                  fill={isPeak || isHovered ? "#FFFFFF" : "#94A3B8"}
                  fontSize="10.5"
                  fontWeight={isPeak || isHovered ? "800" : "600"}
                >
                  {pt.day_label}
                </text>
              )}

              {(pt.value > 0 || isHovered) && (
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isHovered ? 6 : isPeak ? 5.5 : 3.2}
                  fill={isPeak ? "#A855F7" : "#3B82F6"}
                  stroke="#FFFFFF"
                  strokeWidth={isHovered || isPeak ? 2 : 1.2}
                />
              )}

              {isPeak && (
                <text
                  x={pt.x}
                  y={pt.y - 10}
                  textAnchor="middle"
                  fill="#E9D5FF"
                  fontSize="11"
                  fontWeight="800"
                >
                  {pt.value}
                </text>
              )}

              <rect
                x={
                  pt.x -
                  chartMetrics.plotW / Math.max(chartMetrics.points.length * 2, 2)
                }
                y={chartMetrics.padTop}
                width={
                  chartMetrics.plotW / Math.max(chartMetrics.points.length, 1)
                }
                height={chartMetrics.plotH}
                fill="transparent"
                className="cursor-pointer"
                onMouseEnter={() => setHoveredIdx(pt.index)}
                onMouseLeave={() => setHoveredIdx(null)}
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

// ============================================================================
// الصفحة الرئيسية للتقارير
// ============================================================================
export default function EmployeesPage() {
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [activeKpi, setActiveKpi] = useState<ActiveKpiKey>(null);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string | null>(
    null
  );
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [autoRefreshUi, setAutoRefreshUi] = useState<boolean>(true);
  const [isExportingPdf, setIsExportingPdf] = useState<boolean>(false);

  // إعدادات المزامنة
  const [syncIntervalMinutes, setSyncIntervalMinutes] = useState<number>(60);
  const [lastSyncStatus, setLastSyncStatus] = useState<string>("");
  const [isSyncingNow, setIsSyncingNow] = useState<boolean>(false);
  const [isSavingInterval, setIsSavingInterval] = useState<boolean>(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  // تعديل بيانات الموظف
  const [isEditingProfile, setIsEditingProfile] = useState<boolean>(false);
  const [isSavingProfile, setIsSavingProfile] = useState<boolean>(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState<boolean>(false);
  const [editForm, setEditForm] = useState({
    name: "",
    job_title: "",
    department: "",
    extension: "",
    notes: "",
  });

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const centerPdfRef = useRef<HTMLDivElement | null>(null);
  const employeesPdfRef = useRef<HTMLDivElement | null>(null);

  const {
    isPinModalOpen,
    runProtectedExport,
    handlePinVerified,
    closePinModal,
  } = useExportPinGuard();

  const refreshInterval = autoRefreshUi ? DEFAULT_REFRESH_INTERVAL : false;

  const {
    data: rawReport,
    isLoading,
    isError,
    error,
    refetch: refetchReport,
  } = useEmployeesReport(selectedDate || undefined, refreshInterval);

  const report = rawReport as EmployeesDailyReportResponse | undefined;
  const activeDate = selectedDate || report?.report_date || "";

  const {
    data: rawProfile,
    isLoading: isProfileLoading,
    refetch: refetchProfile,
  } = useEmployeeProfile(
    selectedEmployeeId,
    activeDate || undefined,
    refreshInterval
  );

  const profile = rawProfile as EmployeeProfile | undefined;

  useEffect(() => {
    if (!selectedDate && report?.report_date) {
      setSelectedDate(report.report_date);
    }
  }, [report?.report_date, selectedDate]);

  useEffect(() => {
    let mounted = true;
    async function loadSyncSettings() {
      try {
        const res = await fetch(`${API_BASE_URL}/api/employees/sync-settings`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const json = await res.json();
        if (!mounted) return;
        if (typeof json.interval_minutes === "number") {
          setSyncIntervalMinutes(json.interval_minutes);
        }
        if (json.last_status) {
          setLastSyncStatus(json.last_status);
        }
      } catch {
        // تجاهل الخطأ الصامت
      }
    }
    loadSyncSettings();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (profile) {
      setEditForm({
        name: profile.name || "",
        job_title: profile.job_title || "",
        department: profile.department || "",
        extension: profile.extension || "",
        notes: profile.notes || "",
      });
    }
  }, [profile]);

  const availableDates = report?.available_dates || [];
  const currentDateIndex = availableDates.indexOf(activeDate);

  const handlePrevDate = () => {
    if (
      currentDateIndex >= 0 &&
      currentDateIndex + 1 < availableDates.length
    ) {
      setSelectedDate(availableDates[currentDateIndex + 1]);
    }
  };

  const handleNextDate = () => {
    if (currentDateIndex > 0) {
      setSelectedDate(availableDates[currentDateIndex - 1]);
    }
  };

  const handleSaveSyncInterval = async () => {
    const safeMinutes = Math.max(
      1,
      Math.min(Number(syncIntervalMinutes) || 60, 1440)
    );
    setSyncIntervalMinutes(safeMinutes);
    setIsSavingInterval(true);
    setSyncNotice(null);
    try {
      const res = await fetch(`${API_BASE_URL}/api/employees/sync-settings`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ interval_minutes: safeMinutes }),
      });
      if (!res.ok) throw new Error("Failed");
      setSyncNotice(`تم ضبط المزامنة التلقائية كل ${safeMinutes} دقيقة.`);
    } catch {
      setSyncNotice("تعذر حفظ وقت المزامنة.");
    } finally {
      setIsSavingInterval(false);
    }
  };

  const handleManualSyncNow = async () => {
    setIsSyncingNow(true);
    setSyncNotice(null);
    try {
      const res = await fetch(`${API_BASE_URL}/api/employees/sync-now`, {
        method: "POST",
      });
      const json = await res.json();
      if (json.message) setLastSyncStatus(json.message);
      setSyncNotice(
        json.ok ? "تم تحديث البيانات من Google Sheets بنجاح." : json.message
      );
      await refetchReport();
      if (selectedEmployeeId) {
        await refetchProfile();
      }
    } catch {
      setSyncNotice("فشل الاتصال بالسيرفر أثناء المزامنة.");
    } finally {
      setIsSyncingNow(false);
    }
  };

  const handleSaveProfileEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEmployeeId) return;
    setIsSavingProfile(true);
    try {
      const res = await fetch(
        `${API_BASE_URL}/api/employees/${encodeURIComponent(selectedEmployeeId)}/profile`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(editForm),
        }
      );
      if (!res.ok) throw new Error("Failed");
      setIsEditingProfile(false);
      await Promise.all([refetchReport(), refetchProfile()]);
    } catch (err) {
      console.error(err);
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedEmployeeId) return;
    setIsUploadingAvatar(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch(
        `${API_BASE_URL}/api/employees/${encodeURIComponent(selectedEmployeeId)}/avatar`,
        {
          method: "POST",
          body: formData,
        }
      );
      if (!res.ok) throw new Error("Failed");
      await Promise.all([refetchReport(), refetchProfile()]);
    } catch (err) {
      console.error(err);
    } finally {
      setIsUploadingAvatar(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const filteredEmployees = useMemo(() => {
    const list = report?.employees || [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (emp) =>
        emp.name.toLowerCase().includes(q) ||
        (emp.extension || "").toLowerCase().includes(q) ||
        (emp.job_title || "").toLowerCase().includes(q)
    );
  }, [report?.employees, searchQuery]);

  const maxWeeklyCurveValue = useMemo(() => {
    if (!profile?.weekly_curve?.length) return 1;
    return Math.max(...profile.weekly_curve.map((p) => p.value), 1);
  }, [profile?.weekly_curve]);

  // ============================================================================
  // دوال الاستخراج (PDF & Excel) المحمية برمز التيم ليدر
  // ============================================================================
  const captureElementToPdf = async (
    element: HTMLElement | null,
    fileName: string
  ) => {
    if (!element || isExportingPdf) return;
    setIsExportingPdf(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 100));
      const dataUrl = await toPng(element, {
        pixelRatio: 2,
        backgroundColor: "#0B1437",
        cacheBust: true,
      });

      const img = new Image();
      img.src = dataUrl;
      await new Promise<void>((resolve) => {
        img.onload = () => resolve();
      });

      const pdfWidthMm = 210;
      const pdfHeightMm = (img.height * pdfWidthMm) / img.width;

      const pdf = new jsPDF({
        orientation: pdfHeightMm > pdfWidthMm ? "portrait" : "landscape",
        unit: "mm",
        format: [pdfWidthMm, pdfHeightMm],
      });

      pdf.addImage(dataUrl, "PNG", 0, 0, pdfWidthMm, pdfHeightMm);
      pdf.save(fileName);
    } catch (err) {
      console.error("PDF Export failed:", err);
    } finally {
      setIsExportingPdf(false);
    }
  };

  // 1. استخراج Excel للتقرير العام للمركز والمؤشرات (من شريط التاريخ)
  const exportCenterMetricsExcel = () => {
    if (!report) return;
    const wb = XLSX.utils.book_new();

    const summaryRows = [
      {
        التاريخ: activeDate,
        "المكالمات الموثقة": report.documented_calls,
        "نسبة التغير عن الأمس (%)": report.documented_change_percent,
        "نسبة اكتمال المكالمات (%)": report.completed_rate,
        "ساعة الذروة": report.peak_hour,
        "مكالمات ساعة الذروة": report.peak_hour_calls,
        "المكالمات بعد 5 مساءً (%)": report.after_5pm_rate,
      },
    ];
    const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
    XLSX.utils.book_append_sheet(wb, wsSummary, "ملخص المؤشرات");

    const reasonsRows = (report.call_reasons || []).map((r, i) => ({
      "#": i + 1,
      "سبب الاتصال": r.reason,
      "عدد المكالمات": r.count,
      "النسبة (%)": r.percentage,
    }));
    const wsReasons = XLSX.utils.json_to_sheet(
      reasonsRows.length ? reasonsRows : [{ ملاحظة: "لا توجد أسباب مسجلة" }]
    );
    XLSX.utils.book_append_sheet(wb, wsReasons, "أكثر أسباب الاتصال");

    const docTrend = report.metric_trends?.documented_calls;
    if (docTrend?.monthly_curve?.length) {
      const monthlyRows = docTrend.monthly_curve.map((pt, idx) => ({
        اليوم: `${docTrend.monthly_label}-${pt.day_label}`,
        "المكالمات الموثقة": pt.value,
        "نسبة الاكتمال (%)":
          report.metric_trends?.completed_rate?.monthly_curve?.[idx]?.value ?? 0,
        "مكالمات ساعة الذروة":
          report.metric_trends?.peak_hour?.monthly_curve?.[idx]?.value ?? 0,
        "بعد 5 مساءً (%)":
          report.metric_trends?.after_5pm_rate?.monthly_curve?.[idx]?.value ?? 0,
      }));
      const wsMonthly = XLSX.utils.json_to_sheet(monthlyRows);
      XLSX.utils.book_append_sheet(wb, wsMonthly, "الأداء الشهري");
    }

    XLSX.writeFile(wb, `Center_Metrics_Report_${activeDate}.xlsx`);
  };

  // 2. استخراج Excel شامل لجميع الموظفين دفعة واحدة (من أعلى جدول الموظفين)
  const exportAllEmployeesExcel = () => {
    if (!report) return;
    const wb = XLSX.utils.book_new();

    const empRows = (report.employees || []).map((emp, idx) => {
      const total = emp.total_calls ?? 0;
      const completed = Math.max(total - emp.incomplete_calls, 0);
      const rate =
        total > 0 ? Math.round((completed / total) * 1000) / 10 : 100;
      return {
        الترتيب: idx + 1,
        "اسم الموظف": emp.name,
        "المسمى الوظيفي": emp.job_title || "Support Specialist",
        التحويلة: emp.extension || "-",
        "مكالمات اليوم": total,
        "غير مكتملة": emp.incomplete_calls,
        "نسبة الاكتمال (%)": rate,
      };
    });

    const wsEmployees = XLSX.utils.json_to_sheet(empRows);
    XLSX.utils.book_append_sheet(wb, wsEmployees, "تقرير الموظفين");

    if (report.other_channel_employees?.length) {
      const waRows = report.other_channel_employees.map((wa, idx) => ({
        "#": idx + 1,
        الموظف: wa.name,
        "عدد التذاكر": wa.total_calls ?? 0,
      }));
      const wsWa = XLSX.utils.json_to_sheet(waRows);
      XLSX.utils.book_append_sheet(wb, wsWa, "قناة الواتساب");
    }

    XLSX.writeFile(wb, `All_Employees_Report_${activeDate}.xlsx`);
  };

  const toggleKpiCard = (key: Exclude<ActiveKpiKey, null>) => {
    setActiveKpi((prev) => (prev === key ? null : key));
  };

  const activeMetricTrend: MetricTrendSeries | undefined =
    activeKpi && activeKpi !== "call_reasons"
      ? report?.metric_trends?.[activeKpi]
      : undefined;

  const weeklyBarData = useMemo(() => {
    if (!activeMetricTrend) return [];
    return activeMetricTrend.weekly_curve.map((pt) => ({
      name: pt.day_label,
      value: pt.value,
      display_value: pt.display_value,
    }));
  }, [activeMetricTrend]);

  const weeklyBarColors = useMemo(() => {
    if (!activeMetricTrend) return [];
    const maxVal = Math.max(
      ...activeMetricTrend.weekly_curve.map((d) => d.value),
      0
    );
    return activeMetricTrend.weekly_curve.map((pt) =>
      pt.value === maxVal && maxVal > 0 ? "#8B5CF6" : "#3B82F6"
    );
  }, [activeMetricTrend]);

  if (isLoading && !report) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3">
          <RefreshCw className="w-8 h-8 text-indigo-400 animate-spin" />
          <p className="text-sm text-slate-400">
            جاري تحميل تقارير الأداء...
          </p>
        </div>
      </div>
    );
  }

  if (isError && !report) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-slate-900 border border-rose-500/30 rounded-2xl p-6 text-center space-y-4">
          <AlertCircle className="w-10 h-10 text-rose-400 mx-auto" />
          <h2 className="text-lg font-semibold text-white">
            تعذر تحميل التقارير
          </h2>
          <p className="text-sm text-slate-400">
            {error instanceof Error ? error.message : "Failed to fetch"}
          </p>
          <button
            onClick={() => refetchReport()}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium transition cursor-pointer"
          >
            إعادة المحاولة
          </button>
        </div>
      </div>
    );
  }

  return (
      <div dir="rtl" className="space-y-5 text-slate-100">
      {/* 1. صف الكروت الخمسة التفاعلية في الأعلى */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        {/* كرت 1: المكالمات الموثقة */}
        <button
          type="button"
          onClick={() => toggleKpiCard("documented_calls")}
          className={`text-right rounded-2xl p-4 transition-all cursor-pointer border ${
            activeKpi === "documented_calls"
              ? "bg-[#131D45] border-blue-500 ring-2 ring-blue-500/40 shadow-lg shadow-blue-500/20"
              : "bg-slate-900/95 border-slate-800 hover:border-blue-400/50"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">
              المكالمات الموثقة ({activeDate})
            </span>
            <PhoneCall className="w-5 h-5 text-indigo-400 shrink-0" />
          </div>
          <div className="mt-3 flex items-baseline gap-2.5">
            <span className="text-3xl font-extrabold text-white tabular-nums">
              {report?.documented_calls ?? 0}
            </span>
            {typeof report?.documented_change_percent === "number" && (
              <span
                className={`inline-flex items-center gap-0.5 text-xs font-bold ${
                  report.documented_change_percent >= 0
                    ? "text-emerald-400"
                    : "text-rose-400"
                }`}
              >
                {report.documented_change_percent >= 0 ? (
                  <TrendingUp className="w-3.5 h-3.5" />
                ) : (
                  <TrendingDown className="w-3.5 h-3.5" />
                )}
                {Math.abs(report.documented_change_percent)}%
              </span>
            )}
          </div>
        </button>

        {/* كرت 2: نسبة اكتمال المكالمات */}
        <button
          type="button"
          onClick={() => toggleKpiCard("completed_rate")}
          className={`text-right rounded-2xl p-4 transition-all cursor-pointer border ${
            activeKpi === "completed_rate"
              ? "bg-[#131D45] border-blue-500 ring-2 ring-blue-500/40 shadow-lg shadow-blue-500/20"
              : "bg-slate-900/95 border-slate-800 hover:border-blue-400/50"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">
              نسبة اكتمال المكالمات
            </span>
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          </div>
          <div className="mt-3">
            <span className="text-3xl font-extrabold text-white tabular-nums">
              {report?.completed_rate ?? 100}%
            </span>
          </div>
        </button>

        {/* كرت 3: ساعة الذروة */}
        <button
          type="button"
          onClick={() => toggleKpiCard("peak_hour")}
          className={`text-right rounded-2xl p-4 transition-all cursor-pointer border ${
            activeKpi === "peak_hour"
              ? "bg-[#131D45] border-blue-500 ring-2 ring-blue-500/40 shadow-lg shadow-blue-500/20"
              : "bg-slate-900/95 border-slate-800 hover:border-blue-400/50"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">
              ساعة الذروة
            </span>
            <Clock className="w-5 h-5 text-amber-400 shrink-0" />
          </div>
          <div className="mt-3 flex items-baseline gap-2" dir="ltr">
            <span className="text-2xl font-extrabold text-white">
              {report?.peak_hour || "11:00 AM"}
            </span>
            <span className="text-xs text-slate-400" dir="rtl">
              ({report?.peak_hour_calls ?? 0} مكالمة)
            </span>
          </div>
        </button>

        {/* كرت 4: المكالمات بعد 5 مساءً */}
        <button
          type="button"
          onClick={() => toggleKpiCard("after_5pm_rate")}
          className={`text-right rounded-2xl p-4 transition-all cursor-pointer border ${
            activeKpi === "after_5pm_rate"
              ? "bg-[#131D45] border-blue-500 ring-2 ring-blue-500/40 shadow-lg shadow-blue-500/20"
              : "bg-slate-900/95 border-slate-800 hover:border-blue-400/50"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">
              المكالمات بعد 5 مساءً
            </span>
            <BarChart3 className="w-5 h-5 text-purple-400 shrink-0" />
          </div>
          <div className="mt-3">
            <span className="text-3xl font-extrabold text-white tabular-nums">
              {report?.after_5pm_rate ?? 0}%
            </span>
          </div>
        </button>

        {/* كرت 5: أكثر أسباب الاتصال */}
        <button
          type="button"
          onClick={() => toggleKpiCard("call_reasons")}
          className={`text-right rounded-2xl p-4 transition-all cursor-pointer border ${
            activeKpi === "call_reasons"
              ? "bg-[#131D45] border-blue-500 ring-2 ring-blue-500/40 shadow-lg shadow-blue-500/20"
              : "bg-slate-900/95 border-slate-800 hover:border-blue-400/50"
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-white">
              أكثر أسباب الاتصال ({activeDate})
            </span>
            <ListChecks className="w-4 h-4 text-indigo-400 shrink-0" />
          </div>
          {report?.call_reasons && report.call_reasons.length > 0 ? (
            <div className="space-y-1.5">
              {report.call_reasons.slice(0, 2).map((item, idx) => (
                <div key={idx} className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] gap-1">
                    <span className="text-slate-300 truncate">
                      {item.reason}
                    </span>
                    <span className="text-slate-400 shrink-0 tabular-nums">
                      {item.count} ({item.percentage}%)
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-950 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-indigo-500 rounded-full"
                      style={{
                        width: `${Math.min(Math.max(item.percentage, 8), 100)}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-[11px] text-slate-500 mt-3">
              لا توجد أسباب مسجلة لهذا اليوم
            </p>
          )}
        </button>
      </div>

      {/* 2. شريط التحكم بالتاريخ والمزامنة + أزرار استخراج تقرير المؤشرات العامة */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        {/* أزرار استخراج تقرير المركز والمؤشرات العامة */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              runProtectedExport(() =>
                captureElementToPdf(
                  centerPdfRef.current,
                  `Center_Metrics_Report_${activeDate}.pdf`
                )
              )
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer transition-colors shadow-sm"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>Export PDF</span>
          </button>

          <button
            type="button"
            onClick={() => runProtectedExport(exportCenterMetricsExcel)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold cursor-pointer transition-colors shadow-sm"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Export Excel</span>
          </button>
        </div>

        {/* أدوات التاريخ والمزامنة في المنتصف */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* اختيار التاريخ */}
          <div className="flex items-center bg-slate-950 border border-slate-800 rounded-xl p-1">
            <button
              type="button"
              onClick={handleNextDate}
              disabled={currentDateIndex <= 0}
              title="اليوم التالي"
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 disabled:opacity-30 transition cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-2 px-2">
              <Calendar className="w-4 h-4 text-indigo-400" />
              {availableDates.length > 0 && (
                <select
                  value={activeDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="bg-transparent text-xs font-bold text-white focus:outline-none cursor-pointer"
                >
                  {!availableDates.includes(activeDate) && activeDate && (
                    <option value={activeDate} className="bg-slate-900">
                      {activeDate}
                    </option>
                  )}
                  {availableDates.map((d) => (
                    <option key={d} value={d} className="bg-slate-900">
                      {d}
                    </option>
                  ))}
                </select>
              )}

              <input
                type="date"
                value={activeDate}
                onChange={(e) => {
                  if (e.target.value) setSelectedDate(e.target.value);
                }}
                className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <button
              type="button"
              onClick={handlePrevDate}
              disabled={
                currentDateIndex < 0 ||
                currentDateIndex + 1 >= availableDates.length
              }
              title="اليوم السابق"
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 disabled:opacity-30 transition cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>

          {/* ضبط مدة المزامنة */}
          <div className="flex items-center gap-1.5 bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5">
            <Settings className="w-4 h-4 text-slate-400" />
            <span className="text-xs text-slate-400">مزامنة كل</span>
            <input
              type="number"
              min={1}
              max={1440}
              value={syncIntervalMinutes}
              onChange={(e) => setSyncIntervalMinutes(Number(e.target.value))}
              className="w-12 bg-slate-900 border border-slate-700 rounded-lg px-1.5 py-0.5 text-xs text-center text-white focus:outline-none focus:border-indigo-500"
            />
            <span className="text-xs text-slate-400">د</span>
            <button
              type="button"
              onClick={handleSaveSyncInterval}
              disabled={isSavingInterval}
              className="mr-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-indigo-300 font-bold transition cursor-pointer"
            >
              {isSavingInterval ? "..." : "حفظ"}
            </button>
          </div>
        </div>

        {/* مزامنة فورية + Live */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleManualSyncNow}
            disabled={isSyncingNow}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-bold transition cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isSyncingNow ? "animate-spin" : ""}`}
            />
            <span>{isSyncingNow ? "جاري السحب..." : "مزامنة الآن"}</span>
          </button>

          <button
            type="button"
            onClick={() => setAutoRefreshUi((prev) => !prev)}
            className={`px-3 py-2 rounded-xl border text-xs font-bold transition cursor-pointer ${
              autoRefreshUi
                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                : "bg-slate-950 border-slate-800 text-slate-400"
            }`}
          >
            {autoRefreshUi ? "Live: ON" : "Live: OFF"}
          </button>
        </div>
      </div>

      {syncNotice && (
        <div className="bg-indigo-500/10 border border-indigo-500/30 text-indigo-200 text-xs px-4 py-2.5 rounded-xl flex items-center justify-between">
          <span>{syncNotice}</span>
          <button
            type="button"
            onClick={() => setSyncNotice(null)}
            className="text-indigo-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 3. المنطقة السفلية المتغيرة حسب الكرت المختار */}
      {activeKpi === null ? (
        /* الحالة الافتراضية: جدول ترتيب الموظفين + أزرار تصدير كل الموظفين */
        <div
          ref={employeesPdfRef}
          className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-5"
        >
          {/* عنوان الجدول مع خط أبيض تحته في المنتصف */}
          <div className="flex justify-center">
            <div className="px-6 py-2 border-b-2 border-white">
              <h2 className="text-lg md:text-xl font-extrabold text-white tracking-tight">
                ترتيب الموظفين — {activeDate}
              </h2>
            </div>
          </div>

          {/* شريط أزرار الاستخراج الشامل للموظفين + البحث */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() =>
                  runProtectedExport(() =>
                    captureElementToPdf(
                      employeesPdfRef.current,
                      `All_Employees_Report_${activeDate}.pdf`
                    )
                  )
                }
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold cursor-pointer transition-colors shadow-sm"
              >
                <FileDown className="w-4 h-4" />
                <span>Export PDF</span>
              </button>

              <button
                type="button"
                onClick={() => runProtectedExport(exportAllEmployeesExcel)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-extrabold cursor-pointer transition-colors shadow-sm"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Export Excel</span>
              </button>
            </div>

            {!isExportingPdf && (
              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="...بحث بالاسم أو التحويلة"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-4 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
                />
              </div>
            )}
          </div>

          {/* جدول الموظفين */}
          <div className="overflow-x-auto" dir="ltr">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-xs font-bold text-slate-400">
                  <th className="py-3.5 px-4">#</th>
                  <th className="py-3.5 px-4">الموظف</th>
                  <th className="py-3.5 px-4">التحويلة</th>
                  <th className="py-3.5 px-4 text-right">مكالمات اليوم</th>
                  <th className="py-3.5 px-4 text-right">غير مكتملة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 text-sm">
                {filteredEmployees.map((emp, index) => {
                  const avatar = resolveAvatarUrl(emp.avatar_url);
                  const calls = emp.total_calls ?? 0;
                  return (
                    <tr
                      key={emp.id}
                      onClick={() => {
                        setIsEditingProfile(false);
                        setSelectedEmployeeId(emp.id);
                      }}
                      className="hover:bg-slate-800/60 cursor-pointer transition"
                    >
                      <td className="py-3.5 px-4 font-bold text-slate-400">
                        {index < 3 && calls > 0 ? (
                          <span
                            className={`inline-flex items-center justify-center w-7 h-7 rounded-full text-xs font-extrabold ${
                              index === 0
                                ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                                : index === 1
                                ? "bg-slate-400/20 text-slate-200 border border-slate-400/40"
                                : "bg-orange-500/20 text-orange-300 border border-orange-500/40"
                            }`}
                          >
                            {index + 1}
                          </span>
                        ) : (
                          <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-slate-800/80 text-xs">
                            {index + 1}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          {avatar ? (
                            <img
                              src={avatar}
                              alt={emp.name}
                              className="w-10 h-10 rounded-full object-cover border border-slate-700"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-full bg-indigo-600/20 border border-indigo-500/30 text-indigo-300 flex items-center justify-center text-xs font-bold">
                              {getInitials(emp.name)}
                            </div>
                          )}
                          <div>
                            <div className="font-bold text-white">
                              {emp.name}
                            </div>
                            <div className="text-xs text-slate-400">
                              {emp.job_title || "Support Specialist"}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs font-semibold text-slate-300 tabular-nums">
                        {emp.extension || "-"}
                      </td>
                      <td className="py-3.5 px-4 text-right font-extrabold text-base text-white tabular-nums">
                        {calls}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <span
                          className={`inline-flex items-center justify-center min-w-8 px-2.5 py-0.5 rounded-full text-xs font-bold tabular-nums ${
                            emp.incomplete_calls > 0
                              ? "bg-rose-500/15 text-rose-300"
                              : "bg-slate-800 text-slate-400"
                          }`}
                        >
                          {emp.incomplete_calls}
                        </span>
                      </td>
                    </tr>
                  );
                })}
                {filteredEmployees.length === 0 && (
                  <tr>
                    <td
                      colSpan={5}
                      className="py-10 text-center text-xs text-slate-500"
                    >
                      لا توجد بيانات مطابقة لهذا التاريخ أو البحث.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* قناة الواتساب أسفل الجدول إن وجدت */}
          {report?.other_channel_employees &&
            report.other_channel_employees.length > 0 && (
              <div className="pt-4 border-t border-slate-800 space-y-3">
                <div className="flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-emerald-400" />
                  <h3 className="text-sm font-bold text-white">
                    نشاط قناة الواتساب
                  </h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {report.other_channel_employees.map((wa) => (
                    <div
                      key={wa.id}
                      onClick={() => {
                        setIsEditingProfile(false);
                        setSelectedEmployeeId(wa.id);
                      }}
                      className="bg-slate-950 border border-slate-800 hover:border-emerald-500/40 rounded-xl px-4 py-2.5 flex items-center justify-between text-xs cursor-pointer transition"
                    >
                      <span className="font-bold text-slate-200">
                        {wa.name}
                      </span>
                      <span className="font-extrabold text-emerald-400 tabular-nums">
                        {wa.total_calls ?? 0} تذكرة
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
        </div>
      ) : activeKpi === "call_reasons" ? (
        /* الحالة الثانية: عند الضغط على كرت (أكثر أسباب الاتصال) */
        <div
          ref={centerPdfRef}
          className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-800">
            <h2 className="text-xl font-extrabold text-white">
              أكثر أسباب الاتصال ({activeDate})
            </h2>

            {!isExportingPdf && (
              <button
                type="button"
                onClick={() => setActiveKpi(null)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-extrabold cursor-pointer transition-colors"
              >
                <ArrowRight className="w-4 h-4" />
                <span>العودة لترتيب الموظفين</span>
              </button>
            )}
          </div>

          {report?.call_reasons && report.call_reasons.length > 0 ? (
            <div className="space-y-4">
              {report.call_reasons.map((item, idx) => (
                <div key={idx} className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-slate-100 font-bold">
                      {item.reason}
                    </span>
                    <span className="text-slate-300 font-bold tabular-nums" dir="ltr">
                      {item.count} ({item.percentage}%)
                    </span>
                  </div>
                  <div className="w-full h-3 bg-slate-950 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-indigo-500 rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.min(Math.max(item.percentage, 4), 100)}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="py-10 text-center text-sm text-slate-400">
              لا توجد أسباب اتصال مسجلة لهذا اليوم.
            </p>
          )}
        </div>
      ) : (
        /* الحالة الثالثة: عند الضغط على أي من الكروت الأربعة -> كيرفات أسبوعية وشهرية */
        <div
          ref={centerPdfRef}
          className="rounded-3xl bg-linear-to-br from-[#0B1437] via-[#0E1842] to-[#0B1437] border border-white/10 p-6 space-y-6 shadow-2xl"
        >
          {/* رأس القسم وزر العودة للجدول */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/10">
            <div>
              <h2 className="text-lg font-extrabold text-white">
                تحليل الأداء الزمني: {activeMetricTrend?.title || ""}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                التوزيع الأسبوعي والمنحنى الشهري الكامل حتى تاريخ {activeDate}
              </p>
            </div>

            {!isExportingPdf && (
              <button
                type="button"
                onClick={() => setActiveKpi(null)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-extrabold cursor-pointer transition-colors"
              >
                <ArrowRight className="w-4 h-4" />
                <span>العودة لترتيب الموظفين</span>
              </button>
            )}
          </div>

          {/* 1. Weekly Performance Bar Chart */}
          <div className="rounded-2xl bg-[#111C44] border border-white/10 p-6" dir="ltr">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-500/20 text-blue-300 flex items-center justify-center">
                  <BarChart3 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-white">
                    Weekly Performance
                  </h3>
                  <p className="text-xs text-slate-400">
                    Performance distribution across the last 7 recorded days
                  </p>
                </div>
              </div>

              <span className="px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-xs font-bold text-slate-300">
                This Week
              </span>
            </div>

            <BarChart
              data={weeklyBarData}
              colors={weeklyBarColors}
              height={250}
            />
          </div>

          {/* 2. Monthly Performance Curve */}
          <div className="rounded-2xl bg-[#111C44] border border-white/10 p-6" dir="ltr">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-500/20 text-indigo-300 flex items-center justify-center">
                  <TrendingUp className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-white">
                    Monthly Performance
                  </h3>
                  <p className="text-xs text-slate-400">
                    Daily curve across the full month ({activeMetricTrend?.monthly_label})
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {activeMetricTrend?.monthly_label && (
                  <span className="px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-xs font-bold text-slate-300">
                    {activeMetricTrend.monthly_label}
                  </span>
                )}
                <span className="px-3 py-1.5 rounded-xl bg-indigo-500/20 border border-indigo-400/30 text-xs font-extrabold text-white tabular-nums">
                  {activeMetricTrend?.unit === "%"
                    ? `Avg: ${activeMetricTrend.monthly_total}%`
                    : `Total: ${(activeMetricTrend?.monthly_total ?? 0).toLocaleString()} calls`}
                </span>
              </div>
            </div>

            <MetricMonthlyCurve
              data={activeMetricTrend?.monthly_curve || []}
              monthLabel={activeMetricTrend?.monthly_label}
              unit={activeMetricTrend?.unit}
            />
          </div>
        </div>
      )}

      {/* حاوية مخفية لتصدير PDF للتقرير العام في حال كان المستخدم واقفاً على جدول الموظفين */}
      {activeKpi === null && (
        <div className="fixed -left-[9999px] top-0 w-[960px] pointer-events-none">
          <div
            ref={centerPdfRef}
            dir="rtl"
            className="p-8 bg-[#0B1437] text-white space-y-6"
          >
            <div className="flex items-center justify-between border-b border-white/15 pb-4">
              <div>
                <h1 className="text-2xl font-extrabold">
                  تقرير أداء المركز والمؤشرات العامة
                </h1>
                <p className="text-xs text-slate-300 mt-1">
                  التاريخ: {activeDate}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-4">
              <div className="bg-slate-900 border border-slate-700 rounded-xl p-4">
                <p className="text-xs text-slate-400">المكالمات الموثقة</p>
                <p className="text-2xl font-extrabold mt-1">
                  {report?.documented_calls ?? 0}
                </p>
              </div>
              <div className="bg-slate-900 border border-slate-700 rounded-xl p-4">
                <p className="text-xs text-slate-400">نسبة الاكتمال</p>
                <p className="text-2xl font-extrabold mt-1">
                  {report?.completed_rate ?? 100}%
                </p>
              </div>
              <div className="bg-slate-900 border border-slate-700 rounded-xl p-4">
                <p className="text-xs text-slate-400">ساعة الذروة</p>
                <p className="text-xl font-extrabold mt-1">
                  {report?.peak_hour || "11:00 AM"} ({report?.peak_hour_calls ?? 0})
                </p>
              </div>
              <div className="bg-slate-900 border border-slate-700 rounded-xl p-4">
                <p className="text-xs text-slate-400">بعد 5 مساءً</p>
                <p className="text-2xl font-extrabold mt-1">
                  {report?.after_5pm_rate ?? 0}%
                </p>
              </div>
            </div>

            <div className="bg-slate-900 border border-slate-700 rounded-xl p-5 space-y-3">
              <h3 className="text-base font-extrabold">
                أكثر أسباب الاتصال ({activeDate})
              </h3>
              {(report?.call_reasons || []).map((item, idx) => (
                <div key={idx} className="flex justify-between text-xs border-b border-slate-800 pb-2">
                  <span>{item.reason}</span>
                  <span className="font-bold">
                    {item.count} ({item.percentage}%)
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* نافذة تفاصيل الموظف المنفرد */}
      {selectedEmployeeId && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-6 shadow-2xl">
            {isProfileLoading && !profile ? (
              <div className="py-12 flex flex-col items-center gap-3">
                <RefreshCw className="w-7 h-7 text-indigo-400 animate-spin" />
                <p className="text-xs text-slate-400">
                  جاري تحميل ملف الموظف ليوم {activeDate}...
                </p>
              </div>
            ) : profile ? (
              <>
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="relative">
                      {resolveAvatarUrl(profile.avatar_url) ? (
                        <img
                          src={resolveAvatarUrl(profile.avatar_url)!}
                          alt={profile.name}
                          className="w-16 h-16 rounded-2xl object-cover border border-slate-700"
                        />
                      ) : (
                        <div className="w-16 h-16 rounded-2xl bg-indigo-600/20 border border-indigo-500/30 text-indigo-300 flex items-center justify-center text-lg font-bold">
                          {getInitials(profile.name)}
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={isUploadingAvatar}
                        title="تغيير الصورة"
                        className="absolute -bottom-1.5 -right-1.5 p-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white shadow cursor-pointer"
                      >
                        <Camera className="w-3.5 h-3.5" />
                      </button>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleAvatarChange}
                        className="hidden"
                      />
                    </div>

                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-lg font-bold text-white">
                          {profile.name}
                        </h3>
                        <span className="px-2 py-0.5 rounded-md bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 text-[11px] font-medium">
                          {activeDate}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {profile.job_title} • {profile.department}{" "}
                        {profile.extension ? `• Ext: ${profile.extension}` : ""}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
{/* زر تعديل بيانات الموظف (معطل مؤقتاً)
<button
  type="button"
  onClick={() => setIsEditingProfile((prev) => !prev)}
  className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 font-medium transition cursor-pointer"
>
  {isEditingProfile ? "إلغاء التعديل" : "تعديل البيانات"}
</button>
*/}
                    <button
                      type="button"
                      onClick={() => setSelectedEmployeeId(null)}
                      className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white cursor-pointer"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                </div>

                {isEditingProfile ? (
                  <form
                    onSubmit={handleSaveProfileEdit}
                    className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs text-slate-400 mb-1">
                          الاسم
                        </label>
                        <input
                          type="text"
                          value={editForm.name}
                          onChange={(e) =>
                            setEditForm({ ...editForm, name: e.target.value })
                          }
                          className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white"
                          required
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-slate-400 mb-1">
                          المسمى الوظيفي
                        </label>
                        <input
                          type="text"
                          value={editForm.job_title}
                          onChange={(e) =>
                            setEditForm({
                              ...editForm,
                              job_title: e.target.value,
                            })
                          }
                          className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-slate-400 mb-1">
                          القسم
                        </label>
                        <input
                          type="text"
                          value={editForm.department}
                          onChange={(e) =>
                            setEditForm({
                              ...editForm,
                              department: e.target.value,
                            })
                          }
                          className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-slate-400 mb-1">
                          رقم التحويلة
                        </label>
                        <input
                          type="text"
                          value={editForm.extension}
                          onChange={(e) =>
                            setEditForm({
                              ...editForm,
                              extension: e.target.value,
                            })
                          }
                          className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">
                        ملاحظات
                      </label>
                      <textarea
                        rows={2}
                        value={editForm.notes}
                        onChange={(e) =>
                          setEditForm({ ...editForm, notes: e.target.value })
                        }
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white"
                      />
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={isSavingProfile}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer"
                      >
                        <Save className="w-3.5 h-3.5" />
                        {isSavingProfile ? "جاري الحفظ..." : "حفظ التعديلات"}
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5">
                        <span className="text-[11px] text-slate-400">
                          مكالمات اليوم ({activeDate})
                        </span>
                        <div className="text-2xl font-bold text-white mt-1">
                          {profile.today_calls}
                        </div>
                        <span className="text-[11px] text-slate-500">
                          الأمس: {profile.yesterday_calls}
                        </span>
                      </div>

                      <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5">
                        <span className="text-[11px] text-slate-400">
                          مجموع الأسبوع (7 أيام)
                        </span>
                        <div className="text-2xl font-bold text-indigo-400 mt-1">
                          {profile.weekly_total_calls}
                        </div>
                        <span className="text-[11px] text-slate-500">
                          مكالمة موثقة
                        </span>
                      </div>

                      <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5">
                        <span className="text-[11px] text-slate-400">
                          الترتيب في هذا اليوم
                        </span>
                        <div className="text-2xl font-bold text-amber-400 mt-1 flex items-center gap-1.5">
                          <Award className="w-5 h-5" />
                          {profile.current_rank ? `#${profile.current_rank}` : "-"}
                        </div>
                        <span className="text-[11px] text-slate-500">
                          Top 3: {profile.top_3_count} أيام
                        </span>
                      </div>

                      <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5">
                        <span className="text-[11px] text-slate-400">
                          غير مكتملة
                        </span>
                        <div className="text-2xl font-bold text-rose-400 mt-1 flex items-center gap-1.5">
                          <PhoneMissed className="w-5 h-5" />
                          {profile.today_incomplete}
                        </div>
                        <span className="text-[11px] text-slate-500">
                          في يوم {activeDate}
                        </span>
                      </div>
                    </div>

                    <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-white">
                          أداء آخر 7 أيام (حتى {activeDate})
                        </span>
                        <span className="text-[11px] text-slate-400">
                          المجموع: {profile.weekly_total_calls}
                        </span>
                      </div>

                      <div className="grid grid-cols-7 gap-2 items-end h-32 pt-4" dir="ltr">
                        {profile.weekly_curve.map((pt, i) => {
                          const heightPct = Math.max(
                            Math.round((pt.value / maxWeeklyCurveValue) * 100),
                            8
                          );
                          return (
                            <div
                              key={i}
                              className="flex flex-col items-center gap-1.5 h-full justify-end"
                            >
                              <span className="text-[10px] font-semibold text-slate-300">
                                {pt.value}
                              </span>
                              <div className="w-full bg-slate-900 rounded-t-md h-20 flex items-end overflow-hidden">
                                <div
                                  className="w-full bg-indigo-500 rounded-t-md transition-all duration-300"
                                  style={{ height: `${heightPct}%` }}
                                />
                              </div>
                              <span className="text-[10px] text-slate-400">
                                {pt.day_label}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </>
                )}
              </>
            ) : null}
          </div>
        </div>
      )}

      {/* نافذة إدخال الرمز السري للتيم ليدر */}
      <ExportPinModal
        isOpen={isPinModalOpen}
        onClose={closePinModal}
        onVerified={handlePinVerified}
      />

      {/* مؤشر تحميل أثناء توليد ملف PDF */}
      {isExportingPdf && (
        <div className="fixed bottom-5 left-5 z-50 flex items-center gap-2.5 rounded-2xl bg-[#0B1437] border border-emerald-400/40 px-4 py-3 text-xs font-bold text-white shadow-2xl">
          <Loader2 className="w-4 h-4 text-emerald-400 animate-spin" />
          <span>جاري تجهيز ملف PDF...</span>
        </div>
      )}
    </div>
  );
}