import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  MoreVertical,
  Pause,
  Play,
  Repeat,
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
import {
  TRANSLATION_LANGUAGES,
  buildPlaybackTracks,
  buildVerseAudioUrl,
  getArabicVoices,
  getPreferredVoiceForLanguage,
  getTextEdition,
  getTextLanguage,
  getTranslationVoices,
  getVoice,
} from '../../utils/quranLanguages';
import { loadQuranPrefs, saveQuranPrefs, QURAN_ARABIC_FONTS, getQuranArabicFontCss } from '../../utils/quranPrefs';

interface QuranAppProps {
  language: AppLanguage;
  urduTranslation: UrduTranslationId;
  onChangeUrduTranslation: (id: UrduTranslationId) => void;
}

const LAST_SURAH_KEY = 'arooj_last_surah_v1';

const QUICK_LANGUAGES = [
  { id: 'en', label: 'English (Default)' },
  { id: 'ur', label: 'Urdu' },
  { id: 'bn', label: 'Bengali' },
  { id: 'fil', label: 'Filipino' },
  { id: 'zh', label: 'Chinese' },
];

function voiceLabel(voiceId: string): string {
  return getVoice(voiceId)?.label ?? voiceId;
}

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

  const [initialPrefs] = useState(loadQuranPrefs);
  const [arabicVoiceId, setArabicVoiceId] = useState(initialPrefs.arabicVoiceId);
  const [translationVoiceId, setTranslationVoiceId] = useState(
    initialPrefs.translationVoiceId
  );
  const [withTranslation, setWithTranslation] = useState(initialPrefs.withTranslation);
  const [textLanguage, setTextLanguage] = useState(initialPrefs.textLanguage);
  const [textEdition, setTextEdition] = useState(initialPrefs.textEdition);
  const [showTranslationText, setShowTranslationText] = useState(
    initialPrefs.showTranslationText
  );
  const [autoAdvance, setAutoAdvance] = useState(initialPrefs.autoAdvance);
  const [continueAllSurahs, setContinueAllSurahs] = useState(
    initialPrefs.continueAllSurahs
  );
  const [arabicFontId, setArabicFontId] = useState(initialPrefs.arabicFontId);
  const [ayahMenuIdx, setAyahMenuIdx] = useState<number | null>(null);
  const prevUrduTranslationRef = useRef(urduTranslation);

  const [activeAyahIdx, setActiveAyahIdx] = useState(0);
  const [activeTrack, setActiveTrack] = useState<string>(initialPrefs.arabicVoiceId);
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement>(null);
  const preloadRef = useRef<HTMLAudioElement | null>(null);
  const usedFallbackRef = useRef(false);
  const shouldPlayRef = useRef(false);
  const isTransitioningRef = useRef(false);
  const singleAyahRef = useRef(false);
  const pendingAutoPlayRef = useRef(false);
  const ayahRefs = useRef<Record<number, HTMLDivElement | null>>({});

  // Fresh refs so audio event handlers never read stale closures
  const bundleRef = useRef<SurahBundle | null>(null);
  const selectedSurahNumRef = useRef(selectedSurahNum);
  const activeAyahIdxRef = useRef(0);
  const activeTrackRef = useRef<string>(activeTrack);
  const autoAdvanceRef = useRef(autoAdvance);
  const continueAllSurahsRef = useRef(continueAllSurahs);
  const activeTracks = useMemo(
    () => buildPlaybackTracks(arabicVoiceId, translationVoiceId, withTranslation),
    [arabicVoiceId, translationVoiceId, withTranslation]
  );
  const activeTracksRef = useRef(activeTracks);

  bundleRef.current = bundle;
  selectedSurahNumRef.current = selectedSurahNum;
  activeAyahIdxRef.current = activeAyahIdx;
  activeTrackRef.current = activeTrack;
  autoAdvanceRef.current = autoAdvance;
  continueAllSurahsRef.current = continueAllSurahs;
  activeTracksRef.current = activeTracks;

  useEffect(() => {
    saveQuranPrefs({
      arabicVoiceId,
      translationVoiceId,
      withTranslation,
      textLanguage,
      textEdition,
      showTranslationText,
      autoAdvance,
      continueAllSurahs,
      arabicFontId,
    });
  }, [
    arabicVoiceId,
    translationVoiceId,
    withTranslation,
    textLanguage,
    textEdition,
    showTranslationText,
    autoAdvance,
    continueAllSurahs,
    arabicFontId,
  ]);

  const textLang = useMemo(() => getTextLanguage(textLanguage), [textLanguage]);
  const selectedEdition = useMemo(() => getTextEdition(textEdition), [textEdition]);
  const spokenVoiceForLang = useMemo(
    () => getPreferredVoiceForLanguage(textLanguage),
    [textLanguage]
  );
  const arabicFontCss = useMemo(() => getQuranArabicFontCss(arabicFontId), [arabicFontId]);
  // Explicit Urdu translator selection in Settings also switches playback to Urdu
  useEffect(() => {
    if (prevUrduTranslationRef.current !== urduTranslation) {
      prevUrduTranslationRef.current = urduTranslation;
      setArabicVoiceId('ar.alafasy');
      setTranslationVoiceId('ur.khan');
      setWithTranslation(true);
      setTextLanguage('ur');
      setTextEdition(
        getTextLanguage('ur').editions.some((e) => e.id === urduTranslation)
          ? urduTranslation
          : 'ur.jawadi'
      );
      setShowTranslationText(true);
    }
  }, [urduTranslation]);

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
    const firstTrack = activeTracksRef.current[0];
    setActiveAyahIdx(0);
    setActiveTrack(firstTrack);
    activeAyahIdxRef.current = 0;
    activeTrackRef.current = firstTrack;

    try {
      window.localStorage.setItem(LAST_SURAH_KEY, String(selectedSurahNum));
    } catch {
      // Ignore storage quota issues
    }

    fetchSurahWithAudio(selectedSurahNum, textEdition)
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
  }, [selectedSurahNum, textEdition]);

  const activeAyah: QuranAyahItem | null = bundle?.ayahs[activeAyahIdx] ?? null;

  const getTrackUrl = useCallback(
    (ayah: QuranAyahItem, voiceId: string, useAlt = false): string => {
      if (useAlt) {
        if (voiceId === 'ar.alafasy' && ayah.audioArAlt) return ayah.audioArAlt;
        if (voiceId === 'ur.khan' && ayah.audioUrAlt) return ayah.audioUrAlt;
        if (voiceId === 'en.walk' && ayah.audioEnAlt) return ayah.audioEnAlt;
      }
      if (ayah.audioTracks[voiceId]) return ayah.audioTracks[voiceId];
      const voice = getVoice(voiceId);
      if (!voice) return '';
      return buildVerseAudioUrl(voice, selectedSurahNum, ayah.numberInSurah, ayah.number);
    },
    [selectedSurahNum]
  );

  const getNextStep = useCallback(
    (
      curBundle: SurahBundle | null,
      curIdx: number,
      curTrack: string,
      tracks: string[],
      allowAdvance: boolean
    ): { idx: number; track: string } | null => {
      if (!curBundle) return null;
      const verseTracks = tracks.filter((id) => getVoice(id)?.kind !== 'surah');
      const spokenTrack = tracks.find((id) => getVoice(id)?.kind === 'surah');
      const pos = verseTracks.indexOf(curTrack);
      if (pos !== -1 && pos < verseTracks.length - 1) {
        return { idx: curIdx, track: verseTracks[pos + 1] };
      }
      if (!allowAdvance) return null;
      if (curIdx < curBundle.ayahs.length - 1) {
        return { idx: curIdx + 1, track: verseTracks[0] ?? tracks[0] };
      }
      if (spokenTrack && curBundle.spokenSurahAudio[spokenTrack]) {
        return { idx: curIdx, track: spokenTrack };
      }
      return null;
    },
    []
  );

  const preloadNextTrack = useCallback(
    (idx: number, track: string) => {
      const next = getNextStep(
        bundleRef.current,
        idx,
        track,
        activeTracksRef.current,
        autoAdvanceRef.current && !singleAyahRef.current
      );
      const curBundle = bundleRef.current;
      if (!next || !curBundle) return;
      const url = getVoice(next.track)?.kind === 'surah'
        ? curBundle.spokenSurahAudio[next.track]
        : (() => {
            const nextAyah = curBundle.ayahs[next.idx];
            return nextAyah ? getTrackUrl(nextAyah, next.track, false) : '';
          })();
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

  const playAudioUrl = useCallback(
    (idx: number, track: string, url: string, useAlt = false) => {
      const el = audioRef.current;
      if (!el || !url) return;
      usedFallbackRef.current = useAlt;
      shouldPlayRef.current = true;
      isTransitioningRef.current = true;
      activeAyahIdxRef.current = idx;
      activeTrackRef.current = track;
      setActiveAyahIdx(idx);
      setActiveTrack(track);
      setAudioError(null);
      setIsPlaying(true);

      if (el.src !== url) {
        el.src = url;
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
    [preloadNextTrack]
  );

  const startTrack = useCallback(
    (idx: number, track: string, useAlt = false) => {
      const curBundle = bundleRef.current;
      if (!curBundle) return;
      const voice = getVoice(track);
      if (voice?.kind === 'surah') {
        const url = curBundle.spokenSurahAudio[track];
        if (url) {
          playAudioUrl(idx, track, url, false);
          return;
        }
        // Spoken surah translation unavailable for this Surah (e.g. Filipino > Surah 30):
        // move straight to the next Surah when continuous playback is active.
        if (autoAdvanceRef.current && continueAllSurahsRef.current && selectedSurahNumRef.current < 114) {
          pendingAutoPlayRef.current = true;
          setSelectedSurahNum((prev) => Math.min(114, prev + 1));
          return;
        }
        setAudioError('Spoken translation audio is not available for this Surah.');
        shouldPlayRef.current = false;
        setIsPlaying(false);
        return;
      }
      const targetAyah = curBundle.ayahs[idx];
      if (!targetAyah) return;
      const nextUrl = getTrackUrl(targetAyah, track, useAlt);
      if (!nextUrl) return;
      playAudioUrl(idx, track, nextUrl, useAlt);
    },
    [getTrackUrl, playAudioUrl]
  );

  // Automatically start the next Surah only once its own bundle has loaded.
  useEffect(() => {
    if (!bundle || bundle.meta.number !== selectedSurahNum || !pendingAutoPlayRef.current) return;
    pendingAutoPlayRef.current = false;
    const firstTrack = activeTracksRef.current[0];
    startTrack(0, firstTrack, false);
  }, [bundle, selectedSurahNum, startTrack]);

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
      const available = activeTracks;
      const targetTrack = available.includes(activeTrackRef.current)
        ? activeTrackRef.current
        : available[0];
      const expectedUrl = getVoice(targetTrack)?.kind === 'surah'
        ? bundle?.spokenSurahAudio[targetTrack]
        : getTrackUrl(activeAyah, targetTrack, usedFallbackRef.current);
      if (expectedUrl && el.src === expectedUrl && !el.ended && el.currentTime > 0) {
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

  const playAyahAt = (idx: number, single = false) => {
    const curBundle = bundleRef.current;
    if (!curBundle) return;
    const clamped = Math.max(0, Math.min(curBundle.ayahs.length - 1, idx));
    const firstTrack = activeTracksRef.current[0];
    singleAyahRef.current = single;
    setAyahMenuIdx(null);
    startTrack(clamped, firstTrack, false);
  };

  const handleEnded = useCallback(() => {
    const curBundle = bundleRef.current;
    const next = getNextStep(
      curBundle,
      activeAyahIdxRef.current,
      activeTrackRef.current,
      activeTracksRef.current,
      autoAdvanceRef.current && !singleAyahRef.current
    );
    if (next) {
      startTrack(next.idx, next.track, false);
      return;
    }
    if (singleAyahRef.current || !autoAdvanceRef.current) {
      singleAyahRef.current = false;
      shouldPlayRef.current = false;
      isTransitioningRef.current = false;
      setIsPlaying(false);
      return;
    }
    if (continueAllSurahsRef.current && selectedSurahNumRef.current < 114) {
      pendingAutoPlayRef.current = true;
      singleAyahRef.current = false;
      setSelectedSurahNum((prev) => Math.min(114, prev + 1));
      return;
    }
    shouldPlayRef.current = false;
    isTransitioningRef.current = false;
    setIsPlaying(false);
  }, [getNextStep, startTrack]);

  const handleAudioError = useCallback(() => {
    const curBundle = bundleRef.current;
    const curAyah = curBundle?.ayahs[activeAyahIdxRef.current];
    const curTrack = activeTrackRef.current;
    if (!curBundle || !curAyah) return;

    if (!usedFallbackRef.current && getVoice(curTrack)?.kind !== 'surah') {
      const altUrl =
        curTrack === 'ar.alafasy'
          ? curAyah.audioArAlt
          : curTrack === 'ur.khan'
            ? curAyah.audioUrAlt
            : curTrack === 'en.walk'
              ? curAyah.audioEnAlt
              : undefined;
      if (altUrl && altUrl !== audioRef.current?.src) {
        startTrack(activeAyahIdxRef.current, curTrack, true);
        return;
      }
    }

    const next = shouldPlayRef.current
      ? getNextStep(
          curBundle,
          activeAyahIdxRef.current,
          curTrack,
          activeTracksRef.current,
          autoAdvanceRef.current && !singleAyahRef.current
        )
      : null;

    if (next) {
      setAudioError(`Skipped unavailable ${voiceLabel(curTrack)} clip for Ayah ${curAyah.numberInSurah}.`);
      startTrack(next.idx, next.track, false);
      return;
    }

    setAudioError(
      `Could not load ${voiceLabel(curTrack)} audio for Ayah ${curAyah.numberInSurah}.`
    );
    shouldPlayRef.current = false;
    isTransitioningRef.current = false;
    setIsPlaying(false);
  }, [getNextStep, startTrack]);

  const restartFromFirstTrack = (nextTracks: string[]) => {
    if (isPlaying || shouldPlayRef.current) {
      startTrack(activeAyahIdxRef.current, nextTracks[0], false);
    } else {
      activeTrackRef.current = nextTracks[0];
      setActiveTrack(nextTracks[0]);
    }
  };

  const handleModeChange = (nextWithTranslation: boolean) => {
    let voiceId = translationVoiceId;
    if (nextWithTranslation && !voiceId) {
      voiceId = getPreferredVoiceForLanguage(textLanguage)?.id ?? '';
    }
    if (nextWithTranslation && !voiceId) {
      setWithTranslation(false);
      setShowTranslationText(true);
      setAudioError(
        'No verified spoken translation voice for this language; Arabic audio with translation text only.'
      );
      return;
    }
    setTranslationVoiceId(voiceId);
    setWithTranslation(nextWithTranslation);
    setAudioError(null);
    restartFromFirstTrack(
      buildPlaybackTracks(arabicVoiceId, voiceId, nextWithTranslation)
    );
  };

  const handleArabicVoiceChange = (nextArabicId: string) => {
    setArabicVoiceId(nextArabicId);
    restartFromFirstTrack(
      buildPlaybackTracks(nextArabicId, translationVoiceId, withTranslation)
    );
  };

  const handleTranslationVoiceChange = (nextVoiceId: string) => {
    setTranslationVoiceId(nextVoiceId);
    if (nextVoiceId) {
      const voice = getVoice(nextVoiceId);
      const langId = voice?.language ?? textLanguage;
      const lang = getTextLanguage(langId);
      const currentLang = TRANSLATION_LANGUAGES.find((l) =>
        l.editions.some((e) => e.id === textEdition)
      );
      setTextLanguage(lang.id);
      setTextEdition(currentLang?.id === lang.id ? textEdition : lang.defaultEdition);
      setShowTranslationText(true);
      setWithTranslation(true);
      restartFromFirstTrack(buildPlaybackTracks(arabicVoiceId, nextVoiceId, true));
    } else {
      setWithTranslation(false);
      restartFromFirstTrack(buildPlaybackTracks(arabicVoiceId, '', false));
    }
  };

  const handleLanguageChange = (nextLangId: string) => {
    const lang = getTextLanguage(nextLangId);
    const spoken = getPreferredVoiceForLanguage(lang.id);
    setTextLanguage(lang.id);
    setTextEdition(lang.defaultEdition);
    setShowTranslationText(true);
    // Strict: only pair a spoken translation that matches the selected language.
    // If no verified spoken translation exists, keep Arabic-only audio and show text.
    setTranslationVoiceId(spoken?.id ?? '');
    setWithTranslation(Boolean(spoken));
    restartFromFirstTrack(
      buildPlaybackTracks(arabicVoiceId, spoken?.id ?? '', Boolean(spoken))
    );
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
              <span dir="rtl" lang="ar" className="quran-arabic-text text-xl sm:text-2xl font-medium" style={{ fontFamily: arabicFontCss }}>
                {bundle.meta.name}
              </span>
            )}
          </div>

          {/* With translation / Without translation playback mode */}
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: true, label: 'With Translation' },
              { id: false, label: 'Without Translation (Arabic Only)' },
            ].map((mode) => {
              const active = withTranslation === mode.id;
              return (
                <button
                  key={String(mode.id)}
                  type="button"
                  onClick={() => handleModeChange(mode.id)}
                  data-tv-focusable="true"
                  className={`min-h-[34px] rounded-lg border-[1.5px] border-[var(--ink-border)] px-2.5 text-xs font-medium transition-colors ${
                    active
                      ? 'bg-[var(--ink-invert-bg)] text-[var(--ink-invert-text)]'
                      : 'bg-[var(--ink-paper)] hover:bg-[var(--ink-surface)]'
                  }`}
                >
                  {mode.label}
                </button>
              );
            })}
          </div>

          {/* Quick translation languages */}
          <div className="flex flex-wrap gap-1.5">
            {QUICK_LANGUAGES.map((lang) => {
              const active = textLanguage === lang.id;
              return (
                <button
                  key={lang.id}
                  type="button"
                  onClick={() => handleLanguageChange(lang.id)}
                  data-tv-focusable="true"
                  className={`min-h-[32px] rounded-lg border border-[var(--ink-hairline)] px-2.5 text-xs font-medium transition-colors ${
                    active
                      ? 'bg-[var(--ink-surface)] border-[var(--ink-border)]'
                      : 'bg-[var(--ink-paper)] hover:bg-[var(--ink-surface)]'
                  }`}
                >
                  {lang.label}
                </button>
              );
            })}
          </div>

          {/* Reciter, spoken translation & text language selectors */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            <div className="space-y-1">
              <label htmlFor="quran-arabic-voice" className="block text-xs font-medium">
                Arabic Reciter
              </label>
              <select
                id="quran-arabic-voice"
                value={arabicVoiceId}
                onChange={(e) => handleArabicVoiceChange(e.target.value)}
                className="ink-input min-h-[38px] w-full px-2.5 text-xs"
              >
                {getArabicVoices().map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="quran-arabic-font" className="block text-xs font-medium">
                Arabic Font (free)
              </label>
              <select
                id="quran-arabic-font"
                value={arabicFontId}
                onChange={(e) => setArabicFontId(e.target.value as typeof arabicFontId)}
                className="ink-input min-h-[38px] w-full px-2.5 text-xs"
              >
                {QURAN_ARABIC_FONTS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="quran-spoken-tr" className="block text-xs font-medium">
                Spoken Translation (verified human voice)
              </label>
              <select
                id="quran-spoken-tr"
                value={withTranslation ? translationVoiceId : ''}
                onChange={(e) => handleTranslationVoiceChange(e.target.value)}
                className="ink-input min-h-[38px] w-full px-2.5 text-xs"
              >
                <option value="">None — Arabic + text only</option>
                {getTranslationVoices()
                  .filter((v) => v.language === textLanguage)
                  .map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.label}
                    </option>
                  ))}
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="quran-text-lang" className="block text-xs font-medium">
                Translation Language
              </label>
              <div className="flex gap-1.5">
                <select
                  id="quran-text-lang"
                  value={textLanguage}
                  onChange={(e) => handleLanguageChange(e.target.value)}
                  className="ink-input min-h-[38px] flex-1 min-w-0 px-2.5 text-xs"
                >
                  {TRANSLATION_LANGUAGES.map((lang) => (
                    <option key={lang.id} value={lang.id}>
                      {lang.label}{lang.native ? ` · ${lang.native}` : ''}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Translation edition"
                  value={textEdition}
                  onChange={(e) => setTextEdition(e.target.value)}
                  className="ink-input min-h-[38px] w-[42%] min-w-0 px-2 text-xs"
                >
                  {textLang.editions.map((ed) => (
                    <option key={ed.id} value={ed.id}>
                      {ed.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {!spokenVoiceForLang && (
            <p className="text-xs text-[var(--ink-muted)]" role="status">
              No verified human spoken-translation voice for {textLang.label}. Arabic recitation plays only, and {showTranslationText ? `${textLang.label} translation text is shown` : 'translation text is hidden (turn on "Show ... Text")'}.
            </p>
          )}
          {withTranslation && !translationVoiceId && spokenVoiceForLang && (
            <p className="text-xs text-[var(--ink-muted)]" role="status">
              Translation audio is off. Select a spoken translation or play Arabic only.
            </p>
          )}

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
                  ? `Ayah ${activeAyah.numberInSurah}/${bundle?.ayahs.length ?? 0} · ${voiceLabel(activeTrack)}`
                  : 'Ready'}
              </span>
            </div>
          </div>

          {/* Text + Playback Toggles */}
          <div className="flex flex-wrap items-center gap-4 text-xs pt-0.5">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={showTranslationText}
                onChange={(e) => setShowTranslationText(e.target.checked)}
              />
              <span>Show {textLang.label} Text ({selectedEdition.label})</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={autoAdvance}
                onChange={(e) => setAutoAdvance(e.target.checked)}
              />
              <span>Auto-next Ayah</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={continueAllSurahs}
                onChange={(e) => setContinueAllSurahs(e.target.checked)}
              />
              <span className="inline-flex items-center gap-1">
                <Repeat className="h-3 w-3" /> Continuous Quran
              </span>
            </label>
            <div className="flex items-center gap-2 ms-auto">
              <label htmlFor="quran-urdu-tr" className="text-[var(--ink-muted)] shrink-0">
                Urdu edition:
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
              Loading Surah with Arabic, {textLang.label} translation &amp; audio…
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
                    className="quran-arabic-text text-right text-xl leading-[2.0] font-medium"
                    style={{ fontFamily: arabicFontCss }}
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
                    <button
                      type="button"
                      aria-label={`Options for Ayah ${ayah.numberInSurah}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setAyahMenuIdx((prev) => (prev === idx ? null : idx));
                      }}
                      className="ink-btn inline-flex h-7 w-7 items-center justify-center"
                    >
                      <MoreVertical className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {ayahMenuIdx === idx && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      onKeyDown={(e) => e.stopPropagation()}
                      className="flex flex-wrap gap-2 rounded-lg border border-[var(--ink-hairline)] bg-[var(--ink-surface)] p-2"
                    >
                      <button
                        type="button"
                        onClick={() => playAyahAt(idx, true)}
                        className="ink-btn min-h-[34px] px-2.5 text-xs font-medium"
                      >
                        Play this Ayah only
                      </button>
                      <button
                        type="button"
                        onClick={() => playAyahAt(idx, false)}
                        className="ink-btn-primary min-h-[34px] px-2.5 text-xs font-medium"
                      >
                        Play from here (continuous)
                      </button>
                      <button
                        type="button"
                        onClick={() => playAyahAt(idx + 1, true)}
                        disabled={idx >= bundle.ayahs.length - 1}
                        className="ink-btn min-h-[34px] px-2.5 text-xs font-medium disabled:opacity-40"
                      >
                        Play next Ayah
                      </button>
                    </div>
                  )}

                  <p
                    dir="rtl"
                    lang="ar"
                    className="quran-arabic-text text-right text-xl sm:text-2xl leading-[2.15] font-medium"
                    style={{ fontFamily: arabicFontCss }}
                  >
                    {ayah.arabic}
                  </p>

                  {showTranslationText && ayah.translationText && (
                    <p
                      dir={textLang.rtl ? 'rtl' : 'ltr'}
                      lang={textLang.id}
                      className={`leading-relaxed text-[var(--ink-muted)] border-t border-[var(--ink-hairline)] pt-2 ${
                        textLang.rtl
                          ? 'text-right text-sm sm:text-base'
                          : 'text-xs sm:text-sm'
                      }`}
                    >
                      {ayah.translationText}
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
