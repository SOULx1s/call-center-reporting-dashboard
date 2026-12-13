"use client";

import { useEffect, useRef } from "react";
import * as echarts from "echarts";
import { ChartDataPoint } from "@/types/report";

interface DonutChartProps {
  data: ChartDataPoint[];
  colors?: string[];
  height?: number;
}

interface PieTooltipParam {
  name?: string;
  value?: number;
  percent?: number;
  data?: ChartDataPoint;
}

export default function DonutChart({
  data,
  colors = ["#3B82F6", "#F43F5E", "#10B981", "#F59E0B", "#8B5CF6", "#64748B"],
  height = 280,
}: DonutChartProps) {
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
      color: colors,
      tooltip: {
        trigger: "item",
        backgroundColor: "#0B1437",
        borderColor: "#334155",
        textStyle: {
          color: "#F8FAFC",
          fontFamily: "inherit",
        },
        formatter: (rawParams: unknown) => {
          const params = rawParams as PieTooltipParam;
          const customLabel = params.data?.display_value ?? `${params.value ?? 0}`;
          return `<div dir="rtl" style="text-align:right;padding:4px 6px;">
            <div style="font-weight:700;margin-bottom:2px;">${params.name ?? ""}</div>
            <div style="color:#93C5FD;">${customLabel} (${params.percent ?? 0}%)</div>
          </div>`;
        },
      },
      legend: {
        bottom: 0,
        textStyle: {
          color: "#CBD5E1",
          fontFamily: "inherit",
          fontSize: 12,
        },
        itemWidth: 10,
        itemHeight: 10,
      },
      series: [
        {
          type: "pie",
          radius: ["52%", "76%"],
          center: ["50%", "44%"],
          avoidLabelOverlap: true,
          itemStyle: {
            borderRadius: 6,
            borderColor: "#111C44",
            borderWidth: 2,
          },
          label: {
            show: false,
          },
          emphasis: {
            scale: true,
            scaleSize: 6,
          },
          animationDuration: 750,
          animationEasing: "cubicOut",
          data: data.map((item) => ({
            name: item.name,
            value: item.value,
            display_value: item.display_value,
          })),
        },
      ],
    };

    chart.setOption(option);
  }, [data, colors]);

  return <div ref={chartRef} style={{ height }} className="w-full" />;
}