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
