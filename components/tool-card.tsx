import type { ReactNode } from 'react';

export const toolInput =
  'w-full rounded-lg border bg-fd-background px-3 py-2 font-mono text-xs text-fd-foreground focus:outline-none focus:ring-2 focus:ring-fd-ring';
export const toolButton =
  'rounded-lg bg-fd-primary px-4 py-2 text-xs font-semibold text-fd-primary-foreground hover:opacity-90 disabled:opacity-50';
export const toolSecondaryButton =
  'rounded-lg border px-3 py-2 text-xs font-medium text-fd-foreground hover:bg-fd-muted disabled:opacity-50';
export const toolPanel = 'rounded-lg border bg-fd-background p-3 text-xs text-fd-foreground';

/** Frame shared by the interactive tools. */
export function ToolCard({ title, description, children }: { title: string; description: ReactNode; children: ReactNode }) {
  return (
    <div className="not-prose my-6 rounded-xl border bg-fd-card p-5 text-sm">
      <div className="mb-4 border-b pb-3">
        <h3 className="font-semibold text-fd-foreground">{title}</h3>
        <p className="text-xs text-fd-muted-foreground">{description}</p>
      </div>
      <div className="space-y-3">{children}</div>
    </div>
  );
}

export function ToolField({ id, label, error, children }: { id: string; label: string; error?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs font-medium text-fd-foreground">
        {label}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} className="mt-1 text-xs text-red-700 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}

export function ToolError({ children }: { children: ReactNode }) {
  return (
    <div
      role="alert"
      className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs break-words text-red-800 dark:text-red-400"
    >
      {children}
    </div>
  );
}
