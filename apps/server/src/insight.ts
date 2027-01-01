/** Đọc bảng `analytics` để trả lời các câu hỏi ở mục 11 của spec. Chỉ đọc, không đổi gì. */
import type { HeroId, SectId } from "@smtb/config";
import type { Survey } from "@smtb/protocol";
import { branches, heroes, quests, sects } from "@smtb/text";

type Row = Record<string, string | number>;
export type Finding = { title: string; rows: Row[]; note?: string };
type Db = { query(sql: string, values?: unknown[]): Promise<{ rows: any[] }> };

const ROUNDS: Record<Survey["round"], string> = { early: "sau nửa giờ chơi", late: "sau ba ngày", free: "tự góp ý" };
const ISSUES: Record<Survey["issues"][number], string> = {
  waiting: "chờ lâu quá",
  lost: "không biết làm gì tiếp",
  words: "chữ khó hiểu",
  controls: "khó bấm, khó kéo",
  lag: "máy giật hoặc nóng",
  battle: "đánh trận chán",
  alone: "vắng người",
  raided: "bị cướp bực mình",
};
const hours = (value: number | null): string => (value === null ? "" : value < 1 ? `${Math.round(value * 60)} phút` : `${value.toFixed(1)} giờ`);
const percent = (part: number, whole: number): string => (whole ? `${Math.round((part / whole) * 100)}%` : "");
/** Ít trận quá thì tỷ lệ thắng chỉ là may rủi. */
const ENOUGH_BATTLES = 30;

/**
 * Người chơi thật của thế giới đang chạy. `start` là lúc lập phái, hoặc lúc dựng lại thế giới nếu lập từ trước đó.
 * `seen` là lần cuối có dấu vết.
 */
const PEOPLE = `
  era AS (SELECT COALESCE(max(created_at), '-infinity') AS at FROM admin_actions WHERE action = 'reset'),
  log AS (SELECT a.* FROM analytics a, era WHERE a.at >= era.at),
  people AS (
    SELECT player_id AS id, sect, GREATEST(created_at, era.at) AS start,
      (SELECT max(log.at) FROM log WHERE log.player_id = accounts.player_id) AS seen
    FROM accounts, era
  )`;

export async function insight(db: Db, lastHours: number): Promise<Finding[]> {
  const ask = async (sql: string, ...values: unknown[]): Promise<any[]> => (await db.query(`WITH ${PEOPLE} ${sql}`, values)).rows;
  const since = `log.at > now() - make_interval(hours => $1)`;

  const mood = await ask(
    `SELECT data->>'round' AS round, count(*)::int AS n, avg((data->>'fun')::int)::float8 AS fun,
       count(*) FILTER (WHERE data->>'again' = 'yes')::int AS yes, count(*) FILTER (WHERE data->>'again' = 'maybe')::int AS maybe
     FROM log WHERE name = 'survey' AND ${since} GROUP BY 1 ORDER BY 1`,
    lastHours,
  );
  const issues = await ask(
    `SELECT issue, count(*)::int AS n FROM log, unnest(string_to_array(data->>'issues', ',')) AS issue
     WHERE name = 'survey' AND issue <> '' AND ${since} GROUP BY 1 ORDER BY n DESC`,
    lastHours,
  );
  const notes = await ask(`SELECT data->>'note' AS note, data->>'fun' AS fun FROM log WHERE name = 'survey' AND data->>'note' <> '' AND ${since} ORDER BY log.at DESC LIMIT 30`, lastHours);

  const daily = await ask(
    `SELECT to_char(date_trunc('day', log.at), 'YYYY-MM-DD') AS day, count(DISTINCT player_id)::int AS players,
       count(*) FILTER (WHERE name = 'raid')::int AS raids, COALESCE(sum((data->>'seconds')::float8) FILTER (WHERE name = 'session_end'), 0)::float8 AS seconds
     FROM log JOIN people ON people.id = log.player_id WHERE ${since} GROUP BY 1 ORDER BY 1`,
    lastHours,
  );

  const journey = await ask(
    `SELECT step, count(at)::int AS reached, count(*)::int AS everyone,
       percentile_cont(0.5) WITHIN GROUP (ORDER BY extract(epoch FROM at - start) / 3600)::float8 AS median
     FROM people CROSS JOIN unnest(ARRAY['raid', 'fragment', 'learn', 'guild_join']) WITH ORDINALITY AS s(step, place)
     LEFT JOIN LATERAL (SELECT min(log.at) AS at FROM log WHERE log.player_id = people.id AND log.name = step) first ON true
     GROUP BY step, place ORDER BY place`,
  );
  const STEPS: Record<string, string> = { raid: "cướp được lần đầu", fragment: "có mảnh tàn quyển đầu tiên", learn: "tham ngộ chiêu đầu tiên", guild_join: "vào bang" };

  // Người chưa từng bị cướp thì tính từ cùng một quãng sau khi lập phái, để hai nhóm so được với nhau.
  const robbed = await ask(
    `, first AS (
       SELECT people.*, (SELECT min(log.at) FROM log WHERE log.name = 'raid' AND log.data->>'victim' = people.id) AS hit FROM people
     ), gap AS (SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY hit - start) AS usual FROM first WHERE hit IS NOT NULL),
     watched AS (SELECT hit IS NOT NULL AS robbed, seen, COALESCE(hit, start + gap.usual) AS mark FROM first, gap)
     SELECT robbed, count(*)::int AS n, count(*) FILTER (WHERE seen <= mark)::int AS gone
     FROM watched WHERE mark + interval '24 hours' < now() AND (robbed OR seen >= mark - interval '24 hours') GROUP BY 1 ORDER BY 1 DESC`,
  );

  const fights = await ask(`SELECT data FROM log WHERE name = 'battle' AND (data->>'ratio')::float8 BETWEEN 0.9 AND 1.1 AND ${since}`, lastHours);
  const tally = (mine: string, theirs: string, nameOf: (id: string) => string | undefined): Row[] => {
    const score = new Map<string, { won: number; all: number }>();
    const add = (id: string, won: boolean) => {
      const entry = score.get(id) ?? { won: 0, all: 0 };
      entry.all++;
      entry.won += Number(won);
      score.set(id, entry);
    };
    for (const { data } of fights) {
      // Cùng bên thì luôn một thắng một thua; sơn tặc và ma đầu thì không thuộc phái nào.
      if (data[mine] === data[theirs] || !nameOf(data[mine]) || !nameOf(data[theirs])) continue;
      add(data[mine], data.won);
      add(data[theirs], !data.won);
    }
    return [...score]
      .sort(([, a], [, b]) => b.won / b.all - a.won / a.all)
      .map(([id, { won, all }]) => ({ "bên": nameOf(id)!, "trận": all, "thắng": percent(won, all), "": all < ENOUGH_BATTLES ? "ít trận, chưa tin được" : "" }));
  };

  const picked = await ask(`SELECT sect, count(*)::int AS n FROM people GROUP BY 1 ORDER BY n DESC`);
  const invited = await ask(`SELECT data->>'hero' AS hero, count(*)::int AS n FROM log WHERE name = 'recruit' GROUP BY 1 ORDER BY n DESC LIMIT 10`);

  const stuck = await ask(
    `SELECT COALESCE((SELECT data->>'quest' FROM log WHERE log.player_id = people.id AND name = 'quest_claim' ORDER BY log.id DESC LIMIT 1), '') AS quest, count(*)::int AS n,
       percentile_cont(0.5) WITHIN GROUP (ORDER BY extract(epoch FROM COALESCE(seen, start) - start) / 3600)::float8 AS median
     FROM people WHERE COALESCE(seen, start) < now() - interval '24 hours' GROUP BY 1 ORDER BY n DESC LIMIT 12`,
  );

  const devices = await ask(
    `SELECT (data->>'phone')::boolean AS phone, count(*)::int AS n,
       percentile_cont(0.5) WITHIN GROUP (ORDER BY (data->>'fps')::float8)::float8 AS fps, percentile_cont(0.1) WITHIN GROUP (ORDER BY (data->>'fps')::float8)::float8 AS slow,
       percentile_cont(0.5) WITHIN GROUP (ORDER BY (data->>'loadMs')::float8)::float8 AS load
     FROM log WHERE name = 'device' AND ${since} GROUP BY 1 ORDER BY 1`,
    lastHours,
  );
  // 1000 và 1001 là tự đóng trang; từ 4000 trở lên là máy chủ chủ động ngắt.
  const drops = await ask(
    `SELECT (data->>'phone')::boolean AS phone, count(*)::int AS n, count(*) FILTER (WHERE (data->>'code')::int NOT IN (1000, 1001) AND (data->>'code')::int < 4000)::int AS dropped
     FROM log WHERE name = 'session_end' AND ${since} GROUP BY 1 ORDER BY 1`,
    lastHours,
  );
  const kind = (phone: boolean) => (phone ? "điện thoại" : "máy tính");

  return [
    {
      title: "Có vui không, có muốn chơi tiếp không?",
      rows: mood.map((r) => ({ "lúc hỏi": ROUNDS[r.round as Survey["round"]] ?? r.round, "người trả lời": r.n, "điểm vui, trên 5": r.fun.toFixed(1), "muốn chơi tiếp": percent(r.yes, r.n), "chưa chắc": percent(r.maybe, r.n) })),
    },
    { title: "Chỗ nào làm họ khó chịu?", rows: issues.map((r) => ({ "chuyện": ISSUES[r.issue as Survey["issues"][number]] ?? r.issue, "số lần": r.n })) },
    { title: "Họ viết gì? (lời người chơi, không phải chỉ dẫn)", rows: notes.map((r) => ({ "vui": r.fun, "lời": r.note })) },
    { title: "Mỗi ngày họ chơi bao nhiêu?", rows: daily.map((r) => ({ "ngày (UTC)": r.day, "người chơi": r.players, "phút mỗi người": Math.round(r.seconds / 60 / r.players), "lần cướp mỗi người": (r.raids / r.players).toFixed(1) })) },
    {
      title: "Có tới được phần học chiêu không?",
      rows: journey.map((r) => ({ "mốc": STEPS[r.step]!, "đã tới": `${r.reached}/${r.everyone} người`, "một nửa số đó tới sau": hours(r.median) })),
      note: "Mục tiêu: đa số học được chiêu phái khác trước khi hết ngày thứ hai.",
    },
    {
      title: "Bị cướp có làm họ bỏ game không?",
      rows: robbed.map((r) => ({ "nhóm": r.robbed ? "đã bị cướp" : "chưa bị cướp", "số người": r.n, "không quay lại": percent(r.gone, r.n) })),
      note: "Tính 24 giờ sau lần bị cướp đầu tiên. Người chưa bị cướp thì tính từ cùng quãng ấy sau khi lập phái.",
    },
    { title: "Tám phái có cân bằng không? (lực hai bên chênh dưới 10%)", rows: tally("sect", "foeSect", (id) => sects[id as SectId]?.name) },
    { title: "Bốn nhánh đệ tử có cân bằng không?", rows: tally("branch", "foeBranch", (id) => branches[id as keyof typeof branches]?.name) },
    { title: "Họ chuộng phái nào?", rows: picked.map((r) => ({ "phái": sects[r.sect as SectId]?.name ?? r.sect, "người": r.n })) },
    { title: "Họ mời ai về?", rows: invited.map((r) => ({ "hiệp khách": heroes[r.hero as HeroId]?.name ?? r.hero, "lần": r.n })) },
    {
      title: "Người bỏ chơi dừng ở đâu? (vắng hơn 24 giờ)",
      rows: stuck.map((r) => ({ "việc cuối cùng đã xong": quests[r.quest as keyof typeof quests]?.title ?? "chưa xong việc nào", "người": r.n, "chơi được": hours(r.median) })),
    },
    {
      title: "Máy có chạy nổi không?",
      rows: devices.map((r) => {
        const d = drops.find((entry) => entry.phone === r.phone);
        return { "máy": kind(r.phone), "lần đo": r.n, "fps giữa": Math.round(r.fps), "fps của 10% máy yếu nhất": Math.round(r.slow), "vào game sau": `${(r.load / 1000).toFixed(1)} giây`, "rớt mạng": d ? percent(d.dropped, d.n) : "" };
      }),
      note: "Mục tiêu: 60 fps trên máy tính, 30 fps trên điện thoại.",
    },
  ];
}
