# Design System

> Written for: engineers building SOMS UI.

A premium **neumorphic** enterprise dashboard theme: a soft neutral base, white /
softly-tinted raised surfaces, deep slate ink, one indigo primary accent, and
restrained semantic colors. Depth comes from gentle dual-direction shadows, not
heavy gradients or glass. **Accessibility is a hard requirement**, not an
afterthought.

## Tokens

The single source of truth is [`src/styles/globals.css`](../../frontend/src/styles/globals.css)
(CSS custom properties) mapped into Tailwind utilities in
[`tailwind.config.ts`](../../frontend/tailwind.config.ts). Components never
hardcode hex values — they use token-backed utilities (`bg-surface`, `text-ink`,
`shadow-neu`, …).

### Color

Colors are declared as RGB channels so opacity modifiers work (`bg-primary/50`).

| Group | Tokens |
|---|---|
| Surfaces | `bg`, `surface`, `surface-raised`, `surface-sunken`, `border` |
| Ink | `ink`, `ink-muted`, `ink-subtle`, `ink-inverse` |
| Primary | `primary`, `primary-hover`, `primary-soft`, `primary-ink` |
| Semantic | `success`, `warning`, `danger`, `info` (each with `-soft` / `-ink`) |
| Focus | `ring` |

Semantic badges pair a `-soft` background with a readable `-ink` foreground
(e.g. `bg-success-soft text-success-ink`), which keeps contrast ≥ 4.5:1.

### Elevation (neumorphism)

| Utility | Use |
|---|---|
| `shadow-neu`, `shadow-neu-sm`, `shadow-neu-lg` | Raised surfaces (cards, buttons) |
| `shadow-neu-inset`, `shadow-neu-pressed` | Sunken wells (inputs), pressed state |
| `shadow-overlay`, `shadow-overlay-sm` | Popovers/menus/dialogs (need real contrast, so flat shadows — not neumorphic) |
| `.neu-raised`, `.neu-inset` | Convenience classes combining color + shadow |

### Radius, spacing, type

- Radius: `sm` 8px · `md` 12px · `lg` 16px · `xl` 20px · `2xl` 24px.
- Font: Inter (via `next/font`), exposed as `--font-sans`.
- Type scale `2xs`→`3xl` tuned for dense enterprise UI (base 14px).

### Breakpoints

`xs` 390 · `sm` 640 · `md` 768 · `lg` 1024 · `xl` 1280 · `2xl` 1440. Layouts are
designed for each size, not shrunk from desktop (see ROUTING_AND_RBAC and the
responsive notes below).

## Components

All live under [`src/components/ui`](../../frontend/src/components/ui) and are
re-exported from its `index.ts`.

- **Actions:** `Button` (primary/secondary/ghost/danger/success · sm/md/lg ·
  loading · icons), `IconButton` (requires `label`).
- **Forms:** `Input`, `PasswordInput` (show/hide), `SearchInput`, `Textarea`,
  `Select`, `Checkbox`, `Radio`, `Switch`, `DatePicker`, `FieldShell`
  (shared label/hint/error scaffold). Every control supports `label`, `hint`,
  `error`, and wires `aria-invalid` / `aria-describedby`.
- **Surfaces & data:** `Card` (+ `CardHeader/Title/Description`), `StatCard`,
  `Badge`, `StatusBadge` (enum → semantic tone), `Avatar`, `DataTable`
  (responsive: table on ≥md, stacked cards on mobile; sortable; loading/empty/
  error states), `Pagination`.
- **Overlays:** `Dialog`/`Modal` (focus trap, scroll lock, Esc, restore focus),
  `Drawer`, `ConfirmationDialog` (async-aware), `Dropdown` (menu), `Tooltip`.
- **Navigation:** `Tabs`, `Breadcrumb`.
- **Feedback:** `Spinner`, `Skeleton`/`SkeletonText`, `LoadingState`,
  `EmptyState`, `ErrorState` (retry), `ForbiddenState`, `Toast`/`ToastProvider`/
  `useToast`.

### Composite building blocks (F2)

Higher-order pieces every module is built from, so all pages feel like one
product:

- **`ResourceList`** ([components/data](../../frontend/src/components/data/ResourceList.tsx)) —
  search + filters + clear + actions toolbar over a sortable `DataTable` with
  `Pagination`; driven by `useListController`.
- **`DetailShell`** ([components/layout](../../frontend/src/components/layout/DetailShell.tsx)) —
  back + breadcrumbs + title/badges/actions + optional tabs for every detail page.
- **`FormModal`** + **`EntitySelect`** ([components/forms](../../frontend/src/components/forms)) —
  a `Dialog`-wrapped form with a standard footer and top-level error banner, and
  an accessible async combobox for picking backend entities (customers, parts,
  technicians, plans).
- **`DescriptionList`**, **`Timeline`**, **`UnavailableNotice`**
  ([components/common](../../frontend/src/components/common)) — label/value grids,
  activity/status timelines, and the honest "capability not exposed by the API"
  panel.
- **`DonutChart`** ([components/charts](../../frontend/src/components/charts/DonutChart.tsx)) —
  dependency-free SVG donut + legend (token colors) used on dashboards & reports.

### Example

```tsx
import { Button, Card, Input } from '@/components/ui';

<Card>
  <Input label="Email" type="email" required error={errors.email} />
  <Button loading={submitting}>Save</Button>
</Card>
```

## Accessibility rules honored

- Visible keyboard focus everywhere (`:focus-visible` outline + `.focus-ring`
  token ring); never removed.
- Inputs keep a visible boundary (inset shadow) and a distinct focus/error/
  disabled state; icon-only buttons carry an `aria-label`.
- Dialogs/drawers trap focus, restore it on close, lock body scroll, and expose
  `role="dialog"` + labelled title.
- Color is never the only signal (status badges include a dot + text label).
- Toasts use `role="status"` / `role="alert"` (errors) with `aria-live`.
- Touch targets are ≥ 36–44px; `prefers-reduced-motion` disables animations.
- A "Skip to content" link precedes the shell.

## Responsive model

- **Desktop (≥lg):** fixed, collapsible sidebar + sticky header + breadcrumbs +
  multi-column grids.
- **Tablet (md):** sidebar collapses to a drawer; grids reflow to 1–2 columns;
  tables scroll horizontally.
- **Mobile (<md):** compact nav drawer, single-column, full-width primary
  actions, and `DataTable` renders as stacked cards (no horizontal overflow).
