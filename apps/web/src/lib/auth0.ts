import { Auth0Client } from "@auth0/nextjs-auth0/server";

/**
 * Server-side Auth0 client. Reads AUTH0_DOMAIN, AUTH0_CLIENT_ID,
 * AUTH0_CLIENT_SECRET, AUTH0_SECRET and APP_BASE_URL from the environment.
 *
 * `audience` must match the MuscleBuilder API identifier in Auth0 so the
 * issued access token is accepted by the FastAPI backend. `offline_access`
 * lets the SDK silently refresh the access token server-side.
 */
export const auth0 = new Auth0Client({
  authorizationParameters: {
    audience: process.env.AUTH0_AUDIENCE,
    scope: "openid profile email offline_access",
  },
});
