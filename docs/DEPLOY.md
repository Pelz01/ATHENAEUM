# Where the site is hosted

The site is at **https://athenaeum.pelz.fyi**, on Vercel, in the project `athenaeumx`. The project is connected to this GitHub repository, so every push to `main` updates the site. GitHub Pages is not used.

Hosting settings are in `vercel.json`. There's no database, and there are no secret keys.

To undo a bad update, open the project in Vercel, go to **Deployments**, pick an earlier one and choose the option to roll back to it.

## Counting visitors

The live site counts visits with Vercel Web Analytics. Switch it on once: open the project in Vercel, go to **Analytics** and choose **Enable**. It starts working at the next update of the site after that. The numbers are on the same page.

- Opening the site counts as one page view. Moving between lessons doesn't add any.
- The same person is counted again the next day. Reading offline, or with an ad blocker, may not be counted.
- If the address of the site changes, change it in `src/lib/count.ts` too.

## Moving to another host

The site is plain files, so any static host works. Use these settings:

| Setting | Value |
| --- | --- |
| Framework preset | Vite (or None) |
| Build command | `npm run build` |
| Output folder | `dist` |
| Node version | 22 or newer |
| Environment variables | none |

`public/_headers` holds the same cache rules as `vercel.json`, for hosts such as Cloudflare Pages and Netlify.

## Three things to know

- **Use HTTPS.** Browsers only allow offline use on a secure address. The hosts above set it up automatically.
- **Always read at the same address.** Your progress is stored per address. Lessons finished at `localhost` or on the `vercel.app` address don't show on the subdomain. To move them, download a backup in Settings and restore it at the new address.
- **Anyone with the link can open the site, but they can't see your work.** They get their own empty copy. The page asks search engines not to list it.
