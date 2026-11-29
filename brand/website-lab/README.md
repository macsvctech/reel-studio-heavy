# Archive in Motion — Brand Lab, Round 1

**Design source:** [anshuman3kdka.in](https://anshuman3kdka.in/) only. The original Brand Lab informed the review process (individual samples, Keep / Maybe / Drop, notes and another round), not the design. This round does not replace the locked personal brand kit.

## The motion rule

**Let the invitation give way to the idea.** The homepage offers a door, the archive shelves scan, and the reading room gets out of the way of the writing. In a reel, a headline can take the frame to invite attention, then step aside when a contradiction, line or piece of evidence matters more. Gold italic marks a meaningful turn, not every stressed word. Use the Desk for human context; borrow the tighter density of Search, Certificates and Résumé only when viewers need to find or verify something.

The 20 studies are split across Doorway, Shelves, Reading Room, Desk, and Record & Return. Each shows its exact website evidence, a proposed motion choice, and one question about when that choice should recur. These are new silent designs, not copies of the site's animations or demos of GPU features. Try the proposed heavy-stack handoff only on a selected study where it serves the idea.

## Review

1. Open `out/website-brand-lab/index.html`. Play a study, scrub or step through it at 30 fps, and use **Setup / Change / Hold** and the 4:5 guide to inspect the transition.
2. Rate each study **Keep**, **Maybe**, or **Drop**. Mark a Keep as a **default** or **only when needed**, and note what a Maybe would need to earn a Keep.
3. Download the review JSON and send it back. Drafts stay in the browser; nothing is submitted automatically. Imports only accept the exact build revision, so a change in motion can't silently inherit a vote on the old version.

## Build and type provenance

From the repository root, run `node scripts/build-website-brand-lab.mjs`. The builder emits one portable HTML file with its JavaScript, CSS, and fonts embedded. Playback does not require a server, network access, or a media render.

The bundled Latin WOFF2 files are the site's declared Libre Baskerville (normal 400/700, italic 400) and Source Serif 4 (normal 400/500/600), from the Google Fonts stylesheet used by the homepage. Their unmodified SIL Open Font License notices are in [`fonts/`](fonts/) and embedded in the generated file.
