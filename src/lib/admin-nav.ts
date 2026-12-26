/**
 * Admin sections live in the URL (`/admin?tab=gallery`), and so does the thing that is open in one
 * (`&open=<id>`). Back, refresh and bookmarks therefore work, and Back closes what is open.
 * pushState is picked up by Next's useSearchParams without a server round trip.
 */
export function adminHref(tab: string, open?: string): string {
  const params = new URLSearchParams();
  if (tab !== 'home') params.set('tab', tab);
  if (open) params.set('open', open);
  const qs = params.toString();
  return qs ? `/admin?${qs}` : '/admin';
}

export function goToAdmin(tab: string, open?: string): void {
  const here = new URLSearchParams(window.location.search);
  const sameTab = (here.get('tab') ?? 'home') === tab;
  if (open && sameTab && here.has('open')) {
    // Going from one open item to the next: keep a single Back step to the list. Pass on only our own flag:
    // a copy of the whole state carries Next's `__NA` marker, and Next then ignores the URL change.
    const { openedFromList } = window.history.state ?? {};
    window.history.replaceState({ openedFromList }, '', adminHref(tab, open));
    return;
  }
  // `openedFromList` tells closeInAdmin that the previous entry is this section's list.
  window.history.pushState({ openedFromList: Boolean(open) && sameTab }, '', adminHref(tab, open));
}

/** Back to the section's list, at the scroll position it had, without leaving a dead history entry. */
export function closeInAdmin(tab: string): void {
  if (window.history.state?.openedFromList) {
    window.history.back();
    return;
  }
  window.history.replaceState(null, '', adminHref(tab));
  window.scrollTo(0, 0);
}
