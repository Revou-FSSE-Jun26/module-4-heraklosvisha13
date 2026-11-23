"use client";
import { useState } from "react";
import { BaseButton } from "@/components/shared/BaseButton";
import type { Comment } from "@/types";
import { Pencil, Trash2 } from "lucide-react";

interface CommentListProps {
  comments: Comment[];
  currentUserId?: string;
  onSave: (id: string, body: string) => Promise<boolean>;
  onDelete: (id: string) => Promise<void>;
}

const FIELD = "mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500";

/** Renders comments; only the author sees Edit/Delete. Backend still enforces ownership. */
export function CommentList({ comments, currentUserId, onSave, onDelete }: CommentListProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editBody, setEditBody] = useState("");

  const save = async (id: string) => {
    if (await onSave(id, editBody.trim())) setEditingId(null);
  };

  return (
    <ul className="space-y-3">
      {comments.map((c) => {
        const own = c.author_id === currentUserId;
        return (
          <li key={c.id} className="rounded-lg bg-slate-50 p-3 text-sm">
            <div className="mb-1 flex items-center justify-between gap-2 text-xs text-slate-500">
              <span className="font-medium text-slate-700">{c.author_name}</span>
              <span>{new Date(c.created_at).toLocaleString()}</span>
            </div>
            {editingId === c.id ? (
              <div className="space-y-2">
                <textarea
                  rows={3}
                  maxLength={2000}
                  value={editBody}
                  onChange={(e) => setEditBody(e.target.value)}
                  aria-label="Edit comment"
                  className={FIELD}
                />
                <div className="flex justify-end gap-2">
                  <BaseButton variant="secondary" onClick={() => setEditingId(null)}>
                    Cancel
                  </BaseButton>
                  <BaseButton disabled={!editBody.trim()} onClick={() => save(c.id)}>
                    Save
                  </BaseButton>
                </div>
              </div>
            ) : (
              <>
                <p className="whitespace-pre-wrap break-words text-slate-900">{c.body}</p>
                {own && (
                  <div className="mt-2 flex justify-end gap-2">
                    <BaseButton
                      variant="secondary"
                      onClick={() => {
                        setEditingId(c.id);
                        setEditBody(c.body);
                      }}
                    >
                      <Pencil className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                      Edit
                    </BaseButton>
                    <BaseButton variant="destructive" onClick={() => onDelete(c.id)}>
                      <Trash2 className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                      Delete
                    </BaseButton>
                  </div>
                )}
              </>
            )}
          </li>
        );
      })}
    </ul>
  );
}
