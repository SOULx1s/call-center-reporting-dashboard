"use client";

import React, { useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Star } from "lucide-react";
import { EmployeePerformanceItem } from "@/types/report";
import { getFullAvatarUrl } from "@/lib/api";
import {
  getEmployeeHexColor,
  hexToRgbString,
  TEAM_LEADER_COLOR,
} from "@/lib/employeeColors";

export interface TeamLeaderConfig {
  id: string;
  name: string;
  avatarUrl?: string;
}

interface EmployeeScrollBarProps {
  teamLeader: TeamLeaderConfig;
  members: EmployeePerformanceItem[];
  selectedId: string;
  onSelect: (id: string) => void;
}

export default function EmployeeScrollBar({
  teamLeader,
  members,
  selectedId,
  onSelect,
}: EmployeeScrollBarProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [leaderImgError, setLeaderImgError] = useState(false);

  const handleScroll = (direction: "left" | "right") => {
    if (!scrollRef.current) return;
    const distance = direction === "left" ? -420 : 420;
    scrollRef.current.scrollBy({ left: distance, behavior: "smooth" });
  };

  const getInitials = (name: string) =>
    name
      .split(" ")
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase();

  const isLeaderSelected = selectedId === teamLeader.id;
  const leaderHex = TEAM_LEADER_COLOR;
  const leaderRgb = hexToRgbString(leaderHex);

  return (
    <div className="relative bg-[#0B0C2A] border border-[#1B1D4A] rounded-3xl px-4 pt-3 pb-2 shadow-sm">
      {/* Left Scroll Button */}
      <button
        type="button"
        onClick={() => handleScroll("left")}
        aria-label="Scroll left"
        className="w-9 h-9 rounded-full bg-[#212635] border border-[#6F788A] shadow-md text-white hover:bg-[#2D3347] hover:border-[#8A93A6] flex items-center justify-center absolute left-2 top-1/2 -translate-y-1/2 z-10 transition-colors cursor-pointer"
      >
        <ChevronLeft className="w-5 h-5" />
      </button>

      {/* Scrollable Cards Row */}
      <div
        ref={scrollRef}
        className="flex items-stretch gap-4 overflow-x-auto px-8 pt-2 pb-7 scroll-smooth scrollbar-none"
      >
        {/* 1. Team Leader Card (Gold Glow) */}
        <button
          type="button"
          onClick={() => onSelect(teamLeader.id)}
          data-selected={isLeaderSelected}
          style={
            {
              "--glow-hex": leaderHex,
              "--glow-rgb": leaderRgb,
            } as React.CSSProperties
          }
          className={`employee-glow-card group relative shrink-0 w-44 rounded-2xl p-4 flex flex-col items-center justify-center text-center cursor-pointer border-2 ${
            isLeaderSelected
              ? "bg-[#212635] -translate-y-1.5 scale-[1.03]"
              : "bg-[#212635] hover:bg-[#2D3347] border-[#6F788A] hover:-translate-y-1"
          }`}
        >
          <span
            title="Team Leader"
            className="absolute top-2.5 right-2.5 drop-shadow-xs"
            style={{ color: leaderHex }}
          >
            <Star className="w-5 h-5 fill-current" />
          </span>

          <div
            className="w-16 h-16 rounded-2xl overflow-hidden flex items-center justify-center mb-3 border-2 transition-transform duration-300 group-hover:scale-105 bg-linear-to-br from-[#0B0C2A] to-[#2D3347] text-white font-extrabold text-lg"
            style={{
              borderColor: isLeaderSelected ? leaderHex : "#6F788A",
            }}
          >
            {teamLeader.avatarUrl && !leaderImgError ? (
              <img
                src={teamLeader.avatarUrl}
                alt={teamLeader.name}
                onError={() => setLeaderImgError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <span>{getInitials(teamLeader.name)}</span>
            )}
          </div>

          <p className="text-sm font-extrabold text-white line-clamp-1 w-full">
            {teamLeader.name}
          </p>

          <span
            className="mt-2 px-3 py-0.5 rounded-full text-[11px] font-extrabold text-slate-950 shadow-xs"
            style={{ backgroundColor: leaderHex }}
          >
            Team Leader
          </span>

          <span
            className={`absolute bottom-0 inset-x-4 h-1 rounded-t-full transition-opacity duration-300 ${
              isLeaderSelected ? "opacity-100" : "opacity-0 group-hover:opacity-80"
            }`}
            style={{ backgroundColor: leaderHex }}
          />
        </button>

        {/* 2. Existing Employees Cards */}
        {members.map((member) => {
          const isSelected = selectedId === member.id;
          const avatarSrc = getFullAvatarUrl(member.avatar_url);
          const hexColor = getEmployeeHexColor(member.id, member.name);
          const rgbColor = hexToRgbString(hexColor);

          return (
            <button
              key={member.id}
              type="button"
              onClick={() => onSelect(member.id)}
              data-selected={isSelected}
              style={
                {
                  "--glow-hex": hexColor,
                  "--glow-rgb": rgbColor,
                } as React.CSSProperties
              }
              className={`employee-glow-card group relative shrink-0 w-44 rounded-2xl p-4 flex flex-col items-center justify-center text-center cursor-pointer border-2 ${
                isSelected
                  ? "bg-[#212635] -translate-y-1.5 scale-[1.03]"
                  : "bg-[#212635] hover:bg-[#2D3347] border-[#6F788A] hover:-translate-y-1"
              }`}
            >
              <div
                className="w-16 h-16 rounded-2xl overflow-hidden flex items-center justify-center mb-3 border-2 transition-transform duration-300 group-hover:scale-105 bg-linear-to-br from-[#0B0C2A] to-[#2D3347] text-white font-extrabold text-lg"
                style={{
                  borderColor: isSelected ? hexColor : "#6F788A",
                }}
              >
                {avatarSrc ? (
                  <img
                    src={avatarSrc}
                    alt={member.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span>{getInitials(member.name)}</span>
                )}
              </div>

              <p className="text-sm font-extrabold text-white line-clamp-1 w-full">
                {member.name}
              </p>
              <span className="text-xs font-semibold text-[#B4BBC9] mt-0.5">
                {member.extension ? `#${member.extension}` : member.id}
              </span>

              <span
                className={`absolute bottom-0 inset-x-4 h-1 rounded-t-full transition-opacity duration-300 ${
                  isSelected ? "opacity-100" : "opacity-0 group-hover:opacity-80"
                }`}
                style={{ backgroundColor: hexColor }}
              />
            </button>
          );
        })}
      </div>

      {/* Right Scroll Button */}
      <button
        type="button"
        onClick={() => handleScroll("right")}
        aria-label="Scroll right"
        className="w-9 h-9 rounded-full bg-[#212635] border border-[#6F788A] shadow-md text-white hover:bg-[#2D3347] hover:border-[#8A93A6] flex items-center justify-center absolute right-2 top-1/2 -translate-y-1/2 z-10 transition-colors cursor-pointer"
      >
        <ChevronRight className="w-5 h-5" />
      </button>
    </div>
  );
}