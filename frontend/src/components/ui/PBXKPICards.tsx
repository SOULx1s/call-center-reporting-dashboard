"use client";

import {
  PhoneIncoming,
  PhoneMissed,
  Clock,
  Timer,
  PhoneForwarded,
  TrendingUp,
  TrendingDown,
  Minus,
  BarChart2,
} from "lucide-react";
import { PBXKPICard } from "@/types/report";

interface PBXKPICardsProps {
  kpis: PBXKPICard[];
  selectedMetricId: string | null;
  onSelectMetric: (metricId: string) => void;
}

const CARD_THEMES: Record<
  string,
  {
    icon: React.ElementType;
    iconBg: string;
    waveColor: string;
    glowBorder: string;
    inverseGood?: boolean;
  }
> = {
  total_calls: {
    icon: PhoneIncoming,
    iconBg: "from-blue-500 to-indigo-600",
    waveColor: "#6366F1",
    glowBorder: "border-blue-400 shadow-blue-500/30",
  },
  abandoned_rate: {
    icon: PhoneMissed,
    iconBg: "from-amber-500 to-orange-600",
    waveColor: "#F59E0B",
    glowBorder: "border-amber-400 shadow-amber-500/30",
    inverseGood: true,
  },
  avg_wait_time: {
    icon: Clock,
    iconBg: "from-sky-500 to-blue-600",
    waveColor: "#38BDF8",
    glowBorder: "border-sky-400 shadow-sky-500/30",
    inverseGood: true,
  },
  avg_talk_time: {
    icon: Timer,
    iconBg: "from-purple-500 to-indigo-600",
    waveColor: "#A855F7",
    glowBorder: "border-purple-400 shadow-purple-500/30",
  },
  callback_calls: {
    icon: PhoneForwarded,
    iconBg: "from-emerald-500 to-teal-600",
    waveColor: "#10B981",
    glowBorder: "border-emerald-400 shadow-emerald-500/30",
  },
};

export default function PBXKPICards({
  kpis,
  selectedMetricId,
  onSelectMetric,
}: PBXKPICardsProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
      {kpis.map((kpi) => {
        const theme = CARD_THEMES[kpi.id] || CARD_THEMES.total_calls;
        const Icon = theme.icon;
        const isSelected = selectedMetricId === kpi.id;
        const change = kpi.change_percent ?? 0;

        const isPositive = theme.inverseGood ? change < 0 : change > 0;
        const isNegative = theme.inverseGood ? change > 0 : change < 0;

        return (
          <button
            key={kpi.id}
            type="button"
            onClick={() => onSelectMetric(kpi.id)}
            className={`group relative overflow-hidden rounded-2xl p-5 text-left transition-all duration-300 cursor-pointer border ${
              isSelected
                ? `bg-gradient-to-br from-[#1B2559] via-[#162052] to-[#0B1437] ${theme.glowBorder} shadow-xl -translate-y-1 scale-[1.02]`
                : "bg-gradient-to-br from-[#111C44] to-[#0B1437] border-white/10 hover:border-blue-400/50 hover:-translate-y-0.5 shadow-lg"
            }`}
          >
            <div className="flex items-center justify-between mb-4">
              <div
                className={`w-11 h-11 rounded-2xl bg-gradient-to-tr ${theme.iconBg} flex items-center justify-center shadow-lg`}
              >
                <Icon className="w-5 h-5 text-white" />
              </div>

              <span
                className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full transition-colors ${
                  isSelected
                    ? "bg-blue-500 text-white"
                    : "bg-white/5 text-slate-300 group-hover:bg-white/15 group-hover:text-white"
                }`}
              >
                <BarChart2 className="w-3 h-3" />
                {isSelected ? "Active" : "Analyze"}
              </span>
            </div>

            <p className="text-xs font-semibold text-slate-300 mb-1">
              {kpi.title}
            </p>
            <div className="text-2xl xl:text-3xl font-extrabold text-white tracking-tight tabular-nums mb-3">
              {kpi.display_value}
            </div>

            <div className="flex items-center gap-1.5 text-xs font-bold">
              {isPositive && (
                <span className="inline-flex items-center gap-1 text-emerald-400">
                  <TrendingUp className="w-3.5 h-3.5" />
                  <span>{change > 0 ? `+${change}%` : `${change}%`}</span>
                </span>
              )}
              {isNegative && (
                <span className="inline-flex items-center gap-1 text-rose-400">
                  <TrendingDown className="w-3.5 h-3.5" />
                  <span>{change > 0 ? `+${change}%` : `${change}%`}</span>
                </span>
              )}
              {!isPositive && !isNegative && (
                <span className="inline-flex items-center gap-1 text-slate-400">
                  <Minus className="w-3.5 h-3.5" />
                  <span>0%</span>
                </span>
              )}
              <span className="text-slate-400 font-medium">vs yesterday</span>
            </div>

            {/* Bottom Glowing Wave */}
            <svg
              viewBox="0 0 144 48"
              fill="none"
              className="absolute bottom-0 right-0 w-32 h-12 opacity-60 pointer-events-none"
            >
              <path
                d="M0 44C36 44 48 16 84 18C112 20 126 6 144 2V48H0V44Z"
                fill={`url(#wave-${kpi.id})`}
              />
              <path
                d="M0 44C36 44 48 16 84 18C112 20 126 6 144 2"
                stroke={theme.waveColor}
                strokeWidth="2"
              />
              <defs>
                <linearGradient
                  id={`wave-${kpi.id}`}
                  x1="72"
                  y1="2"
                  x2="72"
                  y2="48"
                  gradientUnits="userSpaceOnUse"
                >
                  <stop stopColor={theme.waveColor} stopOpacity="0.35" />
                  <stop offset="1" stopColor={theme.waveColor} stopOpacity="0" />
                </linearGradient>
              </defs>
            </svg>
          </button>
        );
      })}
    </div>
  );
}