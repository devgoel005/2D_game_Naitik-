/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/

import express from 'express';
import { createServer as createViteServer } from 'vite';
import { Server } from 'socket.io';
import { createServer } from 'http';
import { v4 as uuidv4 } from 'uuid';
import Database from 'better-sqlite3';
import {
  GameState,
  Player,
  Orb,
  WORLD_SIZE,
  BASE_SPEED,
  BOOST_SPEED,
  TICK_RATE,
  MAX_ORBS,
  INITIAL_LENGTH,
  SEGMENT_SPACING,
  TURN_SPEED,
} from './src/shared/types.ts';

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: '*',
  },
});

const PORT = 3000;

const COLORS = [
  '#ff7eb3', // vibrant pink
  '#ffb86c', // vibrant orange
  '#f1fa8c', // vibrant yellow
  '#50fa7b', // vibrant green
  '#8be9fd', // vibrant blue
  '#bd93f9', // vibrant purple
];

// Initialize persistent scoreboard SQLite database
const db = new Database('scores.db');

db.exec(`
  CREATE TABLE IF NOT EXISTS high_scores (
    name TEXT PRIMARY KEY,
    score INTEGER NOT NULL,
    color TEXT NOT NULL,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

const getTopScoresStmt = db.prepare(`
  SELECT name, score, color FROM high_scores
  ORDER BY score DESC
  LIMIT 5
`);

const upsertScoreStmt = db.prepare(`
  INSERT INTO high_scores (name, score, color, timestamp)
  VALUES (?, ?, ?, CURRENT_TIMESTAMP)
  ON CONFLICT(name) DO UPDATE SET
    score = CASE WHEN excluded.score > high_scores.score THEN excluded.score ELSE high_scores.score END,
    color = excluded.color,
    timestamp = CURRENT_TIMESTAMP
`);

let cachedDbTopScores: { name: string; score: number; color: string }[] = [];

function loadDbTopScores() {
  try {
    cachedDbTopScores = getTopScoresStmt.all() as { name: string; score: number; color: string }[];
  } catch (err) {
    console.error('Error reading high scores from database:', err);
    cachedDbTopScores = [];
  }
}

// Initial DB load
loadDbTopScores();

const MATCH_DURATION = 120; // 2 minutes per match session
let matchTimeRemaining = MATCH_DURATION;
let matchState: 'active' | 'ended' = 'active';
let lastMatchResults: any = null;
let intermissionTimeRemaining = 12; // 12 seconds intermission

const POWERUP_COLORS = {
  SPEED: '#22c55e', // bright neon green
  GROWTH: '#ff007f', // hot pink
};

const state: GameState = {
  players: {},
  orbs: {},
  leaderboard: [],
  persistentScoreboard: [],
  powerups: {},
  matchTimeRemaining: MATCH_DURATION,
  matchState: 'active',
  lastMatchResults: null,
};

function spawnPowerUp() {
  if (Object.keys(state.powerups).length >= 10) return;
  const id = uuidv4();
  const type = Math.random() < 0.5 ? 'SPEED' : 'GROWTH';
  state.powerups[id] = {
    id,
    x: (Math.random() - 0.5) * (WORLD_SIZE - 20),
    y: (Math.random() - 0.5) * (WORLD_SIZE - 20),
    type,
    color: POWERUP_COLORS[type],
  };
}

function savePlayerScore(player: Player) {
  if (!player.name || player.score < INITIAL_LENGTH) return;
  try {
    upsertScoreStmt.run(player.name, Math.floor(player.score), player.color);
    loadDbTopScores();
  } catch (err) {
    console.error('Error saving player score:', err);
  }
}

function updatePersistentScoreboard() {
  const scoresByName: Record<string, { score: number; color: string }> = {};
  
  // 1. Add historical database scores
  for (const item of cachedDbTopScores) {
    scoresByName[item.name] = { score: item.score, color: item.color };
  }
  
  // 2. Overlay live players if they exceed their DB score (or aren't in the DB yet)
  for (const id in state.players) {
    const p = state.players[id];
    if (p.state === 'alive') {
      const currentScore = Math.floor(p.score);
      const existing = scoresByName[p.name];
      if (!existing || currentScore > existing.score) {
        scoresByName[p.name] = { score: currentScore, color: p.color };
      }
    }
  }
  
  // 3. Sort and take top 5
  const combined = Object.entries(scoresByName).map(([name, data]) => ({
    name,
    score: data.score,
    color: data.color,
  }));
  
  combined.sort((a, b) => b.score - a.score);
  
  state.persistentScoreboard = combined.slice(0, 5).map((item, idx) => ({
    id: `persist-${idx}-${item.name}`,
    name: item.name,
    score: item.score,
    color: item.color,
  }));
}

function spawnOrb(x?: number, y?: number, value = 1, color?: string, force = false) {
  if (!force && Object.keys(state.orbs).length >= MAX_ORBS) return;
  const id = uuidv4();
  state.orbs[id] = {
    id,
    x: x ?? (Math.random() - 0.5) * WORLD_SIZE,
    y: y ?? (Math.random() - 0.5) * WORLD_SIZE,
    value,
    color: color ?? COLORS[Math.floor(Math.random() * COLORS.length)],
  };
}

// Initial orbs
for (let i = 0; i < 150; i++) {
  spawnOrb();
}

// Initial power-ups
for (let i = 0; i < 6; i++) {
  spawnPowerUp();
}

const BOT_NAMES = ['CyberBot', 'VoltTracer', 'GridAI', 'VaporCore', 'MatrixRider', 'NeonAegis'];
const botRespawnTimers: Record<string, NodeJS.Timeout> = {};

function spawnBot(id: string) {
  const name = BOT_NAMES[Math.floor(Math.random() * BOT_NAMES.length)] + ' (BOT)';
  const color = COLORS[Math.floor(Math.random() * COLORS.length)];
  const startX = (Math.random() - 0.5) * (WORLD_SIZE - 20);
  const startY = (Math.random() - 0.5) * (WORLD_SIZE - 20);
  const angle = Math.random() * Math.PI * 2;

  const segments = [];
  for (let i = 0; i < INITIAL_LENGTH; i++) {
    segments.push({
      x: startX - Math.cos(angle) * i * SEGMENT_SPACING,
      y: startY - Math.sin(angle) * i * SEGMENT_SPACING,
    });
  }

  state.players[id] = {
    id,
    name,
    color,
    segments,
    score: INITIAL_LENGTH,
    isBoosting: false,
    state: 'alive',
    currentAngle: angle,
    inputs: { left: false, right: false, boost: false },
  };
}

function handleBotDeath(id: string) {
  const bot = state.players[id];
  if (bot && bot.state === 'alive') {
    bot.state = 'dead';
    // Drop orbs
    bot.segments.forEach((seg, i) => {
      if (i % 2 === 0) spawnOrb(seg.x, seg.y, 1, bot.color, true);
    });
    bot.segments = [];

    // Schedule respawn in 3 seconds if match is active
    if (!botRespawnTimers[id]) {
      botRespawnTimers[id] = setTimeout(() => {
        delete botRespawnTimers[id];
        if (matchState === 'active') {
          spawnBot(id);
        }
      }, 3000);
    }
  }
}

function updateBots(elapsed: number) {
  const boundary = WORLD_SIZE / 2;

  ['bot-1', 'bot-2', 'bot-3'].forEach(id => {
    const bot = state.players[id];
    if (!bot) {
      spawnBot(id);
      return;
    }

    if (bot.state !== 'alive' || bot.segments.length === 0) return;

    const head = bot.segments[0];

    // 1. Avoidance force (other players' body segments)
    let avoidForceX = 0;
    let avoidForceY = 0;
    let needAvoidance = false;

    for (const otherId in state.players) {
      if (otherId === bot.id) continue;
      const other = state.players[otherId];
      if (other.state !== 'alive' || other.segments.length === 0) continue;
      
      other.segments.forEach((seg) => {
        const dx = head.x - seg.x;
        const dy = head.y - seg.y;
        const distSq = dx * dx + dy * dy;
        if (distSq < 10 * 10) { // 10 units threshold
          const dist = Math.sqrt(distSq) || 0.1;
          const force = (10 - dist) / 10;
          avoidForceX += (dx / dist) * force;
          avoidForceY += (dy / dist) * force;
          needAvoidance = true;
        }
      });
    }

    // 2. Boundary avoidance
    let avoidAngle: number | null = null;
    if (head.x < -boundary + 12) {
      avoidAngle = 0; // turn right
    } else if (head.x > boundary - 12) {
      avoidAngle = Math.PI; // turn left
    } else if (head.y < -boundary + 12) {
      avoidAngle = Math.PI / 2; // turn up
    } else if (head.y > boundary - 12) {
      avoidAngle = -Math.PI / 2; // turn down
    }

    // 3. Target searching: find nearest orb or power-up of matching color
    let targetX = 0;
    let targetY = 0;
    let foundTarget = false;
    let minDistanceSq = Infinity;

    // First attempt: matching color
    for (const orbId in state.orbs) {
      const orb = state.orbs[orbId];
      if (orb.color === bot.color) {
        const dx = orb.x - head.x;
        const dy = orb.y - head.y;
        const distSq = dx * dx + dy * dy;
        if (distSq < minDistanceSq) {
          minDistanceSq = distSq;
          targetX = orb.x;
          targetY = orb.y;
          foundTarget = true;
        }
      }
    }

    // Secondary fallback: any orb
    if (!foundTarget || minDistanceSq > 40 * 40) {
      for (const orbId in state.orbs) {
        const orb = state.orbs[orbId];
        const dx = orb.x - head.x;
        const dy = orb.y - head.y;
        const distSq = dx * dx + dy * dy;
        if (distSq < minDistanceSq) {
          minDistanceSq = distSq;
          targetX = orb.x;
          targetY = orb.y;
          foundTarget = true;
        }
      }
    }

    // Compute target angle
    let targetAngle = bot.currentAngle;
    if (needAvoidance) {
      targetAngle = Math.atan2(avoidForceY, avoidForceX);
    } else if (avoidAngle !== null) {
      targetAngle = avoidAngle;
    } else if (foundTarget) {
      targetAngle = Math.atan2(targetY - head.y, targetX - head.x);
    } else {
      targetAngle = bot.currentAngle + (Math.random() - 0.5) * 0.5;
    }

    // Smooth turn to target angle
    let angleDiff = targetAngle - bot.currentAngle;
    while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
    while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;

    const maxTurn = TURN_SPEED * elapsed;
    if (Math.abs(angleDiff) > maxTurn) {
      bot.currentAngle += Math.sign(angleDiff) * maxTurn;
    } else {
      bot.currentAngle = targetAngle;
    }

    // Boosting simulation
    let speed = bot.isBoosting ? BOOST_SPEED : BASE_SPEED;
    if (foundTarget && minDistanceSq > 20 * 20 && bot.score > 25 && Math.random() < 0.05) {
      bot.isBoosting = true;
    }
    if (bot.isBoosting && Math.random() < 0.02) {
      bot.isBoosting = false;
    }
    if (bot.score <= 10) {
      bot.isBoosting = false;
    }

    if (bot.isBoosting) {
      bot.score -= 2 * elapsed;
      if (bot.score < 10) bot.score = 10;
    }

    // Move
    const newHead = {
      x: head.x + Math.cos(bot.currentAngle) * speed * elapsed,
      y: head.y + Math.sin(bot.currentAngle) * speed * elapsed
    };

    if (newHead.x < -boundary) newHead.x = -boundary;
    if (newHead.x > boundary) newHead.x = boundary;
    if (newHead.y < -boundary) newHead.y = -boundary;
    if (newHead.y > boundary) newHead.y = boundary;

    bot.segments.unshift(newHead);

    const targetLength = Math.floor(bot.score);
    while (bot.segments.length > targetLength) {
      bot.segments.pop();
    }

    // Orb collision check
    for (const orbId in state.orbs) {
      const orb = state.orbs[orbId];
      const dx = newHead.x - orb.x;
      const dy = newHead.y - orb.y;
      if (dx * dx + dy * dy < 4) {
        if (orb.color === bot.color) {
          bot.score += orb.value;
        } else {
          // Penalty for mismatch
          bot.score = Math.max(4, bot.score - 1.5);
        }
        delete state.orbs[orbId];
      }
    }

    // Powerup collision check
    for (const puId in state.powerups) {
      const pu = state.powerups[puId];
      const dx = newHead.x - pu.x;
      const dy = newHead.y - pu.y;
      if (dx * dx + dy * dy < 4.5) {
        if (pu.type === 'GROWTH') {
          bot.score += 15;
        } else if (pu.type === 'SPEED') {
          bot.isBoosting = true;
        }
        delete state.powerups[puId];
      }
    }

    // Body collisions
    let botCollided = false;
    for (const otherId in state.players) {
      if (otherId === bot.id) continue;
      const other = state.players[otherId];
      if (other.state !== 'alive' || other.segments.length === 0) continue;
      for (const seg of other.segments) {
        const dx = newHead.x - seg.x;
        const dy = newHead.y - seg.y;
        if (dx * dx + dy * dy < 2.25) {
          botCollided = true;
          break;
        }
      }
      if (botCollided) break;
    }

    if (botCollided) {
      handleBotDeath(id);
    }
  });
}

// Spawn initial bots
spawnBot('bot-1');
spawnBot('bot-2');
spawnBot('bot-3');

let snakeCounter = 1;

io.on('connection', (socket) => {
  console.log('Player connected:', socket.id);

  socket.on('join', (customName?: string) => {
    let name = (customName && customName.trim()) || '';
    if (!name) {
      name = `Snake-${snakeCounter++}`;
    } else {
      name = name.slice(0, 15).replace(/[^\w\s-]/g, '');
      if (!name) {
        name = `Snake-${snakeCounter++}`;
      }
    }

    const color = COLORS[Math.floor(Math.random() * COLORS.length)];
    const startX = (Math.random() - 0.5) * (WORLD_SIZE - 20);
    const startY = (Math.random() - 0.5) * (WORLD_SIZE - 20);
    const angle = Math.random() * Math.PI * 2;

    const segments = [];
    for (let i = 0; i < INITIAL_LENGTH; i++) {
      segments.push({
        x: startX - Math.cos(angle) * i * SEGMENT_SPACING,
        y: startY - Math.sin(angle) * i * SEGMENT_SPACING,
      });
    }

    state.players[socket.id] = {
      id: socket.id,
      name,
      color,
      segments,
      score: INITIAL_LENGTH,
      isBoosting: false,
      state: 'alive',
      currentAngle: angle,
      inputs: { left: false, right: false, boost: false },
    };

    socket.emit('init', socket.id);
  });

  socket.on('update_state', (data: { segments: any[], score: number, currentAngle: number, isBoosting: boolean, state: string }) => {
    const player = state.players[socket.id];
    if (player && player.state === 'alive') {
      player.segments = data.segments;
      player.score = data.score;
      player.currentAngle = data.currentAngle;
      player.isBoosting = data.isBoosting;
      
      if (data.state === 'dead') {
        player.state = 'dead';
        savePlayerScore(player);
        // Drop orbs
        player.segments.forEach((seg, i) => {
          if (i % 2 === 0) spawnOrb(seg.x, seg.y, 1, player.color, true);
        });
      }
    }
  });

  socket.on('collect_orb', (orbId: string) => {
    if (state.orbs[orbId]) {
      delete state.orbs[orbId];
    }
  });

  socket.on('collect_powerup', (powerupId: string) => {
    if (state.powerups[powerupId]) {
      delete state.powerups[powerupId];
    }
  });

  socket.on('disconnect', () => {
    console.log('Player disconnected:', socket.id);
    const player = state.players[socket.id];
    if (player && player.state === 'alive') {
      savePlayerScore(player);
      // Drop orbs
      player.segments.forEach((seg, i) => {
        if (i % 2 === 0) spawnOrb(seg.x, seg.y, 1, player.color, true);
      });
    }
    delete state.players[socket.id];
  });
});

let lastTickTime = Date.now();

// Game Loop
setInterval(() => {
  const now = Date.now();
  const elapsed = (now - lastTickTime) / 1000;
  lastTickTime = now;

  if (matchState === 'active') {
    matchTimeRemaining -= elapsed;
    if (matchTimeRemaining <= 0) {
      matchTimeRemaining = 0;
      matchState = 'ended';
      intermissionTimeRemaining = 12;

      // Calculate results
      const activePlayers = Object.values(state.players).filter(p => p.state === 'alive');
      activePlayers.sort((a, b) => b.score - a.score);
      const winner = activePlayers[0] || null;
      const runnersUp = activePlayers.slice(1, 5).map(p => ({
        name: p.name,
        score: Math.floor(p.score),
        color: p.color
      }));
      lastMatchResults = {
        winnerName: winner ? winner.name : 'No one',
        winnerScore: winner ? Math.floor(winner.score) : 0,
        winnerColor: winner ? winner.color : '#ffffff',
        runnersUp
      };
      if (winner) {
        savePlayerScore(winner);
      }

      // Mark all players as dead
      for (const id in state.players) {
        state.players[id].state = 'dead';
        state.players[id].segments = [];
      }
    }
  } else {
    intermissionTimeRemaining -= elapsed;
    if (intermissionTimeRemaining <= 0) {
      matchState = 'active';
      matchTimeRemaining = MATCH_DURATION;
      lastMatchResults = null;

      state.orbs = {};
      state.powerups = {};
      for (let i = 0; i < 150; i++) spawnOrb();
      for (let i = 0; i < 6; i++) spawnPowerUp();

      // Clear active player segments so they start fresh (respawn bots instantly, make human players dead)
      for (const id in state.players) {
        if (id.startsWith('bot-')) {
          spawnBot(id);
        } else {
          state.players[id].state = 'dead';
          state.players[id].segments = [];
        }
      }
    }
  }

  // Update players (just for boosting orb drops)
  if (matchState === 'active') {
    for (const id in state.players) {
      if (id.startsWith('bot-')) continue; // bots handled by updateBots()
      const player = state.players[id];
      if (player.state === 'alive' && player.isBoosting) {
        if (Math.random() < 0.1 && player.segments.length > 0) {
          const tail = player.segments[player.segments.length - 1];
          spawnOrb(tail.x, tail.y, 1, player.color, true);
        }
      }
    }

    // Update server-side bots
    updateBots(elapsed);
  }

  // Spawn random orbs and power-ups
  if (matchState === 'active') {
    if (Math.random() < 0.2) {
      spawnOrb();
    }
    if (Math.random() < 0.05) {
      spawnPowerUp();
    }
  }

  // Update leaderboard
  state.leaderboard = Object.values(state.players)
    .filter(p => p.state === 'alive')
    .sort((a, b) => b.score - a.score)
    .slice(0, 10)
    .map(p => ({ id: p.id, name: p.name, score: Math.floor(p.score), color: p.color }));

  // Update persistent scoreboard
  updatePersistentScoreboard();

  // Update state timing
  state.matchTimeRemaining = Math.ceil(matchState === 'active' ? matchTimeRemaining : intermissionTimeRemaining);
  state.matchState = matchState;
  state.lastMatchResults = lastMatchResults;

  // Broadcast state
  io.emit('state', state);

}, 1000 / TICK_RATE);

async function startServer() {
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static('dist'));
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
