# Playwright Clarity Design Guide

This guide serves as the source of truth for design patterns, components, and styling for the **Reports Hub** and **Observability Hub**. AI agents should follow these instructions to maintain consistency and achieve a premium, professional aesthetic.

## 1. Core Design Philosophy
-   **Aesthetic**: "Clean, Professional, & Modern". Use a blend of standard clean UI (Observability Hub) and premium glassmorphism (Report Hub) where appropriate.
-   **Theme**: Support both **Light** and **Dark** modes. Always use Tailwind's `dark:` modifier.
-   **Spacing**: Generous spacing (`gap-6`, `p-6`, `space-y-8`) to let data breathe.

## 2. Layout & Structure

### Page Container
Standard wrapper for all dashboard pages:
```tsx
<div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-50">
  <div className="container mx-auto px-6 py-8 space-y-8">
    {/* Page Content */}
  </div>
</div>
```

### Header Section
Standard layout for page headers: **Title on Left, Actions/Filters on Right**.
```tsx
<div className="flex flex-col xl:flex-row xl:items-start xl:justify-between gap-6 mb-8">
  {/* Left: Title & Subtitle */}
  <div className="space-y-2 text-center xl:text-left">
    <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
      Page Title
    </h1>
    <p className="text-muted-foreground text-lg">
      Descriptive subtitle here
    </p>
  </div>

  {/* Right: Actions & Filters */}
  <div className="w-full xl:w-auto flex-1 xl:max-w-5xl">
    {/* FilterBar or Action Buttons */}
  </div>
</div>
```

## 3. Typography

| Element | Style (Tailwind Classes) | Notes |
| :--- | :--- | :--- |
| **H1 (Page Title)** | `text-3xl md:text-4xl font-bold tracking-tight` | Slate-900 / White |
| **H2 (Section Title)** | `text-2xl font-semibold` | |
| **H3 (Card Title)** | `text-lg font-semibold` | |
| **Subtitle/Description** | `text-muted-foreground text-lg` | Use for page descriptions |
| **Label** | `text-sm font-medium text-muted-foreground` | For stats labels, inputs |
| **Stat Value** | `text-3xl font-bold` | |
| **Body Text** | `text-base text-slate-600 dark:text-slate-400` | |

## 4. Components & Cards

### Standard Card (Data/Charts)
Used for charts, tables, and general content.
```tsx
<Card className="border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md transition-shadow bg-white dark:bg-slate-900">
  <CardHeader>
    <CardTitle>Title</CardTitle>
    <CardDescription>Description</CardDescription>
  </CardHeader>
  <CardContent>
    {/* Content */}
  </CardContent>
</Card>
```

### Premium/Glass Card (Highlights/Stats)
Used for "Stats Overview", "Report Cards", or hero elements.
```tsx
<div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border border-gray-200/50 dark:border-gray-700/50 rounded-xl shadow-sm hover:shadow-md transition-all">
  {/* Content */}
</div>
```

### Buttons & Actions
-   **Primary Action**: `variant="default"` (Solid color)
-   **Secondary/Filter**: `variant="outline"` or `variant="ghost"`
    -   *Style*: `bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-800`
-   **Icon Buttons**: `size="icon"` with `variant="ghost"` for clean look.

## 5. Data Visualization & Colors

Use these semantic colors for charts, badges, and status indicators. **Always use the specific Hex codes for Recharts** to ensure consistency.

| Status | Color Name | Hex Code | Tailwind Text | Tailwind Bg (Light/Badge) | Icon |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Success / Pass** | Emerald | `#10b981` | `text-emerald-600 dark:text-emerald-400` | `bg-emerald-500/10` | `CheckCircle` |
| **Failure / Error** | Rose | `#ef4444` | `text-rose-600 dark:text-rose-400` | `bg-rose-500/10` | `XCircle` |
| **Warning / Broken** | Orange | `#f97316` | `text-orange-600 dark:text-orange-400` | `bg-orange-500/10` | `AlertTriangle` |
| **Skipped** | Gray | `#6b7280` | `text-gray-600 dark:text-gray-400` | `bg-gray-500/10` | `Clock` / `Slash` |
| **Info / Total** | Blue | `#3b82f6` | `text-blue-600 dark:text-blue-400` | `bg-blue-500/10` | `Info` / `Database` |
| **Axis / Grid** | Slate | `#94a3b8` | `text-slate-400` | N/A | N/A |

## 6. Animations
-   **Entrance**: Use `animate-in fade-in slide-in-from-bottom-4 duration-500` for page content loading.
-   **Hover**: Subtle lift `hover:-translate-y-1` or shadow increase `hover:shadow-md`.
-   **Lists**: Staggered animations for list items (optional but recommended for polish).

## 7. Filter Bar Pattern
-   **Container**: Flex row, compact.
-   **Inputs**: `variant="outline"` buttons triggering Popovers (for Dates) or Selects (for Categories).
-   **Search**: Input with icon, clear button.
-   **Active State**: Highlight active filters with `bg-blue-50 text-blue-600`.

## 8. Chart Design Patterns (Recharts)

### Common Tooltip Style
Use a custom tooltip with glassmorphism to match the dashboard aesthetic.
```tsx
<div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200 dark:border-slate-800 p-3 rounded-xl shadow-xl">
  <p className="font-semibold text-slate-900 dark:text-slate-100">{label}</p>
  {/* Data Items */}
</div>
```

### Radial Bar Chart (Status Distribution)
Used for showing the breakdown of test statuses (Passed, Failed, etc.).
-   **Library**: `RadialBarChart`
-   **Config**:
    -   `innerRadius="30%"`, `outerRadius="100%"`
    -   `startAngle={90}`, `endAngle={-270}`
    -   `barSize={20}`
    -   **Background**: `fill: 'rgba(255, 255, 255, 0.05)'`
    -   **Corner Radius**: `10`
-   **Center Text**: Display the Total count in the center using absolute positioning.

### Area Chart (Time Series / Trends)
Used for showing execution trends over time.
-   **Library**: `AreaChart`
-   **Gradients**: Use `defs` to create vertical linear gradients for fill colors (opacity 0.3 to 0).
-   **Axes**:
    -   `stroke="#94a3b8"` (Slate-400)
    -   `fontSize={12}`
    -   `tickLine={false}`, `axisLine={false}`
-   **Grid**: `CartesianGrid` with `strokeDasharray="3 3"` and `vertical={false}`.
-   **Lines**: `type="monotone"`, `strokeWidth={2}`.

