# Security

These are small static web games hosted on GitHub Pages. There is no server, database or user account, and camera video never leaves the device (see [privacy](https://citizenalpha.github.io/air-guitar/privacy.html)).

## Reporting a problem

Please report security issues privately using **Report a vulnerability** on this repository's Security tab, rather than opening a public issue. I aim to reply within a week.

Most useful: anything that lets someone control another person's TV in Ba-Dum TV mode, read camera or microphone data, or run code in a visitor's browser.

## What is in place

- Ba-Dum TV pairing: 8-character codes from the browser's secure random source, codes expire after 5 minutes unused, one phone per TV, and the TV ignores unexpected or out-of-range messages. Covered by `tests/drums/tvmode.mjs`.
- Each page sets a Content Security Policy limiting where code can load from and where data can be sent, and blocks plugins, form posts and base-URL changes.
- External libraries are pinned to exact versions. PeerJS and the QR code library are kept in the repo (`drums/tvcheck/vendor/`).
- No secrets are kept in this repository. `.gitignore` excludes common key and credential files.
