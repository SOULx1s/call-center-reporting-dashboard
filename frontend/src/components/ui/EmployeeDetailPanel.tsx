"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import ExportPinModal, { useExportPinGuard } from "@/components/ui/ExportPinModal";
import gsap from "gsap";
import { toPng } from "html-to-image";
import { jsPDF } from "jspdf";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  PhoneCall,
  CheckCircle2,
  Trophy,
  BarChart3,
  TrendingUp,
  Camera,
  UserCog,
  ArrowLeft,
  Save,
  FileDown,
  Loader2,
} from "lucide-react";
import { EmployeeProfileResponse, WeeklyCurvePoint } from "@/types/report";
import {
  getFullAvatarUrl,
  updateEmployeeProfile,
  uploadEmployeeAvatar,
} from "@/lib/api";
import BarChart from "@/components/charts/BarChart";

interface EmployeeDetailPanelProps {
  profile?: EmployeeProfileResponse;
  isLoading: boolean;
  onBackToTeam: () => void;
}

// ============================================================================
// مكوّن منحنى الأداء الشهري (Monthly Performance Curve)
// ============================================================================
function MonthlyPerformanceCurve({
  data,
  monthLabel,
}: {
  data: WeeklyCurvePoint[];
  monthLabel?: string;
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

    // توليد مسار منحنى ناعم (Smooth Cubic Bezier)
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
      padBottom,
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
        No monthly records available for this period yet.
      </div>
    );
  }

  const activePoint =
    hoveredIdx !== null ? chartMetrics.points[hoveredIdx] : null;

  return (
    <div className="relative w-full select-none">
      {/* Tooltip عند تمرير الماوس على أي يوم في الشهر */}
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
            {monthLabel ? `${monthLabel}-${activePoint.day_label}` : `Day ${activePoint.day_label}`}
          </p>
          <p className="text-xs font-extrabold text-white">
            {activePoint.value} calls
            {activePoint.rank ? (
              <span className="ml-1.5 text-amber-300">
                (Rank #{activePoint.rank})
              </span>
            ) : null}
          </p>
        </div>
      )}

      <svg
        viewBox={`0 0 ${chartMetrics.svgW} ${chartMetrics.svgH}`}
        className="w-full h-62.5 overflow-visible"
      >
        <defs>
          <linearGradient id="monthlyCurveStroke" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#3B82F6" />
            <stop offset="55%" stopColor="#6366F1" />
            <stop offset="100%" stopColor="#A855F7" />
          </linearGradient>
          <linearGradient id="monthlyCurveFill" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#6366F1" stopOpacity="0.38" />
            <stop offset="75%" stopColor="#3B82F6" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#0B1437" stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {/* خطوط الشبكة الأفقية وأرقام المحور الصادي */}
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

        {/* المساحة المظللة تحت المنحنى */}
        {chartMetrics.areaPath && (
          <path d={chartMetrics.areaPath} fill="url(#monthlyCurveFill)" />
        )}

        {/* خط المنحنى الرئيسي */}
        {chartMetrics.linePath && (
          <path
            d={chartMetrics.linePath}
            fill="none"
            stroke="url(#monthlyCurveStroke)"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {/* خط التتبع العمودي عند الوقوف بالماوس */}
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

        {/* نقاط الأيام وأرقامها أسفل المحور */}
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

              {/* نقطة البيانات */}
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

              {/* تسمية رقمية فوق أعلى يوم في الشهر */}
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

              {/* منطقة تفاعل غير مرئية لتسهيل تمرير الماوس */}
              <rect
                x={pt.x - chartMetrics.plotW / Math.max(chartMetrics.points.length * 2, 2)}
                y={chartMetrics.padTop}
                width={chartMetrics.plotW / Math.max(chartMetrics.points.length, 1)}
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
// المكوّن الرئيسي لبطاقة وتفاصيل الموظف
// ============================================================================
export default function EmployeeDetailPanel({
  profile,
  isLoading,
  onBackToTeam,
}: EmployeeDetailPanelProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const exportCardRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();
  const { isPinModalOpen, runProtectedExport, handlePinVerified, closePinModal } =
  useExportPinGuard();

  const [isEditing, setIsEditing] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [name, setName] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [department, setDepartment] = useState("");
  const [extension, setExtension] = useState("");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (!profile) return;
    setName(profile.name);
    setJobTitle(profile.job_title);
    setDepartment(profile.department);
    setExtension(profile.extension);
    setNotes(profile.notes);
    setIsEditing(false);
  }, [profile?.id]);

  useEffect(() => {
    if (!containerRef.current || isLoading || !profile) return;
    gsap.fromTo(
      containerRef.current,
      { opacity: 0, y: 16 },
      { opacity: 1, y: 0, duration: 0.45, ease: "power3.out" }
    );
  }, [profile?.id, isLoading]);

  const avatarMutation = useMutation({
    mutationFn: (file: File) => uploadEmployeeAvatar(profile!.id, file),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["employee-profile", profile?.id] });
      queryClient.invalidateQueries({ queryKey: ["employees-report"] });
    },
  });

  const infoMutation = useMutation({
    mutationFn: () =>
      updateEmployeeProfile(profile!.id, {
        name,
        job_title: jobTitle,
        department,
        extension,
        notes,
      }),
    onSuccess: () => {
      setIsEditing(false);
      queryClient.invalidateQueries({ queryKey: ["employee-profile", profile?.id] });
      queryClient.invalidateQueries({ queryKey: ["employees-report"] });
    },
  });

  // دالة تصدير بطاقة الموظف الكاملة مع الكيرفات وصورته كملف PDF
  const handleExportPdf = async () => {
    if (!exportCardRef.current || !profile || isExporting) return;

    setIsExporting(true);
    setIsEditing(false);

    const swappedImages: Array<{ img: HTMLImageElement; originalSrc: string }> = [];

    try {
      // تحويل صورة الموظف مؤقتاً إلى Base64 لضمان ظهورها داخل الـ PDF بدون قيود CORS
      const images = Array.from(exportCardRef.current.querySelectorAll("img"));
      for (const img of images) {
        if (img.src && !img.src.startsWith("data:")) {
          try {
            const res = await fetch(img.src);
            const blob = await res.blob();
            const dataUrl = await new Promise<string>((resolve) => {
              const reader = new FileReader();
              reader.onloadend = () => resolve(reader.result as string);
              reader.readAsDataURL(blob);
            });
            swappedImages.push({ img, originalSrc: img.src });
            img.src = dataUrl;
          } catch {
            // في حال تعذر التحويل تبقى الصورة كما هي
          }
        }
      }

      // انتظار إعادة الرسم لإخفاء الأزرار التفاعلية قبل الالتقاط
      await new Promise((resolve) => setTimeout(resolve, 120));

      const dataUrl = await toPng(exportCardRef.current, {
        pixelRatio: 2,
        backgroundColor: "#0B1437",
        cacheBust: true,
      });

      const imgObj = new Image();
      imgObj.src = dataUrl;
      await new Promise<void>((resolve) => {
        imgObj.onload = () => resolve();
      });

      const pdfWidthMm = 210; // عرض A4 بالمليمتر
      const pdfHeightMm = (imgObj.height * pdfWidthMm) / imgObj.width;

      const pdf = new jsPDF({
        orientation: pdfHeightMm > pdfWidthMm ? "portrait" : "landscape",
        unit: "mm",
        format: [pdfWidthMm, pdfHeightMm],
      });

      pdf.addImage(dataUrl, "PNG", 0, 0, pdfWidthMm, pdfHeightMm);

      const safeName = profile.name.trim().replace(/\s+/g, "_");
      const dateTag = profile.monthly_label || new Date().toISOString().slice(0, 10);
      pdf.save(`${safeName}_Report_${dateTag}.pdf`);
    } catch (err) {
      console.error("Failed to export employee PDF:", err);
    } finally {
      for (const item of swappedImages) {
        item.img.src = item.originalSrc;
      }
      setIsExporting(false);
    }
  };

  if (isLoading || !profile) {
    return (
      <div className="py-16 flex flex-col items-center justify-center text-slate-300 gap-3">
        <div className="w-9 h-9 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
        <p className="text-sm font-semibold">Loading employee profile and performance...</p>
      </div>
    );
  }

  const avatarSrc = getFullAvatarUrl(profile.avatar_url);

  // 1. بيانات مخطط الأعمدة الأسبوعي (Weekly Bars)
  const maxWeeklyVal = Math.max(...profile.weekly_curve.map((d) => d.value), 0);
  const weeklyBarData = profile.weekly_curve.map((pt) => ({
    name: pt.day_label,
    value: pt.value,
    display_value: pt.display_value,
  }));
  const weeklyBarColors = profile.weekly_curve.map((pt) =>
    pt.value === maxWeeklyVal && maxWeeklyVal > 0 ? "#8B5CF6" : "#3B82F6"
  );

  // 2. بيانات منحنى الأداء الشهري (Monthly Curve)
  const monthlyCurveData = profile.monthly_curve ?? [];
  const monthlyTotalCalls =
    typeof profile.monthly_total_calls === "number"
      ? profile.monthly_total_calls
      : monthlyCurveData.reduce((acc, item) => acc + item.value, 0);

  const bestMonthDay = monthlyCurveData.reduce<WeeklyCurvePoint | null>(
    (best, cur) => (!best || cur.value > best.value ? cur : best),
    null
  );

  return (
    <div ref={containerRef}>
      {/* المنطقة الملتقطة عند تصدير ملف PDF */}
      <div
        ref={exportCardRef}
        className={`space-y-6 ${isExporting ? "p-6 rounded-3xl bg-[#0B1437]" : ""}`}
      >
        {/* Top Profile Header & Actions */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-white/10">
          <div className="flex items-center gap-4">
            <div className="relative group">
              <div className="w-16 h-16 rounded-2xl overflow-hidden bg-linear-to-br from-blue-600 to-indigo-700 border-2 border-blue-400/50 flex items-center justify-center text-xl font-extrabold text-white shadow-lg">
                {avatarSrc ? (
                  <img
                    src={avatarSrc}
                    alt={profile.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  profile.name.slice(0, 2).toUpperCase()
                )}
              </div>

              {!isExporting && (
                <>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    title="Upload Photo"
                    className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-full bg-blue-500 hover:bg-blue-400 text-white flex items-center justify-center shadow-md cursor-pointer transition-colors"
                  >
                    <Camera className="w-3.5 h-3.5" />
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) avatarMutation.mutate(file);
                    }}
                  />
                </>
              )}
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-extrabold text-white">{profile.name}</h2>
                {profile.extension && (
                  <span className="px-2.5 py-0.5 rounded-lg bg-blue-500/20 text-blue-300 text-xs font-bold">
                    #{profile.extension}
                  </span>
                )}
                {profile.current_rank && (
                  <span className="px-2.5 py-0.5 rounded-lg bg-amber-500/20 text-amber-300 text-xs font-bold">
                    Rank #{profile.current_rank} Today
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 mt-1">
                {profile.job_title} • {profile.department}
                {profile.notes ? ` — ${profile.notes}` : ""}
              </p>
            </div>
          </div>

          {/* أزرار التحكم (تُخفى تلقائياً أثناء تصدير الـ PDF ليخرج التقرير نظيفاً) */}
          {!isExporting ? (
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => runProtectedExport(handleExportPdf)}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-600/90 hover:bg-emerald-500 text-white border border-emerald-400/30 text-xs font-bold transition-colors cursor-pointer shadow-sm"
              >
                <FileDown className="w-4 h-4" />
                <span>Export PDF</span>
              </button>

{/* زر تعديل بيانات الموظف (معطل مؤقتاً)
<button
  type="button"
  onClick={() => setIsEditing((prev) => !prev)}
  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white border border-white/10 text-xs font-bold transition-colors cursor-pointer"
>
  <UserCog className="w-4 h-4 text-blue-300" />
  <span>{isEditing ? "Cancel Edit" : "Edit Info"}</span>
</button>
*/}

              <button
                type="button"
                onClick={onBackToTeam}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Team Table</span>
              </button>
            </div>
          ) : (
            <div className="px-3.5 py-1.5 rounded-xl bg-white/5 border border-white/10 text-xs font-bold text-slate-300">
              Performance Report • {profile.monthly_label || ""}
            </div>
          )}
        </div>

        {/* Inline Profile Editor (SQLite) */}
        {isEditing && !isExporting && (
          <div className="rounded-2xl bg-[#111C44] border border-blue-400/30 p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Full Name"
              className="bg-[#0B1437] border border-white/10 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-blue-500"
            />
            <input
              type="text"
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
              placeholder="Job Title"
              className="bg-[#0B1437] border border-white/10 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-blue-500"
            />
            <input
              type="text"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder="Department"
              className="bg-[#0B1437] border border-white/10 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-blue-500"
            />
            <input
              type="text"
              value={extension}
              onChange={(e) => setExtension(e.target.value)}
              placeholder="Extension"
              className="bg-[#0B1437] border border-white/10 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-blue-500"
            />
            <div className="flex gap-2">
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Notes"
                className="flex-1 bg-[#0B1437] border border-white/10 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-blue-500"
              />
              <button
                type="button"
                onClick={() => infoMutation.mutate()}
                disabled={infoMutation.isPending}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save</span>
              </button>
            </div>
          </div>
        )}

        {/* 3 KPI Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* Card 1: Today's Calls */}
          <div className="relative overflow-hidden rounded-2xl bg-linear-to-br from-[#111C44] to-[#0B1437] border border-white/10 p-6 flex items-center gap-4 shadow-lg">
            <div className="w-12 h-12 rounded-2xl bg-linear-to-tr from-blue-500 to-indigo-600 flex items-center justify-center shadow-lg shrink-0">
              <PhoneCall className="w-6 h-6 text-white" />
            </div>
            <div>
              <p className="text-3xl font-extrabold text-white tabular-nums">
                {profile.today_calls}
              </p>
              <p className="text-xs font-semibold text-slate-300 mt-0.5">
                Today's Calls
              </p>
            </div>
          </div>

          {/* Card 2: Incomplete Calls */}
          <div className="relative overflow-hidden rounded-2xl bg-linear-to-br from-[#111C44] to-[#0B1437] border border-white/10 p-6 flex items-center gap-4 shadow-lg">
            <div className="w-12 h-12 rounded-2xl bg-linear-to-tr from-sky-500 to-blue-600 flex items-center justify-center shadow-lg shrink-0">
              <CheckCircle2 className="w-6 h-6 text-white" />
            </div>
            <div>
              <p className="text-3xl font-extrabold text-white tabular-nums">
                {profile.today_incomplete}
              </p>
              <p className="text-xs font-semibold text-slate-300 mt-0.5">
                Incomplete Calls
              </p>
            </div>
          </div>

          {/* Card 3: This Week's Calls + Top 3 Rank Count */}
          <div className="relative overflow-hidden rounded-2xl bg-linear-to-br from-[#111C44] to-[#0B1437] border border-white/10 p-6 flex items-center gap-4 shadow-lg">
            <div className="w-12 h-12 rounded-2xl bg-linear-to-tr from-indigo-500 to-purple-600 flex items-center justify-center shadow-lg shrink-0">
              <Trophy className="w-6 h-6 text-white" />
            </div>
            <div>
              <div className="flex items-baseline gap-2.5">
                <p className="text-3xl font-extrabold text-white tabular-nums">
                  {profile.weekly_total_calls}
                </p>
                <span className="px-2 py-0.5 rounded-full bg-amber-400/15 text-amber-300 text-[11px] font-bold">
                  Top 3: {profile.top_3_count}x
                </span>
              </div>
              <p className="text-xs font-semibold text-slate-300 mt-0.5">
                This Week's Calls
              </p>
            </div>
          </div>
        </div>

        {/* 1. Weekly Performance Bar Chart (بارات الأداء الأسبوعي) */}
        <div className="rounded-2xl bg-[#111C44] border border-white/10 p-6">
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
                  Performance distribution across the week
                  {profile.top_3_days.length > 0
                    ? ` • Top 3 days: ${profile.top_3_days.join(", ")}`
                    : ""}
                </p>
              </div>
            </div>

            <span className="px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-xs font-bold text-slate-300">
              This Week
            </span>
          </div>

          <BarChart data={weeklyBarData} colors={weeklyBarColors} height={250} />
        </div>

        {/* 2. Monthly Performance Curve (منحنى الأداء الشهري أسفل البارات) */}
        <div className="rounded-2xl bg-[#111C44] border border-white/10 p-6">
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
                  Daily call curve across the full month
                  {bestMonthDay && bestMonthDay.value > 0
                    ? ` • Peak: Day ${bestMonthDay.day_label} (${bestMonthDay.value} calls)`
                    : ""}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {profile.monthly_label && (
                <span className="px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-xs font-bold text-slate-300">
                  {profile.monthly_label}
                </span>
              )}
              <span className="px-3 py-1.5 rounded-xl bg-indigo-500/20 border border-indigo-400/30 text-xs font-extrabold text-white tabular-nums">
                Total: {monthlyTotalCalls.toLocaleString()} calls
              </span>
            </div>
          </div>

          <MonthlyPerformanceCurve
            data={monthlyCurveData}
            monthLabel={profile.monthly_label}
          />
        </div>
      </div>

      {/* مؤشر تحميل سريع أثناء إنشاء ملف الـ PDF */}
      {isExporting && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-2xl bg-[#0B1437] border border-emerald-400/40 px-4 py-3 text-xs font-bold text-white shadow-2xl">
          <Loader2 className="w-4 h-4 text-emerald-400 animate-spin" />
          <span>Generating Employee PDF Report...</span>
        </div>
      )}

      <ExportPinModal
        isOpen={isPinModalOpen}
        onClose={closePinModal}
        onVerified={handlePinVerified}
      />
    </div>
  );
}