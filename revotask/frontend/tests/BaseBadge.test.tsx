import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BaseBadge } from "@/components/shared/BaseBadge";

describe("BaseBadge", () => {
  it("renders its text with the neutral tone by default", () => {
    render(<BaseBadge>Open</BaseBadge>);
    expect(screen.getByText("Open")).toHaveClass("bg-slate-50");
  });

  it.each([
    ["success", "bg-emerald-50"],
    ["warning", "bg-amber-50"],
    ["danger", "bg-rose-50"],
  ] as const)("applies the %s tone", (tone, cls) => {
    render(<BaseBadge tone={tone}>Tag</BaseBadge>);
    expect(screen.getByText("Tag")).toHaveClass(cls);
  });

  it("merges className and passes through attributes", () => {
    render(<BaseBadge className="extra" data-testid="b">Done</BaseBadge>);
    expect(screen.getByTestId("b")).toHaveClass("extra");
  });
});
