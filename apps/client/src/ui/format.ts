/** 90061 giây → `{ day: 2, time: "01:01:01" }`. Ngày đầu tiên là ngày 1. */
export function splitWorldTime(totalSeconds: number): { day: number; time: string } {
  const pad = (n: number) => String(n).padStart(2, "0");
  const inDay = totalSeconds % 86_400;
  return {
    day: Math.floor(totalSeconds / 86_400) + 1,
    time: `${pad(Math.floor(inDay / 3600))}:${pad(Math.floor((inDay % 3600) / 60))}:${pad(inDay % 60)}`,
  };
}
