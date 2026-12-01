# SceneDraft Design System (`DESIGN.md`)

## 1. Design Direction: Editorial Craft Studio × Dark Stage

SceneDraft is an **Agentic Interactive Fiction Authoring & Runtime Studio**. Its UI follows a restrained **Editorial Craft Studio** aesthetic inspired by Linear, Notion, and Readymag:

- **Authoring Shell (Home, Editor, Context Inspector)**: Warm paper-light neutral surfaces (`#F9F8F5` / `#FFFFFF` / `#F2F0EB`) separated by `1px` hairline borders (`#E5E2DA`), typographic hierarchy, and generous `4px / 8px` whitespace. No decorative gradients, no neon glows, no card-in-card nesting.
- **Interactive Story Viewport (Mobile Runtime)**: A dedicated dark late-night stage (`#121316`) matching the story's nocturnal atmosphere, cleanly framed by the neutral authoring studio on desktop and full-bleed (`100dvh`) on mobile devices.

---

## 2. Color Tokens

### Authoring Studio (Light Neutral)
| Token | Hex | Usage |
| :--- | :--- | :--- |
| `--bg-canvas` | `#F9F8F5` | Page canvas & subtle recessed workspace backdrop |
| `--bg-surface` | `#FFFFFF` | Primary panels, editor panes, inspector surfaces |
| `--bg-subtle` | `#F2F0EB` | Hover states, inactive segments, code/prompt inset blocks |
| `--border-hairline` | `#E5E2DA` | Primary 1px structural dividers (`border-r`, `border-b`, `divide-y`) |
| `--border-strong` | `#D1CDC3` | Interactive input borders & hover outlines |
| `--ink-primary` | `#171614` | Primary headings, body copy, active navigation |
| `--ink-secondary` | `#5C5952` | Descriptions, secondary labels, timestamps |
| `--ink-muted` | `#8C887E` | Metadata, placeholders, inactive icons |

### Single Primary Accent (Strictly Reserved)
| Token | Hex | Usage |
| :--- | :--- | :--- |
| `--accent` | `#C2410C` | Primary CTA button, active tab indicator, player chat bubble |
| `--accent-hover` | `#9A3412` | Primary CTA hover |
| `--accent-subtle` | `#FFF3ED` | Active list selection wash (never used as loud decorative banner) |

### Restrained Semantic Tones (Status Text & Hairline Indicators Only)
- **Success / Matched**: `#15803D` (text/dot), `#F0FDF4` (subtle tint)
- **Danger / Blocked**: `#B91C1C` (text/dot), `#FEF2F2` (subtle tint)
- **Warning / Stale**: `#A16207` (text/dot), `#FEFCE8` (subtle tint)

### Story Stage (Dark Mobile Viewport)
- Stage Background: `#121316`
- Character Message Bubble: `#1E2025` with `1px solid #2A2D34`
- Player Message Bubble: `#C2410C` with `#FFFFFF` text
- System Event Banner: `#1C1B18` with `1px solid #353128` and `#D6C7A9` text

---

## 3. Typography

- **Sans**: `Inter, -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif`
- **Mono**: `"SF Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace` (`font-variant-numeric: tabular-nums` for revisions, state values, and latencies)
- **Scale**:
  - Page Title: `24px–28px`, `font-semibold`, `tracking-[-0.02em]`, `leading-tight`
  - Section Title: `13px–14px`, `font-semibold`, `text-[#171614]`
  - Body / Content: `13px–14px`, `leading-[1.6]`, `text-[#171614]` / `#5C5952`
  - Metadata / Code: `11px–12px` (avoid sub-`11px` illegible micro-text)

---

## 4. Layout, Spacing & Elevation Rules

1. **Grid**: Strict `4px / 8px` spacing rhythm (`gap-2`, `gap-4`, `p-4`, `p-6`).
2. **No Card-in-Card Nesting**: Use `1px` structural hairlines (`border-b`, `border-r`, `divide-y`) and background tonal shifts (`#F9F8F5` vs `#FFFFFF`) to define hierarchy instead of wrapping every element in bordered rounded cards.
3. **No Template Hero Clutter**: Avoid centered hero gradients and 3-column equal-width decorative icon feature grids. Lead directly with editorial typography and actionable workspace lists.
4. **No Redundant Heading Icons**: Headings communicate through type weight and spacing; reserve icons strictly for interactive controls, status dots, and navigation affordances.
5. **Radius**: `6px` (`rounded-md`) for inputs/buttons, `8px` (`rounded-lg`) for panels, `12px` (`rounded-xl`) for modals, `28px` solely for the desktop mobile-preview frame.
6. **Shadows**: Flat by default (`shadow-none`). Only use `shadow-sm` for floating modals/toasts and `shadow-md` for the desktop phone frame.
7. **Motion**: Crisp `transition-colors duration-150 ease-out`. No `animate-pulse`, no bouncy `active:scale-95` scaling.
