# Kiểm tra model 3D

Mỗi model phải qua **cả hai bước**: đo bằng OpenCV, rồi xem bằng mắt. Máy đo tìm ra lỗi mắt dễ bỏ sót, như mặt lưng bị thiếu. Mắt quyết định những gì máy không biết, như đẹp hay chưa, có đúng tính cách nhân vật không.

Cách chạy: [tools/model-check](../tools/model-check/README.md).

## Đo bằng OpenCV

| Phép đo | Cách đo | Đạt khi |
| --- | --- | --- |
| Mặt lộn ngược | Tô đỏ mặt sau của tam giác, đếm phần đỏ nhìn thấy từ 8 hướng | Không quá 0,4% bóng |
| Mảnh lơ lửng | Tách các mảnh rời trong bóng, chỉ tính khi hướng nào cũng thấy rời | Không có |
| Ngân sách tam giác | Đếm tam giác của từng bản, so với `apps/client/src/models/budget.ts` | Không vượt |
| Bản xa giống bản gần | Thu bóng hai bản về 40 điểm ảnh, đặt chồng lên nhau ở 8 hướng | Trùng ít nhất 90% ở mọi hướng |
| Bóng dáng dễ lẫn | Thu bóng về 40 điểm ảnh, đo phần trùng nhau giữa các model cùng nhóm | Trùng không quá 86% |
| Các phái khác nhau | Gom màu thành 4 cụm trong không gian Lab, rồi so từng cặp phái | Lệch màu ít nhất 12, hoặc bóng trùng không quá 75% |
| Chìm vào nền | So màu viền với nền cỏ, rừng, đất, đá | Lệch ít nhất 12 |
| Cỡ lớn dần | So diện tích bóng của cỡ 1, 2, 3 | Cỡ sau to hơn ít nhất 1,25 lần |
| Sáng tối | Phân bố độ sáng | Không phẳng lì, không cháy trắng, không đen kịt |

Số chính thức lấy ở cỡ ảnh mặc định, 160 điểm ảnh mỗi ô.

Không so núi của tám phái với nhau: cả tám dùng chung một khuôn địa hình, và mỗi lúc người chơi chỉ thấy một ngọn.

## Đo khuôn mặt

Ảnh chụp cả người quá nhỏ để thấy mặt xấu, nên mặt có bước đo riêng. Công cụ tách đầu của từng người ra khỏi tư thế, dựng thẳng, chụp chính diện bằng đèn của ảnh chân dung, rồi đo:

| Phép đo | Cách đo | Đạt khi |
| --- | --- | --- |
| Mắt đủ to | Chiều cao phần khác hẳn màu da trong khung mắt, tính theo chiều cao đầu | Ít nhất 0,12, trừ mắt nhắm |
| Mắt không bị che | So mắt khi có và không có tóc, râu, mũ | Che không quá 15% |
| Miệng còn thấy | So miệng theo cách tương tự | Thấy ít nhất 25% |
| Hai má sáng đều | Chênh độ sáng giữa hai má | Không quá 12 |
| Da đủ sáng | Độ sáng trung bình của hai má, thang 0–100 | Ít nhất 55 |
| Da nhẵn | Phần trán và má có nét tối mảnh, tức là vết hằn của khối | Không quá 8% |

Khi sửa mặt, làm theo thứ tự này:

1. Chụp và đo trước khi sửa để có số so sánh.
2. Sửa phần chung trong `heroes/parts.ts` trước, vì một lần sửa có lợi cho cả 40 người. Chỉ chỉnh riêng từng người sau đó.
3. Chụp và đo lại.
4. Xem bảng mặt ở cỡ lớn và cỡ thẻ. Số đo đạt chưa có nghĩa là mặt đẹp hay đúng tính cách.

## Xem bằng mắt

Xem bảng ảnh ở cỡ lớn lẫn cỡ thật trong game, rồi trả lời:

1. Không có chữ, có nhận ra đây là ai, công trình gì, thuộc phái nào không?
2. Dáng có cân đối, vũ khí và mái có đọc rõ không?
3. Màu có đúng bảng màu tranh Đông Hồ và hợp với cảnh xung quanh không?
4. Chỗ máy nghi ngờ là lỗi thật hay cố ý?

## Kết quả

Lượt 4 là kết quả hiện hành. Các lượt trước giữ lại để biết đã sửa những gì.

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

### Lượt 2 · 1 thg 1, 2027 · toàn bộ 131 model

Họa sĩ sửa xong mới đo, rồi PM đo lại độc lập và ra cùng kết quả. Không có ngoại lệ nào trong `allow.json`.

| Phép đo | Số lượt đo | Không đạt |
| --- | --- | --- |
| Mặt lộn ngược | 131 | 0 |
| Mảnh lơ lửng | 131 | 0 |
| Bóng dáng dễ lẫn | 321 | 0 |
| Ba phái khác màu | 93 | 0 |
| Chìm vào nền | 524 | 0 |
| Cỡ lớn dần | 56 | 0 |
| Sáng tối | 131 | 0 |

| Nhóm | Xem bằng mắt | Đã sửa sau khi xem |
| --- | --- | --- |
| 12 đệ tử | Đạt | Đủ các điểm của lượt 1; khiên Minh Giáo đổi sang đen viền son |
| 9 hiệp khách, đầu lĩnh sơn tặc | Đạt, mỗi người một dáng | Kín khe áo; áo Dạ Vô Nguyệt từ đen tuyền sang đen ánh tím |
| 9 chân dung | Đạt | Lùi khung để thấy đòn gánh của Nhất Đậu, đầu búa của Lão Thiết, vòng tích trượng của Viên Dung |
| 9 sơn môn trên bản đồ | Đạt: chùa vuông tháp vàng, đỉnh đá tháp chàm, pháo đài đen có lửa | |
| 72 công trình, 3 ngọn núi | Đạt, không cần chữ vẫn nhận ra | Dời cây, đá khỏi nền công trình; nối tường vào cổng |
| Mỏ, trại, cây, đá, núi | Đạt | Mỏ có nền chung; trúc dựng lại |
| Ma đầu, trạm tiêu cục, xe tiêu, cầu, cổng đèo, bồ câu, cờ, đèn | Đạt | Bịt đầu cầu; đèn đá đổi thành đèn lồng đỏ |

Hiệp khách, sơn môn, công trình, núi và ma đầu đều đã dựng lại sau lượt này.

### Lượt 3 · 1 thg 1, 2027 · 41 khuôn mặt

Chủ dự án chê mặt hiệp khách xấu. Đo ra ba nguyên nhân: mắt nhỏ, mũi và hốc mắt chia mặt thành nửa sáng nửa tối, da xỉn. Mặt chung được làm lại, da nhận sáng như một khối tròn, và màu da sáng hơn.

| Số đo (giá trị giữa) | Trước khi sửa | Sau khi sửa | Lượt chính thức |
| --- | --- | --- | --- |
| Cao mắt, theo đầu | 0,106 | 0,168 | 0,161 |
| Lệch sáng hai má | 18,0 | 8,6 | 8,4 |
| Độ sáng má | 50 | 67,5 | 67,2 |
| Vết hằn | 5,3% | 1,4% | 1,2% |

Hai cột đầu đo bằng bản thử. Lượt chính thức dùng công cụ trong repo, trên đủ 40 hiệp khách và đầu lĩnh sơn tặc.

| Phép đo | Số lượt đo | Không đạt |
| --- | --- | --- |
| Mắt đủ to | 36 | 1 |
| Mắt không bị che | 36 | 0 |
| Miệng còn thấy | 41 | 0 |
| Hai má sáng đều | 41 | 0 |
| Da đủ sáng | 41 | 0 |
| Da nhẵn | 41 | 0 |

Chỗ không đạt là Viên Dung: mắt cao 0,115 đầu, ngay dưới ngưỡng vì ông cụ chỉ hé mắt. Năm người nhắm cả hai mắt không tính vào hai phép đo mắt.

| Nhóm | Xem bằng mắt | Đã sửa sau khi xem |
| --- | --- | --- |
| 40 hiệp khách | Mắt rõ, da ấm, mỗi người một nét | Khăn bịt mặt hết lấn vào mắt Quỷ Tiểu Thất; chân tóc Lão Thiết hết hở mảnh trắng |
| Đầu lĩnh sơn tặc | Đạt | Ria hết lún vào da; băng trán ôm trọn đầu; miếng che mắt phủ kín |
| 36 đệ tử | Đạt | Cằm hết tối; mắt to hơn; người đẩy cỗ máy có mắt; mũ trùm Đường Môn hở mặt, thêm khăn che |
| Ma đầu | Đạt, giữ nguyên | |

### Lượt 4 · 1 thg 1, 2027 · toàn bộ 330 model

Đo khi mọi họa sĩ đã xong: 330 model, trong đó 260 model có thêm bản xa, tổng cộng 590 bản.

| Phép đo | Số lượt đo | Không đạt lần đầu | Sau khi sửa |
| --- | --- | --- | --- |
| Mặt lộn ngược | 590 | 13 | 0 |
| Mảnh lơ lửng | 590 | 0 | 0 |
| Ngân sách tam giác | 590 | 0 | 0 |
| Bản xa giống bản gần | 260 | 0 | 0 |
| Bóng dáng dễ lẫn | 1642 | 1 | 0 |
| Các phái khác nhau | 868 | 1 | 0 |
| Chìm vào nền | 1320 | 1 | 0 |
| Cỡ lớn dần | 146 | 0 | 0 |
| Sáng tối | 330 | 0 | 0 |

Khuôn mặt của 40 hiệp khách và đầu lĩnh sơn tặc, đo lại sau lần sửa cuối:

| Phép đo | Số lượt đo | Không đạt | Xấu nhất |
| --- | --- | --- | --- |
| Mắt đủ to | 36 | 0 | 0,120, Mộc Đinh |
| Mắt không bị che | 36 | 0 | 0,3%, Đường Vô Ảnh |
| Miệng còn thấy | 41 | 0 | 81%, Lão Thiết |
| Hai má sáng đều | 41 | 0 | 10,4, Ôn Nhược Lan |
| Da đủ sáng | 41 | 0 | 55,8, Đồ Tam Đao |
| Da nhẵn | 41 | 0, và 2 ngoại lệ | 17,4%, Quỷ Tiểu Thất |

Hai ngoại lệ trong `allow.json` đều thuộc phép đo Da nhẵn, đã xem ảnh:

- **Đầu lĩnh sơn tặc:** đuôi ria vểnh và vết sẹo nằm ngay trên má.
- **Quỷ Tiểu Thất:** mép dưới khăn bịt mặt nằm trong vùng đo má.

| Nhóm | Xem bằng mắt | Đã sửa trong lượt này |
| --- | --- | --- |
| 40 hiệp khách | Đạt | Mặt hở ở mũ, tóc, đai và bánh răng; Mặc Linh bớt mắt xích để bóng bản xa từ 89,3% lên 90,1% (sửa trước khi đo) |
| 24 sơn môn | Đạt | Dùng chung bảng màu với công trình trong `palette.ts`, nên trên bản đồ và trong sơn môn cùng một màu |
| 192 công trình | Đạt | Mặt hở ở lan can, mái tranh và mái tháp; Dược Lư Cái Bang có sân cỏ và bụi trúc để khác Linh Điền và Mặc Gia; viền sân Diễn Võ Trường Võ Đang đậm hơn |
| 8 ngọn núi | Đạt | |
| 36 đệ tử, ma đầu, bẫy, tháp canh, cảnh vật | Đạt | |

Những chỗ đạt nhưng sát ngưỡng, sửa model thì phải đo lại:

- **Bản xa giống bản gần:** Tống Hành Chu, Mặc Linh, Tô Cẩm Tú và Đồ Tam Đao chỉ trùng 90,0–90,2%.
- **Màu sơn môn:** Mặc Gia và Minh Giáo chỉ lệch 12,0 ở cỡ 3, Võ Đang và Hoa Sơn 12,9. Đường Môn và Hoa Sơn cỡ 2 lệch 11,7, đạt nhờ bóng dáng khác nhau (trùng 72%).
- **Mắt Mộc Đinh:** cao đúng 0,120 đầu.

Chưa đo thời gian dựng bản gần của hiệp khách (mục tiêu 15 ms mỗi người), vì máy đang chạy nhiều việc khác nên số đo không đáng tin.
