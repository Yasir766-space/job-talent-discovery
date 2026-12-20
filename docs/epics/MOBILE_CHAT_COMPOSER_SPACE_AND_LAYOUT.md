# Epic: Mobile Chat Composer Space and Layout

**Epic ID:** MOBILE-CHAT-COMPOSER-01  
**Status:** Requirements captured; UI inventory and implementation pending  
**Target:** Integrated mobile candidate/employer chat experience  
**Branch:** `test/integrated-ai-ui-google-settings`  
**Created:** 2026-12-20

## 1. Purpose

Improve the mobile conversation screen so the message-writing area is comfortable to use and the conversation receives as much usable screen space as possible. The current content displayed beneath the writing/composer line consumes so much vertical space that the latest sent message can remain hidden behind it and cannot be read.

This is therefore both a content-removal request and a conversation-viewport/layout defect: after removing the unwanted content, the latest message must remain fully visible and readable rather than being obscured by a fixed lower panel or composer area.

## 2. Confirmed product-owner requirements

- Fix the mobile chat layout so the message-writing area does not awkwardly move upward or leave conversation text trapped/visible beneath it.
- Reclaim the vertical space currently consumed by unnecessary content below the writing line.
- Keep the latest sent message visible and readable; it must not remain hidden underneath the composer or any persistent footer/help panel.
- Keep the interaction simple and uncluttered; do not replace removed clutter with new helper text, banners, or decorative controls.
- The microphone control should remain small and the message-writing field should have the larger share of the composer space.
- The chat screen should focus on the conversation between the AI and the person, not unrelated profile/answer-assistance questions or language selectors.
- Validate on the actual Android app, including the on-screen keyboard open and closed.

## 3. Exact content explicitly requested for removal

Remove the entire optional question and its response options concerning whether AI helped prepare the user's initial introduction, including:

- The question: «برای تهیه معرفی اولیه از هوش مصنوعی کمک گرفتی؟ (اختیاری)»
- «ترجیح می‌دهم مشخص نکنم»
- «خیر، خودم تهیه کردم»
- «فقط برای ترجمه»
- «برای ویرایش یا مرتب‌سازی متن»
- «برای تولید یا پیشنهاد محتوای پاسخ»

Also remove the language selector/options (فارسی, Türkçe, English) and the explanatory/help text beneath the microphone or composer, including:

- «صدا برای تبدیل به متن توسط سرویس گفتار مرورگر پردازش می‌شود؛ متن را پیش از ارسال بررسی کن.»
- The keyboard instruction explaining Enter for a new line and Ctrl + Enter to send.
- Any duplicate English translations of the same helper text.

These are explicit removals, not items to translate, relocate, or replace with shorter helper copy. The optional AI-assistance question and its answer data must not be collected or submitted as part of this chat flow.

Do not remove the actual message-send capability or the microphone/voice-to-text function itself; the requested removal concerns the explanatory text and unrelated question/options, not those core actions.

## 4. Required layout behaviour

- The composer remains in a predictable position relative to the keyboard and screen edges.
- Opening or closing the keyboard must not cause the composer to overlap conversation content or leave stale/stranded text beneath it.
- The conversation viewport must resize and scroll correctly when the keyboard opens, closes, or the composer grows to multiple lines.
- After sending a message, the conversation should scroll/position so the latest sent message is visible above the composer; no persistent content panel may cover it.
- The latest message must remain readable without requiring the user to guess that text is hidden behind the lower UI.
- Remove the confirmed nonessential rows beneath the writing line and reclaim their vertical space.
- Avoid excessive fixed bottom padding, duplicated safe-area insets, or nested scrolling that wastes screen height.
- Preserve accessibility, text scaling, focus behaviour, reliable send interaction, and voice input.

## 5. Acceptance criteria

1. The writing line is visible and usable without awkward upward movement or overlap.
2. The latest sent message is fully visible and readable; it is not hidden behind the composer or any remaining footer.
3. All exact content listed in Section 3 is removed from the mobile chat screen and is no longer collected/submitted where applicable.
4. The microphone remains available, but its explanatory helper text is removed; the message field remains the primary, larger composer element.
5. The removed elements' space is reclaimed; the message area and conversation viewport visibly gain usable height.
6. Sending, multiline typing, scrolling, keyboard dismissal, and voice input continue to work.
7. Test both keyboard-open and keyboard-closed states on the installed Android app, including after sending a new message.
8. Verify on small Android screens and at more than one text-size setting; document the result with before/after screenshots or a reproducible test note.

## 6. Out of scope

- Changing AI interview reasoning, question logic, assessment criteria, or employer/candidate matching.
- Redesigning unrelated screens.
- Removing essential message-send or voice-input capabilities.
- Production deployment or changes to `main` without explicit approval.

## 7. Change log

- 2026-12-20: Created from the product owner's request to correct the mobile writing-line/composer layout and remove unnecessary content below it to reclaim screen space.
- 2026-12-20: Clarified from the product owner's exact examples: removed the optional AI-assistance question and options, language selector, voice-to-text helper text, and Enter/Ctrl+Enter instruction. Added explicit requirement that the latest sent message must remain visible and readable rather than being obscured by the lower UI.
