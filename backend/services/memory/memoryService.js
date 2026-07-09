import { createClient } from "redis";

// 1 hour of inactivity expires a conversation, matching the product intent
// of "reset if you come back later" rather than growing forever.
const TTL_SECONDS = 60 * 60;

const memoryKey = (userId, mode) => `memory:${userId}:${mode}`;
const metaKey = (userId) => `memory:${userId}:meta`;

let clientPromise;

const getClient = () => {
  if (!clientPromise) {
    const client = createClient({ url: process.env.REDIS_URL });
    client.on("error", (err) => console.error("Redis error:", err));
    clientPromise = client.connect().then(() => client);
  }
  return clientPromise;
};

export const getMemory = async (userId, mode) => {
  const redis = await getClient();
  const raw = await redis.get(memoryKey(userId, mode));
  return raw ? JSON.parse(raw) : [];
};

export const resetMemoryIfNeeded = async (userId, mode, level) => {
  const redis = await getClient();

  const rawMeta = await redis.get(metaKey(userId));
  const meta = rawMeta
    ? JSON.parse(rawMeta)
    : { lastMode: null, lastLevel: null };

  if (meta.lastMode !== mode || meta.lastLevel !== level) {
    await redis.del(memoryKey(userId, mode));
    await redis.set(
      metaKey(userId),
      JSON.stringify({ lastMode: mode, lastLevel: level }),
      { EX: TTL_SECONDS }
    );
  }
};

export const addToMemory = async (userId, mode, role, content) => {
  const redis = await getClient();
  const memory = await getMemory(userId, mode);

  memory.push({ role, content });

  if (memory.length > 8) {
    memory.shift();
  }

  await redis.set(memoryKey(userId, mode), JSON.stringify(memory), {
    EX: TTL_SECONDS,
  });
};
