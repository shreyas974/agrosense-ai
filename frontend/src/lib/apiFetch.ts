import { auth } from './firebase';
export const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/,'');
export async function apiFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  const url = new URL(input, window.location.origin);
  const allowedOrigin = new URL(API_BASE || window.location.origin).origin;
  if (url.origin === allowedOrigin && auth?.currentUser) headers.set('Authorization',`Bearer ${await auth.currentUser.getIdToken()}`);
  return fetch(input,{...init,headers,signal:init.signal || AbortSignal.timeout(40000)});
}
