import { useState } from 'react';
import type { User } from 'firebase/auth';
import { GuestNoticeModal } from './GuestNoticeModal';
import { HandSilhouette } from './HandPad';

type PendingEntryTarget = 'timer' | 'ao5' | null;

export interface LandingScreenProps {
  user: User | null;
  isAuthLoading: boolean;
  isSigningIn: boolean;
  isFirebaseConfigured: boolean;
  authError: string | null;
  onStartTimer: () => void;
  onStartAo5: () => void;
  onOpenAchievements: () => void;
  onSignIn: () => Promise<boolean>;
  onSignOut: () => void;
  onClearAuthError: () => void;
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
 * Clean cream-white and sky-blue entry screen explaining the 2-hand Stackmat controls,
 * offering Google Sign-In, pre-start guest notice popup, and navigation to Timer, Ao5 Contest,
 * and Achievements pages.
 */
export function LandingScreen({
  user,
  isAuthLoading,
  isSigningIn,
  isFirebaseConfigured,
  authError,
  onStartTimer,
  onStartAo5,
  onOpenAchievements,
  onSignIn,
  onSignOut,
  onClearAuthError,
}: LandingScreenProps) {
  const [pendingTarget, setPendingTarget] = useState<PendingEntryTarget>(null);

  const navigateToTarget = (target: 'timer' | 'ao5') => {
    if (target === 'timer') {
      onStartTimer();
    } else {
      onStartAo5();
    }
  };

  const handleEntryClick = (target: 'timer' | 'ao5') => {
    if (user) {
      navigateToTarget(target);
      return;
    }
    onClearAuthError();
    setPendingTarget(target);
  };

  const handleModalSignInAndContinue = async () => {
    const target = pendingTarget;
    if (!target) {
      return;
    }
    const signedIn = await onSignIn();
    if (signedIn) {
      setPendingTarget(null);
      navigateToTarget(target);
    }
  };

  const handleModalContinueAsGuest = () => {
    const target = pendingTarget;
    setPendingTarget(null);
    if (target) {
      navigateToTarget(target);
    }
  };

  const userDisplayName = user?.displayName || user?.email || 'Tài khoản Google';

  return (
    <main className="stackmat-safe-area stackmat-cream-canvas stackmat-scrollable flex min-h-dvh w-full flex-col items-center justify-center overflow-y-auto px-4 py-6 text-[#1E293B]">
      <section className="flex w-full max-w-[680px] flex-col items-center rounded-[28px] border border-[#E5DDD0] bg-white p-6 text-center shadow-[0_20px_50px_rgba(30,41,59,0.06)] sm:p-9">
        <div className="flex w-full flex-wrap items-center justify-between gap-2.5">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#E0F2FE] bg-[#F0F9FF] px-3.5 py-1.5 text-[11px] font-bold tracking-[0.12em] text-[#0369A1] uppercase">
            <span className="h-2 w-2 rounded-full bg-[#0EA5E9]" />
            WCA 3x3x3 Stackmat
          </div>

          {isAuthLoading ? (
            <div className="inline-flex h-8 items-center rounded-full border border-[#E5DDD0] bg-[#FAF6F0] px-3 text-xs font-medium text-[#64748B]">
              Đang kiểm tra tài khoản...
            </div>
          ) : user ? (
            <div className="flex items-center gap-2 rounded-full border border-[#E5DDD0] bg-[#FAF6F0] py-1 pr-1.5 pl-2.5">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={userDisplayName}
                  referrerPolicy="no-referrer"
                  className="h-6 w-6 rounded-full border border-[#E5DDD0] object-cover"
                />
              ) : (
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#0EA5E9] text-[11px] font-bold text-white">
                  {userDisplayName.charAt(0).toUpperCase()}
                </span>
              )}
              <span className="max-w-[140px] truncate text-xs font-semibold text-[#1E293B]">
                {userDisplayName}
              </span>
              <button
                type="button"
                onClick={onSignOut}
                className="cursor-pointer rounded-full border border-[#E5DDD0] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#64748B] transition hover:border-[#CBD5E1] hover:text-[#1E293B]"
              >
                Đăng xuất
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                void onSignIn();
              }}
              disabled={isSigningIn || !isFirebaseConfigured}
              data-testid="landing-google-signin"
              className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#E5DDD0] bg-[#FAF6F0] px-3.5 py-1.5 text-xs font-semibold text-[#1E293B] transition hover:border-[#7DD3FC] hover:bg-[#F0F9FF] hover:text-[#0369A1] disabled:cursor-not-allowed disabled:opacity-55"
            >
              <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M21.35 11.1h-9.17v2.98h5.27c-.23 1.24-.94 2.29-2 2.99v2.48h3.23c1.89-1.74 2.97-4.31 2.97-7.35 0-.7-.06-1.38-.3-2.1Z"
                />
                <path
                  fill="#34A853"
                  d="M12.18 21.5c2.7 0 4.97-.9 6.62-2.45l-3.23-2.48c-.9.6-2.05.96-3.39.96-2.61 0-4.82-1.76-5.61-4.13H3.24v2.56A10 10 0 0 0 12.18 21.5Z"
                />
                <path
                  fill="#FBBC05"
                  d="M6.57 13.4a6 6 0 0 1 0-3.8V7.04H3.24a10 10 0 0 0 0 8.92l3.33-2.56Z"
                />
                <path
                  fill="#EA4335"
                  d="M12.18 5.47c1.47 0 2.79.5 3.83 1.5l2.87-2.87C17.14 2.48 14.88 1.5 12.18 1.5a10 10 0 0 0-8.94 5.54l3.33 2.56c.79-2.37 3-4.13 5.61-4.13Z"
                />
              </svg>
              {isSigningIn ? 'Đang đăng nhập...' : 'Đăng nhập Google'}
            </button>
          )}
        </div>

        <h1 className="mt-5 text-2xl font-extrabold tracking-tight text-[#1E293B] sm:text-4xl">
          Bộ Đếm Rubik Stackmat
        </h1>

        <p className="mt-2.5 max-w-md text-sm leading-relaxed text-[#64748B]">
          Giao diện sáng gọn nhẹ với đồng hồ chính xác 1/1000 giây, đèn LED 550ms và Scramble 3x3
          chuẩn WCA.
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

        {authError && !pendingTarget && (
          <p className="mt-3 w-full rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2 text-xs font-medium text-[#B91C1C]">
            {authError}
          </p>
        )}

        <div className="mt-6 grid w-full grid-cols-1 gap-2.5 sm:grid-cols-3 sm:gap-3">
          <button
            type="button"
            onClick={() => handleEntryClick('timer')}
            data-testid="start-button"
            className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-[14px] bg-[#0EA5E9] px-5 py-3.5 text-sm font-bold text-white shadow-[0_10px_24px_rgba(14,165,233,0.28)] transition hover:bg-[#0284C7] active:scale-[0.98]"
          >
            Bắt đầu
          </button>

          <button
            type="button"
            onClick={() => handleEntryClick('ao5')}
            data-testid="ao5-contest-button"
            className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-[14px] border border-[#7DD3FC] bg-[#F0F9FF] px-5 py-3.5 text-sm font-bold text-[#0369A1] transition hover:border-[#38BDF8] hover:bg-[#E0F2FE] active:scale-[0.98]"
          >
            Thi đấu Ao5
          </button>

          <button
            type="button"
            onClick={onOpenAchievements}
            data-testid="achievements-button"
            className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-[14px] border border-[#E5DDD0] bg-[#FAF6F0] px-5 py-3.5 text-sm font-bold text-[#1E293B] transition hover:border-[#CBD5E1] hover:bg-[#F3EDE3] active:scale-[0.98]"
          >
            <svg
              viewBox="0 0 24 24"
              width="16"
              height="16"
              fill="none"
              stroke="#0284C7"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6M18 9h1.5a2.5 2.5 0 0 0 0-5H18M4 22h16M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22M18 2H6v7a6 6 0 0 0 12 0V2Z" />
            </svg>
            Thành tích
          </button>
        </div>
      </section>

      <GuestNoticeModal
        isOpen={pendingTarget !== null}
        targetLabel={pendingTarget === 'ao5' ? 'Thi đấu Ao5' : 'Bộ Đếm Tự Do'}
        isSigningIn={isSigningIn}
        isFirebaseConfigured={isFirebaseConfigured}
        authError={authError}
        onSignInAndContinue={() => {
          void handleModalSignInAndContinue();
        }}
        onContinueAsGuest={handleModalContinueAsGuest}
        onClose={() => {
          setPendingTarget(null);
          onClearAuthError();
        }}
      />
    </main>
  );
}
