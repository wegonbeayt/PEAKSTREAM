import { Fragment, type ReactNode } from "react";
import { Star } from "lucide-react";
import { Badge, Button, Tabs, TabsList, TabsTrigger } from "@fishy/ui";

export function SectionHeading({
  title,
  eyebrow,
  actions,
  id
}: {
  title: ReactNode;
  eyebrow?: string;
  actions?: ReactNode;
  id?: string;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end gap-x-4 gap-y-3 sm:flex-nowrap">
      <div className="min-w-0">
        {eyebrow ? <p className="eyebrow mb-2">{eyebrow}</p> : null}
        <h2 id={id} className="section-title truncate">
          {title}
        </h2>
      </div>
      <span className="section-rule" aria-hidden="true" />
      {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function SegmentedControl<T extends string>({
  label,
  value,
  options,
  onChange
}: {
  label: string;
  value: T;
  options: ReadonlyArray<{ value: T; label: string }>;
  onChange: (value: T) => void;
}) {
  return (
    <Tabs value={value} onValueChange={(next) => onChange(next as T)} className="max-w-full">
      <TabsList aria-label={label} className="max-w-full justify-start overflow-x-auto">
        {options.map((option) => (
          <TabsTrigger key={option.value} value={option.value} className="flex-none">
            {option.label}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}

export function TitleChips({
  score,
  year,
  items = []
}: {
  score?: number;
  year?: number;
  items?: string[];
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {score !== undefined && score > 0 ? (
        <Badge className="h-7 px-3 text-[0.8125rem] font-bold">
          <Star className="fill-current" aria-hidden="true" />
          {score.toFixed(1)}
        </Badge>
      ) : null}
      {year ? (
        <Badge
          variant="outline"
          className="h-7 border-foreground/25 bg-background/40 px-3 text-[0.8125rem] font-bold"
        >
          {year}
        </Badge>
      ) : null}
      {items.map((item) => (
        <Badge
          key={item}
          variant="outline"
          className="h-7 border-foreground/20 bg-background/40 px-3 text-[0.8125rem] font-medium"
        >
          {item}
        </Badge>
      ))}
    </div>
  );
}

export function MetaLine({ parts }: { parts: ReactNode[] }) {
  return (
    <p className="mt-1 flex min-w-0 items-center gap-1.5 overflow-hidden text-xs whitespace-nowrap text-muted-foreground">
      {parts.filter(Boolean).map((part, index) => (
        <Fragment key={index}>
          {index > 0 ? (
            <span className="text-muted-foreground/60" aria-hidden="true">
              ·
            </span>
          ) : null}
          <span>{part}</span>
        </Fragment>
      ))}
    </p>
  );
}

export function ScoreLabel({ score }: { score: number }) {
  return (
    <span className="inline-flex items-center gap-1 font-bold text-foreground">
      <Star className="h-3 w-3 fill-current" aria-hidden="true" />
      {score.toFixed(1)}
    </span>
  );
}

export function PosterSkeleton({ className = "" }: { className?: string }) {
  return (
    <div
      className={`poster-skeleton block aspect-2/3 min-w-0 rounded-xl bg-card/80 ${className}`}
      aria-hidden="true"
    />
  );
}

export function RailSkeleton({ count = 8 }: { count?: number }) {
  return (
    <section className="py-5 pb-9 sm:py-7 sm:pb-12" aria-hidden="true">
      <div className="page-shell-wide">
        <div className="poster-skeleton mb-5 h-8 w-48 rounded-lg" />
        <div className="flex gap-5 overflow-hidden">
          {Array.from({ length: count }).map((_, index) => (
            <div
              key={index}
              className="poster-skeleton aspect-video w-[72vw] max-w-95 shrink-0 rounded-xl bg-card/80 sm:w-80 xl:w-95"
            />
          ))}
        </div>
      </div>
    </section>
  );
}

type GridSkeletonVariant = "grid" | "library" | "picks";

const gridSkeletonClassName =
  "grid min-w-0 grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6";

function SkeletonGrid({
  count,
  className = gridSkeletonClassName
}: {
  count: number;
  className?: string;
}) {
  return (
    <div className={className}>
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="min-w-0">
          <PosterSkeleton className="w-full" />
          <div className="mt-3 space-y-2">
            <div className="poster-skeleton h-4 w-3/4 rounded-md" />
            <div className="poster-skeleton h-3 w-1/2 rounded-md" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function GridSkeleton({
  count = 12,
  variant = "grid",
  className = gridSkeletonClassName
}: {
  count?: number;
  variant?: GridSkeletonVariant;
  className?: string;
}) {
  if (variant === "picks") {
    return (
      <div aria-hidden="true">
        <div className="page-intro">
          <div className="poster-skeleton h-10 w-32 rounded-xl border border-border/55 bg-card/60 sm:h-11 sm:w-40" />
        </div>
        <div className="space-y-10 sm:space-y-12">
          {Array.from({ length: 3 }).map((_, index) => (
            <section
              key={index}
              className="min-w-0"
            >
              <div className="poster-skeleton mb-5 h-8 w-40 rounded-lg" />
              <SkeletonGrid
                count={Math.max(count, 20)}
                className={`${gridSkeletonClassName} gap-y-8 sm:gap-y-9 lg:gap-x-5 2xl:grid-cols-7 2xl:gap-x-6`}
              />
            </section>
          ))}
        </div>
      </div>
    );
  }

  if (variant === "library") {
    return (
      <div aria-hidden="true">
        <div className="page-intro">
          <div className="poster-skeleton h-10 w-40 rounded-xl border border-border/55 bg-card/60 sm:h-11 sm:w-48" />
          <div className="poster-skeleton h-10 w-24 shrink-0 self-end rounded-xl border border-border/55 bg-card/60 sm:self-auto" />
        </div>
        <div className="space-y-8">
          <section className="media-surface space-y-4 rounded-xl border-border/65 bg-card/55 p-4 sm:p-5">
            <div className="flex flex-wrap items-center gap-2">
              <div className="poster-skeleton h-9 w-20 rounded-xl border border-border/55 bg-card/60" />
              <div className="poster-skeleton h-9 w-24 rounded-xl border border-border/55 bg-card/60" />
              <div className="poster-skeleton h-9 w-28 rounded-xl border border-border/55 bg-card/60" />
            </div>
            <SkeletonGrid count={count} className={gridSkeletonClassName} />
          </section>
        </div>
      </div>
    );
  }

  return (
    <div aria-hidden="true">
      <SkeletonGrid count={count} className={className} />
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  action
}: {
  icon?: ReactNode;
  title: string;
  action?: ReactNode;
}) {
  return (
    <div
      data-fishy-empty-state
      className="empty-state flex min-h-64 items-center justify-center rounded-xl border border-border/70 bg-card/40 px-6 py-14 text-center"
    >
      <div className="max-w-sm space-y-3">
        {icon ? (
          <div className="mx-auto grid h-12 w-12 place-items-center rounded-full border border-foreground/15 bg-foreground/5 text-foreground/80">
            {icon}
          </div>
        ) : null}
        <p className="text-sm font-medium text-foreground">{title}</p>
        {action}
      </div>
    </div>
  );
}

export function PageHeader({
  title,
  count,
  description,
  actions
}: {
  title: string;
  count?: number;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <header data-fishy-page-header className="page-intro">
      <div className="min-w-0">
        <div>
          <h1 className="title-display text-[clamp(2.25rem,3.6vw,3.5rem)] text-foreground sm:max-w-4xl">
            {title}
          </h1>
        </div>
        {count !== undefined || description ? (
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
            {count !== undefined ? (
              <span className="whitespace-nowrap text-sm tabular-nums text-muted-foreground">
                {count.toLocaleString()} titles
              </span>
            ) : null}
            {description ? (
              <p className="max-w-xl text-sm leading-6 text-muted-foreground">{description}</p>
            ) : null}
          </div>
        ) : null}
      </div>
      {actions ? <div className="shrink-0 sm:self-center">{actions}</div> : null}
    </header>
  );
}

export function FilterBar({ children }: { children: ReactNode }) {
  return (
    <div data-fishy-filter-bar className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center">
      {children}
    </div>
  );
}

export function IconTooltipButton({
  label,
  children,
  className = "",
  ...props
}: React.ComponentProps<typeof Button> & { label: string }) {
  return (
    <Button
      aria-label={label}
      title={label}
      className={`min-h-11 min-w-11 ${className}`}
      {...props}
    >
      {children}
    </Button>
  );
}
