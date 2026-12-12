export function readVerifiedEmail(profile: unknown): string | null {
  if (typeof profile !== "object" || !profile) return null;
  if (!("email_verified" in profile) || profile.email_verified !== true) return null;
  if (!("email" in profile) || typeof profile.email !== "string") return null;

  return normalizeEmail(profile.email);
}

export function normalizeEmail(value: string): string | null {
  const email = value.trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+$/.test(email) ? email : null;
}

export type EmailVerificationUpdate =
  | { readonly kind: "revoke" }
  | { readonly kind: "verify-existing" }
  | { readonly kind: "set-initial"; readonly email: string };

export function decideEmailVerificationUpdate(
  currentEmail: string | null,
  isEmailVerified: boolean,
  providerEmail: string | null,
): EmailVerificationUpdate | null {
  const normalizedCurrent = currentEmail ? normalizeEmail(currentEmail) : null;
  const normalizedProvider = providerEmail ? normalizeEmail(providerEmail) : null;

  if (!normalizedProvider) return isEmailVerified ? { kind: "revoke" } : null;
  if (!normalizedCurrent) return { kind: "set-initial", email: normalizedProvider };
  if (normalizedCurrent !== normalizedProvider) {
    return isEmailVerified ? { kind: "revoke" } : null;
  }
  return isEmailVerified ? null : { kind: "verify-existing" };
}
