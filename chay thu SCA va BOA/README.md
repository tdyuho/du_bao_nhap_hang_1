# Mô phỏng trực quan Thuật toán SCA & BOA

Chương trình web tương tác mô phỏng và đối chiếu hai thuật toán tối ưu hóa metaheuristic:
- **SCA** — *Sine Cosine Algorithm* (Seyedali Mirjalili, 2016)
- **BOA** — *Butterfly Optimization Algorithm* (Sankalap Arora & Satvir Singh, 2019)

Giao diện sử dụng **menu đứng ở bên phải** để chuyển đổi nhanh qua lại giữa **SCA**, **BOA** và chế độ **So sánh SCA & BOA**.

## Cấu trúc thư mục

- `index.html` — Giao diện chính gồm vùng trực quan hóa bên trái và menu đứng bên phải.
- `style.css` — Định dạng giao diện, bố cục đáp ứng và màu sắc riêng theo từng thuật toán.
- `benchmarks.js` — Bộ 6 hàm mục tiêu chuẩn (`Sphere`, `Rastrigin`, `Ackley`, `Rosenbrock`, `Griewank`, `Schwefel 2.22`), hỗ trợ số chiều $D \ge 2$.
- `algorithms.js` — Cài đặt từng bước cho `SCAOptimizer`, `BOAOptimizer`, bộ sinh số ngẫu nhiên theo `seed` và phần lý thuyết/mã giả.
- `app.js` — Xử lý điều khiển mô phỏng, vẽ bản đồ nhiệt 2D, đường cong hội tụ và bảng xếp hạng cá thể.
- `README.md` — Tài liệu hướng dẫn sử dụng.

## Tính năng chính

1. **Chuyển đổi thuật toán bằng menu đứng bên phải**:
   - **Thuật toán SCA**: Điều chỉnh hằng số $a$ (mặc định `2.0`), theo dõi $r_1$ giảm tuyến tính và số lượt cập nhật `sin` / `cos`.
   - **Thuật toán BOA**: Điều chỉnh độ nhạy cảm biến $c$ (mặc định `0.1`), số mũ $a$ (mặc định `0.1`) và xác suất chuyển $p$ (mặc định `0.8`), theo dõi mùi hương trung bình và số lượt tìm kiếm toàn cục / cục bộ.
   - **So sánh SCA & BOA**: Chạy song song cả hai thuật toán từ cùng một quần thể khởi tạo để đối chiếu trực tiếp tốc độ hội tụ.
2. **Trực quan hóa theo thời gian thực**:
   - Bản đồ địa hình 2D (heatmap) hiển thị vị trí cá thể, hướng dịch chuyển, nghiệm tốt nhất hiện tại $g^*$ và điểm cực tiểu lý thuyết.
   - Đồ thị đường cong hội tụ (`Best Fitness` & `Mean Fitness`) hỗ trợ bật/tắt thang `Log₁₀`.
   - Tab xem **Nguyên lý & Công thức**, **Mã giả (Pseudocode)** và **Top cá thể**.
3. **Điều khiển linh hoạt**:
   - Tuỳ chỉnh hàm mục tiêu, số cá thể $N$ (`5–200`), số vòng lặp $T$ (`10–1000`), số chiều $D$ (`2–30`), `Seed` và tốc độ chạy (`10–300 ms`).
   - Hỗ trợ **Chạy / Tạm dừng**, **1 Bước**, **Chạy hết** và **Đặt lại**.

## Cách chạy chương trình

Không cần cài đặt Python, Node.js hay thư viện ngoài:
1. Tải toàn bộ 6 tệp đặt chung trong cùng một thư mục.
2. Mở trực tiếp tệp `index.html` bằng trình duyệt bất kỳ (Chrome, Edge, Firefox...).

## Hướng dẫn sử dụng

### 1. Chuyển qua lại giữa các thuật toán (Menu đứng bên phải)
- **Thuật toán SCA** *(phím `1`)*: Chạy mô phỏng thuật toán Sin - Cosin.
- **Thuật toán BOA** *(phím `2`)*: Chạy mô phỏng thuật toán Tối ưu hóa Bướm.
- **So sánh SCA & BOA** *(phím `3`)*: Chạy song song cả hai thuật toán từ cùng một quần thể khởi tạo để đối chiếu trực tiếp kết quả và đường cong hội tụ.

### 2. Thiết lập tham số đầu vào
- **Hàm mục tiêu (Benchmark)**: Chọn bài toán kiểm thử (`Sphere`, `Rastrigin`, `Ackley`, `Rosenbrock`, `Griewank`, `Schwefel 2.22`).
- **Số cá thể (N)**: Số lượng nghiệm/con bướm trong quần thể (từ `5` đến `200`, mặc định `30`).
- **Số vòng lặp (T)**: Số bước lặp tối đa của thuật toán (từ `10` đến `1000`, mặc định `100`).
- **Số chiều (D)**: Số chiều của bài toán (từ `2` đến `30`). Khi `D > 2`, bản đồ 2D sẽ chiếu 2 tọa độ đầu `(x₁, x₂)`.
- **Seed (tùy chọn)**: Nhập một số cố định (ví dụ `0` hoặc `42`) nếu muốn các lần chạy lại sinh cùng quần thể khởi tạo; để trống nếu muốn khởi tạo ngẫu nhiên mỗi lần.
- **Tốc độ**: Kéo thanh trượt từ `10 ms` (nhanh) đến `300 ms` (chậm) để điều chỉnh tốc độ hoạt ảnh.
- **Tham số riêng theo thuật toán**:
  - **SCA**: **Hằng số a** (mặc định `2.0`) điều chỉnh biên độ dao động ban đầu `r₁`.
  - **BOA**: **Cảm biến c** (`0.1`), **Số mũ a** (`0.1`) tính mùi hương và **Xác suất p** (`0.8`) chia tỷ lệ tìm kiếm toàn cục / cục bộ.

### 3. Điều khiển chạy mô phỏng
- **▶ Chạy / ⏸ Tạm dừng** *(phím `Space`)*: Bắt đầu hoặc tạm dừng chạy tự động theo từng vòng lặp.
- **⏭ 1 Bước**: Chạy thủ công đúng 1 vòng lặp để quan sát chi tiết sự dịch chuyển của quần thể.
- **⚡ Chạy hết**: Chạy ngay tới vòng lặp cuối cùng để xem kết quả hội tụ tức thì.
- **↺ Đặt lại**: Khởi tạo lại quần thể mới từ đầu với cấu hình hiện tại.

### 4. Đọc kết quả trực quan
- **Không gian tìm kiếm 2D (x₁, x₂)**: Hiển thị bản đồ nhiệt giá trị hàm mục tiêu (vùng tối là vùng gần cực tiểu), các cá thể/bướm, **nghiệm tốt nhất hiện tại** (chấm đỏ) và **điểm tối ưu lý thuyết** (dấu cộng xanh lá).
- **Đường cong hội tụ (Convergence)**: Theo dõi `Best Fitness` và `Mean Fitness` qua từng vòng lặp; có thể bật/tắt **Thang Log₁₀** để nhìn rõ khi giá trị tiến rất sát `0`.
- **Bảng thông tin bên dưới đồ thị**: Chuyển qua lại giữa 3 tab **Nguyên lý & Công thức**, **Mã giả (Pseudocode)** và **Top cá thể** (xếp hạng 15 cá thể tốt nhất).
