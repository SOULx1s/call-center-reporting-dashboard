"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { X, CalendarPlus, Save } from "lucide-react";
import { EmployeePerformanceItem } from "@/types/report";
import { saveDailyEmployeeRecords } from "@/lib/api";

interface AddDayDataModalProps {
  employees: EmployeePerformanceItem[];
  defaultDate: string;
  onClose: () => void;
  onSaved: (newDate: string) => void;
}

export default function AddDayDataModal({
  employees,
  defaultDate,
  onClose,
  onSaved,
}: AddDayDataModalProps) {
  const queryClient = useQueryClient();
  const phoneEmployees = employees.filter((e) => e.channel === "phone");

  const [date, setDate] = useState(defaultDate);
  const [rows, setRows] = useState<
    Record<string, { total_calls: number; incomplete_calls: number }>
  >(() => {
    const initial: Record<
      string,
      { total_calls: number; incomplete_calls: number }
    > = {};
    phoneEmployees.forEach((emp) => {
      initial[emp.id] = {
        total_calls: emp.total_calls ?? 0,
        incomplete_calls: emp.incomplete_calls ?? 0,
      };
    });
    return initial;
  });

  const saveMutation = useMutation({
    mutationFn: () =>
      saveDailyEmployeeRecords({
        date,
        records: phoneEmployees.map((emp) => ({
          id: emp.id,
          total_calls: Number(rows[emp.id]?.total_calls ?? 0),
          incomplete_calls: Number(rows[emp.id]?.incomplete_calls ?? 0),
        })),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["employees-report"] });
      queryClient.invalidateQueries({ queryKey: ["employee-profile"] });
      onSaved(date);
      onClose();
    },
  });

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-2xl rounded-3xl bg-[#0B1437] border border-white/15 shadow-2xl overflow-hidden text-white">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-[#111C44] border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-500/20 text-blue-300 flex items-center justify-center">
              <CalendarPlus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold">
                Add / Edit Daily Employee Data
              </h3>
              <p className="text-xs text-slate-400">
                Select a date and enter calls & incomplete counts for each agent
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/10 hover:bg-rose-500/20 text-slate-300 hover:text-rose-200 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Date Picker */}
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between gap-4 bg-[#0E1842]">
          <label className="text-xs font-bold text-slate-300">
            Report Date (YYYY-MM-DD):
          </label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="bg-[#111C44] border border-white/15 rounded-xl px-3.5 py-2 text-sm font-bold text-white outline-none focus:border-blue-500"
          />
        </div>

        {/* Scrollable Employees Inputs */}
        <div className="max-h-96 overflow-y-auto px-6 py-4 divide-y divide-white/5">
          {phoneEmployees.map((emp) => (
            <div
              key={emp.id}
              className="py-2.5 flex items-center justify-between gap-4"
            >
              <div>
                <p className="text-sm font-bold text-white">{emp.name}</p>
                <span className="text-xs text-slate-400">
                  {emp.extension ? `#${emp.extension}` : emp.id}
                </span>
              </div>

              <div className="flex items-center gap-3">
                <div>
                  <label className="block text-[10px] text-slate-400 mb-0.5">
                    Total Calls
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={rows[emp.id]?.total_calls ?? 0}
                    onChange={(e) =>
                      setRows((prev) => ({
                        ...prev,
                        [emp.id]: {
                          ...prev[emp.id],
                          total_calls: Number(e.target.value),
                        },
                      }))
                    }
                    className="w-24 bg-[#111C44] border border-white/15 rounded-xl px-3 py-1.5 text-sm font-bold text-white outline-none focus:border-blue-500 tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-[10px] text-slate-400 mb-0.5">
                    Incomplete
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={rows[emp.id]?.incomplete_calls ?? 0}
                    onChange={(e) =>
                      setRows((prev) => ({
                        ...prev,
                        [emp.id]: {
                          ...prev[emp.id],
                          incomplete_calls: Number(e.target.value),
                        },
                      }))
                    }
                    className="w-24 bg-[#111C44] border border-white/15 rounded-xl px-3 py-1.5 text-sm font-bold text-amber-300 outline-none focus:border-amber-500 tabular-nums"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-[#111C44] border-t border-white/10 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-slate-300 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => saveMutation.mutate()}
            disabled={!date || saveMutation.isPending}
            className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-extrabold text-white flex items-center gap-2 cursor-pointer shadow-lg shadow-emerald-600/20"
          >
            <Save className="w-4 h-4" />
            <span>{saveMutation.isPending ? "Saving..." : "Save Day Data"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}