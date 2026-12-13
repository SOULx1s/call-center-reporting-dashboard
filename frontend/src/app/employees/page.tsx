"use client";

import { useMemo, useState } from "react";
import { useEmployeesReport, useEmployeeProfile } from "@/hooks/useReportData";
import { useRefreshSetting } from "@/components/AppShell";
import EmployeeScrollBar, { TeamLeaderConfig } from "@/components/ui/EmployeeScrollBar";
import TeamMembersTable from "@/components/ui/TeamMembersTable";
import EmployeeDetailPanel from "@/components/ui/EmployeeDetailPanel";
import AddDayDataModal from "@/components/ui/AddDayDataModal";
import { AlertCircle, Calendar, CalendarPlus, PhoneCall } from "lucide-react";
import { getFullAvatarUrl } from "@/lib/api";

// بيانات التيم ليدر الثابتة
const TEAM_LEADER: TeamLeaderConfig = {
  id: "team-leader",
  name: "Baqer Salah",
    avatarUrl:
    getFullAvatarUrl("/static/avatars/TLIMG.jpeg") ||
    "/static/avatars/TLIMG.jpeg",
};

export default function EmployeesReportPage() {
  const { refreshInterval } = useRefreshSetting();
  const [selectedDate, setSelectedDate] = useState<string | undefined>(undefined);
  const [selectedId, setSelectedId] = useState<string>(TEAM_LEADER.id);
  const [isAddDayOpen, setIsAddDayOpen] = useState(false);

  const {
    data: report,
    isLoading,
    isError,
    error,
  } = useEmployeesReport(selectedDate, refreshInterval);

  const activeDate = selectedDate || report?.report_date;

  const employees = useMemo(() => {
    if (!report) return [];
    return [...report.employees, ...report.other_channel_employees];
  }, [report]);

  // إجمالي المكالمات لليوم المختار
  const totalDayCalls = useMemo(() => {
    if (typeof report?.documented_calls === "number") {
      return report.documented_calls;
    }
    return employees.reduce((sum, emp) => sum + (emp.total_calls ?? 0), 0);
  }, [report?.documented_calls, employees]);

  const isTeamLeaderSelected = selectedId === TEAM_LEADER.id;

  const { data: selectedProfile, isLoading: isProfileLoading } = useEmployeeProfile(
    !isTeamLeaderSelected ? selectedId : null,
    activeDate,
    refreshInterval
  );

  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-44 rounded-3xl bg-slate-800/60" />
        <div className="h-96 rounded-3xl bg-[#0B1437]/80" />
      </div>
    );
  }

  if (isError || !report) {
    return (
      <div className="rounded-3xl bg-rose-950/90 border border-rose-500/40 p-8 text-white flex items-center gap-4">
        <AlertCircle className="w-8 h-8 text-rose-400 shrink-0" />
        <div>
          <h3 className="font-bold text-base">Unable to load Employee Reports</h3>
          <p className="text-xs text-rose-200 mt-1">
            {error instanceof Error ? error.message : "Server connection failed"}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0F172A]/90 border border-white/10 rounded-2xl px-5 py-3 shadow-lg">
        {/* Left: Date Selector */}
        <div className="flex items-center gap-2.5">
          <Calendar className="w-4 h-4 text-blue-400" />
          <span className="text-xs font-bold text-slate-300">Viewing Date:</span>
          <select
            value={activeDate || ""}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="bg-[#162038] border border-white/10 rounded-xl px-3 py-1.5 text-xs font-extrabold text-white outline-none cursor-pointer focus:border-blue-500/50"
          >
            {(report.available_dates?.length
              ? report.available_dates
              : [activeDate || "2026-11-26"]
            ).map((dt) => (
              <option key={dt} value={dt} className="bg-[#0F172A] text-white">
                {dt}
              </option>
            ))}
          </select>
        </div>

        {/* Center: Total Calls Counter */}
        <div className="flex items-center gap-3 px-4 py-1.5 rounded-xl bg-[#131D3B] border border-blue-500/30 shadow-inner">
          <div className="w-7 h-7 rounded-lg bg-blue-600/20 border border-blue-400/25 flex items-center justify-center text-blue-400 shrink-0">
            <PhoneCall className="w-3.5 h-3.5" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-xs font-bold text-slate-300">
              Total Calls:
            </span>
            <span className="text-lg font-extrabold text-white tracking-tight tabular-nums">
              {totalDayCalls.toLocaleString()}
            </span>
          </div>
        </div>

        {/* Right: Add / Edit Day Data Button */}
{/* Right: Add / Edit Day Data Button (معطل مؤقتاً)
<button
  type="button"
  onClick={() => setIsAddDayOpen(true)}
  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-linear-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-extrabold shadow-sm cursor-pointer transition-all"
>
  <CalendarPlus className="w-4 h-4" />
  <span>Add / Edit Day Data</span>
</button>
*/}
      </div>

      {/* 1. Horizontal Scrollable Bar (Standalone Team Leader + Employees) */}
      <EmployeeScrollBar
        teamLeader={TEAM_LEADER}
        members={employees}
        selectedId={selectedId}
        onSelect={(id) => setSelectedId(id)}
      />

      {/* 2. Bottom Dynamic Container */}
      <section className="rounded-3xl bg-linear-to-br from-[#0B1437] via-[#0E1842] to-[#0B1437] border border-white/10 p-6 lg:p-7 shadow-2xl">
        {isTeamLeaderSelected ? (
          <TeamMembersTable
            employees={employees}
            onSelectEmployee={(id) => setSelectedId(id)}
          />
        ) : (
          <EmployeeDetailPanel
            profile={selectedProfile}
            isLoading={isProfileLoading}
            onBackToTeam={() => setSelectedId(TEAM_LEADER.id)}
          />
        )}
      </section>

      {/* Add Day Data Modal */}
      {isAddDayOpen && (
        <AddDayDataModal
          employees={employees}
          defaultDate={activeDate || "2026-11-26"}
          onClose={() => setIsAddDayOpen(false)}
          onSaved={(newDate) => setSelectedDate(newDate)}
        />
      )}
    </div>
  );
}