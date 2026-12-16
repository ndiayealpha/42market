/**
 * Set by the app's route handlers on a 401 whose backend session the API
 * refused (cookies already cleared): the browser then asks the customer to
 * sign in again (SessionProvider). Plain 401s — a visitor who never signed
 * in — don't carry it, so they never trigger a redirect.
 */
export const SESSION_EXPIRED_HEADER = "x-42m-session-expired";
