import {
  PBXReportResponse,
  MetricDetailResponse,
  EmployeesDailyReportResponse,
  EmployeeProfileResponse,
  EmployeeProfileUpdate,
  SaveDailyReportRequest,
} from "@/types/report";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ||
  (typeof window !== "undefined"
    ? `http://${window.location.hostname}:8001`
    : "http://127.0.0.1:8001");

export function getFullAvatarUrl(avatarUrl?: string | null): string | null {
  if (!avatarUrl) return null;
  if (avatarUrl.startsWith("http")) return avatarUrl;
  return `${API_BASE_URL}${avatarUrl}`;
}

async function fetchJSON<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${endpoint}`, {
    cache: "no-store",
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options?.headers || {}),
    },
  });

  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`API Error (${res.status}): ${errorText}`);
  }

  return res.json() as Promise<T>;
}

// --- مسارات الصفحة الأولى (البدالات) ---
export function fetchPBXReport(fromDate?: string, toDate?: string) {
  const params = new URLSearchParams();
  if (fromDate) params.set("from_date", fromDate);
  if (toDate) params.set("to_date", toDate);
  const query = params.toString() ? `?${params.toString()}` : "";
  return fetchJSON<PBXReportResponse>(`/api/pbx/report${query}`);
}

export function fetchPBXMetricDetail(metricId: string) {
  return fetchJSON<MetricDetailResponse>(`/api/pbx/metrics/${metricId}`);
}

// --- مسارات الصفحة الثانية (الموظفون) ---
export function fetchEmployeesReport(date?: string) {
  const query = date ? `?date=${encodeURIComponent(date)}` : "";
  return fetchJSON<EmployeesDailyReportResponse>(`/api/employees/report${query}`);
}

export async function fetchEmployeeProfile(
  employeeId: string,
  date?: string
): Promise<EmployeeProfileResponse> {
  const query = date ? `?date=${encodeURIComponent(date)}` : "";
  const res = await fetch(
    `${API_BASE_URL}/api/employees/${encodeURIComponent(employeeId)}${query}`,
    {
      cache: "no-store",
    }
  );
  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`API Error (${res.status}): ${errorText}`);
  }
  return res.json() as Promise<EmployeeProfileResponse>;
}

export function updateEmployeeProfile(
  employeeId: string,
  payload: EmployeeProfileUpdate
) {
  return fetchJSON<EmployeeProfileResponse>(
    `/api/employees/${employeeId}/profile`,
    {
      method: "PUT",
      body: JSON.stringify(payload),
    }
  );
}

export async function uploadEmployeeAvatar(
  employeeId: string,
  file: File
): Promise<EmployeeProfileResponse> {
  const formData = new FormData();
  formData.append("file", file);

  const res = await fetch(
    `${API_BASE_URL}/api/employees/${employeeId}/avatar`,
    {
      method: "POST",
      body: formData,
    }
  );

  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`Upload Error (${res.status}): ${errorText}`);
  }

  return res.json() as Promise<EmployeeProfileResponse>;
}
export async function verifyExportPin(pin: string): Promise<{ ok: boolean }> {
  const res = await fetch(`${API_BASE_URL}/api/employees/verify-export-pin`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ pin }),
  });

  if (!res.ok) {
    let message = "الرمز السري غير صحيح";
    try {
      const data = await res.json();
      if (data?.detail) message = data.detail;
    } catch {
      // تجاهل خطأ قراءة النص
    }
    throw new Error(message);
  }

  return res.json() as Promise<{ ok: boolean }>;
}

export function saveDailyEmployeeRecords(payload: SaveDailyReportRequest) {
  return fetchJSON<EmployeesDailyReportResponse>(
    "/api/employees/daily-records",
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}