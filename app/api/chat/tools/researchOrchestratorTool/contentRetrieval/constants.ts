/**
 * Number of URLs to batch into a single exa.getContents() call.
 * Exa's /contents endpoint can accept multiple URLs.
 * Let's choose a moderate number to balance call efficiency and error isolation.
 */
export const URLS_PER_EXA_CONTENTS_CALL = 10;

/**
 * Delay in milliseconds between sequential exa.getContents() calls.
 * To adhere to a rate limit of ~5 requests per second (1000ms / 5 = 200ms per request).
 * Adding a small buffer for safety.
 */
export const DELAY_BETWEEN_EXA_CONTENTS_CALLS_MS = 250; 