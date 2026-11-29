import { getTranslations } from "next-intl/server";
import { Callout, SandboxPill } from "@/components/ui/primitives";
import { TesterPicker, type PickerGroup } from "@/features/auth/client/tester-picker";
import { LoadError } from "@/features/common/states";
import { LocaleSwitch, SignOutButton } from "@/features/shell/client/shell-client";
import { redirect } from "@/i18n/navigation";
import { listTestablePeople } from "@/server/auth/tester";
import { load, requireSession } from "@/server/page";

/**
 * "Test as…" (DEC-044): the sandbox tester chooses which demo person to act as. Anyone else is
 * sent home; outside sandbox mode the tester has no session at all.
 */
export default async function TestAsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { deps, session, locale } = await requireSession((await params).locale);
  if (!session.tester) redirect({ href: "/", locale });
  const t = await getTranslations({ locale });
  const result = await load(() => listTestablePeople(deps));
  const arabic = locale === "ar";
  const actingId = session.tester?.choosing ? null : session.person.id;

  const groups = new Map<string, PickerGroup>();
  if (result.ok) {
    for (const person of result.data) {
      for (const membership of person.memberships) {
        const title = arabic ? membership.organisationAr : membership.organisation;
        const key = `${membership.kind}-${membership.organisation}`;
        const group = groups.get(key) ?? { key: key.replace(/[^A-Za-z0-9]+/g, "-"), title, kind: t(membership.kind === "BANK" ? "nav.context.bankWorkspace" : "nav.context.corporateWorkspace"), people: [] };
        group.people.push({
          id: person.id,
          name: arabic ? (person.nameAr ?? person.name) : person.name,
          handle: person.email.split("@")[0] ?? person.email,
          roles: membership.roles.map((role) => t(`auth.roles.${role}` as Parameters<typeof t>[0])),
          detail: membership.branch ? t("auth.tester.branch", { code: membership.branch }) : null,
          current: person.id === actingId,
        });
        groups.set(key, group);
      }
    }
  }
  // Bank workspaces first, then companies; each group in a stable order.
  const ordered = [...groups.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, group]) => group);

  return (
    <div className="pt-safe pb-safe mx-auto flex min-h-dvh w-full max-w-3xl flex-col gap-5 px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h1 className="text-xl">{t("auth.tester.title")}</h1>
          <SandboxPill label={t("common.sandbox.short")} />
        </div>
        <div className="flex items-center gap-1">
          <LocaleSwitch label={t("common.labels.language")} />
          <SignOutButton />
        </div>
      </div>
      <Callout tone="sandbox" title={t("auth.tester.signedInAs", { name: arabic ? (session.tester?.nameAr ?? session.tester?.name ?? "") : (session.tester?.name ?? "") })}>
        <p>{t("auth.tester.intro")}</p>
      </Callout>
      {result.ok ? <TesterPicker groups={ordered} /> : <LoadError code={result.code} reference={result.reference} />}
    </div>
  );
}
