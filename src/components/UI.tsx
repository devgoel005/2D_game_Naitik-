/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { useGameStore } from '../store/gameStore';
import { motion, AnimatePresence } from 'framer-motion';
import { ExternalLink, Trophy, Crown, HelpCircle, BookOpen, Sparkles, Keyboard, Target, Clock, X } from 'lucide-react';
import { gameAudio } from '../utils/audio';

export function UI() {
  const { gameState, playerId, joinGame } = useGameStore();

  const [playerName, setPlayerName] = useState(() => {
    return localStorage.getItem('neon_snake_player_name') || '';
  });

  const [showGuide, setShowGuide] = useState(false);

  const player = playerId && gameState ? gameState.players[playerId] : null;
  const isAlive = player?.state === 'alive';
  const isDead = player?.state === 'dead';

  const handleOpenNewTab = () => {
    gameAudio.playUIClick();
    window.open(window.location.href, '_blank');
  };

  const handleJoin = () => {
    gameAudio.playUIClick();
    let trimmed = playerName.trim();
    if (!trimmed) {
      const defaultNames = [
        'CyberRider',
        'NeonSlayer',
        'VoltMatrix',
        'PixelGhost',
        'AeroGlow',
        'GridRacer',
        'LightRunner',
        'SpectrumRider',
        'CoreGlow',
        'VaporTracer'
      ];
      trimmed = defaultNames[Math.floor(Math.random() * defaultNames.length)] + '-' + Math.floor(Math.random() * 900 + 100);
      setPlayerName(trimmed);
    }
    localStorage.setItem('neon_snake_player_name', trimmed);
    joinGame(trimmed);
  };

  const formatTime = (seconds: number) => {
    if (seconds === undefined || isNaN(seconds)) return '00:00';
    const m = Math.floor(seconds / 60).toString().padStart(2, '0');
    const s = (seconds % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  return (
    <div className="absolute inset-0 pointer-events-none flex flex-col justify-between p-4 z-10">
      {/* Top Bar */}
      <div className="flex justify-between items-start pointer-events-auto relative">
        <div className="flex flex-col gap-2 z-10">
          <h1 className="text-3xl font-black text-white tracking-tighter" style={{ textShadow: '0 0 10px rgba(255,255,255,0.5)' }}>
            NEON.SNAKE
          </h1>
          {isAlive && (
            <div className="text-xl font-mono text-white/80 font-bold">
              Length: {Math.floor(player.score)}
            </div>
          )}
        </div>

        {/* Countdown Timer */}
        {gameState && (
          <div className="absolute left-1/2 -translate-x-1/2 top-0 flex flex-col items-center gap-1 bg-black/75 backdrop-blur-md border border-white/10 px-5 py-2.5 rounded-2xl shadow-[0_0_20px_rgba(59,130,246,0.15)] z-20">
            <span className="text-[9px] font-mono tracking-widest font-black text-white/50 uppercase">
              {gameState.matchState === 'active' ? 'ARENA SESSION' : 'INTERMISSION'}
            </span>
            <div
              className={`text-2xl font-mono font-bold tracking-wider ${
                gameState.matchState === 'active' ? 'text-blue-400' : 'text-rose-500 animate-pulse'
              }`}
              style={{
                textShadow:
                  gameState.matchState === 'active'
                    ? '0 0 8px rgba(96,165,250,0.5)'
                    : '0 0 8px rgba(244,63,94,0.5)'
              }}
            >
              {formatTime(gameState.matchTimeRemaining)}
            </div>
          </div>
        )}
        
        {/* Controls Hint */}
        <div className="absolute left-1/2 -translate-x-1/2 top-16 flex gap-2 opacity-80 pointer-events-none hidden sm:flex">
          <div className="flex items-center gap-2 text-xs font-mono text-white bg-white/5 px-3 py-1.5 rounded-full backdrop-blur-sm border border-white/10">
            <span className="font-bold bg-white/20 px-1.5 py-0.5 rounded text-white">A</span>
            <span className="font-bold bg-white/20 px-1.5 py-0.5 rounded text-white">D</span>
            <span className="text-white/70 uppercase tracking-wider text-[10px]">Turn</span>
          </div>
          <div className="flex items-center gap-2 text-xs font-mono text-white bg-white/5 px-3 py-1.5 rounded-full backdrop-blur-sm border border-white/10">
            <span className="font-bold bg-white/20 px-1.5 py-0.5 rounded text-white">SPACE</span>
            <span className="text-white/70 uppercase tracking-wider text-[10px]">Boost</span>
          </div>
        </div>

        <div className="flex gap-2 z-10">
          <button
            onClick={() => {
              gameAudio.playUIClick();
              setShowGuide(true);
            }}
            className="flex items-center gap-2 px-4 py-2 bg-blue-500/20 hover:bg-blue-500/30 border border-blue-500/30 backdrop-blur-md rounded-full text-blue-300 text-sm font-bold transition-all shadow-[0_0_15px_rgba(59,130,246,0.15)] active:scale-95 cursor-pointer"
          >
            <HelpCircle size={16} />
            <span>How to Play</span>
          </button>
          <button
            onClick={handleOpenNewTab}
            className="flex items-center gap-2 px-4 py-2 bg-white/10 hover:bg-white/20 border border-white/5 backdrop-blur-md rounded-full text-white text-sm font-bold transition-all active:scale-95 cursor-pointer"
          >
            <ExternalLink size={16} />
            <span>New Tab</span>
          </button>
        </div>
      </div>

      {/* Sidebar - Top Right Corner */}
      <div className="absolute top-20 right-4 flex flex-col gap-4 max-h-[calc(100vh-120px)] overflow-y-auto pointer-events-none z-20">
        
        {/* Persistent Scoreboard (Top 5 all-time high scores) */}
        {gameState && gameState.persistentScoreboard && gameState.persistentScoreboard.length > 0 && (
          <div className="w-64 bg-zinc-950/85 backdrop-blur-lg rounded-2xl p-4 border border-yellow-500/20 shadow-[0_0_15px_rgba(234,179,8,0.08)] pointer-events-auto flex-shrink-0">
            <div className="flex items-center gap-2 mb-3 text-yellow-400 font-bold tracking-wider text-xs font-mono">
              <Crown size={16} className="text-yellow-400 animate-pulse" />
              <span>ALL-TIME TOP 5</span>
            </div>
            <div className="flex flex-col gap-1.5">
              {gameState.persistentScoreboard.map((entry, i) => (
                <div key={entry.id} className="flex justify-between items-center text-xs py-1 border-b border-white/5 last:border-b-0 font-mono">
                  <div className="flex items-center gap-1.5 truncate">
                    <span className="text-yellow-500/60 font-bold w-4 text-[10px]">{i + 1}.</span>
                    <span style={{ color: entry.color }} className="font-semibold truncate max-w-[120px] font-sans">
                      {entry.name}
                    </span>
                  </div>
                  <span className="font-bold text-yellow-400">
                    {entry.score}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Active Arena Leaderboard */}
        {gameState && gameState.leaderboard && gameState.leaderboard.length > 0 && (
          <div className="w-64 bg-black/40 backdrop-blur-md rounded-2xl p-4 border border-white/10 pointer-events-auto flex-shrink-0">
            <div className="flex items-center gap-2 mb-3 text-white/80 font-bold tracking-wider text-xs font-mono">
              <Trophy size={16} className="text-white/60" />
              <span>ACTIVE ARENA</span>
            </div>
            <div className="flex flex-col gap-1.5">
              {gameState.leaderboard.map((entry, i) => (
                <div key={entry.id} className="flex justify-between items-center text-xs">
                  <div className="flex items-center gap-1.5 truncate">
                    <span className="text-white/40 w-4 font-mono text-[10px]">{i + 1}.</span>
                    <span style={{ color: entry.color }} className="font-semibold truncate max-w-[120px]">
                      {entry.name}
                    </span>
                  </div>
                  <span className="font-mono text-white/80">{entry.score}</span>
                </div>
              ))}
            </div>
          </div>
        )}

      </div>

      {/* Menus */}
      <AnimatePresence>
        {(!player || isDead) && gameState && gameState.matchState === 'active' && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="absolute inset-0 flex items-center justify-center pointer-events-auto bg-black/60 backdrop-blur-sm z-30"
          >
            <div className="bg-zinc-900/90 p-8 rounded-3xl border border-white/10 shadow-2xl max-w-sm w-full flex flex-col items-center gap-6">
              {isDead && (
                <div className="text-center">
                  <h2 className="text-4xl font-black text-red-500 mb-2">YOU DIED</h2>
                  <p className="text-white/60">Final Length: {Math.floor(player?.score || 0)}</p>
                </div>
              )}
              
              {!isDead && (
                <div className="text-center">
                  <h2 className="text-3xl font-black text-white mb-2">JOIN ARENA</h2>
                  <p className="text-white/60 text-sm">Steer with A/D or Left/Right. Space to boost.</p>
                </div>
              )}

              {/* Name Input field */}
              <div className="w-full flex flex-col gap-1.5 text-left">
                <label className="text-[10px] font-mono font-bold text-white/50 tracking-wider uppercase">
                  Player Nickname
                </label>
                <input
                  type="text"
                  placeholder="Neon Rider"
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  maxLength={15}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white font-mono placeholder-white/30 focus:outline-none focus:border-white/30 focus:bg-white/10 transition-all text-sm"
                />
              </div>
              
              <button
                onClick={handleJoin}
                className="w-full py-4 bg-white text-black font-bold rounded-xl hover:bg-gray-200 transition-colors active:scale-95"
              >
                {isDead ? 'RESPAWN' : 'PLAY'}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Match Finished Overlay */}
      <AnimatePresence>
        {gameState && gameState.matchState === 'ended' && gameState.lastMatchResults && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 flex items-center justify-center pointer-events-auto bg-black/90 backdrop-blur-md z-40"
          >
            <div className="max-w-md w-full p-8 rounded-3xl bg-zinc-900/90 border border-yellow-500/30 shadow-[0_0_50px_rgba(234,179,8,0.15)] flex flex-col items-center gap-6 text-center">
              <div className="flex flex-col items-center gap-2">
                <Crown size={48} className="text-yellow-400 animate-bounce" />
                <h2 className="text-3xl font-black tracking-tight text-white uppercase font-sans">
                  MATCH COMPLETED
                </h2>
                <p className="text-xs text-yellow-500/75 font-mono font-bold tracking-wider">
                  ALL-TIME HIGH SCORES UPDATED
                </p>
              </div>

              {/* Grand Champion Card */}
              <div className="w-full bg-white/5 border border-yellow-500/20 rounded-2xl p-5 shadow-[0_0_15px_rgba(234,179,8,0.05)] relative overflow-hidden">
                <div className="absolute top-0 right-0 bg-yellow-500/20 text-yellow-400 font-mono text-[9px] font-bold px-3 py-1 rounded-bl-xl tracking-widest uppercase">
                  CHAMPION
                </div>
                <div className="text-[10px] text-white/50 font-mono font-bold tracking-widest uppercase mb-1">
                  Winner
                </div>
                <div
                  style={{ color: gameState.lastMatchResults.winnerColor }}
                  className="text-2xl font-black tracking-tight truncate filter drop-shadow-[0_0_8px_rgba(255,255,255,0.2)]"
                >
                  {gameState.lastMatchResults.winnerName}
                </div>
                <div className="text-sm text-white/70 font-mono mt-1 font-bold">
                  Final Length: <span className="text-yellow-400">{gameState.lastMatchResults.winnerScore}</span>
                </div>
              </div>

              {/* Runners Up List */}
              {gameState.lastMatchResults.runnersUp && gameState.lastMatchResults.runnersUp.length > 0 && (
                <div className="w-full flex flex-col gap-2">
                  <h3 className="text-left text-[10px] text-white/40 font-mono font-bold tracking-widest uppercase px-1">
                    RUNNERS UP
                  </h3>
                  <div className="bg-white/5 border border-white/5 rounded-2xl p-4 flex flex-col gap-2">
                    {gameState.lastMatchResults.runnersUp.map((entry, idx) => (
                      <div key={idx} className="flex justify-between items-center text-xs py-0.5 border-b border-white/5 last:border-b-0">
                        <div className="flex items-center gap-2 truncate">
                          <span className="text-white/40 font-mono">{idx + 2}.</span>
                          <span style={{ color: entry.color }} className="font-semibold truncate max-w-[150px]">
                            {entry.name}
                          </span>
                        </div>
                        <span className="font-mono text-white/80 font-semibold">{entry.score}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Next Match Starting indicator */}
              <div className="flex flex-col items-center gap-1 mt-2">
                <p className="text-[10px] font-mono tracking-widest text-white/50 uppercase">
                  Next session preparing
                </p>
                <div className="text-lg font-mono font-black text-rose-500 animate-pulse">
                  Starting in {gameState.matchTimeRemaining}s
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {/* User Guide Modal */}
        {showGuide && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 flex items-center justify-center pointer-events-auto bg-black/85 backdrop-blur-md z-50 p-4"
          >
            <motion.div
              initial={{ scale: 0.95, y: 15 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 15 }}
              className="max-w-xl w-full max-h-[85vh] overflow-y-auto rounded-3xl bg-zinc-900 border border-white/10 shadow-[0_0_50px_rgba(59,130,246,0.15)] flex flex-col p-6 sm:p-8 relative"
            >
              {/* Close Button */}
              <button
                onClick={() => {
                  gameAudio.playUIClick();
                  setShowGuide(false);
                }}
                className="absolute top-4 right-4 text-white/40 hover:text-white bg-white/5 hover:bg-white/10 p-2 rounded-full transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>

              <div className="flex items-center gap-3 mb-6">
                <div className="p-2.5 bg-blue-500/10 rounded-xl text-blue-400">
                  <BookOpen size={24} />
                </div>
                <div>
                  <h2 className="text-2xl font-black text-white tracking-tight uppercase">
                    USER GUIDE
                  </h2>
                  <p className="text-xs text-white/50 font-mono tracking-widest uppercase">
                    Neon Arena Instructions
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-6 text-left">
                {/* Keyboard Controls */}
                <div className="bg-white/5 border border-white/5 rounded-2xl p-4">
                  <h3 className="flex items-center gap-2 text-xs font-mono font-bold text-blue-400 tracking-wider uppercase mb-3">
                    <Keyboard size={16} />
                    <span>Keys & Controls</span>
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-mono text-xs">
                    <div className="flex items-center gap-3 bg-white/5 p-2 rounded-xl">
                      <div className="flex gap-1">
                        <span className="bg-white/10 text-white font-bold px-2 py-1 rounded">A</span>
                        <span className="bg-white/10 text-white font-bold px-2 py-1 rounded">D</span>
                      </div>
                      <span className="text-white/70">Turn Left / Right</span>
                    </div>
                    <div className="flex items-center gap-3 bg-white/5 p-2 rounded-xl">
                      <div className="flex gap-1">
                        <span className="bg-white/10 text-white font-bold px-1.5 py-1 rounded text-[10px]">LEFT</span>
                        <span className="bg-white/10 text-white font-bold px-1.5 py-1 rounded text-[10px]">RIGHT</span>
                      </div>
                      <span className="text-white/70">Alternative steering</span>
                    </div>
                    <div className="flex items-center gap-3 bg-white/5 p-2 rounded-xl sm:col-span-2">
                      <span className="bg-white/10 text-white font-bold px-3 py-1 rounded">SPACEBAR</span>
                      <span className="text-white/70">Hold to Speed Boost (consumes score/length)</span>
                    </div>
                  </div>
                </div>

                {/* Core Objective */}
                <div className="bg-white/5 border border-white/5 rounded-2xl p-4">
                  <h3 className="flex items-center gap-2 text-xs font-mono font-bold text-yellow-400 tracking-wider uppercase mb-2">
                    <Target size={16} />
                    <span>Core Objective</span>
                  </h3>
                  <ul className="list-disc pl-4 text-xs text-white/70 leading-relaxed space-y-1">
                    <li>Collect glowing <span className="text-blue-400 font-bold">Neon Orbs</span> to grow your snake and gain score.</li>
                    <li><span className="text-yellow-400 font-bold">COLOR MATCHING RULE:</span> You must collect orbs of the <span className="text-emerald-400 font-bold">SAME COLOR</span> as your snake to grow. Collecting a different color will <span className="text-red-400 font-bold">REDUCE your snake's size</span>!</li>
                    <li>Avoid crashing your head into the bodies of <span className="text-red-400 font-bold">other players (including CyberBots)</span> or the borders.</li>
                    <li>If you collide with another snake, you disintegrate into orbs which other players can collect!</li>
                  </ul>
                </div>

                {/* Powerups */}
                <div className="bg-white/5 border border-white/5 rounded-2xl p-4">
                  <h3 className="flex items-center gap-2 text-xs font-mono font-bold text-purple-400 tracking-wider uppercase mb-3">
                    <Sparkles size={16} />
                    <span>Grid Power-Ups</span>
                  </h3>
                  <div className="flex flex-col gap-3">
                    <div className="flex items-start gap-3">
                      <div className="w-4 h-4 rounded bg-[#22c55e] shadow-[0_0_10px_#22c55e] flex-shrink-0 mt-0.5" />
                      <div>
                        <h4 className="text-xs font-bold text-[#22c55e] font-mono uppercase">Speed Boost (Neon Green Octahedron)</h4>
                        <p className="text-xs text-white/60">Provides +45% faster movement for 7 seconds. Boosts are completely free (they do not consume your length or score while active!).</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3 border-t border-white/5 pt-3">
                      <div className="w-4 h-4 rounded bg-[#ff007f] shadow-[0_0_10px_#ff007f] flex-shrink-0 mt-0.5" />
                      <div>
                        <h4 className="text-xs font-bold text-[#ff007f] font-mono uppercase">Growth Boost (Hot Pink Octahedron)</h4>
                        <p className="text-xs text-white/60">Instantly grants you <span className="font-bold text-white">+15 length/score units</span> when collected, giving you a competitive edge.</p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Match Cycles */}
                <div className="bg-white/5 border border-white/5 rounded-2xl p-4">
                  <h3 className="flex items-center gap-2 text-xs font-mono font-bold text-rose-400 tracking-wider uppercase mb-2">
                    <Clock size={16} />
                    <span>Competitive Matches</span>
                  </h3>
                  <p className="text-xs text-white/70 leading-relaxed">
                    Matches run on a <span className="text-rose-400 font-bold">2-minute timer</span>. When the session expires, the highest-ranking survivor is crowned Champion! All-time records are persisted to our secure RethinkDB database, immortalizing the top players.
                  </p>
                </div>
              </div>

              <button
                onClick={() => {
                  gameAudio.playUIClick();
                  setShowGuide(false);
                }}
                className="mt-6 w-full py-3.5 bg-white text-black font-bold rounded-xl hover:bg-gray-100 transition-colors active:scale-95 cursor-pointer text-sm"
              >
                GOT IT, LET'S PLAY!
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
