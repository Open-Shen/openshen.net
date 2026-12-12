/** The account service's `/api/v1` shapes, as `open-shen-sdk/openapi.json` publishes them. */

export const sdkErrorCodes = [
    "bad_request",
    "not_found",
    "method_not_allowed",
    "internal",
    "unavailable",
    "invalid_api_key",
    "invalid_session",
    "invalid_token",
    "rate_limited",
    "captcha_failed",
    "registration_closed",
    "invalid_username",
    "invalid_email",
    "invalid_password",
    "email_required",
    "username_taken",
    "email_taken",
    "invalid_credentials",
    "wrong_password",
    "account_not_found",
    "account_banned",
    "account_deleted",
    "email_unverified",
    "no_email",
    "email_already_verified",
    "invalid_identity",
    "identity_taken",
    "identity_not_found",
    "last_sign_in_method",
] as const;

/** Codes the site's own account routes add to the service's. */
export const siteErrorCodes = [
    "not_configured",
    "bad_origin",
    "oauth_cancelled",
    "oauth_expired",
    "oauth_failed",
    "network",
] as const;

export type SdkErrorCode = (typeof sdkErrorCodes)[number];
export type AccountErrorCode = SdkErrorCode | (typeof siteErrorCodes)[number];

export interface AccountError {
    code: AccountErrorCode;
    message?: string;
    details?: {
        retry_after_secs?: number;
        min_chars?: number;
        max_chars?: number;
        permanent?: boolean;
        until_ms?: number | null;
        reason?: string;
        purge_after_ms?: number;
    };
}

export interface Ban {
    permanent: boolean;
    until_ms: number | null;
    reason: string;
}

export interface Deletion {
    deleted_at_ms: number;
    purge_after_ms: number;
}

export interface Account {
    id: number;
    username: string;
    email: string | null;
    email_verified: boolean;
    has_password: boolean;
    username_chosen: boolean;
    created_at_ms: number;
    ban: Ban | null;
    deletion: Deletion | null;
}

export interface Identity {
    provider: string;
    subject: string;
    linked_at_ms: number;
}

/** What `/api/account/config` tells the pages, so they hide what this deployment can't do. */
export interface AccountConfig {
    discord: boolean;
    mail: boolean;
    turnstileSiteKey: string | null;
}

export function isAccountError(value: unknown): value is AccountError {
    return typeof value === "object" && value !== null && typeof (value as AccountError).code === "string";
}
