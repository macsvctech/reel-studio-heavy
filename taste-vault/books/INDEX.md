# Taste Library

Read this registry and load the selected books before building a storyboard or any Remotion/Modal scene. Pick one primary book and at most one supporting book per video or client. Apply both under the locked brand kit, and note which beats use the supporting book in the storyboard.

| Video type | Taste book | How to use it |
| --- | --- | --- |
| Finance, CPA, SaaS, or data | [Editorial B2B Explainer](editorial_b2b_explainer.tastebook.md) | Primary for charts, comparisons, and hand-drawn explanations. Borrow behind-head cutouts from Viral Mixed-Media Cinema on 2–3 key beats. |
| Creator, storytelling, or high-energy reel | [Viral Mixed-Media Cinema](viral_mixed_media_cinema.tastebook.md) | Use for spatial hooks, tactile inserts, and behind-head typography. |
| Clean minimalist speaker clip | [Talking-Head Retention](talking_head_retention.tastebook.md) | Use this scaffold for minimalist speaker edits. It has no proven recipes yet; do not invent evidence or silently mix in another style. |

**Default when no book is specified and the style is unclear:** `editorial_b2b_explainer` as primary + `viral_mixed_media_cinema` as support. An explicit user choice overrides the default.

## Learning from new references

1. Run `scripts/ref_vault.py inspect` for new MP4/MOV files in `reference-inbox/`.
2. Save raw, timed breakdowns in [`../playbooks/`](../playbooks/). Append reusable rules to the matching book. For a new category, create `<category>.tastebook.md` beside this index and register it here with a relative Markdown link.
3. Add or update a bullet under `## Evidence Log` in the matching book (create the section if needed), e.g. `` - `example.mp4` @ 00:03.250 — punch-in starts; [recipe](../playbooks/example.md) ``. Use the exact filename and an in-range timestamp.
4. Only then run `scripts/ref_vault.py clean`. Keep a copy outside the inbox if you want to retain the original.
