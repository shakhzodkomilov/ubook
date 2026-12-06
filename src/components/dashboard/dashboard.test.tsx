import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test } from "bun:test";
import { NextIntlClientProvider } from "next-intl";
import type { ReactElement } from "react";

import { Overview } from "@/components/overview/overview";
import { renderWithRouter } from "@/test/router";

import en from "../../../messages/en.json";
import ru from "../../../messages/ru.json";
import { AccountMenu } from "./account-menu";

function renderIn(locale: "en" | "ru", ui: ReactElement) {
  return renderWithRouter(
    <NextIntlClientProvider
      locale={locale}
      messages={locale === "en" ? en : ru}
      timeZone="Asia/Tashkent"
    >
      {ui}
    </NextIntlClientProvider>,
  );
}

async function openMenu() {
  const trigger = screen.getByRole("button", { name: "Open settings" });
  trigger.focus();
  await userEvent.keyboard("{Enter}");
}

test("the account button opens a menu with settings and sign out", async () => {
  renderIn("en", <AccountMenu />);
  await openMenu();

  expect(screen.getByRole("menu")).toBeTruthy();
  expect(screen.queryByRole("menuitemradio")).toBeNull();
  expect(screen.getByRole("menuitem", { name: "Sign out" })).toBeTruthy();
  expect(
    screen
      .getByRole("menuitem", { name: "Settings" })
      .getAttribute("href"),
  ).toBe("/dashboard/settings");
});

test("the overview shows its figures and switches period and view", async () => {
  renderIn("en", <Overview />);

  expect(
    screen.getByRole("heading", { level: 1, name: "Overview" }),
  ).toBeTruthy();
  expect(screen.getByText("Revenue", { selector: "dt" })).toBeTruthy();
  expect(screen.getByRole("heading", { name: "Table occupancy" })).toBeTruthy();
  expect(screen.getAllByText(/in the previous 30 days/)).toHaveLength(4);

  await userEvent.click(screen.getByRole("button", { name: "7 days" }));
  expect(screen.getAllByText(/in the previous 7 days/)).toHaveLength(4);

  await userEvent.click(screen.getByRole("button", { name: "Table" }));
  expect(screen.getAllByRole("row")).toHaveLength(8);
});

test("the overview speaks Russian with Russian plurals", () => {
  renderIn("ru", <Overview />);
  expect(screen.getByRole("heading", { level: 1, name: "Обзор" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "30 дней" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "7 дней" })).toBeTruthy();
});
