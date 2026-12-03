# Memo source data

`vocabulary.json` preserves the complete final edge/corner option banks, image mappings and conversation-selected seeds from the maintained `data.js`. Image paths are relative to the repository root and point to the optimized assets already included there.

`corner-options-manifest.json` and `choice-expansions/` preserve vocabulary construction records. They describe candidate sets, not browser review history or a live selection record. The maintained runtime is `data.js`; an exported current progress snapshot is `progress/latest.json`.

`image-credits/` preserves recorded public sources for externally sourced photographs/portraits. The working app includes optimized images, so original large generation sheets, prompts, local generation paths and private hosting records are not required for restoration.
