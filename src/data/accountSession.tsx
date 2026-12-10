import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import { getAccountSession, type AccountSession } from './accountAuth';

type AccountSessionContextValue = {
  session: AccountSession | null;
  failed: boolean;
  refresh: () => Promise<AccountSession>;
  setSession: Dispatch<SetStateAction<AccountSession | null>>;
};

const AccountSessionContext = createContext<AccountSessionContextValue | undefined>(undefined);

export function AccountSessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AccountSession | null>(null);
  const [failed, setFailed] = useState(false);
  const pending = useRef<Promise<AccountSession> | null>(null);
  const refresh = useCallback(() => {
    if (pending.current) return pending.current;
    setFailed(false);
    const request = getAccountSession()
      .then(current => {
        setSession(current);
        return current;
      })
      .catch(reason => {
        setFailed(true);
        throw reason;
      })
      .finally(() => {
        pending.current = null;
      });
    pending.current = request;
    return request;
  }, []);
  useEffect(() => {
    void refresh().catch(() => undefined);
  }, [refresh]);
  const value = useMemo(() => ({ session, failed, refresh, setSession }), [session, failed, refresh]);
  return <AccountSessionContext.Provider value={value}>{children}</AccountSessionContext.Provider>;
}

export function useAccountSession() {
  const context = useContext(AccountSessionContext);
  if (!context) throw new Error('useAccountSession must be used within AccountSessionProvider');
  return context;
}
