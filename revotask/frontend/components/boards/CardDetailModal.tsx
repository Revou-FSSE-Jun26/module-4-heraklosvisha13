"use client";
import { useEffect, useState, type FormEvent } from "react";
import { notify } from "@/lib/toast";
import { CommentList } from "@/components/boards/CommentList";
import { BaseBadge } from "@/components/shared/BaseBadge";
import { BaseButton } from "@/components/shared/BaseButton";
import { BaseModal } from "@/components/shared/BaseModal";
import { useAuth } from "@/context/AuthContext";
import { useErrorHandler } from "@/hooks/useErrorHandler";
import { apiClient } from "@/lib/apiClient";
import { PRIORITY_LABEL, ReviewBadge } from "@/components/boards/CardBadges";
import { formatDate } from "@/lib/columnThemes";
import type { BoardMember, Card, CardActivityLog, CardDetail, Comment, Priority } from "@/types";
import { CheckCircle, Clock, History, MessageSquare, Send, ShieldCheck, Trash2, XCircle } from "lucide-react";

type Tab = "comments" | "activity";

interface CardDetailModalProps {
  cardId: string;
  members: BoardMember[];
  isAdmin: boolean;
  onClose: () => void;
  onUpdated: (card: Card) => void;
  onDeleted: (cardId: string) => void;
}

const FIELD = "mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500";

/** Mount with `key={cardId}` so state resets when another card opens. */
export function CardDetailModal({ cardId, members, isAdmin, onClose, onUpdated, onDeleted }: CardDetailModalProps) {
  const { token, user } = useAuth();
  const handleError = useErrorHandler();
  const [card, setCard] = useState<CardDetail | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [assigneeId, setAssigneeId] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [newComment, setNewComment] = useState("");
  const [posting, setPosting] = useState(false);
  const [priority, setPriority] = useState<Priority>("medium");
  const [dueDate, setDueDate] = useState("");
  const [tab, setTab] = useState<Tab>("comments");
  const [activities, setActivities] = useState<CardActivityLog[] | null>(null);
  const [activityVersion, setActivityVersion] = useState(0);
  const [submitNote, setSubmitNote] = useState("");
  const [feedback, setFeedback] = useState("");
  const [reviewBusy, setReviewBusy] = useState<"submit" | "approve" | "reject" | null>(null);

  useEffect(() => {
    if (!token) return;
    let active = true;
    apiClient<CardDetail>(`/api/cards/${cardId}`, token)
      .then((res) => {
        if (!active) return;
        setCard(res);
        setTitle(res.title);
        setDescription(res.description ?? "");
        setAssigneeId(res.assignee_id ?? "");
        setPriority(res.priority ?? "medium");
        setDueDate(res.due_date ? res.due_date.slice(0, 10) : "");
      })
      .catch((err) => {
        if (!active) return;
        handleError(err);
        onClose();
      });
    return () => {
      active = false;
    };
    // onClose identity is not a reason to refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cardId, token, handleError]);

  const isAssignee = Boolean(card && user && card.assignee_id && card.assignee_id === user.id);

  useEffect(() => {
    if (tab !== "activity" || !token) return;
    let active = true;
    apiClient<CardActivityLog[]>(`/api/cards/${cardId}/activities`, token)
      .then((res) => {
        if (active) setActivities(res);
      })
      .catch((err) => {
        if (active) handleError(err);
      });
    return () => {
      active = false;
    };
  }, [tab, cardId, token, activityVersion, handleError]);

  const applyServerCard = (updated: Card) => {
    setCard((prev) => (prev ? { ...prev, ...updated } : prev));
    onUpdated(updated);
    setActivityVersion((v) => v + 1);
  };

  const submitForReview = async () => {
    setReviewBusy("submit");
    try {
      const updated = await apiClient<Card>(`/api/cards/${cardId}/submit-review`, token, {
        method: "POST",
        body: JSON.stringify({ note: submitNote.trim() || null }),
      });
      applyServerCard(updated);
      setSubmitNote("");
      notify.success("Submitted for review");
    } catch (err) {
      handleError(err);
    } finally {
      setReviewBusy(null);
    }
  };

  const decide = async (decision: "approve" | "reject") => {
    setReviewBusy(decision);
    try {
      const updated = await apiClient<Card>(`/api/cards/${cardId}/review`, token, {
        method: "POST",
        body: JSON.stringify({ decision, feedback: feedback.trim() || null }),
      });
      applyServerCard(updated);
      setFeedback("");
      notify.success(decision === "approve" ? "Task approved and marked Done" : "Changes requested");
    } catch (err) {
      handleError(err);
    } finally {
      setReviewBusy(null);
    }
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setSaving(true);
    try {
      const updated = await apiClient<Card>(`/api/cards/${cardId}`, token, {
        method: "PATCH",
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim() ? description : null,
          assignee_id: assigneeId || null,
          priority,
          // Only send the date when it was edited, so a stored time of day is not reset.
          ...(dueDate !== (card?.due_date ? card.due_date.slice(0, 10) : "")
            ? { due_date: dueDate || null }
            : {}),
        }),
      });
      applyServerCard(updated);
      notify.success("Card saved");
    } catch (err) {
      handleError(err);
    } finally {
      setSaving(false);
    }
  };

  const deleteCard = async () => {
    setDeleting(true);
    try {
      await apiClient<{ id: string }>(`/api/cards/${cardId}`, token, { method: "DELETE" });
      onDeleted(cardId);
      onClose();
    } catch (err) {
      handleError(err);
      setDeleting(false);
    }
  };

  const postComment = async (e: FormEvent) => {
    e.preventDefault();
    setPosting(true);
    try {
      const comment = await apiClient<Comment>(`/api/cards/${cardId}/comments`, token, {
        method: "POST",
        body: JSON.stringify({ body: newComment.trim() }),
      });
      setCard((prev) => (prev ? { ...prev, comments: [...prev.comments, comment] } : prev));
      setNewComment("");
    } catch (err) {
      handleError(err);
    } finally {
      setPosting(false);
    }
  };

  const saveComment = async (id: string, body: string): Promise<boolean> => {
    try {
      const updated = await apiClient<Comment>(`/api/comments/${id}`, token, {
        method: "PATCH",
        body: JSON.stringify({ body }),
      });
      setCard((prev) =>
        prev ? { ...prev, comments: prev.comments.map((c) => (c.id === id ? updated : c)) } : prev,
      );
      return true;
    } catch (err) {
      handleError(err);
      return false;
    }
  };

  const deleteComment = async (id: string) => {
    try {
      await apiClient<{ id: string }>(`/api/comments/${id}`, token, { method: "DELETE" });
      setCard((prev) => (prev ? { ...prev, comments: prev.comments.filter((c) => c.id !== id) } : prev));
    } catch (err) {
      handleError(err);
    }
  };

  return (
    <>
      <BaseModal
        isOpen={!confirmDelete}
        title="Card details"
        onClose={onClose}
      >
        {card === null ? (
          <p className="text-slate-500">Loading…</p>
        ) : (
          <div className="space-y-6">
            <form onSubmit={save} className="space-y-3">
              <div className="flex items-center gap-2">
                <BaseBadge tone={card.completed_at ? "success" : "neutral"}>
                  {card.completed_at ? "Done" : "Open"}
                </BaseBadge>
                <ReviewBadge status={card.review_status} />
                {card.is_overdue && <BaseBadge tone="danger">Overdue</BaseBadge>}
                {!isAdmin && <span className="text-xs text-slate-500">Read-only: only board admins can edit details.</span>}
              </div>
              <label className="block text-sm font-medium text-slate-700">
                Title
                <input
                  required
                  maxLength={200}
                  value={title}
                  disabled={!isAdmin}
                  onChange={(e) => setTitle(e.target.value)}
                  className={FIELD}
                />
              </label>
              <label className="block text-sm font-medium text-slate-700">
                Description
                <textarea
                  rows={4}
                  value={description}
                  disabled={!isAdmin}
                  onChange={(e) => setDescription(e.target.value)}
                  className={FIELD}
                />
              </label>
              <label className="block text-sm font-medium text-slate-700">
                Assignee
                <select
                  value={assigneeId}
                  disabled={!isAdmin}
                  onChange={(e) => setAssigneeId(e.target.value)}
                  className={FIELD}
                >
                  <option value="">Unassigned</option>
                  {members.map((m) => (
                    <option key={m.user_id} value={m.user_id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block text-sm font-medium text-slate-700">
                  Priority
                  <select
                    value={priority}
                    disabled={!isAdmin}
                    onChange={(e) => setPriority(e.target.value as Priority)}
                    className={FIELD}
                  >
                    {(Object.keys(PRIORITY_LABEL) as Priority[]).map((p) => (
                      <option key={p} value={p}>
                        {PRIORITY_LABEL[p]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-sm font-medium text-slate-700">
                  Due date
                  <input
                    type="date"
                    value={dueDate}
                    disabled={!isAdmin}
                    onChange={(e) => setDueDate(e.target.value)}
                    className={FIELD}
                  />
                </label>
              </div>
              {isAdmin && (
                <div className="flex justify-between gap-2">
                  <BaseButton variant="destructive" onClick={() => setConfirmDelete(true)}>
                    <Trash2 className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                    Delete card
                  </BaseButton>
                  <BaseButton type="submit" loading={saving} disabled={!title.trim()}>
                    Save
                  </BaseButton>
                </div>
              )}
            </form>

            {isAssignee && (card.review_status === "none" || card.review_status === "changes_requested") && (
              <section aria-label="Submit for review" className="space-y-3 rounded-xl border border-slate-200/80 bg-slate-50 p-4">
                {card.review_status === "changes_requested" && card.review_note && (
                  <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
                    <p className="flex items-center gap-1.5 font-medium">
                      <XCircle className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                      Changes requested
                    </p>
                    <p className="mt-1 whitespace-pre-wrap break-words">{card.review_note}</p>
                  </div>
                )}
                <label className="block text-sm font-medium text-slate-700">
                  Completion summary (optional)
                  <textarea
                    rows={2}
                    maxLength={2000}
                    value={submitNote}
                    onChange={(e) => setSubmitNote(e.target.value)}
                    className={FIELD}
                  />
                </label>
                <div className="flex justify-end">
                  <BaseButton loading={reviewBusy === "submit"} onClick={submitForReview}>
                    <CheckCircle className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                    Submit for Review
                  </BaseButton>
                </div>
              </section>
            )}

            {isAssignee && card.review_status === "in_review" && (
              <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
                Waiting for a board admin to review this task.
              </p>
            )}

            {isAdmin && (card.review_status === "in_review" || card.assignee_id) && (
              <section aria-label="Quality Review" className="space-y-3 rounded-xl border border-slate-200/80 bg-slate-50 p-4">
                <h3 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                  <ShieldCheck className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                  Quality Review
                </h3>
                {card.review_status === "in_review" && card.review_note && (
                  <p className="whitespace-pre-wrap break-words rounded-lg bg-white p-3 text-sm text-slate-700">
                    {card.review_note}
                  </p>
                )}
                <label className="block text-sm font-medium text-slate-700">
                  Feedback
                  <textarea
                    rows={2}
                    maxLength={2000}
                    value={feedback}
                    onChange={(e) => setFeedback(e.target.value)}
                    placeholder="Required when requesting changes"
                    className={FIELD}
                  />
                </label>
                <div className="flex flex-col-reverse justify-end gap-2 sm:flex-row">
                  <BaseButton
                    variant="destructive"
                    loading={reviewBusy === "reject"}
                    disabled={!feedback.trim()}
                    onClick={() => decide("reject")}
                  >
                    <XCircle className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                    Request Changes
                  </BaseButton>
                  <BaseButton variant="primary" loading={reviewBusy === "approve"} onClick={() => decide("approve")}>
                    <CheckCircle className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                    Approve &amp; Mark Done
                  </BaseButton>
                </div>
              </section>
            )}

            <div role="tablist" aria-label="Card history" className="flex border-b border-slate-200/70">
              {(["comments", "activity"] as const).map((t) => (
                <BaseButton
                  key={t}
                  role="tab"
                  variant="ghost"
                  aria-selected={tab === t}
                  onClick={() => setTab(t)}
                  className={`-mb-px rounded-none! border-b-2 hover:bg-transparent! ${
                    tab === t ? "border-slate-900 text-slate-900!" : "border-transparent text-slate-500 hover:text-slate-900!"
                  }`}
                >
                  {t === "comments" ? (
                    <MessageSquare className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                  ) : (
                    <History className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                  )}
                  {t === "comments" ? "Comments" : "Activity Log"}
                </BaseButton>
              ))}
            </div>

            {tab === "activity" ? (
              <section aria-label="Activity log">
                {activities === null ? (
                  <p className="text-sm text-slate-500">Loading activity…</p>
                ) : activities.length === 0 ? (
                  <p className="text-sm text-slate-500">No activity recorded yet.</p>
                ) : (
                  <ol className="space-y-3 border-l border-slate-200 pl-4">
                    {activities.map((a) => (
                      <li key={a.id} className="relative text-sm">
                        <Clock className="absolute -left-[25px] top-0.5 h-4 w-4 rounded-full bg-white text-slate-400" strokeWidth={1.75} />
                        <p className="break-words text-slate-800">
                          <span className="font-medium">{a.actor_name ?? "Someone"}</span> {a.detail}
                        </p>
                        <p className="text-xs text-slate-400">
                          {formatDate(a.created_at)} · {new Date(a.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                        </p>
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            ) : (
            <section aria-label="Comments" className="space-y-3">
              <h3 className="text-sm font-semibold text-slate-900">Comments ({card.comments.length})</h3>
              <CommentList
                comments={card.comments}
                currentUserId={user?.id}
                onSave={saveComment}
                onDelete={deleteComment}
              />
              <form onSubmit={postComment} className="space-y-2">
                <textarea
                  rows={3}
                  maxLength={2000}
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  placeholder="Write a comment…"
                  aria-label="New comment"
                  className={FIELD}
                />
                <div className="flex justify-end">
                  <BaseButton type="submit" loading={posting} disabled={!newComment.trim()}>
                    <Send className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                    Post comment
                  </BaseButton>
                </div>
              </form>
            </section>
            )}
          </div>
        )}
      </BaseModal>
      <BaseModal
        isOpen={confirmDelete}
        title="Delete card?"
        onClose={() => setConfirmDelete(false)}
        footer={
          <>
            <BaseButton variant="secondary" onClick={() => setConfirmDelete(false)}>
              Cancel
            </BaseButton>
            <BaseButton variant="destructive" loading={deleting} onClick={deleteCard}>
              Delete
            </BaseButton>
          </>
        }
      >
        <p className="text-sm text-slate-700">This card and its comments will be removed.</p>
      </BaseModal>
    </>
  );
}
