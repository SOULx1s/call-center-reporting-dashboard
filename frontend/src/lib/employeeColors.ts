export const TEAM_LEADER_COLOR = "#f59e0b"; // ذهبي للتيم ليدر (Baqer Salah)

const COLOR_BY_EXISTING_ID: Record<string, string> = {
  "team-leader": "#f59e0b", // Baqer Salah
  emp_14: "#ab1514",        // Jafar Saad
  emp_20: "#8d4b1a",        // Mustafa Abdulrazzaq
  emp_01: "#544a48",        // Tabarak Mohammed
  emp_13: "#6dcc9e",        // Mariam Haider Abbas
  emp_11: "#ddcbed",        // Aya Safaa
  emp_08: "#b9732a",        // Duha Abdulqader
  emp_06: "#1d6380",        //"mariam mahmoud shaker"
  emp_12: "#f543e5",        // Mariam Hussam
  emp_09: "#4a8de9",        // Ali Amer
  emp_05: "#8d2d9c",        // Mariam Haider
  emp_17: "#d59c99",        // Khulood Hisham
  emp_2: "#41f527",        // Samir Waleed
  emp_18: "#b23a2d",        // Najat Bashar
  emp_3: "#39abd2",        // Abdulrahman
  emp_7: "#054e8d",        // Farooq Fuad
  emp_4: "#f8e210",        // Ali Qasim
  emp_19: "#87CEEB",        // Taha Jassim
  emp_10: "#8d71cc",        // Fatima Mati
  emp_21: "#197b4e",        // Abdulaziz Basim

};

const COLOR_BY_NAME: Record<string, string> = {
  "baqer salah": "#f59e0b",
  "tabarak mohammed abboud": "#544a48",
  "tabarak mohammed": "#544a48",
  "samir waleed mohammed": "#41f527",
  "samir waleed": "#41f527",
  abdulrahman: "#39abd2",
  "abdulaziz basim": "#197b4e",
  "ali qasim": "#f8e210",
  "mariam haider": "#8d2d9c",
  "mariam mahmoud shaker": "#1d6380",
  "mustafa abdulrazzaq": "#8d4b1a",
  "farooq fuad": "#054e8d",
  "rabab jafar": "#bacfdb",
  "noor majeed": "#f7b5c0",
  "duha abdulqader": "#b9732a",
  "najwa rasheed": "#f8b3b2",
  "ali amer": "#4a8de9",
  "fatima mati": "#8d71cc",
  "aya safaa": "#ddcbed",
  "mariam hussam": "#f543e5",
  "najat bashar": "#b23a2d",
  "qamar saleh": "#8db7e2",
  "mariam haider abbas": "#6dcc9e",
  "jafar saad": "#ab1514",
  "khulood hisham": "#d59c99",
  "Taha Jassim" : "#87CEEB",
  "Maher Haidar" : "#197b4e"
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