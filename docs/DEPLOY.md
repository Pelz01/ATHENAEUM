# Connecting your subdomain

The site is plain files. Any static host works, and no database or secret keys are needed. GitHub Pages is not used.

Whatever host you choose, connect it to this repository and enter:

| Setting | Value |
| --- | --- |
| Framework preset | Vite (or None) |
| Build command | `npm run build` |
| Output folder | `dist` |
| Node version | 22 or newer |
| Environment variables | none |

## Example: Cloudflare Pages

1. In the Cloudflare dashboard, create a Pages project and connect it to this GitHub repository.
2. Enter the settings above and deploy. You'll get a temporary `pages.dev` address. Open it and check that it works.
3. In the project, open **Custom domains** and add your subdomain, for example `learn.yourdomain.com`.
4. If your domain's DNS is on Cloudflare, the record is added for you. If it's elsewhere, add a `CNAME` record there: name `learn`, target the `pages.dev` address.

Vercel and Netlify work the same way: import the repository, deploy, then add the subdomain under **Domains** and create the DNS record they show you.

After that, every push to `main` updates the site.

## Three things to know

- **Use HTTPS.** Browsers only allow the microphone and offline use on a secure address. The hosts above set it up automatically.
- **Choose the final address before you start studying.** Your work is stored per address. Answers written at `localhost` or on the temporary address don't appear on the subdomain. If you've already begun, download a backup in Settings and restore it at the new address.
- **Anyone with the link can open the site, but they can't see your work.** They get their own empty copy. The page asks search engines not to list it.
