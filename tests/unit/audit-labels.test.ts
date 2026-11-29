/**
 * Every audit event the server can write has a readable label in English and Arabic, so the
 * audit trail never shows a raw code such as `batch.uploaded` (found by the pre-handoff sweep of
 * the hosted demo, IMP-12). The audit page falls back to the raw code; this test keeps that
 * fallback unused.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { MESSAGES } from "@/i18n/messages";

type Tree = { [key: string]: Tree | string };

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sources(path);
    return /\.tsx?$/.test(entry.name) ? [readFileSync(path, "utf8")] : [];
  });
}

const SERVER = sources(join(process.cwd(), "src/server"));
const literals = (pattern: RegExp) => [...new Set(SERVER.flatMap((text) => [...text.matchAll(pattern)].map((match) => match[1] as string)))].sort();

/** Actions built at run time, with the template that builds them (checked to still exist). */
const DYNAMIC: Array<{ template: string; actions: string[] }> = [
  // src/server/domain/batches/service.ts — the batch state after execution changes.
  { template: "action: `batch.execution.${next.toLowerCase()}`", actions: ["processing", "completed", "partially_completed", "failed"].map((state) => `batch.execution.${state}`) },
  // src/server/domain/batches/views.ts — downloads of the error report and the result file.
  { template: "action: `batch.${kind}.exported`", actions: ["batch.errors.exported", "batch.result.exported"] },
];

function labelsOf(locale: "en" | "ar", group: "actions" | "targets" | "service"): Record<string, string> {
  const flat: Record<string, string> = {};
  const walk = (node: Tree, prefix: string) => {
    for (const [key, value] of Object.entries(node)) {
      if (typeof value === "string") flat[`${prefix}${key}`] = value;
      else walk(value, `${prefix}${key}.`);
    }
  };
  walk((MESSAGES[locale] as unknown as { audit: Record<string, Tree> }).audit[group] as Tree, "");
  return flat;
}

describe("audit trail labels", () => {
  const actions = [...new Set([...literals(/\baction:\s*"([a-z][A-Za-z0-9_]*(?:\.[A-Za-z0-9_]+)+)"/g), ...DYNAMIC.flatMap((entry) => entry.actions)])].sort();
  const targets = literals(/\btargetType:\s*"([A-Za-z]+)"/g);
  const services = literals(/\bactorService:\s*"([a-z]+)"/g);

  it("found the audit vocabulary in the server code", () => {
    expect(actions.length).toBeGreaterThan(60);
    expect(targets.length).toBeGreaterThan(15);
    expect(services.length).toBeGreaterThan(2);
    for (const entry of DYNAMIC) expect(SERVER.some((text) => text.includes(entry.template)), entry.template).toBe(true);
  });

  for (const locale of ["en", "ar"] as const) {
    it(`every action, target and service has ${locale === "en" ? "an English" : "an Arabic"} label`, () => {
      const missing = (group: "actions" | "targets" | "service", names: string[]) => {
        const labels = labelsOf(locale, group);
        return names.filter((name) => !labels[name]?.trim()).map((name) => `${group}.${name}`);
      };
      expect([...missing("actions", actions), ...missing("targets", targets), ...missing("service", services)]).toEqual([]);
    });
  }
});

describe("audit change details", () => {
  /** Top-level keys of every `changes: { … }` object the server writes (spreads excluded). */
  const changeKeys = (() => {
    const keys = new Set<string>();
    for (const text of SERVER) {
      for (const match of text.matchAll(/\bchanges:\s*\{/g)) {
        let depth = 1;
        let at = (match.index ?? 0) + match[0].length;
        let top = "";
        while (at < text.length && depth > 0) {
          const ch = text[at] as string;
          if ("{[(".includes(ch)) depth += 1;
          else if ("}])".includes(ch)) depth -= 1;
          else if (depth === 1) top += ch;
          at += 1;
        }
        for (const part of top.split(",")) {
          const name = /^\s*([A-Za-z_]\w*)\s*(?::|$)/.exec(part)?.[1];
          if (name) keys.add(name);
        }
      }
    }
    return [...keys].sort();
  })();

  it("every change field the server writes has a label in both languages", () => {
    expect(changeKeys.length).toBeGreaterThan(50);
    for (const locale of ["en", "ar"] as const) {
      const fields = (MESSAGES[locale] as unknown as { audit: { fields: Record<string, unknown> } }).audit.fields;
      expect(changeKeys.filter((key) => typeof fields[key] !== "string"), locale).toEqual([]);
    }
  });
});
