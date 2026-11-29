"use client";

import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { ProblemAlert, useCommand } from "@/components/command";
import { Badge } from "@/components/ui/primitives";
import { broadcastSession } from "@/features/shell/client/session-guard";
import { useRouter } from "@/i18n/navigation";

export type PickerPerson = { id: string; name: string; handle: string; roles: string[]; detail: string | null; current: boolean };
export type PickerGroup = { key: string; title: string; kind: string; people: PickerPerson[] };

/**
 * Sandbox tester (DEC-044): choose the demo person to act as. The server decides what that
 * person may do; this list only starts the switch.
 */
export function TesterPicker({ groups }: { groups: PickerGroup[] }) {
  const t = useTranslations("auth.tester");
  const router = useRouter();
  const command = useCommand();
  const [filter, setFilter] = useState("");

  const visible = useMemo(() => {
    const needle = filter.trim().toLocaleLowerCase();
    if (!needle) return groups;
    return groups
      .map((group) => ({
        ...group,
        people: group.people.filter((person) =>
          [person.name, person.handle, group.title, ...person.roles].some((text) => text.toLocaleLowerCase().includes(needle)),
        ),
      }))
      .filter((group) => group.people.length > 0);
  }, [filter, groups]);

  async function choose(person: PickerPerson) {
    const result = await command.run<{ home: string }>("/session/tester/act-as", { body: { personId: person.id } }, { refresh: false });
    if (!result.ok) return;
    // Other tabs must drop whatever they show for the previous person (PWA-06).
    broadcastSession("context-changed");
    router.replace(result.data?.home ?? "/");
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-5">
      <ProblemAlert failure={command.failure} onCheck={command.checkServer} />
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold">{t("search")}</span>
        <input
          type="search"
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
          className="min-touch rounded-lg border border-border bg-surface px-3 text-base"
          data-testid="tester-search"
          autoComplete="off"
        />
      </label>
      {visible.length === 0 ? <p className="text-muted">{t("empty")}</p> : null}
      {visible.map((group) => (
        <section key={group.key} aria-labelledby={`group-${group.key}`} className="flex flex-col gap-2">
          <h2 id={`group-${group.key}`} className="flex flex-wrap items-baseline gap-2 text-base">
            <span>{group.title}</span>
            <span className="text-sm font-normal text-muted">{group.kind}</span>
          </h2>
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {group.people.map((person) => (
              <li key={`${group.key}-${person.id}`}>
                <button
                  type="button"
                  disabled={command.pending}
                  onClick={() => choose(person)}
                  aria-label={t("actAs", { name: person.name })}
                  data-testid={`test-as-${person.handle}`}
                  className="flex w-full min-h-16 flex-col items-start gap-1 rounded-[10px] border border-border bg-surface px-4 py-3 text-start hover:border-accent disabled:opacity-60"
                >
                  <span className="flex w-full flex-wrap items-center justify-between gap-2">
                    <bdi className="font-semibold">{person.name}</bdi>
                    {person.current ? <Badge tone="info">{t("current")}</Badge> : null}
                  </span>
                  <span className="text-sm text-muted">
                    <bdi dir="ltr" className="font-mono">{person.handle}</bdi> · {person.roles.join(" · ")}
                    {person.detail ? ` · ${person.detail}` : ""}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
