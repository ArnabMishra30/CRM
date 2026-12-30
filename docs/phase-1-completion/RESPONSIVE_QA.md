# Responsive QA

## Honest status
**Cross-viewport *visual* QA was NOT executed.** This environment has no headless browser
(Playwright is not installed), so no screenshots or rendered-layout checks were taken at
1440 / 1280 / 768 / 390 / 360 px. What *was* verified: the production build renders all 29
routes, TypeScript/ESLint are clean, and the responsive primitives below are implemented in
code. A visual pass in a real browser should be done before sign-off.

Per the prompt's instruction ("Do not claim visual viewport testing was completed unless it was
actually performed"), this document reports the responsive **implementation**, not a visual result.

## Responsive implementation (by code)
| Area | Behavior |
|---|---|
| App shell | Sidebar is fixed on `lg+`; below `lg` it collapses to a mobile nav **drawer** (`MobileNav`) opened from the header menu button. |
| Header | Brand shown compact on mobile; account menu + notification bell always present. |
| Notification panel | Width `min(22rem, 100vw − 2rem)` and `max-h-[70vh]` with internal scroll — never overflows a 360 px screen. |
| Data tables | `DataTable` renders a real table on desktop and **stacked cards** on mobile (`hideOnMobile`, `primary` column hints). No horizontal page overflow. |
| Forms | `FormModal` and detail forms use responsive grids that collapse to single column on narrow widths. |
| Technician Job detail | Built **mobile-first**: single-column cards, large touch targets, sticky bottom primary action, `capture="environment"` file inputs for camera/gallery. |
| Evidence gallery | Responsive grid `grid-cols-2 sm:grid-cols-3 md:grid-cols-4`. |
| Dashboards | Responsive multi-column grids collapsing to one column on mobile. |

## Recommended verification (not yet run)
1. `npm i -D @playwright/test && npx playwright install chromium`.
2. Log in; visit every route at 1440/1280/768/390/360; assert no horizontal scrollbar on `body`,
   no console errors, sidebar→drawer transition, modal fit, and table→card switch.
3. Technician flow on a 390 px profile: accept job → schedule visit → capture photo (camera) →
   OTP → submit report.

This is catalogued as a remaining limitation in `REMAINING_LIMITATIONS.md`.
