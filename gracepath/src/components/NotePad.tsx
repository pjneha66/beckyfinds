"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, Lock, NotebookPen, Pencil, Plus, Trash2, X } from "lucide-react";
import { useGraceStore, type NotePadNote } from "@/stores/useGraceStore";

const RING_COUNT = 7;
const SAVE_DELAY_MS = 350;
const NEW_NOTE = "new-note";

interface NoteDraft {
  title: string;
  body: string;
}

function shortDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function NotePad({ open, onClose }: { open: boolean; onClose: () => void }) {
  const notes = useGraceStore((s) => s.notePadNotes);
  const addNotePadNote = useGraceStore((s) => s.addNotePadNote);
  const updateNotePadNote = useGraceStore((s) => s.updateNotePadNote);
  const deleteNotePadNote = useGraceStore((s) => s.deleteNotePadNote);

  const [activeId, setActiveId] = useState<string | null>(null);
  const [draft, setDraft] = useState<NoteDraft | null>(null);
  const [saving, setSaving] = useState(false);

  const draftRef = useRef<NoteDraft | null>(null);
  const activeIdRef = useRef<string | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bodyRef = useRef<HTMLTextAreaElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    draftRef.current = draft;
  }, [draft]);

  useEffect(() => {
    activeIdRef.current = activeId;
  }, [activeId]);

  const commit = useCallback(() => {
    if (saveTimer.current) {
      clearTimeout(saveTimer.current);
      saveTimer.current = null;
    }
    const current = draftRef.current;
    if (!current) return;
    const title = current.title.trim();
    const body = current.body.replace(/\s+$/, "");
    if (!title && !body.trim()) {
      setSaving(false);
      return;
    }
    const id = activeIdRef.current;
    if (id && id !== NEW_NOTE) {
      updateNotePadNote(id, { title, body });
    } else {
      const created = addNotePadNote({ title, body });
      activeIdRef.current = created;
      setActiveId(created);
    }
    setSaving(false);
  }, [addNotePadNote, updateNotePadNote]);

  const scheduleSave = useCallback(() => {
    setSaving(true);
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(commit, SAVE_DELAY_MS);
  }, [commit]);

  const closeNotes = useCallback(() => {
    commit();
    onClose();
  }, [commit, onClose]);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus();
    return () => previous?.focus?.();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeNotes();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, closeNotes]);

  useEffect(() => () => commit(), [commit]);

  useEffect(() => {
    const el = bodyRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [draft, activeId, open]);

  const updateDraft = (patch: Partial<NoteDraft>) => {
    const next = { ...(draftRef.current ?? { title: "", body: "" }), ...patch };
    draftRef.current = next;
    setDraft(next);
    scheduleSave();
  };

  const startNewNote = () => {
    commit();
    const empty = { title: "", body: "" };
    draftRef.current = empty;
    activeIdRef.current = NEW_NOTE;
    setDraft(empty);
    setActiveId(NEW_NOTE);
    setSaving(false);
  };

  const openNote = (note: NotePadNote) => {
    commit();
    const next = { title: note.title, body: note.body };
    draftRef.current = next;
    activeIdRef.current = note.id;
    setDraft(next);
    setActiveId(note.id);
    setSaving(false);
  };

  const backToNotes = () => {
    commit();
    draftRef.current = null;
    activeIdRef.current = null;
    setDraft(null);
    setActiveId(null);
    setSaving(false);
  };

  if (!open) return null;

  const sortedNotes = [...notes].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const activeNote = activeId ? notes.find((note) => note.id === activeId) : undefined;
  const dateLabel = shortDate(activeNote?.createdAt ?? new Date().toISOString());
  const countLabel = `${sortedNotes.length} ${sortedNotes.length === 1 ? "note" : "notes"}`;

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label="Notes"
      tabIndex={-1}
      className="gp-notepad fixed inset-0 z-50 flex flex-col"
    >
      <header className="gp-notepad-bar">
        <div className="flex min-w-0 items-center gap-2">
          {draft ? (
            <button
              type="button"
              onClick={backToNotes}
              aria-label="Back to all notes"
              className="gp-notepad-icon-btn"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          ) : (
            <span aria-hidden="true" className="gp-notepad-mark">
              <NotebookPen className="w-5 h-5" />
            </span>
          )}
          <div className="min-w-0">
            <h2 className="font-display text-base font-semibold leading-tight">Notes</h2>
            <p
              className="inline-flex items-center gap-1 truncate text-[11px]"
              style={{ color: "var(--gp-muted)" }}
            >
              <Lock className="w-3 h-3 shrink-0" />
              {draft
                ? saving
                  ? "Saving on this device…"
                  : "Saved on this device"
                : `${countLabel} on this device`}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {draft ? (
            <span className="gp-notepad-saved" aria-hidden="true">
              {saving ? "Saving…" : <><Check className="w-3.5 h-3.5" /> Saved</>}
            </span>
          ) : (
            <button type="button" onClick={startNewNote} className="gp-notepad-pill">
              <Plus className="w-4 h-4" />
              <span>New</span>
            </button>
          )}
          <button type="button" onClick={closeNotes} aria-label="Close notes" className="gp-notepad-icon-btn">
            <X className="w-5 h-5" />
          </button>
        </div>
      </header>

      <div className="gp-notepad-desk flex-1 overflow-y-auto overscroll-contain px-3 py-6 sm:px-6 sm:py-10">
        {draft ? (
          <div className="mx-auto w-full max-w-3xl">
            <div className="gp-notepad-sheet">
              <div className="gp-notepad-rings" aria-hidden="true">
                {Array.from({ length: RING_COUNT }, (_, index) => (
                  <span key={index} className="gp-notepad-punch">
                    <span className="gp-notepad-hole" />
                    <span className="gp-notepad-ring" />
                  </span>
                ))}
              </div>
              <div className="gp-notepad-page">
                <div className="gp-notepad-meta">
                  <span>{dateLabel}</span>
                  <span className="inline-flex items-center gap-1">
                    {saving ? "…" : <Check className="w-3.5 h-3.5" />}
                  </span>
                </div>
                <input
                  type="text"
                  value={draft.title}
                  onChange={(event) => updateDraft({ title: event.target.value })}
                  placeholder="Give this note a title"
                  aria-label="Note title"
                  autoComplete="off"
                  spellCheck
                  className="gp-notepad-title"
                />
                <textarea
                  ref={bodyRef}
                  value={draft.body}
                  onChange={(event) => updateDraft({ body: event.target.value })}
                  placeholder="Write it down — a thought, a line, something to remember…"
                  aria-label="Note text"
                  rows={1}
                  spellCheck
                  className="gp-notepad-area"
                />
              </div>
              <span className="gp-notepad-dogear" aria-hidden="true" />
            </div>
          </div>
        ) : (
          <div className="mx-auto w-full max-w-4xl">
            <div className="mb-4 flex items-end justify-between gap-3 px-1">
              <div>
                <p className="gp-eyebrow">Your notes</p>
                <p className="mt-1 text-sm" style={{ color: "var(--gp-muted)" }}>
                  Quick pages, kept on this device and never sent anywhere.
                </p>
              </div>
              <span className="hidden text-xs sm:inline" style={{ color: "var(--gp-muted)" }}>
                {countLabel}
              </span>
            </div>

            {sortedNotes.length === 0 ? (
              <button type="button" onClick={startNewNote} className="gp-notepad-empty">
                <span className="gp-notepad-rings" aria-hidden="true">
                  {Array.from({ length: RING_COUNT }, (_, index) => (
                    <span key={index} className="gp-notepad-punch">
                      <span className="gp-notepad-hole" />
                      <span className="gp-notepad-ring" />
                    </span>
                  ))}
                </span>
                <span className="gp-notepad-empty-title">Nothing written yet.</span>
                <span className="mt-1 block text-sm" style={{ color: "var(--gp-paper-muted)" }}>
                  Start a page with a thought, a list, or one thing from today.
                </span>
                <span className="gp-notepad-empty-cta">
                  <Pencil className="w-4 h-4" /> Start writing…
                </span>
                <span className="gp-notepad-dogear" aria-hidden="true" />
              </button>
            ) : (
              <ul className="grid gap-5 sm:grid-cols-2">
                {sortedNotes.map((note) => (
                  <li key={note.id} className="relative">
                    <button type="button" onClick={() => openNote(note)} className="gp-note-card">
                      <span className="gp-note-card-date">{shortDate(note.updatedAt)}</span>
                      <span className="gp-note-card-title">{note.title || "Untitled note"}</span>
                      <span className="gp-note-card-body">{note.body || "No words yet."}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteNotePadNote(note.id)}
                      aria-label={`Delete ${note.title || "untitled note"}`}
                      className="gp-note-card-delete"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
