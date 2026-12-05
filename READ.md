# Quản lý, dự báo nhập hàng cho quán chè

Ứng dụng web giúp chủ quán chè ghi nhận bán hàng hằng ngày, theo dõi lịch sử bán theo tháng, dự báo nhu cầu 3 tháng tới và tính toán lượng nguyên liệu cần nhập tối ưu (giảm bỏ đi khi dư và giảm mất khách khi thiếu).

Web chạy trực tiếp trên trình duyệt (máy tính và điện thoại iPhone/Android), không cần cài đặt máy chủ hay cơ sở dữ liệu bên ngoài.

---

## 1. Cách mở và sử dụng nhanh

1. Mở trực tiếp tệp `index.html` bằng trình duyệt web (Chrome, Safari, Edge).
2. Khi mở lần đầu, ứng dụng tự nạp sẵn **24 tháng dữ liệu mẫu** (từ `12/2024` đến `11/2026`) và tháng hiện tại đang bán (`12/2026`) để bạn trải nghiệm ngay.
3. **Ẩn / hiện thanh menu:** bấm nút **`☰ Ẩn menu`** (hoặc **`☰ Hiện menu`**) ở góc trên bên trái thanh tiêu đề để thu gọn hoặc mở lại thanh menu khi cần thêm diện tích xem bảng trên máy tính hoặc điện thoại. Trạng thái ẩn/hiện được tự động ghi nhớ.

> **Lưu ý về dữ liệu:** Mọi số liệu bán hàng và thiết lập được lưu tự động trên trình duyệt qua `localStorage` (`che_data_v3` và `che_settings_v3`). Bạn nên định kỳ dùng nút **Xuất CSV** ở mục *Dữ liệu bán hàng* để sao lưu dữ liệu về máy.

---

## 2. Hướng dẫn chi tiết 6 menu

### Menu 1: Bán hàng
Dùng hằng ngày khi khách mua chè tại quán:
- **Chọn món & thêm vào đơn:** bấm chọn một trong 7 món chè, chỉnh số cốc bằng nút `−` / `+` hoặc nhập trực tiếp, rồi bấm **Thêm vào đơn**.
- **Thanh toán:** kiểm tra danh sách món và tổng tiền trong khung *Đơn hiện tại*, có thể bấm **Xóa** từng dòng nếu nhầm, sau đó bấm **Thanh toán**. Số cốc được cộng ngay vào tháng đang bán và ghi vào nhật ký kèm thời gian.
- **Ghi hết hàng:** nếu một món bị bán hết giữa chừng trong ngày, chọn món đó ở mục bên dưới bảng tháng và bấm **Ghi hết hàng**. Hệ thống ghi nhận vào nhật ký và bật thẻ nhắc ở mục *Nhập hàng* để bạn biết số cốc bán ra có thể thấp hơn nhu cầu thật.
- **Chốt tháng:** cuối tháng bấm **Chốt tháng và chuyển sang tháng sau**, rồi bấm **Xác nhận chốt tháng**. Dữ liệu tháng vừa bán được đưa vào lịch sử, tháng mới bắt đầu từ `0`, và toàn bộ dự báo được tính lại tự động.

### Menu 2: Dữ liệu bán hàng
- Xem toàn bộ lịch sử số cốc bán theo từng tháng và từng món (dòng vàng nhạt đánh dấu các tháng có lễ lớn: Tết, Valentine, Thất tịch, 2/9; dòng xanh nhạt dưới cùng là tháng đang bán).
- **Xuất CSV:** tải tệp `so_coc_che.csv` (mã hóa UTF-8 có BOM, mở tốt bằng Excel).
- **Nhập CSV:** chọn tệp `.csv` để cập nhật lại dữ liệu. Hệ thống hỗ trợ nhiều định dạng tháng như `12/2024`, `12-2024`, `2024-12` và báo rõ số dòng đã nhập / số dòng bỏ qua nếu sai định dạng.

### Menu 3: Dự báo
- **Bảng dự báo số cốc:** hiển thị dự báo 3 tháng tiếp theo cho 7 món, sắp xếp giảm dần theo tháng kế tiếp.
- **Dự báo có đáng tin hơn cách đơn giản không?** Hệ thống kiểm chứng ngoài mẫu trên 6 tháng gần nhất (học lại mô hình trước mỗi tháng) và so sánh sai lệch trung bình (MAE) với cách đơn giản *"lấy số cốc cùng tháng năm trước"*, chỉ rõ món nào nên tin mô hình, món nào nên tham khảo năm trước.
- **Xem chi tiết (mục thu gọn):** bấm để xem công thức hồi quy log-tuyến tính, bảng phân rã từng hạng tử, biểu đồ đường **Thực tế (xanh)** và **Dự báo 3 tháng tới (đỏ nét đứt)**, cùng 3 chỉ số KPI của món được chọn.

### Menu 4: Quyết định nhập
Giúp trả lời câu hỏi *"Nguyên liệu này nên nhập nhiều hơn hay ít hơn nhu cầu dự báo, và vì sao?"*:
- **Hàng tươi** (hạn dùng ≤ 7 ngày): tính mua theo từng chu kỳ `c = hạn dùng` ngày; phần dư cuối chu kỳ bị bỏ đi (`Co = giá mua mỗi đơn vị`).
- **Hàng khô** (hạn dùng > 7 ngày): mua 1 lần/tháng (`c = 30`); phần dư chịu chi phí giữ hàng mỗi tháng (`Co = giá × % chi phí giữ hàng`).
- **Thiệt hại khi thiếu (`Cu`):** lợi nhuận mất đi cho mỗi gram/ml thiếu hụt.
- Nhãn **Nhập nhiều hơn nhu cầu** xuất hiện khi lượng nhập tối ưu `Qm > μ` (tức `Cu > Co`, thiếu hàng tốn hơn dư hàng), kèm câu giải thích bằng chính số tiền `Cu` và `Co` thực tế.
- Bấm **Xem cách tính** để xem đầy đủ công thức và các biến trung gian (`μ`, `σ`, `Co`, `Cu`, `Z`, `Qc`, `Qm`).

### Menu 5: Nhập hàng
- **Các thông báo quan trọng:** tự động sắp xếp theo 4 mức ưu tiên:
  - **Đỏ (Cần xử lý ngay):** món theo mùa sắp hết mùa hoặc dự báo tăng vượt ngưỡng dao động `1,645·σ`.
  - **Vàng (Chú ý):** món sắp vào mùa, dự báo giảm mạnh, món có ghi nhận hết hàng trong tháng, hoặc lễ còn ≤ 30 ngày.
  - **Xanh dương (Thông tin):** món mà cách đơn giản sát hơn mô hình, hoặc ngày lễ kế tiếp ngoài 30 ngày.
  - **Xanh lá (Ổn định):** khi không có cảnh báo Đỏ hoặc Vàng.
- **Nguyên liệu cần nhập tháng tiếp theo:** nhập lượng **Tồn còn dùng được** đang có tại quán; cột **Cần mua thêm** tự động trừ tồn (`max(0, nên nhập − tồn)`) và lưu ngay.

### Menu 6: Thiết lập
Mọi thay đổi ở đây được lưu ngay và tự động cập nhật lại lợi nhuận, dự báo nhập hàng và thông báo:
- **Chung:** chọn *Ngày hôm nay* (dùng để đếm ngược ngày lễ) và *Chi phí giữ hàng khô (%/tháng)*.
- **Món:** sửa *Giá bán (đ)* và *Chi phí khác mỗi cốc (đ)*; *Lợi nhuận mỗi cốc* tự động tính lại.
- **Định mức nguyên liệu:** điều chỉnh số gram/ml của từng nguyên liệu cho mỗi cốc chè.
- **Nguyên liệu:** sửa *Giá (đ/kg hoặc đ/lít)*, *Hạn dùng (ngày)* (≤ 7 ngày tự tính là hàng tươi) và *Nơi mua*.
- **Quản lý dữ liệu:** bấm **Khôi phục dữ liệu mẫu** nếu muốn đưa ứng dụng về trạng thái dữ liệu mẫu ban đầu.

---

## 3. Cấu trúc thư mục & kiểm thử cho người phát triển

```text
├── index.html          # Giao diện chính (6 menu)
├── css/
│   └── style.css       # Giao diện responsive & sticky table
├── js/
│   ├── data.js         # Danh mục, dữ liệu mẫu, localStorage, CSV
│   ├── math.js         # Giải hệ Gauss, Φ(z), Φ⁻¹(p), kỳ vọng dư/thiếu
│   ├── forecast.js     # Mô hình log-tuyến tính & backtest 6 tháng
│   ├── inventory.js    # Kế hoạch nhập hàng Newsvendor
│   ├── alerts.js       # Quy tắc thẻ thông báo & đếm ngược ngày lễ
│   ├── ui.js           # Vẽ bảng, thẻ, biểu đồ canvas
│   └── app.js          # Điều phối sự kiện & ẩn/hiện menu
├── tests/
│   └── run-tests.js    # Kiểm thử tự động (Node.js)
└── READ.md             # Tài liệu hướng dẫn sử dụng
```

Chạy kiểm thử tự động:

```bash
node tests/run-tests.js
```
