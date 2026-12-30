---
name: website
description: Change, check and publish Vimpala's website, https://vimpala.app, or fix it when it's down or out of date. Use when asked to edit, preview, publish or deploy the website, to record its videos, or when the Website workflow, the domain, its DNS records or its HTTPS certificate need attention.
---

# Vimpala's website

`website/` is served as it is by GitHub Pages at https://vimpala.app. There's no build step. Pushing a change in it to
`main` starts `.github/workflows/website.yml`, which publishes it in under a minute.

A new version of the app doesn't need a change here: `script.js` gets the latest release from GitHub, for the download
button and the version.

## Rules

- Ask before pushing to `main`, unless the user has just asked for it. Pushing publishes.
- Keep the credit for the photo and its license in the footer, and the credit for Vimium.
- Keep the text short. No badges for the facts about Vimium, and nothing about who signs the app.

## Steps

1. Edit, and open `website/index.html` in Safari. It works without a server.
2. Check it by day and by night, and from 320 × 568 (the first iPhone SE) to 1920 × 1080, with phones on their side too.
   Nothing may scroll sideways, and the animals mustn't cover text or buttons.
   If a test server is used, turn off its caching, or WebKit shows old styles.
3. If the extension's design changed, record the videos again. It takes about a minute, and needs Xcode and ffmpeg:

       scripts/videos/record.sh

4. Commit, and push to `main`.
5. Check that it was published, and look at the page:

       gh run list -w website.yml -L 1
       curl -sI https://vimpala.app/

To publish again without a change: `gh workflow run website.yml`.

## The domain

The domain is set in the repository's Pages settings. With a workflow, a `CNAME` file does nothing. The user manages the
DNS records at the registrar, Namecheap:

- `@`: A records for 185.199.108.153, 185.199.109.153, 185.199.110.153 and 185.199.111.153, and AAAA records for
  2606:50c0:8000::153, 2606:50c0:8001::153, 2606:50c0:8002::153 and 2606:50c0:8003::153.
- `www`: a CNAME record for `appxiomatic.github.io`, without the repository's name.

`.app` domains only open with HTTPS, so without a certificate the website doesn't open at all. GitHub makes the certificate
and renews it. To see its state, and what GitHub thinks of the DNS records:

    gh api repos/appxiomatic/vimpala/pages --jq '{cname, https_enforced, https_certificate}'
    gh api repos/appxiomatic/vimpala/pages/health --jq .domain

If the records are right but there's no certificate, GitHub may remember an old answer for up to an hour or so. Then set the
domain again, which asks for a new certificate:

    gh api -X PUT repos/appxiomatic/vimpala/pages -F cname=null
    gh api -X PUT repos/appxiomatic/vimpala/pages -f cname=vimpala.app

Once there's a certificate:

    gh api -X PUT repos/appxiomatic/vimpala/pages -F https_enforced=true
