import { useCallback, useEffect, useState } from 'react';
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import { auth, googleProvider, isFirebaseConfigured } from '../services/firebase';

export interface UseAuthResult {
  user: User | null;
  isAuthLoading: boolean;
  isSigningIn: boolean;
  isFirebaseConfigured: boolean;
  authError: string | null;
  clearAuthError: () => void;
  signInWithGoogle: () => Promise<boolean>;
  signOutUser: () => Promise<void>;
}

function getReadableAuthError(error: unknown): string {
  const code =
    error && typeof error === 'object' && 'code' in error ? String(error.code) : '';

  switch (code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Bạn đã đóng cửa sổ đăng nhập Google.';
    case 'auth/network-request-failed':
      return 'Không thể kết nối mạng để đăng nhập Google. Vui lòng thử lại.';
    case 'auth/unauthorized-domain':
      return 'Tên miền hiện tại chưa được cấp quyền trong Firebase Authentication.';
    case 'auth/operation-not-allowed':
      return 'Đăng nhập Google chưa được bật trong Firebase Console.';
    default:
      return 'Đăng nhập Google thất bại. Vui lòng thử lại.';
  }
}

/**
 * Manages Firebase Google Authentication state for the current browser session.
 */
export function useAuth(): UseAuthResult {
  const [user, setUser] = useState<User | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(isFirebaseConfigured);
  const [isSigningIn, setIsSigningIn] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    if (!auth) {
      setIsAuthLoading(false);
      return;
    }

    let active = true;

    void getRedirectResult(auth).catch((error: unknown) => {
      if (active) {
        setAuthError(getReadableAuthError(error));
      }
    });

    const unsubscribe = onAuthStateChanged(
      auth,
      (nextUser) => {
        if (!active) {
          return;
        }
        setUser(nextUser);
        setIsAuthLoading(false);
      },
      (error) => {
        if (!active) {
          return;
        }
        setAuthError(getReadableAuthError(error));
        setIsAuthLoading(false);
      },
    );

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  const signInWithGoogle = useCallback(async (): Promise<boolean> => {
    if (!auth || !googleProvider) {
      setAuthError(
        'Firebase chưa được cấu hình. Hãy điền các biến VITE_FIREBASE_* vào tệp .env để bật đăng nhập Google.',
      );
      return false;
    }

    setAuthError(null);
    setIsSigningIn(true);

    try {
      await signInWithPopup(auth, googleProvider);
      return true;
    } catch (error: unknown) {
      const code =
        error && typeof error === 'object' && 'code' in error ? String(error.code) : '';

      if (code === 'auth/popup-blocked') {
        try {
          await signInWithRedirect(auth, googleProvider);
          return false;
        } catch (redirectError: unknown) {
          setAuthError(getReadableAuthError(redirectError));
          return false;
        }
      }

      setAuthError(getReadableAuthError(error));
      return false;
    } finally {
      setIsSigningIn(false);
    }
  }, []);

  const signOutUser = useCallback(async (): Promise<void> => {
    if (!auth) {
      return;
    }
    setAuthError(null);
    try {
      await signOut(auth);
    } catch (error: unknown) {
      setAuthError(getReadableAuthError(error));
    }
  }, []);

  return {
    user,
    isAuthLoading,
    isSigningIn,
    isFirebaseConfigured,
    authError,
    clearAuthError,
    signInWithGoogle,
    signOutUser,
  };
}
