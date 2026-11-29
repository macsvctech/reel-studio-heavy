# Freelance Client Brands

Each new freelance client gets their own personal brand built in **Brand Lab** (20 motion samples rated **Keep / Maybe / Drop** across 2–3 rounds) before editing their reels.

## Per-Client Layout

```text
brand/clients/<client>/
├── BRAND.md        # client palette, fonts, captions, hooks, motifs, audio rules
├── index.ts        # barrel export of their locked Keep components
└── ...             # client-specific tokens/surfaces/typography/graphs/layouts

out/brand-lab/<client>/
├── brand-lab.html  # client's review page
└── clips/          # client's Brand Lab sample clips
```

Anshuman's own personal brand stays untouched in `brand/BRAND.md` and `brand/index.ts`. All brand kits in `brand/` and `brand/clients/` are **permanent, reusable assets** — never delete or clean them up between projects.
