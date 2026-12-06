![Bộ Đếm Rubik Stackmat](docs/preview1.png)

# Bộ Đếm Rubik Stackmat

Ứng dụng web đếm thời gian giải Rubik 3x3 mô phỏng bàn bấm Stackmat ngay trên trình duyệt. Bạn có thể luyện tập mượt mà trên cả điện thoại, máy tính bảng và máy tính mà không cần cài đặt thêm ứng dụng.

## Điểm nổi bật

- **Cảm giác bấm giống bàn Stackmat thật**: Giữ 2 tay xuống pad cho tới khi 2 đèn báo chuyển xanh lá, nhấc cả 2 tay để đồng hồ chạy và chạm lại 2 bên để dừng giờ.
- **Dùng được trên mọi thiết bị**: Chạm cảm ứng 2 bên màn hình trên điện thoại/máy tính bảng, hoặc dùng bàn phím (`F` + `J` hoặc `Shift Trái` + `Shift Phải`) trên máy tính.(người dùng ios không thể giữ bằng cả bàn tay do giới hạn thiết bị từ nxs)
- **Công thức xáo (Scramble) 3x3 kèm hình minh họa**: Tự động tạo công thức xáo chuẩn thi đấu và hiển thị ngay hình trải phẳng 6 mặt khối Rubik bên dưới để bạn dễ kiểm tra trước khi bấm giờ.
- **Tập trung tối đa khi giải**: Giao diện sáng gọn nhẹ, tự động làm mờ thanh công thức và các nút phụ ngay khi đồng hồ bắt đầu chạy.
- **Phản hồi âm thanh và rung**: Phát tiếng bíp nhẹ và rung khi sẵn sàng hoặc dừng giờ, có nút bật/tắt âm thanh ngay trên màn hình.
- **Tiện lợi trên điện thoại**: Tự động nhắc xoay ngang màn hình để rộng chỗ đặt tay và cho phép vuốt quay lại để về trang chờ.

## Hướng dẫn sử dụng

1. **Vào bộ đếm**: Mở trang web và bấm **Bắt đầu**. Nếu đang dùng điện thoại ở chiều dọc, hãy xoay ngang máy.
2. **Xáo khối Rubik**: Xáo khối 3x3 theo chuỗi công thức ở thanh trên cùng và đối chiếu nhanh với hình 6 mặt ngay bên dưới. Bấm **Làm mới** nếu muốn đổi công thức khác.
3. **Bắt đầu giải**:
   - Đặt đồng thời 2 tay lên 2 vùng **Tay trái** và **Tay phải** (hoặc giữ cùng lúc phím `F` + `J` / `Shift Trái` + `Shift Phải`).
   - Giữ yên khoảng **0.55 giây** cho 2 đèn báo sáng dần từ trái sang phải rồi chuyển **xanh lá**.
   - Nhấc cả 2 tay lên để đồng hồ bắt đầu đếm.
4. **Dừng giờ & qua lượt mới**:
   - Giải xong, đặt lại đồng thời 2 tay vào 2 bên để dừng đồng hồ.
   - Xem thời gian hoàn thành và công thức vừa giải ngay ở giữa màn hình.
   - Bấm **Lượt tiếp theo** (hoặc nhấc hẳn cả 2 tay ra rồi đặt lại) để chuyển sang công thức mới.

## Mẹo nhỏ khi dùng trên điện thoại

- **iPhone**: iOS giới hạn tối đa 5 điểm chạm cùng lúc và có cơ chế chống chạm lòng bàn tay, vì vậy đặt **1 đến 2 đầu ngón tay mỗi bên** sẽ nhạy và ổn định nhất.
- **Android**: Hỗ trợ đặt thoải mái tới 4 ngón mỗi bên. Nếu máy có bật tính năng chụp màn hình bằng 3 ngón tay làm ngắt cảm ứng khi đặt nhiều ngón, bạn nên tắt cử chỉ 3 ngón trong phần Cài đặt của điện thoại.

## Chạy dự án trên máy cá nhân

Yêu cầu máy đã cài sẵn Node.js (`>= 20`).

```bash
npm install
npm run dev
```

Nếu muốn build bản phát hành và tự đưa lên Firebase Hosting của riêng bạn:

```bash
cp .env.example .env
# Mở .env và điền FIREBASE_PROJECT_ID của bạn
npm run build
firebase deploy --only hosting --project <FIREBASE_PROJECT_ID>
```
