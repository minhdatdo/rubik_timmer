export interface RotateOverlayProps {
  onBackHome: () => void;
}

/**
 * Full-screen overlay prompting the user to rotate to landscape without forcing
 * CSS 90-degree screen rotation.
 */
export function RotateOverlay({ onBackHome }: RotateOverlayProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Thông báo xoay ngang thiết bị"
      data-testid="rotate-overlay"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#FAF6F0]/95 px-6 text-center backdrop-blur-md"
    >
      <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-2xl border border-[#E5DDD0] bg-white shadow-[0_12px_30px_rgba(14,165,233,0.12)]">
        <svg
          viewBox="0 0 64 64"
          fill="none"
          aria-hidden="true"
          className="animate-rotate-hint h-12 w-12 text-[#0EA5E9]"
        >
          <rect
            x="20"
            y="10"
            width="24"
            height="44"
            rx="4"
            stroke="currentColor"
            strokeWidth="2.8"
          />
          <circle cx="32" cy="48" r="1.8" fill="currentColor" />
          <path
            d="M12 24c-2.5 5.5-2.2 12.2 1.2 17.4M52 40c2.5-5.5 2.2-12.2-1.2-17.4"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            opacity="0.7"
          />
          <path
            d="M9 27l3-4 4 2.5M55 37l-3 4-4-2.5"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.7"
          />
        </svg>
      </div>

      <p className="max-w-xs text-lg font-bold leading-relaxed text-[#1E293B]">
        Vui lòng xoay ngang thiết bị để sử dụng bộ đếm
      </p>

      <button
        type="button"
        onClick={onBackHome}
        className="mt-6 cursor-pointer rounded-xl border border-[#E5DDD0] bg-white px-4 py-2 text-sm font-semibold text-[#334155] shadow-xs transition hover:border-[#7DD3FC] hover:text-[#0284C7]"
      >
        Trang chủ
      </button>
    </div>
  );
}
