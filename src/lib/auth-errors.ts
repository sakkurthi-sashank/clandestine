type AuthErrorCopy = { title: string; description: string };

const sessionExpired: AuthErrorCopy = {
  title: "Sign-in session expired",
  description:
    "Your sign-in attempt timed out or was started in another browser. Please start again.",
};

const verificationFailed: AuthErrorCopy = {
  title: "Couldn't verify sign-in",
  description:
    "We couldn't confirm your sign-in with the provider. Please try again.",
};

const profileUnavailable: AuthErrorCopy = {
  title: "Couldn't load your profile",
  description:
    "The provider didn't return your account details. Try again or use another sign-in method.",
};

const emailMissing: AuthErrorCopy = {
  title: "Email address required",
  description:
    "Your account didn't share an email address with us. Allow email access or use another sign-in method.",
};

const signupDisabled: AuthErrorCopy = {
  title: "Sign-ups are closed",
  description:
    "New accounts can't be created right now. Sign in with an existing account instead.",
};

const serverError: AuthErrorCopy = {
  title: "Something went wrong",
  description:
    "We couldn't complete your sign-in due to a problem on our end. Please try again.",
};

const linkExpired: AuthErrorCopy = {
  title: "Link expired",
  description: "This link has expired. Request a new one to continue.",
};

const defaultAuthError: AuthErrorCopy = {
  title: "Authentication error",
  description: "Something went wrong while signing you in. Please try again.",
};

const authErrors: Record<string, AuthErrorCopy> = {
  access_denied: {
    title: "Sign-in cancelled",
    description:
      "You declined access, so we couldn't sign you in. You can try again at any time.",
  },
  state_mismatch: sessionExpired,
  state_not_found: sessionExpired,
  please_restart_the_process: sessionExpired,
  invalid_callback_request: sessionExpired,
  no_callback_url: sessionExpired,
  no_code: verificationFailed,
  invalid_code: verificationFailed,
  oauth_code_verification_failed: verificationFailed,
  issuer_missing: verificationFailed,
  issuer_mismatch: verificationFailed,
  unable_to_get_user_info: profileUnavailable,
  user_info_is_missing: profileUnavailable,
  name_is_missing: profileUnavailable,
  email_not_found: emailMissing,
  email_is_missing: emailMissing,
  oauth_provider_not_found: {
    title: "Sign-in method unavailable",
    description:
      "This sign-in method isn't available. Please choose another one.",
  },
  account_not_linked: {
    title: "Account already exists",
    description:
      "An account with this email already exists. Sign in with the method you used originally.",
  },
  unable_to_link_account: {
    title: "Couldn't link account",
    description:
      "We couldn't connect this account to your profile. Please try again.",
  },
  "email_doesn't_match": {
    title: "Email doesn't match",
    description:
      "The account you chose uses a different email address than your profile.",
  },
  account_already_linked_to_different_user: {
    title: "Account already linked",
    description: "This account is already connected to a different user.",
  },
  signup_disabled: signupDisabled,
  new_user_signup_disabled: signupDisabled,
  unable_to_create_user: serverError,
  failed_to_create_user: serverError,
  unable_to_create_session: serverError,
  failed_to_create_session: serverError,
  internal_server_error: serverError,
  invalid_token: {
    title: "Invalid link",
    description:
      "This link is invalid or has already been used. Request a new one to continue.",
  },
  expired_token: linkExpired,
  token_expired: linkExpired,
  attempts_exceeded: {
    title: "Link already used",
    description:
      "This sign-in link has already been used. Request a new one to continue.",
  },
  user_not_found: {
    title: "Account not found",
    description:
      "We couldn't find an account for this link. Try signing up instead.",
  },
  invalid_user: {
    title: "Wrong account",
    description:
      "This link belongs to a different account. Sign out and try again.",
  },
};

export function getAuthError({
  error,
  error_description,
  state,
}: {
  error?: string;
  error_description?: string;
  state?: string;
}) {
  const code = (error ?? state)?.toLowerCase();
  const copy = code ? authErrors[code] : undefined;

  return {
    code,
    title: copy?.title ?? defaultAuthError.title,
    description:
      copy?.description ?? error_description ?? defaultAuthError.description,
  };
}
