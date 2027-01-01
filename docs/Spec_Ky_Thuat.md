# Sơn Môn Tranh Bá: spec kỹ thuật bản thử đầu tiên

1 thg 1, 2027 · Bản nháp 2 · Đi kèm [tài liệu thiết kế](Son_Mon_Tranh_Ba.md)

## 1. Tóm tắt

Sơn Môn Tranh Bá là game chiến thuật online chạy thẳng trên trình duyệt, dựng hình bằng Three.js. Spec này mô tả **bản thử đầu tiên**: 3 phái, 9 hiệp khách, 1 bản đồ chung cho 100 người, hành quân thời gian thực, kèm nhiệm vụ và hoạt động hằng ngày. Bản thử phải trả lời một câu: xuất chinh, cướp tàn quyển rồi mang về học có vui không?

Năm quyết định kỹ thuật chính:

1. **Máy chủ quyết định mọi kết quả.** Trình duyệt chỉ gửi ý định và vẽ lại những gì máy chủ báo.
2. **Gửi lộ trình, không gửi vị trí.** Mỗi đạo quân được mô tả bằng đường đi, giờ xuất phát và tốc độ. Hai bên tự tính vị trí bằng cùng một hàm, nên băng thông rất thấp.
3. **Một tiến trình Node.js giữ cả thế giới trong bộ nhớ**, ghi xuống PostgreSQL mỗi giây. Với 100 người thì chưa cần chia máy chủ.
4. **Three.js chỉ vẽ thế giới 3D.** Bảng, nút và chữ dài là HTML.
5. **Làm bản đồ chung và thử tải trước**, vì đó là phần khó nhất.

**Bản nháp 2 thêm gì:** nhiệm vụ chính tuyến, nhiệm vụ ngày, nhiệm vụ giang hồ và tám hoạt động (mục 4.9); môn phái do máy điều khiển để bản đồ luôn có mục tiêu (mục 4.10); hướng hình ảnh low-poly (mục 8). Con số đúng nhất luôn nằm trong `packages/config`.

### Chỗ spec tự chọn, cần xác nhận

Tài liệu thiết kế chưa nói hoặc có chỗ mâu thuẫn ở sáu điểm sau:

| Vấn đề | Spec chọn | Lý do |
| --- | --- | --- |
| Ác danh không có trong bảng phạm vi bản thử | Đưa vào bản rút gọn (mục 4.7) | Thiếu nó thì Minh Giáo chỉ có lợi, và người mới không được bảo vệ |
| Luật riêng của Hoa Sơn cần tỷ võ, nhưng tỷ võ để sau | Dùng luật tạm về sĩ khí (mục 4.2) | Hoa Sơn cần có bản sắc ngay từ bản thử |
| Trong 9 hiệp khách của bản thử, Hoa Sơn không có Tuyệt Thế | Phẩm không ảnh hưởng chỉ số trong bản thử (mục 4.2) | Để ba phái ngang nhau khi đo cân bằng |
| Chưa nêu 8 công trình nào | Danh sách ở mục 4.3; Mật Khố gộp vào Chính Điện | Ưu tiên những gì vòng chơi cần |
| Kinh mạch và thần binh không được nhắc tới | Để sau | Không cần để trả lời câu hỏi của bản thử |
| Nền tảng đầu tiên còn để ngỏ | Web, chạy cả máy tính lẫn điện thoại | Theo yêu cầu làm game web |

## 2. Phạm vi

| Hệ thống | Có trong bản thử | Để sau |
| --- | --- | --- |
| Môn phái | Thiếu Lâm, Hoa Sơn, Minh Giáo | 5 phái còn lại, Phản Môn Lệnh |
| Hiệp khách | 9 người, cấp 1–20, 3 ô võ công và 1 tuyệt kỹ | Quan hệ, hợp kích, kinh mạch, thần binh, chiêu mộ |
| Sơn môn | 8 công trình, cấp tối đa 10 | Trang trí, bẫy và tháp đặt tự do |
| Đệ tử | Hộ Pháp, Khinh Công, Ám Khí; 2 bậc | Cơ Quan, bậc 3–5 |
| Bản đồ | 1 vùng, hành quân thời gian thực | Nhiều vùng, ngày đêm, phục kích, đường tắt khinh công |
| Giao tranh | Thu thập, sơn tặc, cướp sơn môn, tàn quyển, ác danh rút gọn | Tù binh, trận pháp |
| Nhiệm vụ | Chính tuyến theo chương, nhiệm vụ ngày, nhiệm vụ giang hồ | Cốt truyện riêng từng hiệp khách |
| Hoạt động | Kỳ Ngộ, Ma Đầu, Lôi Đài, Hành Tẩu, Bí Cảnh, Áp Tiêu, Thủ Sơn, Quần Hùng Bảng | Ngũ Hiệp Tranh Phong, Đoạt Bảo Chiến, sự kiện ngày lễ |
| Xã hội | Lập bang, chat, tiếp viện, tập kết | Bốn đường, lãnh thổ, ngoại giao, đại chiến |
| Vận hành | Mã mời, công cụ quản trị tối thiểu, đo lường | Nạp tiền, nhiều ngôn ngữ, ứng dụng cài đặt |

## 3. Yêu cầu phi chức năng

Các con số dưới đây là mục tiêu.

| Hạng mục | Mục tiêu |
| --- | --- |
| Trình duyệt | Chrome, Edge, Firefox, Safari bản hai năm gần nhất, có WebGL 2 |
| Khung hình | 60 fps trên máy tính phổ thông, 30 fps trên điện thoại tầm trung |
| Tải lần đầu | Tối đa 5 MB (đã nén) cho tới khi kéo được bản đồ; toàn bộ tối đa 25 MB |
| Bộ nhớ trên điện thoại | Dưới 400 MB |
| Phản hồi lệnh | 95% lệnh được máy chủ trả lời trong 200 ms với người chơi ở Việt Nam |
| Băng thông | Trung bình dưới 5 KB/giây mỗi người |
| Sức chứa | 100 người cùng lúc, 500 đạo quân đang đi, 50 trận đang đánh |
| Vòng mô phỏng | 99% nhịp xong trong 50 ms ở mức sức chứa trên |
| Mất dữ liệu khi sập | Tối đa 1 giây, không bao giờ lưu nửa chừng |
| Màn hình | Điện thoại ưu tiên dọc; máy tính và máy tính bảng ngang |

### Đã đo

Máy thử 4 nhân, PostgreSQL thật, bot thử tải chạy chung máy với máy chủ.

| Tình huống | Lệnh p95 | Nhịp p99 | Băng thông mỗi người | Kết quả |
| --- | --- | --- | --- | --- |
| 100 người mới, 100 đạo | 9 ms | 17 ms | 0,9 KB/giây | Đạt |
| 170 người mới, 259 đạo | 66 ms | 26 ms | 1,6 KB/giây | Đạt |
| 170 người đã phát triển, 508 đạo, 156 đạo đang đánh | 44–51 ms | 47–49 ms | 1,6–2,0 KB/giây | Đạt, nhịp sát ngưỡng |

Mỗi người tối đa ba đạo nên phải 170 bot mới có 500 đạo. Độ trễ chưa gồm đường truyền thật. Tắt ngang máy chủ mất tối đa 1 giây dữ liệu.

**Chưa đo:** khung hình và bộ nhớ trên điện thoại thật, Safari và Firefox.

## 4. Luật chơi bản thử

Mọi con số trong mục này là giá trị khởi điểm. Chúng nằm trong `packages/config`, sửa được mà không đụng tới mã.

### 4.1 Bản đồ

- Lưới 256 × 256 ô cho 100 người. Kích thước là cấu hình: **đợt thử 20 người dùng 128 × 128** để mật độ gần như không đổi.
- Địa hình: đồng bằng (đi được), rừng (đi chậm 20%), núi và sông (không đi được), cầu và đèo (lối qua).
- Sơn môn chiếm 3 × 3 ô. Khoảng cách trung bình giữa hai sơn môn là 25 ô.
- Tốc độ gốc 0,25 ô/giây: sang hàng xóm mất khoảng 1 phút 40 giây, từ biên vào tâm khoảng 8 phút 30 giây.
- Mỏ và sơn tặc mọc lại theo giờ, cấp cao dần khi vào tâm.
- Mỗi người được dời sơn môn miễn phí 2 lần, để về gần bang.

### 4.2 Môn phái

| Phái | Luật riêng trong bản thử |
| --- | --- |
| Thiếu Lâm | Quân giữ sơn môn của mình hoặc đồng minh hồi 0,05% quân ban đầu mỗi giây trong trận, lấy từ số bị thương (khoảng 8% trong một trận ngang sức) |
| Hoa Sơn | Luật tạm: thắng một trận thì sát thương tăng 10% trong trận kế tiếp, hiệu lực 10 phút |
| Minh Giáo | Cướp được nhiều hơn 20%, ác danh tăng nhanh gấp 1,5 lần |

Chọn phái một lần khi tạo nhân vật. Mỗi người nhận 3 hiệp khách của phái mình: Hiệp Sĩ ngay từ đầu, Danh Hiệp khi Chính Điện đạt cấp 3, người phẩm cao nhất khi đạt cấp 6.

Trong 9 người của bản thử, Thiếu Lâm và Minh Giáo có một Tuyệt Thế, còn Hoa Sơn chỉ có Tông Sư (Cố Kiếm Nô). Để ba phái công bằng, **phẩm không ảnh hưởng tới chỉ số trong bản thử**.

### 4.3 Sơn môn

| Công trình | Chức năng |
| --- | --- |
| Chính Điện | Giới hạn cấp của công trình khác, cỡ đạo quân, số đạo quân, mức tài nguyên được bảo vệ |
| Linh Điền | Sản xuất lương thực |
| Trúc Lâm | Sản xuất gỗ |
| Khoáng Động | Sản xuất huyền thiết |
| Diễn Võ Trường | Luyện đệ tử; cấp 6 mở bậc Nội Môn |
| Dược Lư | Chữa đệ tử bị thương |
| Tàng Kinh Các | Ghép tàn quyển, chọn võ công đang truy tầm |
| Sơn Môn | Tường: tăng 3% phòng thủ mỗi cấp cho quân giữ nhà |

- **Ngân lượng không sản xuất được.** Chỉ có từ mỏ bạc, sơn tặc và cướp. Ngân lượng dùng để tham ngộ võ công, nên muốn học thì phải xuất chinh.
- Hai hàng chờ xây dựng cho mọi người.
- **Cỡ đạo:** 200 quân × cấp Chính Điện. **Số đạo:** 1 lúc đầu, 2 từ cấp 4, 3 từ cấp 8.
- **Luyện quân:** mỗi đệ tử Ngoại Môn tốn 6 giây, 10 lương thực, 5 gỗ và 5 huyền thiết. Mỗi cấp Diễn Võ Trường trên cấp 1 giảm 4% thời gian. Ở cấp 10, luyện đủ 3 đạo 2.000 quân mất khoảng 6 giờ 24 phút.
- **Chữa thương:** tốn một nửa thời gian và tài nguyên so với luyện mới.
- **Tài nguyên được bảo vệ:** 4 giờ sản lượng của mỏ cùng cấp.

Nhịp phát triển được tính cho đợt thử kéo dài 3 ngày:

| Cấp | Thời gian xây Chính Điện | Chi phí mỗi loại | Sản lượng mỗi giờ của mỏ |
| --- | --- | --- | --- |
| 2 | 1 phút | 200 | 810 |
| 4 | 30 phút | 720 | 1.500 |
| 6 | 3 giờ | 2.600 | 2.700 |
| 8 | 9 giờ | 9.400 | 4.900 |
| 10 | 18 giờ | 34.000 | 8.900 |

- Thời gian xây nằm trong bảng `MAIN_HALL_SECONDS`; chi phí = 200 × 1,9^(cấp − 2); sản lượng = 600 × 1,35^(cấp − 1).
- Bảy công trình còn lại tốn một nửa thời gian và chi phí của Chính Điện cùng cấp.
- Còn từ 60 giây trở xuống thì hoàn tất ngay, miễn phí. Nhờ vậy vài phút đầu trôi nhanh.

Đo bằng người chơi máy bấm gần tối ưu (`node packages/sim/balance/pacing.ts 3`), tính cả thẻ tăng tốc và phần thưởng nhiệm vụ:

| Mốc | Đạt được sau |
| --- | --- |
| Chính Điện cấp 4 | 11–16 phút |
| Cướp được sơn môn đầu tiên | trong 45 phút nếu ít người, một nửa số người trong 51 phút nếu 100 người cùng vào |
| Chính Điện cấp 6 | 1,5–3 giờ |
| Chính Điện cấp 8 | khoảng 12 giờ |
| Chính Điện cấp 10 | khoảng 31 giờ |
| Chương 8, chương cuối | chưa xong sau 3 ngày |

Người thật sẽ chậm hơn. Công thức cũ cho lên cấp tối đa trong chưa tới một ngày, nên đợt thử 3 ngày sẽ hết việc để làm.

### 4.4 Hành quân

- Một đạo gồm 1 chủ tướng, tối đa 1 phó tướng và các nhánh đệ tử trộn tùy ý. Tuyệt kỹ của phó tướng không kích hoạt trong bản thử, chỉ cộng chỉ số.
- Trạng thái: `đi` → `thu thập`, `giao chiến` hoặc `đồn trú` → `về` → `giải tán`.
- Đổi hướng hoặc rút lui được bất cứ lúc nào, kể cả khi đang đánh. Đối phương được phép đuổi theo.
- Khi đuổi một mục tiêu đang di chuyển, máy chủ tính lại đường mỗi giây.
- Hai đạo đi ngang nhau không tự đánh. Chỉ đánh khi một bên chọn bên kia làm mục tiêu.
- Mỗi đệ tử mang 10 đơn vị tài nguyên. Mỏ nhả 12.000 đơn vị mỗi giờ, nên một đạo 2.000 quân đầy tải sau 1 giờ 40 phút.

### 4.5 Giao tranh

Máy chủ tính giao tranh mỗi giây. Số quân bên B mất trong một giây khi bị A đánh:

```
mất_B = K × √(quân_A_hiện_tại × quân_A_ban_đầu) × khắc × (công_A / thủ_B) × (1 + tổng_thưởng)
K = 0,0115
```

- **Khắc nhau:** Hộ Pháp > Khinh Công > Ám Khí > Hộ Pháp. Đánh nhánh mình khắc nhân 1,2, đánh nhánh khắc mình nhân 0,85. Đạo trộn nhánh thì lấy trung bình theo tỷ lệ quân hai bên.
- **Bậc Nội Môn:** công và thủ nhân 1,35 so với Ngoại Môn, chi phí luyện gấp đôi.
- **Bị vây:** mỗi đạo địch thứ hai trở đi cộng 5% sát thương, tối đa 15%. Đạo nhỏ hơn 10% quân bên bị vây thì không tính, để không ai dùng đạo một người làm mồi.
- **Đánh nhiều đạo cùng lúc:** chia sức theo quân số từng đạo. Tuyệt kỹ vẫn đánh đủ lực lên từng đạo.
- **Giảm sát thương có sàn:** cộng dồn nhiều tới đâu thì vẫn nhận ít nhất 25%.
- **Phó tướng:** cấp tính một nửa, võ công tính đủ. Hai người trùng một chiêu thì chỉ tính một lần.
- **Tuyệt kỹ:** loại chủ động tự tung khi đầy nộ, khoảng 30 giây một lần. Loại bị động luôn có hiệu lực khi người đó làm chủ tướng.
- **Đánh từ phía sau:** góc đánh tới lệch dưới 60° so với sau lưng mục tiêu. Dùng cho tuyệt kỹ của Thẩm Tiểu Lâu.

Mô phỏng cân bằng (`node packages/sim/balance/run.ts`, 1/1/2027) cho kết quả:

| Đo gì | Kết quả |
| --- | --- |
| Trận ngang sức | 125–200 giây, đủ thời gian gọi tiếp viện |
| Khắc chế, cùng quân số | Bên khắc thắng và còn 44% quân. Bên bị khắc cần đông hơn 19% để hòa |
| Tỷ lệ thắng gộp của từng kiểu quân, quân lệch trong ±10% | Hộ Pháp 49%, Khinh Công 46%, Ám Khí 49%, trộn đều 51% |
| Tỷ lệ thắng gộp của từng phái, cùng cách đo | Thiếu Lâm 53%, Hoa Sơn 50%, Minh Giáo 48% |
| Hai đạo ngang cỡ vây một đạo | 42 giây là tan |

Tiêu chí "không nhánh nào thắng quá 55%" đã đạt. Hai chỗ cần theo dõi khi chơi thật: đạo bị hai đạo ngang cỡ vây khó kịp gọi viện binh, và trận giữa hai đạo thuần nhánh khắc nhau chỉ khoảng 90 giây.

| Hiệp khách | Tuyệt kỹ | Loại | Hiệu ứng khởi điểm |
| --- | --- | --- | --- |
| Viên Dung Đại Sư | Vạn Cân Trụ | Chủ động | Nhận ít hơn 40% sát thương trong 10 giây khi giữ sơn môn hoặc đồn trú, 15% khi ở ngoài |
| Giác Hải | Côn Quét Ngàn Quân | Chủ động | Gây sát thương bằng 3 giây đánh thường lên mọi đạo đang giao chiến với mình trong 3 ô |
| Nhất Đậu | Gánh Nước Lên Non | Bị động | Sức mang tăng 20% |
| Cố Kiếm Nô | Bách Kiếm Tề Minh | Chủ động | Gây sát thương bằng 4 giây đánh thường lên tối đa 3 đạo địch phía trước |
| Thẩm Tiểu Lâu | Truy Phong Kiếm | Bị động | 20 giây đầu trận tăng 50% sát thương nếu đánh từ phía sau |
| Lão Thiết | Lửa Lò Không Tắt | Bị động | Khai thác huyền thiết nhanh hơn 25% |
| Dạ Vô Nguyệt | Trăng Máu Giữa Trời | Chủ động | Trong 10 giây, hồi quân bị thương bằng 60% sát thương gây ra |
| Đồ Tam Đao | Ba Đao Đoạt Của | Bị động | Tăng 25% sát thương lên quân đang thu thập |
| Quỷ Tiểu Thất | Vơ Vét Sạch Sẽ | Bị động | Sức mang tăng 20% khi cướp |

**Thương vong** (phần tù binh của tài liệu thiết kế tạm gộp vào bị thương):

| Tình huống | Bị thương | Tử vong |
| --- | --- | --- |
| Giữ sơn môn | 95% | 5% |
| Đánh ngoài bản đồ | 85% | 15% |
| Đánh Ma Đầu | 100%, hết trận 90% số này đứng dậy ngay | 0% |

Dược Lư chứa 500 người mỗi cấp. Phần vượt sức chứa bị mất nếu đánh xa nhà, nhưng không mất nếu đang giữ nhà.

### 4.6 Tàn quyển và võ công

Đây là phần bản thử cần kiểm chứng nên phải dễ hiểu và chắc chắn có kết quả.

1. Ở Tàng Kinh Các, người chơi chọn một **võ công đang truy tầm**.
2. Thắng khi cướp sơn môn của phái đó: 60% nhận 1 mảnh. Trượt hai lần liên tiếp thì lần thứ ba chắc chắn nhận. Nếu nạn nhân thuộc phái khác thì nhận mảnh ngẫu nhiên của phái ấy.
3. Thắng một đạo quân ngoài bản đồ: 15% nhận 1 mảnh của phái đối phương. Diệt sơn tặc: 2% nhận mảnh ngẫu nhiên.
4. Đủ **3 mảnh** và ngân lượng thì tham ngộ, rồi gắn vào ô của hiệp khách.
5. Hiệp khách đúng phái hưởng 100% hiệu quả, người học ké hưởng 60%.

Trung bình cần 4,7 lần cướp thành công để học một chiêu nếu chỉ tính nguồn số 2. Mục tiêu: đa số người chơi học được chiêu phái khác trước khi hết ngày thứ hai.

Người bị cướp không mất mảnh hay võ công. Báo cáo trận của họ ghi rõ điều này.

Chín võ công của bản thử (tên tạm, cần tra trùng trước khi dùng chính thức):

| Phái | Nội công | Ngoại công | Khinh công |
| --- | --- | --- | --- |
| Thiếu Lâm | Tĩnh Tâm Công: nhận ít hơn 6% sát thương | Mộc Côn Pháp: thêm 8% sát thương lên nhánh Khinh Công | Thạch Giai Bộ: về nhà nhanh hơn 15% |
| Hoa Sơn | Hàn Tùng Quyết: tích nộ nhanh hơn 20% | Liên Phong Kiếm: tuyệt kỹ đầu tiên mạnh hơn 50% | Vân Đài Bộ: hành quân nhanh hơn 10% |
| Minh Giáo | Huyết Diễm Công: thắng trận hồi 15% quân bị thương | Đoạt Mệnh Trảo: thêm 8% sát thương lên quân đang thu thập | Dạ Hành Bộ: đối thủ nhận cảnh báo bị đánh trễ hơn 20 giây |

### 4.7 Cướp đoạt, ác danh và bảo vệ người yếu

- **Cướp sơn môn:** lấy tối đa 30% tài nguyên ngoài phần được bảo vệ, không vượt quá sức mang.
- **Hệ số chênh lệch** = lực chiến người thủ ÷ lực chiến người công, tính theo cả tài khoản:

| Hệ số | Lợi phẩm | Tàn quyển | Ác danh |
| --- | --- | --- | --- |
| Từ 0,8 | 100% | Có | +8 |
| 0,5 đến dưới 0,8 | 50% | Có | +16 |
| Dưới 0,5 | 0% | Không | +32 |

- **Cướp quân đang thu thập:** ác danh +2.
- **Ác danh từ 0 tới 100**, giảm 1 mỗi giờ. Từ 50 trở lên là **bị truy nã**: vị trí hiện trên bản đồ của mọi người, và ai cướp được thì nhận thêm 10% lợi phẩm mà không tăng ác danh.
- **Khiên người mới:** 8 giờ hoặc tới khi Chính Điện đạt cấp 4, tùy cái nào đến trước.
- **Khiên sau khi bị cướp:** 4 giờ.
- Khiên mất ngay khi chủ nhân đi đánh người khác.
- **Chống cày chung:** cùng một cặp người chơi, từ lần cướp thứ 3 trong 24 giờ thì không còn tàn quyển.

### 4.8 Bang hội

- Lập bang khi Chính Điện đạt cấp 3. Tối đa 25 người. Ba chức: Bang Chủ, Phó Bang Chủ, bang chúng.
- **Tiếp viện:** gửi quân đồn trú ở sơn môn đồng minh.
- **Tập kết:** mở khi Chính Điện đạt cấp 5. Người dẫn chọn mục tiêu và thời gian chờ 2 hoặc 5 phút. Tối đa 3 đạo, đi chung theo tốc độ đạo chậm nhất.
- **Chat:** kênh thế giới và kênh bang. Tối đa 200 ký tự mỗi tin, 1 tin mỗi 2 giây, chặn được người khác.

### 4.9 Nhiệm vụ và hoạt động

Mỗi ngày giang hồ dài 24 giờ thế giới. Lượt chơi, nhiệm vụ ngày và bảng đua làm mới khi sang ngày.

| Nhiệm vụ | Cách chạy |
| --- | --- |
| **Chính tuyến** | Chia theo chương, có lời dẫn truyện. Chương đầu là phần hướng dẫn. Loại "đạt tới" tính cả việc đã làm trước khi nhận |
| **Ngày** | 6 nhiệm vụ rút từ kho, cộng điểm để mở 3 rương. Làm hết trong 15–30 phút |
| **Giang hồ** | Bảng 3 nhiệm vụ có độ hiếm, làm mới mỗi 4 giờ, nhận tối đa 2 cái cùng lúc, có hạn |

| Hoạt động | Cách chạy |
| --- | --- |
| **Kỳ Ngộ** | Sau khi diệt sơn tặc, thu thập hoặc do thám, có xác suất gặp một tình huống với 2–3 lựa chọn. Chọn thiện hay ác làm đổi ác danh |
| **Ma Đầu** | Ba lần mỗi ngày, một ma đầu xuất hiện trên bản đồ trong 45 phút. Ai cũng đánh được, thưởng theo sát thương. Ma đầu chỉ đánh ngã: không ai chết, 90% người ngã tự đứng dậy theo quân về |
| **Lôi Đài** | 5 lượt mỗi ngày. Ba hiệp khách đấu ba hiệp, mỗi hiệp chọn thế Công, Thủ hoặc Phá. Thắng người hạng trên thì đổi hạng |
| **Hành Tẩu Giang Hồ** | 3 chương, mỗi chương 8 ải. Đạt 3 sao thì được quét lại |
| **Bí Cảnh** | 2 lượt mỗi ngày, 12 tầng. Thắng mỗi tầng chọn 1 trong 3 phúc duyên. Không tốn quân thật |
| **Áp Tiêu** | 3 chuyến mỗi ngày, chọn hạng hàng rồi hộ tống tới trạm. Đi trên bản đồ thật nên có thể bị cướp |
| **Thủ Sơn** | Mỗi bang một lần mỗi ngày: 8 đợt quân máy kéo tới, cả bang đồn trú cùng giữ |
| **Quần Hùng Bảng** | Mỗi ngày một chủ đề, thưởng theo hạng khi hết ngày |

Phần thưởng gồm tài nguyên, kinh nghiệm, tàn quyển và vật phẩm. **Không vật phẩm nào bán bằng tiền trong bản thử.**

### 4.10 Môn phái do máy điều khiển

Khi ít người online, bản đồ vẫn cần có mục tiêu đáng cướp. Máy chủ rải các môn phái nhỏ thuộc cả ba phái, cấp cao dần về giữa bản đồ. Chúng theo đúng luật của người chơi: có tài nguyên và tàn quyển để cướp, có khiên sau khi bị cướp, và đôi khi trả đũa. Chúng không đánh người còn khiên và không kéo tới đội quân áp đảo.

- **Bậc cướp** so theo cấp Chính Điện thay vì lực chiến, để người mạnh vẫn có lợi phẩm.
- Đánh môn phái máy không mất khiên của mình và chỉ chịu nửa ác danh.
- Sau khi bị cướp, chúng có khiên 10 phút.
- Bản đồ 256 ô có khoảng 100 môn phái máy, cấp 2–8.

Hai con số cuối chọn theo mô phỏng 100 người cùng vào một thế giới trong 10 phút đầu (`node packages/sim/balance/pacing.ts --crowd 100`). Số đo là phần người cướp được sơn môn đầu tiên:

| Số môn phái | Khiên | Sau 1 giờ | Sau 2 giờ |
| --- | --- | --- | --- |
| 39, có cấp 1 | 1 giờ | 17% | 33% |
| 68, có cấp 1 | 20 phút | 25% | 65% |
| 102, từ cấp 2 | 20 phút | 44% | 92% |
| **102, từ cấp 2** | **10 phút** | **54%** | **98%** |

Môn phái cấp 1 bị bỏ vì người biết đi cướp đã hơn chúng quá gấp đôi, đánh không được gì.

### 4.11 Các luật còn lại

- **Đang bị vây** thì không đưa quân ra được. Muốn dời sơn môn thì không được có đạo nào ở ngoài.
- **Bang hội:** bang chủ rời thì phó bang chủ lên thay, không có thì người vào sớm nhất.
- **Tập kết:** quân rời nhà ngay lúc góp, hủy thì quân về nhà ngay. Bậc cướp tính theo người mạnh nhất trong nhóm.
- **Quân Thủ Sơn** bỏ qua khiên và không lấy tài nguyên.
- **Chống dâng điểm:** thắng một đạo nhỏ hơn 10% quân mình thì không tính công và không có mảnh tàn quyển.

## 5. Kiến trúc

```mermaid
flowchart LR
  subgraph B[Trình duyệt]
    UI[Giao diện HTML<br/>Preact] --> ST[Kho trạng thái]
    R[Cảnh 3D<br/>Three.js] --> ST
    ST <--> N[Kết nối]
  end
  N <-->|WebSocket| G
  N -->|HTTPS| G
  subgraph S[Máy chủ Node.js]
    G[Cổng: đăng nhập,<br/>kiểm tra lệnh] <--> W[Thế giới<br/>trong bộ nhớ]
  end
  W -->|ghi mỗi giây| DB[(PostgreSQL)]
```

### Công nghệ

Phiên bản kiểm tra trên npm và nodejs.org ngày 1/1/2027.

| Phần | Chọn | Ghi chú |
| --- | --- | --- |
| Ngôn ngữ | TypeScript 7.1 | Dùng chung cho hai phía |
| Dựng hình | Three.js 0.188 | Ghim đúng phiên bản, nâng có chủ đích |
| Đóng gói | Vite 8.4 | |
| Giao diện | Preact 11.3 và `@preact/signals` | Nhẹ, chỉ dùng cho lớp HTML |
| Máy chủ | Node.js 26 LTS, Fastify 5.12, `ws` 8.23 | |
| Kiểm tra dữ liệu vào | zod 4.6 | Mọi tin từ trình duyệt đều phải qua |
| Cơ sở dữ liệu | PostgreSQL, thư viện `pg`, file SQL cho thay đổi bảng | Ghi theo lô nên viết SQL tay gọn hơn ORM |
| Kiểm thử | Vitest 5.1, fast-check 5.0, Playwright 1.66 | |
| Tài nguyên 3D | Dựng bằng mã, không file ngoài | Mặt phẳng, màu theo đỉnh, không texture |

**Vì sao không dùng Colyseus:** nó hợp với phòng chơi ngắn, đồng bộ trạng thái liên tục. Game này là một thế giới chạy nhiều ngày, hầu như chỉ cần báo sự kiện, nên giao thức riêng đơn giản hơn.

**Vì sao `WebGLRenderer` mà chưa phải `WebGPURenderer`:** [tài liệu Three.js](https://threejs.org/manual/#webgpurenderer) vẫn ghi `WebGPURenderer` đang thử nghiệm và khuyên dùng `WebGLRenderer` cho ứng dụng WebGL 2 thuần. Shader tự viết cho bản này không chạy trên bản kia, nên gom hết vào một thư mục `materials/` để sau này chuyển đổi dễ.

### Cấu trúc mã nguồn

```
apps/
  client/     Vite, Three.js, Preact
  server/     Fastify, WebSocket, vòng mô phỏng, lưu trữ, quản trị
packages/
  sim/        luật chơi thuần: không mạng, không cơ sở dữ liệu, không tự đọc đồng hồ
  protocol/   kiểu tin nhắn và schema zod
  config/     bảng số cân bằng và nội dung nhiệm vụ, hoạt động
  text/       tên, mô tả và cốt truyện tiếng Việt
tools/        người chơi giả để thử tải
docs/
```

Quy tắc quan trọng nhất: **`packages/sim` nhận thời gian và bộ sinh số ngẫu nhiên từ bên ngoài.** Nhờ vậy luật chơi kiểm thử được, chạy lại được, và dùng chung cho máy chủ, bot và công cụ mô phỏng cân bằng.

## 6. Máy chủ

### Vòng mô phỏng

- **Sự kiện hẹn giờ:** xây xong, luyện xong, quân tới nơi, mỏ cạn, hết khiên. Tất cả nằm trong một hàng đợi ưu tiên và chạy đúng giờ.
- **Nhịp 1 giây:** tính giao tranh, đuổi mục tiêu, ghi dữ liệu.
- **Lệnh người chơi:** xử lý ngay khi tới, lần lượt từng lệnh, nên không có tranh chấp dữ liệu.
- **Tìm đường:** A* trên lưới rồi rút gọn thành các điểm gấp. Đo thử trên lưới 256 × 256 có 13% ô chặn: 99% lượt dưới 3,1 ms, lâu nhất 11 ms. Vì vậy chạy ngay trong vòng chính, chưa cần luồng phụ.

### Giờ thế giới

Thế giới dùng đồng hồ riêng, **dừng lại khi máy chủ tắt**. Khi bật lại, mọi mốc hẹn giờ tiếp tục từ chỗ dừng. Nhờ vậy không ai bị cướp lúc máy chủ bảo trì.

### Lưu trữ

- Mỗi giây, mọi đối tượng vừa thay đổi được ghi trong **một giao dịch duy nhất**. Máy chủ sập thì mất tối đa 1 giây, nhưng quân và tài nguyên luôn khớp nhau.
- Nếu ghi thất bại 10 giây liên tiếp, máy chủ ngừng nhận lệnh và dừng giờ thế giới.
- Sao lưu toàn bộ mỗi ngày, và phải thử khôi phục trước đợt thử 20 người.

Trạng thái thế giới là dữ liệu JSON thuần. Mỗi người chơi, đạo quân, vật trên bản đồ, bang và đợt tập kết là một dòng `(id, data)`, nên mỗi giây chỉ ghi những dòng vừa đổi. Tài khoản, phiên, mã mời, báo cáo trận, chat và đo lường có bảng riêng.

## 7. Giao thức

Dùng WebSocket với JSON. Chưa cần nhị phân: ước tính ở mức 500 đạo quân và 50 trận, mỗi người nhận khoảng 1,7 KB/giây, và 6,8 KB/giây nếu nhìn thấy toàn bộ bản đồ.

Định nghĩa đầy đủ nằm trong `packages/protocol`: lệnh và dữ liệu kèm theo ở `schema.ts`, những gì trình duyệt nhận được ở `views.ts`.

**Lệnh từ trình duyệt** có `id` do trình duyệt sinh. Gửi lại cùng `id` thì máy chủ trả kết quả cũ, không làm hai lần.

```json
{ "t": "army.send", "id": "c-1042", "d": { "heroes": ["giac_hai"], "troops": { "guard1": 800, "swift1": 400 }, "target": { "kind": "stronghold", "id": "p57" }, "mode": "attack" } }
```

**Đạo quân do máy chủ báo.** Trình duyệt tự tính vị trí từ `path`, `start` và `speed`:

```json
{ "t": "see", "d": { "armies": [{ "id": "a1f3", "owner": "p42", "mode": "attack", "state": "march", "start": 108765432, "speed": 0.25, "path": [[12, 40], [30, 52], [41, 52]], "size": 3 }] } }
```

| Tin từ máy chủ | Nội dung |
| --- | --- |
| `welcome` | Toàn bộ trạng thái khi vừa vào hoặc nối lại |
| `ok`, `fail` | Trả lời một lệnh, kèm `id`; `fail` có mã lỗi |
| `me` | Các phần của nhân vật vừa đổi |
| `strongholds` | Sơn môn đổi hoặc biến mất, gửi cho mọi người |
| `see` | Mỏ, sơn tặc, ma đầu, đạo quân vừa vào, đổi hoặc rời vùng nhìn |
| `fight`, `effects` | Quân còn lại và nộ mỗi giây, tuyệt kỹ, kết trận; chỉ trong vùng nhìn |
| `guild`, `guilds`, `activity`, `chat`, `report`, `notice` | Bang, hoạt động chung, trò chuyện, chiến báo, thông báo ngắn |

- **Vùng nhìn:** bản đồ chia ô lớn 32 × 32. Trình duyệt báo đang nhìn ô nào qua `view.set`, máy chủ chỉ gửi những gì nằm trong đó.
- **Đồng bộ giờ:** đo bằng `ping` lúc vào game, sau đó mỗi 30 giây. Trình duyệt điều chỉnh từ từ để quân không nhảy giật.
- **Mất kết nối:** tự nối lại sau 1, 2, 4 rồi tối đa 15 giây. Nối lại thì nhận `welcome` mới, không cố vá phần thiếu.
- **Chuyển tab trên điện thoại:** khi quay lại thì kiểm tra kết nối ngay, vì trình duyệt thường ngắt ngầm.
- **Khác phiên bản:** `hello` gửi kèm phiên bản giao thức. Bản cũ được yêu cầu tải lại trang.

## 8. Trình duyệt và Three.js

### Hai cảnh

1. **Giang hồ:** bản đồ chung, chiếm phần lớn thời gian chơi.
2. **Sơn môn:** ngọn núi ba tầng với 8 công trình. Chạm vào công trình để mở bảng.

Hai cảnh dùng chung một `WebGLRenderer`. Chuyển cảnh bằng cách phóng to vào sơn môn.

### Camera và điều khiển

- Camera phối cảnh, góc nghiêng cố định theo độ cao, không xoay.
- Kéo để di chuyển, chụm hoặc lăn chuột để phóng. Dùng được bằng một ngón tay cái.
- Chọn đối tượng bằng cách chiếu tia xuống mặt đất rồi tra lưới, không dò từng mô hình.

### Ba mức chi tiết

| Mức | Quân | Sơn môn và mỏ | Chữ |
| --- | --- | --- | --- |
| Gần | 1 tướng và tối đa 24 đệ tử mỗi đạo | Mô hình đầy đủ | Tên, số quân của mình |
| Vừa | 1 tướng và cờ | Mô hình đơn giản | Tên |
| Xa | Chấm màu và đường đi | Biểu tượng | Tên bang |

### Ngân sách mỗi khung hình

| | Điện thoại | Máy tính |
| --- | --- | --- |
| Lượt vẽ (draw call) | 120 | 250 |
| Tam giác | 300.000 | 1.000.000 |
| Bộ nhớ texture | 96 MB | 256 MB |
| Tỷ lệ điểm ảnh tối đa | 1,5 | 2 |

Cách đạt được:

- **Đệ tử, cây, đá:** `InstancedMesh`. Mỗi đệ tử tối đa 200 tam giác. 40 đạo ở mức gần là 960 đệ tử, khoảng 192.000 tam giác.
- **Công trình và mỏ:** `BatchedMesh` dùng chung một vật liệu và một bảng màu.
- **Địa hình:** chia mảnh 32 × 32 ô, chỉ giữ các mảnh quanh camera.
- **Chuyển động đệ tử:** nhún và vung bằng vertex shader, chưa dùng xương.
- **Bóng đổ:** bóng tròn giả ở điện thoại, một đèn đổ bóng ở máy tính.
- **Chữ trong cảnh:** dùng texture chữ vẽ sẵn, phải có đủ dấu tiếng Việt như `ẵ`, `ỡ`, `ự`.
- **Tiết kiệm pin:** cảnh đứng yên thì giảm còn 15 fps, tab ẩn thì dừng vẽ.
- **Tự hạ chất lượng:** dưới 25 fps trong 5 giây thì giảm tỷ lệ điểm ảnh, rồi giảm số đệ tử.
- **Mất ngữ cảnh WebGL:** bắt sự kiện `webglcontextlost` và dựng lại cảnh từ kho trạng thái.

### Hướng hình ảnh

**Thế giới giấy gấp theo màu tranh Đông Hồ:** low-poly mặt phẳng, khối to rõ, màu đặc không texture. Bảng màu gồm giấy điệp, sỏi son, chàm, hoa hòe, gỉ đồng và than lá tre, nằm ở `apps/client/src/ui/kit/tokens.css`.

- **Nhận ra phái từ xa:** Thiếu Lâm mái vàng tường son, nhiều tầng; Hoa Sơn mái chàm tường trắng, cao nhọn; Minh Giáo mái than viền son, có đài lửa.
- **Nhận ra nhánh đệ tử chỉ bằng dáng:** Hộ Pháp mang khiên lớn, Khinh Công vung kiếm, Ám Khí đội nón rộng vành.
- **Mọi model dựng bằng mã** trong `apps/client/src/models`, nên không cần tải file hình và không vướng bản quyền. Muốn thay bằng model của họa sĩ thì chỉ sửa thư mục này.

### Giao diện

- Màn chính: bản đồ, sơn môn, xuất quân, hiệp khách, Tàng Kinh Các, nhiệm vụ, hoạt động, bang hội, chiến báo, xếp hạng, chat.
- Dải nhiệm vụ trên màn hình luôn chỉ việc nên làm tiếp và dẫn tới đúng chỗ. Đó cũng là phần hướng dẫn người mới.
- Nút bấm tối thiểu 44 × 44 điểm. Không dùng riêng màu sắc để phân biệt địch, ta: luôn kèm biểu tượng.
- Mọi chữ nằm trong file ngôn ngữ, bản thử chỉ có tiếng Việt.
- Bấm lệnh thì nút chuyển sang trạng thái chờ. Kết quả chỉ hiện khi máy chủ xác nhận.

## 9. Bảo mật và chống gian lận

- **Không tin trình duyệt:** tốc độ, quân số, sát thương, vật phẩm đều do máy chủ tính.
- **Không gửi thứ không được thấy:** quân số và đích đến của địch chỉ có sau khi do thám. Người bị nhắm tới nhận cảnh báo kèm giờ tới.
- **Giới hạn tần suất:** 10 lệnh mỗi giây cho mỗi kết nối, mỗi tài khoản một kết nối. Vượt nhiều lần thì ngắt.
- **Đăng nhập bản thử:** mã mời và tên hiển thị, kèm một mã khôi phục. Không thu email hay số điện thoại. Phiên đăng nhập là cookie `HttpOnly`, kết nối WebSocket phải đúng tên miền.
- **Chat:** hiển thị dạng chữ thuần, không nhận HTML.
- **Repo đang công khai:** không đưa khóa, mật khẩu hay file `.env` lên. Ai cũng đọc được công thức và tỷ lệ, nên chống gian lận phải dựa vào máy chủ, không dựa vào việc giấu mã.

## 10. Kiểm thử

| Loại | Nội dung |
| --- | --- |
| Luật chơi | Mỗi quy tắc ở mục 4 có kiểm thử riêng trong `packages/sim` |
| Bất biến | Sinh ngẫu nhiên chuỗi lệnh: tài nguyên không âm, tổng quân không tự sinh ra, mỗi hiệp khách chỉ ở một đạo |
| Khôi phục | Tắt ngang máy chủ giữa trận, bật lại, so dữ liệu với lần ghi cuối |
| Giao thức | Tin sai định dạng, lệnh trùng `id`, lệnh lên đồ của người khác đều bị từ chối |
| Tải | 100 bot, 500 đạo, 50 trận trong 1 giờ; sau đó tăng gấp ba để tìm giới hạn |
| Luồng chính | Playwright: tạo nhân vật, xây, luyện, xuất quân, cướp, nhận mảnh, tham ngộ |
| Model 3D | Kết hợp đo bằng OpenCV và xem bằng mắt, ghi kết quả vào [Kiem_Tra_Model.md](Kiem_Tra_Model.md) |
| Máy thật | Ít nhất một Android tầm trung và một iPhone ở mỗi mốc |

CI chạy kiểm tra kiểu, kiểm thử và đóng gói ở mỗi lần push. Thử tải chạy tay trước khi đóng mỗi mốc.

## 11. Đo lường

Ghi sự kiện vào bảng `analytics`, chỉ gắn mã người chơi, không gắn thông tin cá nhân. Mỗi phiên, trình duyệt gửi một lần fps trung vị lúc kéo bản đồ và thời gian tải.

| Câu hỏi | Cách đo |
| --- | --- |
| Vòng chơi chính có vui không? | Khảo sát cuối đợt: có muốn chơi tiếp không. Số lần cướp mỗi người mỗi ngày |
| Người chơi có tới được phần học chiêu không? | Giờ nhận mảnh đầu tiên, giờ tham ngộ đầu tiên |
| Bị cướp có làm người ta bỏ game không? | Tỷ lệ không quay lại trong 24 giờ sau lần bị cướp đầu tiên, so với người chưa bị cướp |
| Ba phái, ba nhánh có cân bằng không? | Tỷ lệ thắng khi lực chiến hai bên chênh dưới 10% |
| Người mới vướng ở đâu? | Bước hướng dẫn cuối cùng trước khi thoát |
| Máy có chạy nổi không? | fps trung vị, thời gian tải, số lần mất kết nối theo loại máy |

## 12. Triển khai

- Một máy ảo đặt gần Việt Nam (ví dụ Singapore), chạy Docker Compose gồm Caddy (HTTPS và file tĩnh), máy chủ game và PostgreSQL.
- Hai môi trường: thử nội bộ và đợt thử 20 người.
- Cập nhật máy chủ: báo trước trong game, dừng giờ thế giới, ghi lần cuối, khởi động lại. Mục tiêu gián đoạn dưới 1 phút.
- Công cụ quản trị chạy bằng dòng lệnh: tạo mã mời, cấm chat, khóa tài khoản, tặng tài nguyên, dựng lại thế giới. Mọi thao tác ghi vào `admin_actions`.
- Cảnh báo khi: nhịp mô phỏng quá 200 ms, ghi dữ liệu lỗi, máy chủ tắt.

## 13. Các mốc

Sáu mốc này nằm trong bước 2 "Bản thử đơn sơ" của lộ trình thiết kế. Chưa đạt điều kiện thì chưa sang mốc sau.

| Mốc | Làm gì | Đạt khi |
| --- | --- | --- |
| **M0. Khung** | Repo, CI, kết nối hai phía, triển khai thử | Mở link trên điện thoại, thấy mặt đất 3D và giờ thế giới chạy đúng |
| **M1. Bản đồ sống** | Địa hình, camera, hành quân, vùng nhìn, bot | Qua bài thử tải ở mục 10 và đạt fps mục tiêu trên máy thật |
| **M2. Xây và luyện** | Đăng nhập bằng mã mời, 8 công trình, luyện quân, thu thập, sơn tặc, lưu trữ | Chơi một mình từ cấp 1 lên 5; tắt ngang máy chủ không mất quá 1 giây |
| **M3. Cướp và học** | Đánh người chơi, tàn quyển, võ công, chữa thương, ác danh, khiên, báo cáo trận | Luồng chính ở mục 10 chạy trọn; 5 người trong nhóm chơi đủ vòng |
| **M4. Bang hội** | Bang, chat, tiếp viện, tập kết | Hai bang đánh nhau một buổi không có lỗi chặn |
| **M5. Thử 20 người** | Hướng dẫn mở đầu, đo lường, sửa lỗi, khảo sát | 20 người ngoài nhóm chơi 3 ngày và phần lớn muốn chơi tiếp |

**Cân bằng:** mô phỏng ba nhánh (bước 1 của lộ trình thiết kế) đã chạy, kết quả ở mục 4.5. Tiêu chí "không nhánh nào thắng quá 55%" tính gộp trên nhiều đối thủ ngang sức với đủ kiểu phối quân, vì trong cặp khắc trực tiếp bên khắc luôn thắng.

## 14. Rủi ro kỹ thuật

| Rủi ro | Cách xử lý |
| --- | --- |
| Điện thoại yếu không đạt 30 fps | Đo ở M1 với hình tạm, có ba mức chi tiết và tự hạ chất lượng |
| Một tiến trình quá tải khi lên hàng nghìn người | `packages/sim` tách riêng, mỗi thế giới là một tiến trình. Chia một thế giới ra nhiều tiến trình là việc của bước 3 |
| Người chơi web không biết mình đang bị đánh | Sau bản thử: thông báo đẩy qua trình duyệt. Trong bản thử: khiên và báo cáo trận rõ ràng |
| Three.js đổi giao diện lập trình giữa các bản | Ghim phiên bản, gom shader vào `materials/` |
| Phạm vi phình ra | Nhiệm vụ và hoạt động đã được đưa vào ở bản nháp 2. Thứ khác ngoài mục 2 chỉ được thêm sau M5 |

## 15. Việc cần quyết định

- [ ] Xác nhận sáu điểm spec tự chọn ở mục 1
- [ ] Xác nhận hướng hình ảnh ở mục 8, hoặc chọn hướng khác
- [ ] Đội có bao nhiêu người: cần để ước lượng thời gian từng mốc
- [ ] Nhà cung cấp máy chủ và tên miền: cần ở M0
- [ ] Repo để công khai hay riêng tư khi bắt đầu viết mã
- [ ] Hỏi luật sư về giấy phép trước khi mở cho người ngoài danh sách mời

## Phụ lục: từ dùng trong mã

| Trong game | Trong mã | Trong game | Trong mã |
| --- | --- | --- | --- |
| Môn phái | `sect` | Tàn quyển | `fragment` |
| Sơn môn | `stronghold` | Võ công | `technique` |
| Hiệp khách | `hero` | Tuyệt kỹ | `signature` |
| Đệ tử | `troop` | Ác danh | `infamy` |
| Hộ Pháp | `guard` | Bang hội | `guild` |
| Khinh Công (nhánh) | `swift` | Tập kết | `rally` |
| Ám Khí | `ranged` | Sơn tặc | `bandit` |
| Đạo quân | `army` | Khiên | `shield` |
