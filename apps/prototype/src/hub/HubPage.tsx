import { useEffect, useRef, useState, type ReactNode } from 'react';
import { backend, useBackendVersion } from '../app/backend';
import { usePrototype, type AdminSection } from '../app/prefs';
import { HUB_PAGES, type HubPageKey } from './pages';
import { hubState } from './state';

const PATHS: Record<HubPageKey, string> = {
  followups: '/followups',
  contributors: '/contributors',
  stories: '/stories',
  documentRequests: '/document-requests',
  partners: '/partners',
  showcase: '/showcase',
  oversight: '/oversight',
  messages: '/messages',
};
const SECTION_BY_PATH: Record<string, AdminSection> = {
  ...Object.fromEntries(Object.entries(PATHS).map(([key, path]) => [path, key as AdminSection])),
  '/': 'overview',
  '/cases': 'cases',
  '/verification': 'verification',
  '/finance': 'finance',
  '/people': 'crm',
  '/audit': 'audit',
};

/** Partner logos are served by the hub at /partner-logos/{id}; here they come from the demo backend. */
function useLocalImages(container: HTMLElement | null) {
  useEffect(() => {
    if (!container) return;
    const urls = new Map<string, string>();
    const swap = () => {
      for (const image of container.querySelectorAll<HTMLImageElement>('img[src^="/partner-logos/"]')) {
        const id = decodeURIComponent(image.getAttribute('src')!.slice('/partner-logos/'.length).split('?')[0]!);
        let url = urls.get(image.getAttribute('src')!);
        if (!url) {
          const logo = backend.partnerLogo(id);
          if (!logo) continue;
          url = URL.createObjectURL(new Blob([logo.bytes as BlobPart], { type: logo.type }));
          urls.set(image.getAttribute('src')!, url);
        }
        image.src = url;
      }
    };
    swap();
    const observer = new MutationObserver(swap);
    observer.observe(container, { subtree: true, childList: true, attributes: true, attributeFilter: ['src'] });
    return () => {
      observer.disconnect();
      for (const url of urls.values()) URL.revokeObjectURL(url);
    };
  }, [container]);
}

/**
 * Renders one of apps/admin's async server pages in the browser: the page runs against the demo
 * backend as the chosen persona, and runs again whenever the data changes or one of its forms saves.
 */
export function HubPage({ page, query }: { page: HubPageKey; query?: Record<string, string> }) {
  const { persona, locale, goAdmin } = usePrototype();
  const version = useBackendVersion();
  const [refreshes, setRefreshes] = useState(0);
  const [content, setContent] = useState<ReactNode>(null);
  const [failed, setFailed] = useState(false);
  const [container, setContainer] = useState<HTMLDivElement | null>(null);
  const goRef = useRef(goAdmin);
  goRef.current = goAdmin;
  useLocalImages(container);

  hubState.persona = persona;
  hubState.locale = locale;
  hubState.path = PATHS[page];
  hubState.refresh = () => setRefreshes((count) => count + 1);
  hubState.go = (href: string) => {
    const url = new URL(href, 'https://hub.local');
    const section = SECTION_BY_PATH[url.pathname];
    if (!section) return;
    const params = Object.fromEntries(url.searchParams);
    if (section === 'cases') {
      const reference = params['q'];
      const found = reference ? backend.read.adminCases().find((item) => item.reference === reference) : undefined;
      goRef.current({ section, ...(found ? { caseId: found.id } : {}) });
      return;
    }
    goRef.current({ section, query: params });
  };

  const queryKey = JSON.stringify(query ?? {});
  useEffect(() => {
    let current = true;
    HUB_PAGES[page]()
      .then((module) => module.default({ searchParams: Promise.resolve(JSON.parse(queryKey) as Record<string, string>) }))
      .then((node) => {
        if (current) {
          setContent(node);
          setFailed(false);
        }
      })
      .catch((error: unknown) => {
        console.error(error);
        if (current) setFailed(true);
      });
    return () => {
      current = false;
    };
  }, [page, queryKey, version, refreshes, persona, locale]);

  return (
    <div className="hub-page" ref={setContainer}>
      {failed ? <p className="notice notice-warning">⚠︎</p> : content}
    </div>
  );
}
