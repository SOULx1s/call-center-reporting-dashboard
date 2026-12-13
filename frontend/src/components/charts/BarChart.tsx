"use client";

import { useEffect, useRef } from "react";
import * as echarts from "echarts";
import { ChartDataPoint } from "@/types/report";

interface BarChartProps {
  data: ChartDataPoint[];
  colors?: string[];
  height?: number;
  horizontal?: boolean;
}

interface BarTooltipParam {
  name?: string;
  value?: number;
  data?: {
    value: number;
    display_value?: string | null;
  };
}

export default function BarChart({
  data,
  colors = ["#3B82F6", "#6366F1", "#10B981", "#F59E0B", "#EC4899"],
  height = 280,
  horizontal = false,
}: BarChartProps) {
  const chartRef = useRef<HTMLDivElement>(null);
  const instanceRef = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (!chartRef.current) return;

    const chart = echarts.init(chartRef.current);
    instanceRef.current = chart;

    const observer = new ResizeObserver(() => {
      chart.resize();
    });
    observer.observe(chartRef.current);

    return () => {
      observer.disconnect();
      chart.dispose();
    };
  }, []);

  useEffect(() => {
    const chart = instanceRef.current;
    if (!chart) return;

    const labels = data.map((d) => d.name);

    const option: echarts.EChartsOption = {
      grid: {
        top: 20,
        right: horizontal ? 24 : 16,
        bottom: 32,
        left: horizontal ? 16 : 24,
        containLabel: true,
      },
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        backgroundColor: "#0B1437",
        borderColor: "#334155",
        textStyle: {
          color: "#F8FAFC",
          fontFamily: "inherit",
        },
        formatter: (rawParams: unknown) => {
          const list = Array.isArray(rawParams) ? rawParams : [rawParams];
          const first = list[0] as BarTooltipParam;
          const display = first?.data?.display_value ?? `${first?.value ?? 0}`;
          return `<div dir="rtl" style="text-align:right;padding:4px 6px;">
            <div style="font-weight:700;margin-bottom:2px;">${first?.name ?? ""}</div>
            <div style="color:#60A5FA;">${display}</div>
          </div>`;
        },
      },
      xAxis: horizontal
        ? {
            type: "value",
            splitLine: { lineStyle: { color: "rgba(148, 163, 184, 0.12)" } },
            axisLabel: { color: "#94A3B8", fontFamily: "inherit" },
          }
        : {
            type: "category",
            data: labels,
            axisLine: { lineStyle: { color: "rgba(148, 163, 184, 0.2)" } },
            axisLabel: { color: "#CBD5E1", fontFamily: "inherit", fontSize: 12 },
          },
      yAxis: horizontal
        ? {
            type: "category",
            data: labels,
            inverse: true,
            axisLine: { lineStyle: { color: "rgba(148, 163, 184, 0.2)" } },
            axisLabel: { color: "#E2E8F0", fontFamily: "inherit", fontSize: 12 },
          }
        : {
            type: "value",
            splitLine: { lineStyle: { color: "rgba(148, 163, 184, 0.12)" } },
            axisLabel: { color: "#94A3B8", fontFamily: "inherit" },
          },
      series: [
        {
          type: "bar",
          barMaxWidth: 38,
          animationDuration: 700,
          animationEasing: "elasticOut",
          data: data.map((item, idx) => ({
            value: item.value,
            display_value: item.display_value,
            itemStyle: {
              borderRadius: horizontal ? [0, 8, 8, 0] : [8, 8, 0, 0],
              color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                { offset: 0, color: colors[idx % colors.length] },
                { offset: 1, color: `${colors[idx % colors.length]}88` },
              ]),
            },
          })),
        },
      ],
    };

    chart.setOption(option);
  }, [data, colors, horizontal]);

  return <div ref={chartRef} style={{ height }} className="w-full" />;
}