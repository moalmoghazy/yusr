import { hubState } from '../state';

export function useRouter() {
  return {
    push: (href: string) => hubState.go(href),
    replace: (href: string) => hubState.go(href),
    refresh: () => hubState.refresh(),
    back: () => {},
    prefetch: () => {},
  };
}
export const usePathname = (): string => hubState.path;
export const useSearchParams = () => new URLSearchParams();
export function redirect(href: string): never {
  hubState.go(href);
  throw new Error(`redirect ${href}`);
}
export function notFound(): never {
  throw new Error('not found');
}
