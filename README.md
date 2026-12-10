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

