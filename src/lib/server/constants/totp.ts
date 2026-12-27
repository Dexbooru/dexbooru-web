export const TOTP_ISSUER_NAME = 'Dexbooru';
export const TOTP_CODE_EXPIRY_TIME_SECONDS = 30;
export const TOTP_ALGORITHM = 'SHA1';
export const TOTP_QR_CODE_WIDTH = 256;
export const TOTP_KEY_PREFIX = 'totp-challenge:';

// Length in bytes of a freshly generated per-user TOTP secret (160-bit, per RFC 4226).
export const TOTP_SECRET_BYTE_LENGTH = 20;
// Prefix tagging the at-rest encryption scheme for stored secrets, so it can be rotated later.
export const TOTP_SECRET_ENCRYPTION_VERSION = 'v1';
