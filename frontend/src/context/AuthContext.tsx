import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onIdTokenChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { auth } from '../lib/firebase';
export interface AuthUser { id: string; name: string; email: string; role: string; createdAt: string }
interface AuthContextValue {
  user: AuthUser | null; token: string | null; loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string, role?: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  logout: () => void;
}
const AuthContext = createContext<AuthContextValue | null>(null);
function requireAuth() { if (!auth) throw new Error('Sign-in is not configured. Contact the project operator.'); return auth; }
function readableError(error: unknown): never {
  const code = (error as {code?: string})?.code;
  if (!code && error instanceof Error) {
    throw error;
  }
  const messages: Record<string,string> = {
    'auth/invalid-credential': 'Email or password is incorrect. If you already registered, try "Forgot password?" below.',
    'auth/wrong-password': 'Email or password is incorrect.',
    'auth/user-not-found': 'No account found for this email. Switch to "Create an account" below.',
    'auth/invalid-email': 'Enter a valid email address.',
    'auth/email-already-in-use': 'An account already exists for this email. Sign in or use "Forgot password?".',
    'auth/weak-password': 'Use a password with at least 8 characters.',
    'auth/too-many-requests': 'Too many attempts. Please wait a minute and try again.',
    'auth/network-request-failed': 'Unable to reach sign-in. Check your connection.',
    'auth/operation-not-allowed': 'Email sign-in is not yet enabled by the project operator.',
    'auth/user-disabled': 'This account has been disabled by the project operator.',
  };
  throw new Error(messages[code || ''] || `Sign-in failed (${code || 'unknown error'}). Check your details and try again.`);
}
export const AuthProvider: React.FC<{children: React.ReactNode}> = ({children}) => {
  const [user,setUser] = useState<AuthUser|null>(null);
  const [token,setToken] = useState<string|null>(null);
  const [loading,setLoading] = useState(Boolean(auth));
  useEffect(() => {
    if (!auth) return;
    let active = true;
    const unsubscribe = onIdTokenChanged(auth, async current => {
      try {
        const idToken = current ? await current.getIdToken() : null;
        if (!active) return;
        setToken(idToken);
        setUser(current ? {id:current.uid,name:current.displayName || 'Researcher',email:current.email || '',role:'Researcher',createdAt:current.metadata.creationTime || ''} : null);
      } finally { if (active) setLoading(false); }
    }, () => {setUser(null);setToken(null);setLoading(false);});
    return () => {active=false;unsubscribe();};
  }, []);
  const login = async (email:string,password:string) => {
    try {await signInWithEmailAndPassword(requireAuth(),email.trim(),password);} catch(e) {readableError(e);}
  };
  const register = async (name:string,email:string,password:string) => {
    if (password.length < 8) throw new Error('Use a password with at least 8 characters.');
    try {
      const result=await createUserWithEmailAndPassword(requireAuth(),email.trim(),password);
      await updateProfile(result.user,{displayName:name.trim()});
      setUser({id:result.user.uid,name:name.trim(),email:result.user.email || '',role:'Researcher',createdAt:result.user.metadata.creationTime || ''});
    } catch(e) {readableError(e);}
  };
  const resetPassword = async (email: string) => {
    const trimmed = email.trim();
    if (!trimmed) throw new Error('Enter your email address first to receive a password reset link.');
    try {
      await sendPasswordResetEmail(requireAuth(), trimmed);
    } catch (e) {
      readableError(e);
    }
  };
  const logout = () => { void signOut(requireAuth()).catch(() => {setUser(null);setToken(null);}); };
  return <AuthContext.Provider value={{user,token,loading,login,register,resetPassword,logout}}>{children}</AuthContext.Provider>;
};
export function useAuth() {const ctx=useContext(AuthContext);if(!ctx)throw new Error('Missing AuthProvider');return ctx;}
