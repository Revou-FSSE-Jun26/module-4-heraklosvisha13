import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { initials } from "@/components/shared/Avatar";
import { columnTheme } from "@/lib/columnThemes";
import { ListView } from "@/components/boards/ListView";
import type { ColumnWithCards } from "@/hooks/useDragAndDrop";

describe("workspace UI helpers", () => {
  it("builds initials", () => {
    expect(initials("Ada Lovelace")).toBe("AL");
    expect(initials("  ")).toBe("?");
  });

  it("cycles four status dot colours", () => {
    const dots = [0, 1, 2, 3].map((i) => columnTheme(i).dot);
    expect(new Set(dots).size).toBe(4);
    expect(columnTheme(4).dot).toBe(dots[0]);
  });

  it("renders list view columns and rows", () => {
    const columns = [
      {
        id: "c1", board_id: "b", name: "To Do", order: 1000, created_at: "", updated_at: "",
        cards: [
          {
            id: "k1", column_id: "c1", board_id: "b", title: "Write docs", description: "Long text",
            assignee_id: "u1", assignee: { id: "u1", name: "Ada Lovelace" }, due_date: null, order: 1000,
            completed_at: null, created_at: "2025-01-02T00:00:00Z", updated_at: "",
            priority: "urgent", review_status: "in_review", review_note: null, is_overdue: true,
          },
        ],
      },
    ] as ColumnWithCards[];
    render(<ListView columns={columns} matchIds={null} isAdmin={false} onOpenCard={() => {}} onAddCard={() => {}} />);
    expect(screen.getByRole("region", { name: "To Do" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Task Name" })).toBeInTheDocument();
    // Table row and stacked mobile card both render; CSS shows one per breakpoint.
    expect(screen.getAllByRole("button", { name: "Open card Write docs" })).toHaveLength(2);
    expect(screen.queryByRole("button", { name: /Add card to/ })).toBeNull();
    expect(screen.getByRole("columnheader", { name: "Priority" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Due Date" })).toBeInTheDocument();
    expect(screen.getAllByText("Urgent").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Overdue").length).toBeGreaterThan(0);
    expect(screen.getAllByText("In Review").length).toBeGreaterThan(0);
  });
});
