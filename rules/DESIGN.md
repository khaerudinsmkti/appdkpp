---
version: '2.0'
name: 'DKPP GovTech Blue Shell'
description: 'Institutional government dashboard design system featuring a deep navy outer shell (#0B3B68), floating white rounded-3xl panel, soft blue-gray content canvas (#F4F7FA), Plus Jakarta Sans typography, and blue gradient headers.'
colors:
    shell: '#0B3B68'
    primary: '#0066CC'
    primaryHover: '#0052A3'
    primarySoft: '#EAF4FF'
    sidebarActive: '#2574C7'
    sidebarIndicator: '#F59E0B'
    canvas: '#F4F7FA'
    surface: '#FFFFFF'
    ink: '#1E293B'
    inkStrong: '#0F172A'
    border: '#E2E8F0'
typography:
    sans: 'Plus Jakarta Sans'
    mono: 'JetBrains Mono'
rounded:
    panel: '24px'
    card: '16px'
    control: '12px'
    chip: '8px'
    pill: '9999px'
---

# DKPP GovTech Blue Shell Design System

Authoritative skill reference: `.agents/skills/dkpp-design-system/SKILL.md`.

## Key Specifications
- **Outer Shell**: `#0B3B68` deep navy backdrop with `p-3 lg:p-4 gap-3 lg:gap-4`.
- **Sidebar**: `w-[264px]` white typography on navy shell, glass search (`bg-white/10 border-white/15`), glass nav container (`bg-white/[0.06] border-white/10 rounded-2xl`), active item `#2574C7` with left `#F59E0B` indicator bar, and tinted `w-8 h-8 rounded-lg` icon chips.
- **Floating Main Panel**: `bg-white rounded-3xl shadow-2xl overflow-hidden`.
- **Topbar**: `h-16` white header with breadcrumb, live WIB date/time pill, regional emblem (`IMY`), split SKPD/year selector, notification bell, and user pill.
- **Content Canvas**: `#F4F7FA` (`bg-canvas`) with `p-5 lg:p-6 space-y-5`.
- **Page Banner**: `bg-gradient-to-r from-[#0A4785] via-[#1360B0] to-[#4A9BE8]` with decorative 3x3 translucent white square grid.
- **Semantic Summary Cards**: Cyan (`#E2F7FC`..`#F7FCFE`, `#0E8A9E`) and Amber (`#FEF6D8`..`#FFFDF5`, `#A16207`).
- **Font**: `Plus Jakarta Sans` (400–800) + `JetBrains Mono`.
