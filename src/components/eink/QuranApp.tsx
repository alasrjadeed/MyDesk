import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Pause,
  Play,
  Search,
  SkipBack,
  SkipForward,
  Volume2,
} from 'lucide-react';
import { TRANSLATIONS } from '../../data/i18n';
import { RAMADAN_AYATS } from '../../data/ramadanAyats';
import type { AppLanguage, UrduTranslationId } from '../../types';
import {
  URDU_TRANSLATIONS,
  fetchSurahList,
  fetchSurahWithAudio,
  type QuranAyahItem,
  type SurahBundle,
  type SurahMeta,
} from '../../utils/freeApis';

interface QuranAppProps {
  language: AppLanguage;
  urduTranslation: UrduTranslationId;
  onChangeUrduTranslation: (id: UrduTranslationId) => void;
}

type AudioMode = 'ar-ur' | 'ar-en' | 'ar' | 'ur' | 'en';
type TrackLang = 'ar' | 'ur' | 'en';

const LAST_SURAH_KEY = 'arooj_last_surah_v1';

const AUDIO_MODES: { id: AudioMode; label: string; tracks: TrackLang[] }[] = [
  { id: 'ar-ur', label: 'Arabic + Urdu', tracks: ['ar', 'ur'] },
  { id: 'ar-en', label: 'Arabic + English', tracks: ['ar', 'en'] },
  { id: 'ar', label: 'Arabic Only', tracks: ['ar'] },
  { id: 'ur', label: 'Urdu Audio', tracks: ['ur'] },
  { id: 'en', label: 'English Audio', tracks: ['en'] },
];

const TRACK_LABELS: Record<TrackLang, string> = {
  ar: 'Arabic (Alafasy)',
  ur: 'Urdu (Shamshad Ali Khan)',
  en: 'English (Ibrahim Walk)',
};

export function QuranApp({
  language,
  urduTranslation,
  onChangeUrduTranslation,
}: QuranAppProps) {
  const t = TRANSLATIONS[language];

  const [surahs, setSurahs] = useState<SurahMeta[]>([]);
  const [surahSearch, setSurahSearch] = useState('');
  const [selectedSurahNum, setSelectedSurahNum] = useState<number>(() => {
    try {
      const saved = Number(window.localStorage.getItem(LAST_SURAH_KEY));
      return saved >= 1 && saved <= 114 ? saved : 1;
    } catch {
      return 1;
    }
  });
  const [bundle, setBundle] = useState<SurahBundle | null>(null);
  const [loadingSurahs, setLoadingSurahs] = useState(true);
  const [loadingBundle, setLoadingBundle] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [audioMode, setAudioMode] = useState<AudioMode>(() =>
    language === 'en' ? 'ar-en' : 'ar-ur'
  );
  const [showUrduText, setShowUrduText] = useState(true);
  const [showEnglishText, setShowEnglishText] = useState(true);
  const [autoAdvance, setAutoAdvance] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('arooj_quran_autonext_v1') !== 'false';
    } catch {
      return true;
    }
  });

  const [activeAyahIdx, setActiveAyahIdx] = useState(0);
  const [activeTrack, setActiveTrack] = useState<TrackLang>('ar');
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement>(null);
  const preloadRef = useRef<HTMLAudioElement | null>(null);
  const usedFallbackRef = useRef(false);
  const shouldPlayRef = useRef(false);
  const isTransitioningRef = useRef(false);
  const ayahRefs = useRef<Record<number, HTMLDivElement | null>>({});

  // Fresh refs so audio event handlers never read stale closures
  const bundleRef = useRef<SurahBundle | null>(null);
  const activeAyahIdxRef = useRef(0);
  const activeTrackRef = useRef<TrackLang>('ar');
  const autoAdvanceRef = useRef(autoAdvance);
  const audioModeRef = useRef<AudioMode>(audioMode);

  bundleRef.current = bundle;
  activeAyahIdxRef.current = activeAyahIdx;
  activeTrackRef.current = activeTrack;
  autoAdvanceRef.current = autoAdvance;
  audioModeRef.current = audioMode;

  useEffect(() => {
    try {
      window.localStorage.setItem('arooj_quran_autonext_v1', String(autoAdvance));
    } catch {
      // Ignore storage errors
    }
  }, [autoAdvance]);

  const modeConfig = useMemo(
    () => AUDIO_MODES.find((m) => m.id === audioMode) ?? AUDIO_MODES[0],
    [audioMode]
  );

  // Load 114 Surah index
  useEffect(() => {
    let active = true;
    setLoadingSurahs(true);
    fetchSurahList()
      .then((list) => {
        if (active) setSurahs(list);
      })
      .catch(() => {
        if (active) setError('Could not load Surah list. Please check your connection.');
      })
      .finally(() => {
        if (active) setLoadingSurahs(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Load selected Surah text + audio URLs
  useEffect(() => {
    let active = true;
    setLoadingBundle(true);
    setError(null);
    setAudioError(null);
    setIsPlaying(false);
    shouldPlayRef.current = false;
    isTransitioningRef.current = false;
    audioRef.current?.pause();
    if (audioRef.current) {
      audioRef.current.removeAttribute('src');
    }
    const firstTrack = (AUDIO_MODES.find((m) => m.id === audioModeRef.current) ?? AUDIO_MODES[0])
      .tracks[0];
    setActiveAyahIdx(0);
    setActiveTrack(firstTrack);
    activeAyahIdxRef.current = 0;
    activeTrackRef.current = firstTrack;

    try {
      window.localStorage.setItem(LAST_SURAH_KEY, String(selectedSurahNum));
    } catch {
      // Ignore storage quota issues
    }

    fetchSurahWithAudio(selectedSurahNum, urduTranslation)
      .then((data) => {
        if (active) setBundle(data);
      })
      .catch(() => {
        if (active) {
          setBundle(null);
          setError('Could not load this Surah right now. Connect to the internet and try again.');
        }
      })
      .finally(() => {
        if (active) setLoadingBundle(false);
      });

    return () => {
      active = false;
    };
  }, [selectedSurahNum, urduTranslation]);

  const activeAyah: QuranAyahItem | null = bundle?.ayahs[activeAyahIdx] ?? null;

  const getTrackUrl = useCallback(
    (ayah: QuranAyahItem, track: TrackLang, useAlt = false): string => {
      if (track === 'ar') return useAlt && ayah.audioArAlt ? ayah.audioArAlt : ayah.audioAr;
      if (track === 'ur') return useAlt && ayah.audioUrAlt ? ayah.audioUrAlt : ayah.audioUr;
      return useAlt && ayah.audioEnAlt ? ayah.audioEnAlt : ayah.audioEn;
    },
    []
  );

  const getNextStep = useCallback(
    (
      curBundle: SurahBundle | null,
      curIdx: number,
      curTrack: TrackLang,
      modeId: AudioMode,
      advance: boolean
    ): { idx: number; track: TrackLang } | null => {
      if (!curBundle) return null;
      const tracks = (AUDIO_MODES.find((m) => m.id === modeId) ?? AUDIO_MODES[0]).tracks;
      const pos = tracks.indexOf(curTrack);
      if (pos !== -1 && pos < tracks.length - 1) {
        return { idx: curIdx, track: tracks[pos + 1] };
      }
      if (advance && curIdx < curBundle.ayahs.length - 1) {
        return { idx: curIdx + 1, track: tracks[0] };
      }
      return null;
    },
    []
  );

  const preloadNextTrack = useCallback(
    (idx: number, track: TrackLang) => {
      const next = getNextStep(
        bundleRef.current,
        idx,
        track,
        audioModeRef.current,
        autoAdvanceRef.current
      );
      if (!next || !bundleRef.current) return;
      const nextAyah = bundleRef.current.ayahs[next.idx];
      if (!nextAyah) return;
      const url = getTrackUrl(nextAyah, next.track, false);
      if (!url) return;
      if (!preloadRef.current) {
        preloadRef.current = new Audio();
        preloadRef.current.preload = 'auto';
      }
      if (preloadRef.current.src !== url) {
        preloadRef.current.src = url;
      }
    },
    [getNextStep, getTrackUrl]
  );

  const startTrack = useCallback(
    (idx: number, track: TrackLang, useAlt = false) => {
      const el = audioRef.current;
      const curBundle = bundleRef.current;
      if (!el || !curBundle) return;
      const targetAyah = curBundle.ayahs[idx];
      if (!targetAyah) return;

      const nextUrl = getTrackUrl(targetAyah, track, useAlt);
      if (!nextUrl) return;

      usedFallbackRef.current = useAlt;
      shouldPlayRef.current = true;
      isTransitioningRef.current = true;
      activeAyahIdxRef.current = idx;
      activeTrackRef.current = track;
      setActiveAyahIdx(idx);
      setActiveTrack(track);
      setAudioError(null);
      setIsPlaying(true);

      if (el.src !== nextUrl) {
        el.src = nextUrl;
      } else {
        el.currentTime = 0;
      }

      const playPromise = el.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            isTransitioningRef.current = false;
            setIsPlaying(true);
            preloadNextTrack(idx, track);
          })
          .catch((err: unknown) => {
            isTransitioningRef.current = false;
            const errName = (err as { name?: string })?.name;
            if (errName === 'AbortError') {
              // Ignored: another playTrack call superseded this one
              return;
            }
            shouldPlayRef.current = false;
            setIsPlaying(false);
            setAudioError('Playback was paused by browser. Tap Play to continue.');
          });
      } else {
        isTransitioningRef.current = false;
        preloadNextTrack(idx, track);
      }
    },
    [getTrackUrl, preloadNextTrack]
  );

  // Clean up audio elements on unmount
  useEffect(() => {
    return () => {
      shouldPlayRef.current = false;
      isTransitioningRef.current = false;
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.removeAttribute('src');
      }
      if (preloadRef.current) {
        preloadRef.current.pause();
        preloadRef.current.removeAttribute('src');
        preloadRef.current = null;
      }
    };
  }, []);

  // Smoothly keep active ayah visible when playing
  useEffect(() => {
    if (!isPlaying) return;
    const card = ayahRefs.current[activeAyahIdx];
    card?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [activeAyahIdx, isPlaying]);

  const handleTogglePlay = () => {
    const el = audioRef.current;
    if (!el || !activeAyah) return;
    setAudioError(null);
    if (isPlaying) {
      shouldPlayRef.current = false;
      isTransitioningRef.current = false;
      el.pause();
      setIsPlaying(false);
    } else {
      const targetTrack = modeConfig.tracks.includes(activeTrackRef.current)
        ? activeTrackRef.current
        : modeConfig.tracks[0];
      // Resume if already loaded on the same track & not ended
      if (
        el.src === getTrackUrl(activeAyah, targetTrack, usedFallbackRef.current) &&
        !el.ended &&
        el.currentTime > 0
      ) {
        shouldPlayRef.current = true;
        setIsPlaying(true);
        void el.play().catch((err: unknown) => {
          const errName = (err as { name?: string })?.name;
          if (errName === 'AbortError') return;
          shouldPlayRef.current = false;
          setIsPlaying(false);
          setAudioError('Audio playback could not start. Tap Play again to retry.');
        });
      } else {
        startTrack(activeAyahIdxRef.current, targetTrack, false);
      }
    }
  };

  const playAyahAt = (idx: number) => {
    const curBundle = bundleRef.current;
    if (!curBundle) return;
    const clamped = Math.max(0, Math.min(curBundle.ayahs.length - 1, idx));
    const tracks = (AUDIO_MODES.find((m) => m.id === audioModeRef.current) ?? AUDIO_MODES[0])
      .tracks;
    startTrack(clamped, tracks[0], false);
  };

  const handleEnded = useCallback(() => {
    const next = getNextStep(
      bundleRef.current,
      activeAyahIdxRef.current,
      activeTrackRef.current,
      audioModeRef.current,
      autoAdvanceRef.current
    );
    if (next) {
      startTrack(next.idx, next.track, false);
    } else {
      shouldPlayRef.current = false;
      isTransitioningRef.current = false;
      setIsPlaying(false);
    }
  }, [getNextStep, startTrack]);

  const handleAudioError = useCallback(() => {
    const curBundle = bundleRef.current;
    const curAyah = curBundle?.ayahs[activeAyahIdxRef.current];
    if (!curBundle || !curAyah) return;

    if (!usedFallbackRef.current) {
      const altUrl = getTrackUrl(curAyah, activeTrackRef.current, true);
      if (altUrl && altUrl !== audioRef.current?.src) {
        startTrack(activeAyahIdxRef.current, activeTrackRef.current, true);
        return;
      }
    }

    // If a track fails, try advancing automatically when Auto-next is enabled
    const next = shouldPlayRef.current
      ? getNextStep(
          curBundle,
          activeAyahIdxRef.current,
          activeTrackRef.current,
          audioModeRef.current,
          autoAdvanceRef.current
        )
      : null;

    if (next) {
      setAudioError(
        `Skipped unavailable ${TRACK_LABELS[activeTrackRef.current]} clip for Ayah ${curAyah.numberInSurah}.`
      );
      startTrack(next.idx, next.track, false);
      return;
    }

    setAudioError(
      `Could not load ${TRACK_LABELS[activeTrackRef.current]} audio for Ayah ${curAyah.numberInSurah}.`
    );
    shouldPlayRef.current = false;
    isTransitioningRef.current = false;
    setIsPlaying(false);
  }, [getNextStep, getTrackUrl, startTrack]);

  const handleModeChange = (nextMode: AudioMode) => {
    setAudioMode(nextMode);
    audioModeRef.current = nextMode;
    const nextConfig = AUDIO_MODES.find((m) => m.id === nextMode) ?? AUDIO_MODES[0];
    if (isPlaying || shouldPlayRef.current) {
      startTrack(activeAyahIdxRef.current, nextConfig.tracks[0], false);
    } else if (!nextConfig.tracks.includes(activeTrackRef.current)) {
      activeTrackRef.current = nextConfig.tracks[0];
      setActiveTrack(nextConfig.tracks[0]);
    }
  };

  const filteredSurahs = useMemo(() => {
    const q = surahSearch.trim().toLowerCase();
    if (!q) return surahs;
    return surahs.filter(
      (s) =>
        String(s.number).includes(q) ||
        s.englishName.toLowerCase().includes(q) ||
        s.englishNameTranslation.toLowerCase().includes(q) ||
        s.name.includes(q)
    );
  }, [surahs, surahSearch]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[540px] divide-y-2 lg:divide-y-0 lg:divide-x-2 divide-[var(--ink-border)]">
      {/* Left Sidebar: 114 Surahs Selector */}
      <aside className="lg:col-span-4 p-4 flex flex-col gap-3 max-h-[300px] lg:max-h-[760px]">
        <div className="relative">
          <Search className="h-4 w-4 absolute top-1/2 -translate-y-1/2 start-3 text-[var(--ink-muted)] pointer-events-none" />
          <input
            type="search"
            value={surahSearch}
            onChange={(e) => setSurahSearch(e.target.value)}
            placeholder="Search 114 Surahs…"
            className="ink-input min-h-[40px] w-full ps-9 pe-3 text-sm"
          />
        </div>

        <div className="flex-1 overflow-y-auto space-y-1.5 pe-1">
          {loadingSurahs && surahs.length === 0 ? (
            <p className="text-xs text-[var(--ink-muted)] py-4 text-center">Loading Surahs…</p>
          ) : (
            filteredSurahs.map((s) => {
              const active = s.number === selectedSurahNum;
              return (
                <button
                  key={s.number}
                  type="button"
                  onClick={() => setSelectedSurahNum(s.number)}
                  data-tv-focusable="true"
                  className={`w-full rounded-lg border-[1.5px] px-3 py-2.5 flex items-center justify-between gap-2 text-start transition-colors ${
                    active
                      ? 'bg-[var(--ink-invert-bg)] text-[var(--ink-invert-text)] border-[var(--ink-border)]'
                      : 'bg-[var(--ink-paper)] border-[var(--ink-hairline)] hover:bg-[var(--ink-surface)]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-mono tabular-nums text-xs font-bold shrink-0 w-7">
                      {s.number}.
                    </span>
                    <div className="min-w-0">
                      <p className="font-display text-sm font-bold truncate">{s.englishName}</p>
                      <p
                        className={`text-[11px] truncate ${
                          active ? 'opacity-80' : 'text-[var(--ink-muted)]'
                        }`}
                      >
                        {s.englishNameTranslation} · {s.numberOfAyahs} ayahs
                      </p>
                    </div>
                  </div>
                  <span dir="rtl" lang="ar" className="text-sm font-medium shrink-0">
                    {s.name.replace('سُورَةُ ', '')}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Right Panel: Audio Player & Verses */}
      <section className="lg:col-span-8 flex flex-col min-w-0">
        {/* Sticky Audio Player Header */}
        <div className="p-4 sm:p-5 border-b-2 border-[var(--ink-border)] bg-[var(--ink-surface)] space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1 className="font-display text-lg sm:text-xl font-bold flex items-center gap-2">
                <BookOpen className="h-5 w-5 shrink-0" />
                <span>
                  {bundle
                    ? `${bundle.meta.number}. ${bundle.meta.englishName}`
                    : t.quran}
                </span>
              </h1>
              {bundle && (
                <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                  {bundle.meta.englishNameTranslation} · {bundle.meta.revelationType} ·{' '}
                  {bundle.meta.numberOfAyahs} ayahs
                </p>
              )}
            </div>
            {bundle && (
              <span dir="rtl" lang="ar" className="text-xl sm:text-2xl font-medium">
                {bundle.meta.name}
              </span>
            )}
          </div>

          {/* Audio Mode Chips */}
          <div className="flex flex-wrap gap-1.5">
            {AUDIO_MODES.map((m) => {
              const active = audioMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleModeChange(m.id)}
                  data-tv-focusable="true"
                  className={`min-h-[34px] rounded-lg border-[1.5px] border-[var(--ink-border)] px-2.5 text-xs font-medium transition-colors ${
                    active
                      ? 'bg-[var(--ink-invert-bg)] text-[var(--ink-invert-text)]'
                      : 'bg-[var(--ink-paper)] hover:bg-[var(--ink-surface)]'
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
          </div>

          {/* Playback Controls Row */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => playAyahAt(activeAyahIdx - 1)}
                disabled={!bundle || activeAyahIdx <= 0}
                aria-label="Previous ayah"
                className="ink-btn inline-flex h-10 w-10 items-center justify-center disabled:opacity-40"
              >
                <SkipBack className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleTogglePlay}
                disabled={!bundle}
                data-tv-focusable="true"
                className="ink-btn-primary inline-flex min-h-[40px] items-center gap-2 px-4 text-sm font-medium disabled:opacity-40"
              >
                {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                <span>{isPlaying ? 'Pause' : 'Play'}</span>
              </button>
              <button
                type="button"
                onClick={() => playAyahAt(activeAyahIdx + 1)}
                disabled={!bundle || activeAyahIdx >= bundle.ayahs.length - 1}
                aria-label="Next ayah"
                className="ink-btn inline-flex h-10 w-10 items-center justify-center disabled:opacity-40"
              >
                <SkipForward className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center gap-2 text-xs font-mono text-[var(--ink-muted)]">
              <Volume2 className="h-4 w-4 shrink-0" />
              <span>
                {activeAyah
                  ? `Ayah ${activeAyah.numberInSurah}/${bundle?.ayahs.length ?? 0} · ${TRACK_LABELS[activeTrack]}`
                  : 'Ready'}
              </span>
            </div>
          </div>

          {/* Text Translation Toggles + Urdu Translator Selector */}
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs pt-0.5">
            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showUrduText}
                  onChange={(e) => setShowUrduText(e.target.checked)}
                />
                <span>Show Urdu Text</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showEnglishText}
                  onChange={(e) => setShowEnglishText(e.target.checked)}
                />
                <span>Show English Text</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoAdvance}
                  onChange={(e) => setAutoAdvance(e.target.checked)}
                />
                <span>Auto-next Ayah</span>
              </label>
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="quran-urdu-tr" className="text-[var(--ink-muted)] shrink-0">
                Urdu:
              </label>
              <select
                id="quran-urdu-tr"
                value={urduTranslation}
                onChange={(e) =>
                  onChangeUrduTranslation(e.target.value as UrduTranslationId)
                }
                className="ink-input min-h-[34px] px-2 text-xs"
              >
                {URDU_TRANSLATIONS.map((tr) => (
                  <option key={tr.id} value={tr.id}>
                    {tr.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {audioError && (
            <p className="text-xs font-medium text-amber-800 dark:text-amber-200" role="status">
              {audioError}
            </p>
          )}

          <audio
            ref={audioRef}
            preload="auto"
            playsInline
            onPlay={() => setIsPlaying(true)}
            onPause={(e) => {
              const el = e.currentTarget;
              if (!el.ended && !isTransitioningRef.current) {
                shouldPlayRef.current = false;
                setIsPlaying(false);
              }
            }}
            onEnded={handleEnded}
            onError={handleAudioError}
            className="hidden"
          />
        </div>

        {/* Ayahs Reader List */}
        <div className="p-4 sm:p-5 space-y-3 overflow-y-auto max-h-[600px]">
          {loadingBundle ? (
            <p className="text-sm text-[var(--ink-muted)] py-8 text-center">
              Loading Surah with Arabic, Urdu &amp; English translations…
            </p>
          ) : error ? (
            <div className="space-y-3">
              <div className="ink-panel p-4 text-xs text-[var(--ink-muted)]">
                {error} Showing 30 built-in offline Ayats below so you can continue reading anytime.
              </div>
              {RAMADAN_AYATS.map((item) => (
                <div
                  key={item.day}
                  className="rounded-xl border border-[var(--ink-hairline)] bg-[var(--ink-paper)] p-4 space-y-2"
                >
                  <div className="text-xs font-mono font-bold text-[var(--ink-muted)]">
                    Surah {item.surah} ({item.reference})
                  </div>
                  <p
                    dir="rtl"
                    lang="ar"
                    className="text-right text-xl leading-[2.0] font-medium"
                  >
                    {item.arabic}
                  </p>
                  <p className="text-xs sm:text-sm leading-relaxed text-[var(--ink-muted)]">
                    {item.translation}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            bundle?.ayahs.map((ayah, idx) => {
              const isCurrent = idx === activeAyahIdx;
              return (
                <div
                  key={ayah.number}
                  ref={(el) => {
                    ayahRefs.current[idx] = el;
                  }}
                  onClick={() => playAyahAt(idx)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      playAyahAt(idx);
                    }
                  }}
                  className={`rounded-xl border-2 p-4 space-y-2.5 cursor-pointer transition-colors ${
                    isCurrent
                      ? 'border-[var(--ink-border)] bg-[var(--ink-surface)]'
                      : 'border-[var(--ink-hairline)] bg-[var(--ink-paper)] hover:bg-[var(--ink-surface)]/70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs font-mono text-[var(--ink-muted)]">
                    <span className="font-bold text-[var(--ink-text)]">
                      {bundle.meta.number}:{ayah.numberInSurah}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      {isCurrent && isPlaying ? (
                        <>
                          <Pause className="h-3.5 w-3.5" /> Playing
                        </>
                      ) : (
                        <>
                          <Play className="h-3.5 w-3.5" /> Play
                        </>
                      )}
                    </span>
                  </div>

                  <p
                    dir="rtl"
                    lang="ar"
                    className="text-right text-xl sm:text-2xl leading-[2.05] font-medium"
                  >
                    {ayah.arabic}
                  </p>

                  {showUrduText && ayah.urdu && (
                    <p
                      dir="rtl"
                      lang="ur"
                      className="text-right text-sm sm:text-base leading-[2.0] text-[var(--ink-text)] border-t border-[var(--ink-hairline)] pt-2"
                    >
                      {ayah.urdu}
                    </p>
                  )}

                  {showEnglishText && ayah.english && (
                    <p className="text-xs sm:text-sm leading-relaxed text-[var(--ink-muted)] border-t border-[var(--ink-hairline)] pt-2">
                      {ayah.english}
                    </p>
                  )}
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
