import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { KanbanColumn } from "@/components/boards/KanbanColumn";
import type { ColumnWithCards } from "@/hooks/useDragAndDrop";

const column = {
  id: "c1", board_id: "b1", name: "To Do", order: 1000, created_at: "", updated_at: "", cards: [],
} as ColumnWithCards;

function setup(isAdmin: boolean, handlers = { onMove: vi.fn(), onRename: vi.fn(), onDelete: vi.fn() }) {
  render(
    <KanbanColumn
      column={column}
      index={0}
      columnProps={{ onDragOver: () => {}, onDragLeave: () => {}, onDrop: () => {} }}
      getCardProps={() => ({ draggable: false, onDragStart: () => {}, onDragEnd: () => {} })}
      draggingId={null}
      isOver={false}
      matchIds={null}
      onOpenCard={() => {}}
      onAddCard={() => {}}
      isAdmin={isAdmin}
      canMoveLeft={false}
      canMoveRight
      onRename={handlers.onRename}
      onMove={handlers.onMove}
      onDelete={handlers.onDelete}
    />,
  );
  return handlers;
}

describe("KanbanColumn header", () => {
  it("lets a member reorder but hides admin actions", async () => {
    const h = setup(false);
    expect(screen.getByRole("button", { name: "Move column left" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Move column right" }));
    expect(h.onMove).toHaveBeenCalledWith("c1", 1);
    expect(screen.queryByRole("button", { name: "Column actions" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Add card" })).toBeNull();
  });

  it("gives admins an overflow menu that closes after an action", async () => {
    const h = setup(true);
    expect(screen.queryByRole("menu")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Column actions" }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Rename To Do" }));
    expect(h.onRename).toHaveBeenCalledWith(column);
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("closes the menu on outside click", async () => {
    setup(true);
    await userEvent.click(screen.getByRole("button", { name: "Column actions" }));
    expect(screen.getByRole("menu")).toBeInTheDocument();
    await userEvent.click(document.body);
    expect(screen.queryByRole("menu")).toBeNull();
  });
});
