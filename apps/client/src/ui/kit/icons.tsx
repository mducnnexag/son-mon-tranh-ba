import type { BuildingId, ItemId } from "@smtb/config";

/** Bộ biểu tượng vẽ tay của game, nét 2 đơn vị trên lưới 24. Thêm biểu tượng mới vào đây. */
const paths = {
  // Tài nguyên
  food: '<path d="M12 21V8M12 12c-4 0-5-3-5-5 3 0 5 2 5 5Zm0 0c4 0 5-3 5-5-3 0-5 2-5 5Zm0 6c-4 0-5-3-5-5 3 0 5 2 5 5Zm0 0c4 0 5-3 5-5-3 0-5 2-5 5ZM12 7c-2-2-1-4 0-5 1 1 2 3 0 5Z"/>',
  wood: '<path d="M4 9.5 16 4l4 2.5v6L8 19l-4-2.5Z"/><circle cx="6.5" cy="14" r="2.6"/><path d="M9 11l9-4"/>',
  iron: '<path d="m4 16 3-9 6-3 6 5 1 8-7 4-7-1Z"/><path d="m7 7 5 5 7-3M12 12l1 9"/>',
  silver: '<path d="M2 9c1 7 4 10 10 10s9-3 10-10c-3 1-5 2-6 3a5.500 5.500 0 0 1-8 0C7 11 5 10 2 9Z"/><path d="M7.500 11.500C7.500 7.500 9.500 5 12 5s4.500 2.500 4.500 6.500"/>',
  // Điều hướng
  map: '<path d="m3 6 6-2 6 2 6-2v14l-6 2-6-2-6 2ZM9 4v14M15 6v14"/>',
  home: '<path d="M3 10c4 0 7-3 9-6 2 3 5 6 9 6M6 10v9h12v-9M10 19v-5h4v5"/>',
  quest: '<path d="M6 3h11v15a3 3 0 0 0 3 3H8a3 3 0 0 1-3-3v-2h9"/><path d="M9 8h5M9 12h5"/>',
  hero: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-5 3.500-8 8-8s8 3 8 8M7 6c2-5 8-5 10 0"/>',
  guild: '<path d="M6 21V3M6 4h12l-3 4 3 4H6"/>',
  activity: '<path d="m12 3 2.500 6.500L21 12l-6.500 2.500L12 21l-2.500-6.500L3 12l6.500-2.500Z"/>',
  bag: '<path d="M8 8c-4 3-5 6-5 8a5 5 0 0 0 5 5h8a5 5 0 0 0 5-5c0-2-1-5-5-8ZM8 8h8M9 8 7 3h10l-2 5"/>',
  report: '<path d="M4 5h16v14H4Z"/><path d="m4 6 8 7 8-7"/>',
  chat: '<path d="M4 5h16v11H11l-5 4v-4H4Z"/><path d="M8 9h8M8 12h5"/>',
  ranking: '<path d="M4 21v-7h5v7M9 21V6h6v15M15 21V11h5v10Z"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l2.800 2.800M16.200 16.200 19 19M19 5l-2.800 2.800M7.800 16.200 5 19"/>',
  // Hành động
  attack: '<path d="M4 4l12 12M4 4v4M4 4h4M20 4 8 16M20 4v4M20 4h-4M13 19l6-6M5 13l6 6M17 17l3 3M7 17l-3 3"/>',
  gather: '<path d="M4 9c5-6 11-6 16 0-5-2-11-2-16 0ZM12 6v15"/>',
  scout: '<path d="M2 12c3-5 6-7 10-7s7 2 10 7c-3 5-6 7-10 7s-7-2-10-7Z"/><circle cx="12" cy="12" r="3"/>',
  reinforce: '<path d="M12 3 4 6v6c0 5 3 7.500 8 9 5-1.500 8-4 8-9V6Z"/><path d="M12 8v8M8 12h8"/>',
  rally: '<path d="M5 21V4l7 3 7-3v11l-7 3-7-3"/>',
  escort: '<path d="M4 13c0-5 3-9 7-9s7 4 7 9ZM2 13h17l3-4M11 4v9"/><circle cx="8" cy="17.500" r="3.500"/><circle cx="16.500" cy="18.500" r="2.500"/>',
  back: '<path d="M10 5 4 11l6 6M4 11h10a6 6 0 0 1 0 12"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  check: '<path d="m5 13 4.500 4.500L19 7"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  arrow: '<path d="m9 5 7 7-7 7"/>',
  lock: '<path d="M6 11h12v9H6ZM8 11V8a4 4 0 0 1 8 0v3"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.500v.1"/>',
  // Trạng thái
  time: '<path d="M6 3h12M6 21h12M7 3c0 5 10 5 10 9s-10 4-10 9M17 3c0 5-10 5-10 9s10 4 10 9"/>',
  power: '<path d="M13 2 5 13h6l-1 9 9-12h-6Z"/>',
  shield: '<path d="M12 3 4 6v6c0 5 3 7.500 8 9 5-1.500 8-4 8-9V6Z"/>',
  infamy: '<path d="M5 11a7 7 0 1 1 14 0c0 3-1 4-2 5v4H7v-4c-1-1-2-2-2-5Z"/><path d="M9 11v1M15 11v1M10 20v-2M14 20v-2"/>',
  warning: '<path d="M12 3 2 20h20Z"/><path d="M12 10v4M12 17v.1"/>',
  fragment: '<path d="M6 3h12l-2 5 2 4-3 4 1 5H6l2-6-2-4 2-3Z"/><path d="M10 8h4M10 12h4"/>',
  troops: '<circle cx="8" cy="8" r="3"/><circle cx="16.500" cy="9" r="2.500"/><path d="M2 20c0-4 2.500-7 6-7s6 3 6 7M15 13c3.500 0 6 2.500 6 6"/>',
  wounded: '<path d="M4 9h16v7H4ZM12 6v13M8 12.500h8"/>',
  // Nhánh đệ tử: khiên, kiếm, phi tiêu, máy bắn đá. Bốn hình khác hẳn nhau để người mù màu phân biệt được.
  guard: '<path d="M12 3 5 5.500V12c0 4.500 3 7 7 9 4-2 7-4.500 7-9V5.500Z"/><path d="M12 3v18M5 11h14"/>',
  swift: '<path d="M20 3 9 14M20 3l-1 5L10 17l-3-3 9-9ZM6 15l3 3M7.500 16.500 4 20"/>',
  ranged: '<path d="m12 2 2.500 7.500L22 12l-7.500 2.500L12 22l-2.500-7.500L2 12l7.500-2.500Z"/><circle cx="12" cy="12" r="1.500"/>',
  siege: '<circle cx="6.500" cy="18.500" r="3"/><circle cx="17.500" cy="18.500" r="3"/><path d="M3 15h18M7 15 17.500 4.500M11.500 10.500 15 15M14.500 2.500l5 5"/>',
  // Trên bản đồ: bẫy, tháp canh, lá che quân mai phục, búa phá tháp
  trap: '<path d="M3 20h18M4 20l2.500-7L9 20l3-9 3 9 2.500-7L20 20"/><path d="M4 7c4-4 12-4 16 0"/>',
  tower: '<path d="M4.500 7.500c3.500-.3 6-2 7.500-5 1.500 3 4 4.700 7.500 5M7.500 8v5h9V8M8.500 13 6 21.500M15.500 13l2.500 8.500M7.500 17.500h9"/>',
  ambush: '<path d="M4 20C3 10 9 4 21 3.500 20.500 15 14 20.500 6.500 18.500M3 21.500 14 10.500"/>',
  sword: '<path d="M12 2 14.200 5.500V14.500H9.800V5.500Z"/><path d="M7 14.500h10v2.500H7ZM11 17h2v4.500h-2Z"/>',
  fist: '<path d="M7.500 15h9.500l-.7 7H8.200Z"/><path d="M4 8.300C3.900 4.900 7.200 4.200 8.200 5.500 9 3.700 11.700 3.700 12.300 5.300 13.300 3.800 16 4 16.300 5.700 17.700 4.700 20.200 5.600 20.200 8.400V14.300C18.700 17 5.700 17 4.500 14.300Z"/><path d="M8.200 5.500V9M12.300 5.300V9.200M16.300 5.700V9.500M4 10.300C8.500 9.500 13 9.700 14.300 11.200 14.700 13 12.800 13.600 10.500 13.300H4.300"/>',
  hammer: '<path d="M4 5h11v6H4ZM15 6.500l4.500 1.500L15 9.500M9.500 11v10.500"/>',
  incense: '<path d="M5 15h14l-2 6H7ZM9 15V7M12 15V4M15 15V8"/><path d="M12 4c-2-1 1-2 0-3"/>',
  resin: '<path d="M4 15h16l-2 6H6ZM7 15c0-4 2-6 5-6s5 2 5 6M12 9V6c-2-1 2-3 0-5"/>',
  pill: '<circle cx="12" cy="14" r="6.500"/><path d="M9 12c.5-1.500 1.500-2 3-2M9 4.500 12 7l3-2.500"/>',
  elixir: '<path d="M9 3h6v4c3 1.500 5 4 5 7a8 7.500 0 0 1-16 0c0-3 2-5.500 5-7ZM8 3h8M4.500 13h15"/>',
  chest: '<path d="M3 11c0-4 2-6 5-6h8c3 0 5 2 5 6v9H3ZM3 11h18M10 11v4h4v-4"/>',
  tablet: '<path d="M6 21V8l6-5 6 5v13ZM9.500 11h5M12 11v6M9.500 17h5"/>',
  token: '<path d="M8 6h8l2 4-2 11H8L6 10ZM12 6V2M10 2h4M10 12l2-2 2 2M12 10v7"/>',
  // Tín Vật: ngọc bội có tua. Khách Điếm: đèn lồng trước quán.
  jade: '<path d="M12 1.500V4"/><circle cx="12" cy="9.500" r="5.500"/><circle cx="12" cy="9.500" r="1.800"/><path d="M12 15v2.500M9.500 22.500l1-5h3l1 5M12 18.500v4"/>',
  inn: '<path d="M12 1.500V5M8 5h8M7.500 5.500c-3.500 2.500-3.500 8 0 10.500h9c3.500-2.500 3.500-8 0-10.500M8 16h8M12 16v6M10 6c-1.300 3-1.300 7 0 10M14 6c1.300 3 1.300 7 0 10"/>',
  bond: '<circle cx="8.500" cy="12" r="5.500"/><circle cx="15.500" cy="12" r="5.500"/>',
  blank: '<path d="M6 3h12l-2 5 2 4-3 4 1 5H6l2-6-2-4 2-3Z"/><path d="M10.500 9.500c0-2 3.500-2 3.500 0 0 1.500-2 1.500-2 3M12 15.500v.1"/>',
  // Công trình
  hall: '<path d="M12 2v2M3 11c4-.5 7-2.500 9-7 2 4.500 5 6.500 9 7M5.500 11v9h13v-9M9.500 20v-5h5v5"/>',
  dummy: '<path d="M12 21V7M5 11h14M9 21h6"/><circle cx="12" cy="5" r="2.500"/>',
  mortar: '<path d="M4 11h16c0 5-3 8-8 8s-8-3-8-8ZM9 21h6M14 11l4-8"/>',
  book: '<path d="M5 4h13v16H5ZM8 4v16M11 8h4M11 12h4"/>',
  gate: '<path d="M2 8c4 0 8-1.500 10-4 2 2.500 6 4 10 4M5 8v13M19 8v13M5 12h14M9 21v-6h6v6"/>',
  // Khác
  more: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  locate: '<circle cx="12" cy="12" r="6"/><path d="M12 2v6M12 16v6M2 12h6M16 12h6"/>',
  expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  copy: '<path d="M8 8h12v12H8Z"/><path d="M16 8V4H4v12h4"/>',
  sound: '<path d="M4 9h4l5-4v14l-5-4H4Z"/><path d="M16.500 9c1.500 1.500 1.500 4.500 0 6M19 6.500c3 3 3 8 0 11"/>',
  key: '<circle cx="8" cy="15" r="4.500"/><path d="m11.500 11.500 8-8M16 7l3 3M13.500 9.500l2 2"/>',
  exit: '<path d="M14 4H5v16h9M10 12h11M17 8l4 4-4 4"/>',
  player: '<circle cx="12" cy="8" r="4.500"/><path d="M3.500 21c0-5 3.500-7.500 8.500-7.500s8.500 2.500 8.500 7.500Z"/>',
  morale: '<path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 2 3 4 1-2 1.500-5 1-9Z"/>',
  star: '<path d="m12 3 2.700 5.800 6.300.800-4.600 4.300 1.200 6.300L12 17.100 6.400 20.200l1.200-6.300L3 9.600l6.300-.8Z"/>',
} as const;
export type IconName = keyof typeof paths;

export const itemIcons: Record<ItemId, IconName> = {
  speed_5m: "incense",
  speed_1h: "resin",
  xp_small: "pill",
  xp_big: "elixir",
  res_pack: "chest",
  shield_8h: "tablet",
  relocate: "token",
  fragment_any: "blank",
  token: "jade",
};

export const buildingIcons: Record<BuildingId, IconName> = {
  main_hall: "hall",
  farm: "food",
  lumber: "wood",
  mine: "gather",
  training: "dummy",
  clinic: "mortar",
  library: "book",
  wall: "gate",
};
/** Màu in kèm biểu tượng công trình. */
export const buildingTones: Record<BuildingId, string> = {
  main_hall: "var(--son)",
  farm: "var(--food)",
  lumber: "var(--wood)",
  mine: "var(--iron)",
  training: "var(--son)",
  clinic: "var(--dong)",
  library: "var(--cham)",
  wall: "var(--hoe)",
};

/**
 * `tone`: thêm một mảng màu in lệch dưới nét mực, như tranh khắc gỗ. `solid`: tô đặc bằng màu chữ.
 * Có `label` thì trình đọc màn hình sẽ đọc.
 */
export function Icon({ name, label, solid, tone }: { name: IconName; label?: string | undefined; solid?: boolean; tone?: string }) {
  const body = paths[name];
  return (
    <svg
      class="icon"
      viewBox="0 0 24 24"
      fill={solid ? "currentColor" : "none"}
      stroke="currentColor"
      stroke-width="2"
      stroke-linejoin="round"
      stroke-linecap="round"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      style={tone ? { "--tone": tone } : undefined}
      dangerouslySetInnerHTML={{
        __html: tone ? `<g transform="translate(1.6 1.4)" style="fill:var(--tone);stroke:var(--tone);stroke-width:1">${body}</g><g stroke-width="1.700">${body}</g>` : body,
      }}
    />
  );
}
