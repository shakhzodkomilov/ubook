import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, mock, test } from "bun:test";
import { NextIntlClientProvider } from "next-intl";
import { useState, type ReactElement } from "react";

import { Sidebar } from "@/components/dashboard/sidebar";
import { SAMPLE_PLAN } from "@/lib/venue/sample";
import type { Zone } from "@/lib/venue/types";
import { NAV_KEY } from "@/lib/ui-store";
import { renderWithRouter } from "@/test/router";

import en from "../../../messages/en.json";
import { ItemInspector } from "./venue-inspector";
import { VenueSetup } from "./venue-setup";
import { VenueSummary } from "./venue-summary";

function render(ui: ReactElement) {
  return renderWithRouter(
    <NextIntlClientProvider locale="en" messages={en} timeZone="Asia/Tashkent">
      {ui}
    </NextIntlClientProvider>,
  );
}

const zoneName = (z: Zone) => z.name ?? z.kind;

test("the summary counts the plan and flags the one tight walkway", async () => {
  const onShow = mock(() => {});
  render(
    <VenueSummary
      plan={SAMPLE_PLAN}
      dirty={false}
      zoneId="hall"
      zoneName={zoneName}
      onZone={() => {}}
      onShow={onShow}
      onPublish={() => {}}
    />,
  );
  expect(screen.getByText("1 thing to fix")).toBeTruthy();
  expect(screen.getByText(/leave only 35 cm to walk between/)).toBeTruthy();
  await userEvent.click(screen.getByRole("button", { name: "Show" }));
  expect(onShow).toHaveBeenCalledWith("hall", expect.any(Number));
  expect(screen.getByText("Guests see the latest plan")).toBeTruthy();
});

test("unpublished changes show up in the checklist with a publish button", async () => {
  const onPublish = mock(() => {});
  render(
    <VenueSummary
      plan={SAMPLE_PLAN}
      dirty
      zoneId="hall"
      zoneName={zoneName}
      onZone={() => {}}
      onShow={() => {}}
      onPublish={onPublish}
    />,
  );
  await userEvent.click(screen.getByRole("button", { name: "Publish" }));
  expect(onPublish).toHaveBeenCalled();
});

test("the wizard waits for a name, then walks through the steps", async () => {
  render(<VenueSetup />);
  const next = () => screen.getByRole("button", { name: "Continue" });
  expect(next().hasAttribute("disabled")).toBe(true);
  await userEvent.type(
    screen.getByRole("textbox", { name: "Restaurant name" }),
    "Bahor",
  );
  expect(next().hasAttribute("disabled")).toBe(false);
  await userEvent.click(next());
  expect(screen.getByRole("heading", { name: /Which areas/ })).toBeTruthy();
  await userEvent.click(next());
  await userEvent.click(next());
  expect(screen.getByRole("button", { name: "Create venue" })).toBeTruthy();
  expect(screen.getByText(/10 tables, 36 seats/)).toBeTruthy();
});

test("the menu collapses to icons and remembers it", async () => {
  localStorage.removeItem(NAV_KEY);
  render(<Sidebar />);
  await userEvent.click(screen.getByRole("button", { name: "Collapse menu" }));
  expect(localStorage.getItem(NAV_KEY)).toBe("min");
  expect(screen.getByRole("button", { name: "Expand menu" })).toBeTruthy();
  // Links keep their names for screen readers while only icons show.
  expect(screen.getByRole("link", { name: "Venue" })).toBeTruthy();
  localStorage.removeItem(NAV_KEY);
});

test("item details keep size and position under More settings", async () => {
  const table = SAMPLE_PLAN.zones[0].items.find((i) => i.kind === "table")!;
  function Harness() {
    const [more, setMore] = useState(false);
    return (
      <ItemInspector
        item={table}
        name="Table 1"
        zone={SAMPLE_PLAN.zones[0]}
        onUpdate={() => {}}
        onDuplicate={() => {}}
        onRemove={() => {}}
        more={more}
        onMore={setMore}
      />
    );
  }
  render(<Harness />);
  expect(screen.getByRole("button", { name: "One seat more" })).toBeTruthy();
  expect(screen.queryByLabelText("From left, m")).toBeNull();

  const toggle = screen.getByRole("button", { name: /More settings/ });
  expect(toggle.getAttribute("aria-expanded")).toBe("false");
  await userEvent.click(toggle);
  expect(toggle.getAttribute("aria-expanded")).toBe("true");
  expect(screen.getByLabelText("From left, m")).toBeTruthy();
  expect(screen.getByText("Chair color")).toBeTruthy();
});
