"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/**
 * Gives every page its own browser-tab title, "<page heading> · <brand>" (WCAG 2.4.2), so a
 * person with several tabs open can tell them apart. The heading is read from the page itself,
 * so the title is always in the page's language. Page content can stream in after the shell,
 * and the framework can rewrite the title element, so the title is re-applied whenever the
 * document changes; it is a no-op when the title is already right.
 */
export function DocumentTitle({ brand }: { brand: string }) {
  const pathname = usePathname();
  useEffect(() => {
    const apply = () => {
      // The rendered text, as a reader sees it: a status badge next to the heading stays a
      // separate word ("Agreement Active", not "AgreementActive").
      const heading = document.querySelector<HTMLElement>("main h1");
      const text = (heading?.innerText ?? heading?.textContent ?? "").replace(/\s+/g, " ").trim();
      if (!text) return;
      const title = `${text} · ${brand}`;
      if (document.title !== title) document.title = title;
    };
    apply();
    const observer = new MutationObserver(apply);
    observer.observe(document.documentElement, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, [pathname, brand]);
  return null;
}
