import { useMemo, useState } from 'react';
import { Pencil, Plus, Search, StickyNote, Trash2, X } from 'lucide-react';
import type { DeskNote } from '../../types';

interface NotesAppProps {
  notes: DeskNote[];
  onCreate: () => DeskNote;
  onUpdate: (id: string, patch: { title?: string; content?: string }) => void;
  onDelete: (id: string) => void;
}

export function NotesApp({ notes, onCreate, onUpdate, onDelete }: NotesAppProps) {
  const [selectedId, setSelectedId] = useState<string | null>(notes[0]?.id ?? null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const sorted = [...notes].sort((a, b) => b.updatedAt - a.updatedAt);
    if (!q) return sorted;
    return sorted.filter(
      (n) => n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q)
    );
  }, [notes, query]);

  const activeNote = notes.find((n) => n.id === selectedId) ?? filtered[0] ?? null;

  const handleNew = () => {
    const created = onCreate();
    setSelectedId(created.id);
    setEditing(true);
  };

  const handleDelete = () => {
    if (!activeNote) return;
    onDelete(activeNote.id);
    setEditing(false);
    setSelectedId(null);
  };

  return (
    <div className="flex flex-col min-h-[420px]">
      {searchOpen && (
        <div className="flex items-center gap-2 border-b-2 border-[var(--ink-border)] px-4 py-2.5">
          <Search className="h-4 w-4 shrink-0" />
          <input
            type="search"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search notes…"
            className="flex-1 bg-transparent text-sm focus:outline-none"
          />
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setSearchOpen(false);
            }}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg hover:bg-[var(--ink-surface)]"
            aria-label="Close search"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {editing && activeNote ? (
        <div className="flex flex-1 flex-col p-5 gap-3">
          <input
            type="text"
            value={activeNote.title}
            onChange={(e) => onUpdate(activeNote.id, { title: e.target.value })}
            placeholder="Note title"
            className="ink-input min-h-[44px] px-3.5 font-display text-lg font-bold"
          />
          <textarea
            value={activeNote.content}
            onChange={(e) => onUpdate(activeNote.id, { content: e.target.value })}
            placeholder="Write your note here…"
            className="ink-input flex-1 min-h-[240px] p-3.5 text-sm leading-relaxed resize-none"
          />
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="ink-btn-primary min-h-[42px] px-5 text-sm font-medium"
            >
              Done
            </button>
          </div>
        </div>
      ) : (
        <div className="flex-1 divide-y divide-[var(--ink-hairline)]">
          {filtered.length === 0 ? (
            <div className="p-8 text-center text-sm text-[var(--ink-muted)]">
              No notes found. Tap New to create one.
            </div>
          ) : (
            filtered.map((note) => {
              const isSelected = activeNote?.id === note.id;
              return (
                <button
                  key={note.id}
                  type="button"
                  onClick={() => setSelectedId(note.id)}
                  onDoubleClick={() => {
                    setSelectedId(note.id);
                    setEditing(true);
                  }}
                  data-tv-focusable="true"
                  className={`flex w-full min-h-[54px] items-center justify-between gap-4 px-5 py-3 text-left transition-colors ${
                    isSelected ? 'bg-[var(--ink-surface)] font-semibold' : 'hover:bg-[var(--ink-surface)]/60'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <StickyNote className="h-4 w-4 shrink-0" />
                    <span className="truncate text-sm sm:text-base">{note.title || 'Untitled Note'}</span>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-[var(--ink-muted)] whitespace-nowrap shrink-0">
                    {new Date(note.updatedAt).toLocaleDateString('en-GB', {
                      day: 'numeric',
                      month: 'short',
                    })}
                  </span>
                </button>
              );
            })
          )}

          {activeNote && (
            <div className="p-5 bg-[var(--ink-surface)]/45">
              <p className="text-xs font-bold text-[var(--ink-muted)] mb-1">Preview</p>
              <p className="text-sm whitespace-pre-line leading-relaxed line-clamp-4">
                {activeNote.content || 'Empty note. Tap Edit to add text.'}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Bottom Action Bar matching screenshot */}
      <div className="grid grid-cols-4 border-t-2 border-[var(--ink-border)] divide-x divide-[var(--ink-border)]">
        <button
          type="button"
          onClick={handleNew}
          data-tv-focusable="true"
          className="inline-flex min-h-[48px] items-center justify-center gap-2 text-xs sm:text-sm font-medium hover:bg-[var(--ink-surface)]"
        >
          <Plus className="h-4 w-4" />
          <span>New</span>
        </button>
        <button
          type="button"
          onClick={() => activeNote && setEditing(true)}
          disabled={!activeNote}
          data-tv-focusable="true"
          className="inline-flex min-h-[48px] items-center justify-center gap-2 text-xs sm:text-sm font-medium hover:bg-[var(--ink-surface)] disabled:opacity-40"
        >
          <Pencil className="h-4 w-4" />
          <span>Edit</span>
        </button>
        <button
          type="button"
          onClick={handleDelete}
          disabled={!activeNote}
          data-tv-focusable="true"
          className="inline-flex min-h-[48px] items-center justify-center gap-2 text-xs sm:text-sm font-medium hover:bg-[var(--ink-surface)] disabled:opacity-40"
        >
          <Trash2 className="h-4 w-4" />
          <span>Delete</span>
        </button>
        <button
          type="button"
          onClick={() => setSearchOpen((s) => !s)}
          data-tv-focusable="true"
          className="inline-flex min-h-[48px] items-center justify-center gap-2 text-xs sm:text-sm font-medium hover:bg-[var(--ink-surface)]"
        >
          <Search className="h-4 w-4" />
          <span>Search</span>
        </button>
      </div>
    </div>
  );
}
