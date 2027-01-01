/** Các con số điều chỉnh được. Luật chơi đọc từ đây, không viết số thẳng vào mã. */
export const world = {
  /** Cạnh bản đồ, tính bằng ô. 256 cho 100 người, 128 cho đợt thử 20 người. */
  mapSize: 256,
  /** Cạnh một mảnh bản đồ, tính bằng ô. */
  chunkSize: 32,
  /** Nhịp mô phỏng và ghi dữ liệu. */
  tickMs: 1000,
  /** Ghi lỗi liên tục quá mốc này thì giờ thế giới dừng lại. */
  saveFailureLimitMs: 10_000,
} as const;

export const net = {
  /** Kết nối phải chào trong khoảng này, nếu không sẽ bị ngắt. */
  helloTimeoutMs: 5_000,
  /** Máy chủ kiểm tra kết nối còn sống. */
  heartbeatMs: 30_000,
  maxMessageBytes: 16 * 1024,
  /** Giới hạn lệnh mỗi kết nối. */
  commandsPerSecond: 10,
  commandBurst: 20,
  /** Vượt giới hạn chừng này lần thì ngắt kết nối. */
  rateLimitStrikes: 20,
  /** Trình duyệt: số lần đo giờ khi mới vào, và nhịp đo sau đó. */
  syncBurst: 5,
  syncBurstGapMs: 200,
  syncIntervalMs: 30_000,
  /** Không nhận được gì trong khoảng này sau khi gửi ping thì coi như đứt. */
  pongTimeoutMs: 5_000,
  reconnectDelaysMs: [1_000, 2_000, 4_000, 8_000, 15_000],
} as const;
