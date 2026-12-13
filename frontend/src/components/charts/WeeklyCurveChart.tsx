"use client";

import { useEffect, useRef } from "react";
import * as echarts from "echarts";
import { WeeklyCurvePoint } from "@/types/report";

interface WeeklyCurveChartProps {
  data: WeeklyCurvePoint[];
  lineColor?: string;
  height?: number;
}

interface CurveTooltipParam {
  name?: string;
  data?: {
    value: number;
    display_value: string;
    rank?: number | null;
  };
}

export default function WeeklyCurveChart({
  data,
  lineColor = "#38BDF8",
  height = 280,
}: WeeklyCurveChartProps) {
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

    const option: echarts.EChartsOption = {
      grid: {
        top: 24,
        right: 20,
        bottom: 28,
        left: 20,
        containLabel: true,
      },
      tooltip: {
        trigger: "axis",
        backgroundColor: "#0B1437",
        borderColor: "#334155",
        textStyle: {
          color: "#F8FAFC",
          fontFamily: "inherit",
        },
        formatter: (rawParams: unknown) => {
          const list = Array.isArray(rawParams) ? rawParams : [rawParams];
          const first = list[0] as CurveTooltipParam;
          const display = first?.data?.display_value ?? `${first?.data?.value ?? 0}`;
          return `<div dir="rtl" style="text-align:right;padding:4px 6px;">
            <div style="font-weight:700;margin-bottom:2px;">${first?.name ?? ""}</div>
            <div style="color:#38BDF8;">${display}</div>
          </div>`;
        },
      },
      xAxis: {
        type: "category",
        boundaryGap: false,
        data: data.map((d) => d.day_label),
        axisLine: { lineStyle: { color: "rgba(148, 163, 184, 0.2)" } },
        axisLabel: { color: "#CBD5E1", fontFamily: "inherit", fontSize: 12 },
      },
      yAxis: {
        type: "value",
        splitLine: { lineStyle: { color: "rgba(148, 163, 184, 0.12)" } },
        axisLabel: { color: "#94A3B8", fontFamily: "inherit" },
      },
      series: [
        {
          type: "line",
          smooth: 0.45,
          symbol: "circle",
          symbolSize: 9,
          animationDuration: 850,
          itemStyle: {
            color: lineColor,
            borderColor: "#0B1437",
            borderWidth: 2,
          },
          lineStyle: {
            width: 3.5,
            color: lineColor,
            shadowColor: `${lineColor}66`,
            shadowBlur: 12,
            shadowOffsetY: 6,
          },
          areaStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: `${lineColor}45` },
              { offset: 1, color: `${lineColor}03` },
            ]),
          },
          data: data.map((item) => ({
            value: item.value,
            display_value: item.display_value,
            rank: item.rank,
          })),
        },
      ],
    };

    chart.setOption(option);
  }, [data, lineColor]);

  return <div ref={chartRef} style={{ height }} className="w-full" />;
}