import i18n from '@/i18n';
import { CodedError } from './codedError';

interface ApolloLikeError {
  message?: string;
  graphQLErrors?: { message: string; extensions?: { code?: unknown } }[];
  networkError?: unknown;
}

interface AxiosLikeError {
  isAxiosError?: boolean;
  message?: string;
  code?: string;
  request?: unknown;
  response?: {
    status?: number;
    data?: { message?: string; detail?: unknown; code?: unknown };
  };
}

const NOT_FOUND_RE = /\bwith id\b.*\bnot found\b|^conversation not found$/i;
const SESSION_RE =
  /no valid refresh token|refresh token missing|token expired|invalid token|not authenticated/i;
const MAGIC_LINK_EXPIRED_RE = /magic link has expired/i;
const MAGIC_LINK_INVALID_RE = /invalid magic link token|invalid token purpose/i;
// The backend's messages, old and current (it no longer passes Google's own
// error text through)
const GOOGLE_AUTH_RE =
  /invalid google oauth token|failed to refresh google token|no pudimos iniciar sesi[oó]n con google|vuelve a conectar google calendar/i;
const GOOGLE_CALENDAR_RE =
  /failed to (retrieve|create|patch|delete) google calendar event/i;
const AI_UNAVAILABLE_RE =
  /focusly-ai service returned code|failed to delegate .* to focusly-ai|lumina no est[aá] disponible/i;
const EMAIL_NOT_SENT_RE = /no pudimos enviar el correo/i;
const EMPTY_MESSAGES_RE = /messages array cannot be empty/i;

// The backend's error codes (focusly-workflows app/errors.py) and the
// message each one shows
const CODE_MESSAGES: Record<string, string> = {
  not_found: 'errors.notFound',
  unauthenticated: 'errors.sessionExpired',
  forbidden: 'errors.forbidden',
  invalid_input: 'errors.invalidInput',
  magic_link_expired: 'errors.magicLinkExpired',
  magic_link_invalid: 'errors.magicLinkInvalid',
  google_auth: 'errors.googleAuthFailed',
  email_not_sent: 'errors.emailNotSent',
  ai_unavailable: 'errors.aiUnavailable',
  empty_message: 'errors.emptyMessage',
  canvas_too_large: 'errors.canvasTooLarge',
  file_too_large: 'errors.fileTooLarge',
  file_type_not_allowed: 'errors.fileTypeNotAllowed',
  payments_not_configured: 'errors.paymentsNotConfigured',
  payment_failed: 'errors.paymentFailed',
  promo_invalid: 'errors.promoInvalid',
  promo_not_applicable: 'errors.promoNotApplicable',
  already_pro: 'errors.alreadyPro',
  no_billing_data: 'errors.noBillingData',
  no_subscription: 'errors.noSubscription',
  // Too many requests in a short time (GraphQL, AI): wait a moment
  rate_limited: 'errors.rateLimited',
  // A failure inside a Lumina reply (the stream's [[LUMINA_ERROR:...]])
  too_many_requests: 'errors.stream.too_many_requests',
  overloaded: 'errors.stream.overloaded',
  temporary: 'errors.stream.temporary',
  incomplete: 'errors.stream.incomplete',
  not_configured: 'errors.stream.not_configured',
  unavailable: 'errors.stream.unavailable',
};

/** The backend's error code, wherever this kind of error keeps it. */
export const getErrorCode = (error: unknown): string | undefined => {
  if (error instanceof CodedError) return error.code;
  const apolloCode = (error as ApolloLikeError)?.graphQLErrors?.[0]?.extensions
    ?.code;
  if (typeof apolloCode === 'string') return apolloCode;
  // An answer that isn't a 2xx (a 429) reaches Apollo as a network error,
  // with the body's errors in its result
  const networkCode = (
    (error as ApolloLikeError)?.networkError as
      | { result?: { errors?: { extensions?: { code?: unknown } }[] } }
      | undefined
  )?.result?.errors?.[0]?.extensions?.code;
  if (typeof networkCode === 'string') return networkCode;
  const data = (error as AxiosLikeError)?.response?.data;
  if (typeof data?.code === 'string') return data.code;
  const detailCode = (data?.detail as { code?: unknown } | undefined)?.code;
  return typeof detailCode === 'string' ? detailCode : undefined;
};

const getStatus = (error: unknown): number | undefined =>
  error instanceof CodedError
    ? error.status
    : (error as AxiosLikeError)?.response?.status;

const isNetworkFailure = (error: unknown): boolean => {
  if (error instanceof TypeError && /fetch/i.test(error.message)) return true;

  const apolloError = error as ApolloLikeError;
  if (apolloError?.networkError && !apolloError.graphQLErrors?.length) {
    return true;
  }

  const axiosError = error as AxiosLikeError;
  if (axiosError?.isAxiosError && axiosError.request && !axiosError.response) {
    return true;
  }

  return false;
};

const isTimeout = (error: unknown): boolean => {
  const axiosError = error as AxiosLikeError;
  return (
    axiosError?.code === 'ECONNABORTED' ||
    /timeout/i.test(axiosError?.message || '')
  );
};

const extractRawMessage = (error: unknown): string => {
  const apolloError = error as ApolloLikeError;
  if (apolloError?.graphQLErrors?.length) {
    return apolloError.graphQLErrors[0].message;
  }

  const axiosError = error as AxiosLikeError;
  if (axiosError?.response?.data) {
    const { detail, message } = axiosError.response.data;
    return (typeof detail === 'string' ? detail : '') || message || '';
  }

  return (error as { message?: string })?.message || '';
};

/**
 * Turns a raw error (Apollo, Axios, or plain Error) into a translated,
 * user-facing message — never the backend's literal message or a browser
 * network error like "Failed to fetch". `fallback` (if given) is used for
 * errors that don't match a known pattern, ahead of the fully generic message.
 */
export const getFriendlyErrorMessage = (
  error: unknown,
  fallback?: string,
): string => {
  if (isTimeout(error)) return i18n.t('errors.timeout');
  // Before the network check: Apollo reports a 429 as a network error
  if (getErrorCode(error) === 'rate_limited') {
    return i18n.t('errors.rateLimited');
  }
  if (isNetworkFailure(error)) return i18n.t('errors.network');
  // The sign-in endpoints' request limit
  if ((error as AxiosLikeError)?.response?.status === 429) {
    return i18n.t('errors.tooManyAttempts');
  }

  // The code first: it says exactly what happened, in any language
  const code = getErrorCode(error);
  if (code === 'internal') return fallback || i18n.t('errors.generic');
  if (code && CODE_MESSAGES[code]) return i18n.t(CODE_MESSAGES[code]);

  // Older answers without a code: recognized by their text
  const raw = extractRawMessage(error);

  if (NOT_FOUND_RE.test(raw)) return i18n.t('errors.notFound');
  if (SESSION_RE.test(raw)) return i18n.t('errors.sessionExpired');
  if (MAGIC_LINK_EXPIRED_RE.test(raw)) return i18n.t('errors.magicLinkExpired');
  if (MAGIC_LINK_INVALID_RE.test(raw)) return i18n.t('errors.magicLinkInvalid');
  if (EMAIL_NOT_SENT_RE.test(raw)) return i18n.t('errors.emailNotSent');
  if (GOOGLE_AUTH_RE.test(raw)) return i18n.t('errors.googleAuthFailed');
  if (GOOGLE_CALENDAR_RE.test(raw)) return i18n.t('errors.googleCalendarSync');
  if (AI_UNAVAILABLE_RE.test(raw)) return i18n.t('errors.aiUnavailable');
  if (EMPTY_MESSAGES_RE.test(raw)) return i18n.t('errors.emptyMessage');

  const status = getStatus(error);
  if (status === 401) return i18n.t('errors.sessionExpired');
  if (status === 403) return i18n.t('errors.forbidden');
  if (status === 404) return i18n.t('errors.notFound');

  return fallback || i18n.t('errors.generic');
};
