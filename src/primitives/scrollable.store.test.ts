import { trackLeaks } from "@embra/disposable/debug";
import { flush } from "@embra/reactivity";
import { describe, expect, it, vi } from "vitest";
import { scrollable as createScrollable } from "./scrollable.store";

describe("createScrollable", () => {
  it("clamps dimensions, handles instant positions, and exposes reactive signals", () => {
    const report = trackLeaks(() => {
      const scrollable = createScrollable();
      scrollable.setDimensions({ width: 200, height: 100, scrollWidth: 600, scrollHeight: 1000 });
      flush();
      expect(scrollable.getDimensions()).toEqual({
        width: 200,
        height: 100,
        scrollWidth: 600,
        scrollHeight: 1000,
      });
      expect(scrollable.getPosition()).toEqual({ scrollLeft: 0, scrollTop: 0 });
      expect(scrollable.getFuturePosition()).toEqual({ scrollLeft: 0, scrollTop: 0 });
      expect(scrollable.hasPendingAnimation()).toBe(false);

      scrollable.setPosition({ scrollTop: 250.4, scrollLeft: -50 });
      flush();
      expect(scrollable.scrollTop$.value).toBe(250);
      expect(scrollable.scrollLeft$.value).toBe(0);

      // Clamping to max
      scrollable.scrollBy({ scrollTop: 2000, scrollLeft: 2000 });
      flush();
      expect(scrollable.scrollTop$.value).toBe(900);
      expect(scrollable.scrollLeft$.value).toBe(400);

      // Shrinking dimensions clamps active scroll position
      scrollable.setDimensions({ scrollHeight: 500, height: 100 });
      flush();
      expect(scrollable.scrollTop$.value).toBe(400);

      // Negative scrollTop clamps to 0 and partial width-only dimension update
      scrollable.setPosition({ scrollTop: -10 });
      expect(scrollable.getPosition().scrollTop).toBe(0);
      scrollable.setDimensions({ width: 150 });
      expect(scrollable.getDimensions().width).toBe(150);

      // Negative dimensions clamp to 0
      scrollable.setDimensions({ width: -10, height: -5, scrollWidth: -1, scrollHeight: -1 });
      expect(scrollable.getDimensions()).toEqual({ width: 0, height: 0, scrollWidth: 0, scrollHeight: 0 });

      scrollable.dispose();
    });
    expect(report.total).toBe(0);
  });

  it("supports smooth scrolling, composed long-jump curves, reuseAnimation, and cancellation", () => {
    let nowMs = 1000;
    let frameId = 0;
    const frames = new Map<number, () => void>();
    const runFrame = () => {
      const entries = [...frames.entries()];
      frames.clear();
      for (const [, cb] of entries) {
        cb();
      }
    };
    const cancelSpy = vi.fn();
    const scrollable = createScrollable({
      forceIntegerValues: false,
      smoothScrollDuration: 100,
      now: () => nowMs,
      scheduleFrame: (cb) => {
        const id = ++frameId;
        frames.set(id, cb);
        return () => {
          cancelSpy();
          frames.delete(id);
        };
      },
    });

    scrollable.setDimensions({ width: 100, height: 100, scrollWidth: 500, scrollHeight: 5000 });

    // Smooth to current position is a no-op
    scrollable.setPosition({ scrollTop: 0 }, { smooth: true });
    expect(scrollable.hasPendingAnimation()).toBe(false);

    // Short smooth scroll (cubic ease-out)
    scrollable.setPosition({ scrollTop: 100 }, { smooth: true });
    expect(scrollable.hasPendingAnimation()).toBe(true);
    expect(scrollable.getFuturePosition().scrollTop).toBe(100);

    // Same target keeps existing animation untouched
    scrollable.setPosition({ scrollTop: 100 }, { smooth: true });

    // Step mid-way
    nowMs += 50;
    runFrame();
    expect(scrollable.getPosition().scrollTop).toBeGreaterThan(0);
    expect(scrollable.getPosition().scrollTop).toBeLessThan(100);
    expect(scrollable.state$.peek().inSmoothScrolling).toBe(true);

    // Accumulate scrollBy while animating & reuseAnimation
    scrollable.scrollBy({ scrollTop: 1000 }, { smooth: true });
    expect(scrollable.getFuturePosition().scrollTop).toBe(1100);

    // Update target with reuseAnimation (triggers composed curve > 2.5*viewport)
    scrollable.setPosition({ scrollTop: 1500 }, { smooth: true, reuseAnimation: true });
    nowMs += 20;
    runFrame();
    nowMs += 40;
    runFrame();

    // Update dimensions while animating clamps animation target
    scrollable.setDimensions({ scrollHeight: 1000 });
    expect(scrollable.getFuturePosition().scrollTop).toBe(900);

    // Complete animation
    nowMs += 500;
    runFrame();
    expect(scrollable.hasPendingAnimation()).toBe(false);
    expect(scrollable.getPosition().scrollTop).toBe(900);

    // Long jump upward (dir = -1)
    scrollable.setPosition({ scrollTop: 0 }, { smooth: true });
    nowMs += 30;
    runFrame();
    expect(scrollable.getPosition().scrollTop).toBeLessThan(900);

    // Cancel via instant setPosition
    scrollable.setPosition({ scrollTop: 50 });
    expect(scrollable.hasPendingAnimation()).toBe(false);
    expect(cancelSpy).toHaveBeenCalled();

    // Scroll left only smoothly (covers pos.scrollTop ?? baseTop)
    scrollable.setPosition({ scrollLeft: 80 }, { smooth: true });
    nowMs += 500;
    runFrame();
    expect(scrollable.getPosition().scrollLeft).toBe(80);

    // Scroll left partial update & setSmoothScrollDuration
    scrollable.setSmoothScrollDuration(0);
    scrollable.scrollBy({ scrollLeft: 40 }, { smooth: true });
    expect(scrollable.getPosition().scrollLeft).toBe(120);
    scrollable.setSmoothScrollDuration(-5);
    scrollable.setSmoothScrollDuration(50);

    // Listener cancelling smooth scroll inside tick
    scrollable.setPosition({ scrollTop: 200 }, { smooth: true });
    const stopSub = scrollable.state$.subscribe(
      () => {
        if (scrollable.hasPendingAnimation()) {
          scrollable.setPosition({ scrollTop: 50 });
        }
      },
      { sync: true, immediate: false },
    );
    nowMs += 20;
    runFrame();
    expect(scrollable.hasPendingAnimation()).toBe(false);
    stopSub();

    scrollable.dispose();
  });

  it("uses requestAnimationFrame by default and cleans up on dispose", () => {
    const rafSpy = vi.spyOn(globalThis, "requestAnimationFrame").mockReturnValue(42);
    const cafSpy = vi.spyOn(globalThis, "cancelAnimationFrame").mockImplementation(() => {});

    const scrollable = createScrollable({ smoothScrollDuration: 100 });
    scrollable.setDimensions({ width: 100, height: 100, scrollWidth: 100, scrollHeight: 500 });
    scrollable.setPosition({ scrollTop: 200 }, { smooth: true });
    expect(rafSpy).toHaveBeenCalled();

    scrollable.dispose();
    expect(cafSpy).toHaveBeenCalledWith(42);

    rafSpy.mockRestore();
    cafSpy.mockRestore();
  });
});
