export interface ChartDataPoint {
  name: string;
  value: number;
  display_value?: string | null;
}

export interface WeeklyCurvePoint {
  day_label: string;
  value: number;
  display_value: string;
  rank?: number | null;
}

// --- الصفحة الأولى: البدالة ---
export interface PBXKPICard {
  id: string;
  title: string;
  numeric_value: number;
  display_value: string;
  unit?: string | null;
  change_percent?: number | null;
}

export interface PBXAgentRow {
  agent_id: string;
  name: string;
  total_calls: number;
  answered_calls: number;
  answered_rate: number;
  avg_talk_time: string;
}

export interface PBXReportResponse {
  from_date: string;
  to_date: string;
  last_updated: string;
  kpis: PBXKPICard[];
  pie_chart: ChartDataPoint[];
  bar_chart: ChartDataPoint[];
  agents: PBXAgentRow[];
}

export interface MetricDetailResponse {
  metric_id: string;
  title: string;
  unit?: string | null;
  today_value: number;
  today_display: string;
  yesterday_value: number;
  yesterday_display: string;
  change_percent: number;
  trend: string;
  today_vs_yesterday_bar: ChartDataPoint[];
  weekly_curve: WeeklyCurvePoint[];
}

// --- الصفحة الثانية: الموظفون والمؤشرات ---
export interface CallReasonItem {
  rank?: number | null;
  reason: string;
  count: number;
  percentage: number;
}

export interface MetricTrendSeries {
  metric_id: string;
  title: string;
  unit: string;
  weekly_total: number;
  monthly_total: number;
  monthly_label: string;
  weekly_curve: WeeklyCurvePoint[];
  monthly_curve: WeeklyCurvePoint[];
}

export interface EmployeePerformanceItem {
  id: string;
  name: string;
  job_title?: string | null;
  extension?: string | null;
  is_team_leader?: boolean;
  avatar_url?: string | null;
  channel: "phone" | "whatsapp";
  total_calls?: number | null;
  incomplete_calls: number;
  status_label?: string | null;
}

export interface EmployeesDailyReportResponse {
  report_title: string;
  report_date: string;
  available_dates: string[];
  report_date_label: string;
  generated_at: string;
  last_updated: string;
  documented_calls: number;
  documented_change_percent: number;
  completed_rate: number;
  peak_hour: string;
  peak_hour_calls: number;
  after_5pm_rate: number;
  call_reasons: CallReasonItem[];
  unrecorded_status_count: number;
  employees: EmployeePerformanceItem[];
  other_channel_employees: EmployeePerformanceItem[];
  metric_trends?: Record<string, MetricTrendSeries>;
}

export interface EmployeeProfileResponse {
  id: string;
  name: string;
  job_title: string;
  department: string;
  extension: string;
  notes: string;
  avatar_url?: string | null;
  channel: "phone" | "whatsapp";
  status_label?: string | null;
  today_calls: number;
  today_incomplete: number;
  yesterday_calls: number;
  change_percent: number;
  current_rank?: number | null;
  weekly_total_calls: number;
  top_3_count: number;
  top_3_days: string[];
  today_vs_yesterday_bar: ChartDataPoint[];
  weekly_curve: WeeklyCurvePoint[];
  monthly_total_calls?: number;
  monthly_label?: string;
  monthly_curve?: WeeklyCurvePoint[];
}

export interface EmployeeProfileUpdate {
  name: string;
  job_title: string;
  department: string;
  extension: string;
  notes: string;
}

export interface DailyEmployeeScoreInput {
  id: string;
  total_calls: number | null;
  incomplete_calls: number;
}

export interface SaveDailyReportRequest {
  date: string;
  records: DailyEmployeeScoreInput[];
}