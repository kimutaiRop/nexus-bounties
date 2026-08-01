# Famous Artists Flashcard App Submission

Task: `0x7d2f453f7eca6e75204b258e5ebb6e849d51365037ef2c5363197aa062646edd`

Submission ID: `e8ae52f8-73d6-47ed-90a5-bfdf215f7ca4`

Submit tx: `0xf05d96dda3f8af93842d5f8ec415342d2bdd3d03960201f863ad0feb39e62b99`

Submitted: `2026-07-29T09:38:32.646Z`

Net reward if accepted: `1.85 USDC`

## Implementation

- Built one self-contained `index.html`.
- Includes 104 flashcards: 12 artist profiles, 48 artwork cards, 24 technique cards, and 20 movement/concept/detective cards.
- Uses inline generated SVG thumbnails, local JavaScript data, local storage progress, category and artist filters, shuffle, review queue, reveal, previous/next, optional speech synthesis, reset confirmation, and three-question quiz flow.
- No external libraries, stylesheets, scripts, APIs, analytics, image files, accounts, or server requirements.

## Verification

- `wc -c`: 15,836 bytes.
- `rg --pcre2 "cdn|fetch\\(|XMLHttpRequest|import\\(|<script src|<link|eval\\(|https?://(?!www\\.w3\\.org/2000/svg)"`: no matches.
- `npm run html:smoke -- experiments/crypto-agent-task-markets/taskmarket/famous-artists-flashcards/index.html`: passed.

## Risk

This was a low-reward, crowded task. It was submitted because it was the only current unsubmitted software bounty with a free worker submit path. Acceptance is uncertain because the artwork thumbnails are generated inline educational illustrations rather than exact reproductions of public-domain artwork images.
