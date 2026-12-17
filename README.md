# Password Manager by OycheDev

A private browser extension to **store, generate, fill and copy passwords**. Everything stays **locally** on your computer and is **encrypted** — no account, no server, no network requests.

![Password Manager](icons/icon-128.png)

## Features

- One master password unlocks the whole vault
- **Autofill** — fill the login on the current page with one click or `Ctrl+Shift+L`
- **Save prompt** (optional) — after you log in on a site, asks whether to save or update the password
- **2FA codes (TOTP)** — paste a key or `otpauth://` link, the vault shows the 6-digit code and copies it after autofill
- **Security report** — weak, common, reused and old passwords, with a score and the age of every password
- **Password history** — the last 10 passwords of every entry, with restore
- **Import** from Chrome, Edge, Firefox and Bitwarden (CSV / JSON), plus encrypted backups of this vault
- **Folders** — collapsible list, rename, delete, drag & drop; every site can get its own folder automatically
- **Quick add** — one click creates a strong random password for the current site, saves it and copies it
- Search, sort (name, newest, site), "this site" filter and multi-select (move, export, delete)
- Choose what is shown in bold in the list: login or site
- Password generator and a strength meter that knows the most common passwords (NordPass top lists, Polish, German and Russian favourites)
- Copy login / password with automatic clipboard clearing (5 s – 1 min, or never) — also after the popup closes
- Vault stays open in the background for the time you choose (like Bitwarden), locks with your computer screen, or on popup close
- Light / dark theme, resizable window, UI in English, Polish, German and Russian (detected from the browser language)

## Security

| | |
|---|---|
| Key derivation | **Argon2id**, 64 MiB, 2 passes, 32-byte random salt (checked against the RFC 9106 test vector). Older PBKDF2 vaults are upgraded on the next unlock |
| Encryption | AES-256-GCM (Web Crypto API) |
| Layers | the whole vault is encrypted, and every password + notes + 2FA key + history is encrypted again with its own key (HKDF) |
| Integrity | GCM tag + associated data — any modified byte makes the vault refuse to open |
| Size hiding | vault is padded to 4 KiB blocks, so the file size does not reveal how many passwords you have |
| Background session | the key is kept only in `chrome.storage.session` (memory, never written to disk, not readable by pages), removed after the auto-lock time, on screen lock and on browser restart |
| Brute force | growing lockout every 5 wrong attempts (30 s → 1 h) |
| Autofill | fills only when the page matches the saved site. Subdomains on shared hosting (`github.io`, `netlify.app`, `vercel.app`, `blogspot.com` …) count as separate sites. Warns before filling on another domain (phishing) or on plain `http://` |
| Save prompt | shown in a closed Shadow DOM, only real user clicks count, pages cannot read pending passwords and cannot detect the extension |
| Page | strict Content Security Policy, no remote code, no network access, user data rendered as text only |

What is stored on disk (`chrome.storage.local`): salt, KDF parameters and one encrypted blob. No titles, logins, URLs, folders or passwords in plain text.

**Your master password is the only thing protecting the vault.** It is never stored and cannot be recovered. Use a long one — e.g. 4–5 random words.

What no browser extension can protect against: a keylogger on your computer, or someone using your computer while the vault is unlocked.

## Install (Chrome / Edge / Brave / Opera)

1. Download or clone this repository.
2. Open `chrome://extensions` (in Edge: `edge://extensions`).
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and select the folder with `manifest.json`.
5. Pin the icon to the toolbar and create your master password.

Shortcuts: `Ctrl+Shift+Y` opens the vault, `Ctrl+Shift+L` fills the login. Change them at `chrome://extensions/shortcuts`.

## Privacy

Passwords never leave your browser. There is no backend and no analytics.

Permissions: `storage`, `clipboardWrite`, `activeTab` + `scripting` (fill the login on the tab you are on), `alarms` and `idle` (auto-lock), `offscreen` (clear the clipboard after the popup closes). Access to all sites is **optional** and only requested when you turn on the save prompt.

## License

- Code: MIT (see `LICENSE`).
- Font: Manrope, SIL Open Font License 1.1 (see `fonts/OFL.txt`).
