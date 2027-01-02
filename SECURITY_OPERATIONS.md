# Security operations

How to keep PeakStream safe. Written for the owner; no programming needed.

## Protect your accounts

Whoever gets into these can replace the whole site. They are its admin accounts.

- Turn on two-factor sign-in for GitHub, Vercel, and the email address behind both.
- Use a different password for each, kept in a password manager.
- Every few months, look at who and which apps have access: GitHub **Settings → Applications**, Vercel **Team Settings → Members** and **Integrations**. Remove what you do not use.

## Every month

1. In GitHub, open the project's **Security** tab. Turn on **Dependabot alerts** and **Secret scanning** once, then look at what they report.
2. In Vercel, look at **Usage** and **Observability**. A sudden jump usually means a bot.
3. Update packages on a preview, run the checks below, try the site, then publish.

```bash
bun update
bun audit
bun run lint
bun run test
```

Leave big version jumps, such as 8 to 9, for a separate day.

## Changing a key

Do this at once when a key may have leaked, and when someone with access leaves.

1. Make a new key at the service.
2. Put it into Vercel under **Settings → Environment Variables**, and publish again.
3. Check that the site works.
4. Delete the old key at the service.

Changing `PROXY_SIGNING_SECRET` ends all running streams of the scraper. Never paste a key into chat, an issue, or the code. The project is public, and deleting a key from the code does not remove it from the history.

## When something is wrong

1. **Stop it.** In Vercel, open **Deployments** and use **Instant Rollback**. The free plan can only go back to the version before the current one. Under attack, turn on **Firewall → Attack Challenge Mode**.
2. **Lock the doors.** Change the passwords of GitHub, Vercel and email, sign out other sessions, and replace the keys.
3. **Look.** Write down what happened and when. Vercel keeps logs on the free plan for about an hour, so save them first.
4. **Repair** on a preview, test, publish.
5. **Tell visitors** if something harmful was shown to them.

## Backups

- The code is its own backup: GitHub has every version.
- There is no server data to back up. Each visitor's Watchlist lives in their browser, and they can save it under **Settings → Data management**.
- A backup file shows what someone watched. Treat it as private.

## Watching the site

Nothing raises an alarm today. Two free steps help most:

- A free uptime checker that opens the home page every few minutes and sends an email.
- Vercel's notifications for failed deployments and usage.

## Before adding accounts, uploads, comments or payments

Stop and plan a security review first. They bring passwords, private data and abuse, which the site does not have to handle today.
