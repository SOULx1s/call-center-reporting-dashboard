export const TEAM_LEADER_COLOR = "#f59e0b"; // ذهبي للتيم ليدر (Baqer Salah)

const COLOR_BY_EXISTING_ID: Record<string, string> = {
  "team-leader": "#f59e0b", 
  emp_14: "#ab1514",        
    

};

const COLOR_BY_NAME: Record<string, string> = {
  "ssfhnyfgbg": "#f59e0b",


};

export function getEmployeeHexColor(id: string, name?: string): string {
  if (name) {
    const normalized = name.trim().toLowerCase();
    if (COLOR_BY_NAME[normalized]) return COLOR_BY_NAME[normalized];
  }
  if (COLOR_BY_EXISTING_ID[id]) return COLOR_BY_EXISTING_ID[id];
  return "#3b82f6";
}

export function hexToRgbString(hex: string): string {
  const clean = hex.replace("#", "");
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  const num = parseInt(full, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `${r}, ${g}, ${b}`;
}