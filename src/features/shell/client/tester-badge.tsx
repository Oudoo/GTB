"use client";

import { Link, usePathname } from "@/i18n/navigation";

/**
 * Sandbox tester (DEC-044): a visitor badge clipped to the top of every screen — whose access is
 * in use, their role and organisation, and the way to switch. "Switch person" carries the current
 * page, so a hand-over to someone in the same workspace comes back to it.
 */
export function TesterBadge({
  name,
  role,
  organisation,
  tag,
  actingLabel,
  switchLabel,
}: {
  name: string;
  role: string;
  organisation: string;
  tag: string;
  actingLabel: string;
  switchLabel: string;
}) {
  const pathname = usePathname();
  const here = pathname && pathname !== "/" ? `?from=${encodeURIComponent(pathname)}` : "";
  return (
    <div className="flex items-center gap-2.5 bg-sandbox-strong px-3 py-1 text-white sm:px-5" data-testid="tester-bar" data-acting={name}>
      <span className="hidden shrink-0 font-mono text-[11px] uppercase tracking-[0.14em] text-white/75 sm:inline">{tag}</span>
      <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full bg-white text-xs font-bold text-sandbox-strong">
        {Array.from(name.trim())[0] ?? "?"}
      </span>
      <p className="min-w-0 flex-1 truncate text-sm leading-tight">
        <span className="text-white/80">{actingLabel} </span>
        <bdi className="font-semibold">{name}</bdi>
        <span className="hidden text-white/80 md:inline">
          {" "}
          · {role} · <bdi>{organisation}</bdi>
        </span>
      </p>
      <Link
        href={`/test-as${here}`}
        className="min-touch inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white px-3.5 text-sm font-semibold text-sandbox-strong hover:bg-sandbox-soft"
        data-testid="switch-person"
      >
        <span aria-hidden="true">⇄</span>
        {switchLabel}
      </Link>
    </div>
  );
}
