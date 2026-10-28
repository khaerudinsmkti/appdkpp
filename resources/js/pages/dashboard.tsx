import { Head, Link, usePage } from '@inertiajs/react';
import {
    Activity,
    AlertTriangle,
    ArrowUpRight,
    CheckCircle2,
    Cpu,
    Database,
    KeyRound,
    Layers,
    Plus,
    Sliders,
    Sparkles,
    Terminal,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { dashboard, home } from '@/routes';
import { edit as editAppearance } from '@/routes/appearance';
import { edit as editProfile } from '@/routes/profile';
import { edit as editSecurity } from '@/routes/security';
import { index as spatialMapsIndex } from '@/routes/spatial-maps';

const kpiMetrics = [
    {
        label: 'Inference Requests',
        value: '48,920',
        delta: '+14.2% vs 24h',
        state: 'Processing',
        badgeVariant: 'default' as const,
        icon: Cpu,
        accentClass: 'text-primary bg-primary/10 border-primary/20',
    },
    {
        label: 'Response Confidence',
        value: '98.4%',
        delta: 'p95 score 0.984',
        state: 'Verified',
        badgeVariant: 'success' as const,
        icon: CheckCircle2,
        accentClass: 'text-[#34A853] bg-[#34A853]/12 border-[#34A853]/25',
    },
    {
        label: 'Context Token Queue',
        value: '1,240 ms',
        delta: '82% window capacity',
        state: 'Attention',
        badgeVariant: 'warning' as const,
        icon: AlertTriangle,
        accentClass:
            'text-[#B06000] bg-[#FBBC05]/18 border-[#FBBC05]/35 dark:text-[#FDD663]',
    },
    {
        label: 'Schema Validation',
        value: '0.12%',
        delta: '6 retries in 1h',
        state: 'Threshold',
        badgeVariant: 'destructive' as const,
        icon: Activity,
        accentClass: 'text-destructive bg-destructive/10 border-destructive/25',
    },
];

const activePipelines = [
    {
        id: 'pipe-gemini-flash-01',
        name: 'Document Extraction Pipeline',
        model: 'material-ai-v2.5-flash',
        latency: '142 ms',
        tokensPerSec: '318 tok/s',
        status: 'Responding',
        statusVariant: 'success' as const,
    },
    {
        id: 'pipe-rag-index-02',
        name: 'Vector Knowledge Indexer',
        model: 'material-embed-004',
        latency: '64 ms',
        tokensPerSec: '1,120 tok/s',
        status: 'Processing',
        statusVariant: 'default' as const,
    },
    {
        id: 'pipe-audit-guard-03',
        name: 'Policy & Safety Verifier',
        model: 'material-guard-v1',
        latency: '215 ms',
        tokensPerSec: '194 tok/s',
        status: 'Uncertain',
        statusVariant: 'warning' as const,
    },
];

export default function Dashboard() {
    const { auth } = usePage().props;

    return (
        <>
            <Head title="Dashboard" />

            <div className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col gap-8 px-6 py-8">
                {/* Top Header Banner */}
                <section className="animate-material-in flex flex-col justify-between gap-4 border-b border-border pb-6 md:flex-row md:items-center">
                    <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                            <Badge
                                variant="default"
                                className="font-mono text-xs"
                            >
                                <Sparkles className="size-3" />
                                Estilo Material AI
                            </Badge>
                            <span className="font-mono text-xs text-muted-foreground">
                                env: production-ap-southeast1
                            </span>
                        </div>
                        <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                            Welcome back, {auth.user?.name ?? 'Developer'}
                        </h1>
                        <p className="prose-measure text-base text-muted-foreground">
                            Monitor model inference states, token throughput,
                            and security configurations across your workspace.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                        <Button variant="outline" asChild>
                            <Link href={home()}>
                                <Layers className="size-4" />
                                Peta Publik GIS
                            </Link>
                        </Button>
                        <Button asChild>
                            <Link href={spatialMapsIndex()}>
                                <Plus className="size-4" />
                                Kelola Peta LP2B & LSD
                            </Link>
                        </Button>
                    </div>
                </section>

                {/* 4 KPI Metric Cards (Staggered 80ms cascade) */}
                <section
                    aria-label="Key telemetry metrics"
                    className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
                >
                    {kpiMetrics.map((metric, idx) => (
                        <Card
                            key={metric.label}
                            style={{ animationDelay: `${(idx + 1) * 80}ms` }}
                            className="animate-material-in hover:shadow-material-hover gap-4 py-5"
                        >
                            <CardHeader className="flex flex-row items-center justify-between gap-2 px-5 pb-0">
                                <div
                                    className={`flex size-10 items-center justify-center rounded-[8px] border ${metric.accentClass}`}
                                >
                                    <metric.icon className="size-5" />
                                </div>
                                <Badge variant={metric.badgeVariant}>
                                    {metric.state}
                                </Badge>
                            </CardHeader>
                            <CardContent className="space-y-1 px-5">
                                <p className="text-sm font-medium tracking-[0.01em] text-muted-foreground">
                                    {metric.label}
                                </p>
                                <p className="font-mono text-2xl font-bold tracking-tight text-foreground">
                                    {metric.value}
                                </p>
                                <p className="font-mono text-xs text-muted-foreground">
                                    {metric.delta}
                                </p>
                            </CardContent>
                        </Card>
                    ))}
                </section>

                {/* Asymmetric 2-Column Grid (7 cols + 5 cols — strictly no 3-equal-column layout) */}
                <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                    {/* Left Column (7 cols): Live Inference Stream & Abstract Data Visualization */}
                    <Card
                        style={{ animationDelay: '320ms' }}
                        className="animate-material-in lg:col-span-7"
                    >
                        <CardHeader className="flex flex-col justify-between gap-2 border-b border-border pb-4 sm:flex-row sm:items-center">
                            <div>
                                <CardTitle className="flex items-center gap-2">
                                    <Terminal className="size-5 text-primary" />
                                    Generative Telemetry & Pipeline States
                                </CardTitle>
                                <CardDescription>
                                    Semantic color signaling for active AI
                                    workloads over the last 60 minutes.
                                </CardDescription>
                            </div>
                            <Badge variant="info" className="font-mono">
                                stream: active
                            </Badge>
                        </CardHeader>

                        <CardContent className="space-y-6 pt-2">
                            {/* Abstract Material AI Data Illustration (SVG) */}
                            <div className="relative overflow-hidden rounded-[8px] border border-border bg-secondary/70 p-4">
                                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                                    <div className="flex items-center gap-4">
                                        <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                                            <span className="size-2.5 rounded-full bg-primary" />
                                            Processing (#4285F4)
                                        </span>
                                        <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                                            <span className="size-2.5 rounded-full bg-success" />
                                            Confidence (#34A853)
                                        </span>
                                        <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                                            <span className="size-2.5 rounded-full bg-info" />
                                            Vector Cache (#00BCD4)
                                        </span>
                                    </div>
                                    <span className="font-mono text-xs text-muted-foreground">
                                        window: 60m · step: 1m
                                    </span>
                                </div>

                                <svg
                                    viewBox="0 0 640 160"
                                    className="h-36 w-full overflow-visible"
                                    role="img"
                                    aria-label="Inference throughput and confidence curve"
                                >
                                    <defs>
                                        <linearGradient
                                            id="materialBlueGrad"
                                            x1="0"
                                            y1="0"
                                            x2="0"
                                            y2="1"
                                        >
                                            <stop
                                                offset="0%"
                                                stopColor="#4285F4"
                                                stopOpacity="0.28"
                                            />
                                            <stop
                                                offset="100%"
                                                stopColor="#4285F4"
                                                stopOpacity="0.0"
                                            />
                                        </linearGradient>
                                        <linearGradient
                                            id="materialCyanGrad"
                                            x1="0"
                                            y1="0"
                                            x2="0"
                                            y2="1"
                                        >
                                            <stop
                                                offset="0%"
                                                stopColor="#00BCD4"
                                                stopOpacity="0.2"
                                            />
                                            <stop
                                                offset="100%"
                                                stopColor="#00BCD4"
                                                stopOpacity="0.0"
                                            />
                                        </linearGradient>
                                    </defs>

                                    {/* Horizontal Grid Lines */}
                                    <line
                                        x1="0"
                                        y1="30"
                                        x2="640"
                                        y2="30"
                                        stroke="currentColor"
                                        className="text-border"
                                        strokeDasharray="4 4"
                                    />
                                    <line
                                        x1="0"
                                        y1="80"
                                        x2="640"
                                        y2="80"
                                        stroke="currentColor"
                                        className="text-border"
                                        strokeDasharray="4 4"
                                    />
                                    <line
                                        x1="0"
                                        y1="130"
                                        x2="640"
                                        y2="130"
                                        stroke="currentColor"
                                        className="text-border"
                                        strokeDasharray="4 4"
                                    />

                                    {/* Cyan Area & Line */}
                                    <path
                                        d="M0,125 C90,115 160,95 240,100 C320,105 400,65 490,72 C560,78 600,52 640,48 L640,155 L0,155 Z"
                                        fill="url(#materialCyanGrad)"
                                    />
                                    <path
                                        d="M0,125 C90,115 160,95 240,100 C320,105 400,65 490,72 C560,78 600,52 640,48"
                                        fill="none"
                                        stroke="#00BCD4"
                                        strokeWidth="2"
                                    />

                                    {/* Primary Blue Area & Line */}
                                    <path
                                        d="M0,105 C80,88 150,55 240,64 C330,72 410,32 500,38 C570,42 605,22 640,18 L640,155 L0,155 Z"
                                        fill="url(#materialBlueGrad)"
                                    />
                                    <path
                                        d="M0,105 C80,88 150,55 240,64 C330,72 410,32 500,38 C570,42 605,22 640,18"
                                        fill="none"
                                        stroke="#4285F4"
                                        strokeWidth="2.5"
                                    />

                                    {/* Supporting Green Confidence Line */}
                                    <path
                                        d="M0,45 C120,42 220,38 340,35 C450,33 540,28 640,26"
                                        fill="none"
                                        stroke="#34A853"
                                        strokeWidth="2"
                                        strokeDasharray="6 4"
                                    />

                                    {/* Highlight Data Points */}
                                    <circle
                                        cx="240"
                                        cy="64"
                                        r="4"
                                        fill="#4285F4"
                                    />
                                    <circle
                                        cx="500"
                                        cy="38"
                                        r="4"
                                        fill="#4285F4"
                                    />
                                    <circle
                                        cx="640"
                                        cy="18"
                                        r="5"
                                        fill="#34A853"
                                    />
                                </svg>
                            </div>

                            {/* Active Pipelines List */}
                            <div className="space-y-3">
                                <div className="flex items-center justify-between">
                                    <h3 className="text-sm font-medium tracking-[0.01em] text-muted-foreground">
                                        Active Execution Pipelines
                                    </h3>
                                    <span className="font-mono text-xs text-muted-foreground">
                                        3 endpoints online
                                    </span>
                                </div>

                                <div className="divide-y divide-border rounded-[8px] border border-border bg-card">
                                    {activePipelines.map((pipeline) => (
                                        <div
                                            key={pipeline.id}
                                            className="flex flex-col justify-between gap-3 p-4 transition-colors duration-200 hover:bg-secondary/60 sm:flex-row sm:items-center"
                                        >
                                            <div className="space-y-1">
                                                <div className="flex items-center gap-2.5">
                                                    <span className="font-bold text-foreground">
                                                        {pipeline.name}
                                                    </span>
                                                    <Badge
                                                        variant={
                                                            pipeline.statusVariant
                                                        }
                                                    >
                                                        {pipeline.status}
                                                    </Badge>
                                                </div>
                                                <div className="flex flex-wrap items-center gap-3 font-mono text-xs text-muted-foreground">
                                                    <span>
                                                        id: {pipeline.id}
                                                    </span>
                                                    <span>·</span>
                                                    <span>
                                                        model: {pipeline.model}
                                                    </span>
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-4 font-mono text-xs">
                                                <div className="rounded-[8px] border border-border bg-secondary px-2.5 py-1 text-foreground">
                                                    {pipeline.tokensPerSec}
                                                </div>
                                                <div className="rounded-[8px] border border-border bg-secondary px-2.5 py-1 text-muted-foreground">
                                                    {pipeline.latency}
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Right Column (5 cols): AI Response Synthesis Shimmer & Quick Controls */}
                    <div className="flex flex-col gap-6 lg:col-span-5">
                        <Card
                            style={{ animationDelay: '400ms' }}
                            className="animate-material-in"
                        >
                            <CardHeader className="border-b border-border pb-4">
                                <CardTitle className="flex items-center gap-2">
                                    <Sparkles className="size-5 text-primary" />
                                    Live Synthesis Buffer
                                </CardTitle>
                                <CardDescription>
                                    Adaptive shimmer skeleton state while
                                    streaming structured output tokens.
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-4 pt-2">
                                <div className="space-y-3 rounded-[8px] border border-border bg-secondary/50 p-4">
                                    <div className="flex items-center justify-between">
                                        <span className="font-mono text-xs font-medium text-primary">
                                            stream_chunk #042
                                        </span>
                                        <Badge variant="default">
                                            Streaming
                                        </Badge>
                                    </div>
                                    <p className="text-sm leading-relaxed text-foreground">
                                        validating schema constraints for batch
                                        payload{' '}
                                        <code className="rounded bg-primary/10 px-1.5 py-0.5 text-xs text-primary">
                                            dkpp_dataset_2026_q4
                                        </code>
                                        ...
                                    </p>
                                    <div className="space-y-2 pt-1">
                                        <Skeleton className="h-3.5 w-11/12" />
                                        <Skeleton className="h-3.5 w-4/5" />
                                        <Skeleton className="h-3.5 w-3/5" />
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-3 font-mono text-xs">
                                    <div className="rounded-[8px] border border-border bg-card p-3">
                                        <span className="block text-muted-foreground">
                                            CONTEXT CACHE
                                        </span>
                                        <span className="mt-1 block text-base font-bold text-foreground">
                                            128,000 tok
                                        </span>
                                    </div>
                                    <div className="rounded-[8px] border border-border bg-card p-3">
                                        <span className="block text-muted-foreground">
                                            TEMPERATURE
                                        </span>
                                        <span className="mt-1 block text-base font-bold text-foreground">
                                            0.20 (deterministic)
                                        </span>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>

                        <Card
                            style={{ animationDelay: '480ms' }}
                            className="animate-material-in"
                        >
                            <CardHeader className="border-b border-border pb-4">
                                <CardTitle className="flex items-center gap-2">
                                    <Layers className="size-5 text-primary" />
                                    Workspace Controls
                                </CardTitle>
                                <CardDescription>
                                    Direct access to account authentication,
                                    passkeys, and theme preferences.
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="grid gap-2.5 pt-2">
                                <Link
                                    href={spatialMapsIndex()}
                                    className="group flex items-center justify-between rounded-[8px] border border-border bg-card p-3.5 transition-all duration-200 hover:border-primary/40 hover:bg-primary/5"
                                >
                                    <div className="flex items-center gap-3">
                                        <div className="flex size-9 items-center justify-center rounded-[8px] bg-[#34A853]/12 text-[#34A853]">
                                            <Layers className="size-4" />
                                        </div>
                                        <div>
                                            <p className="text-sm font-semibold text-foreground">
                                                Kelola Peta Spasial LP2B & LSD
                                            </p>
                                            <p className="text-xs text-muted-foreground">
                                                Unggah pemutakhiran GeoJSON
                                                tahunan LP2B dan LSD
                                            </p>
                                        </div>
                                    </div>
                                    <ArrowUpRight className="size-4 text-muted-foreground transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary" />
                                </Link>

                                <Link
                                    href={editProfile()}
                                    className="group flex items-center justify-between rounded-[8px] border border-border bg-card p-3.5 transition-all duration-200 hover:border-primary/40 hover:bg-primary/5"
                                >
                                    <div className="flex items-center gap-3">
                                        <div className="flex size-9 items-center justify-center rounded-[8px] bg-primary/10 text-primary">
                                            <Database className="size-4" />
                                        </div>
                                        <div>
                                            <p className="text-sm font-semibold text-foreground">
                                                Profile & Identity
                                            </p>
                                            <p className="text-xs text-muted-foreground">
                                                Update operator name and
                                                verified email
                                            </p>
                                        </div>
                                    </div>
                                    <ArrowUpRight className="size-4 text-muted-foreground transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary" />
                                </Link>

                                <Link
                                    href={editSecurity()}
                                    className="group flex items-center justify-between rounded-[8px] border border-border bg-card p-3.5 transition-all duration-200 hover:border-primary/40 hover:bg-primary/5"
                                >
                                    <div className="flex items-center gap-3">
                                        <div className="flex size-9 items-center justify-center rounded-[8px] bg-[#34A853]/12 text-[#34A853]">
                                            <KeyRound className="size-4" />
                                        </div>
                                        <div>
                                            <p className="text-sm font-semibold text-foreground">
                                                Passkeys & 2FA Security
                                            </p>
                                            <p className="text-xs text-muted-foreground">
                                                Biometric sign-in and TOTP
                                                recovery codes
                                            </p>
                                        </div>
                                    </div>
                                    <ArrowUpRight className="size-4 text-muted-foreground transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary" />
                                </Link>

                                <Link
                                    href={editAppearance()}
                                    className="group flex items-center justify-between rounded-[8px] border border-border bg-card p-3.5 transition-all duration-200 hover:border-primary/40 hover:bg-primary/5"
                                >
                                    <div className="flex items-center gap-3">
                                        <div className="flex size-9 items-center justify-center rounded-[8px] bg-[#FBBC05]/18 text-[#B06000] dark:text-[#FDD663]">
                                            <Sliders className="size-4" />
                                        </div>
                                        <div>
                                            <p className="text-sm font-semibold text-foreground">
                                                Material AI Theme Mode
                                            </p>
                                            <p className="text-xs text-muted-foreground">
                                                Switch between Light, Dark
                                                Charcoal, or System
                                            </p>
                                        </div>
                                    </div>
                                    <ArrowUpRight className="size-4 text-muted-foreground transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary" />
                                </Link>
                            </CardContent>
                        </Card>
                    </div>
                </section>

                {/* Empty State Component Section (Following DESIGN.md Empty States rule) */}
                <section
                    style={{ animationDelay: '560ms' }}
                    className="animate-material-in"
                >
                    <EmptyState
                        icon={Cpu}
                        title="No custom fine-tuned adapters deployed"
                        description="Register a domain-specific LoRA adapter or evaluation dataset to benchmark custom responses against the base Material AI model."
                        action={
                            <Button asChild>
                                <Link href={editProfile()}>
                                    <Plus className="size-4" />
                                    Register Model Adapter
                                </Link>
                            </Button>
                        }
                    />
                </section>
            </div>
        </>
    );
}

Dashboard.layout = {
    breadcrumbs: [
        {
            title: 'Dashboard',
            href: dashboard(),
        },
    ],
};
