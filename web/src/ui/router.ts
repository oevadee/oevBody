import { usePathname, useRouter as useNextRouter, useSearchParams } from 'next/navigation';

/** Where the browser is, and how to go elsewhere. */
export function useRouter() {
  const { push } = useNextRouter();
  return { path: usePathname(), query: useSearchParams(), navigate: push };
}
