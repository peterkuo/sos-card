# Emergency & Home Card (`sos-card`)

**Live site:** <https://peterkuo.github.io/sos-card/>
**Public directory:** <https://peterkuo.github.io/webApps/>

A 100% local, zero-upload three-in-one senior preparedness tool: **Emergency Lock Screen Card · Foldable Wallet ID Card · Extra-Large Taxi Home Landmark Card**. Designed for families to prepare ahead of time on iPhone, iPad, Android phones and tablets, and desktop browsers.

## Features

1. **Carry Screen (Instant View)**:
   - **Taxi Home Card**: Extra-large high-contrast drop-off address & clear landmark with one-tap family phone dialing and a rotatable full-screen driver view (with Wake Lock screen-on support).
   - **Emergency Medical ID**: Preferred title, blood type, drug allergy highlight, chronic conditions / critical alerts (e.g. pacemaker, anticoagulants), usual hospital, 1–2 emergency contacts, doctor-visit memo, and an offline pure-JS QR summary, plus a two-step local cache clear button.
2. **Edit Card (Family Setup)**:
   - Clear privacy notice reminding users **never to enter National ID or health insurance card numbers** (with a client-side ID pattern warning).
   - All data is saved exclusively in local `localStorage` with zero network uploads.
3. **Lock Screen PNG (`9:19.5`, `1170 × 2535`)**:
   - Leaves the top 28% clear for the phone's system clock and date, includes an interactive simulated lock-screen clock overlay to verify zero overlap, and supports Warm Paper or Dark Slate themes.
4. **Foldable Wallet Card (`300dpi PNG` & `@media print`)**:
   - Clean, restrained medical identification layout (`85.6 × 54 mm` per face when folded along the dashed center line) with offline QR summary.

## Privacy & Page Views

All card details stay 100% inside your device's browser (`localStorage`). Nothing is uploaded or encoded into shared URLs.

On the official site, [GoatCounter](https://www.goatcounter.com/help/privacy) counts online page visits under the fixed path `/sos-card/`. The request uses a fixed title and a random cache buster, excluding URL parameters, fragments, and user input. Local previews, offline launches, and downloaded HTML files skip counting.

## Updates and Offline Use

Browser tabs check for a new release each time you open or reload the page. An installed app keeps a separate copy; use **? → Check for updates and install** inside the installed app.

With the page focused, use Ctrl+S, ⌘S, or **? → Download offline HTML** to save a standalone single-file copy that works completely offline (without auto-updating).

For iPhone and iPad, use Safari's Share menu → **Add to Home Screen**. For Android, open Chrome's ⋮ menu → **Install** or **Add to Home screen**.

## Development

Use Node.js 22.15+ or 24+ and Git. Run from the project root:

```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

## Author and License

I write under the pen name TaiOne, which sounds like Taiwan. If these little tools make your day a bit easier, I hope they'll bring Taiwan a little closer to your heart.

[MIT License](LICENSE) · [Handoff](docs/HANDOFF.md)
