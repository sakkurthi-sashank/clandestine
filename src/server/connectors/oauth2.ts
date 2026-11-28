import {
  refreshAccessToken,
  validateAuthorizationCode,
} from "better-auth/oauth2";

import type { OAuthConnector } from "./types";

export function oauth2Tokens({
  clientId,
  clientSecret,
  tokenEndpoint,
  pkce,
}: {
  clientId: string;
  clientSecret: string;
  tokenEndpoint: string;
  pkce: boolean;
}): Pick<OAuthConnector, "exchangeCode" | "refreshTokens"> {
  const options = { clientId, clientSecret };

  return {
    exchangeCode: ({ code, codeVerifier, redirectURI }) =>
      validateAuthorizationCode({
        code,
        codeVerifier: pkce ? codeVerifier : undefined,
        redirectURI,
        options,
        tokenEndpoint,
      }),
    refreshTokens: async (refreshToken) =>
      refreshToken
        ? refreshAccessToken({ refreshToken, options, tokenEndpoint })
        : {},
  };
}
