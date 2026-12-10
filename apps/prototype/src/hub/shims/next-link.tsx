import type { AnchorHTMLAttributes, MouseEvent, ReactNode } from 'react';
import { hubState } from '../state';

type LinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> & { href: string; children?: ReactNode; prefetch?: boolean; scroll?: boolean };

/** next/link for the borrowed hub pages: a hub path moves the prototype's control hub instead of the browser. */
export default function Link({ href, children, onClick, prefetch: _prefetch, scroll: _scroll, ...rest }: LinkProps) {
  const internal = href.startsWith('/');
  const follow = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    if (!internal || event.defaultPrevented) return;
    event.preventDefault();
    hubState.go(href);
  };
  return (
    <a href={internal ? `#admin` : href} onClick={follow} {...rest}>
      {children}
    </a>
  );
}
