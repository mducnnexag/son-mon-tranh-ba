# Kiểm tra model 3D

Mỗi model phải qua **cả hai bước**: đo bằng OpenCV, rồi xem bằng mắt. Máy đo tìm ra lỗi mắt dễ bỏ sót, như mặt lưng bị thiếu. Mắt quyết định những gì máy không biết, như đẹp hay chưa, có đúng tính cách nhân vật không.

Cách chạy: [tools/model-check](../tools/model-check/README.md).

## Đo bằng OpenCV

| Phép đo | Cách đo | Đạt khi |
| --- | --- | --- |
| Mặt lộn ngược | Tô đỏ mặt sau của tam giác, đếm phần đỏ nhìn thấy từ 8 hướng | Không quá 0,4% bóng |
| Mảnh lơ lửng | Tách các mảnh rời trong bóng, chỉ tính khi hướng nào cũng thấy rời | Không có |
| Bóng dáng dễ lẫn | Thu bóng về 40 điểm ảnh, đo phần trùng nhau giữa các model cùng nhóm | Trùng không quá 86% |
| Ba phái khác màu | Gom màu thành 4 cụm trong không gian Lab, đo khoảng cách giữa ba phái | Lệch ít nhất 12 |
| Chìm vào nền | So màu viền với nền cỏ, rừng, đất, đá | Lệch ít nhất 12 |
| Cỡ lớn dần | So diện tích bóng của cỡ 1, 2, 3 | Cỡ sau to hơn ít nhất 1,25 lần |
| Sáng tối | Phân bố độ sáng | Không phẳng lì, không cháy trắng, không đen kịt |

## Xem bằng mắt

Xem bảng ảnh ở cỡ lớn lẫn cỡ thật trong game, rồi trả lời:

1. Không có chữ, có nhận ra đây là ai, công trình gì, thuộc phái nào không?
2. Dáng có cân đối, vũ khí và mái có đọc rõ không?
3. Màu có đúng bảng màu tranh Đông Hồ và hợp với cảnh xung quanh không?
4. Chỗ máy nghi ngờ là lỗi thật hay cố ý?

## Kết quả

### Lượt 1 · 1 thg 1, 2027 · 12 đệ tử

Đo lúc model còn đang làm.

| Phép đo | Số lượt đo | Không đạt |
| --- | --- | --- |
| Mặt lộn ngược | 12 | 4 |
| Mảnh lơ lửng | 12 | 0 |
| Bóng dáng dễ lẫn | 12 | 0 |
| Ba phái khác màu | 9 | 1 |
| Chìm vào nền | 48 | 0 |
| Sáng tối | 12 | 2 |

| Chỗ nghi ngờ | Xem bằng mắt | Việc cần làm |
| --- | --- | --- |
| Hộ Pháp Thiếu Lâm: 13% là mặt sau | Lỗi thật: khiên rỗng lưng, chỉ thấy khi nhìn từ phía sau | Thêm mặt lưng |
| Ba đệ tử Thiếu Lâm và Ám Khí Hoa Sơn: viền đỏ mảnh ở đỉnh đầu | Lỗi nhỏ, khó thấy khi chơi | Bịt mặt hở |
| Hộ Pháp và Ám Khí Minh Giáo: đen kịt | Đúng là thành một khối đen khi nhìn từ sau | Nâng màu than, thêm mảng son ở lưng |
| Hộ Pháp Thiếu Lâm và Minh Giáo: màu gần nhau | Nhìn từ trước cả hai đều thiên về đỏ | Thêm vàng cho Thiếu Lâm |
| Máy không báo | Mặt người dưới nón ngả xám như đá | Giữ vùng tối ấm hơn |

Lượt đo đầu tiên báo nhầm lưỡi kiếm là mặt lộn ngược, vì hai mặt của lưỡi trùng nhau. Công cụ đã được sửa để bỏ qua trường hợp này.
