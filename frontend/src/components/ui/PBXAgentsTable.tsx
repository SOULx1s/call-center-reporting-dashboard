"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import gsap from "gsap";
import { Flip } from "gsap/Flip";
import { Search, Users, Trophy } from "lucide-react";
import { PBXAgentRow } from "@/types/report";

if (typeof window !== "undefined") {
  gsap.registerPlugin(Flip);
}

interface PBXAgentsTableProps {
  agents: PBXAgentRow[];
}

export default function PBXAgentsTable({ agents }: PBXAgentsTableProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [orderedAgents, setOrderedAgents] = useState<PBXAgentRow[]>(agents);
  const tableBodyRef = useRef<HTMLTableSectionElement>(null);
  const flipStateRef = useRef<Flip.FlipState | null>(null);

  useEffect(() => {
    const prevSignature = orderedAgents.map((a) => a.agent_id).join(",");
    const nextSignature = agents.map((a) => a.agent_id).join(",");

    if (prevSignature !== nextSignature && tableBodyRef.current) {
      const rows = tableBodyRef.current.querySelectorAll(".agent-flip-row");
      if (rows.length > 0) {
        flipStateRef.current = Flip.getState(rows);
      }
    }
    setOrderedAgents(agents);
  }, [agents]);

  useLayoutEffect(() => {
    if (flipStateRef.current) {
      Flip.from(flipStateRef.current, {
        duration: 0.65,
        ease: "power3.out",
        stagger: 0.03,
      });
      flipStateRef.current = null;
    }
  }, [orderedAgents]);

  const filteredAgents = orderedAgents.filter(
    (agent) =>
      agent.agent_id.includes(searchQuery.trim()) ||
      agent.name.toLowerCase().includes(searchQuery.trim().toLowerCase())
  );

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
      {/* Header & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-white/10">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-indigo-500/20 border border-indigo-400/30 text-indigo-300 flex items-center justify-center">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold text-white">
              Agent Statistics & Live Ranking
            </h2>
            <p className="text-xs text-slate-400">
              Ranked descending by answered calls (rows animate automatically on rank change)
            </p>
          </div>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search extension or name..."
            className="w-full bg-[#111C44] border border-white/10 focus:border-blue-500 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-slate-400 outline-none transition-colors"
          />
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto mt-4">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="text-xs font-bold text-slate-400 border-b border-white/10">
              <th className="py-3.5 px-4">Rank</th>
              <th className="py-3.5 px-4">Agent</th>
              <th className="py-3.5 px-4">Name</th>
              <th className="py-3.5 px-4">Total Calls</th>
              <th className="py-3.5 px-4">Answered Calls</th>
              <th className="py-3.5 px-4">Answered Rate</th>
              <th className="py-3.5 px-4">Average Talk Time</th>
            </tr>
          </thead>
          <tbody ref={tableBodyRef} className="divide-y divide-white/5 text-sm">
            {filteredAgents.map((agent) => {
              const actualRank =
                orderedAgents.findIndex((a) => a.agent_id === agent.agent_id) + 1;

              return (
                <tr
                  key={agent.agent_id}
                  data-flip-id={agent.agent_id}
                  className="agent-flip-row hover:bg-white/[0.04] transition-colors"
                >
                  <td className="py-3.5 px-4">
                    <span
                      className={`inline-flex items-center justify-center w-7 h-7 rounded-lg text-xs font-extrabold bg-gradient-to-br shadow-md ${getRankBadgeStyle(
                        actualRank
                      )}`}
                    >
                      {actualRank === 1 ? (
                        <Trophy className="w-3.5 h-3.5" />
                      ) : (
                        actualRank
                      )}
                    </span>
                  </td>

                  <td className="py-3.5 px-4">
                    <span className="inline-flex items-center justify-center px-3 py-1 rounded-xl bg-blue-500/15 border border-blue-400/30 text-blue-300 font-extrabold tabular-nums">
                      #{agent.agent_id}
                    </span>
                  </td>

                  <td className="py-3.5 px-4 font-bold text-white">
                    {agent.name}
                  </td>

                  <td className="py-3.5 px-4 text-slate-300 font-semibold tabular-nums">
                    {agent.total_calls}
                  </td>

                  <td className="py-3.5 px-4">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-400 font-extrabold tabular-nums">
                      {agent.answered_calls}
                    </span>
                  </td>

                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-3">
                      <span className="w-16 font-bold text-slate-200 tabular-nums">
                        {agent.answered_rate.toFixed(2)}%
                      </span>
                      <div className="w-24 h-2 rounded-full bg-white/10 overflow-hidden hidden sm:block">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-blue-500 to-cyan-400 transition-all duration-500"
                          style={{
                            width: `${Math.min(agent.answered_rate * 3, 100)}%`,
                          }}
                        />
                      </div>
                    </div>
                  </td>

                  <td className="py-3.5 px-4 font-mono text-slate-300 tabular-nums">
                    {agent.avg_talk_time}
                  </td>
                </tr>
              );
            })}

            {filteredAgents.length === 0 && (
              <tr>
                <td
                  colSpan={7}
                  className="py-10 text-center text-slate-400 text-sm"
                >
                  No matching agents found
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}