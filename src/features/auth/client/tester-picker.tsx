"use client";

import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { ProblemAlert, useCommand } from "@/components/command";
import { broadcastSession } from "@/features/shell/client/session-guard";
import { Link, useRouter } from "@/i18n/navigation";

export type PickerPerson = { id: string; name: string; handle: string; roles: string[]; detail: string | null; organisation: string; current: boolean };
export type PickerGroup = { key: string; title: string; kind: string; people: PickerPerson[] };
export type PickerJourney = { key: string; title: string; steps: Array<{ key: string; label: string; people: PickerPerson[] }> };
/** Where the tester was, and in which workspace, when they asked to switch. */
export type PickerReturn = { path: string; workspace: "CORPORATE" | "BANK"; corporateId: string | null } | null;

function Initial({ name, strong = false }: { name: string; strong?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`grid size-9 shrink-0 place-items-center rounded-full text-sm font-semibold ${strong ? "bg-sandbox text-white" : "bg-sandbox-soft text-sandbox"}`}
    >
      {Array.from(name.trim())[0] ?? "?"}
    </span>
  );
}

/**
 * Sandbox tester (DEC-044): choose whose access to use. Workflows come first — each step offers
 * the people who can take it — and the directory below (or a search) reaches anyone. The server
 * decides what the chosen person may do; this screen only starts the switch. When the new person
 * works in the same workspace, the tester goes back to the page they left.
 */
export function TesterPicker({ journeys, groups, current, returnTo }: { journeys: PickerJourney[]; groups: PickerGroup[]; current: PickerPerson | null; returnTo: PickerReturn }) {
  const t = useTranslations("auth.tester");
  const router = useRouter();
  const command = useCommand();
  const [filter, setFilter] = useState("");
  const [choosing, setChoosing] = useState<string | null>(null);
  const needle = filter.trim().toLocaleLowerCase();

  const found = useMemo(() => {
    if (!needle) return groups;
    return groups
      .map((group) => ({
        ...group,
        people: group.people.filter((person) => [person.name, person.handle, group.title, ...person.roles].some((text) => text.toLocaleLowerCase().includes(needle))),
      }))
      .filter((group) => group.people.length > 0);
  }, [needle, groups]);
  const foundCount = found.reduce((sum, group) => sum + group.people.length, 0);

  async function choose(person: PickerPerson, slot: string) {
    setChoosing(slot);
    const result = await command.run<{ home: string; context: { workspace: "CORPORATE" | "BANK"; corporateId: string | null } | null }>(
      "/session/tester/act-as",
      { body: { personId: person.id } },
      { refresh: false },
    );
    if (!result.ok) {
      setChoosing(null);
      return;
    }
    // Other tabs must drop whatever they show for the previous person (PWA-06).
    broadcastSession("context-changed");
    const next = result.data?.context;
    const samePlace = returnTo && next && next.workspace === returnTo.workspace && next.corporateId === returnTo.corporateId;
    router.replace(samePlace ? returnTo.path : (result.data?.home ?? "/"));
    router.refresh();
  }

  // The spoken name starts with "Test as" and then reads exactly what is visible (WCAG 2.5.3).
  const personButton = (person: PickerPerson, slot: string, testId: string, compact: boolean) => (
    <button
      key={slot}
      type="button"
      disabled={command.pending}
      onClick={() => choose(person, slot)}
      aria-current={person.current ? "true" : undefined}
      data-testid={testId}
      className={`group flex min-h-12 w-full flex-wrap items-center gap-x-3 gap-y-1 rounded-[10px] border px-3 py-2 text-start transition-colors disabled:opacity-60 ${
        person.current ? "border-sandbox bg-sandbox-soft" : "border-border bg-surface hover:border-sandbox hover:bg-sandbox-soft/50"
      }`}
    >
      <Initial name={person.name} strong={person.current} />
      {/* With large text on a narrow phone the name drops below the initial instead of collapsing. */}
      <span className="min-w-[min(7rem,100%)] flex-1 leading-snug">
        <span className="sr-only">{t("actAsPrefix")} </span>
        <span className="flex flex-wrap items-center gap-x-2">
          <bdi className="font-semibold">{person.name}</bdi>
          {person.current ? <span className="text-xs font-semibold text-sandbox">{t("youAreHere")}</span> : null}
        </span>
        <span className="block text-sm text-muted">
          {compact ? person.roles.join(" · ") : (
            <>
              <bdi dir="ltr" className="font-mono text-[0.85em] break-all">{person.handle}</bdi> · {person.roles.join(" · ")}
              {person.detail ? ` · ${person.detail}` : ""}
            </>
          )}
        </span>
      </span>
      <span aria-hidden="true" className={`shrink-0 text-sm font-semibold text-sandbox ${choosing === slot ? "" : "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"}`}>
        {choosing === slot ? "…" : "→"}
      </span>
    </button>
  );

  return (
    <div className="flex flex-col gap-6">
      <ProblemAlert failure={command.failure} onCheck={command.checkServer} />

      {current ? (
        <section aria-label={t("actingNow")} className="flex flex-wrap items-center gap-3 rounded-[12px] border border-sandbox/30 bg-sandbox-soft px-4 py-3">
          <Initial name={current.name} strong />
          <p className="min-w-0 flex-1 leading-snug">
            <span className="block text-xs font-semibold uppercase tracking-wide text-sandbox">{t("actingNow")}</span>
            <bdi className="font-semibold">{current.name}</bdi>
            <span className="text-sm text-muted"> · {current.roles.join(" · ")} · <bdi>{current.organisation}</bdi></span>
          </p>
          <Link href={returnTo?.path ?? "/"} className="min-touch inline-flex items-center rounded-lg border border-sandbox/40 bg-surface px-3 text-sm font-semibold text-sandbox hover:bg-sandbox-soft" data-testid="tester-back">
            {t("backToPlace")}
          </Link>
        </section>
      ) : null}

      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold">{t("search")}</span>
        <input
          type="search"
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
          className="min-touch rounded-[10px] border border-border-strong bg-surface px-3 text-base focus-visible:border-sandbox"
          data-testid="tester-search"
          autoComplete="off"
          enterKeyHint="search"
        />
      </label>

      {needle ? null : (
        <section aria-labelledby="tester-workflows" className="flex flex-col gap-3">
          <div>
            <h2 id="tester-workflows" className="text-lg">{t("workflows")}</h2>
            <p className="text-sm text-muted">{t("workflowsHint")}</p>
          </div>
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {journeys.map((journey) => (
              <article key={journey.key} className="rounded-[12px] border border-border bg-surface p-4" data-journey={journey.key}>
                <h3 className="mb-3 font-semibold">{journey.title}</h3>
                <ol className="flex flex-col gap-3">
                  {journey.steps.map((step, index) => (
                    <li key={step.key} className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1.5">
                      <span aria-hidden="true" className="mt-0.5 grid size-6 place-items-center rounded-full border border-sandbox/40 text-xs font-semibold text-sandbox tabular">
                        {index + 1}
                      </span>
                      <p className="text-sm font-medium">{step.label}</p>
                      <div className="col-start-2 flex min-w-0 flex-col gap-1.5">
                        {step.people.map((person) =>
                          personButton(person, `${step.key}-${person.handle}`, `step-${step.key}-${person.handle}`, true),
                        )}
                      </div>
                    </li>
                  ))}
                </ol>
              </article>
            ))}
          </div>
        </section>
      )}

      <section aria-labelledby="tester-everyone" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="tester-everyone" className="text-lg">{t("everyone")}</h2>
          {needle ? <p className="text-sm text-muted" role="status">{t("found", { count: foundCount })}</p> : null}
        </div>
        {found.map((group) => (
          <div key={group.key} className="flex flex-col gap-1.5">
            <h3 className="flex flex-wrap items-baseline gap-2 text-sm">
              <bdi className="font-semibold">{group.title}</bdi>
              <span className="text-muted">{group.kind}</span>
            </h3>
            <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {group.people.map((person) => (
                <li key={`${group.key}-${person.id}`}>{personButton(person, `${group.key}-${person.id}`, `test-as-${person.handle}`, false)}</li>
              ))}
            </ul>
          </div>
        ))}
      </section>
    </div>
  );
}
