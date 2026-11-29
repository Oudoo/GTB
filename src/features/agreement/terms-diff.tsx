import type { ReactNode } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { getModule } from "@/contracts/modules";
import { Code, DataList, Money, type Column } from "@/components/ui/primitives";
import { accountLabel } from "@/lib/format";
import type { TermsChange } from "@/server/domain/agreements/diff";
import { parseTermsPath, reviewRows, type PathStep } from "./terms-diff-rows";

type AccountInfo = { id: string; name: string; nameAr: string; maskedNumber: string };

const MINOR_PATH = /(^|\.)(minor|[A-Za-z]*Minor)$/;
const DIGITS = /^(0|[1-9][0-9]{0,15})$/;

/**
 * Field-level differences between two immutable revisions (AGR-02), written as the reviewer
 * reads them: the service, the entry (limit, fee, approval band, account) and the field, in
 * the page's language. Amounts are exact LYD values, accounts the corporate's own labels, an
 * absent value an explicit dash — "removed" is never confused with "zero". The exact term path
 * stays on each row (`data-path`, tooltip) for anyone tracing it to the stored revision.
 *
 * A first revision has nothing to compare with: every term is new and the full terms are shown
 * in readable form next to it, so its list starts folded.
 */
export async function TermsDiff({ changes, accounts, firstRevision = false }: { changes: TermsChange[]; accounts: AccountInfo[]; firstRevision?: boolean }) {
  const t = await getTranslations();
  const locale = await getLocale();
  type Key = Parameters<typeof t>[0];
  const known = (key: string, fallback: string) => (t.has(key as Key) ? t(key as Key) : fallback);
  const accountLabels = new Map(accounts.map((account) => [account.id, accountLabel(locale === "ar" ? account.nameAr : account.name, account.maskedNumber)]));
  const account = (id: string | undefined) => (id ? (accountLabels.get(id) ?? id) : "");
  const typeName = (code: string | undefined) => (code ? known(`types.transactionType.${code}`, code) : "");
  const periodName = (code: string | undefined) => (code ? known(`types.period.${code}`, code) : "");
  const fieldName = (name: string) => known(`bank.diff.terms.fields.${name}`, name);
  const moduleName = (id: string | undefined) => {
    const definition = id ? getModule(id) : undefined;
    return (
      <>
        {definition ? (locale === "ar" ? definition.nameAr : definition.name) : id} <bdi dir="ltr">({id})</bdi>
      </>
    );
  };

  /** Limit keys are `scope/[transactionType/]metric/period` (see the diff's stable keys). */
  const limitEntry = (key: string | undefined) => {
    const parts = (key ?? "").split("/");
    const [type, period] = parts[0] === "TYPE" ? [parts[1], parts[3]] : [undefined, parts[2]];
    return `${t("bank.diff.terms.limit")} · ${type ? `${typeName(type)} · ` : ""}${periodName(period)}`;
  };

  /** What a row is about: the subject (service and entry) and the field that changed. */
  const describe = (steps: PathStep[]): { subject: ReactNode; field: string | null } | null => {
    const [top, second, third] = steps;
    if (!top) return null;
    switch (top.name) {
      case "segment":
        return { subject: t("corp.agreement.segment"), field: null };
      case "linkedAccounts":
        return { subject: <>{t("bank.diff.terms.linkedAccount")} · <bdi>{account(top.key)}</bdi></>, field: null };
      case "corporateLimits":
        return { subject: `${t("bank.diff.terms.companyLimit")} · ${periodName(top.key?.split("/")[1])}`, field: second ? fieldName(second.name) : null };
      case "userLimitEnvelope":
        return { subject: t("corp.agreement.userEnvelope"), field: second?.name === "perItemMinor" ? periodName("ITEM") : second?.name === "dailyMinor" ? periodName("DAY") : (second?.name ?? null) };
      case "depositPolicy": {
        const fields: Record<string, string> = { perDepositCapMinor: t("corp.agreement.perDepositCap"), managerThresholdMinor: t("corp.agreement.managerThreshold"), cashReviewThresholdMinor: t("bank.diff.terms.cashReview") };
        return { subject: t("corp.agreement.depositPolicy"), field: second ? (fields[second.name] ?? second.name) : null };
      }
      case "apiPlan":
        return { subject: t("bank.diff.terms.apiPlan"), field: second?.name === "perMinute" ? t("bank.diff.terms.perMinute") : second?.name === "perDay" ? t("bank.diff.terms.perDay") : (second?.name ?? null) };
      case "moduleTerms": {
        const service = moduleName(top.key);
        if (!second) return null;
        switch (second.name) {
          case "moduleId":
            return { subject: service, field: t("bank.diff.terms.serviceEnabled") };
          case "transactionTypes":
            return { subject: <>{service} · {typeName(second.key)}</>, field: t("bank.diff.terms.typeEnabled") };
          case "debitAccountIds":
            return { subject: <>{service} · <bdi>{account(second.key)}</bdi></>, field: t("corp.agreement.debitAccounts") };
          case "creditAccountIds":
            return { subject: <>{service} · <bdi>{account(second.key)}</bdi></>, field: t("corp.agreement.creditAccounts") };
          case "rowCap":
            return { subject: service, field: t("bank.diff.terms.rowCap") };
          case "limits":
            return { subject: <>{service} · {limitEntry(second.key)}</>, field: third ? fieldName(third.name) : null };
          case "feeRules":
            return { subject: <>{service} · {t("bank.diff.terms.fee")} · {typeName(second.key)}</>, field: third ? fieldName(third.name) : null };
          case "approvalBands": {
            const [type, from] = (second.key ?? "").split("/");
            return {
              subject: (
                <>
                  {service} · {t("bank.diff.terms.band")} · {typeName(type)} · {t("bank.diff.terms.from")} {from && DIGITS.test(from) ? <Money value={{ currency: "LYD", minor: from }} /> : from}
                </>
              ),
              field: third ? fieldName(third.name) : null,
            };
          }
          default:
            return { subject: service, field: fieldName(second.name) };
        }
      }
      default:
        return null;
    }
  };

  const value = (change: TermsChange, raw: string | null): ReactNode => {
    if (raw === null) return <span className="text-muted">—</span>;
    const leaf = parseTermsPath(change.path).at(-1)?.name;
    if (MINOR_PATH.test(change.path) && DIGITS.test(raw)) return <Money value={{ currency: "LYD", minor: raw }} />;
    if (raw === "true" || leaf === "moduleId") return <span aria-label={t("bank.diff.terms.serviceEnabled")}>✓</span>;
    if (leaf === "provenance") return known(`types.provenance.${raw}`, raw);
    if (leaf === "segment") return known(`types.segment.${raw}`, raw);
    if (leaf === "transactionType") return typeName(raw);
    if (leaf === "period") return periodName(raw);
    const label = accountLabels.get(raw);
    if (label) return <bdi>{label}</bdi>;
    if (/^\d+$/.test(raw)) return <bdi dir="ltr">{raw}</bdi>;
    return <Code>{raw}</Code>;
  };

  const rows = reviewRows(changes);
  const columns: Column<TermsChange>[] = [
    {
      key: "path",
      header: t("bank.diff.path"),
      primary: true,
      cell: (change) => {
        const about = describe(parseTermsPath(change.path));
        return (
          <span className="flex flex-col" data-path={change.path} title={change.path}>
            {about ? (
              <>
                <span className="font-medium">{about.subject}</span>
                {about.field ? <span className="text-xs text-muted">{about.field}</span> : null}
              </>
            ) : (
              <Code className="text-xs">{change.path}</Code>
            )}
          </span>
        );
      },
    },
    { key: "before", header: t("bank.diff.before"), cell: (change) => <span data-before>{value(change, change.before)}</span> },
    { key: "after", header: t("bank.diff.after"), cell: (change) => <span data-after className="font-semibold">{value(change, change.after)}</span> },
  ];
  const list = <DataList rows={rows} columns={columns} rowKey={(change) => change.path} caption={t("bank.diff.path")} empty={null} />;
  if (!firstRevision) return list;
  return (
    <div className="flex flex-col gap-3 p-4 sm:p-5" data-testid="first-revision-terms">
      <p className="text-sm text-muted">{t("bank.diff.firstNote")}</p>
      <details className="rounded-lg border border-border">
        <summary className="min-touch cursor-pointer px-4 py-2 font-semibold text-accent">{t("bank.diff.showAll", { count: rows.length })}</summary>
        {list}
      </details>
    </div>
  );
}

/** The number of rows {@link TermsDiff} shows, for the count next to its title. */
export function reviewRowCount(changes: readonly TermsChange[]): number {
  return reviewRows(changes).length;
}
