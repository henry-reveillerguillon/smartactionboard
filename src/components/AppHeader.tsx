import { cn } from '@/lib/utils';
import type { ReactNode } from 'react';

function titleCase(str: string) {
  return str.replace(/\b\w/g, (c) => c.toUpperCase());
}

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
    <header
      className={cn(
        'safe-top px-5 pb-4 pt-4 bg-gradient-to-b from-card to-card/80 border-b border-border/60 backdrop-blur-sm',
        className,
      )}
    >
      <div className="w-full">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
          <div className="flex items-center gap-3 min-w-0">
            {left ? <div className="shrink-0">{left}</div> : null}

            <div className="min-w-0 flex-1">
              {eyebrow ? (
                <p className="text-[10px] font-semibold uppercase tracking-widest text-primary/60 mb-0.5">
                  {eyebrow}
                </p>
              ) : null}
              <h1 className="text-base font-bold text-foreground truncate tracking-tight">
                {titleCase(title)}
              </h1>
              {subtitle ? (
                <p className="text-xs text-muted-foreground mt-0.5 truncate">
                  {titleCase(subtitle)}
                </p>
              ) : null}

              {chips ? (
                <div className="mt-2 flex flex-wrap items-center gap-2">{chips}</div>
              ) : null}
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
