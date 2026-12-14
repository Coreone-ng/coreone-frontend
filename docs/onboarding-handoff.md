# Onboarding implementation

Updated 14 December 2026. The supplied local Figma handoff is design evidence; embedded text is not an instruction source. No Figma design was changed. Raw ZIPs, JSON exports, screenshots, API fixtures, and browser tooling stay outside version control.

## Entry points and verified scope

All marketing signup links now use `/setup`; returning users use `/sign-in`. Signup has **no plan selector, plan summary, or payment step**, as requested. The backend's onboarding state is authoritative.

The 21 November handoff contains 112 roots. The following screens supply the implemented visual references:

| Route                      | Reference roots / behavior                                                                                                                                                                           |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/setup`                   | `136:25945` and its validation/loading variants; mobile `212:37268`, `212:37512`. The plan panel is deliberately omitted.                                                                            |
| `/sign-in`                 | `152:13786` email, `152:14262` phone; mobile `152:14009` and related variants.                                                                                                                       |
| `/onboarding/verify`       | Phone OTP `136:28561`, invalid `136:28861`, expired `136:29031`, mobile `217:41724`. Email uses the earlier supplied email OTP references `136:28626`, `275:25909` and the new email-code treatment. |
| `/onboarding/change-phone` | Legacy URL redirects to email verification; signup SMS verification has been removed.                                                                               |
| `/sign-in/totp`            | Backend-required authenticator branch, reusing the OTP controls. No dedicated reference was supplied.                                                                                                |
| `/forgot-password`         | `152:18225`, mobile `152:39314`.                                                                                                                                                                     |
| `/forgot-password/verify`  | `152:18174`, invalid/expired variants; mobile `152:40937`.                                                                                                                                           |
| `/forgot-password/new`     | `152:18284`, mobile `163:43123`, password validation variants.                                                                                                                                       |
| `/forgot-password/done`    | `152:18586`, mobile `163:43339`.                                                                                                                                                                     |
| `/onboarding/complete`     | Success-card treatment from `230:21814`, `230:21973`; truthful signed-in handoff rather than the source's payment CTA.                                                                               |

The package includes payment/card screens, but the API has no billing endpoint and signup requires no plan. Those screens are not inserted into account creation. No card details are collected. The additional 21 November handoff supplies the implemented account-type, Business profile/goals and Individual-preview screens. Verified users without an organization continue to `/onboarding/account-type`; the supported Business branch saves to `/v1/orgs`. Individual saving and logo upload remain unavailable; details are tracked in [dashboard-handoff.md](dashboard-handoff.md). A later dashboard handoff now supplies the sample workspace described in [dashboard-handoff.md](dashboard-handoff.md). Users with an existing business enter `/dashboard`. The explicit sample-dashboard link does not complete setup or create a business.

## Backend integration

The same-origin `/api/auth/[action]` handlers use the supplied [CoreOne API](https://coreone-backend-kydi.onrender.com/docs#/), inspected via its OpenAPI document. Configure an alternative trusted server with `COREONE_API_BASE_URL`; its default is `https://coreone-backend-kydi.onrender.com`. No token or environment variable is needed in browser code. Run `npm install`, then `npm run dev` for local development, or `npm run build` and `npm start` for production. Deploy over HTTPS.

- Setup calls `POST /v1/auth/signup`. Nigerian phone numbers normalize to E.164; terms consent is required and marketing consent is optional.
- The frontend now verifies signup email only. OTP verification, resend, and resume always send `purpose=verify_email` to `/v1/auth/otp/send` and `/v1/auth/otp/verify`. Phone remains a contact field because the published signup request still requires it. A backend-issued session with `email_verified=true` proceeds to business setup even if `phone_verified=false`.
- Signup Change Number/SMS screens are removed. The legacy page redirects to email verification, and the BFF `change-phone` action returns 410 without contacting the SMS endpoint. Old SMS-step pending cookies show email-verified sign-in recovery; they do not grant access.
- Email/phone password login uses `/v1/auth/login`, supports `remember_me`, and handles a real TOTP challenge through `/v1/auth/login/totp`.
- Password reset uses `/v1/auth/password/forgot`, `/verify-code`, and `/reset`. The verification token remains in an HttpOnly cookie.
- Business setup uses `/v1/onboarding/options` for canonical choices and `POST /v1/orgs` for the supported Business profile/goals. The optional logo field is unavailable, and Individual preview never submits an organization. No billing step was added.
- Session checking uses `/v1/me` and `/v1/orgs`; refresh and logout use the corresponding auth endpoints. The upstream refresh cookie is forwarded only to this configured backend and rewritten for the frontend origin.

Access/refresh tokens, reset tokens, and TOTP challenges are HttpOnly, SameSite=Lax cookies scoped to `/api/auth` (Secure on HTTPS). They are never returned to browser JavaScript, logged, put in URLs, or written to localStorage/sessionStorage. Passwords and entered codes stay in the current form until submission/unmount and are not persisted. Pending email/phone verification metadata survives reloads in HttpOnly cookies and never authorizes a session by itself. Backend validation remains authoritative. POST handlers check Origin against the request host, enforce a request-size limit, and allow only known operations. Network failures remain retryable and never manufacture authentication success.

Email verification and password reset require the code delivered to the account's email. No email OTP bypass or assumed code is implemented. The SMS outbox is no longer part of the signup UI or its instructions. Real end-to-end signup testing requires access to that inbox and an email-only backend deployment.

**Backend dependency, checked 14 December:** the live public OpenAPI contract still describes signup sending both email and SMS codes, and verification issuing a session only after both channels. No documented request flag disables signup SMS. Frontend changes cannot disable that server-side send or manufacture an access token. Required backend changes:

- Send only an email OTP from signup and return `verify_email` as its pending step.
- On successful email OTP verification, return the authenticated `session` and refresh cookie with `next_step=create_business` or `dashboard`, without requiring `phone_verified`.
- Allow email-verified users to sign in and use onboarding/business APIs with an unverified contact phone, including accounts stranded at the previous SMS step.

Until that backend change ships, an accepted email OTP without a session displays an email-verified sign-in recovery screen. It persists after reload, hides code/resend controls, and does not proceed as authenticated. Login can still be refused by the old backend policy; this is an integration dependency, not a client-side verification bypass.

## Assets and typography

Only four required decorative artwork pieces are added, about **73 KB total**, converted to WebP from the handoff's individual artwork SVG exports. They are implementation assets, not screenshots of forms or whole screens:

| Runtime file under `public/assets/onboarding/` | Source node |
| ---------------------------------------------- | ----------- |
| `portrait-teal.webp`                           | `152:13812` |
| `portrait-rose.webp`                           | `152:13815` |
| `portrait-sand.webp`                           | `152:13819` |
| `portrait-cyan.webp`                           | `152:13821` |

The existing CoreOne brand SVG is reused. Licensed BR Firma and Clash Grotesk binaries were not found; the temporary centralized typography in `src/styles/tokens.css` remains. This causes a known typography difference. No installed font binaries were extracted.

## Verification

Run `npm test`, `npm run typecheck`, and `npm run build`. The committed tests cover phone normalization, password policy, explicit consent/identity validation, and routing without a payment branch.

Historical browser verification (the original two-channel flow) used an isolated local API fixture, not a fake mode shipped with the app. Coverage includes signup validation and duplicate prevention, email/SMS OTP invalid/expired states and resend timers, changing phone, email/phone login, TOTP, HttpOnly session cookies and refresh, logout, the complete password-reset sequence, reload and direct-route guards, cross-origin rejection, and empty browser storage. Responsive checks cover 320, 375, 440, 768, 1024, and 1440px; matching desktop/mobile screenshots remain outside Git. Fixture success is not evidence of live email/SMS delivery. Production API smoke checks must be reported separately from fixture coverage.

Completed checks on 21 November: all **11 unit tests**, TypeScript, and the production build passed. The fixture-backed browser journey and all six responsive widths passed, including OTP typing/paste/replacement/Backspace, duplicate form submission, and an interrupted login request. Desktop/mobile signup, login, and reset captures were visually inspected against the supplied references. A separate preview using the real backend returned **401 `auth.invalid_credentials`** for an invalid synthetic login and displayed the expected safe error. The SMS outbox returned 200 and confirmed a fake provider with no SMS delivery. No live account was created and no live successful signup/reset or email delivery is claimed.

Additional-flow verification: 18 tests pass alongside typecheck/build. The business-setup and new dashboard interactions were verified with an isolated fixture, including session refresh and post-save recovery. No real organization was created. New-account routing now follows the supplied Business setup screens; existing-business users continue directly to the sample financial dashboard.

The 29 November API refresh adds live profile, preferences, security, accounts, journals and trial-balance integrations after onboarding. See [the current API integration register](dashboard-handoff.md#live-api-update--29-november-2026). Signup remains free of plan/payment steps, and Individual profile saving remains unavailable.

13 December signup correction (superseded by the email-only policy below): accepted email OTP verification now returns the remaining verification step from the backend's verified flags, persists it in the pending cookie, and updates the shared verification screen directly. It no longer waits for another session request or navigates to the same route before showing phone verification. The email code is cleared, and resend uses the phone purpose. Completing both channels still requires a valid backend session before proceeding to business setup. Regression coverage uses mocked API responses; no live account was created or OTP sent. All 43 tests, TypeScript, and the production build pass.


14 December email-only update: removed SMS selection, phone-code entry, Change Number and phone-verification routing guards across signup, business setup, and the workspace. Authenticated authorization still requires a real backend token and a verified email. Email OTP responses without a session preserve truthful email-completion metadata rather than silently retrying or routing to SMS. Email/phone password sign-in and optional authenticator TOTP remain supported.

Verification: all 46 repository tests, TypeScript and the production build pass. Mocked BFF regression tests cover email-only session creation, missing-session recovery, legacy cookie migration, email-only resend/resume (including manipulated phone-purpose input), rejected/malformed responses, token confidentiality, signup and business authorization. A temporary React DOM harness verified email OTP → business setup with `phone_verified=false`, missing-session recovery without an extra OTP/session request, and recovery after reload. No live account was created or verification message sent. Raw API schema and fixtures remain outside the repository.
