/** Mọi chữ hiện cho người chơi nằm ở đây. */
export const text = {
  title: "Sơn Môn Tranh Bá",
  worldTime: "Giờ giang hồ",
  worldDay: (day: number) => `Ngày ${day}`,
  status: {
    connecting: "Đang kết nối",
    online: "Trực tuyến",
    reconnecting: "Đang nối lại",
    outdated: "Bản cũ",
    replaced: "Mở ở nơi khác",
    unauthorized: "Chưa đăng nhập",
  },
  reconnecting: "Mất kết nối với máy chủ. Đang tự nối lại…",
  outdated: "Game đã có bản mới.",
  reload: "Tải lại trang",
  paused: "Giờ giang hồ đang tạm dừng để bảo trì.",
  noWebgl: "Trình duyệt này không hỗ trợ WebGL 2 nên không vẽ được bản đồ. Hãy cập nhật trình duyệt hoặc thử máy khác.",
};
