import { useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AO5_SIZE,
  MAX_RECENT_SOLVES,
  calculateRecentAo5,
  type UserAchievements,
} from '../engine/achievements';
import { formatTimerMs } from '../engine/timerEngine';
import { ScramblePreview } from './ScramblePreview';

export interface AchievementsScreenProps {
  user: User | null;
  isAuthLoading: boolean;
  isSigningIn: boolean;
  isFirebaseConfigured: boolean;
  authError: string | null;
  achievements: UserAchievements;
  isLoading: boolean;
  error: string | null;
  onSignIn: () => Promise<boolean>;
  onSignOut: () => void;
  onBackHome: () => void;
  onOpenTimer: () => void;
  onOpenAo5: () => void;
}

function formatDateTime(timestamp: number): string {
  if (!timestamp) {
    return '—';
  }
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(new Date(timestamp));
  } catch {
    return new Date(timestamp).toLocaleString();
  }
}

/**
 * Same-rank sibling page displaying the signed-in user's fastest solve with scramble,
 * WCA Average of 5 of the 5 newest solves, best Ao5 Contest record, and 20 newest solves.
 */
export function AchievementsScreen({
  user,
  isAuthLoading,
  isSigningIn,
  isFirebaseConfigured,
  authError,
  achievements,
  isLoading,
  error,
  onSignIn,
  onSignOut,
  onBackHome,
  onOpenTimer,
  onOpenAo5,
}: AchievementsScreenProps) {
  const [copiedScramble, setCopiedScramble] = useState<boolean>(false);

  const { fastestSolve, recentSolves, bestAo5Contest, totalSolves } = achievements;
  const recentAo5 = calculateRecentAo5(recentSolves);
  const newestFive = recentSolves.slice(0, AO5_SIZE);
  const userDisplayName = user?.displayName || user?.email || 'Tài khoản Google';

  const handleCopyScramble = async (scramble: string) => {
    if (!scramble || typeof navigator === 'undefined' || !navigator.clipboard) {
      return;
    }
    try {
      await navigator.clipboard.writeText(scramble);
      setCopiedScramble(true);
      window.setTimeout(() => setCopiedScramble(false), 1800);
    } catch {
      // Ignore clipboard permission errors.
    }
  };

  return (
    <div
      data-testid="achievements-screen"
      className="stackmat-safe-area stackmat-cream-canvas stackmat-scrollable min-h-dvh w-full overflow-y-auto px-4 py-5 text-[#1E293B] sm:px-6 sm:py-7"
    >
      <div className="mx-auto flex w-full max-w-[960px] flex-col gap-5">
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-[22px] border border-[#E5DDD0] bg-white px-4 py-3 shadow-[0_6px_20px_rgba(30,41,59,0.04)] sm:px-5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[11px] border border-[#E5DDD0] bg-[#FAF6F0] px-3 text-xs font-semibold text-[#334155] transition hover:border-[#7DD3FC] hover:text-[#0284C7]"
            >
              <svg
                viewBox="0 0 24 24"
                width="14"
                height="14"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />
              </svg>
              Trang chủ
            </button>

            <button
              type="button"
              onClick={onOpenTimer}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[11px] border border-[#E5DDD0] bg-white px-3 text-xs font-semibold text-[#334155] transition hover:border-[#7DD3FC] hover:text-[#0284C7]"
            >
              Đồng hồ
            </button>

            <button
              type="button"
              onClick={onOpenAo5}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[11px] border border-[#7DD3FC] bg-[#F0F9FF] px-3 text-xs font-semibold text-[#0369A1] transition hover:border-[#38BDF8] hover:bg-[#E0F2FE]"
            >
              Thi đấu Ao5
            </button>
          </div>

          {user ? (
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
              <span className="max-w-[150px] truncate text-xs font-semibold text-[#1E293B]">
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
              className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-[11px] bg-[#0EA5E9] px-3.5 text-xs font-bold text-white shadow-[0_6px_16px_rgba(14,165,233,0.22)] transition hover:bg-[#0284C7] disabled:cursor-not-allowed disabled:opacity-55"
            >
              {isSigningIn ? 'Đang đăng nhập...' : 'Đăng nhập Google'}
            </button>
          )}
        </header>

        <div className="flex flex-wrap items-end justify-between gap-2 px-1">
          <div>
            <span className="text-[11px] font-bold tracking-[0.14em] text-[#0284C7] uppercase">
              Hồ sơ thành tích cá nhân
            </span>
            <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight text-[#1E293B] sm:text-3xl">
              Thành tích Rubik 3x3
            </h1>
          </div>
          {user && (
            <div className="rounded-full border border-[#E5DDD0] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#475569]">
              Tổng số lượt đã lưu: <span className="font-bold text-[#0284C7]">{totalSolves}</span>
            </div>
          )}
        </div>

        {(authError || error) && (
          <div className="rounded-2xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm font-medium text-[#B91C1C]">
            {authError || error}
          </div>
        )}

        {isAuthLoading ? (
          <div className="flex min-h-[240px] items-center justify-center rounded-[24px] border border-[#E5DDD0] bg-white p-8 text-sm font-medium text-[#64748B]">
            Đang kiểm tra phiên đăng nhập...
          </div>
        ) : !user ? (
          <section
            data-testid="achievements-signin-prompt"
            className="flex flex-col items-center rounded-[26px] border border-[#E5DDD0] bg-white px-6 py-10 text-center shadow-[0_16px_40px_rgba(30,41,59,0.05)] sm:px-10"
          >
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E0F2FE] text-[#0284C7]">
              <svg
                viewBox="0 0 24 24"
                width="28"
                height="28"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6M18 9h1.5a2.5 2.5 0 0 0 0-5H18M4 22h16M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22M18 2H6v7a6 6 0 0 0 12 0V2Z" />
              </svg>
            </div>
            <h2 className="mt-4 text-xl font-extrabold text-[#1E293B]">
              Đăng nhập Google để lưu &amp; xem Thành tích
            </h2>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-[#64748B]">
              Thành tích của bạn — bao gồm kỷ lục nhanh nhất kèm công thức Scramble, trung bình 5
              lượt mới nhất (Ao5) và 20 lượt giải gần nhất — được đồng bộ trực tiếp lên Firebase.
            </p>

            {!isFirebaseConfigured && (
              <p className="mt-4 max-w-md rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-3.5 py-2 text-xs text-[#92400E]">
                Firebase chưa được cấu hình trong tệp <code className="font-mono">.env</code>. Hãy
                điền các biến <code className="font-mono">VITE_FIREBASE_*</code> để bật đăng nhập
                Google.
              </p>
            )}

            <button
              type="button"
              onClick={() => {
                void onSignIn();
              }}
              disabled={isSigningIn || !isFirebaseConfigured}
              data-testid="achievements-google-signin"
              className="mt-6 inline-flex cursor-pointer items-center gap-2 rounded-[14px] bg-[#0EA5E9] px-7 py-3 text-sm font-bold text-white shadow-[0_10px_24px_rgba(14,165,233,0.28)] transition hover:bg-[#0284C7] disabled:cursor-not-allowed disabled:opacity-55"
            >
              {isSigningIn ? 'Đang đăng nhập...' : 'Đăng nhập bằng Google'}
            </button>
          </section>
        ) : isLoading ? (
          <div className="flex min-h-[240px] items-center justify-center rounded-[24px] border border-[#E5DDD0] bg-white p-8 text-sm font-medium text-[#64748B]">
            Đang tải thành tích từ đám mây...
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {/* Fastest Solve (PB) Card */}
              <section
                data-testid="fastest-solve-card"
                className="flex flex-col justify-between rounded-[24px] border border-[#E5DDD0] bg-white p-5 shadow-[0_12px_32px_rgba(30,41,59,0.05)] sm:p-6"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#BAE6FD] bg-[#F0F9FF] px-3 py-1 text-[11px] font-bold tracking-[0.12em] text-[#0369A1] uppercase">
                      Kỷ lục nhanh nhất (PB)
                    </span>
                    {fastestSolve && (
                      <span className="rounded-full border border-[#E5DDD0] bg-[#FAF6F0] px-2.5 py-0.5 text-[11px] font-semibold text-[#64748B]">
                        {fastestSolve.source === 'ao5' ? 'Thi đấu Ao5' : 'Đồng hồ tự do'}
                      </span>
                    )}
                  </div>

                  {fastestSolve ? (
                    <div className="mt-4 flex flex-col gap-4">
                      <div className="flex flex-wrap items-center justify-between gap-4">
                        <div>
                          <div
                            data-testid="fastest-solve-time"
                            className="timer-digits font-mono text-4xl font-extrabold tracking-tight text-[#0284C7] sm:text-5xl"
                          >
                            {formatTimerMs(fastestSolve.timeMs)}
                          </div>
                          <p className="mt-1 text-xs text-[#64748B]">
                            Đạt được lúc {formatDateTime(fastestSolve.completedAt)}
                          </p>
                        </div>

                        <ScramblePreview
                          scramble={fastestSolve.scramble}
                          phase="IDLE"
                          isLoading={false}
                        />
                      </div>

                      <div className="rounded-2xl border border-[#E5DDD0] bg-[#FAF6F0] p-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-bold tracking-[0.14em] text-[#64748B] uppercase">
                            Scramble kỷ lục
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              void handleCopyScramble(fastestSolve.scramble);
                            }}
                            className="cursor-pointer rounded-lg border border-[#E5DDD0] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#334155] transition hover:border-[#7DD3FC] hover:text-[#0284C7]"
                          >
                            {copiedScramble ? 'Đã chép' : 'Sao chép'}
                          </button>
                        </div>
                        <p
                          data-testid="fastest-solve-scramble"
                          className="mt-1.5 font-mono text-xs leading-relaxed font-semibold text-[#1E293B] select-text sm:text-[13px]"
                        >
                          {fastestSolve.scramble || '—'}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-6 flex flex-col items-start gap-3">
                      <p className="text-sm text-[#64748B]">
                        Bạn chưa có lượt giải nào được lưu. Hãy hoàn thành lượt giải đầu tiên để ghi
                        nhận kỷ lục!
                      </p>
                      <button
                        type="button"
                        onClick={onOpenTimer}
                        className="cursor-pointer rounded-xl bg-[#0EA5E9] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#0284C7]"
                      >
                        Mở Đồng hồ ngay
                      </button>
                    </div>
                  )}
                </div>
              </section>

              {/* Average of 5 Newest Solves Card */}
              <section
                data-testid="recent-ao5-card"
                className="flex flex-col justify-between rounded-[24px] border border-[#E5DDD0] bg-white p-5 shadow-[0_12px_32px_rgba(30,41,59,0.05)] sm:p-6"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E0F2FE] bg-[#F0F9FF] px-3 py-1 text-[11px] font-bold tracking-[0.12em] text-[#0369A1] uppercase">
                      Trung bình 5 lượt mới nhất (Ao5)
                    </span>
                    <span className="text-[11px] font-semibold text-[#64748B]">
                      Chuẩn WCA
                    </span>
                  </div>

                  {recentAo5 ? (
                    <div className="mt-4">
                      <div
                        data-testid="recent-ao5-time"
                        className="timer-digits font-mono text-4xl font-extrabold tracking-tight text-[#1E293B] sm:text-5xl"
                      >
                        {formatTimerMs(recentAo5.ao5Ms)}
                      </div>
                      <p className="mt-1 text-xs text-[#64748B]">
                        Tính từ 5 lượt giải gần nhất (bỏ nhanh nhất &amp; chậm nhất)
                      </p>

                      <div className="mt-4 flex flex-wrap gap-2">
                        {newestFive.map((solve, idx) => {
                          const isDropped =
                            idx === recentAo5.bestIndex || idx === recentAo5.worstIndex;
                          const formatted = formatTimerMs(solve.timeMs);

                          return (
                            <span
                              key={solve.id}
                              className={`timer-digits rounded-xl border px-2.5 py-1.5 font-mono text-xs font-bold ${
                                isDropped
                                  ? 'border-[#E5DDD0] bg-[#FAF6F0] text-[#94A3B8]'
                                  : 'border-[#7DD3FC] bg-[#F0F9FF] text-[#0369A1]'
                              }`}
                            >
                              {isDropped ? `(${formatted})` : formatted}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <div className="mt-5">
                      <div className="flex items-center justify-between text-xs font-semibold text-[#475569]">
                        <span>Tiến độ Ao5</span>
                        <span>
                          {recentSolves.length} / {AO5_SIZE} lượt
                        </span>
                      </div>
                      <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
                        <div
                          className="h-full rounded-full bg-[#0EA5E9] transition-all duration-300"
                          style={{
                            width: `${Math.min(100, (recentSolves.length / AO5_SIZE) * 100)}%`,
                          }}
                        />
                      </div>
                      <p className="mt-3 text-sm text-[#64748B]">
                        Cần ít nhất <span className="font-semibold text-[#1E293B]">5 lượt giải</span>{' '}
                        để tính Trung bình 5 lượt mới nhất (Ao5).
                      </p>
                    </div>
                  )}
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E5DDD0] bg-[#FAF6F0] px-4 py-3">
                  <div>
                    <span className="text-[10px] font-bold tracking-[0.12em] text-[#64748B] uppercase">
                      Kỷ lục Thi đấu Ao5
                    </span>
                    <div className="timer-digits mt-0.5 font-mono text-lg font-extrabold text-[#1E293B]">
                      {bestAo5Contest ? formatTimerMs(bestAo5Contest.ao5Ms) : 'Chưa thi đấu'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenAo5}
                    className="cursor-pointer rounded-xl border border-[#7DD3FC] bg-white px-3.5 py-2 text-xs font-bold text-[#0369A1] transition hover:bg-[#F0F9FF]"
                  >
                    {bestAo5Contest ? 'Thi lại Ao5' : 'Thi đấu Ao5'}
                  </button>
                </div>
              </section>
            </div>

            {/* 20 Newest Solves History */}
            <section
              data-testid="recent-solves-list"
              className="rounded-[24px] border border-[#E5DDD0] bg-white p-5 shadow-[0_12px_32px_rgba(30,41,59,0.05)] sm:p-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-extrabold text-[#1E293B]">
                    {MAX_RECENT_SOLVES} lượt giải gần nhất
                  </h2>
                  <p className="text-xs text-[#64748B]">
                    Tự động lưu tối đa {MAX_RECENT_SOLVES} lượt giải mới nhất lên tài khoản Google
                  </p>
                </div>
                <span className="rounded-full border border-[#E5DDD0] bg-[#FAF6F0] px-3 py-1 text-xs font-semibold text-[#475569]">
                  {recentSolves.length} / {MAX_RECENT_SOLVES} lượt
                </span>
              </div>

              {recentSolves.length === 0 ? (
                <div className="mt-5 rounded-2xl border border-dashed border-[#E5DDD0] bg-[#FAF6F0]/60 p-6 text-center text-sm text-[#64748B]">
                  Chưa có lượt giải nào. Hãy vào Đồng hồ hoặc Thi đấu Ao5 để bắt đầu ghi nhận thành
                  tích!
                </div>
              ) : (
                <div className="mt-4 flex flex-col gap-2">
                  {recentSolves.map((solve, index) => {
                    const isPb = fastestSolve?.id === solve.id;
                    const isInRecentAo5 = recentAo5 !== null && index < AO5_SIZE;

                    return (
                      <div
                        key={solve.id}
                        className={`flex flex-col gap-2 rounded-2xl border px-4 py-3 sm:flex-row sm:items-center sm:justify-between ${
                          isPb
                            ? 'border-[#7DD3FC] bg-[#F0F9FF]/60'
                            : 'border-[#E5DDD0] bg-[#FAF6F0]/45'
                        }`}
                      >
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-white px-1.5 text-xs font-bold text-[#475569] ring-1 ring-[#E5DDD0]">
                            #{index + 1}
                          </span>
                          <span className="timer-digits font-mono text-lg font-extrabold text-[#1E293B]">
                            {formatTimerMs(solve.timeMs)}
                          </span>
                          {isPb && (
                            <span className="rounded-full bg-[#0EA5E9] px-2 py-0.5 text-[10px] font-bold text-white uppercase">
                              PB
                            </span>
                          )}
                          {isInRecentAo5 && (
                            <span className="rounded-full border border-[#BAE6FD] bg-white px-2 py-0.5 text-[10px] font-bold text-[#0369A1]">
                              Ao5 mới nhất
                            </span>
                          )}
                          <span className="rounded-full border border-[#E5DDD0] bg-white px-2 py-0.5 text-[10px] font-semibold text-[#64748B]">
                            {solve.source === 'ao5' ? 'Thi đấu Ao5' : 'Tự do'}
                          </span>
                        </div>

                        <div className="flex flex-col items-start gap-0.5 sm:items-end">
                          <p className="font-mono text-xs font-medium text-[#334155] select-text">
                            {solve.scramble || '—'}
                          </p>
                          <span className="text-[11px] text-[#94A3B8]">
                            {formatDateTime(solve.completedAt)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  );
}
