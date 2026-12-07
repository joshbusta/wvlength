/**
 * MusicBrainzBusy — automatic retries while MusicBrainz is overloaded.
 *
 * Proves the page is refreshed every 5s, up to 3 times, then offers a manual
 * "Try again" that refreshes immediately and starts the count over.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

import { MusicBrainzBusy } from "../MusicBrainzBusy";

async function advance(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

// One retry cycle per act(): the next timer is scheduled by an effect that runs
// after each re-render, as it does in the browser.
async function advanceRetries(count: number) {
  for (let i = 0; i < count; i++) await advance(5000);
}

describe("MusicBrainzBusy", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    refresh.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("refreshes every 5s, three times, then stops and offers Try again", async () => {
    render(<MusicBrainzBusy />);
    expect(screen.getByText(/Trying again in a few seconds/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();

    await advance(4999);
    expect(refresh).not.toHaveBeenCalled();
    await advance(1);
    expect(refresh).toHaveBeenCalledTimes(1);

    await advanceRetries(2);
    expect(refresh).toHaveBeenCalledTimes(3);

    await advanceRetries(6);
    expect(refresh).toHaveBeenCalledTimes(3);
    expect(screen.getByText(/still busy/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  it("Try again refreshes immediately and restarts the automatic retries", async () => {
    render(<MusicBrainzBusy />);
    await advanceRetries(3);
    expect(refresh).toHaveBeenCalledTimes(3);

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    });
    expect(refresh).toHaveBeenCalledTimes(4);

    await advance(5000);
    expect(refresh).toHaveBeenCalledTimes(5);
  });
});
