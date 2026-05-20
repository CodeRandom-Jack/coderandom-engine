export const defaultApiBaseUrl = "https://engine.coderandom.com/api";

export type LeaderboardScore = {
  gameId: string;
  boardId: string;
  playerName: string;
  score: number;
  submittedAt: string;
};

export type EngineSdkOptions = {
  storageKey?: string;
  playerName?: string;
};

type StoredData = {
  scores: LeaderboardScore[];
  saves: Record<string, unknown>;
  achievements: string[];
  events: Array<{ gameId: string; eventName: string; payload: unknown; trackedAt: string }>;
};

const memoryStore = new Map<string, StoredData>();

export function createEngineSdk(options: EngineSdkOptions = {}) {
  const storageKey = options.storageKey ?? "coderandom-engine-sdk";
  const playerName = options.playerName ?? "Local Player";

  function read(): StoredData {
    if (typeof localStorage === "undefined") {
      return memoryStore.get(storageKey) ?? { scores: [], saves: {}, achievements: [], events: [] };
    }

    const raw = localStorage.getItem(storageKey);
    if (!raw) {
      return { scores: [], saves: {}, achievements: [], events: [] };
    }

    try {
      return JSON.parse(raw) as StoredData;
    } catch {
      return { scores: [], saves: {}, achievements: [], events: [] };
    }
  }

  function write(data: StoredData): void {
    if (typeof localStorage === "undefined") {
      memoryStore.set(storageKey, data);
      return;
    }

    localStorage.setItem(storageKey, JSON.stringify(data));
  }

  return {
    apiBaseUrl: defaultApiBaseUrl,
    leaderboards: {
      submitScore(gameId: string, boardId: string, score: number, submittedBy = playerName): LeaderboardScore {
        const data = read();
        const entry: LeaderboardScore = {
          gameId,
          boardId,
          playerName: submittedBy,
          score,
          submittedAt: new Date().toISOString()
        };
        data.scores.push(entry);
        write(data);
        return entry;
      },
      getTopScores(gameId: string, boardId: string): LeaderboardScore[] {
        return read().scores
          .filter((score) => score.gameId === gameId && score.boardId === boardId)
          .sort((left, right) => right.score - left.score)
          .slice(0, 10);
      }
    },
    stats: {
      trackEvent(gameId: string, eventName: string, payload: unknown = {}): void {
        const data = read();
        data.events.push({ gameId, eventName, payload, trackedAt: new Date().toISOString() });
        write(data);
      }
    },
    achievements: {
      unlock(gameId: string, achievementId: string): void {
        const data = read();
        const key = `${gameId}:${achievementId}`;
        if (!data.achievements.includes(key)) {
          data.achievements.push(key);
          write(data);
        }
      }
    },
    saves: {
      set(gameId: string, key: string, value: unknown): void {
        const data = read();
        data.saves[`${gameId}:${key}`] = value;
        write(data);
      },
      get<T>(gameId: string, key: string): T | null {
        const value = read().saves[`${gameId}:${key}`];
        return value === undefined ? null : (value as T);
      }
    }
  };
}

export type EngineSdk = ReturnType<typeof createEngineSdk>;
