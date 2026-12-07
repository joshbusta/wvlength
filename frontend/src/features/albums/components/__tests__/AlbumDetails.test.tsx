/**
 * AlbumDetails — the reviews passed as children render exactly once,
 * whatever the tracklist length (including none).
 */
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import AlbumDetails from "../AlbumDetails";

describe("AlbumDetails", () => {
  it.each([0, 1, 3])("renders children once with %i tracks", (count) => {
    const tracks = Array.from({ length: count }, (_, i) => ({ title: `Track ${i + 1}` }));

    render(
      <AlbumDetails title="Album" artist="Artist" tracks={tracks}>
        <p>Reviews</p>
      </AlbumDetails>,
    );

    expect(screen.queryAllByText("Reviews")).toHaveLength(1);
    expect(screen.queryAllByRole("listitem")).toHaveLength(count);
  });
});
