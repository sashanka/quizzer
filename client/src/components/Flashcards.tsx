import { useState, useEffect, useCallback } from "react";
import axios from "axios";

interface Card { front: string; back: string; chapter: string; id: string }
interface Deck { id: string; title: string; description?: string; cards: Card[] }

interface PublishResult {
  decks: number; cards: number; branch: string;
  committed: boolean; live: boolean; url: string | null;
}

const API = "http://localhost:3000/api";

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export default function Flashcards() {
  const [decks, setDecks] = useState<Deck[] | null>(null);
  const [active, setActive] = useState<Deck | null>(null);
  const [queue, setQueue] = useState<Card[]>([]);
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const [publishing, setPublishing] = useState(false);
  const [published, setPublished] = useState<PublishResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    axios.get(`${API}/decks`)
      .then(res => setDecks(res.data.decks))
      .catch(() => setDecks([]));
  }, []);

  const open = (d: Deck) => {
    setActive(d);
    setQueue(shuffle(d.cards));
    setIdx(0);
    setFlipped(false);
  };

  const publish = useCallback(async (deck: Deck) => {
    setPublishing(true);
    setError(null);
    setPublished(null);
    try {
      const res = await axios.post(`${API}/publish/${encodeURIComponent(deck.id)}`);
      setPublished(res.data);
      // Published decks leave the preview queue.
      setDecks(cur => (cur ?? []).filter(d => d.id !== deck.id));
      setActive(null);
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? (err.response?.data as { error?: string } | undefined)?.error
        : undefined;
      setError(msg || "Publish failed. Check the server logs.");
    } finally {
      setPublishing(false);
    }
  }, []);

  const card = queue[idx];
  const done = active && idx >= queue.length;

  // ---- deck library ------------------------------------------------------
  if (!active) {
    return (
      <div className="max-w-2xl mx-auto p-6 space-y-6">
        <div className="text-center space-y-2">
          <h2 className="text-3xl font-bold tracking-tight">Your Decks</h2>
          <p className="text-muted-foreground text-sm">
            Preview a deck before you publish it.
          </p>
        </div>

        {decks === null && <p className="text-center text-muted-foreground">Loading…</p>}

        {decks?.length === 0 && (
          <div className="rounded-lg border border-dashed p-10 text-center space-y-1">
            <p className="font-medium">No decks to preview</p>
            <p className="text-sm text-muted-foreground">
              Everything you have generated is published. Make another from the
              Quiz Generator tab with Flashcards selected.
            </p>
          </div>
        )}

        <div className="space-y-2">
          {decks?.map(d => (
            <button
              key={d.id}
              onClick={() => open(d)}
              className="w-full text-left rounded-lg border bg-card hover:border-primary transition-colors p-4 flex items-center gap-4"
            >
              <span className="flex-1 min-w-0">
                <span className="block font-medium">{d.title}</span>
                <span className="block text-xs text-muted-foreground mt-0.5">
                  {d.cards.length} {d.cards.length === 1 ? "card" : "cards"}
                </span>
              </span>
              <span className="text-xs text-muted-foreground">Preview →</span>
            </button>
          ))}
        </div>

        {(error || published) && (
          <div className="rounded-lg border p-4 text-sm space-y-1">
            {error && <p className="text-destructive">{error}</p>}
            {published && (
              <>
                <p className="font-medium text-green-700 dark:text-green-400">
                  Published. The page now carries {published.decks}{' '}
                  deck{published.decks === 1 ? '' : 's'}, {published.cards} cards.
                </p>
                {published.live ? (
                  <p>
                    Live at{' '}
                    <a className="underline" href={published.url ?? '#'} target="_blank" rel="noreferrer">
                      {published.url}
                    </a>{' '}
                    (allow a minute for GitHub Pages).
                  </p>
                ) : (
                  <p className="text-muted-foreground">
                    Pushed to <code>{published.branch}</code>. It goes live once that branch is
                    merged into <code>main</code> and GitHub Pages is enabled.
                  </p>
                )}
              </>
            )}
          </div>
        )}

      </div>
    );
  }

  // ---- preview -----------------------------------------------------------
  return (
    <div className="max-w-2xl mx-auto p-6 space-y-5">
      <button onClick={() => setActive(null)} className="text-sm text-muted-foreground underline">
        ← All decks
      </button>

      <div className="flex items-baseline justify-between">
        <h2 className="text-xl font-semibold">{active.title}</h2>
        <span className="text-sm text-muted-foreground tabular-nums">
          {done ? "end" : `${idx + 1} / ${queue.length}`}
        </span>
      </div>

      {done ? (
        <div className="rounded-xl border p-12 text-center space-y-4">
          <p className="font-medium">You have seen every card.</p>
          <button onClick={() => open(active)} className="text-sm underline">
            Shuffle and preview again
          </button>
        </div>
      ) : (
        <>
          <div
            onClick={() => setFlipped(f => !f)}
            className={
              "rounded-xl border p-10 min-h-[260px] flex flex-col items-center justify-center text-center cursor-pointer transition-colors " +
              (flipped ? "bg-green-500/5 border-green-500/30" : "bg-card")
            }
          >
            <span className="text-[10px] tracking-[0.2em] uppercase text-muted-foreground mb-4">
              {flipped ? "Answer" : "Question"}
            </span>
            <p className="text-lg leading-relaxed">{flipped ? card.back : card.front}</p>
            {!flipped && (
              <span className="text-[10px] tracking-[0.2em] text-muted-foreground mt-6">
                CLICK TO FLIP
              </span>
            )}
          </div>

          <div className="flex gap-3">
            <button
              onClick={() => { setFlipped(false); setIdx(i => i - 1); }}
              disabled={idx === 0}
              className="flex-1 py-3 rounded-lg border text-sm disabled:opacity-40"
            >
              ← Previous
            </button>
            <button
              onClick={() => { setFlipped(false); setIdx(i => i + 1); }}
              className="flex-1 py-3 rounded-lg border text-sm"
            >
              Next →
            </button>
          </div>

          <p className="text-xs text-muted-foreground text-center">
            Preview only — progress is not saved here. The published page tracks what your
            reader keeps missing.
          </p>

          <div className="rounded-lg border p-5 space-y-3">
            <div>
              <h3 className="font-medium">Publish this deck</h3>
              <p className="text-sm text-muted-foreground mt-1">
                Adds <span className="text-foreground">{active.title}</span> to the shared study
                page and removes it from this list. Read the cards above first — publishing puts
                them in front of your reader.
              </p>
            </div>
            <button
              onClick={() => publish(active)}
              disabled={publishing}
              className={
                "w-full py-3 rounded-lg font-medium transition-colors " +
                (publishing
                  ? "bg-muted text-muted-foreground cursor-not-allowed"
                  : "bg-primary text-primary-foreground hover:bg-primary/90")
              }
            >
              {publishing ? "Publishing…" : `Publish ${active.cards.length} cards`}
            </button>
            {error && <p className="text-sm text-destructive">{error}</p>}
          </div>
        </>
      )}
    </div>
  );
}
