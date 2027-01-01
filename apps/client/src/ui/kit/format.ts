/** 1.234 → "1.234"; 12.345 → "12,3K"; 1.234.567 → "1,2M". */
export function compact(n: number): string {
  const value = Math.floor(n);
  if (value < 10_000) return value.toLocaleString("vi-VN");
  const [div, unit] = value < 1_000_000 ? [1_000, "K"] : [1_000_000, "M"];
  const scaled = value / div;
  // Cắt bớt chứ không làm tròn lên, để không hiện nhiều hơn số thật đang có.
  return (scaled < 100 ? Math.floor(scaled * 10) / 10 : Math.floor(scaled)).toLocaleString("vi-VN") + unit;
}
export const full = (n: number): string => Math.floor(n).toLocaleString("vi-VN");
export const percent = (share: number): string => `${Math.round(share * 100)}%`;

/** Số giây còn lại → "2 ngày 3 giờ", "1:02:03", "4:05". */
export function duration(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  const pad = (n: number) => String(n).padStart(2, "0");
  if (s >= 86_400) return `${Math.floor(s / 86_400)} ngày ${Math.floor((s % 86_400) / 3600)} giờ`;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`;
}

/** Cho chỗ hẹp: trên một giờ thì bỏ giây, ví dụ "4g23". */
export const shortDuration = (seconds: number): string =>
  seconds < 3600 ? duration(seconds) : seconds < 86_400 ? `${Math.floor(seconds / 3600)}g${String(Math.floor((seconds % 3600) / 60)).padStart(2, "0")}` : `${Math.floor(seconds / 86_400)} ngày`;

/** Cách đây bao lâu: "vừa xong", "5 phút trước". */
export function ago(seconds: number): string {
  if (seconds < 60) return "vừa xong";
  if (seconds < 3600) return `${Math.floor(seconds / 60)} phút trước`;
  if (seconds < 86_400) return `${Math.floor(seconds / 3600)} giờ trước`;
  return `${Math.floor(seconds / 86_400)} ngày trước`;
}

/** 90061 giây → `{ day: 2, time: "01:01:01" }`. Ngày đầu tiên là ngày 1. */
export function splitWorldTime(totalSeconds: number): { day: number; time: string } {
  const pad = (n: number) => String(n).padStart(2, "0");
  const inDay = totalSeconds % 86_400;
  return {
    day: Math.floor(totalSeconds / 86_400) + 1,
    time: `${pad(Math.floor(inDay / 3600))}:${pad(Math.floor((inDay % 3600) / 60))}:${pad(inDay % 60)}`,
  };
}
