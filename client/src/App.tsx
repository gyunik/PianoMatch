import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Keyboard,
  Music2,
  Play,
  Sparkles,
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
import { getSongById, SONGS } from './data/songs';
import { getSocket } from './services/socketClient';

type AppScreen = 'home' | 'lobby' | 'countdown' | 'playing' | 'results';

export const App: React.FC = () => {
  const [screen, setScreen] = useState<AppScreen>('home');
  const [playerName, setPlayerName] = useState<string>(() => {
    return localStorage.getItem('pianomatch_name') || 'Pianista';
  });
  const [joinCode, setJoinCode] = useState('');
  const [selectedSongId, setSelectedSongId] = useState(SONGS[0].id);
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

  const countdownIntervalRef = useRef<number | null>(null);

  useEffect(() => {
    localStorage.setItem('pianomatch_name', playerName);
  }, [playerName]);

  useEffect(() => {
    localStorage.setItem('pianomatch_keyboard_theme', pianoTheme);
  }, [pianoTheme]);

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

  const handleStartSolo = () => {
    void pianoAudio.unlock();
    setErrorMsg(null);
    setIsMultiplayer(false);
    setRoom(null);
    setSoloStats(undefined);
    setScreen('countdown');
    startCountdownTimer(3);
    window.setTimeout(() => {
      pianoAudio.playTick(true);
      setScreen('playing');
    }, 3000);
  };

  const handleExitToHome = () => {
    if (countdownIntervalRef.current) {
      window.clearInterval(countdownIntervalRef.current);
      countdownIntervalRef.current = null;
    }
    if (isMultiplayer) {
      getSocket().emit('room:leave');
    }
    setIsMultiplayer(false);
    setRoom(null);
    setScreen('home');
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
        setSoloStats(finalStats);
        setScreen('results');
      }
    },
    [isMultiplayer]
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
          showKeyHints={showKeyHints}
          players={room?.players}
          localPlayerId={localPlayerId}
          isMultiplayer={isMultiplayer}
          onToggleNotation={() =>
            setNotationMode((m) => (m === 'solfege' ? 'note' : 'solfege'))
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
    return (
      <ResultsView
        song={currentSong}
        isMultiplayer={isMultiplayer}
        isHost={isHost}
        players={room?.players ?? []}
        localPlayerId={localPlayerId}
        soloStats={soloStats}
        playerName={playerName}
        onReplaySolo={handleStartSolo}
        onBackToLobby={() => getSocket().emit('room:backToLobby')}
        onExit={handleExitToHome}
      />
    );
  }

  // Home screen
  return (
    <div className="min-h-full w-full bg-[#131F24] flex flex-col">
      <div className="flex-1 px-4 py-6 sm:py-10 flex flex-col items-center justify-center">
        <div className="w-full max-w-4xl space-y-6">
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-[#58CC02] border-b-4 border-[#46A302] flex items-center justify-center text-[#0F191E] shadow-lg">
                <Music2 className="w-7 h-7 stroke-[2.5]" />
              </div>
              <div>
                <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
                  PianoMatch
                </h1>
                <p className="text-xs sm:text-sm font-bold text-slate-400">
                  Modo Cascada · Táctil + Teclado · Duelos hasta 4 jugadores
                </p>
              </div>
            </div>

            <div
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-extrabold border ${
                connected
                  ? 'bg-[#58CC02]/15 border-[#58CC02]/40 text-[#58CC02]'
                  : 'bg-amber-500/15 border-amber-500/40 text-amber-300'
              }`}
            >
              {connected ? (
                <>
                  <Wifi className="w-3.5 h-3.5" />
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

          {/* Player Name + Settings strip */}
          <div className="bg-[#1A2B32] border-2 border-[#233741] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex-1 min-w-[200px]">
              <label
                htmlFor="player-name"
                className="block text-xs font-extrabold uppercase tracking-wider text-slate-400 mb-1"
              >
                Tu nombre
              </label>
              <input
                id="player-name"
                type="text"
                maxLength={18}
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                placeholder="Ej. Santi"
                className="w-full px-3.5 py-2 rounded-xl bg-[#131F24] border-2 border-[#2A414D] focus:border-[#1CB0F6] focus:outline-none font-extrabold text-white"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 p-1 rounded-xl bg-[#131F24] border border-[#233741]">
                {PIANO_THEMES.map((t) => {
                  const active = pianoTheme === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setPianoTheme(t.id)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-extrabold transition-all ${
                        active
                          ? 'bg-[#1CB0F6] text-[#0F191E] shadow'
                          : 'text-slate-300 hover:text-white'
                      }`}
                      title={t.label}
                    >
                      {t.emoji} {t.shortLabel}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() =>
                  setNotationMode((m) => (m === 'solfege' ? 'note' : 'solfege'))
                }
                className="px-3 py-2 rounded-xl bg-[#233741] hover:bg-[#2C4552] text-xs font-extrabold text-sky-300 border-b-2 border-[#0F191E]"
              >
                Notas: {notationMode === 'solfege' ? 'Do Re Mi' : 'C D E'}
              </button>

              <button
                type="button"
                onClick={() => setShowKeyHints((v) => !v)}
                className="hidden md:flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#233741] hover:bg-[#2C4552] text-xs font-extrabold text-slate-200 border-b-2 border-[#0F191E]"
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
                className="px-3 py-2 rounded-xl bg-[#233741] hover:bg-[#2C4552] text-xs font-extrabold text-[#58CC02] border-b-2 border-[#0F191E]"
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
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Multiplayer Card */}
            <div className="bg-[#1A2B32] border-2 border-[#233741] rounded-3xl p-5 flex flex-col justify-between space-y-5">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#1CB0F6]/20 text-[#1CB0F6] text-xs font-black">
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

              <div className="space-y-3">
                <button
                  type="button"
                  disabled={!connected}
                  onClick={handleCreateRoom}
                  className="w-full py-3.5 px-5 rounded-2xl bg-[#1CB0F6] hover:bg-[#38BDF8] disabled:bg-[#233741] disabled:text-slate-500 text-[#0F191E] font-black text-base uppercase tracking-wide border-b-4 border-[#0284C7] disabled:border-[#162329] active:translate-y-[2px] transition-all"
                >
                  Crear Sala Nueva
                </button>

                <form onSubmit={handleJoinRoom} className="flex gap-2">
                  <input
                    type="text"
                    maxLength={4}
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder="CÓDIGO"
                    className="w-32 sm:w-36 px-3.5 py-2.5 rounded-2xl bg-[#131F24] border-2 border-[#2A414D] focus:border-[#1CB0F6] focus:outline-none text-center font-black tracking-widest uppercase text-white"
                  />
                  <button
                    type="submit"
                    disabled={!connected}
                    className="flex-1 py-2.5 px-4 rounded-2xl bg-[#233741] hover:bg-[#2C4552] disabled:opacity-50 text-white font-black text-sm uppercase border-b-4 border-[#0F191E] active:translate-y-[2px]"
                  >
                    Unirme
                  </button>
                </form>
              </div>
            </div>

            {/* Solo Practice Card */}
            <div className="bg-[#1A2B32] border-2 border-[#233741] rounded-3xl p-5 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#58CC02]/20 text-[#58CC02] text-xs font-black">
                  <Sparkles className="w-3.5 h-3.5" />
                  MODO PRÁCTICA SOLO
                </div>
                <h2 className="text-xl font-black text-white">
                  Elegí una canción
                </h2>

                <div className="grid grid-cols-2 gap-2">
                  {SONGS.map((song) => {
                    const active = selectedSongId === song.id;
                    return (
                      <button
                        key={song.id}
                        type="button"
                        onClick={() => setSelectedSongId(song.id)}
                        className={`text-left p-2.5 rounded-xl border-2 transition-all ${
                          active
                            ? 'bg-[#1D3540] border-[#58CC02]'
                            : 'bg-[#131F24] border-[#233741] hover:border-[#34515F]'
                        }`}
                      >
                        <div className="font-black text-xs text-white truncate">
                          {song.title}
                        </div>
                        <div
                          className="text-[10px] font-extrabold mt-0.5"
                          style={{ color: song.accentColor }}
                        >
                          {song.difficulty} · {song.bpm} BPM
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={handleStartSolo}
                className="w-full flex items-center justify-center gap-2 py-3.5 px-5 rounded-2xl bg-[#58CC02] hover:bg-[#61E002] text-[#0F191E] font-black text-base uppercase tracking-wide border-b-4 border-[#46A302] active:translate-y-[2px] transition-all"
              >
                <Play className="w-5 h-5 fill-current" />
                Tocar Ahora
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Optional free-play piano tester */}
      {showSandboxPiano && (
        <div className="w-full">
          <div className="px-4 py-1.5 bg-[#1A2B32] border-t border-[#233741] text-xs font-bold text-slate-400 flex justify-between">
            <span>Piano libre multi-touch (probá acordes con varios dedos o teclas Z-M / Q-U)</span>
            <span>2 octavas: Do4 – Si5</span>
          </div>
          <PianoKeyboard
            activeNotes={sandboxActiveNotes}
            notationMode={notationMode}
            showKeyHints={showKeyHints}
            theme={pianoTheme}
            onNoteOn={(midi) => {
              void pianoAudio.unlock();
              pianoAudio.noteOn(midi, 0.85);
              setSandboxActiveNotes((prev) => {
                const next = new Set(prev);
                next.add(midi);
                return next;
              });
            }}
            onNoteOff={(midi) => {
              pianoAudio.noteOff(midi);
              setSandboxActiveNotes((prev) => {
                if (!prev.has(midi)) return prev;
                const next = new Set(prev);
                next.delete(midi);
                return next;
              });
            }}
          />
        </div>
      )}
    </div>
  );
};

export default App;
