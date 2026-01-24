import { cn } from '@/lib/utils';
import type { ReactNode } from 'react';

export function AppHeader({
  title,
  subtitle,
  eyebrow,
  left,
  right,
  chips,
  className,
}: {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  left?: ReactNode;
  right?: ReactNode;
  chips?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn('safe-top px-5 pb-4 bg-card border-b border-border', className)}>
      <div className="mx-auto w-full max-w-5xl">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
          <div className="flex items-start gap-3 min-w-0">
            {left ? <div className="shrink-0 mt-0.5">{left}</div> : null}

            <div className="min-w-0 flex-1">
              {eyebrow ? (
                <p className="text-xs font-semibold tracking-wide text-muted-foreground">{eyebrow}</p>
              ) : null}
              <h1 className="text-xl font-bold text-foreground truncate">{title}</h1>
              {subtitle ? <p className="text-muted-foreground text-sm mt-0.5 truncate">{subtitle}</p> : null}

              {chips ? <div className="mt-2 flex flex-wrap items-center gap-2">{chips}</div> : null}
            </div>
          </div>

          {right ? (
            <div className="w-full sm:w-auto sm:shrink-0 min-w-0 flex justify-end">
              {right}
            </div>
          ) : null}
        </div>
      </div>
    </header>
  );
}
