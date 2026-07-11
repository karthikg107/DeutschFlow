// Simple in-process storage. Known limitation: history is lost on
// restart/redeploy and this can't scale past one backend instance —
// fine for the current single-instance beta. If that changes, swap
// this for Redis (and provision REDIS_URL) without touching callers:
// they already await these functions.
const userMemory = {};

export const getMemory = (userId, mode) => {
  if (!userMemory[userId]) {
    userMemory[userId] = {};
  }

  if (!userMemory[userId][mode]) {
    userMemory[userId][mode] = [];
  }

  return userMemory[userId][mode];
};

export const resetMemoryIfNeeded = (userId, mode, level) => {
  if (!userMemory[userId]) {
    userMemory[userId] = { lastMode: null, lastLevel: null };
  }

  if (
    userMemory[userId].lastMode !== mode ||
    userMemory[userId].lastLevel !== level
  ) {
    userMemory[userId][mode] = [];
    userMemory[userId].lastMode = mode;
    userMemory[userId].lastLevel = level;
  }
};

export const addToMemory = (userId, mode, role, content) => {
  const memory = getMemory(userId, mode);

  memory.push({ role, content });

  if (memory.length > 8) {
    memory.shift();
  }
};
