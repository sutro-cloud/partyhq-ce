# Set up Google sign-in for the admin site

The admin site can sign hosts in with their Google account. It needs an OAuth client from Google Cloud: a client ID and a client secret. Setting one up takes about ten minutes and costs nothing. Google is optional: with `ADMIN_PASSWORD_AUTH` on (the default), hosts can also make an email-and-password account on the sign-in page.

The app asks Google only for `openid`, `email`, and `profile`. These are basic scopes, so Google does not review the app before strangers can use it.

## 1. Create a project

1. Open the [Google Cloud console](https://console.cloud.google.com/) and sign in.
2. In the project picker at the top, choose **New project**. Name it something like `PlayGiving` and create it.
3. Make sure the new project is selected in the project picker.

## 2. Set up the consent screen

This is what people see when Google asks "Sign in to PlayGiving?".

1. Open **Google Auth Platform** from the console's menu, or go to [console.cloud.google.com/auth/overview](https://console.cloud.google.com/auth/overview). Click **Get started**.
2. **App information:** an app name (`The Hunger Games`, say) and a support email that people can write to.
3. **Audience:** choose **External**. **Internal** works only for a Google Workspace organization, and only for people in it.
4. **Contact information:** your email, for notices from Google.
5. Agree to the policy and click **Create**.

While the app is in **Testing**, only the Google accounts listed as test users can sign in. For a homelab with a few hosts, that's enough:

- Open **Audience**, then under **Test users** click **Add users** and add each host's Gmail address.

For a public site, click **Publish app** on the same page to move it to **In production**. With only the basic scopes above, Google publishes it right away. The **Branding** page (logo, home page, privacy policy) is optional until you want Google's "verified" badge.

## 3. Create the OAuth client

1. Open **Clients** and click **Create client**.
2. **Application type:** **Web application**. Name it `PlayGiving admin`.
3. Leave **Authorized JavaScript origins** empty. Sign-in happens on the server, so the browser never calls Google with the client ID.
4. Under **Authorized redirect URIs**, click **Add URI** once for each place you run the admin site. The path is always `/api/auth/google/callback`.

	| Where | Redirect URI |
	| --- | --- |
	| `just dev` | `http://localhost:5174/api/auth/google/callback` |
	| `just admin` on your own computer | `http://localhost:3100/api/auth/google/callback` |
	| Homelab or a server with a domain | `https://admin.example.com/api/auth/google/callback` |

	Google accepts `http://` only for `localhost`. Every other address must be `https://` on a real domain, so a LAN address such as `http://192.168.1.20:3100` will not work. [docs/homelab.md](homelab.md) shows the ways around that.

5. Click **Create**. A dialog shows the **Client ID** and **Client secret**. Copy both now, or click **Download JSON**. Google shows a new client's secret only once. If you lose it, open the client, add a new secret, and delete the old one.

## 4. Give the app the keys

Put the keys and the rest of the admin settings in `.env`. That is the `.env` at the repository root for `just dev` and `just admin`, or `deploy/homelab/.env` for Docker.

```sh
GOOGLE_CLIENT_ID=1234567890-abc123.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=GOCSPX-...
# Who may sign in: exact emails, @yourdomain.com for a whole domain, or * for any Google account.
ADMIN_ALLOWED_EMAILS=you@gmail.com,cousin@gmail.com
# Only when the admin site has its own address (homelab, server). Leave blank for dev and localhost.
ADMIN_SERVICE_URL=https://admin.example.com
```

`.env` is in `.gitignore`. Never commit the secret.

Restart the admin service. Its startup lines print the redirect URI it sends to Google:

```
PlayGiving admin is running at https://admin.example.com
  Google sign-in: on. Redirect URI: https://admin.example.com/api/auth/google/callback
```

That address must match one of the client's **Authorized redirect URIs** character for character, including `http` or `https` and the port.

Two lists decide who gets in:

- Google's **test users**, while the app is in **Testing**.
- `ADMIN_ALLOWED_EMAILS`, always.

## 5. Try it

Open the admin site and click **Sign in with Google**. After you pick an account, you land on **Your rooms**.

To see the room `.env` already made (`ADMIN_ROOM`, `rc2026` unless you changed it) in your list, give it to your account after your first sign-in:

```sh
just assign-room rc2026 you@gmail.com
```

On Docker, run `docker compose exec admin ./node_modules/.bin/tsx src/assignRoom.ts rc2026 you@gmail.com` from `deploy/homelab/`.

## When it goes wrong

| What you see | Why | Fix |
| --- | --- | --- |
| Google says **Error 400: redirect_uri_mismatch** | The redirect URI the app sent is not in the client's list. | Copy the URI from the admin service's startup lines into **Authorized redirect URIs**. Changes can take a few minutes to apply. |
| Google says **Access blocked: app has not completed the Google verification process** or **access_denied** | The app is in **Testing** and this account is not a test user. | Add the account under **Audience → Test users**, or publish the app. |
| The admin site says the account **isn't on the guest list** | The email is not in `ADMIN_ALLOWED_EMAILS`, or Google says the email is not verified. | Add it (or its `@domain`) and restart the admin service. |
| The admin site says **Google sign-in is not set up** | `GOOGLE_CLIENT_ID` or `GOOGLE_CLIENT_SECRET` is empty. | Fill both in and restart. |
| **Google sign-in didn't finish** | The sign-in took longer than 10 minutes, the browser blocked cookies, or the secret is wrong. | Try again. If it keeps happening, check the admin service's log and the client secret. |
