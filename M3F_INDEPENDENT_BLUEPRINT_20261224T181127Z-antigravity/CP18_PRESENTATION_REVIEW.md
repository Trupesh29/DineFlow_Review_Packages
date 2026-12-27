# CP18 — Role Colours & Floor Terminology Review (R3)

## Source Verification
- **Floor wording (`C06-F-06`):** `apps/operations/src/features/waiter-floor/WaiterFloorPanel.tsx:13` maps `NONE: 'Not yet verified'` → **`'No phone yet'`**. Verified: `NONE` strictly means no active phone holds the table (`APPROVED` = active, `EXPIRED` = expired waiting for release). Six existing test expectations update their text only.
- **Role colours (`M3-REG-02` / `F-NEW-11` / `Q-01`):** `packages/design-tokens/tokens.css` currently defines `63` tokens (single `--df-brand-primary: #7a2e2e`, zero role-specific accent tokens). Independent scan found **6 missing bare `var(--df-*)` references**: `--df-border-default`, `--df-brand-secondary`, `--df-surface-card`, `--df-surface-muted`, `--df-surface-primary`, `--df-warning-border` (plus 1 with fallback reported by Claude = 7).
- **Contrast requirement (critical):** Role fill colour and accessible text colour **must be separate tokens** because sage text on sage tint (`3.79:1`) and peach text on white (`1.30:1`) fail WCAG AA `4.5:1`. Preserve white/ivory shared surfaces, semantic status colours, Manager existing theme, and focus ring `>= 3:1`.
- **Scope:** Colour tokens and `WaiterFloorPanel.tsx:13` only — no layout, typography, spacing, motion, or landing-page redesign.
