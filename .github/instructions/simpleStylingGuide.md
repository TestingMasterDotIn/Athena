# 🎨 CI/CD Hub Styling Guide
## Playwright Clarity - CI/CD Hub Design System

> **Version**: 1.0.0  
> **Last Updated**: August 5, 2025  
> **Based on**: CI/CD Hub implementation only

---

## 📋 Table of Contents
1. [Color Palette](#color-palette)
2. [Typography](#typography)
3. [Layout Structure](#layout-structure)
4. [Background Patterns](#background-patterns)
5. [Component Patterns](#component-patterns)
6. [Navigation System](#navigation-system)
7. [Code Examples](#code-examples)

---

## 🎨 Color Palette

### **Primary Colors**
```css
/* Blue Theme (Primary) */
--primary-blue: #3b82f6
--blue-50: #eff6ff
--blue-100: #dbeafe
--blue-500: #3b82f6
--blue-600: #2563eb

/* Status Colors */
--green-500: #10b981  /* Success */
--red-500: #ef4444    /* Error */
--yellow-500: #f59e0b /* Warning */
--orange-500: #f97316 /* Duration/Time */
--purple-500: #8b5cf6 /* Activity */
```

### **Neutral Colors**
```css
/* Light Mode */
--slate-50: #f8fafc
--slate-900: #0f172a
--gray-200: #e2e8f0
--gray-400: #94a3b8
--gray-600: #475569
--gray-700: #334155
--gray-900: #0f172a

/* Dark Mode */
--slate-950: #020617
--slate-800: #1e293b
--slate-700: #334155
```

---

## ✍️ Typography

### **Font Hierarchy**
```tsx
// Main Hub Header
<h1 className="text-2xl font-bold text-gray-900 dark:text-white">

// Page Headers  
<h2 className="text-3xl font-bold text-gray-900 dark:text-white">

// Card Titles
<CardTitle className="flex items-center gap-2">

// Body Text
<p className="text-gray-600 dark:text-gray-400">

// Small Text / Descriptions
<p className="text-sm font-medium text-gray-600 dark:text-gray-400">

// Extra Small Text
<span className="text-xs text-gray-600 dark:text-gray-400">
```

---

## 📐 Layout Structure

### **Main Layout Pattern**
```tsx
<div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50/30 dark:from-slate-950 dark:via-slate-900 dark:to-slate-800">
  {/* Background Elements */}
  <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(59,130,246,0.15),_transparent_50%)] dark:bg-[radial-gradient(ellipse_at_top_right,_rgba(59,130,246,0.1),_transparent_50%)]" />
  <div className="absolute top-0 right-0 w-96 h-96 bg-gradient-to-bl from-blue-100/40 via-transparent to-transparent dark:from-blue-900/20 rounded-full blur-3xl" />
  
  <div className="relative z-10">
    {/* Content */}
  </div>
</div>
```

### **Container System**
```tsx
// Standard container
<div className="container mx-auto px-6 py-8">

// Navigation container
<div className="container mx-auto px-6 py-4">
```

### **Grid Layouts**
```tsx
// Metrics Grid (CI/CD Dashboard)
<div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">

// Quick Actions Grid
<div className="grid md:grid-cols-3 gap-4">
```

---

## 🌈 Background Patterns

### **Main Background**
```tsx
// CI/CD Hub Page Background
className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50/30 dark:from-slate-950 dark:via-slate-900 dark:to-slate-800"

// Background decorative elements
<div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(59,130,246,0.15),_transparent_50%)] dark:bg-[radial-gradient(ellipse_at_top_right,_rgba(59,130,246,0.1),_transparent_50%)]" />
<div className="absolute top-0 right-0 w-96 h-96 bg-gradient-to-bl from-blue-100/40 via-transparent to-transparent dark:from-blue-900/20 rounded-full blur-3xl" />
```

---

## 🧩 Component Patterns

### **Glass Morphism Cards**
```tsx
// Standard Metric Card
<Card className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-gray-200/50 dark:border-gray-700/50">
  <CardContent className="p-6">
    <div className="flex items-center justify-between">
      <div>
        <p className="text-sm font-medium text-gray-600 dark:text-gray-400">Label</p>
        <p className="text-3xl font-bold text-gray-900 dark:text-white">Value</p>
      </div>
      <div className="p-3 bg-blue-500/10 rounded-2xl">
        <Icon className="h-6 w-6 text-blue-500" />
      </div>
    </div>
  </CardContent>
</Card>
```

### **Status Indicators**
```tsx
// Connected Status
<div className="flex items-center gap-2 px-3 py-1 bg-green-500/10 text-green-600 dark:text-green-400 rounded-full text-sm font-medium">
  <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
  <span>Connected</span>
</div>

// Badge Status Components
<Badge className="bg-green-500/10 text-green-600 border-green-500/20">Success</Badge>
<Badge className="bg-blue-500/10 text-blue-600 border-blue-500/20">Running</Badge>
<Badge className="bg-red-500/10 text-red-600 border-red-500/20">Failed</Badge>
<Badge className="bg-yellow-500/10 text-yellow-600 border-yellow-500/20">Queued</Badge>
```

### **Icon Backgrounds**
```tsx
// Metric Card Icons
<div className="p-3 bg-blue-500/10 rounded-2xl">
  <Database className="h-6 w-6 text-blue-500" />
</div>

<div className="p-3 bg-green-500/10 rounded-2xl">
  <CheckCircle2 className="h-6 w-6 text-green-500" />
</div>

<div className="p-3 bg-purple-500/10 rounded-2xl">
  <Activity className="h-6 w-6 text-purple-500" />
</div>

<div className="p-3 bg-orange-500/10 rounded-2xl">
  <Clock className="h-6 w-6 text-orange-500" />
</div>
```

### **Button Styles**
```tsx
// Outline Button with Glass Effect
<Button
  variant="outline"
  className="bg-white/80 dark:bg-slate-800/80 backdrop-blur-xl border border-gray-200/50 dark:border-gray-700/50"
>

// Quick Action Button
<Button
  variant="outline"
  className="h-20 flex flex-col items-center justify-center gap-2 bg-white/60 dark:bg-slate-800/60 backdrop-blur-xl"
>
  <GitBranch className="h-6 w-6" />
  <span>View Workflows</span>
</Button>
```

---

## 🧭 Navigation System

### **Main Navigation Bar**
```tsx
<div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-b border-gray-200/30 dark:border-gray-700/30">
  <div className="container mx-auto px-6 py-4">
    <NavigationTabs variant="pills" />
  </div>
</div>
```

### **Hub Header**
```tsx
<div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-b border-gray-200/50 dark:border-gray-700/50">
  <div className="container mx-auto px-6 py-4">
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-gradient-to-br from-blue-500 to-purple-600 rounded-xl">
            <GitBranch className="h-6 w-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">CI/CD Hub</h1>
            <p className="text-sm text-gray-600 dark:text-gray-400">GitHub Actions & Pipeline Management</p>
          </div>
        </div>
      </div>
      
      {/* Status Indicator */}
      <div className="flex items-center gap-2">
        <div className="flex items-center gap-2 px-3 py-1 bg-green-500/10 text-green-600 dark:text-green-400 rounded-full text-sm font-medium">
          <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
          <span>Connected</span>
        </div>
      </div>
    </div>
  </div>
</div>
```

### **Secondary Navigation Tabs**
```tsx
<div className="bg-white/60 dark:bg-slate-900/60 backdrop-blur-xl border-b border-gray-200/30 dark:border-gray-700/30">
  <div className="container mx-auto px-6">
    <nav className="flex space-x-1 overflow-x-auto">
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const isActive = currentTab === tab.id;
        
        return (
          <button
            key={tab.id}
            className={`flex items-center gap-2 px-4 py-3 text-sm font-medium whitespace-nowrap transition-all duration-200 border-b-2 ${
              isActive
                ? 'text-blue-600 dark:text-blue-400 border-blue-500 bg-blue-50/50 dark:bg-blue-900/20'
                : 'text-gray-600 dark:text-gray-400 border-transparent hover:text-gray-900 dark:hover:text-gray-200 hover:border-gray-300'
            }`}
          >
            <Icon className="h-4 w-4" />
            <span>{tab.label}</span>
          </button>
        );
      })}
    </nav>
  </div>
</div>
```

---

## 💻 Code Examples

### **Complete Dashboard Page**
```tsx
const CICDDashboard = () => {
  return (
    <div className="space-y-8">
      {/* Header Actions */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold text-gray-900 dark:text-white">CI/CD Dashboard</h2>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            Monitor your GitHub Actions workflows and deployments
          </p>
        </div>
        
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            className="bg-white/80 dark:bg-slate-800/80 backdrop-blur-xl"
          >
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
        </div>
      </div>

      {/* Quick Stats */}
      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-gray-200/50 dark:border-gray-700/50">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600 dark:text-gray-400">Repositories</p>
                <p className="text-3xl font-bold text-gray-900 dark:text-white">12</p>
              </div>
              <div className="p-3 bg-blue-500/10 rounded-2xl">
                <Database className="h-6 w-6 text-blue-500" />
              </div>
            </div>
          </CardContent>
        </Card>
        
        {/* Additional metrics... */}
      </div>

      {/* Quick Actions */}
      <Card className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-gray-200/50 dark:border-gray-700/50">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Play className="h-5 w-5" />
            Quick Actions
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid md:grid-cols-3 gap-4">
            <Button
              variant="outline"
              className="h-20 flex flex-col items-center justify-center gap-2 bg-white/60 dark:bg-slate-800/60 backdrop-blur-xl"
            >
              <GitBranch className="h-6 w-6" />
              <span>View Workflows</span>
            </Button>
            
            <Button
              variant="outline"
              className="h-20 flex flex-col items-center justify-center gap-2 bg-white/60 dark:bg-slate-800/60 backdrop-blur-xl"
            >
              <Activity className="h-6 w-6" />
              <span>Monitor Pipelines</span>
            </Button>
            
            <Button
              variant="outline"
              className="h-20 flex flex-col items-center justify-center gap-2 bg-white/60 dark:bg-slate-800/60 backdrop-blur-xl"
            >
              <Play className="h-6 w-6" />
              <span>Deployments</span>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
```

### **Status Icon Helper Function**
```tsx
const getStatusIcon = (status: string, conclusion?: string) => {
  if (status === 'in_progress' || status === 'queued') {
    return <RefreshCw className="h-4 w-4 text-blue-500 animate-spin" />;
  }
  
  switch (conclusion) {
    case 'success':
      return <CheckCircle2 className="h-4 w-4 text-green-500" />;
    case 'failure':
    case 'timed_out':
      return <XCircle className="h-4 w-4 text-red-500" />;
    case 'cancelled':
      return <Square className="h-4 w-4 text-gray-500" />;
    default:
      return <AlertTriangle className="h-4 w-4 text-yellow-500" />;
  }
};
```

---

## ✅ CI/CD Hub Checklist

When creating CI/CD Hub pages, ensure:

- [ ] **Background**: Use blue gradient background with decorative elements
- [ ] **Glass Morphism**: Apply `backdrop-blur-xl` with `bg-white/80` opacity
- [ ] **Navigation**: Include NavigationTabs at top and secondary tabs if needed
- [ ] **Icons**: Use blue/purple gradient backgrounds for primary icons
- [ ] **Status**: Include appropriate status indicators with pulse animations
- [ ] **Cards**: Use standard glass morphism card pattern
- [ ] **Typography**: Use `font-bold` for headers, proper text hierarchy
- [ ] **Colors**: Stick to blue primary theme with appropriate status colors
- [ ] **Spacing**: Use `gap-6` for metrics grid, `gap-4` for actions
- [ ] **Dark Mode**: Include both light and dark mode styles

---

## 🎯 CI/CD Hub Principles

1. **Blue Theme**: Primary color is blue (#3b82f6) with purple accents
2. **Glass Effects**: Consistent use of backdrop-blur-xl with 80% opacity
3. **Status First**: Always include status indicators and real-time updates
4. **Action Oriented**: Provide clear action buttons for common workflows
5. **Information Dense**: Display metrics and data in organized grids

---

> **Note**: This guide focuses exclusively on CI/CD Hub styling patterns. Refer to this document for consistent CI/CD Hub implementations.
