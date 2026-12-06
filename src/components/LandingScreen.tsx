import { HandSilhouette } from './HandPad';

export interface LandingScreenProps {
  onStart: () => void;
}

function PadGuideCard({
  side,
  keys,
  touchHint,
}: {
  side: 'Trái' | 'Phải';
  keys: string;
  touchHint: string;
}) {
  const isRight = side === 'Phải';

  return (
    <div className="flex flex-1 flex-col items-center rounded-[20px] border border-[#E5DDD0] bg-[#FAF6F0] px-4 py-4 text-center sm:py-5">
      <div className="mb-1 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E0F2FE] text-[#0284C7]">
        <HandSilhouette mirrored={!isRight} className="h-7 w-7" />
      </div>
      <span className="mt-1.5 text-xs font-bold tracking-[0.14em] text-[#1E293B] uppercase">
        Vùng {side}
      </span>
      <span className="mt-1 text-xs text-[#64748B]">{touchHint}</span>
      <kbd className="mt-2 rounded-lg border border-[#E5DDD0] bg-white px-2.5 py-1 font-mono text-[11px] font-semibold text-[#0369A1]">
        {keys}
      </kbd>
    </div>
  );
}

/**
 * Clean cream-white and sky-blue entry screen explaining the 2-hand Stackmat controls
 * and requesting fullscreen, orientation lock, and audio unlock on start.
 */
export function LandingScreen({ onStart }: LandingScreenProps) {
  return (
    <main className="stackmat-safe-area stackmat-cream-canvas flex min-h-dvh w-full flex-col items-center justify-center px-4 py-6 text-[#1E293B]">
      <section className="flex w-full max-w-[640px] flex-col items-center rounded-[28px] border border-[#E5DDD0] bg-white p-6 text-center shadow-[0_20px_50px_rgba(30,41,59,0.06)] sm:p-10">
        <div className="inline-flex items-center gap-2 rounded-full border border-[#E0F2FE] bg-[#F0F9FF] px-3.5 py-1.5 text-[11px] font-bold tracking-[0.12em] text-[#0369A1] uppercase">
          <span className="h-2 w-2 rounded-full bg-[#0EA5E9]" />
          WCA 3x3x3 Stackmat
        </div>

        <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-[#1E293B] sm:text-4xl">
          Bộ Đếm Rubik Stackmat
        </h1>

        <p className="mt-2.5 max-w-md text-sm leading-relaxed text-[#64748B]">
          Giao diện sáng gọn nhẹ với đồng hồ chính xác 1/1000 giây, đèn LED 550ms và Scramble 3x3 chuẩn WCA.
        </p>

        <div className="mt-6 flex w-full flex-col gap-3 sm:flex-row sm:gap-4">
          <PadGuideCard
            side="Trái"
            touchHint="Chạm nửa trái màn hình"
            keys="F hoặc ShiftLeft"
          />
          <PadGuideCard
            side="Phải"
            touchHint="Chạm nửa phải màn hình"
            keys="J hoặc ShiftRight"
          />
        </div>

        <p className="mt-5 text-xs leading-relaxed text-[#64748B] sm:text-sm">
          Giữ 2 tay 0.55s tới khi đèn xanh sáng, nhấc cả 2 tay để chạy và chạm lại để chốt giờ.
        </p>

        <button
          type="button"
          onClick={onStart}
          data-testid="start-button"
          className="mt-6 cursor-pointer rounded-[14px] bg-[#0EA5E9] px-12 py-3.5 text-base font-bold text-white shadow-[0_10px_24px_rgba(14,165,233,0.28)] transition hover:bg-[#0284C7] active:scale-[0.98]"
        >
          Bắt đầu
        </button>
      </section>
    </main>
  );
}
