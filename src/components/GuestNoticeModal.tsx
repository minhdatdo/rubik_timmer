import { useEffect } from 'react';

export interface GuestNoticeModalProps {
  isOpen: boolean;
  targetLabel: string;
  isSigningIn: boolean;
  isFirebaseConfigured: boolean;
  authError: string | null;
  onSignInAndContinue: () => void;
  onContinueAsGuest: () => void;
  onClose: () => void;
}

/**
 * Pre-start notice modal shown to unauthenticated users before entering Timer or Ao5 Contest,
 * offering Google Sign-In to save achievements or continuing without cloud persistence.
 */
export function GuestNoticeModal({
  isOpen,
  targetLabel,
  isSigningIn,
  isFirebaseConfigured,
  authError,
  onSignInAndContinue,
  onContinueAsGuest,
  onClose,
}: GuestNoticeModalProps) {
  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      data-testid="guest-notice-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="guest-notice-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E293B]/45 px-4 py-6 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[440px] rounded-[24px] border border-[#E5DDD0] bg-white p-6 text-left shadow-[0_24px_60px_rgba(15,23,42,0.22)] sm:p-7"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#FDE68A] bg-[#FFFBEB] px-3 py-1 text-[11px] font-bold tracking-[0.1em] text-[#B45309] uppercase">
            <span className="h-2 w-2 rounded-full bg-[#F59E0B]" />
            Chế độ khách
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng thông báo"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#E5DDD0] bg-[#FAF6F0] text-[#64748B] transition hover:border-[#CBD5E1] hover:text-[#1E293B]"
          >
            <svg
              viewBox="0 0 24 24"
              width="15"
              height="15"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <h2
          id="guest-notice-title"
          className="mt-4 text-xl font-extrabold tracking-tight text-[#1E293B]"
        >
          Chưa đăng nhập Google
        </h2>

        <p className="mt-2 text-sm leading-relaxed text-[#64748B]">
          Bạn sắp vào <span className="font-semibold text-[#1E293B]">{targetLabel}</span> ở chế độ
          khách. Thành tích, kỷ lục nhanh nhất và 20 lượt giải gần nhất{' '}
          <span className="font-semibold text-[#B45309]">sẽ không được lưu</span> nếu bạn chưa
          đăng nhập.
        </p>

        {!isFirebaseConfigured && (
          <p className="mt-3 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2 text-xs text-[#92400E]">
            Firebase chưa được cấu hình trong tệp <code className="font-mono">.env</code> nên tạm
            thời chỉ có thể tiếp tục ở chế độ khách.
          </p>
        )}

        {authError && (
          <p className="mt-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs text-[#B91C1C]">
            {authError}
          </p>
        )}

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onSignInAndContinue}
            disabled={isSigningIn || !isFirebaseConfigured}
            data-testid="modal-google-signin"
            className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-[14px] bg-[#0EA5E9] px-5 py-3 text-sm font-bold text-white shadow-[0_8px_20px_rgba(14,165,233,0.28)] transition hover:bg-[#0284C7] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-55"
          >
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
              <path
                fill="currentColor"
                d="M21.35 11.1h-9.17v2.98h5.27c-.23 1.24-.94 2.29-2 2.99v2.48h3.23c1.89-1.74 2.97-4.31 2.97-7.35 0-.7-.06-1.38-.3-2.1Z"
              />
              <path
                fill="currentColor"
                d="M12.18 21.5c2.7 0 4.97-.9 6.62-2.45l-3.23-2.48c-.9.6-2.05.96-3.39.96-2.61 0-4.82-1.76-5.61-4.13H3.24v2.56A10 10 0 0 0 12.18 21.5Z"
              />
              <path
                fill="currentColor"
                d="M6.57 13.4a6 6 0 0 1 0-3.8V7.04H3.24a10 10 0 0 0 0 8.92l3.33-2.56Z"
              />
              <path
                fill="currentColor"
                d="M12.18 5.47c1.47 0 2.79.5 3.83 1.5l2.87-2.87C17.14 2.48 14.88 1.5 12.18 1.5a10 10 0 0 0-8.94 5.54l3.33 2.56c.79-2.37 3-4.13 5.61-4.13Z"
              />
            </svg>
            {isSigningIn ? 'Đang đăng nhập...' : 'Đăng nhập Google & Tiếp tục'}
          </button>

          <button
            type="button"
            onClick={onContinueAsGuest}
            data-testid="modal-continue-guest"
            className="w-full cursor-pointer rounded-[14px] border border-[#E5DDD0] bg-[#FAF6F0] px-5 py-2.5 text-sm font-semibold text-[#334155] transition hover:border-[#CBD5E1] hover:bg-[#F3EDE3] active:scale-[0.99]"
          >
            Tiếp tục không lưu
          </button>
        </div>
      </div>
    </div>
  );
}
