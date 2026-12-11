// The control hub's own pages from apps/admin, bundled as they are. `@/…`, next/* and server-only resolve
// to ./shims in scripts/build.mjs. Plain JS so the prototype's typecheck stays out of apps/admin.
export const HUB_PAGES = {
  followups: () => import('@/app/(hub)/followups/page'),
  contributors: () => import('@/app/(hub)/contributors/page'),
  stories: () => import('@/app/(hub)/stories/page'),
  documentRequests: () => import('@/app/(hub)/document-requests/page'),
  partners: () => import('@/app/(hub)/partners/page'),
  showcase: () => import('@/app/(hub)/showcase/page'),
  oversight: () => import('@/app/(hub)/oversight/page'),
  messages: () => import('@/app/(hub)/messages/page'),
};
