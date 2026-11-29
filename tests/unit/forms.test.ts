/**
 * Every form states how it is sent. A form handled by script (onSubmit) must say
 * method="post": if it is submitted before the page's scripts have loaded, the browser falls
 * back to a native submission, and the default (GET) would put every field — a password
 * included — into the address, the browser history and server logs. Filter forms that are
 * meant to work without script say method="get" and hold no secret.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(__dirname, "..", "..");

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? files(full) : full.endsWith(".tsx") ? [full] : [];
  });
}

type Tag = { file: string; line: number; tag: string };

/** Each `<form …>` opening tag, up to the first `>` that is not inside `{…}`. */
function formTags(): Tag[] {
  const tags: Tag[] = [];
  for (const file of files(join(ROOT, "src"))) {
    const source = readFileSync(file, "utf8");
    for (let at = source.indexOf("<form"); at >= 0; at = source.indexOf("<form", at + 5)) {
      if (!/[\s>]/.test(source[at + 5] ?? "")) continue;
      let depth = 0;
      let end = at;
      for (; end < source.length; end += 1) {
        const ch = source[end];
        if (ch === "{") depth += 1;
        else if (ch === "}") depth -= 1;
        else if (ch === ">" && depth === 0) break;
      }
      tags.push({ file: relative(ROOT, file), line: source.slice(0, at).split("\n").length, tag: source.slice(at, end + 1) });
    }
  }
  return tags;
}

describe("forms declare how they are sent", () => {
  const tags = formTags();

  it("finds the application's forms", () => {
    expect(tags.length).toBeGreaterThan(25);
  });

  it("every form has an explicit method", () => {
    const missing = tags.filter((t) => !/\bmethod="(post|get)"/.test(t.tag)).map((t) => `${t.file}:${t.line}`);
    expect(missing).toEqual([]);
  });

  it("a form handled by script is sent with POST, never GET", () => {
    const wrong = tags.filter((t) => /\bonSubmit=/.test(t.tag) && !/\bmethod="post"/.test(t.tag)).map((t) => `${t.file}:${t.line}`);
    expect(wrong).toEqual([]);
  });

  it("a GET form never contains a password field", () => {
    for (const file of new Set(tags.filter((t) => /method="get"/.test(t.tag)).map((t) => t.file))) {
      const source = readFileSync(join(ROOT, file), "utf8");
      expect(/type="password"/.test(source), file).toBe(false);
    }
  });
});
