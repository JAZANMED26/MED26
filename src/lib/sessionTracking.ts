import { supabase } from './supabase';

const HEARTBEAT_MS = 30_000;

export function startUsageTracking(userId: string): () => void {
  if (!supabase || !userId) return () => undefined;
  const client = supabase;

  let sessionId: string | null = null;
  let stopped = false;
  let timer: number | null = null;

  const end = () => {
    if (!sessionId) return;
    const id = sessionId;
    sessionId = null;
    void Promise.resolve(client.rpc('end_user_session', { p_session: id })).catch(() => undefined);
  };
  const heartbeat = () => {
    if (sessionId) void Promise.resolve(client.rpc('heartbeat_user_session', { p_session: sessionId })).catch(() => undefined);
  };
  const start = async () => {
    const { data } = await client.rpc('start_user_session');
    if (!stopped && data) {
      sessionId = data as string;
      heartbeat();
    }
  };
  const onVisibility = () => {
    if (document.visibilityState === 'hidden') end();
    else if (!sessionId && !stopped) void start();
  };

  void start();
  timer = window.setInterval(heartbeat, HEARTBEAT_MS);
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('pagehide', end);

  return () => {
    stopped = true;
    if (timer !== null) window.clearInterval(timer);
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('pagehide', end);
    end();
  };
}
