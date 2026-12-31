# ADR-32: A quiet, monochrome look

Area: Interface

**Accepted.** The page uses the visual language of the author's site, vineethkumar.com.
- **Frame:** one hairline frame around the page, with small cross marks where panel edges meet it. The header runs along its top, the word's panel down its right side and the ask panel against its bottom. Corners are square.
- **Colour:** white and greys on a near-black page. The four depths keep muted colours (sage, steel blue, lavender, sand), because the network needs them to tell layers apart, and they are the only colour. Links that hold a concept back are a muted rose.
- **Type:** Instrument Sans for text and IBM Plex Mono, upper case, for labels such as layers, counts and states. Both are self-hosted through `@fontsource` packages (SIL Open Font License), so visitors make no request to a font service and the fonts work offline.
- **Why:** gold, violet and green on navy competed with the network for attention, and rounded pills looked like a template. With one colour family the eye goes to the dots that light up.
- **Rejected:** Tailwind, which the site uses (a second styling system beside the existing stylesheet, for no new ability), and loading the fonts from Google Fonts (a third-party request on every visit).
