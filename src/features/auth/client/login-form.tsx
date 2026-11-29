"use client";

import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { Field, Input, describe } from "@/components/ui/form";
import { Button, Callout } from "@/components/ui/primitives";
import { useRouter } from "@/i18n/navigation";
import { api } from "@/lib/api-client";
import { useHydrated } from "@/lib/use-hydrated";

type Failure = "invalid" | "throttled" | "unavailable";

export function LoginForm({ testerEmail }: { testerEmail?: string }) {
  const t = useTranslations("auth.signIn");
  const tTester = useTranslations("auth.tester");
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);
  // Until the page is interactive the button stays disabled, so an early click or Enter does nothing.
  const hydrated = useHydrated();

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setFailure(null);
    const result = await api("/session/login", {
      method: "POST",
      body: { email: String(form.get("email") ?? ""), password: String(form.get("password") ?? "") },
    });
    if (result.ok) {
      // Full server round-trip: the destination is decided from the verified session.
      router.replace("/");
      router.refresh();
      return;
    }
    setPending(false);
    setFailure(result.status === 429 ? "throttled" : result.status === 401 || result.status === 400 ? "invalid" : "unavailable");
  }

  return (
    <form method="post" onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      {failure ? (
        <Callout tone={failure === "invalid" ? "danger" : "warning"} role="alert" testId="login-error">
          {t(failure)}
        </Callout>
      ) : null}
      <Field id="email" label={t("email")} required>
        <Input {...describe("email", {})} name="email" type="email" inputMode="email" autoComplete="username" autoCapitalize="none" spellCheck={false} dir="ltr" required />
      </Field>
      <Field id="password" label={t("password")} required>
        <Input {...describe("password", {})} name="password" type="password" autoComplete="current-password" dir="ltr" required />
      </Field>
      <Button type="submit" disabled={!hydrated || pending} aria-busy={pending} data-testid="sign-in">
        {pending ? t("submitting") : t("submit")}
      </Button>
      {testerEmail ? (
        // Sandbox only (DEC-044): one tap fills the shared tester address; the password is still typed.
        <div className="flex flex-col items-start gap-0.5 border-t border-border pt-3">
          <button
            type="button"
            disabled={!hydrated}
            className="min-touch inline-flex items-center gap-2 rounded-lg px-1 text-sm font-semibold text-sandbox hover:underline disabled:opacity-60"
            data-testid="use-tester"
            onClick={(event) => {
              const form = event.currentTarget.form;
              const email = form?.elements.namedItem("email");
              const password = form?.elements.namedItem("password");
              if (email instanceof HTMLInputElement) email.value = testerEmail;
              if (password instanceof HTMLInputElement) password.focus();
            }}
          >
            <span aria-hidden="true">⇄</span>
            {tTester("useTester")}
          </button>
          <p className="px-1 text-xs text-muted">{tTester("useTesterHint")}</p>
        </div>
      ) : null}
    </form>
  );
}
