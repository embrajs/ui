import { trackLeaks } from "@embra/disposable/debug";
import { afterEach, describe, expect, it } from "vitest";
import { createAriaLive } from "./aria";

afterEach(() => {
  document.body.innerHTML = "";
});

describe("createAriaLive", () => {
  it("alternates twin alert and status containers and respects maxLength", () => {
    const report = trackLeaks(() => {
      const live = createAriaLive({ host: document.body, maxLength: 5 });
      expect(document.body.contains(live.el)).toBe(true);

      const alerts = live.el.querySelectorAll('[role="alert"]');
      const statuses = live.el.querySelectorAll('[role="status"]');
      expect(alerts.length).toBe(2);
      expect(statuses.length).toBe(2);

      live.alert("Hello");
      expect(alerts[0].textContent).toBe("Hello");
      expect(alerts[1].textContent).toBe("");

      // Duplicate message switches to alternate container
      live.alert("Hello");
      expect(alerts[0].textContent).toBe("");
      expect(alerts[1].textContent).toBe("Hello");

      // Truncates to maxLength
      live.status("123456789");
      expect(statuses[0].textContent).toBe("12345");
      expect(statuses[1].textContent).toBe("");

      live.status("123456789");
      expect(statuses[0].textContent).toBe("");
      expect(statuses[1].textContent).toBe("12345");

      live.clear();
      expect(alerts[0].textContent).toBe("");
      expect(alerts[1].textContent).toBe("");
      expect(statuses[0].textContent).toBe("");
      expect(statuses[1].textContent).toBe("");

      live.dispose();
      expect(document.body.contains(live.el)).toBe(false);

      // Post-dispose calls are no-ops
      live.alert("ignored");
      live.status("ignored");
      expect(alerts[0].textContent).toBe("");
      expect(statuses[0].textContent).toBe("");
    });

    expect(report.total).toBe(0);
  });

  it("works unmounted with default options", () => {
    const live = createAriaLive();
    expect(live.el.isConnected).toBe(false);
    live.alert("a".repeat(25_000));
    expect(live.el.querySelector('[role="alert"]')?.textContent?.length).toBe(20_000);
    live.dispose();
  });
});
