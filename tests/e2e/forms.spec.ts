/**
 * F-01 An early "Sign in" never puts the password in the address.
 *
 * On a slow connection a person can type and press Enter (or click) before the page's scripts
 * have loaded. The browser then submits the form natively. The sign-in button stays disabled
 * until the page is interactive, and the form is a POST, so the credentials never appear in the
 * address, the browser history or a server log. Found on the hosted demo; regression test.
 */
import { expect, test } from "./support/fixtures.ts";

test("F-01 sign-in before the page is interactive does nothing and leaks nothing", async ({ page, path }) => {
  // Simulate a page whose scripts have not arrived (yet): every script request is dropped.
  await page.route(/\.js(\?|$)/, (route) => route.abort());
  await page.goto(path("/login"));
  const button = page.getByTestId("sign-in");
  await expect(button).toBeDisabled();
  await expect(page.locator("form").first()).toHaveAttribute("method", "post");

  await page.locator("#email").fill("a.viewer@demo.alqarib.test");
  await page.locator("#password").fill("Not-The-Real-Password-01");
  await page.locator("#password").press("Enter");
  await page.waitForTimeout(1_000);
  expect(page.url()).not.toContain("password");
  expect(new URL(page.url()).search).toBe("");
  await expect(page.locator("#password")).toHaveValue("Not-The-Real-Password-01");
});

test("F-01b once the page is interactive the same button works", async ({ page, path }) => {
  await page.goto(path("/login"));
  await expect(page.getByTestId("sign-in")).toBeEnabled({ timeout: 20_000 });
});
