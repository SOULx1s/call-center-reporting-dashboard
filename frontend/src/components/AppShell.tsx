
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Headset, BarChart3, Users, Calendar, RefreshCw, PhoneCall } from "lucide-react";
import { createContext, useContext, useState } from "react";
import { DEFAULT_REFRESH_INTERVAL } from "@/hooks/useReportData";


interface RefreshContextType {
  refreshInterval: number | false;
  setRefreshInterval: (val: number | false) => void;
}

const RefreshContext = createContext<RefreshContextType>({
  refreshInterval: DEFAULT_REFRESH_INTERVAL,
  setRefreshInterval: () => {},
});

export const useRefreshSetting = () => useContext(RefreshContext);

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [refreshInterval, setRefreshInterval] = useState<number | false>(DEFAULT_REFRESH_INTERVAL);

  const navItems = [
    {
      href: "/pbx",
      label: "PBX & Metrics",
      shortLabel: "Dashboard",
      icon: BarChart3,
    },
    {
      href: "/employees",
      label: "Employee Reports",
      shortLabel: "Reports",
      icon: Users,
    },
  ];

  return (
    <RefreshContext.Provider value={{ refreshInterval, setRefreshInterval }}>
      <div className="min-h-screen flex bg-[#F4F7FE] text-slate-900">
        {/* Left Vertical Sidebar */}
        <aside className="w-24 shrink-0 bg-gradient-to-b from-[#0B1437] via-[#111C44] to-[#0B1437] text-white flex flex-col items-center py-6 shadow-2xl z-20">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-indigo-600 to-blue-500 flex items-center justify-center shadow-lg shadow-blue-600/30 mb-10">
            <Headset className="w-6 h-6 text-white" />
          </div>

          <nav className="flex flex-col gap-4 w-full px-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex flex-col items-center justify-center gap-1.5 py-3 px-1 rounded-2xl text-xs font-semibold transition-all duration-200 ${
                    isActive
                      ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-lg shadow-blue-600/40"
                      : "text-slate-400 hover:text-white hover:bg-white/5"
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span>{item.shortLabel}</span>
                </Link>
              );
            })}
          </nav>
        </aside>

        {/* Main Content Area */}
        
        <div className="flex-1 flex flex-col min-w-0">
          <header className="h-20 bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-6 lg:px-8 flex items-center justify-between sticky top-0 z-10">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <Headset className="w-5 h-5" />
                </div>
                <div>
                  <h1 className="text-lg font-extrabold text-[#0B1437] leading-tight">
                    Call Center
                  </h1>
                  <p className="text-xs text-slate-500 font-medium">
                    Analytics Dashboard
                  </p>
                </div>
              </div>

              {/*
              <div className="hidden md:flex items-center gap-2 ml-6 bg-slate-100 p-1 rounded-xl">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = pathname.startsWith(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold transition-all ${
                        isActive
                          ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-sm"
                          : "text-slate-600 hover:text-[#0B1437]"
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </div>
              */}
            </div>

<div
  dir="ltr"
  style={{ "--glow-speed": "5s" } as React.CSSProperties}
  className="callcenter-fire-aura inline-flex items-center gap-3 px-6 py-2.5 rounded-2xl select-none"
>
  <PhoneCall className="w-6 h-6  text-[#0B1437] phone-moving-icon" />
  <span className="text-3xl font-black tracking-wider tabular-nums text-[#0B1437]">
    5051
  </span>
</div>
            {/* Live Refresh Control & Date */}
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700">
                <RefreshCw
                  className={`w-3.5 h-3.5 text-blue-600 ${
                    refreshInterval ? "animate-spin" : ""
                  }`}
                  style={{ animationDuration: "4s" }}
                />
                <select
                  value={refreshInterval === false ? "off" : String(refreshInterval)}
                  onChange={(e) => {
                    const val = e.target.value;
                    setRefreshInterval(val === "off" ? false : Number(val));
                  }}
                  className="bg-transparent outline-none cursor-pointer text-[#0B1437]"
                  aria-label="Auto refresh interval"
                >
                  <option value="5000">Refresh every 5s</option>
                  <option value="10000">Refresh every 10s</option>
                  <option value="30000">Refresh every 30s</option>
                  <option value="60000">Refresh every 1m</option>
                  <option value="off">Auto-refresh Off</option>
                </select>
              </div>

              <div className="hidden sm:flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-bold text-[#0B1437] shadow-2xs">
                <Calendar className="w-4 h-4 text-indigo-600" />
                <span>2026-11-20</span>
              </div>
            </div>
          </header>

          <main className="flex-1 p-6 lg:p-8 max-w-[1600px] w-full mx-auto">
            {children}
          </main>
        </div>
      </div>
    </RefreshContext.Provider>
  );
}