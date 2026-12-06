/** Paths this project must never call, whatever registers them: ordering, payment, slots, account writes. */
export const DENY_PATTERNS: readonly RegExp[] = [
  /checkout/i,
  /payment/i,
  /reservation/i,
  /\bslots?\b/i,
  /\/osar\//i,
  /subscriptionservice/i,
  /\/orders?\//i,
  /ciam\./i,
  /\/j4u\/(?!api\/offers\/clip$)/i,
];

/** Paths that may only be read, never written: the account's preferred store, and the cart's store and service type. */
export const READ_ONLY_PATTERNS: readonly RegExp[] = [/\/ucaservice\//i, /\/cart\/preferences/i];
