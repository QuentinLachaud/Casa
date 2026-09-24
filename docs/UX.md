# Casa UX

## Product rule

The target interaction is **Think -> Tell Casa -> Done**. Conventional UI remains available for visibility, correction and tasks that benefit from direct manipulation, but Casa Bar is a persistent action surface rather than a chatbot destination.

## Design system

Casa uses a small set of reusable primitives: text fields, pressable buttons, person chips/dots, event rows, bottom navigation, contextual sheets and Casa Bar. Typography uses the native/system stack. Surfaces are warm neutral, whitespace is generous, labels are short, and decorative UI is deliberately limited.

Interaction rules:

- primary touch targets are at least ~44 CSS px
- active press feedback uses a subtle scale/translation only
- visible keyboard focus is mandatory
- no critical meaning is conveyed by person color alone; names remain available to assistive technology
- motion respects `prefers-reduced-motion`
- mobile viewport uses `100dvh` and iOS safe-area insets
- destructive Casa Bar actions require confirmation; ordinary calendar deletion offers Undo

## Responsive behavior

### Phone

One-column content, compact month grid, bottom navigation and Casa Bar floating above navigation/safe area. Event editing is a bottom sheet.

### iPad / tablet

Calendar month and selected-day agenda share the available width. Navigation remains compact. Sheets center when there is enough room.

### Desktop

The navigation becomes a small vertical dock; calendar uses a wider two-column composition; Casa Bar remains a quiet floating control at bottom-right rather than becoming a chat page.
