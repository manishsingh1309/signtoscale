/**
 * Optional first-party event interface.
 * Disabled by default (when no endpoint is configured in data-analytics-endpoint).
 * Never sends free text, emails, names, handles, or submitted URLs.
 */

export type AnalyticsEventName =
  | 'review_cta_click'
  | 'example_path_select'
  | 'case_expand'
  | 'review_start'
  | 'review_saved'
  | 'calendar_open';

type AllowedPayload = {
  review_cta_click: { placement: 'header' | 'hero' | 'closing' | 'other' };
  example_path_select: { path: 'one-to-one' | 'paid-programme' };
  case_expand: { state: 'open' | 'closed' };
  review_start: Record<string, never>;
  review_saved: { duplicate: false };
  calendar_open: Record<string, never>;
};

let cachedEndpoint: string | null = null;

function getEndpoint(): string {
  if (cachedEndpoint !== null) return cachedEndpoint;
  const el = document.querySelector<HTMLElement>('[data-analytics-endpoint]');
  const endpoint = el?.dataset.analyticsEndpoint?.trim() ?? '';
  if (
    endpoint &&
    ((endpoint.startsWith('/') && !endpoint.startsWith('//')) ||
      endpoint.startsWith('https://'))
  ) {
    cachedEndpoint = endpoint;
  } else {
    cachedEndpoint = '';
  }
  return cachedEndpoint;
}

export function trackEvent<E extends AnalyticsEventName>(
  name: E,
  props: AllowedPayload[E],
): void {
  const endpoint = getEndpoint();
  if (!endpoint) return;

  try {
    const body = JSON.stringify({
      event: name,
      props,
      ts: new Date().toISOString(),
    });
    if (typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([body], { type: 'application/json' });
      navigator.sendBeacon(endpoint, blob);
    } else {
      void fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        keepalive: true,
        credentials: 'omit',
      });
    }
  } catch {
    // Analytics must never interrupt the user flow.
  }
}
