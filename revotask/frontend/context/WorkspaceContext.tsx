"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { BaseButton } from "@/components/shared/BaseButton";
import { BaseModal } from "@/components/shared/BaseModal";
import { useAuth } from "@/context/AuthContext";
import { useErrorHandler } from "@/hooks/useErrorHandler";
import { apiClient } from "@/lib/apiClient";
import type { Board, Role } from "@/types";

/** The board currently open on /boards/[id], published by that page for the sidebar and top bar. */
export interface ActiveBoard {
  id: string;
  name: string;
  role: Role;
  onToggleAnalytics: () => void;
  onOpenMembers: () => void;
}

interface WorkspaceState {
  boards: Board[] | null;
  openCreateBoard: () => void;
  activeBoard: ActiveBoard | null;
  setActiveBoard: (board: ActiveBoard | null) => void;
  renameBoard: (id: string, name: string) => void;
  removeBoard: (id: string) => void;
}

const WorkspaceContext = createContext<WorkspaceState | null>(null);

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const { token } = useAuth();
  const handleError = useErrorHandler();
  const [boards, setBoards] = useState<Board[] | null>(null);
  const [activeBoard, setActiveBoard] = useState<ActiveBoard | null>(null);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (!token) return;
    let active = true;
    apiClient<Board[]>("/api/boards", token)
      .then((res) => {
        if (active) setBoards(res);
      })
      .catch((err) => {
        if (active) handleError(err);
      });
    return () => {
      active = false;
    };
  }, [token, handleError]);

  const closeModal = useCallback(() => {
    setOpen(false);
    setName("");
  }, []);
  const openCreateBoard = useCallback(() => setOpen(true), []);

  const createBoard = async (e: FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const board = await apiClient<Board>("/api/boards", token, {
        method: "POST",
        body: JSON.stringify({ name: name.trim() }),
      });
      setBoards((prev) => [board, ...(prev ?? [])]);
      closeModal();
    } catch (err) {
      handleError(err);
    } finally {
      setCreating(false);
    }
  };

  const renameBoard = useCallback(
    (id: string, boardName: string) =>
      setBoards((prev) => prev?.map((b) => (b.id === id ? { ...b, name: boardName } : b)) ?? prev),
    [],
  );
  const removeBoard = useCallback(
    (id: string) => setBoards((prev) => prev?.filter((b) => b.id !== id) ?? prev),
    [],
  );

  const value = useMemo(
    () => ({
      boards: token ? boards : null,
      openCreateBoard,
      activeBoard,
      setActiveBoard,
      renameBoard,
      removeBoard,
    }),
    [token, boards, openCreateBoard, activeBoard, renameBoard, removeBoard],
  );

  return (
    <WorkspaceContext.Provider value={value}>
      {children}
      <BaseModal
        isOpen={open}
        title="Create Board"
        onClose={closeModal}
        footer={
          <>
            <BaseButton variant="secondary" onClick={closeModal}>
              Cancel
            </BaseButton>
            <BaseButton type="submit" form="create-board-form" loading={creating} disabled={!name.trim()}>
              Create
            </BaseButton>
          </>
        }
      >
        <form id="create-board-form" onSubmit={createBoard}>
          <label className="block text-sm font-medium text-gray-700">
            Board name
            <input
              required
              maxLength={120}
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2"
            />
          </label>
        </form>
      </BaseModal>
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace(): WorkspaceState {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error("useWorkspace must be used within WorkspaceProvider");
  return ctx;
}
