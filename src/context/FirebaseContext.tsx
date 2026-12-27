import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth, signInWithGoogle, signOutUser } from '../lib/firebase';

interface FirebaseContextValue {
  user: User | null;
  authReady: boolean;
  authBusy: boolean;
  authError: string | null;
  clearAuthError: () => void;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
}

const FirebaseContext = createContext<FirebaseContextValue | null>(null);

function translateAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '')
      : '';
  const raw = error instanceof Error ? error.message : String(error);

  if (code === 'auth/unauthorized-domain' || raw.includes('unauthorized-domain')) {
    const host = typeof window !== 'undefined' ? window.location.hostname : 'este dominio';
    return `El dominio "${host}" aún no está autorizado en Firebase. Agrégalo en Firebase Console → Authentication → Settings → Authorized domains.`;
  }
  if (
    code === 'auth/operation-not-supported-in-this-environment' ||
    raw.includes('disallowed_useragent')
  ) {
    return 'Si abriste el enlace desde WhatsApp, Instagram o Messenger, toca los tres puntos y elige «Abrir en Chrome» o «Abrir en Safari» para iniciar sesión con Google.';
  }
  if (
    code === 'auth/popup-closed-by-user' ||
    code === 'auth/cancelled-popup-request' ||
    raw.includes('popup-closed-by-user') ||
    raw.includes('cancelled-popup-request')
  ) {
    return 'Se cerró la ventana de inicio de sesión antes de terminar. Inténtalo de nuevo y permite la ventana emergente de Google.';
  }
  if (code === 'auth/popup-blocked' || raw.includes('popup-blocked')) {
    return 'Tu navegador móvil bloqueó la ventana de Google. Activa las ventanas emergentes para este sitio (o ábrelo en Chrome/Safari) e inténtalo de nuevo.';
  }
  if (code === 'auth/network-request-failed' || raw.includes('network-request-failed')) {
    return 'No se pudo conectar con Google. Revisa tu conexión a internet e inténtalo otra vez.';
  }
  return code
    ? `No se pudo iniciar sesión con Google (${code}). Si estás en un navegador interno (como WhatsApp), ábrelo en Chrome o Safari.`
    : 'No se pudo completar el inicio de sesión con Google. Si estás en un navegador interno (como WhatsApp), ábrelo en Chrome o Safari.';
}

export function FirebaseProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  const signIn = useCallback(async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (error) {
      setAuthError(translateAuthError(error));
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signOutUser();
    } catch (error) {
      setAuthError(translateAuthError(error));
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const value = useMemo<FirebaseContextValue>(
    () => ({
      user,
      authReady,
      authBusy,
      authError,
      clearAuthError,
      signIn,
      signOut,
    }),
    [user, authReady, authBusy, authError, clearAuthError, signIn, signOut],
  );

  return <FirebaseContext.Provider value={value}>{children}</FirebaseContext.Provider>;
}

export function useFirebase(): FirebaseContextValue {
  const ctx = useContext(FirebaseContext);
  if (!ctx) {
    throw new Error('useFirebase debe usarse dentro de FirebaseProvider');
  }
  return ctx;
}
