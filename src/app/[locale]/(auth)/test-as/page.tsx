import { getTranslations } from "next-intl/server";
import { SandboxPill } from "@/components/ui/primitives";
import { TesterPicker, type PickerGroup, type PickerJourney, type PickerPerson, type PickerReturn } from "@/features/auth/client/tester-picker";
import { TESTER_JOURNEYS } from "@/features/auth/tester-journeys";
import { LoadError } from "@/features/common/states";
import { LocaleSwitch, SignOutButton } from "@/features/shell/client/shell-client";
import { redirect } from "@/i18n/navigation";
import { listTestablePeople } from "@/server/auth/tester";
import { load, requireSession } from "@/server/page";

/** A path inside this application to go back to after switching; anything else is ignored. */
function safeReturnPath(value: string | string[] | undefined): string | null {
  const path = Array.isArray(value) ? value[0] : value;
  if (!path || !path.startsWith("/") || path.startsWith("//") || path.length > 300) return null;
  if (!/^\/[A-Za-z0-9\-._~/%?=&]*$/.test(path) || /^\/(test-as|login|select-workspace)(\/|\?|$)/.test(path)) return null;
  return path;
}

/**
 * "Test as…" (DEC-044): the sandbox tester chooses whose access to use, by workflow step or from
 * the directory. Anyone else is sent home; outside sandbox mode the tester has no session at all.
 */
export default async function TestAsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { deps, session, locale } = await requireSession((await params).locale);
  if (!session.tester) redirect({ href: "/", locale });
  const tester = session.tester as NonNullable<typeof session.tester>;
  const t = await getTranslations({ locale });
  const result = await load(() => listTestablePeople(deps));
  const arabic = locale === "ar";
  const actingId = tester.choosing ? null : session.person.id;
  const from = safeReturnPath((await searchParams).from);
  const returnTo: PickerReturn =
    from && session.context ? { path: from, workspace: session.context.workspace, corporateId: session.context.corporateId } : null;

  const groups = new Map<string, PickerGroup>();
  const byHandle = new Map<string, PickerPerson>();
  if (result.ok) {
    for (const person of result.data) {
      for (const membership of person.memberships) {
        const organisation = arabic ? membership.organisationAr : membership.organisation;
        const key = `${membership.kind}-${membership.organisation}`;
        const entry: PickerPerson = {
          id: person.id,
          name: arabic ? (person.nameAr ?? person.name) : person.name,
          handle: person.email.split("@")[0] ?? person.email,
          roles: membership.roles.map((role) => t(`auth.roles.${role}` as Parameters<typeof t>[0])),
          detail: membership.branch ? t("auth.tester.branch", { code: membership.branch }) : null,
          organisation,
          current: person.id === actingId,
        };
        const group = groups.get(key) ?? {
          key: key.replace(/[^A-Za-z0-9]+/g, "-"),
          title: organisation,
          kind: t(membership.kind === "BANK" ? "nav.context.bankWorkspace" : "nav.context.corporateWorkspace"),
          people: [],
        };
        group.people.push(entry);
        groups.set(key, group);
        if (!byHandle.has(entry.handle)) byHandle.set(entry.handle, entry);
      }
    }
  }
  // Bank workspaces first, then companies, each in a stable order.
  const directory = [...groups.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, group]) => group);
  const journeys: PickerJourney[] = TESTER_JOURNEYS.map((journey) => ({
    key: journey.key,
    title: t(`auth.tester.journeys.${journey.key}.title` as Parameters<typeof t>[0]),
    steps: journey.steps
      .map((step) => ({
        key: step.key,
        label: t(`auth.tester.journeys.${journey.key}.${step.key}` as Parameters<typeof t>[0]),
        people: step.handles.map((handle) => byHandle.get(handle)).filter((person): person is PickerPerson => person !== undefined),
      }))
      .filter((step) => step.people.length > 0),
  })).filter((journey) => journey.steps.length > 0);
  const current = actingId ? ([...byHandle.values()].find((person) => person.id === actingId) ?? null) : null;
  const testerName = arabic ? (tester.nameAr ?? tester.name) : tester.name;

  return (
    <div className="pt-safe pb-safe mx-auto flex min-h-dvh w-full max-w-5xl flex-col gap-6 px-4 py-6 sm:py-8">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl">{t("auth.tester.title")}</h1>
            <SandboxPill label={t("common.sandbox.short")} />
          </div>
          <p className="max-w-2xl text-muted">{t("auth.tester.subtitle", { name: testerName })}</p>
          <p className="max-w-2xl text-sm text-muted">{t("auth.tester.intro")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-1">
          <LocaleSwitch label={t("common.labels.language")} />
          <SignOutButton />
        </div>
      </header>
      {result.ok ? (
        <TesterPicker journeys={journeys} groups={directory} current={current} returnTo={returnTo} />
      ) : (
        <LoadError code={result.code} reference={result.reference} />
      )}
    </div>
  );
}
