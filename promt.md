# Prompt Triển Khai: Web Giả Lập Bộ Đếm Rubik Chuẩn Stackmat

> **Hướng dẫn cho Agent**: Hãy đọc kỹ toàn bộ đặc tả bên dưới và triển khai trọn gói ứng dụng web trong thư mục hiện tại. Không bỏ qua các ràng buộc kỹ thuật (đặc biệt là máy trạng thái FSM, cấu hình ES worker của `cubing.js` với Vite, Multi-Touch Pointer Events và bộ kiểm thử bắt buộc).

---

## 1. Bối Cảnh & Mục Tiêu Sản Phẩm

Xây dựng ứng dụng web giả lập bộ đếm Rubik chuẩn Stackmat chạy mượt trên cả **điện thoại/máy tính bảng (cảm ứng đa điểm 2 tay)** và **máy tính (bàn phím đối xứng)**.

### Tech Stack Bắt Buộc
- **Build tool**: Vite (`>= 5.1.6`)
- **Framework**: React + TypeScript (strict mode)
- **Styling**: Tailwind CSS
- **Scramble Engine**: `cubing` (import `randomScrambleForEvent` từ `cubing/scramble`)
- **Testing**: Vitest (cho unit test lõi máy trạng thái)

---

## 2. Luồng Màn Hình & Yêu Cầu Giao Diện

### 2.1. Trang Chủ (Landing Screen)
- Hiển thị tiêu đề, mô tả ngắn gọn về bộ đếm Rubik chuẩn Stackmat và hướng dẫn trực quan cách đặt 2 tay (cảm ứng 2 vùng trái/phải trên mobile hoặc giữ `F` + `J` / `ShiftLeft` + `ShiftRight` trên máy tính).
- Nút **Bắt đầu** nổi bật ở trung tâm. Khi người dùng bấm **Bắt đầu** (trong chính sự kiện click để thỏa yêu cầu user gesture của trình duyệt):
  1. Thử kích hoạt chế độ toàn màn hình (`document.documentElement.requestFullscreen()`) trong khối `try/catch`.
  2. Thử khóa hướng xoay ngang (`screen.orientation?.lock?.('landscape')`) trong khối `try/catch`.
  3. Mở khóa `AudioContext` để sẵn sàng phát âm thanh phản hồi.
  4. Chuyển sang màn hình **Bộ Đếm**.

### 2.2. Thông Báo Xoay Ngang (Portrait Orientation Overlay)
- **Không** dùng CSS ép xoay 90 độ.
- Khi thiết bị ở hướng dọc (`@media (orientation: portrait)` hoặc `window.matchMedia('(orientation: portrait)')`) trong lúc đang ở màn hình Bộ Đếm, hiển thị một lớp phủ toàn màn hình (overlay) rõ ràng kèm biểu tượng xoay điện thoại và thông báo **"Vui lòng xoay ngang thiết bị để sử dụng bộ đếm"**.
- Khi người dùng xoay ngang thiết bị, lớp phủ tự động biến mất và bộ đếm hoạt động bình thường.

### 2.3. Màn Hình Bộ Đếm (Stackmat Landscape UI)
Bố cục ngang (Landscape) tối ưu vùng chạm, có hỗ trợ `env(safe-area-inset-*)` để không bị tai thỏ/Dynamic Island che khuất:
- **Trên cùng (Top)**: Thanh hiển thị chuỗi **Scramble 3x3** chuẩn WCA, font dễ đọc, kèm nút làm mới Scramble (và trạng thái loading gọn nếu worker đang tính). Có nút nhỏ để bật/tắt âm thanh hoặc quay lại Trang Chủ.
- **Chính giữa (Center)**: Đồng hồ kỹ thuật số kích thước lớn hiển thị định dạng `0.000` (hoặc `M:SS.mmm` nếu trên 60 giây). Bắt buộc dùng `font-variant-numeric: tabular-nums` để số không bị rung ngang khi nhảy mili-giây.
- **Hai bên (Left & Right)**: 2 vùng cảm ứng đặt tay đối xứng, mỗi vùng chiếm ít nhất 30% bề ngang màn hình. Có bề mặt mô phỏng bàn bấm Stackmat (matte/carbon texture nhẹ) và biểu tượng dấu bàn tay mờ phát sáng nhẹ khi có tay chạm vào.
- **Ngay dưới đồng hồ (Bottom Center)**: **2 bóng đèn LED trạng thái** (trái và phải) đặt cạnh nhau:
  - Khi người chơi đặt đồng thời 2 tay vào 2 vùng (`HOLDING`), ánh sáng đèn chạy tăng dần từ **trái sang phải** theo tiến trình `holdProgress` từ `0` đến `1` trong `550ms`:
    - `0.0 -> 0.5`: Đèn bên trái sáng dần lên (màu đỏ/hổ phách).
    - `0.5 -> 1.0`: Đèn bên phải sáng dần lên nối tiếp.
  - Khi đạt `1.0` (`READY`): Cả 2 đèn đồng thời chuyển sang **xanh lá phát sáng mạnh (LED glow)**.
- **Màn hình Kết Quả (`STOPPED`)**:
  - Khi cả 2 vùng nhận tín hiệu đặt tay lại để kết thúc lượt giải, đồng hồ dừng ngay lập tức.
  - Phóng to nổi bật **thời gian kết quả vừa giải** ở trung tâm.
  - Hiển thị rõ **đúng chuỗi Scramble vừa giải** ở ngay bên dưới kết quả (chưa bị ghi đè bởi scramble mới).
  - Cung cấp nút **Lượt tiếp theo** (hoặc tự động chuyển sang lượt mới với Scramble kế tiếp khi người chơi nhấc cả 2 tay ra rồi đặt lại cả 2 tay vào 2 vùng).

---

## 3. Kiến Trúc Máy Trạng Thái (FSM) & Data Shape

Tách toàn bộ logic đếm giờ ra module thuần TypeScript tại `src/engine/timerEngine.ts` (không phụ thuộc React hay DOM) để đảm bảo không có race-condition và dễ viết unit test.

### 3.1. Data Shape
```ts
export type TimerPhase = 'IDLE' | 'HOLDING' | 'READY' | 'RUNNING' | 'STOPPED';

export interface SolveResult {
  timeMs: number;
  scramble: string;
  completedAt: number;
}

export interface TimerState {
  phase: TimerPhase;
  leftActive: boolean;
  rightActive: boolean;
  holdStartMs: number | null;
  holdProgress: number;       // 0..1
  runStartMs: number | null;
  elapsedMs: number;
  awaitingReleaseAfterStop: boolean; // Tránh giữ tay lúc dừng lại kích hoạt HOLDING ngay lập tức
  lastSolve: SolveResult | null;
}
```

### 3.2. Hằng Số & Quy Tắc Chuyển Trạng Thái
- `HOLD_THRESHOLD_MS = 550` (thời gian giữ 2 tay chuẩn Stackmat để đèn sáng xong từ trái sang phải).
- `STOP_LOCK_MS = 200` (khóa chống dừng nhầm trong 200ms đầu tiên sau khi thả tay).

| Trạng thái hiện tại | Điều kiện kích hoạt | Trạng thái mới | Hành động đi kèm |
| :--- | :--- | :--- | :--- |
| `IDLE` | `leftActive && rightActive` | `HOLDING` | `holdStartMs = now`, `holdProgress = 0` |
| `HOLDING` | `!leftActive \|\| !rightActive` (trước 550ms) | `IDLE` | Hủy chuẩn bị, `holdStartMs = null`, `holdProgress = 0` |
| `HOLDING` | `now - holdStartMs >= 550` và vẫn giữ cả 2 tay | `READY` | `holdProgress = 1`, phát âm thanh `ready` + rung nhẹ |
| `READY` | `!leftActive && !rightActive` (cả 2 tay đã thả ra) | `RUNNING` | `runStartMs = now`, `elapsedMs = 0` |
| `RUNNING` | `now - runStartMs >= 200` VÀ `leftActive && rightActive` | `STOPPED` | Chốt `elapsedMs = now - runStartMs`, lưu `lastSolve`, đặt `awaitingReleaseAfterStop = true`, phát âm thanh `stop` |
| `STOPPED` | `!leftActive && !rightActive` | `STOPPED` | Đặt `awaitingReleaseAfterStop = false` (mở khóa cho lượt kế tiếp) |
| `STOPPED` | `!awaitingReleaseAfterStop && leftActive && rightActive` | `HOLDING` | Chuyển sang Scramble mới, `holdStartMs = now`, `holdProgress = 0`, `elapsedMs = 0` |

> **Lưu ý cạnh biên quan trọng**: Trong trạng thái `READY`, nếu người chơi chỉ mới nhấc 1 tay ra (tay kia vẫn chạm), đồng hồ **chưa** chạy; chỉ bắt đầu `RUNNING` khi **cả 2 tay** đều đã rời khỏi 2 vùng cảm ứng.

---

## 4. Kỹ Thuật Multi-Touch, Đồng Hồ & Âm Thanh

### 4.1. Nhận Diện 2 Tay Toàn Màn Hình Khi Úp Cả Bàn Tay (Native Touch Events + Pointer/Keyboard Fallback)
> **Nguyên tắc hiển thị**: Chỉ thay đổi tầng xử lý logic cảm ứng bên dưới; **giao diện hiển thị 2 `HandPad` giữ nguyên như cũ** (không đổi bố cục, màu sắc, hay hiệu ứng thị giác).

- **Mobile / Tablet (Native Non-Passive Touch Events trên toàn bộ `TimerScreen`, hỗ trợ đặt 4 ngón mỗi bên theo Hướng A)**:
  - Dùng **callback ref** (`RefCallback<HTMLDivElement>`) để gắn trực tiếp native listeners `touchstart` (`{ passive: false }`), `touchmove` (`{ passive: false }`), `touchend`, `touchcancel` — cùng `gesturestart` và `gesturechange` (`{ passive: false }`) cho iOS Safari — lên thẻ container gốc của `TimerScreen` (đảm bảo listener luôn gắn khi mount/xoay màn hình và bao trùm cả mép `safe-area`, `<header>`, và cột giữa).
  - **Phân vùng tọa độ 50% Trái / 50% Phải & đếm điểm chạm từng bên** qua module thuần `src/engine/touchZones.ts`:
    - Đối chiếu trực tiếp danh sách `event.touches` đang hoạt động trên mỗi sự kiện cảm ứng (nguồn chân lý trực tiếp, tránh lỗi `onPointerLeave` khi bàn tay dịch nhẹ và tránh kẹt `pointerId` cũ).
    - Tính `leftCount`, `rightCount`, `totalCount` theo ngưỡng 50% (`clientX < rect.left + rect.width / 2` thuộc trái, ngược lại thuộc phải). Một điểm chạm đơn lẻ không bao giờ kích hoạt đồng thời cả 2 bên.
    - **Hướng A (Forgiving multi-finger)**: chỉ cần `>= 1` ngón mỗi bên (`leftCount >= 1` / `rightCount >= 1`) là kích hoạt pad. Trên Android (10 điểm chạm) và iPad, người dùng đặt thoải mái 4 ngón mỗi bên (8 ngón) vẫn nhận mượt. Trên iPhone (giới hạn cứng 5 điểm chạm của iOS), giữ nguyên độ nhạy mà không khóa người dùng ở mức 4+4.
    - Khi `phase !== 'RUNNING'` và chỉ có **1 điểm chạm** (`event.touches.length === 1`) rơi vào phần tử tương tác (`button`, `[data-no-pad]`): bỏ qua điểm chạm đó và không `preventDefault()` để các nút điều khiển ("Trang chủ", "Âm thanh", "Làm mới", "Lượt tiếp theo") vẫn bấm bình thường.
    - Khi `phase === 'RUNNING'` hoặc đang có **từ 2 điểm chạm trở lên** (`event.touches.length >= 2`): xóa `ignoredTouchIds`, gọi `event.preventDefault()`, và tính toàn bộ 100% bề mặt màn hình làm vùng cảm ứng 2 bên (tránh bàn tay chạm nhầm nút trên `<header>`).
  - **Grace window riêng cho `touchcancel` (chống OS Palm Rejection, không áp dụng cho `touchend`)**:
    - `RUNNING` (`STOP_CANCEL_GRACE_MS = 350`): khi 1 bên bàn tay vừa chạm rồi bị OS bắn `touchcancel` do palm rejection hoặc iPhone chạm quá 5 ngón, giữ trạng thái active của bên đó tối đa `350ms` để bàn tay còn lại kịp chạm và dừng đồng hồ.
    - `IDLE` (`IDLE_CANCEL_GRACE_MS = 200`) và `HOLDING` (`HOLD_CANCEL_GRACE_MS = 200`): tránh việc đặt tay lệch nhịp hoặc áp phẳng bàn tay gây `touchcancel` thoáng qua làm mất kích hoạt hoặc reset tiến trình giữ `550ms` về `IDLE`.
    - `READY` (`0ms`) và `STOPPED` (`0ms`): không dùng grace window để đảm bảo nhấc tay là đồng hồ chạy/mở khóa ngay, không trễ nhịp.
    - `touchend` ở một bên chỉ xóa grace của đúng bên đó, không xóa nhầm grace của bên đối diện.
    - Tự động hủy grace timer và đồng bộ lại trạng thái khi hết hạn hoặc khi dọn sạch input.
  - **Phát hiện giới hạn OS & gợi ý nhẹ không chặn thao tác (iPhone 5 ngón / Android 3 ngón)**:
    - Khi `touchcancel` xóa toàn bộ điểm chạm đang hoạt động:
      - Nếu `navigator.maxTouchPoints <= 5` và ngay trước đó có `>= 5` điểm chạm: xác định `cancelReason = 'ios-touch-limit'` và hiện dòng gợi ý nhỏ tự ẩn sau vài giây (*"iPhone chỉ hỗ trợ tối đa 5 ngón cùng lúc — hãy đặt 2 ngón mỗi bên"*).
      - Nếu `navigator.maxTouchPoints > 5` (Android) và ngay trước đó có `>= 3` điểm chạm: xác định `cancelReason = 'android-system-gesture'` và hiện gợi ý nhỏ tự ẩn (*"Cử chỉ 3 ngón của điện thoại vừa chặn cảm ứng — tắt chụp màn hình 3 ngón trong Cài đặt nếu muốn đặt cả bàn tay"*).
  - **Chế độ chẩn đoán cảm ứng ẩn (`?debugTouch=1`)**:
    - Mặc định ẩn hoàn toàn, không ảnh hưởng giao diện Stackmat.
    - Khi URL có `?debugTouch=1`, hiển thị thanh nhỏ ở góc màn hình gồm `maxTouchPoints`, `touches.length`, `L: <leftCount>`, `R: <rightCount>`, `lastEvent`, `phase` để kiểm chứng trực tiếp trên điện thoại thật.
  - Áp dụng CSS khóa tương tác thừa lên toàn màn hình bộ đếm (`html, body, #root` và `.stackmat-touch-lock`):
    ```css
    touch-action: none;
    overscroll-behavior: none;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
    ```
- **Desktop (Mouse/Pen Pointer Events + Keyboard Fallback)**:
  - Trên `HandPad`, chỉ bỏ qua `event.pointerType === 'touch'` khi trình duyệt hỗ trợ native `TouchEvent` (`'ontouchstart' in window`), giữ Pointer Events cho chuột/bút (và fallback cho thiết bị cảm ứng chỉ bắn `PointerEvent`).
  - Lắng nghe `keydown` và `keyup` trên `window`:
    - Bên trái: `KeyF` hoặc `ShiftLeft`.
    - Bên phải: `KeyJ` hoặc `ShiftRight`.
    - Bỏ qua `if (e.repeat) return`.
    - Tự động dọn sạch trạng thái phím/touch/pointer và grace timer khi `window` mất focus (`blur`) hoặc ẩn tab (`visibilitychange`) để tránh kẹt tay.

### 4.2. Đồng Hồ Chính Xác Cao (Zero-Drift)
- **Tuyệt đối không dùng `setInterval`** để cộng dồn mili-giây.
- Dùng `performance.now()` (monotonic clock) làm mốc thời gian duy nhất.
- Dùng vòng lặp `requestAnimationFrame` khi ở trạng thái `HOLDING` (để cập nhật `holdProgress` mượt 60/120fps cho 2 bóng đèn) và `RUNNING` (để cập nhật `elapsedMs`).

### 4.3. Âm Thanh & Rung Phản Hồi (`src/services/audio.ts`)
- Dùng Web Audio API thuần (`OscillatorNode` + `GainNode`), không cần file âm thanh ngoài:
  - `playTouch()`: tiếng click nhẹ khi đặt tay.
  - `playReady()`: tiếng beep trong (ví dụ ~880Hz, 80ms) khi đèn xanh bật sáng.
  - `playStop()`: tiếng thud trầm (ví dụ ~220Hz, 100ms) khi chốt giờ.
- Gọi `navigator.vibrate?.(30)` khi vào `READY` và `navigator.vibrate?.(50)` khi `STOPPED` (bọc an toàn cho trình duyệt không hỗ trợ).

---

## 5. Tích Hợp `cubing.js` Với Vite

### 5.1. Cấu Hình `vite.config.ts` (Bắt Buộc)
`cubing/scramble` dùng Web Worker dạng ES Module nội bộ. Bắt buộc cấu hình `worker.format = 'es'` để tránh lỗi bundle trên Vite:

```ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  worker: {
    format: 'es',
  },
});
```

### 5.2. Service Sinh Scramble (`src/services/scramble.ts`)
- Import và sử dụng:
  ```ts
  import { randomScrambleForEvent } from 'cubing/scramble';

  export async function generate333Scramble(): Promise<string> {
    const alg = await randomScrambleForEvent('333');
    return alg.toString();
  }
  ```
- **Prefetch hàng đợi**: Luôn tính trước 1 Scramble dự phòng ở nền ngay khi vừa nạp màn hình và ngay sau khi tiêu thụ Scramble hiện tại, để khi chuyển lượt mới người dùng nhận được Scramble tức thì (0ms chờ).

---

## 6. Tiêu Chuẩn Thiết Kế UI/UX Pro Max

Áp dụng nghiêm túc các tiêu chuẩn giao diện phần cứng cao cấp sau:
- **Dark Hardware Aesthetic**: Nền tối sâu (`#0B0E14` / `#121722`) tương phản cao, kết hợp bề mặt 2 vùng đặt tay có kết cấu nhám/lưới chấm mờ tinh tế và viền sáng phản hồi theo trạng thái (`IDLE`: xám lạnh, `HOLDING`: hổ phách/đỏ ấm, `READY`: xanh neon `#22C55E`, `RUNNING`: tối giản).
- **LED Bloom & Glow**: 2 bóng đèn LED dưới đồng hồ thiết kế dạng thấu kính có viền kim loại mờ, dùng đa lớp `box-shadow` và `radial-gradient` để ánh sáng tỏa ra tự nhiên từ trái sang phải.
- **Typography**: Font monospace sắc nét cho đồng hồ (`tabular-nums`), kích thước phản hồi linh hoạt theo chiều cao/rộng màn hình (`clamp(...)`).
- **Focus Mode**: Khi ở trạng thái `RUNNING`, giảm opacity các nút điều khiển phụ và thanh scramble xuống mức rất mờ (hoặc ẩn nhẹ bằng transition mượt) để người chơi tập trung tuyệt đối vào khối Rubik và đồng hồ.
- **Result Spotlight**: Khi `STOPPED`, tạo hiệu ứng nổi bật nhẹ (scale + glow tinh tế) cho thời gian kết quả và khung hiển thị lại chuỗi Scramble vừa giải bên dưới.

---

## 7. Cấu Trúc Thư Mục Đề Xuất

```text
src/
├── engine/
│   ├── timerEngine.ts        # FSM thuần TypeScript (5 trạng thái, zero-drift)
│   ├── timerEngine.test.ts   # Unit test đầy đủ bằng Vitest
│   ├── touchZones.ts         # Phân vùng cảm ứng 50/50 toàn màn hình & grace window cho touchcancel
│   └── touchZones.test.ts    # Unit test cho nhận diện cả bàn tay và touchcancel
├── services/
│   ├── scramble.ts           # Wrapper cubing/scramble + prefetch queue
│   └── audio.ts              # Web Audio API synthesizer + Haptic vibration
├── hooks/
│   ├── useStackmatTimer.ts   # Kết nối timerEngine + rAF + Native Touch/Pointer/Keyboard events
│   └── useOrientation.ts     # Theo dõi portrait/landscape + Fullscreen/Lock helper
├── components/
│   ├── LandingScreen.tsx     # Trang chủ giới thiệu + nút Bắt đầu
│   ├── RotateOverlay.tsx     # Lớp phủ thông báo nhắc xoay ngang khi portrait
│   ├── TimerScreen.tsx       # Bố cục chính màn hình bộ đếm xoay ngang
│   ├── HandPad.tsx           # Vùng cảm ứng đặt tay trái/phải
│   ├── StatusLeds.tsx        # 2 bóng đèn LED sáng dần từ trái sang phải
│   └── ResultBanner.tsx      # Hiển thị phóng to kết quả + Scramble vừa giải
├── App.tsx
├── main.tsx
└── index.css
```

---

## 8. Tiêu Chí Nghiệm Thu & Kiểm Thử Bắt Buộc

Trước khi báo hoàn thành, Agent **bắt buộc** tự chạy và xác minh tất cả các bước sau:

1. **Unit Tests (`npm test`)**:
   - Viết test bằng Vitest cho `src/engine/timerEngine.ts` phủ đủ các tình huống:
     - Đặt 1 tay không kích hoạt `HOLDING`.
     - Đặt 2 tay rồi thả sớm (< 550ms) quay về `IDLE`.
     - Giữ đủ 550ms chuyển sang `READY` với `holdProgress === 1`.
     - Ở `READY`, thả 1 tay chưa chạy; thả cả 2 tay mới chuyển sang `RUNNING`.
     - Ở `RUNNING`, đặt 2 tay trước 200ms không bị dừng (`STOP_LOCK_MS`).
     - Ở `RUNNING`, đặt 2 tay sau 200ms chuyển sang `STOPPED`, chốt đúng `timeMs` và giữ nguyên `scramble` vừa giải.
     - Ở `STOPPED`, giữ nguyên tay không tự kích hoạt lượt mới; nhấc cả 2 tay ra rồi đặt lại mới vào `HOLDING` cho lượt mới.
   - Viết test bằng Vitest cho `src/engine/touchZones.ts` phủ đủ các tình huống úp cả bàn tay và 4 ngón mỗi bên (Hướng A):
     - Chạm ở mép ngoài `safe-area` (`x = 0`, `x = width`), gần tâm, hoặc 4+4 (8 điểm chạm cùng lúc) đếm đúng `leftCount` / `rightCount` và phân loại đúng trái/phải.
     - Điểm chạm đơn trên nút điều khiển bị bỏ qua khi chưa chạy, nhưng đa điểm (`>= 2` chạm) hoặc khi `RUNNING` ăn như vùng pad/dừng.
     - `touchcancel` lệch pha trong `IDLE` (`200ms`), `HOLDING` (`200ms`), và `RUNNING` (`350ms`) giữ đúng grace, còn `touchend` chỉ xóa grace của đúng bên nhấc tay.
     - Ở `READY` và `STOPPED`, thả tay hoặc hủy chạm không bị trễ bởi grace window (`0ms`).
     - Phát hiện đúng `cancelReason` là `ios-touch-limit` khi `maxTouchPoints <= 5` và `android-system-gesture` khi `maxTouchPoints > 5`.
2. **Production Build (`npm run build`)**:
   - Chạy `npm run build` thành công không có lỗi TypeScript và không có lỗi worker bundle của `cubing/scramble`.
3. **Kiểm Thử Trực Quan Trên Trình Duyệt**:
   - Mở dev server (`npm run dev`), kiểm tra luồng từ Trang Chủ -> bấm Bắt đầu -> Màn hình Bộ Đếm.
   - Xác minh ở viewport dọc (ví dụ `390x844`): hiện đúng overlay nhắc xoay ngang.
   - Xác minh ở viewport ngang (ví dụ `844x390` và desktop `1280x720`):
     - Scramble 3x3 được sinh thành công từ `cubing.js`.
     - Giữ `F` + `J`: 2 đèn LED sáng dần từ trái sang phải rồi chuyển xanh lá.
     - Thả `F` + `J`: đồng hồ chạy mượt.
     - Bấm lại `F` + `J`: đồng hồ dừng, phóng to kết quả và hiển thị đúng Scramble vừa giải ở bên dưới.
