import React, { useState, useRef } from 'react';
import axios from 'axios';
import { Upload, FileText, Check, Loader2, Link as LinkIcon, AlertCircle } from 'lucide-react';
import { cn } from '../lib/utils';

type Mode = 'quiz' | 'flashcards';
interface SkippedQuestion {
  sectionIndex: number;
  questionIndex: number;
  question?: string;
  reasons: string[];
}


export const QuizGenerator = ({ onDeckCreated }: { onDeckCreated?: () => void }) => {
  const [file, setFile] = useState<File | null>(null);
  const [mode, setMode] = useState<Mode>('quiz');
  const [prompt, setPrompt] = useState('');
  const [prompts, setPrompts] = useState<Record<Mode, string>>({ quiz: '', flashcards: '' });
  const [loading, setLoading] = useState(false);
  const [successUrl, setSuccessUrl] = useState<string | null>(null);
  const [deckResult, setDeckResult] = useState<{ title: string; cards: number } | null>(null);
  const [skippedQuestions, setSkippedQuestions] = useState<SkippedQuestion[]>([]);
  const [savedFilename, setSavedFilename] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load default prompt on mount
  React.useEffect(() => {
    const fetchConfig = async () => {
      try {
        const response = await axios.get('http://localhost:3000/api/config');
        const loaded = {
          quiz: response.data.defaultPrompt || '',
          flashcards: response.data.deckPrompt || '',
        };
        setPrompts(loaded);
        setPrompt(loaded.quiz);
      } catch (error) {
        console.error('Failed to fetch config:', error);
        // Fallback if needed, or leave empty
      }
    };
    fetchConfig();
  }, []);

  const switchMode = (next: Mode) => {
    if (next === mode) return;
    // Keep whatever the user edited in the mode they are leaving.
    setPrompts((p) => ({ ...p, [mode]: prompt }));
    setPrompt(prompts[next]);
    setMode(next);
    setError(null);
    setSuccessUrl(null);
    setSkippedQuestions([]);
    setSavedFilename(null);
    setDeckResult(null);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
      setError(null);
    }
  };



  const handleSubmit = async () => {
    if (!file) {
      setError('Please upload a file.');
      return;
    }

    setLoading(true);
    setError(null);
    setSuccessUrl(null);
    setSkippedQuestions([]);
    setSavedFilename(null);
    setDeckResult(null);

    const formData = new FormData();
    formData.append('file', file);
    formData.append('prompt', prompt);

    const endpoint = mode === 'quiz' ? 'generate-quiz' : 'generate-deck';

    try {
      const response = await axios.post(`http://localhost:3000/api/${endpoint}`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      setSkippedQuestions(response.data.skippedQuestions || []);
      setSavedFilename(response.data.filename || null);
      if (response.data.success) {
        if (mode === 'quiz') {
          setSuccessUrl(response.data.formUrl);
        } else {
          setDeckResult({
            title: response.data.deck.title,
            cards: response.data.deck.cards.length,
          });
        }
      }
    } catch (err) {
      console.error(err);
      const serverMessage = axios.isAxiosError(err)
        ? (err.response?.data as { error?: string } | undefined)?.error
        : undefined;
      if (axios.isAxiosError(err)) {
        setSkippedQuestions(err.response?.data?.skippedQuestions || []);
        setSavedFilename(err.response?.data?.filename || null);
      }
      setError(
        serverMessage ||
          `Failed to generate ${mode === 'quiz' ? 'quiz' : 'flashcards'}. Please check backend logs/keys.`
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-2xl mx-auto p-6 space-y-8">
      <div className="text-center space-y-2">
        <h1 className="text-4xl font-bold tracking-tight">Quizzer AI</h1>
        <p className="text-muted-foreground">
          {mode === 'quiz'
            ? 'Turn your documents into Google Forms quizzes instantly.'
            : 'Turn your documents into flashcard decks for studying.'}
        </p>
      </div>

      {/* What are you making? */}
      <div className="flex justify-center">
        <div className="inline-flex rounded-lg border bg-muted/30 p-1 gap-1">
          {([
            { id: 'quiz', label: 'Quiz', hint: 'Creates a Google Form' },
            { id: 'flashcards', label: 'Flashcards', hint: 'Creates a study deck' },
          ] as const).map((opt) => (
            <button
              key={opt.id}
              onClick={() => switchMode(opt.id)}
              title={opt.hint}
              disabled={loading}
              className={cn(
                'px-4 py-2 rounded-md text-sm font-medium transition-colors',
                mode === opt.id
                  ? 'bg-background shadow-sm text-foreground'
                  : 'text-muted-foreground hover:text-foreground',
                loading && 'opacity-50 cursor-not-allowed'
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Input Area */}
      <div className="flex flex-col rounded-xl border bg-card focus-within:ring-2 focus-within:ring-ring focus-within:border-primary overflow-hidden shadow-sm transition-all">
        <textarea
          className="w-full min-h-[400px] p-4 bg-transparent border-none resize-none focus:outline-none focus:ring-0 text-base leading-relaxed"
          placeholder={
            mode === 'quiz'
              ? 'Enter custom instructions or content for the quiz generation...'
              : 'Enter custom instructions for the flashcard deck...'
          }
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
        />

        {/* Toolbar */}
        <div className="flex items-center gap-3 p-3 border-t bg-muted/30">
          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-2 px-3 py-1.5 rounded-md bg-secondary hover:bg-secondary/80 transition-colors text-secondary-foreground text-sm font-medium"
            title="Upload file"
          >
            <Upload className="w-4 h-4" />
            <span>Attach File</span>
          </button>

          {file ? (
            <span className="flex items-center gap-1 text-xs text-primary font-medium bg-primary/10 px-2 py-1 rounded">
              <FileText className="w-3 h-3" />
              {file.name}
            </span>
          ) : (
            <span className="text-xs text-muted-foreground">
              Supported formats: PDF, TXT
            </span>
          )}
        </div>

        <input
          type="file"
          ref={fileInputRef}
          className="hidden"
          accept=".pdf,.txt"
          onChange={handleFileChange}
        />
      </div>

      {/* Submit Button */}
      <button
        onClick={handleSubmit}
        disabled={loading || !file} // Keep disabled logic? Or allow prompt-only if file optional in future? Current backend requires file.
        className={cn(
          "w-full py-4 px-6 rounded-lg font-medium text-lg text-primary-foreground transition-all flex items-center justify-center gap-2",
          loading || !file ? "bg-muted text-muted-foreground cursor-not-allowed" : "bg-primary hover:bg-primary/90 shadow-lg hover:shadow-xl"
        )}
      >
        {loading ? (
          <>
            <Loader2 className="w-6 h-6 animate-spin" />
            {mode === 'quiz' ? 'Generating Quiz...' : 'Generating Flashcards...'}
          </>
        ) : (
          <>
            {mode === 'quiz' ? 'Generate Quiz' : 'Generate Flashcards'}
          </>
        )}
      </button>

      {/* Error/Success Messages */}
      {error && (
        <div className="p-4 bg-destructive/10 text-destructive rounded-md flex items-center gap-3">
          <AlertCircle className="w-5 h-5" />
          <p>{error}</p>
        </div>
      )}

      {mode === 'quiz' && savedFilename && (
        <p className="text-sm text-muted-foreground">
          Saved quiz: <code>{savedFilename}</code>. You can correct this JSON and replay it.
        </p>
      )}

      {skippedQuestions.length > 0 && (
        <div role="status" className="p-4 border rounded-md space-y-2">
          <h3 className="font-semibold">{skippedQuestions.length} question(s) skipped</h3>
          <p className="text-sm">{successUrl ? 'The remaining valid questions were kept. Review these before replaying.' : 'Correct these questions in the saved JSON before replaying.'}</p>
          <ul className="list-disc pl-5 text-sm space-y-2">
            {skippedQuestions.map((item) => (
              <li key={`${item.sectionIndex}:${item.questionIndex}`}>
                Section {item.sectionIndex + 1}, question {item.questionIndex + 1}
                {item.question ? `: ${item.question}` : ''} — {item.reasons.join('; ')}
              </li>
            ))}
          </ul>
        </div>
      )}

      {deckResult && (
        <div className="p-6 bg-green-500/10 border border-green-500/20 rounded-lg space-y-3">
          <div className="flex items-center gap-3 text-green-700 dark:text-green-400">
            <div className="p-2 bg-green-500/20 rounded-full">
              <Check className="w-5 h-5" />
            </div>
            <h3 className="font-semibold text-lg">Deck Created</h3>
          </div>
          <p className="text-sm text-muted-foreground ml-1">
            <span className="font-medium text-foreground">{deckResult.title}</span> — {deckResult.cards} cards.
            Preview it before publishing.
          </p>
          <button
            onClick={onDeckCreated}
            className="ml-1 inline-flex items-center gap-2 px-4 py-2 rounded-md bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors"
          >
            Preview deck
            <LinkIcon className="w-4 h-4" />
          </button>
        </div>
      )}

      {successUrl && (
        <div className="p-6 bg-green-500/10 border border-green-500/20 rounded-lg space-y-3">
          <div className="flex items-center gap-3 text-green-700 dark:text-green-400">
            <div className="p-2 bg-green-500/20 rounded-full">
              <Check className="w-5 h-5" />
            </div>
            <h3 className="font-semibold text-lg">Quiz Generated Successfully!</h3>
          </div>
          <p className="text-sm text-muted-foreground ml-1">Your Google Form is ready. Click the link below to view it.</p>
          <a
            href={successUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 text-primary hover:underline font-medium break-all"
          >
            <LinkIcon className="w-4 h-4" />
            {successUrl}
          </a>
        </div>
      )}
    </div>
  );
};
