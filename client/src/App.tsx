import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Keyboard,
  Moon,
  Sun,
  User,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type { PlayerScorePayload, RoomState } from '@shared/protocol';
import { pianoAudio } from './audio/pianoAudio';
import { FallingNotesGame } from './components/FallingNotesGame';
import { LobbyView } from './components/LobbyView';
import {
  PIANO_THEMES,
  PianoKeyboard,
  type NotationMode,
  type PianoTheme,
} from './components/PianoKeyboard';
import { ResultsView } from './components/ResultsView';
import { RotatePhoneOverlay } from './components/RotatePhoneOverlay';
import { SoloModeCard } from './components/SoloModeCard';
import {
  calcAccuracy,
  clampRequiredAccuracy,
  DEFAULT_REQUIRED_ACCURACY,
  loadSoloProgress,
  recordSoloAttempt,
  saveSoloProgress,
  type SoloProgressState,
} from './data/soloProgress';
import {
  getSongById,
  getSongsByLevel,
  type SongDifficulty,
} from './data/songs';
import type { GameMode } from './data/staffLayout';
import { useMidiInput } from './hooks/useMidiInput';
import { getSocket } from './services/socketClient';

type AppScreen = 'home' | 'lobby' | 'countdown' | 'playing' | 'results';

export const App: React.FC = () => {
  const [screen, setScreen] = useState<AppScreen>('home');
  const [playerName, setPlayerName] = useState<string>(() => {
    return localStorage.getItem('pianomatch_name') || 'Pianista';
  });
  const [joinCode, setJoinCode] = useState('');
  const [soloProgress, setSoloProgress] = useState<SoloProgressState>(() =>
    loadSoloProgress()
  );
  const [selectedSongId, setSelectedSongId] = useState<string>(() => {
    const initial = loadSoloProgress();
    const levelSongs = getSongsByLevel(initial.selectedLevel);
    const unlocked = initial.unlockedCountByLevel[initial.selectedLevel] ?? 1;
    const targetIdx = Math.min(unlocked - 1, levelSongs.length - 1);
    return levelSongs[targetIdx]?.id ?? levelSongs[0].id;
  });
  const [lastSoloPassed, setLastSoloPassed] = useState<boolean>(false);
  const [speedMultiplier, setSpeedMultiplier] = useState(1);
  const [notationMode, setNotationMode] = useState<NotationMode>('solfege');
  const [pianoTheme, setPianoTheme] = useState<PianoTheme>(() => {
    const saved = localStorage.getItem('pianomatch_keyboard_theme');
    if (
      saved === 'classic' ||
      saved === 'neon' ||
      saved === 'vintage' ||
      saved === 'futuristic' ||
      saved === 'duo'
    ) {
      return saved;
    }
    return 'classic';
  });
  const [gameMode, setGameMode] = useState<GameMode>(() => {
    const saved = localStorage.getItem('pianomatch_game_mode');
    return saved === 'staff' ? 'staff' : 'cascade';
  });
  const [stageAppearance, setStageAppearance] = useState<'dark' | 'light'>(() => {
    const saved = localStorage.getItem('pianomatch_stage_appearance');
    return saved === 'light' ? 'light' : 'dark';
  });
  const [showKeyHints, setShowKeyHints] = useState(true);

  const [connected, setConnected] = useState(false);
  const [room, setRoom] = useState<RoomState | null>(null);
  const [localPlayerId, setLocalPlayerId] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [isMultiplayer, setIsMultiplayer] = useState(false);
  const [countdownNum, setCountdownNum] = useState<number>(3);
  const [soloStats, setSoloStats] = useState<PlayerScorePayload | undefined>();
  const [sandboxActiveNotes, setSandboxActiveNotes] = useState<Set<number>>(
    () => new Set()
  );
  const [showSandboxPiano, setShowSandboxPiano] = useState(false);

  const handleSandboxNoteOn = useCallback((midi: number, velocity = 0.85) => {
    void pianoAudio.unlock();
    pianoAudio.noteOn(midi, velocity);
    setSandboxActiveNotes((prev) => {
      const next = new Set(prev);
      next.add(midi);
      return next;
    });
  }, []);

  const handleSandboxNoteOff = useCallback((midi: number) => {
    pianoAudio.noteOff(midi);
    setSandboxActiveNotes((prev) => {
      if (!prev.has(midi)) return prev;
      const next = new Set(prev);
      next.delete(midi);
      return next;
    });
  }, []);

  const sandboxMidi = useMidiInput({
    enabled: showSandboxPiano && screen === 'home',
    onNoteOn: handleSandboxNoteOn,
    onNoteOff: handleSandboxNoteOff,
  });

  const countdownIntervalRef = useRef<number | null>(null);
  const soloStartTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    saveSoloProgress(soloProgress);
  }, [soloProgress]);

  useEffect(() => {
    localStorage.setItem('pianomatch_name', playerName);
  }, [playerName]);

  useEffect(() => {
    localStorage.setItem('pianomatch_keyboard_theme', pianoTheme);
  }, [pianoTheme]);

  useEffect(() => {
    localStorage.setItem('pianomatch_game_mode', gameMode);
  }, [gameMode]);

  useEffect(() => {
    localStorage.setItem('pianomatch_stage_appearance', stageAppearance);
  }, [stageAppearance]);

  const cyclePianoTheme = useCallback(() => {
    setPianoTheme((prev) => {
      const idx = PIANO_THEMES.findIndex((t) => t.id === prev);
      return PIANO_THEMES[(idx + 1) % PIANO_THEMES.length].id;
    });
  }, []);

  const startCountdownTimer = useCallback((seconds: number) => {
    if (countdownIntervalRef.current) {
      window.clearInterval(countdownIntervalRef.current);
    }
    setCountdownNum(seconds);
    pianoAudio.playTick(false);
    let current = seconds;
    countdownIntervalRef.current = window.setInterval(() => {
      current -= 1;
      if (current > 0) {
        setCountdownNum(current);
        pianoAudio.playTick(false);
      } else {
        if (countdownIntervalRef.current) {
          window.clearInterval(countdownIntervalRef.current);
          countdownIntervalRef.current = null;
        }
      }
    }, 1000);
  }, []);

  useEffect(() => {
    const socket = getSocket();

    const onConnect = () => {
      setConnected(true);
      setLocalPlayerId(socket.id ?? '');
    };
    const onDisconnect = () => {
      setConnected(false);
    };
    const onRoomState = (nextRoom: RoomState) => {
      setRoom(nextRoom);
      setSelectedSongId(nextRoom.songId);
      setSpeedMultiplier(nextRoom.speedMultiplier);

      if (nextRoom.status === 'lobby') {
        setScreen('lobby');
      } else if (nextRoom.status === 'results') {
        setScreen('results');
      }
    };
    const onCountdown = ({
      seconds,
      songId,
      speedMultiplier: sp,
    }: {
      seconds: number;
      songId: string;
      speedMultiplier: number;
    }) => {
      setSelectedSongId(songId);
      setSpeedMultiplier(sp);
      setIsMultiplayer(true);
      setScreen('countdown');
      startCountdownTimer(seconds);
    };
    const onBegin = ({
      songId,
      speedMultiplier: sp,
    }: {
      songId: string;
      speedMultiplier: number;
    }) => {
      if (countdownIntervalRef.current) {
        window.clearInterval(countdownIntervalRef.current);
        countdownIntervalRef.current = null;
      }
      pianoAudio.playTick(true);
      setSelectedSongId(songId);
      setSpeedMultiplier(sp);
      setIsMultiplayer(true);
      setScreen('playing');
    };
    const onRoomError = ({ message }: { message: string }) => {
      setErrorMsg(message);
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('room:state', onRoomState);
    socket.on('game:countdown', onCountdown);
    socket.on('game:begin', onBegin);
    socket.on('room:error', onRoomError);

    if (socket.connected) {
      onConnect();
    }

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('room:state', onRoomState);
      socket.off('game:countdown', onCountdown);
      socket.off('game:begin', onBegin);
      socket.off('room:error', onRoomError);
    };
  }, [startCountdownTimer]);

  const handleCreateRoom = () => {
    void pianoAudio.unlock();
    setErrorMsg(null);
    const socket = getSocket();
    socket.emit(
      'room:create',
      { playerName: playerName.trim() || 'Pianista', songId: selectedSongId },
      (res) => {
        if (!res.ok || !res.room) {
          setErrorMsg(res.error ?? 'No se pudo crear la sala.');
          return;
        }
        setIsMultiplayer(true);
        setRoom(res.room);
        if (res.playerId) setLocalPlayerId(res.playerId);
        setScreen('lobby');
      }
    );
  };

  const handleJoinRoom = (e: React.FormEvent) => {
    e.preventDefault();
    void pianoAudio.unlock();
    setErrorMsg(null);
    const cleanCode = joinCode.trim().toUpperCase();
    if (cleanCode.length < 4) {
      setErrorMsg('Ingresá el código de 4 letras de la sala.');
      return;
    }
    const socket = getSocket();
    socket.emit(
      'room:join',
      { code: cleanCode, playerName: playerName.trim() || 'Pianista' },
      (res) => {
        if (!res.ok || !res.room) {
          setErrorMsg(res.error ?? 'No se pudo entrar a la sala.');
          return;
        }
        setIsMultiplayer(true);
        setRoom(res.room);
        if (res.playerId) setLocalPlayerId(res.playerId);
        setScreen('lobby');
      }
    );
  };

  const handleStartSolo = (songIdOverride?: string) => {
    if (soloStartTimeoutRef.current) {
      window.clearTimeout(soloStartTimeoutRef.current);
      soloStartTimeoutRef.current = null;
    }
    if (songIdOverride) {
      setSelectedSongId(songIdOverride);
    }
    void pianoAudio.unlock();
    setErrorMsg(null);
    setIsMultiplayer(false);
    setRoom(null);
    setSoloStats(undefined);
    setScreen('countdown');
    startCountdownTimer(3);
    soloStartTimeoutRef.current = window.setTimeout(() => {
      soloStartTimeoutRef.current = null;
      pianoAudio.playTick(true);
      setScreen('playing');
    }, 3000);
  };

  const handleExitToHome = () => {
    if (countdownIntervalRef.current) {
      window.clearInterval(countdownIntervalRef.current);
      countdownIntervalRef.current = null;
    }
    if (soloStartTimeoutRef.current) {
      window.clearTimeout(soloStartTimeoutRef.current);
      soloStartTimeoutRef.current = null;
    }
    if (isMultiplayer) {
      getSocket().emit('room:leave');
    }
    setIsMultiplayer(false);
    setRoom(null);
    setScreen('home');
  };

  const handleSelectSoloLevel = (level: SongDifficulty) => {
    setSoloProgress((prev) => ({
      ...prev,
      selectedLevel: level,
    }));
    const levelSongs = getSongsByLevel(level);
    const unlocked = soloProgress.unlockedCountByLevel[level] ?? 1;
    const firstUnpassedIdx = levelSongs.findIndex(
      (s, idx) => idx < unlocked && !soloProgress.passedSongIds[s.id]
    );
    const targetIdx =
      firstUnpassedIdx >= 0
        ? firstUnpassedIdx
        : Math.min(unlocked - 1, levelSongs.length - 1);
    if (levelSongs[targetIdx]) {
      setSelectedSongId(levelSongs[targetIdx].id);
    }
  };

  const handleChangeRequiredAccuracy = (value: number) => {
    const nextVal = clampRequiredAccuracy(value);
    setSoloProgress((prev) => ({
      ...prev,
      requiredAccuracy: nextVal,
    }));
  };

  const handleResetSoloProgress = () => {
    const resetState: SoloProgressState = {
      selectedLevel: soloProgress.selectedLevel,
      requiredAccuracy: DEFAULT_REQUIRED_ACCURACY,
      unlockedCountByLevel: {
        Principiante: 1,
        Intermedio: 1,
        Avanzado: 1,
      },
      bestAccuracyBySong: {},
      passedSongIds: {},
    };
    setSoloProgress(resetState);
    const firstInLevel = getSongsByLevel(resetState.selectedLevel)[0];
    if (firstInLevel) {
      setSelectedSongId(firstInLevel.id);
    }
  };

  const handleScoreUpdate = useCallback(
    (payload: PlayerScorePayload) => {
      if (isMultiplayer) {
        getSocket().emit('game:scoreUpdate', payload);
      }
    },
    [isMultiplayer]
  );

  const handleGameFinish = useCallback(
    (finalStats: PlayerScorePayload) => {
      if (isMultiplayer) {
        getSocket().emit('game:scoreUpdate', finalStats);
        setScreen('results');
      } else {
        const song = getSongById(selectedSongId);
        const accuracy = calcAccuracy(finalStats);
        const result = recordSoloAttempt(
          soloProgress,
          song.id,
          song.difficulty,
          accuracy
        );
        setSoloProgress(result.nextState);
        setLastSoloPassed(result.passed);
        setSoloStats(finalStats);
        setScreen('results');
      }
    },
    [isMultiplayer, selectedSongId, soloProgress]
  );

  const currentSong = getSongById(selectedSongId);

  if (screen === 'lobby' && room) {
    return (
      <LobbyView
        room={room}
        localPlayerId={localPlayerId}
        errorMsg={errorMsg}
        onSelectSong={(songId, speed) => {
          setErrorMsg(null);
          getSocket().emit('room:selectSong', {
            songId,
            speedMultiplier: speed,
          });
        }}
        onToggleReady={() => {
          void pianoAudio.unlock();
          getSocket().emit('room:toggleReady');
        }}
        onStartGame={() => {
          void pianoAudio.unlock();
          setErrorMsg(null);
          getSocket().emit('room:start');
        }}
        onLeaveRoom={handleExitToHome}
      />
    );
  }

  if (screen === 'countdown') {
    return (
      <>
        <RotatePhoneOverlay onExit={handleExitToHome} />
        <div className="h-full w-full bg-[#131F24] flex flex-col items-center justify-center px-4 text-center">
          <div className="text-sm font-black uppercase tracking-widest text-[#1CB0F6] mb-2">
            {currentSong.title}
          </div>
          <div className="text-8xl font-black text-[#FFC800] animate-bounce">
            {countdownNum}
          </div>
          <p className="text-slate-300 font-bold mt-4">
            ¡Prepará los dedos en el piano!
          </p>
        </div>
      </>
    );
  }

  if (screen === 'playing') {
    return (
      <>
        <RotatePhoneOverlay onExit={handleExitToHome} />
        <FallingNotesGame
          song={currentSong}
          speedMultiplier={speedMultiplier}
          notationMode={notationMode}
          pianoTheme={pianoTheme}
          gameMode={gameMode}
          stageAppearance={stageAppearance}
          showKeyHints={showKeyHints}
          players={room?.players}
          localPlayerId={localPlayerId}
          isMultiplayer={isMultiplayer}
          onToggleNotation={() =>
            setNotationMode((m) => (m === 'solfege' ? 'note' : 'solfege'))
          }
          onToggleGameMode={() =>
            setGameMode((m) => (m === 'cascade' ? 'staff' : 'cascade'))
          }
          onToggleStageAppearance={() =>
            setStageAppearance((s) => (s === 'dark' ? 'light' : 'dark'))
          }
          onCyclePianoTheme={cyclePianoTheme}
          onScoreUpdate={handleScoreUpdate}
          onFinish={handleGameFinish}
          onExit={handleExitToHome}
        />
      </>
    );
  }

  if (screen === 'results') {
    const isHost = Boolean(
      room?.players.find((p) => p.id === localPlayerId)?.isHost
    );
    const levelSongs = getSongsByLevel(currentSong.difficulty);
    const currentIdx = levelSongs.findIndex((s) => s.id === currentSong.id);
    const nextSong =
      currentIdx >= 0 && currentIdx + 1 < levelSongs.length
        ? levelSongs[currentIdx + 1]
        : null;

    return (
      <ResultsView
        song={currentSong}
        isMultiplayer={isMultiplayer}
        isHost={isHost}
        players={room?.players ?? []}
        localPlayerId={localPlayerId}
        soloStats={soloStats}
        playerName={playerName}
        requiredAccuracy={soloProgress.requiredAccuracy}
        soloPassed={lastSoloPassed}
        nextSong={nextSong}
        onReplaySolo={() => handleStartSolo()}
        onNextSong={
          nextSong ? () => handleStartSolo(nextSong.id) : undefined
        }
        onBackToLobby={() => getSocket().emit('room:backToLobby')}
        onExit={handleExitToHome}
      />
    );
  }

  // Home screen
  const activeThemeMeta =
    PIANO_THEMES.find((t) => t.id === pianoTheme) ?? PIANO_THEMES[0];

  return (
    <div
      className="min-h-full w-full flex flex-col"
      style={{
        background:
          'radial-gradient(circle at 50% 15%, rgba(28, 176, 246, 0.1), transparent 55%), radial-gradient(circle at 75% 75%, rgba(88, 204, 2, 0.08), transparent 50%), #0B1318',
      }}
    >
      <div className="flex-1 px-4 py-5 sm:py-8 flex flex-col items-center justify-center">
        <div className="w-full max-w-[1120px] space-y-5">
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3.5">
              <img
                src="/icon.svg"
                alt="PianoMatch"
                className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl shadow-[0_0_24px_rgba(88,204,2,0.4)]"
              />
              <div>
                <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
                  <span className="text-white">Piano</span>
                  <span className="text-[#76E800]">Match</span>
                </h1>
                <p className="text-xs sm:text-sm font-bold text-slate-400">
                  Cascada y Pentagrama · Táctil + Teclado + USB MIDI · Duelos hasta 4 jugadores
                </p>
              </div>
            </div>

            <div
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-extrabold border backdrop-blur-sm ${
                connected
                  ? 'bg-[#58CC02]/15 border-[#58CC02]/45 text-[#58CC02] shadow-[0_0_18px_rgba(88,204,2,0.22)]'
                  : 'bg-amber-500/15 border-amber-500/40 text-amber-300'
              }`}
            >
              {connected ? (
                <>
                  <span className="w-2 h-2 rounded-full bg-[#58CC02] shadow-[0_0_8px_#58CC02]" />
                  <Wifi className="w-3.5 h-3.5 hidden sm:inline" />
                  Servidor Online
                </>
              ) : (
                <>
                  <WifiOff className="w-3.5 h-3.5" />
                  Conectando...
                </>
              )}
            </div>
          </div>

          {/* Player Name + Settings strip (2 stacked rows like Image 1) */}
          <div className="bg-[#131F26]/95 border border-[#263B46] rounded-2xl p-4 space-y-3 shadow-xl">
            <div>
              <label
                htmlFor="player-name"
                className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-400 mb-1.5"
              >
                Tu nombre
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="player-name"
                  type="text"
                  maxLength={18}
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  placeholder="Ej. Santi"
                  className="w-full pl-10 pr-4 py-2 rounded-xl bg-[#0B1419] border border-[#263B46] focus:border-[#1CB0F6] focus:outline-none font-extrabold text-sm text-white"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#0B1419] border border-[#233741]">
                {PIANO_THEMES.map((t) => {
                  const active = pianoTheme === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setPianoTheme(t.id)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-extrabold transition-all ${
                        active
                          ? 'bg-[#38BDF8] text-[#0B1419] shadow-[0_0_14px_rgba(56,189,248,0.45)]'
                          : 'text-slate-300 hover:text-white'
                      }`}
                      title={t.label}
                    >
                      {t.emoji} {t.shortLabel}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0B1419] border border-[#233741]">
                <button
                  type="button"
                  onClick={() => setGameMode('cascade')}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-extrabold transition-all ${
                    gameMode === 'cascade'
                      ? 'bg-[#58CC02] text-[#0B1419] shadow-[0_0_14px_rgba(88,204,2,0.4)]'
                      : 'text-slate-300 hover:text-white'
                  }`}
                  title="Notas cayendo verticalmente sobre cada tecla"
                >
                  🎹 Cascada
                </button>
                <button
                  type="button"
                  onClick={() => setGameMode('staff')}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-extrabold transition-all ${
                    gameMode === 'staff'
                      ? 'bg-[#58CC02] text-[#0B1419] shadow-[0_0_14px_rgba(88,204,2,0.4)]'
                      : 'text-slate-300 hover:text-white'
                  }`}
                  title="Pentagrama horizontal estilo Duolingo"
                >
                  🎼 Pentagrama
                </button>
              </div>

              <button
                type="button"
                onClick={() =>
                  setStageAppearance((s) => (s === 'dark' ? 'light' : 'dark'))
                }
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-extrabold border transition-colors ${
                  stageAppearance === 'light'
                    ? 'bg-slate-100 hover:bg-white text-slate-900 border-slate-300'
                    : 'bg-[#1A2B34] hover:bg-[#233945] text-amber-200 border-[#2A414D]'
                }`}
                title="Cambiar entre Dark Mode y Light Mode (pentagrama blanco tradicional)"
              >
                {stageAppearance === 'light' ? (
                  <>
                    <Sun className="w-3.5 h-3.5 text-amber-500" />
                    Partitura: Clara
                  </>
                ) : (
                  <>
                    <Moon className="w-3.5 h-3.5 text-sky-300" />
                    Partitura: Oscura
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() =>
                  setNotationMode((m) => (m === 'solfege' ? 'note' : 'solfege'))
                }
                className="px-3 py-2 rounded-xl bg-[#1A2B34] hover:bg-[#233945] text-xs font-extrabold text-sky-300 border border-[#2A414D]"
              >
                Notas: {notationMode === 'solfege' ? 'Do Re Mi' : 'C D E'}
              </button>

              <button
                type="button"
                onClick={() => setShowKeyHints((v) => !v)}
                className="hidden md:flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#1A2B34] hover:bg-[#233945] text-xs font-extrabold text-slate-200 border border-[#2A414D]"
              >
                <Keyboard className="w-3.5 h-3.5 text-[#FFC800]" />
                Atajos PC: {showKeyHints ? 'Sí' : 'No'}
              </button>

              <button
                type="button"
                onClick={() => {
                  void pianoAudio.unlock();
                  setShowSandboxPiano((v) => !v);
                }}
                className="px-3 py-2 rounded-xl bg-[#1A2B34] hover:bg-[#233945] text-xs font-extrabold text-[#58CC02] border border-[#2A414D]"
              >
                {showSandboxPiano ? 'Ocultar piano' : 'Probar piano'}
              </button>
            </div>
          </div>

          {errorMsg && (
            <div className="px-4 py-3 rounded-xl bg-rose-500/20 border border-rose-500/50 text-rose-200 text-sm font-bold">
              {errorMsg}
            </div>
          )}

          {/* Two main modes */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-stretch">
            {/* Multiplayer Card with Live Keyboard Preview */}
            <div className="bg-[#131F26]/95 border border-[#263B46] rounded-3xl p-5 flex flex-col justify-between space-y-5 shadow-xl">
              <div className="space-y-4">
                {/* Live 1-octave Keyboard Theme Preview */}
                <div className="relative rounded-2xl overflow-hidden border border-[#2D424E] shadow-lg">
                  <div className="pointer-events-none absolute top-1.5 right-2.5 z-30 text-[9px] font-black uppercase tracking-widest text-amber-200/80 bg-black/45 px-2 py-0.5 rounded-md backdrop-blur-sm">
                    {activeThemeMeta.shortLabel} Keyboard Preview
                  </div>
                  <PianoKeyboard
                    activeNotes={sandboxActiveNotes}
                    notationMode={notationMode}
                    showKeyHints={showKeyHints}
                    theme={pianoTheme}
                    singleOctave
                    enableKeyboardShortcuts={false}
                    heightClassName="h-36 sm:h-40"
                    onNoteOn={handleSandboxNoteOn}
                    onNoteOff={handleSandboxNoteOff}
                  />
                </div>

                <div className="space-y-2">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#1CB0F6]/15 border border-[#1CB0F6]/30 text-[#38BDF8] text-xs font-black">
                    <Users className="w-3.5 h-3.5" />
                    HASTA 4 JUGADORES ONLINE
                  </div>
                  <h2 className="text-xl font-black text-white">
                    Competir en Sala
                  </h2>
                  <p className="text-sm font-semibold text-slate-400">
                    Creá una sala privada y compartí el código de 4 letras, o
                    sumate a la partida de tus amigos en tiempo real.
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <button
                  type="button"
                  disabled={!connected}
                  onClick={handleCreateRoom}
                  className="w-full py-3.5 px-5 rounded-2xl bg-[#1CB0F6] hover:bg-[#38BDF8] disabled:bg-[#233741] disabled:text-slate-500 text-[#0B1419] font-black text-base uppercase tracking-wide border-b-4 border-[#0284C7] disabled:border-[#162329] shadow-[0_0_24px_rgba(28,176,246,0.3)] active:translate-y-[2px] transition-all"
                >
                  Crear Sala Nueva
                </button>

                <form
                  onSubmit={handleJoinRoom}
                  className="flex items-center gap-2 p-1.5 rounded-2xl bg-[#0B1419] border border-[#263B46]"
                >
                  <span className="pl-3 text-xs font-black uppercase tracking-wider text-slate-400">
                    Código
                  </span>
                  <input
                    type="text"
                    maxLength={4}
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder="- - - -"
                    className="flex-1 min-w-0 px-2 py-2 bg-transparent focus:outline-none text-center font-black tracking-[0.35em] uppercase text-white placeholder:text-slate-500"
                  />
                  <button
                    type="submit"
                    disabled={!connected}
                    className="py-2.5 px-5 rounded-xl bg-[#1CB0F6] hover:bg-[#38BDF8] disabled:bg-[#1E313B] disabled:text-slate-500 text-[#0B1419] font-black text-xs uppercase tracking-wide border-b-2 border-[#0284C7] active:translate-y-[1px] transition-all"
                  >
                    Unirme
                  </button>
                </form>
              </div>
            </div>

            {/* Solo Practice Card */}
            <SoloModeCard
              progress={soloProgress}
              selectedSongId={selectedSongId}
              speedMultiplier={speedMultiplier}
              onSelectLevel={handleSelectSoloLevel}
              onSelectSong={setSelectedSongId}
              onChangeRequiredAccuracy={handleChangeRequiredAccuracy}
              onChangeSpeed={setSpeedMultiplier}
              onResetProgress={handleResetSoloProgress}
              onStartSolo={(songId) => handleStartSolo(songId)}
            />
          </div>
        </div>
      </div>

      {/* Optional free-play piano tester */}
      {showSandboxPiano && (
        <div className="w-full">
          <div className="px-4 py-1.5 bg-[#1A2B32] border-t border-[#233741] text-xs font-bold text-slate-400 flex flex-wrap items-center justify-between gap-2">
            <span>Piano libre multi-touch (probá acordes con varios dedos, teclas Z-M / Q-U o piano USB MIDI)</span>
            <div className="flex items-center gap-3">
              {sandboxMidi.deviceNames.length > 0 && (
                <span className="text-[#58CC02] font-extrabold">
                  🎹 MIDI: {sandboxMidi.deviceNames[0]}
                </span>
              )}
              <span>2 octavas: Do4 – Si5</span>
            </div>
          </div>
          <PianoKeyboard
            activeNotes={sandboxActiveNotes}
            notationMode={notationMode}
            showKeyHints={showKeyHints}
            theme={pianoTheme}
            onNoteOn={handleSandboxNoteOn}
            onNoteOff={handleSandboxNoteOff}
          />
        </div>
      )}
    </div>
  );
};

export default App;
