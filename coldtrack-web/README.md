# ColdTrack Web

Copy `.env.example` to `.env.local` and provide `VITE_SUPABASE_URL`,
`VITE_SUPABASE_PUBLISHABLE_KEY` and `VITE_API_URL` before starting Vite.
`VITE_API_URL` is the API origin without `/api/v1`. Use only the public publishable
key in the browser; never provide a secret/service-role key. Restart Vite after
changing its environment variables.

Login uses Supabase Auth and then `GET /api/v1/me` to obtain the active profile
and role. Supabase stores and refreshes the session; protected routes wait for
session restoration after reload. Inactive/forbidden accounts are signed out
and shown a Vietnamese error. Logout signs out the current browser session.
Auth demo setters cannot override the server identity.
Driver sessions are signed out on the web, including after reload; drivers use
the mobile app. Pending accounts receive an administrator-approval notice.

Public registration uses Supabase Auth with `full_name` metadata. With a session,
the app loads `/me` and signs in; without a session, it returns to login with an
email-confirmation notice. The new signup migration must be applied manually
before trying registration. Phone is still shown on the form but is not saved
by this signup migration. Password recovery and B2–B4 data remain mock.

The signup trigger provisions profiles/access for Auth admin-created users too.
Migrations must be applied manually before using registration or account creation.
Validate the frontend with `npm run typecheck` and `npm run build`.

## Vite template notes

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend enabling type-aware lint rules by installing `oxlint-tsgolint` and editing `.oxlintrc.json`:

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "plugins": ["react", "typescript", "oxc"],
  "options": {
    "typeAware": true
  },
  "rules": {
    "react/rules-of-hooks": "error",
    "react/only-export-components": ["warn", { "allowConstantExport": true }]
  }
}
```

See the [Oxlint rules documentation](https://oxc.rs/docs/guide/usage/linter/rules) for the full list of rules and categories.
