// Round 1: web motion studies, not approvals or video-render presets.
const site = "https://anshuman3kdka.in";
const source = (path, label, fact) => ({ url: `${site}${path}`, label, fact });

export const chapters = [
  { id: "door", number: "I", name: "Doorway", job: "Invite the viewer in", link: `${site}/` },
  { id: "shelf", number: "II", name: "Shelves", job: "Make a collection scannable", link: `${site}/essays/` },
  { id: "room", number: "III", name: "Reading Room", job: "Give the line the frame", link: `${site}/essays/archaeological-site-report/` },
  { id: "desk", number: "IV", name: "Desk", job: "Give a name or proof a place", link: `${site}/about/` },
  { id: "record", number: "V", name: "Record & Return", job: "Answer cleanly, then leave", link: `${site}/resume/` },
];

export const studies = [
  {
    id: "one-word-of-gold", chapter: "door", title: "One Word of Gold", type: "Opening hierarchy", frames: 108, cue: 24, hold: 48,
    source: source("/", "Home · hero", "The hero gives its verb a different voice: italic, warm, and lighter in weight than the bold serif around it."),
    move: "Let the first line arrive in ivory. The second stays still until ‘stay’ turns gold and takes the italic voice. One live emphasis, no bouncing words.",
    pick: "Would you use this as the default emphasis for an opening line?", use: "Hooks with one decisive verb.",
    handoff: "Type only. Try this before asking a compositor to separate foreground and background.",
  },
  {
    id: "one-door", chapter: "door", title: "One Open Door", type: "Choice to commitment", frames: 114, cue: 39, hold: 65,
    source: source("/", "Home · navigation", "‘Choose a door, not a menu.’ The home page gives the reader a few routes instead of treating every link as equal."),
    move: "Place three routes on the same editorial grid. At the cue, align one door with the reading line and let the other two recede.",
    pick: "Does the viewer know where to look next without a fake click or arrow?", use: "One recommendation after two or three options.",
    handoff: "Only use depth if the selected doorway actually becomes a space the viewer enters.",
  },
  {
    id: "chance-as-punctuation", chapter: "door", title: "Chance as Punctuation", type: "Curiosity beat", frames: 114, cue: 42, hold: 63,
    source: source("/", "Home · archive choice", "‘Don’t choose. Let the archive choose.’ Exploration is one distinct action, set apart from normal browse and search."),
    move: "Keep a small index mark in the margin. One short orbit resolves into a quiet seal; the invitation stays in place.",
    pick: "Is this worth using for a rare discovery beat, or does it feel like a gimmick?", use: "A true surprise or chance encounter, not every hook.",
    handoff: "Candidate for a small OptiX object with real brushed metal. Retain the flat version if 3D adds no clarity.",
  },
  {
    id: "threshold-to-page", chapter: "door", title: "The Threshold Yields", type: "Open → read", frames: 126, cue: 42, hold: 74,
    source: source("/essays/archaeological-site-report/", "Essay · Reading Room header", "The site moves from an expansive home hero to a compact reading header. It does not sustain the scale of the introduction into the text."),
    move: "The opening phrase scales down to an aligned running head. The article title then owns the old space. No page curl or new background.",
    pick: "Would this let you move from a spoken hook into the first idea without feeling like an intro animation?", use: "A real change from promise to substance.",
    handoff: "Use position and scale first. If a speaker must stay visible, test a matte-protected running head in clear negative space.",
  },
  {
    id: "quiet-count", chapter: "shelf", title: "The Count Stays Quiet", type: "Scope cue", frames: 108, cue: 30, hold: 54,
    source: source("/essays/", "Essays · category browse", "A recessed count tells you the collection's scope, while linked titles hold the stronger reading hierarchy."),
    move: "Set the scope into a narrow margin rather than a hero badge. Bring one real title forward while the margin remains fixed. ‘01’ is the study’s index, not the site's item count.",
    pick: "Can you read the position without it competing with the thing being introduced?", use: "A section in a sequence; not a claim or metric.",
    handoff: "Test a shallow physical recess only at a scale where its paired shadow is visible.",
  },
  {
    id: "three-spines", chapter: "shelf", title: "Three Spines, One Rhythm", type: "Catalog pacing", frames: 126, cue: 30, hold: 74,
    source: source("/creative/", "Creative · browse shelf", "Related work is presented as separated entries with consistent title and category roles. The list is browsable, not a wall of equal headlines."),
    move: "Introduce the names of three real works on one thin grid, one entry every 16 frames. End on the complete shelf and leave it still.",
    pick: "Would you use this to introduce three examples, or should a reel cut straight to the best one?", use: "A shortlist where each example earns a place.",
    handoff: "Keep it typographic; don't animate each item with its own camera move.",
  },
  {
    id: "index-to-excerpt", chapter: "shelf", title: "The Label Makes Room", type: "Label → excerpt", frames: 126, cue: 42, hold: 69,
    source: source("/prose/A_letter_to_you/", "Creative shelf → prose entry", "A shelf lets you identify the work by its title. In the reading view, the opening sentence carries more attention than the category metadata."),
    move: "Hold the full work title long enough to read. Keep it as a quiet top label while one excerpt takes over the middle.",
    pick: "Is this enough context before the excerpt, without reading the label twice to the viewer?", use: "Introduce a quoted source, then let the quote speak.",
    handoff: "The excerpt needs one clear safe band. Don't place a foreground prop through its letters.",
  },
  {
    id: "shared-baseline", chapter: "shelf", title: "Different Work, Same Shelf", type: "Series system", frames: 120, cue: 39, hold: 78,
    source: source("/certificates/", "Certificates · browse family", "Even a credential shelf uses the archive's count, metadata and title hierarchy. Its category changes; its way of reading doesn't."),
    move: "Change the contents twice while the category baseline and dividing rule stay put. Samples are real titles or headings, not rankings.",
    pick: "Should reels in different series keep this shared grid, or should each series feel materially different?", use: "Change topics without changing visual identity.",
    handoff: "If transitioning with live footage later, pin the baseline to frame coordinates, not the camera motion.",
  },
  {
    id: "margin-takes-over", chapter: "room", title: "The Margin Takes Over", type: "Reversal", frames: 144, cue: 55, hold: 86,
    source: source("/essays/archaeological-site-report/", "Essay · Site Overview", "The essay states a premise, then recasts it: ‘We have uncovered a mass grave. Not of bodies, but of creativity.’ The reversal, not the first headline, is the point."),
    move: "Say the premise once at headline size. Shrink it to a note, and make the actual meaning the largest thing in frame.",
    pick: "Would you use this as the signature turn when the spoken line undercuts its own opening?", use: "A real contradiction or confession, never a manufactured tease.",
    handoff: "Test a clean cut against the motion before using a tracked speaker matte. The voice should supply the turn.",
  },
  {
    id: "red-pen", chapter: "room", title: "A Correction in Place", type: "Editorial honesty", frames: 120, cue: 45, hold: 70,
    source: source("/prose/A_letter_to_you/", "Prose · Red Pen Edit", "The title calls it an edit. Its opening contradicts itself in place: ‘It was ours, but it wasn’t.’"),
    move: "Keep the sentence on its baseline. The correction arrives as a small margin stroke and a new clause, not a red stamp across the whole frame.",
    pick: "Does the correction feel personal and deliberate, or too much like illustrating punctuation?", use: "An honest revision of the speaker's first thought.",
    handoff: "A narrow ink pass is sufficient; don't run the text through a simulation for its own sake.",
  },
  {
    id: "line-break", chapter: "room", title: "A Breath Is a Cut", type: "Line break & silence", frames: 138, cue: 57, hold: 74,
    source: source("/poetry/merchants-of-lush-ii/", "Poem · opening lines", "‘We’ll wake on dewy grass, / And forget how we fell,’ uses the line break to change pace without changing typographic voice."),
    move: "Keep both lines on the same left edge. Give the first one a long read, then reveal the second with one unadorned cut.",
    pick: "Would you leave a deliberate visual breath like this in a reel, or does it slow the line down?", use: "Reflective lines with a real pause, not high-density captioning.",
    handoff: "Anchor it to the recorded pause. This study is silent; it doesn't prescribe music or sound effects.",
  },
  {
    id: "section-spine", chapter: "room", title: "The Section Has a Spine", type: "Continuity between beats", frames: 120, cue: 46, hold: 71,
    source: source("/essays/archaeological-site-report/", "Essay · section structure", "‘I. SITE OVERVIEW’ signals a new section with a small heading and a stable reading column. The essay keeps its spine as the subject changes."),
    move: "Keep a single rule and column fixed while heading and body exchange places in one short move. The second header is a study label, not a quote.",
    pick: "Would a quiet chapter change like this replace a flashy transition between ideas?", use: "Distinct spoken beats within one continuous argument.",
    handoff: "Try matching the rule and column across two actual shots; no separate transition render unless the footage needs it.",
  },
  {
    id: "one-pinned-proof", chapter: "desk", title: "One Pinned Proof", type: "Claim → receipt", frames: 132, cue: 41, hold: 74,
    source: source("/achievements/", "Achievements · timeline", "A pinned detail exposes ‘1st Place in the Tabula Rasa storywriting competition’, ‘Creative Writing’ and ‘Hansraj College’. Other items do not take the same focus."),
    move: "Hold the timeline pin in one position. Open the specific proof to its right; keep the institution attached, and leave the surrounding track quiet.",
    pick: "Would you trust this treatment for a real proof point without needing a screenshot of the whole page?", use: "One verifiable credential with enough context to mean something.",
    handoff: "If this becomes a physical pin, light only the object and surface. Keep the real evidence as clean text.",
  },
  {
    id: "portrait-with-breath", chapter: "desk", title: "A Place for the Person", type: "Subject plane", frames: 126, cue: 40, hold: 71,
    source: source("/about/", "About · portrait and Desk", "The recessed portrait frame gives the person a place on the Desk. ‘Student writer, archive-builder, and occasional vibe-coder.’ introduces them before the link inventory."),
    move: "Keep an abstract figure still. Move the column label from the rear plane into a readable side margin; don't slide words across the face. The figure is a diagram, not source footage.",
    pick: "Would this make a name or role feel attached to the speaker instead of pasted over them?", use: "A restrained identity reveal with usable negative space.",
    handoff: "Candidate for SAM/BEN2 matte on a real shoulder and hair edge. Rate the placement here, not the matte quality.",
  },
  {
    id: "desk-light", chapter: "desk", title: "Light on the Desk", type: "Material & depth", frames: 126, cue: 44, hold: 79,
    source: source("/about/", "Desk · raised and recessed surfaces", "Paired shallow highlights and shadows distinguish surfaces. The color palette does not have to change to tell foreground from background."),
    move: "Walk a soft band of light from the rear field onto the recessed edge. The label stays legible and the front object stays still. It's a lighting sketch, not a face grade.",
    pick: "Does this subtle depth read on a phone, or would you keep the surface completely flat?", use: "A quiet object or set reveal where light earns attention.",
    handoff: "Candidate for Cycles light and real roughness, AgX on CG only. Use shot-local depth only if the surface must sit in live footage.",
  },
  {
    id: "leave-the-note", chapter: "desk", title: "Leave the Note", type: "Soft handoff", frames: 120, cue: 42, hold: 75,
    source: source("/contact/", "Contact · Desk", "‘Send the note. I’ll find it on the desk.’ makes contact feel like a human handoff, not a demand on the reader."),
    move: "Arrive at one plain note. Its edge settles into the Desk rule and the last sentence stays readable, without a button, bounce, or sales line.",
    pick: "Would you close a personal story this quietly, or should the final spoken line stand on its own?", use: "An invited reply or natural sign-off only.",
    handoff: "A subtle contact shadow might help a physical note; no flying letter or transition whoosh.",
  },
  {
    id: "question-to-match", chapter: "record", title: "One Question, One Match", type: "Search-shaped answer", frames: 114, cue: 38, hold: 65,
    source: source("/search/", "Search · labeled field and results", "Search removes the grand entrance. One real field and a list of results do the work with a denser hierarchy than the home page."),
    move: "Use the same place on screen for a plain question and its answer. This is an editorial lookup, not a search-bar imitation or simulated typing.",
    pick: "Should factual explanations have their own quicker answer mode, separate from the cinematic openings?", use: "When a viewer needs a direct answer more than atmosphere.",
    handoff: "Type and spacing only. Don't hide the answer behind a staged UI interaction.",
  },
  {
    id: "one-record", chapter: "record", title: "The Record Strip", type: "Dense proof, no sell", frames: 126, cue: 35, hold: 62,
    source: source("/resume/", "Resume · Education", "The résumé stacks a name, label, institution and supporting line on the left, with a rule and much less ornament than the foyer."),
    move: "Remove the big display hierarchy once the institution appears. Stack the verified degree and date underneath without turning either into a trophy.",
    pick: "Would you reserve a stripped-down layout like this for facts rather than make it the look of every reel?", use: "Dates, credentials and source details that need to scan cleanly.",
    handoff: "Treat it as a durable editorial overlay. No 3D required.",
  },
  {
    id: "ink-over-atmosphere", chapter: "record", title: "Ink Over Atmosphere", type: "Texture priority", frames: 120, cue: 42, hold: 71,
    source: source("/", "Home · forest background", "Forest drift and grain are atmospheric background layers. The serif, italic accent and spacing remain high-contrast above them."),
    move: "Let the forest behind the running line move almost imperceptibly. When the detail matters, settle the background rather than brightening or animating the letters.",
    pick: "Should atmospheric motion be held back behind dense text, even if it looks good on its own?", use: "Full-frame text where texture should never become the subject.",
    handoff: "In live footage keep grain and atmosphere off skin and type; try the background only with a real matte.",
  },
  {
    id: "soft-return", chapter: "record", title: "The Earned Return", type: "Callback close", frames: 138, cue: 63, hold: 91,
    source: source("/projects/%7Bslug%7D/", "Project entry · reading → archive", "The site lets you return quietly to the archive from a reading page. ‘The agent made changes. The site did not change.’ also shows the writing's deadpan turn."),
    move: "Bring back the opening construction but change what it means. One exact pair of lines shows how a close can rhyme without repeating a logo or intro.",
    pick: "Would you prefer a changed line as the signature close, with no animated outro?", use: "Endings that actually resolve an opening idea.",
    handoff: "Try it as a hard cut first. Only add layer motion if the continuity makes it easier to catch the reversal.",
  },
];

export const audit = [
  { mode: "Invitation", page: "Home", path: "/", observation: "Oversized tight Libre Baskerville; ivory claim, italic brass pivot. Deliberately different routes for browsing, searching and chance. Slow forest motion stays behind the reading plane.", principle: "The opening asks a question or makes a promise. It should yield its scale when the real point arrives." },
  { mode: "Collection", page: "Essays", path: "/essays/", observation: "Essays, Creative, Projects, and Certificates share the category-browse scaffold: small scope/count, tactile insets, titled links, compact metadata.", principle: "Reuse the grid across subjects, not one decorative treatment across every shot." },
  { mode: "Reading", page: "Site Overview", path: "/essays/archaeological-site-report/", observation: "The Reading Room narrows to a header and a reading column. Prose keeps air between lines; section labels and paragraph breaks do structural work. Poetry uses deliberate line breaks.", principle: "Stay with the line; use a change of hierarchy for a real change of meaning." },
  { mode: "Human context", page: "About", path: "/about/", observation: "About, Achievements and Contact feel like parts of a desk: portrait well, a selected timeline pin with detail, or a note and quiet routes out. Shallow paired shadows make touchpoints legible.", principle: "Give a person, object or receipt a place. Tactility is a relationship between planes, not a filter." },
  { mode: "Lookup", page: "Search", path: "/search/", observation: "A labeled input followed by results. Fewer theatrical moments and a quicker read than the home page.", principle: "When someone is here for an answer, remove the performance." },
  { mode: "Record", page: "Résumé", path: "/resume/", observation: "A print-like left stack of name, introduction, sections and supporting records. Density is deliberate and localized.", principle: "Numbers, names and dates may be denser than a hook, but never have to look like an advertisement." },
];
