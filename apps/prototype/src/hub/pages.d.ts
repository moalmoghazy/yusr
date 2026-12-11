import type { ReactNode } from 'react';

export type HubPageKey = 'followups' | 'contributors' | 'stories' | 'documentRequests' | 'partners' | 'showcase' | 'oversight' | 'messages';
type HubPageModule = { default: (props: { searchParams: Promise<Record<string, string>> }) => Promise<ReactNode> };
export const HUB_PAGES: Record<HubPageKey, () => Promise<HubPageModule>>;
