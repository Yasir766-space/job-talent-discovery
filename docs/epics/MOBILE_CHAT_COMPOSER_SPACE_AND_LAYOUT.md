# Epic: Mobile Chat Composer Space and Layout

**Epic ID:** MOBILE-CHAT-COMPOSER-01  
**Status:** Requirements captured; UI inventory and implementation pending  
**Target:** Integrated mobile candidate/employer chat experience  
**Branch:** `test/integrated-ai-ui-google-settings`  
**Created:** 2026-12-20

## 1. Purpose

Improve the mobile conversation screen so the message-writing area is comfortable to use and the conversation receives as much usable screen space as possible. The current writing/composer line and the content or controls displayed around and beneath it are getting in the user's way and consuming too much vertical space.

## 2. Confirmed product-owner requirements

- Fix the mobile chat layout so the message-writing area does not awkwardly move upward or leave conversation text trapped/visible beneath it.
- Rework the area directly below the writing line according to the product owner's previously requested changes.
- Remove the unnecessary items displayed below the writing line so that the composer and conversation have more usable space.
- Keep the interaction simple and uncluttered; do not replace removed clutter with new helper text, banners, or decorative controls.
- Treat this as a mobile usability issue and validate on the actual Android app, including the on-screen keyboard open and closed.

## 3. Required UI investigation before implementation

The exact controls/labels the product owner wants removed were not recoverable from the currently available conversation notes. Before deleting individual elements, inspect the current chat screen and identify every element rendered below the composer, including conditional, empty-state, status, suggestion, and action rows. Compare that inventory with the product owner's requested removals and record the exact targets here.

Do not guess which controls are meant. In particular, do not remove a core capability (such as sending a message, attaching a required item, or voice input) merely because it occupies space; confirm whether it is essential to the current product flow and whether the product owner explicitly asked to remove it.

## 4. UX and layout requirements to validate

- The composer remains in a predictable position relative to the keyboard and screen edges.
- Opening the keyboard must not cause the composer to overlap conversation content or leave stale/stranded text beneath it.
- The conversation viewport should resize/scroll correctly when the keyboard opens, closes, or the composer grows to multiple lines.
- The latest messages remain readable; the composer must not cover them.
- Remove confirmed nonessential rows beneath the writing line and reclaim their vertical space.
- Avoid excessive fixed bottom padding, duplicated safe-area insets, or nested scrolling that wastes screen height.
- Preserve accessibility, text scaling, focus behaviour, and reliable send interaction.
- Verify on small Android screens and at more than one text-size setting.

## 5. Acceptance criteria

1. The writing line is visible and usable without awkward upward movement or overlap.
2. No conversation text is stranded beneath or obscured by the composer when the keyboard opens or closes.
3. Every element below the writing line has been inventoried and classified as keep, remove, or relocate.
4. All elements explicitly marked for removal by the product owner are removed.
5. The removed elements' space is reclaimed; the message area and conversation viewport visibly gain usable height.
6. Sending, multiline typing, scrolling, keyboard dismissal, and any retained essential actions continue to work.
7. The result is tested on the installed Android app and documented with before/after screenshots or a reproducible test note.

## 6. Out of scope

- Changing AI interview reasoning, question logic, assessment criteria, or employer/candidate matching.
- Redesigning unrelated screens.
- Removing essential actions without confirming their role in the product flow.
- Production deployment or changes to `main` without explicit approval.

## 7. Open item for product-owner confirmation

Show the product owner the inventory of the current elements below the writing line and confirm the exact items to remove. The product owner has already requested that the unwanted items be removed; this confirmation is only to identify the exact UI elements safely, not to reopen the overall space-saving request.

## 8. Change log

- 2026-12-20: Created from the product owner's request to correct the mobile writing-line/composer layout and remove unnecessary content below it to reclaim screen space.
