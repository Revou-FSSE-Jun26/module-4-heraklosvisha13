import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PriorityBadge, ReviewBadge } from "@/components/boards/CardBadges";

describe("card badges", () => {
  it.each([
    ["low", "Low", "bg-slate-50"],
    ["medium", "Medium", "bg-indigo-50"],
    ["high", "High", "bg-amber-50"],
    ["urgent", "Urgent", "bg-rose-50"],
  ] as const)("colours %s priority", (priority, label, cls) => {
    render(<PriorityBadge priority={priority} />);
    expect(screen.getByText(label)).toHaveClass(cls);
  });

  it("renders nothing for review status none", () => {
    const { container } = render(<ReviewBadge status="none" />);
    expect(container).toBeEmptyDOMElement();
  });

  it.each([
    ["in_review", "In Review", "bg-amber-50"],
    ["changes_requested", "Changes Requested", "bg-rose-50"],
    ["approved", "Approved", "bg-emerald-50"],
  ] as const)("colours %s review status", (status, label, cls) => {
    render(<ReviewBadge status={status} />);
    expect(screen.getByText(label)).toHaveClass(cls);
  });
});
