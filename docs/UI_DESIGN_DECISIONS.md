# ChurnScope interface decisions

## Foundation

[Loopo by Ingot UI](https://ingotui.com/systems/loopo) supplied the design system through MCP. I inspected the source of three templates and compared browser previews of Audience and Performance.

| Reference | Decision |
|---|---|
| [Audience](https://ingotui.com/components/loopo-audience-page-18844138) | Primary layout. The four measures, wide chart, distribution panel and lower breakdowns suit a single customer snapshot. |
| [Analytics](https://ingotui.com/components/loopo-analytics-page-18943535) | Its period comparison needs dated observations. ChurnScope uses tenure bins and an overall-rate reference instead. |
| [Performance](https://ingotui.com/components/loopo-performance-page-18954504) | Compact table hierarchy informed the report and segment views. The dataset lacks send times and funnel events. |

## Components

- Adapted MCP sources `sidebar-nav`, `loopo-sidebar-18743504`, `loopo-page-header-18844147` and `loopo-kpi-strip-total-audience-18844725` into a responsive shell, two page actions and four summary tiles. Existing Lucide icons and hash links serve the six workflows.
- `frontend/src/loopo` contains the Loopo theme bridge, light tokens and customized `pill-meter`, `hatch-track-list`, `ranked-list`, `chart-kit` tint helper and `empty-state`. Removed illustrative data. The first two meters show retained and churned shares. The other two show means relative to observed maxima. Customer mix switches between everyone and recorded departures.
- Kept Recharts for keyboard-accessible tenure plots and the existing semantic table for model metrics and batch results. Inspected the segments table and generic table implementations. The application needs custom row labels, numerical precision and mobile reflow. The scoring form, CSV handling, simulator, drift controls, settings and search dialogs use application-specific React and native controls. Ctrl+K opens search. Only table density is persisted.
- The Loopo MCP free quota reached 50 calls during exploration. Additional requests including the import modal and channel table source were unavailable. No paid content was used. Verification used Playwright and direct screenshot review.

## Visual rules and review

Geist Variable is served locally. The Loopo page, surface, ink and accent tokens use `#f5f5f5`, `#ffffff`, `#202020` and `#fd4b23`. Supporting series use the Loopo palette. Controls retain pill actions and a darker primary gradient for legible white text. Dimensions, row density, focus outlines and responsive overrides live in `src/style.css`.

At 1440 and 1280 pixels the wide chart sits next to hatched share bars. At 820 pixels navigation moves above the content. Phone review at 390 and 320 pixels prompted a two-row navigation grid, labeled table cells and scrolling to submitted predictions. [Desktop](overview.png) · [Phone](overview-mobile.png) · [Prediction](prediction.png)

## Attribution

[Ingot's terms](https://ingotui.com/license) identify Loopo as MIT-licensed. The [upstream notice](https://github.com/jubayer910/Loopo/blob/main/LICENSE) is preserved in [LOOPO-LICENSE.txt](../frontend/public/LOOPO-LICENSE.txt). Geist’s SIL Open Font License is in [GEIST-LICENSE.txt](../frontend/public/GEIST-LICENSE.txt). Vite publishes both notices with the app. These terms apply to their respective assets. The project owner still decides the repository licence.
