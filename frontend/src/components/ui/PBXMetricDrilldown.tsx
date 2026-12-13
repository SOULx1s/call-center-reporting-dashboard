"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { X, TrendingUp, TrendingDown, Minus, CalendarRange } from "lucide-react";
import { MetricDetailResponse } from "@/types/report";
import BarChart from "@/components/charts/BarChart";
import WeeklyCurveChart from "@/components/charts/WeeklyCurveChart";

interface PBXMetricDrilldownProps {
  detail?: MetricDetailResponse;
  isLoading: boolean;
  onClose: () => void;
}

export default function PBXMetricDrilldown({
  detail,
  isLoading,
  onClose,
}: PBXMetricDrilldownProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current || isLoading || !detail) return;

    gsap.fromTo(
      containerRef.current,
      { opacity: 0, y: 16 },
      { opacity: 1, y: 0, duration: 0.45, ease: "power3.out" }
    );
  }, [detail?.metric_id, isLoading]);

  if (isLoading || !detail) {
    return (
      <div className="py-16 flex flex-col items-center justify-center text-slate-300 gap-3">
        <div className="w-9 h-9 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
        <p className="text-sm font-semibold">Loading Today vs Yesterday comparison and weekly trend...</p>
      </div>
    );
  }

  const isInverseMetric =
    detail.metric_id === "abandoned_rate" || detail.metric_id === "avg_wait_time";
  const isGood = isInverseMetric
    ? detail.change_percent < 0
    : detail.change_percent > 0;
  const isBad = isInverseMetric
    ? detail.change_percent > 0
    : detail.change_percent < 0;

  return (
    <div ref={containerRef}>
      {/* Title Bar & Back Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-white/10">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-blue-500/20 border border-blue-400/30 text-blue-300 flex items-center justify-center">
            <CalendarRange className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-lg font-extrabold text-white">
                Metric Breakdown: {detail.title}
              </h2>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold ${
                  isGood
                    ? "bg-emerald-500/20 text-emerald-300"
                    : isBad
                    ? "bg-rose-500/20 text-rose-300"
                    : "bg-slate-500/20 text-slate-300"
                }`}
              >
                {detail.change_percent > 0 ? (
                  <TrendingUp className="w-3.5 h-3.5" />
                ) : detail.change_percent < 0 ? (
                  <TrendingDown className="w-3.5 h-3.5" />
                ) : (
                  <Minus className="w-3.5 h-3.5" />
                )}
                <span>
                  {detail.change_percent > 0
                    ? `+${detail.change_percent}%`
                    : `${detail.change_percent}%`}
                </span>
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Direct comparison between Today and Yesterday with 7-day weekly trajectory
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-rose-500/20 text-white hover:text-rose-200 border border-white/10 hover:border-rose-400/40 text-xs font-bold transition-all cursor-pointer"
        >
          <X className="w-4 h-4" />
          <span>Back to Agent Statistics</span>
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-6">
        <div className="rounded-2xl bg-[#111C44] border border-white/10 p-4">
          <p className="text-xs text-slate-400 font-semibold">Today's Value</p>
          <p className="text-2xl font-extrabold text-white mt-1 tabular-nums">
            {detail.today_display}
          </p>
        </div>

        <div className="rounded-2xl bg-[#111C44] border border-white/10 p-4">
          <p className="text-xs text-slate-400 font-semibold">Yesterday's Value</p>
          <p className="text-2xl font-extrabold text-slate-300 mt-1 tabular-nums">
            {detail.yesterday_display}
          </p>
        </div>

        <div className="rounded-2xl bg-[#111C44] border border-white/10 p-4">
          <p className="text-xs text-slate-400 font-semibold">Performance Status</p>
          <p
            className={`text-lg font-extrabold mt-1.5 ${
              isGood
                ? "text-emerald-400"
                : isBad
                ? "text-rose-400"
                : "text-slate-300"
            }`}
          >
            {isGood
              ? "Improved compared to yesterday"
              : isBad
              ? "Declined — needs attention"
              : "Stable with no change"}
          </p>
        </div>
      </div>

      {/* Charts: Today vs Yesterday Bar + Weekly Curve */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-6">
        <div className="lg:col-span-5 rounded-2xl bg-[#111C44] border border-white/10 p-5">
          <h3 className="text-sm font-bold text-white mb-1">
            Today vs Yesterday (Bar)
          </h3>
          <p className="text-xs text-slate-400 mb-3">
            Direct day-over-day comparison
          </p>
          <BarChart
            data={detail.today_vs_yesterday_bar}
            colors={["#64748B", "#3B82F6"]}
            height={250}
          />
        </div>

        <div className="lg:col-span-7 rounded-2xl bg-[#111C44] border border-white/10 p-5">
          <h3 className="text-sm font-bold text-white mb-1">
            Weekly Trend (7 Days)
          </h3>
          <p className="text-xs text-slate-400 mb-3">
            Metric progression across the week
          </p>
          <WeeklyCurveChart
            data={detail.weekly_curve}
            lineColor={isBad ? "#F43F5E" : "#38BDF8"}
            height={250}
          />
        </div>
      </div>
    </div>
  );
}