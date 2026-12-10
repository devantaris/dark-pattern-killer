# Dark Pattern Killer

A browser extension that spots manipulative UI ("dark patterns") on any web page as it loads, defuses them, and gives the page a manipulation score from 0 to 100. Everything runs locally: no API keys, no servers, no build step.

## What it detects

| Pattern | What it means |
| --- | --- |
| Fake urgency | Countdown timers that tick (or reset) and "offer ends in" / "hurry" wording that rushes you. |
| Fake scarcity / social proof | "Only 3 left", "27 people are viewing this", "14 bought in the last hour": pressure you can't verify. |
| Confirmshaming | Decline options worded to guilt you, e.g. "No thanks, I don't like saving money". |
| Pre-checked opt-ins | Boxes for newsletters, marketing, partners, insurance, protection or donations ticked for you. |
| Sneak into basket | Insurance, protection plans, donations or add-ons put in your cart without you choosing them. |
| Hidden costs | "Service fee", "convenience fee", "processing fee" or "handling" appearing near checkout totals. |
| Trick questions | Checkbox labels with double negatives ("uncheck this box if you do not wish to not receive..."). |
| Visual interference | Decline, cancel or unsubscribe controls that are tiny (< 11px) or low contrast (WCAG ratio < 2.5). |
| Obstruction (roach motel) | Cancel or unsubscribe links hidden with `display: none`, `visibility: hidden`, near-zero opacity or off-screen. |
| Forced continuity | "Free trial" plus "will be charged" / "auto-renews" wording, especially in small print. |
| Nagging | Modal overlays covering the page to push a subscription or sign-up. |

**Score:** findings are weighted by severity; repeats in the same category count for less (1, 1/2, 1/4, ...) and the total is capped at 100.
Grades: 0-14 **Honest**, 15-39 **Pushy**, 40-69 **Manipulative**, 70-100 **Predatory**.

**Defuse mode** (reversible, toggle on/off): freezes fake timers and strikes them through, unticks pre-checked opt-ins, reveals hidden cancel links, restyles tiny or faint decline links to match the accept button, rewrites confirmshaming to "No thanks", flags hidden fees, dismisses nag overlays and tags sneaked items "You didn't add this". Each defused element gets a small badge; hover or focus it for the explanation. A throttled `MutationObserver` catches timers and popups that appear later.

## Project layout

```
manifest.json        Chrome MV3 manifest
content.js           content script glue (storage toggle, messaging)
background.js        service worker: sets the toolbar badge to the score
popup.html/.js       score, grade, findings by category, Defuse toggle
src/detector.js      the engine (global DarkPatternKiller + module.exports)
src/overlay.css      badges and defuse styling
demo/index.html      fictional shop "Mossmere" with 11 patterns + in-page demo switch
test/*.test.js       node --test suite for the pure classifiers
```

`src/detector.js` is a plain classic script. The pure functions (`isConfirmshaming`, `isScarcity`, `isUrgency`, `isDoubleNegative`, `isHiddenFee`, `contrastRatio`, `computeScore`, ...) need no DOM. The DOM layer is `scan()`, `start({ defuse, onUpdate })`, `setDefuse(bool)`, `restore()`, `stop()` and `getReport()`.

## Load the extension

1. Open `chrome://extensions`.
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked** and select this folder (the one containing `manifest.json`).
4. Visit any page. The toolbar badge shows the score; click the icon for details and the Defuse switch.

No icons are bundled, so Chrome shows a default letter icon.

## Open the demo

```
cd dark-pattern-killer
python -m http.server 8741
```

Then open http://127.0.0.1:8741/demo/ and flip **Reveal the tricks** (bottom right). The demo loads `../src/detector.js` and `../src/overlay.css` directly, so it works without the extension. Switching off restores the page exactly. Running the extension on the demo too would apply its own defusing; disable one of them for a clean view.

## Run the tests

```
node --test
```

Requires Node 18+ (developed on Node 24). No dependencies.

## Limitations

- **Heuristic.** Word lists and layout rules, not understanding. Expect some false positives (a genuine clearance sale) and misses (novel wording, images of text, canvas UIs).
- **English only.** The phrase lists are English.
- **Client-side only.** It can't see server-side tricks: real price changes, dynamic pricing, fees added after you leave the page, or whether a "3 left" claim is true.
- Shadow DOM and cross-origin iframes are not scanned.
- Restyling and revealing are best-effort; unusual page CSS can still win.
