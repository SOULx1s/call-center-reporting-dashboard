"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import gsap from "gsap";
import { Flip } from "gsap/Flip";
import { Users, Trophy } from "lucide-react";
import { EmployeePerformanceItem } from "@/types/report";
import { getFullAvatarUrl } from "@/lib/api";

if (typeof window !== "undefined") {
  gsap.registerPlugin(Flip);
}

interface TeamMembersTableProps {
  employees: EmployeePerformanceItem[];
  onSelectEmployee: (id: string) => void;
}

export default function TeamMembersTable({
  employees,
  onSelectEmployee,
}: TeamMembersTableProps) {
  const [ordered, setOrdered] = useState<EmployeePerformanceItem[]>(employees);
  const tbodyRef = useRef<HTMLTableSectionElement>(null);
  const flipStateRef = useRef<Flip.FlipState | null>(null);

  useEffect(() => {
    const prevSig = ordered.map((e) => e.id).join(",");
    const nextSig = employees.map((e) => e.id).join(",");

    if (prevSig !== nextSig && tbodyRef.current) {
      const rows = tbodyRef.current.querySelectorAll(".emp-flip-row");
      if (rows.length > 0) {
        flipStateRef.current = Flip.getState(rows);
      }
    }
    setOrdered(employees);
  }, [employees]);

  useLayoutEffect(() => {
    if (flipStateRef.current) {
      Flip.from(flipStateRef.current, {
        duration: 0.65,
        ease: "power3.out",
        stagger: 0.03,
      });
      flipStateRef.current = null;
    }
  }, [ordered]);

  const getRankBadgeStyle = (rank: number) => {
    if (rank === 1)
      return "from-amber-400 to-yellow-600 text-slate-950 shadow-amber-500/40";
    if (rank === 2)
      return "from-slate-200 to-slate-400 text-slate-900 shadow-slate-400/30";
    if (rank === 3)
      return "from-orange-400 to-amber-700 text-white shadow-orange-500/30";
    return "from-blue-600/80 to-indigo-700/80 text-white shadow-blue-600/20";
  };

  return (
    <div>
      {/* Header (Clean without Search/Filter as requested) */}
      <div className="flex items-center gap-3 pb-6 border-b border-white/10">
        <div className="w-11 h-11 rounded-2xl bg-indigo-500/20 border border-indigo-400/30 text-indigo-300 flex items-center justify-center">
          <Users className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-lg font-extrabold text-white">
            Team Performance Overview
          </h2>
          <p className="text-xs text-slate-400">
            Click any employee row to view their individual weekly metrics and profile
          </p>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto mt-4">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="text-xs font-bold text-slate-400 border-b border-white/10">
              <th className="py-3.5 px-4">Rank</th>
              <th className="py-3.5 px-4">Employee</th>
              <th className="py-3.5 px-4">Role</th>
              <th className="py-3.5 px-4">Today's Calls</th>
              <th className="py-3.5 px-4">Incomplete Calls</th>
              <th className="py-3.5 px-4">Completion Rate</th>
            </tr>
          </thead>
          <tbody ref={tbodyRef} className="divide-y divide-white/5 text-sm">
            {ordered.map((emp, index) => {
              const rank = index + 1;
              const total = emp.total_calls ?? 0;
              const completed = Math.max(total - emp.incomplete_calls, 0);
              const completionRate =
                total > 0 ? Math.round((completed / total) * 1000) / 10 : 100;
              const avatarSrc = getFullAvatarUrl(emp.avatar_url);

              return (
                <tr
                  key={emp.id}
                  data-flip-id={emp.id}
                  onClick={() => onSelectEmployee(emp.id)}
                  className="emp-flip-row hover:bg-white/6 transition-colors cursor-pointer group"
                >
                  {/* Rank */}
                  <td className="py-3.5 px-4">
                    <span
                      className={`inline-flex items-center justify-center w-7 h-7 rounded-lg text-xs font-extrabold bg-linear-to-br shadow-md ${getRankBadgeStyle(
                        rank
                      )}`}
                    >
                      {rank === 1 ? <Trophy className="w-3.5 h-3.5" /> : rank}
                    </span>
                  </td>

                  {/* Avatar + Name + Extension */}
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl overflow-hidden bg-blue-600/30 border border-blue-400/30 flex items-center justify-center text-xs font-extrabold text-blue-200 shrink-0">
                        {avatarSrc ? (
                          <img
                            src={avatarSrc}
                            alt={emp.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          emp.name.slice(0, 2).toUpperCase()
                        )}
                      </div>
                      <div>
                        <p className="font-bold text-white group-hover:text-blue-300 transition-colors">
                          {emp.name}
                        </p>
                        <p className="text-xs text-slate-400">
                          {emp.extension ? `#${emp.extension}` : emp.id}
                        </p>
                      </div>
                    </div>
                  </td>

                  {/* Job Title */}
                  <td className="py-3.5 px-4 text-slate-300 text-xs font-medium">
                    {emp.job_title || "Support Specialist"}
                  </td>

                  {/* Today's Calls */}
                  <td className="py-3.5 px-4">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg bg-blue-500/15 text-blue-300 font-extrabold tabular-nums">
                      {emp.total_calls !== null ? emp.total_calls : emp.status_label}
                    </span>
                  </td>

                  {/* Incomplete Calls */}
                  <td className="py-3.5 px-4">
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-lg font-bold tabular-nums ${
                        emp.incomplete_calls > 5
                          ? "bg-amber-500/15 text-amber-300"
                          : "bg-white/5 text-slate-300"
                      }`}
                    >
                      {emp.incomplete_calls}
                    </span>
                  </td>

                  {/* Completion Rate */}
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-3">
                      <span className="w-14 font-bold text-emerald-400 tabular-nums">
                        {emp.total_calls !== null ? `${completionRate}%` : "Active"}
                      </span>
                      {emp.total_calls !== null && (
                        <div className="w-24 h-2 rounded-full bg-white/10 overflow-hidden hidden sm:block">
                          <div
                            className="h-full rounded-full bg-linear-to-r from-emerald-500 to-teal-400 transition-all duration-500"
                            style={{ width: `${completionRate}%` }}
                          />
                        </div>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}