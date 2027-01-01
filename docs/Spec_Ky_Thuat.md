# Sơn Môn Tranh Bá: spec kỹ thuật bản thử đầu tiên

1 thg 1, 2027 · Bản nháp 3 · Đi kèm [tài liệu thiết kế](Son_Mon_Tranh_Ba.md)

## 1. Tóm tắt

Sơn Môn Tranh Bá là game chiến thuật online chạy thẳng trên trình duyệt, dựng hình bằng Three.js. Spec này mô tả **bản thử đầu tiên**: 8 phái, 40 hiệp khách, 1 bản đồ chung cho 100 người, hành quân thời gian thực, kèm nhiệm vụ và hoạt động hằng ngày. Bản thử phải trả lời một câu: xuất chinh, cướp tàn quyển rồi mang về học có vui không?

Năm quyết định kỹ thuật chính:

1. **Máy chủ quyết định mọi kết quả.** Trình duyệt chỉ gửi ý định và vẽ lại những gì máy chủ báo.
2. **Gửi lộ trình, không gửi vị trí.** Mỗi đạo quân được mô tả bằng đường đi, giờ xuất phát và tốc độ. Hai bên tự tính vị trí bằng cùng một hàm, nên băng thông rất thấp.
3. **Một tiến trình Node.js giữ cả thế giới trong bộ nhớ**, ghi xuống PostgreSQL mỗi giây. Với 100 người thì chưa cần chia máy chủ.
4. **Three.js chỉ vẽ thế giới 3D.** Bảng, nút và chữ dài là HTML.
5. **Làm bản đồ chung và thử tải trước**, vì đó là phần khó nhất.

**Bản nháp 2** thêm nhiệm vụ, tám hoạt động (mục 4.9) và môn phái do máy điều khiển (mục 4.10).

**Bản nháp 3** đưa vào đủ 8 phái và 40 hiệp khách thay vì 3 phái và 9 người, cùng những luật mà các phái mới cần: nhánh Cơ Quan, tỷ võ đầu trận, phục kích, bẫy và tháp, mời hiệp khách phái khác (mục 4.11). Hiệp khách, công trình và ma đầu lên mid-poly, tuyệt kỹ có hiệu ứng riêng (mục 8). Con số đúng nhất luôn nằm trong `packages/config`.

### Chỗ spec tự chọn, cần xác nhận

Tài liệu thiết kế chưa nói hoặc có chỗ mâu thuẫn ở năm điểm sau:

| Vấn đề | Spec chọn | Lý do |
| --- | --- | --- |
| Ác danh không có trong bảng phạm vi bản thử | Đưa vào bản rút gọn (mục 4.7) | Thiếu nó thì Minh Giáo chỉ có lợi, và người mới không được bảo vệ |
| Hiệp khách có bốn phẩm, nhưng người mới chỉ có Hiệp Sĩ | Phẩm không cộng chỉ số, chỉ quyết định thứ tự gia nhập và giá mời (mục 4.2) | Người mới không thua chỉ vì chưa có Tuyệt Thế |
| Chưa nêu 8 công trình nào | Danh sách ở mục 4.3; Mật Khố gộp vào Chính Điện | Ưu tiên những gì vòng chơi cần |
| Kinh mạch và thần binh không được nhắc tới | Để sau | Không cần để trả lời câu hỏi của bản thử |
| Nền tảng đầu tiên còn để ngỏ | Web, chạy cả máy tính lẫn điện thoại | Theo yêu cầu làm game web |

## 2. Phạm vi

| Hệ thống | Có trong bản thử | Để sau |
| --- | --- | --- |
| Môn phái | Đủ 8 phái, mỗi phái một luật riêng | Phản Môn Lệnh |
| Hiệp khách | 40 người, cấp 1–20, 3 ô võ công, 1 tuyệt kỹ, quan hệ giữa chủ tướng và phó tướng, mời người phái khác | Hợp kích, kinh mạch, thần binh |
| Sơn môn | 8 công trình, cấp tối đa 10; bẫy và tháp của Mặc Gia | Trang trí |
| Đệ tử | Hộ Pháp, Khinh Công, Ám Khí, Cơ Quan; 2 bậc; mỗi phái một loại đệ tử đặc biệt | Bậc 3–5 |
| Bản đồ | 1 vùng, hành quân thời gian thực, phục kích | Nhiều vùng, ngày đêm, đường tắt khinh công |
| Giao tranh | Thu thập, sơn tặc, cướp sơn môn, tỷ võ đầu trận, tàn quyển, ác danh rút gọn | Tù binh, trận pháp |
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
| 100 người mới, 102 đạo | 7 ms | 12 ms | 1,0 KB/giây | Đạt |
| 170 người đã phát triển, 512 đạo, 144 đạo đang đánh, 110 bẫy và đạo đang nấp | 79 ms | 30 ms | 2,7 KB/giây | Đạt |

Mỗi người tối đa ba đạo nên phải 170 bot mới có 500 đạo. Độ trễ chưa gồm đường truyền thật. Tắt ngang máy chủ mất tối đa 1 giây dữ liệu.

Trang tải lần đầu khoảng 680 KB sau nén, gồm cả phông chữ, model và âm thanh.

**WebKit** (nhân của Safari, bản 2.52 trên Linux): lập môn phái, xây, luyện, xuất quân và thắng trận đầu chạy trọn ở cỡ điện thoại và máy tính, không có lỗi nào. Đây chưa phải Safari trên iPhone: chữ, âm thanh, card đồ họa và thanh địa chỉ vẫn phải xem trên máy thật.

**Firefox** 162 thật: cùng lượt chơi ấy chạy trọn ở hai cỡ màn hình, không có lỗi nào. Firefox không gộp được nhiều hình vào một lượt vẽ nên tốn hơn: 40 lượt ở bản đồ thay vì 26, vẫn xa mức 250.

**Âm thanh** (kết xuất 40 giây mỗi loại rồi đo bằng ffmpeg): nhạc nền −28 LUFS, nhạc trận −23 LUFS, trận đông nhất −16 LUFS với đỉnh −1,8 dB, không vỡ tiếng. Nghe có hay không thì phải nghe bằng tai.

**Chưa đo:** khung hình và bộ nhớ trên điện thoại thật.

## 4. Luật chơi bản thử

Mọi con số trong mục này là giá trị khởi điểm. Chúng nằm trong `packages/config`, sửa được mà không đụng tới mã.

### 4.1 Bản đồ

- Lưới 256 × 256 ô cho 100 người. Kích thước là cấu hình: **đợt thử 20 người dùng 128 × 128** để mật độ gần như không đổi.
- Địa hình: đồng bằng (đi được), rừng (đi chậm 20%), núi và sông (không đi được), cầu và đèo (lối qua).
- Sơn môn chiếm 3 × 3 ô. Khoảng cách trung bình giữa hai sơn môn là 25 ô.
- Tốc độ gốc 0,25 ô/giây: sang hàng xóm mất khoảng 1 phút 40 giây, từ biên vào tâm khoảng 8 phút 30 giây.
- Mỏ và sơn tặc mọc lại theo giờ, cấp cao dần khi vào tâm.
- **Quanh nhà người mới** luôn có ít nhất 1 trại sơn tặc cấp 1 và 3 trại cấp 2. Máy chủ bù cho đủ lúc tạo nhân vật và lúc mở hồi 2, phòng khi hàng xóm đã dẹp sạch.
- Mỗi người được dời sơn môn miễn phí 2 lần, để về gần bang.

### 4.2 Môn phái

| Phái | Luật riêng | Đệ tử đặc biệt |
| --- | --- | --- |
| Thiếu Lâm | Quân giữ sơn môn của mình hoặc đồng minh hồi 0,03% quân ban đầu mỗi giây trong trận, lấy từ số bị thương | Côn Tăng (Hộ Pháp) |
| Võ Đang | Dội lại 25% sát thương tuyệt kỹ nhận vào | Kiếm Đạo Sĩ (Khinh Công) |
| Nga Mi | Dược Lư chữa nhanh hơn 30%. Chữa giúp được đồng bang: mỗi lần 60 người cho mỗi cấp Dược Lư, 1 ngân lượng mỗi người, chờ 30 phút. Chữa giúp được cả môn phái do máy điều khiển (mục 4.10) | Loan Vũ Nữ Hiệp (Khinh Công) |
| Hoa Sơn | Thắng tỷ võ đầu trận thì được cộng gấp đôi: 10% sát thương thay vì 5% | Kiếm Khách (Khinh Công) |
| Cái Bang | Thu thập nhanh hơn 15%. Cảnh báo ghi rõ quân nào đang kéo tới mình và đồng bang. Nhận ra mai phục và bẫy trong 6 ô | Trúc Trượng Đội (Hộ Pháp) |
| Đường Môn | Cho quân nấp trong rừng và đèo để đánh úp (mục 4.11) | Ảnh Vệ (Ám Khí) |
| Minh Giáo | Cướp được nhiều hơn 20%, ác danh tăng nhanh gấp 1,5 lần | Huyết Y Sứ (Ám Khí) |
| Mặc Gia | Đặt 3 bẫy và 1 tháp canh trên bản đồ (mục 4.11) | Mộc Nhân Xa (Cơ Quan) |

- Chọn phái một lần khi tạo nhân vật. Luật tính theo phái của **người chơi**, không theo phái của hiệp khách dẫn quân.
- Năm hiệp khách của phái gia nhập khi Chính Điện đạt cấp 1, 3, 5, 7 và 9, từ Hiệp Sĩ tới Tuyệt Thế.
- Đệ tử đặc biệt là bậc Nội Môn của một nhánh, mạnh hơn 6%.
- **Phẩm không ảnh hưởng tới chỉ số.**

### 4.3 Sơn môn

| Công trình | Chức năng |
| --- | --- |
| Chính Điện | Giới hạn cấp của công trình khác, cỡ đạo quân, số đạo quân, mức tài nguyên được bảo vệ |
| Linh Điền | Sản xuất lương thực |
| Trúc Lâm | Sản xuất gỗ |
| Khoáng Động | Sản xuất huyền thiết |
| Diễn Võ Trường | Luyện đệ tử; cấp 4 mở nhánh Cơ Quan, cấp 6 mở bậc Nội Môn |
| Dược Lư | Chữa đệ tử bị thương |
| Tàng Kinh Các | Ghép tàn quyển, chọn võ công đang truy tầm |
| Sơn Môn | Tường: tăng 3% phòng thủ mỗi cấp cho quân giữ nhà |

- **Ngân lượng không sản xuất được.** Chỉ có từ mỏ bạc, sơn tặc và cướp. Ngân lượng dùng để tham ngộ võ công, nên muốn học thì phải xuất chinh.
- Hai hàng chờ xây dựng cho mọi người.
- **Cỡ đạo:** 200 quân × cấp Chính Điện. **Số đạo:** 1 lúc đầu, 2 từ cấp 3, 3 từ cấp 8.
- **Luyện quân:** mỗi đệ tử Ngoại Môn tốn 6 giây, 10 lương thực, 5 gỗ và 5 huyền thiết. Mỗi cấp Diễn Võ Trường trên cấp 1 giảm 4% thời gian. Ở cấp 10, luyện đủ 3 đạo 2.000 quân mất khoảng 6 giờ 24 phút. Mỗi cỗ Cơ Quan tốn 8 giây, 6 lương thực, 12 gỗ và 8 huyền thiết.
- **Chữa thương:** tốn một nửa thời gian và tài nguyên so với luyện mới.
- **Tài nguyên được bảo vệ:** 4 giờ sản lượng của mỏ cùng cấp.

Nhịp phát triển được tính cho đợt thử kéo dài 3 ngày:

| Cấp | Thời gian xây Chính Điện | Chi phí mỗi loại | Sản lượng mỗi giờ của mỏ |
| --- | --- | --- | --- |
| 2 | 1 phút | 200 | 810 |
| 3 | 4 phút | 380 | 1.100 |
| 4 | 20 phút | 720 | 1.500 |
| 6 | 3 giờ | 2.600 | 2.700 |
| 8 | 9 giờ | 9.400 | 4.900 |
| 10 | 18 giờ | 34.000 | 8.900 |

- Thời gian xây nằm trong bảng `MAIN_HALL_SECONDS`; chi phí = 200 × 1,9^(cấp − 2); sản lượng = 600 × 1,35^(cấp − 1).
- Bảy công trình còn lại tốn một nửa thời gian và chi phí của Chính Điện cùng cấp.
- Còn từ 60 giây trở xuống thì hoàn tất ngay, miễn phí. Nhờ vậy vài phút đầu trôi nhanh.

Đo bằng người chơi máy bấm gần tối ưu (`node packages/sim/balance/pacing.ts 3`), tính cả thẻ tăng tốc và phần thưởng nhiệm vụ:

| Mốc | Đạt được sau |
| --- | --- |
| Chính Điện cấp 4 | 8–9 phút |
| Cướp được sơn môn đầu tiên | trong 57 phút nếu ít người; một nửa số người trong 30 phút, chín phần mười trong 46 phút nếu 100 người cùng vào |
| Chính Điện cấp 6 | 1,5–3 giờ |
| Chính Điện cấp 8 | khoảng 12 giờ |
| Chính Điện cấp 10 | khoảng 31 giờ |
| Chương 8, chương cuối | chưa xong sau 3 ngày |

Người thật sẽ chậm hơn. Công thức cũ cho lên cấp tối đa trong chưa tới một ngày, nên đợt thử 3 ngày sẽ hết việc để làm.

### 4.4 Hành quân

- Một đạo gồm 1 chủ tướng, tối đa 1 phó tướng và các nhánh đệ tử trộn tùy ý. Tuyệt kỹ của phó tướng không kích hoạt, trừ vài người có hiệu ứng ghi rõ "kể cả khi làm phó tướng".
- Trạng thái: `đi` → `thu thập`, `giao chiến` hoặc `đồn trú` → `về` → `giải tán`.
- Đổi hướng hoặc rút lui được bất cứ lúc nào, kể cả khi đang đánh. Đối phương được phép đuổi theo.
- Khi đuổi một mục tiêu đang di chuyển, máy chủ tính lại đường mỗi giây.
- Hai đạo đi ngang nhau không tự đánh. Chỉ đánh khi một bên chọn bên kia làm mục tiêu, hoặc khi đi qua chỗ Đường Môn mai phục.
- **Nhánh ảnh hưởng tốc độ:** đạo toàn Khinh Công nhanh hơn 15%, đạo toàn Cơ Quan chậm hơn 25%. Đạo trộn tính theo tỷ lệ.
- Mỗi đệ tử mang 10 đơn vị tài nguyên, mỗi cỗ Cơ Quan mang 25. Mỏ nhả 12.000 đơn vị mỗi giờ, nên một đạo 2.000 quân đầy tải sau 1 giờ 40 phút.

### 4.5 Giao tranh

Máy chủ tính giao tranh mỗi giây. Số quân bên B mất trong một giây khi bị A đánh:

```
mất_B = K × √(quân_A_hiện_tại × quân_A_ban_đầu) × khắc × (công_A / thủ_B) × (1 + tổng_thưởng)
K = 0,0115
```

- **Khắc nhau:** Hộ Pháp > Khinh Công > Ám Khí > Hộ Pháp. Đánh nhánh mình khắc nhân 1,2, đánh nhánh khắc mình nhân 0,85. Đạo trộn nhánh thì lấy trung bình theo tỷ lệ quân hai bên.
- **Cơ Quan:** không khắc ai và không bị ai khắc, đánh ngoài đồng rất yếu, nhưng bỏ qua tường. Phần Cơ Quan trong đạo × 4 là phần tác dụng của Sơn Môn bị bỏ qua, nên mang 25% là bỏ qua hết.
- **Bậc Nội Môn:** công và thủ nhân 1,35 so với Ngoại Môn, chi phí luyện gấp đôi.
- **Bị vây:** mỗi đạo địch thứ hai trở đi cộng 5% sát thương, tối đa 15%. Đạo nhỏ hơn 10% quân bên bị vây thì không tính, để không ai dùng đạo một người làm mồi.
- **Đánh nhiều đạo cùng lúc:** chia sức theo quân số từng đạo. Tuyệt kỹ vẫn đánh đủ lực lên từng đạo.
- **Giảm sát thương có sàn:** cộng dồn nhiều tới đâu thì vẫn nhận ít nhất 25%.
- **Phó tướng:** cấp tính một nửa, võ công tính đủ. Hai người trùng một chiêu thì chỉ tính một lần.
- **Tuyệt kỹ:** loại chủ động tự tung khi đầy nộ, khoảng 30 giây một lần. Loại bị động luôn có hiệu lực khi người đó làm chủ tướng.
- **Đánh từ phía sau:** góc đánh tới lệch dưới 60° so với sau lưng mục tiêu. Dùng cho tuyệt kỹ của Thẩm Tiểu Lâu, võ công Ẩn Ảnh Bộ và mọi trận đánh úp.
- **Quan hệ:** chủ tướng và phó tướng là anh em, sư đồ, gia đình, người yêu hoặc bạn thì thêm 4% sát thương. Từng yêu nhau: thêm 6% sát thương nhưng cũng nhận thêm 6%. Kẻ thù: giảm 5% sát thương. Có 32 cặp như vậy.

Mô phỏng cân bằng (`node packages/sim/balance/run.ts 450`, 1/1/2027, 450 trận mỗi cặp phái, quân hai bên lệch trong ±10%):

| Đo gì | Kết quả |
| --- | --- |
| Trận ngang sức | 111–182 giây, đủ thời gian gọi tiếp viện |
| Khắc chế, cùng quân số | Bên khắc thắng và còn 44% quân. Bên bị khắc cần đông hơn 19% để hòa |
| Từng nhánh, ngoài đồng | Hộ Pháp 46–48%, Khinh Công 46–49%, Ám Khí 45–47%, trộn đều 51–52% |
| Mang 25% Cơ Quan | Ngoài đồng chỉ thắng 19–21%. Đi cướp thì mạnh hơn 0,3% trước tường cấp 6, 2,6% ở cấp 8, 4,7% ở cấp 10 |
| Cặp phái lệch nhất | 58% |
| Hai đạo ngang cỡ vây một đạo | 38 giây là tan |

Tỷ lệ thắng của từng phái, gộp đánh ngoài đồng, cướp và giữ sơn môn, có và không có tỷ võ:

| Phái | Chính Điện 3 | Chính Điện 6 | Chính Điện 8 | Chính Điện 10 |
| --- | --- | --- | --- | --- |
| Thiếu Lâm | 48% | 52% | 51% | 51% |
| Võ Đang | 52% | 53% | 52% | 50% |
| Nga Mi | 48% | 49% | 52% | 47% |
| Hoa Sơn | 47% | 48% | 48% | 52% |
| Cái Bang | 50% | 51% | 52% | 51% |
| Đường Môn | 48% | 50% | 49% | 49% |
| Minh Giáo | 52% | 50% | 49% | 51% |
| Mặc Gia | 54% | 48% | 47% | 49% |

Đạt cả ba tiêu chí: mỗi phái 45–55%, không cặp nào quá 62%, không nhánh nào quá 55%.

Cần theo dõi khi chơi thật:

- Đạo bị hai đạo ngang cỡ vây khó kịp gọi viện binh.
- Trận giữa hai đạo thuần nhánh khắc nhau chỉ khoảng 90 giây.
- Mặc Gia đánh ngoài đồng chỉ thắng 42–44% từ Chính Điện 6, bù lại bằng cướp 54–58%.
- Giá trị của 11 hiệp khách thiên về kinh tế và hỗ trợ chưa đo được, vì nằm ngoài giao tranh.

Bốn mươi hiệp khách và tuyệt kỹ:

| Phái | Hiệp khách | Phẩm | Tuyệt kỹ | Hiệu ứng |
| --- | --- | --- | --- | --- |
| Thiếu Lâm | Nhất Đậu | Hiệp Sĩ | Gánh Nước Lên Non | Luôn có hiệu lực: sức mang tăng 20% |
| Thiếu Lâm | Giác Hải | Danh Hiệp | Côn Quét Ngàn Quân | Đầy nộ: đánh mọi đạo đang giao chiến với mình trong 3 ô, mạnh bằng 3 giây đánh thường |
| Thiếu Lâm | Giác Không | Danh Hiệp | Phục Hổ Quyền | Luôn có hiệu lực: thêm 30% sát thương lên sơn tặc và ma đầu |
| Thiếu Lâm | Tuệ Minh | Tông Sư | Chuông Sớm | Đầy nộ: xóa hiệu ứng xấu cho mình và đồng minh trong 4 ô, nhận ít hơn 35% sát thương trong 10 giây |
| Thiếu Lâm | Viên Dung Đại Sư | Tuyệt Thế | Vạn Cân Trụ | Đầy nộ: nhận ít hơn 45% sát thương trong 10 giây khi giữ sơn môn hoặc đồn trú, 25% khi ở ngoài |
| Võ Đang | Bạch Thạch | Hiệp Sĩ | Hái Thuốc Đêm Trăng | Luôn có hiệu lực: thu lương thực nhanh hơn 25% |
| Võ Đang | Tống Hành Chu | Danh Hiệp | Thuận Thủy Kiếm | Đầy nộ: đánh một đạo, mạnh bằng 2,5 giây đánh thường. Mỗi lần tung sau mạnh thêm 30%, tối đa ba lần |
| Võ Đang | Diệp Tĩnh | Danh Hiệp | Dưỡng Khí Quyết | Luôn có hiệu lực, kể cả khi làm phó tướng: cả đạo tích nộ nhanh hơn 15% |
| Võ Đang | Lạc Vân Tử | Tông Sư | Lấy Nhu Thắng Cương | Địch càng đông, sát thương nhận vào càng giảm, tối đa 15%. Đầy nộ: đánh một đạo; trong 6 giây nó yếu đi 15% |
| Võ Đang | Huyền Vi Chân Nhân | Tuyệt Thế | Vô Cực Hồi Phong | Đầy nộ: trong 10 giây, dội lại 40% mọi sát thương nhận vào |
| Nga Mi | A Linh | Hiệp Sĩ | Thuốc Đắng Dã Tật | Khi rảnh ở nhà: Dược Lư chữa nhanh hơn 20% |
| Nga Mi | Liễu Như Sương | Danh Hiệp | Phi Hoa Kiếm | Đầy nộ: đánh một đạo, mạnh bằng 3,5 giây đánh thường. Đuổi kịp địch đang đi thì cả trận mạnh hơn 20% |
| Nga Mi | Tô Cẩm Tú | Danh Hiệp | Ngàn Tơ Trận | Khi trấn giữ: quân địch kéo tới sơn môn đi chậm hơn 20%. Luôn nhận ít hơn 6% sát thương |
| Nga Mi | Hàn Bích Vân | Tông Sư | Sương Giá Kiếm | Đầy nộ: đánh một đạo; trong 8 giây nó yếu đi 20% và tích nộ chậm bằng nửa |
| Nga Mi | Loan Ngọc Dao | Tuyệt Thế | Loan Vũ Hồi Xuân | Đầy nộ: 3,5% quân ban đầu từ bị thương trở lại hàng ngũ, cho mình và một đạo đồng minh trong 5 ô |
| Hoa Sơn | Lão Thiết | Hiệp Sĩ | Lửa Lò Không Tắt | Luôn có hiệu lực: khai thác huyền thiết nhanh hơn 25% |
| Hoa Sơn | Thẩm Tiểu Lâu | Danh Hiệp | Truy Phong Kiếm | Đầy nộ: đánh một đạo, mạnh bằng 3 giây đánh thường. Đánh từ phía sau thì 20 giây đầu trận mạnh hơn 30% |
| Hoa Sơn | Lục Đoạn Thủy | Danh Hiệp | Đoạn Thủy Đao | Đầy nộ: đánh một đạo, mạnh bằng 3 giây đánh thường. Dẫn quân tập kết thì mạnh hơn 12% |
| Hoa Sơn | Cố Kiếm Nô | Tông Sư | Bách Kiếm Tề Minh | Đầy nộ: đánh tối đa 3 đạo địch trước mặt, mạnh bằng 4 giây đánh thường |
| Hoa Sơn | Thẩm Trường Phong | Tuyệt Thế | Một Kiếm Hỏi Tâm | Đầy nộ: đánh một đạo, mạnh bằng 4,5 giây đánh thường. Thắng tỷ võ thì lần tung đầu mạnh hơn 50% |
| Cái Bang | A Phúc | Hiệp Sĩ | Nhanh Chân Lẹ Tay | Luôn có hiệu lực: mang tài nguyên về nhanh hơn 25% |
| Cái Bang | Hoa Tam Nương | Danh Hiệp | Gậy Trúc Kết Trận | Đầy nộ: nhận ít hơn 40% sát thương trong 8 giây khi giữ nhà, 35% khi ở ngoài. Cùng đồng minh giữ một sơn môn thì giảm thêm 10% |
| Cái Bang | Hà Bán Thành | Danh Hiệp | Nửa Thành Cơm Áo | Luôn có hiệu lực: mình và đồng bang thu thập trong 6 ô quanh đạo này nhanh hơn 15% |
| Cái Bang | Mạc Thiên Lý | Tông Sư | Ngàn Dặm Nghe Gió | Luôn có hiệu lực: nhận ra quân mai phục và bẫy trong 12 ô. Khi rảnh ở nhà: do thám nhanh hơn 50%. Đầy nộ: đánh một đạo; trong 5 giây nó yếu đi 15% |
| Cái Bang | Tiêu Bất Y | Tuyệt Thế | Say Nghiêng Trời | Đầy nộ: đánh tối đa 2 đạo, mạnh bằng 3 giây đánh thường, mất càng nhiều quân càng mạnh, tối đa 7 giây |
| Đường Môn | Hắc Nha | Hiệp Sĩ | Quạ Đêm | Khi rảnh ở nhà: do thám nhanh hơn 25% và không bị phát hiện |
| Đường Môn | Đường Cô Hồng | Danh Hiệp | Cô Tiễn Xuyên Vân | Đầy nộ: bắn một đạo, mạnh bằng 3,5 giây đánh thường |
| Đường Môn | Đường Song Phi | Danh Hiệp | Phi Yến Rút Lui | Luôn có hiệu lực: về nhà nhanh hơn 30%, thêm 10% sát thương lên quân đang thu thập |
| Đường Môn | Ôn Nhược Lan | Tông Sư | Hương Bảy Ngày | Đầy nộ: hạ độc một đạo. Trong 12 giây nó hao quân dần, tổng cộng bằng khoảng 5 giây đánh thường |
| Đường Môn | Đường Vô Ảnh | Tuyệt Thế | Mưa Kim Ngàn Ảnh | Đầy nộ: đánh tối đa 2 đạo, mạnh bằng 5,5 giây đánh thường. Đánh úp thì vào trận đã đầy nộ và lần tung đầu mạnh hơn 50% |
| Minh Giáo | Quỷ Tiểu Thất | Hiệp Sĩ | Vơ Vét Sạch Sẽ | Luôn có hiệu lực: sức mang tăng 20% khi cướp |
| Minh Giáo | Đồ Tam Đao | Danh Hiệp | Ba Đao Đoạt Của | Đầy nộ: đánh một đạo, mạnh bằng 3 giây đánh thường. Luôn thêm 20% sát thương lên quân đang thu thập |
| Minh Giáo | Hồng Yên | Danh Hiệp | Khúc Mê Hồn | Đầy nộ: đánh một đạo; trong 8 giây nó không tích được nộ |
| Minh Giáo | Lệ Hàn Giang | Tông Sư | Huyết Thủ Phá Quan | Đầy nộ: đánh một đạo, mạnh bằng 4,5 giây đánh thường. Luôn thêm 6% sát thương lên quân giữ sơn môn |
| Minh Giáo | Dạ Vô Nguyệt | Tuyệt Thế | Trăng Máu Giữa Trời | Đầy nộ: trong 10 giây, hồi quân bị thương bằng 55% sát thương gây ra |
| Mặc Gia | Mộc Đinh | Hiệp Sĩ | Đục Đẽo Thâu Đêm | Khi rảnh ở nhà: xây và nâng cấp công trình nhanh hơn 10% |
| Mặc Gia | Lỗ Đại Chùy | Danh Hiệp | Tường Sắt Vách Đồng | Khi trấn giữ: Sơn Môn vững hơn 25%. Đầy nộ: nhận ít hơn 40% sát thương trong 8 giây khi giữ nhà, 30% khi ở ngoài |
| Mặc Gia | Mặc Linh | Danh Hiệp | Bẫy Liên Hoàn | Đặt thêm được 1 bẫy, kể cả khi bạn không thuộc Mặc Gia. Bẫy gây thêm 50% thương vong |
| Mặc Gia | Cơ Thanh Ly | Tông Sư | Tám Cửa Khóa Trận | Đầy nộ: đánh một đạo; trong 6 giây nó yếu đi 25% và không rút lui được |
| Mặc Gia | Mặc Diễn | Tuyệt Thế | Thần Cơ Phá Thành | Cơ Quan phá tường nhanh hơn 50%. Đầy nộ: đánh tối đa 3 đạo, mạnh bằng 5,5 giây đánh thường; mang càng nhiều Cơ Quan càng mạnh, tối đa 7,5 giây |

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

Trung bình cần 4,7 lần cướp thành công để học một chiêu nếu chỉ tính nguồn số 2. Mục tiêu: đa số người chơi học được chiêu phái khác trước khi hết ngày thứ hai. Trong mô phỏng 100 người, ai cũng học được sau 16 giờ.

Người bị cướp không mất mảnh hay võ công. Báo cáo trận của họ ghi rõ điều này.

Hai mươi bốn võ công của bản thử (tên tạm, cần tra trùng trước khi dùng chính thức):

| Phái | Nội công | Ngoại công | Khinh công |
| --- | --- | --- | --- |
| Thiếu Lâm | Tĩnh Tâm Công: Nhận ít hơn 4% sát thương | Mộc Côn Pháp: Thêm 8% sát thương lên nhánh Khinh Công | Thạch Giai Bộ: Về nhà nhanh hơn 15% |
| Võ Đang | Lưu Vân Công: Nhận ít hơn 20% sát thương từ tuyệt kỹ | Hồi Lưu Kiếm: Dội lại 3% mọi sát thương nhận vào | Hạc Ảnh Bộ: Mang tài nguyên về nhanh hơn 20% |
| Nga Mi | Bạch Lộ Công: Nhận ít hơn 3% sát thương, và thêm 6% quân mất chỉ bị thương thay vì tử vong | Lạc Vũ Kiếm: Thêm 8% sát thương lên nhánh Ám Khí | Đạp Tuyết Bộ: Đi tiếp viện nhanh hơn 30% |
| Hoa Sơn | Hàn Tùng Quyết: Tích nộ nhanh hơn 20% | Liên Phong Kiếm: Tuyệt kỹ đầu tiên trong trận mạnh hơn 60% | Vân Đài Bộ: Hành quân nhanh hơn 10% |
| Cái Bang | Túy Ẩm Công: Mất càng nhiều quân đánh càng mạnh, tối đa 18% | Trúc Ảnh Bổng: Thêm 3% sát thương, lên sơn tặc và ma đầu thì thêm 12% nữa | Bách Gia Bộ: Thu thập nhanh hơn 10% |
| Đường Môn | Hương Khuất Công: Thêm 15% sát thương lên đạo đã mất quá nửa quân | Xuyên Diệp Tiêu: Thêm 8% sát thương lên nhánh Hộ Pháp | Ẩn Ảnh Bộ: 20 giây đầu mạnh hơn 20% khi đánh từ phía sau hoặc đánh úp |
| Minh Giáo | Huyết Diễm Công: Thêm 6% sát thương. Thắng trận thì 15% quân bị thương trở lại đội ngũ | Đoạt Mệnh Trảo: Thêm 3% sát thương, lên quân đang thu thập thì thêm 5% nữa | Dạ Hành Bộ: Đối thủ nhận cảnh báo bị đánh trễ hơn 20 giây |
| Mặc Gia | Cơ Tâm Quyết: Thêm 8% sát thương, khi giữ sơn môn thì thêm 2% nữa | Thiên Công Chùy: Thêm 2% sát thương, lên quân giữ sơn môn thì thêm 3% nữa | Mộc Diên Bộ: Cơ Quan không còn làm chậm đạo quân |

### 4.7 Cướp đoạt, ác danh và bảo vệ người yếu

- **Cướp sơn môn:** lấy tối đa 30% tài nguyên ngoài phần được bảo vệ, không vượt quá sức mang.
- **Quân về nhà giữa lúc bị đánh** thì nhập trận luôn, và được tính vào quân số trên chiến báo của cả hai bên. Áp dụng cho đạo vừa về, đệ tử vừa luyện xong, vừa chữa xong và viện binh.
- **Do thám** báo quân giữ nhà, viện binh, và số quân của chủ nhà đang ở ngoài (không nói ở đâu). Giao diện ước lượng thắng thua theo trường hợp xấu nhất: cả số đang ở ngoài cũng về kịp. Tin quá 5 phút thì ghi là tin cũ.
- **Hệ số chênh lệch** = lực chiến người thủ ÷ lực chiến người công, tính theo cả tài khoản:

| Hệ số | Lợi phẩm | Tàn quyển | Ác danh |
| --- | --- | --- | --- |
| Từ 0,8 | 100% | Có | +8 |
| 0,5 đến dưới 0,8 | 50% | Có | +16 |
| Dưới 0,5 | 0% | Không | +32 |

- **Cướp quân đang thu thập:** ác danh +2.
- **Ác danh từ 0 tới 100**, giảm 1 mỗi giờ. Từ 50 trở lên là **bị truy nã**: vị trí hiện trên bản đồ của mọi người, và ai cướp được thì nhận thêm 10% lợi phẩm mà không tăng ác danh.
- **Khiên người mới:** 8 giờ hoặc tới khi Chính Điện đạt cấp 5, tùy cái nào đến trước. Bảng Chính Điện báo trước khi nâng lên cấp làm mất khiên.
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
| **Bí Cảnh** | Mở từ Chính Điện cấp 3. 2 lượt mỗi ngày, 12 tầng. Thắng mỗi tầng chọn 1 trong 3 phúc duyên. Không tốn quân thật |
| **Áp Tiêu** | 3 chuyến mỗi ngày, chọn hạng hàng rồi hộ tống tới trạm. Đi trên bản đồ thật nên có thể bị cướp |
| **Thủ Sơn** | Mỗi bang một lần mỗi ngày: 8 đợt quân máy kéo tới, cả bang đồn trú cùng giữ |
| **Quần Hùng Bảng** | Mỗi ngày một chủ đề, thưởng theo hạng khi hết ngày |

**Nhịp nửa giờ đầu.** Hồi 1 xen việc làm được ngay (nâng nhà, chọn chiêu, Hành Tẩu ba ải) vào giữa các việc phải đợi (luyện 20 người, gom 300 tài nguyên, đánh sơn tặc), để lúc nào quân đi đường cũng còn việc khác. Hồi 2 chỉ đòi 240 đệ tử, tức luyện thêm một mẻ nhỏ. Người chơi máy làm theo nhiệm vụ thì xong hồi 1 ở phút 7–9 và hồi 2 ở phút 15–27, mỗi phái một lượt chạy (`node packages/sim/balance/pacing.ts 0.05 --quests`). Trước khi chỉnh, hai mốc này là phút 9–10 và 39–41.

**Người chỉ làm theo chỉ dẫn.** Số đo trên là của người chơi máy biết tính toán. Một phép đo khác cho 120 người chơi máy, ở 6 thế giới, chỉ bấm đúng thứ dải nhiệm vụ mời, xem hết trận diễn lại theo thời lượng thật của giao diện, rồi đếm thời gian không có gì để bấm. Số ghi dưới đây là mức giữa:

| | Trước | Sau |
| --- | --- | --- |
| Không có gì để bấm, phút 0–15 | 5 phút 24 | 1 phút 35 |
| Không có gì để bấm, phút 15–30 | 13 phút 16 | 2 phút 50 |
| Không có gì để bấm, phút 30–45 | 14 phút 14 | 12 phút 40 |
| Quãng chờ dài nhất, phút 30–45 | 8 phút 30 | 3 phút |
| Xong hồi 3 | phút 47, 40 người chưa xong | phút 24, ai cũng xong |

Chỗ hổng lớn nhất là chỉ dẫn không hề nhắc tới đồ trong túi: phút 20, người chơi có hơn 10 thẻ tăng tốc mà vẫn ngồi đợi thợ xây. Từ phút 30 trở đi, phần lớn thời gian là đợi quân đi đường và đợi Chính Điện cấp 5, nên đây là chỗ nghỉ tự nhiên của buổi chơi đầu. Người chơi máy không biết chán và không đọc chữ, nên các số này chỉ nói được là **có việc để làm**, chưa nói được là vui. Công cụ đo này là bản tạm, chưa đưa vào repo.

**Việc riêng của phái.** Hồi 2 của chính tuyến có thêm một việc cho mỗi phái, chỉ người phái đó thấy, để ai cũng chạm luật riêng của mình trong nửa giờ đầu dù chơi một mình. Ai đang dở hồi 2 từ trước khi có luật này thì không có thêm việc, và vẫn nhận được thưởng chương.

| Phái | Việc | Ghi chú |
| --- | --- | --- |
| Thiếu Lâm | Giữ nhà 1 trận | 75 giây sau khi mở việc, một toán sơn tặc bằng 35% quân ở nhà (tối đa 120 người) kéo tới từ chừng 14 ô. Khiên không cản, thắng hay thua đều không mất của. Thua thì 5 phút sau có toán khác. Nhà dưới 30 quân hoặc người chơi vắng quá 5 phút thì chưa tới |
| Võ Đang | Qua ải 4 Hành Tẩu | Đối thủ tung tuyệt kỹ, nên thấy được phần dội lại |
| Nga Mi | Chữa giúp 1 lần | Mục 4.10 |
| Hoa Sơn | Thắng tỷ võ 1 lần | Mang 20 người và chọn đúng thế khắc là đủ |
| Cái Bang | Thu thập 400 lương thực | |
| Đường Môn | Đánh úp 1 lần | Mục 4.11 |
| Minh Giáo | Cướp 1 môn phái | Cần chừng 200 quân, nên đứng sau các việc dẹp sơn tặc |
| Mặc Gia | Đặt 1 bẫy | Thưởng trả lại nửa giá bẫy |

Phần thưởng gồm tài nguyên, kinh nghiệm, tàn quyển và vật phẩm. **Không vật phẩm nào bán bằng tiền trong bản thử.**

### 4.10 Môn phái do máy điều khiển

Khi ít người online, bản đồ vẫn cần có mục tiêu đáng cướp. Máy chủ rải các môn phái nhỏ thuộc cả tám phái, cấp cao dần về giữa bản đồ. Chúng theo đúng luật của người chơi: có tài nguyên và tàn quyển để cướp, có khiên sau khi bị cướp, và đôi khi trả đũa. Chúng không đánh người còn khiên và không kéo tới đội quân áp đảo.

- **Bậc cướp** so theo cấp Chính Điện thay vì lực chiến, để người mạnh vẫn có lợi phẩm.
- Đánh môn phái máy không mất khiên của mình và chỉ chịu nửa ác danh.
- Sau khi bị cướp, chúng có khiên 10 phút. Khiên này không cản đạo quân đã lên đường từ trước, để không ai đi cả chuyến rồi về tay không. Riêng người vừa cướp nhà đó thì phải đợi hết khiên.
- Bản đồ 256 ô có khoảng 100 môn phái máy, cấp 2–8.
- **Nga Mi chữa giúp được**, ở bất cứ đâu và không cần bang. Mỗi nhà lúc nào cũng có 30 người đau ốm cho mỗi cấp Chính Điện, nên không bao giờ hết việc. Số người mỗi lần, giá và thời gian chờ dùng chung với chữa giúp đồng bang. Mỗi người khỏi bệnh biếu 3 lương thực và 2 gỗ, mỗi lần giảm 2 ác danh. Quân và kho của nhà đó không đổi. Đang bị đánh thì không chữa được.

Hai con số cuối chọn theo mô phỏng 100 người cùng vào một thế giới trong 10 phút đầu (`node packages/sim/balance/pacing.ts --crowd 100`). Số đo là phần người cướp được sơn môn đầu tiên:

| Số môn phái | Khiên | Sau 1 giờ | Sau 2 giờ |
| --- | --- | --- | --- |
| 39, có cấp 1 | 1 giờ | 17% | 33% |
| 68, có cấp 1 | 20 phút | 25% | 65% |
| 102, từ cấp 2 | 20 phút | 44% | 92% |
| **102, từ cấp 2** | **10 phút** | **54%** | **98%** |

Bảng trên đo ở bản 3 phái. Với 8 phái, 102 môn phái máy và khiên 10 phút, kết quả là 50% sau 1 giờ và 90% sau 2 giờ. Từ khi khiên của môn phái máy không cản đạo đang trên đường và đạo quân thứ hai mở ở cấp 3, kết quả là **95% sau 1 giờ và 100% sau 1 giờ rưỡi**. Trong các mốc đo, lúc ít nhất vẫn còn 77 nơi đánh được.

Môn phái cấp 1 bị bỏ vì người biết đi cướp đã hơn chúng quá gấp đôi, đánh không được gì.

### 4.11 Tỷ võ, phục kích, bẫy và Khách Điếm

**Tỷ võ đầu trận.** Khi hai đạo có chủ tướng vừa vào trận, hai bên so thế một lần: Công thắng Phá, Phá thắng Thủ, Thủ thắng Công. Bên thắng thêm 5% sát thương cả trận, Hoa Sơn thêm 10%. Cùng thế là hòa. Thế chọn lúc xuất quân và lúc cử người trấn giữ, từ chối tỷ võ cũng được. Quân giữ sơn môn và môn phái máy cũng tỷ võ.

**Phục kích** (Đường Môn). Cho đạo quân nấp ở ô rừng hoặc đèo, tối đa 4 giờ. Người ngoài bang không thấy. Địch đi ngang trong 2,5 ô thì bị đánh úp: 20 giây đầu thêm 30% sát thương và tính là đánh từ phía sau.

**Đoàn sơn tặc chở của.** Quân bắt đầu nấp thì có lúc một đoàn sơn tặc đi ngang chỗ nấp, để người chơi một mình cũng có cái mà đánh úp.

- Chưa đánh úp được đoàn nào trong đời thì đoàn chắc chắn đi ngang sau 2–3 phút. Rút rồi nấp lại thì tính lại từ đầu, và chỉ đoàn mới nhất còn chở của.
- Những lần sau, nấp 12–40 phút thì đoàn mới lên đường, mỗi người tối đa 3 đoàn một ngày, kể cả đoàn bỏ lỡ.
- Cấp của đoàn là cấp cao nhất mà lực chiến không quá nửa đạo nấp. Thắng thì được đúng bằng dẹp một trại cùng cấp. Đạo nấp nhỏ hơn cả trại cấp 1 thì đoàn nhỏ theo và chở ít đi chừng ấy.
- Đoàn đi đường thật từ trại sơn tặc này tới trại khác, ghé vài khu rừng dọc đường. Ai cũng thấy và chặn đánh được như một đạo sơn tặc thường. Người khác cùng nấp dọc đường thì không tự xông ra. Hết đường thì đoàn biến mất.
- Người nấp được báo đoàn tới từ hướng nào. Máy chủ không gửi cho ai, kể cả người nấp, dấu hiệu nào nói đó là đoàn chở của.

**Bẫy và tháp** (Mặc Gia). Đặt trong 24 ô quanh sơn môn của mình hoặc đồng bang, cách mọi sơn môn khác ít nhất 3 ô.

| | Giá | Dựng | Tồn tại | Tác dụng |
| --- | --- | --- | --- | --- |
| Bẫy | 1.200 gỗ, 1.200 huyền thiết | 1 phút | 12 giờ | Người ngoài bang không thấy. Đạo địch đi vào thì 8% quân bị thương và kẹt 20 giây, bẫy mất |
| Tháp canh | 4.000 gỗ, 3.000 huyền thiết, 200 ngân lượng | 5 phút | 24 giờ | Quân mình và đồng bang trong 5 ô nhận ít hơn 10% sát thương và thấy quân mai phục. Địch phá mất 60 giây, có Cơ Quan thì nhanh hơn |

Phái khác có Mặc Linh thì cũng đặt được 1 bẫy. Máy chủ không bao giờ để lộ vị trí bẫy và quân mai phục qua câu trả lời lỗi.

**Khách Điếm.** Từ Chính Điện cấp 3, mời hiệp khách phái khác bằng **Tín Vật** kiếm khi chơi: 10 cho Hiệp Sĩ, 20 cho Danh Hiệp, 40 cho Tông Sư, 60 cho Tuyệt Thế. Giá ghi rõ, không quay ngẫu nhiên, không bán bằng tiền. Hiệp khách chính phái không theo người đang bị truy nã. Người phái mình thì phải chờ họ tự gia nhập.

### 4.12 Các luật còn lại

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
tools/        người chơi giả để thử tải, kiểm tra model, chạy thử trên WebKit và Firefox
docs/
```

Quy tắc quan trọng nhất: **`packages/sim` nhận thời gian và bộ sinh số ngẫu nhiên từ bên ngoài.** Nhờ vậy luật chơi kiểm thử được, chạy lại được, và dùng chung cho máy chủ, bot và công cụ mô phỏng cân bằng.

### Bản chơi một mình

`apps/client/solo` đóng gói cả `GameWorld` và `Gateway` của máy chủ vào trang, thay ổ cắm mạng bằng một ổ cắm trong trang và PostgreSQL bằng IndexedDB. Trình duyệt dùng nguyên mã của bản thường, nên lỗi thấy ở đây cũng là lỗi của bản thật.

- Mười hai hàng xóm do máy chơi, làm theo nhiệm vụ như người thật. Nửa xóm lập Hội Cây Đa, nửa còn lại theo bang và cờ tập kết của người chơi.
- Cất trang thì ngưng nhịp, mở lại thì sống bù, nhiều nhất 8 giờ. Mở hai thẻ thì thẻ cũ nhường.
- Nhật ký chơi ghi giờ làm xong từng việc, loại máy và fps. Người thử chép rồi gửi, không có gì tự gửi đi.

Dùng để thử trên máy thật và cho người ngoài nhóm chơi trước khi có máy chủ. Nó không thay được đợt thử 20 người ở mốc M5, vì không có người thật nào để cướp qua cướp lại.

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
| Gần | 1 tướng và tối đa 24 đệ tử mỗi đạo, cả màn hình tối đa 340 | Mô hình đầy đủ | Tên, số quân của mình |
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

- **Đệ tử, cây, đá:** `InstancedMesh`. Mỗi đệ tử tối đa 200 tam giác, cả màn hình tối đa 340 đệ tử.
- **Hiệp khách, sơn môn, ma đầu:** mỗi thứ có hai bản. Chỉ vài người và vài nơi gần camera nhất được vẽ bản nhiều chi tiết.
- **Công trình và mỏ:** `BatchedMesh` dùng chung một vật liệu và một bảng màu.
- **Địa hình:** chia mảnh 32 × 32 ô, chỉ giữ các mảnh quanh camera.
- **Chuyển động đệ tử:** nhún và vung bằng vertex shader, chưa dùng xương.
- **Bóng đổ:** bóng tròn giả ở điện thoại, một đèn đổ bóng ở máy tính.
- **Chữ trong cảnh:** dùng texture chữ vẽ sẵn, phải có đủ dấu tiếng Việt như `ẵ`, `ỡ`, `ự`.
- **Tiết kiệm pin:** cảnh đứng yên thì giảm còn 15 fps, tab ẩn thì dừng vẽ.
- **Tự hạ chất lượng:** dưới 25 fps trong 5 giây thì giảm tỷ lệ điểm ảnh, rồi giảm số đệ tử.
- **Mất ngữ cảnh WebGL:** bắt sự kiện `webglcontextlost` và dựng lại cảnh từ kho trạng thái.

### Hướng hình ảnh

**Thế giới giấy gấp theo màu tranh Đông Hồ:** khối to rõ, màu đặc không texture. Bảng màu gồm giấy điệp, sỏi son, chàm, hoa hòe, gỉ đồng và than lá tre, nằm ở `apps/client/src/ui/kit/tokens.css`.

Nhân vật, công trình và ma đầu là **mid-poly**, bo mượt ở mặt, áo và mái cong. Đệ tử, cảnh vật và đồ vật giữ **low-poly** mặt phẳng. Số tam giác tối đa, bài kiểm thử chặn nếu vượt:

| Model | Bản gần | Bản xa |
| --- | --- | --- |
| Hiệp khách | 3.500 | 700 |
| Ma đầu | 7.000 | 1.300 |
| Công trình cỡ 1, 2, 3 | 1.800, 2.800, 4.000 | 1.200 |
| Sơn môn trên bản đồ cỡ 1, 2, 3 | 2.500, 3.500, 4.500 | 900 |

- **Nhận ra phái từ xa:**

| Phái | Màu | Dáng |
| --- | --- | --- |
| Thiếu Lâm | Mái vàng, tường son | Chùa vuông nhiều tầng |
| Võ Đang | Mái lam khói, tường giấy | Mái tròn, sân âm dương, mây |
| Nga Mi | Hồng sen, tường trắng | Lầu cong mảnh, cánh sen, lụa bay |
| Hoa Sơn | Mái chàm, tường trắng | Cao nhọn, thông, kiếm cắm |
| Cái Bang | Trúc và rơm | Mái tranh, tre buộc, hồ lô |
| Đường Môn | Tím than | Nhà thấp kín, rừng trúc, đèn xanh |
| Minh Giáo | Than viền son | Sắc nhọn, đài lửa |
| Mặc Gia | Gỗ nâu, đồng thau | Mái phẳng, bánh răng, cần cẩu |

- **Nhận ra nhánh đệ tử chỉ bằng dáng:** Hộ Pháp mang khiên lớn, Khinh Công vung kiếm, Ám Khí đội nón rộng vành, Cơ Quan là cỗ máy.
- **Khuôn mặt** kiểu búp bê: mắt to, mũi nhỏ, da sáng đều. Mọi model qua kiểm tra bằng OpenCV và bằng mắt, xem [Kiem_Tra_Model.md](Kiem_Tra_Model.md).
- **Mọi model dựng bằng mã** trong `apps/client/src/models`, nên không cần tải file hình và không vướng bản quyền. Muốn thay bằng model của họa sĩ thì chỉ sửa thư mục này.

### Hiệu ứng giao chiến

- **Số hiện trên màn hình là số thật.** Máy chủ gửi số quân mất của từng đích trong từng đòn; trình duyệt không tự bịa.
- **26 tuyệt kỹ chủ động có hình riêng**, ví dụ hồ lô đổ sóng rượu của Tiêu Bất Y.
- **14 tuyệt kỹ luôn hiệu lực hiện hình đúng lúc đang giúp thật**, kèm một con dấu nhỏ cạnh hiệp khách. Ví dụ A Phúc chỉ tung bụi khi trên vai có của chở về, tơ của Tô Cẩm Tú chỉ quấn chân đạo đang kéo tới nhà mình. Lúc bắt đầu có tác dụng thì xướng tên tuyệt kỹ một lần. A Linh và Mộc Đinh ra tận Dược Lư và công trình đang xây trong sơn môn.
- **Không để lộ tin:** quân của người khác chỉ hiện hình nghề theo điều ai cũng thấy được, không theo số của đang chở.
- Mỗi chiêu theo một nhịp: báo trước, trúng đòn, tan. Hình lớn không che chủ tướng quá nửa giây.
- Mọi hiệu ứng vẽ chung trong vài lượt vẽ, có trần số hình và tự bớt khi đông trận.
- Người chọn giảm chuyển động thì không rung, không chớp, chỉ còn hình chính và con số.
- Máu me không có: trúng đòn là sao giấy và mảnh giấy.

### Giao diện

- Màn chính: bản đồ, sơn môn, xuất quân, hiệp khách, Tàng Kinh Các, nhiệm vụ, hoạt động, bang hội, chiến báo, xếp hạng, chat.
- Dải nhiệm vụ trên màn hình luôn chỉ việc nên làm tiếp và dẫn tới đúng chỗ. Đó cũng là phần hướng dẫn người mới.
- Nhiệm vụ đang phải chờ thì dưới dải hiện thêm một việc phụ, chọn theo thứ tự: xây, luyện, cho hiệp khách lên cấp, Hành Tẩu, Bí Cảnh, Lôi Đài, đốt hương tăng tốc, rồi cho đạo quân rảnh đi dẹp trại hoặc gánh đồ. Quân ở nhà mỏng quá thì mời luyện thêm trước khi đi đánh. Giặc đang kéo tới thì không mời đem quân đi.
- Nút bấm tối thiểu 44 × 44 điểm. Không dùng riêng màu sắc để phân biệt địch, ta: luôn kèm biểu tượng.
- Mọi chữ nằm trong file ngôn ngữ, bản thử chỉ có tiếng Việt.
- Bấm lệnh thì nút chuyển sang trạng thái chờ. Kết quả chỉ hiện khi máy chủ xác nhận.

## 9. Bảo mật và chống gian lận

- **Không tin trình duyệt:** tốc độ, quân số, sát thương, vật phẩm đều do máy chủ tính.
- **Không gửi thứ không được thấy:** quân số và đích đến của địch chỉ có sau khi do thám. Người bị nhắm tới nhận cảnh báo kèm giờ tới.
- **Giới hạn tần suất:** 10 lệnh mỗi giây cho mỗi kết nối, mỗi tài khoản một kết nối. Vượt nhiều lần thì ngắt.
- **Đăng nhập bản thử:** mã mời và tên hiển thị, kèm một mã khôi phục. Không thu email hay số điện thoại. Phiên đăng nhập là cookie `HttpOnly`, kết nối WebSocket phải đúng tên miền.
- **Khóa tài khoản:** phiên cũ và mã khôi phục đều không vào được, màn hình chào nói rõ khóa tới bao giờ. Sơn môn vẫn ở trên bản đồ như người vắng mặt.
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
| Bản một mình | Playwright: chạy trong khung chặn kết nối ra ngoài, tua giờ, tải lại vẫn còn sơn môn |
| Model 3D | Kết hợp đo bằng OpenCV và xem bằng mắt, ghi kết quả vào [Kiem_Tra_Model.md](Kiem_Tra_Model.md) |
| Máy thật | Ít nhất một Android tầm trung và một iPhone ở mỗi mốc |

CI chạy kiểm tra kiểu, kiểm thử và đóng gói ở mỗi lần push. Thử tải chạy tay trước khi đóng mỗi mốc.

## 11. Đo lường

Ghi sự kiện vào bảng `analytics`, chỉ gắn mã người chơi, không gắn thông tin cá nhân. Mỗi phiên, trình duyệt gửi một lần fps trung vị lúc kéo bản đồ và thời gian tải.

| Câu hỏi | Cách đo |
| --- | --- |
| Vòng chơi chính có vui không? | Khảo sát trong game: điểm vui 1–5, có muốn chơi tiếp không, chỗ nào khó chịu. Số lần cướp mỗi người mỗi ngày |
| Người chơi có tới được phần học chiêu không? | Giờ nhận mảnh đầu tiên, giờ tham ngộ đầu tiên |
| Bị cướp có làm người ta bỏ game không? | Tỷ lệ không quay lại trong 24 giờ sau lần bị cướp đầu tiên, so với người chưa bị cướp |
| Tám phái, bốn nhánh có cân bằng không? | Tỷ lệ thắng khi lực chiến hai bên chênh dưới 10% |
| Người chơi chuộng phái nào, mời ai? | Số người chọn từng phái, số lần mời từng hiệp khách |
| Người mới vướng ở đâu? | Bước hướng dẫn cuối cùng trước khi thoát |
| Máy có chạy nổi không? | fps trung vị, thời gian tải, số lần mất kết nối theo loại máy |

`admin.ts report` trả lời cả bảy câu từ bảng này. Trận đánh sơn tặc không tính vào cân bằng, phái hay nhánh có dưới 30 trận thì ghi rõ là chưa tin được.

**Khảo sát.** Ba câu hỏi, chừng 20 giây. Mời bằng một dòng nhỏ dưới dải nhiệm vụ sau 30 phút chơi, rồi một lần nữa khi sắp hết ba ngày; gạt đi thì không mời lại lượt đó. Lúc nào cũng tự mở được trong phần Cài đặt. Không chọn sẵn câu nào để khỏi dắt người trả lời. Lời tự viết chỉ vào bảng `analytics`, không hiện cho người chơi khác. Ở bản chơi một mình, câu trả lời nằm trong nhật ký chơi.

## 12. Triển khai

- Một máy ảo đặt gần Việt Nam (ví dụ Singapore), chạy Docker Compose gồm Caddy (HTTPS và file tĩnh), máy chủ game và PostgreSQL.
- Hai môi trường: thử nội bộ và đợt thử 20 người.
- Cập nhật máy chủ: báo trước trong game, dừng giờ thế giới, ghi lần cuối, khởi động lại. Mục tiêu gián đoạn dưới 1 phút.
- Công cụ quản trị chạy bằng dòng lệnh: tạo mã mời, cấm chat, khóa tài khoản, tặng tài nguyên, đọc số liệu, dựng lại thế giới. Mọi thao tác ghi vào `admin_actions`.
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

**Cân bằng:** mô phỏng (bước 1 của lộ trình thiết kế) đã chạy cho 8 phái và 4 nhánh, kết quả ở mục 4.5. Tiêu chí "không nhánh nào thắng quá 55%" tính gộp trên nhiều đối thủ ngang sức với đủ kiểu phối quân, vì trong cặp khắc trực tiếp bên khắc luôn thắng.

## 14. Rủi ro kỹ thuật

| Rủi ro | Cách xử lý |
| --- | --- |
| Điện thoại yếu không đạt 30 fps | Đo ở M1 với hình tạm, có ba mức chi tiết và tự hạ chất lượng |
| Một tiến trình quá tải khi lên hàng nghìn người | `packages/sim` tách riêng, mỗi thế giới là một tiến trình. Chia một thế giới ra nhiều tiến trình là việc của bước 3 |
| Người chơi web không biết mình đang bị đánh | Sau bản thử: thông báo đẩy qua trình duyệt. Trong bản thử: khiên và báo cáo trận rõ ràng |
| Three.js đổi giao diện lập trình giữa các bản | Ghim phiên bản, gom shader vào `materials/` |
| Phạm vi phình ra | Nhiệm vụ và hoạt động vào ở bản nháp 2, đủ 8 phái vào ở bản nháp 3. Thứ khác ngoài mục 2 chỉ được thêm sau M5 |

## 15. Việc cần quyết định

- [ ] Xác nhận năm điểm spec tự chọn ở mục 1
- [ ] Xác nhận hướng hình ảnh ở mục 8, hoặc chọn hướng khác
- [ ] Đội có bao nhiêu người: cần để ước lượng thời gian từng mốc
- [ ] Nhà cung cấp máy chủ và tên miền: cần ở M0
- [ ] Repo để công khai hay riêng tư
- [ ] Tra trùng tên game, tên phái, tên võ công trước khi quảng bá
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
| Cơ Quan | `siege` | Tín Vật | `token` |
| Bẫy, tháp canh | `trap`, `tower` | Thế tỷ võ | `stance` |
