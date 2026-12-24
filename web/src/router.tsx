import {
  createContext, useCallback, useContext, useEffect, useMemo, useState, type AnchorHTMLAttributes, type MouseEvent, type ReactNode,
} from 'react';

/** A published mockup cannot change its address, so there the place is only kept in memory. */
const inMemory = import.meta.env.MODE === 'mockup';
const current = () => (inMemory ? '/' : window.location.pathname + window.location.search);

type Router = { path: string; query: URLSearchParams; navigate: (to: string) => void };
const Context = createContext<Router | null>(null);

export function RouterProvider({ children }: { children: ReactNode }) {
  const [place, setPlace] = useState(current);

  useEffect(() => {
    if (inMemory) return;
    const onBack = () => setPlace(current());
    window.addEventListener('popstate', onBack);
    return () => window.removeEventListener('popstate', onBack);
  }, []);

  const navigate = useCallback((to: string) => {
    if (!inMemory) window.history.pushState(null, '', to);
    setPlace(to);
    window.scrollTo(0, 0);
  }, []);

  const value = useMemo(() => {
    const [path, search] = place.split('?');
    return { path, query: new URLSearchParams(search), navigate };
  }, [place, navigate]);
  return <Context value={value}>{children}</Context>;
}

export function useRouter(): Router {
  const router = useContext(Context);
  if (!router) throw new Error('useRouter needs RouterProvider');
  return router;
}

/** A plain link that changes the page without reloading it. Cmd or Ctrl still opens a new tab. */
export function Link({ href, onClick, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  const { navigate } = useRouter();
  const go = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigate(href);
  };
  return <a href={href} onClick={go} {...rest} />;
}
