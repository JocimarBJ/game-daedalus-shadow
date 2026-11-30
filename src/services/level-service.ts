import { apiClient, ApiError } from "./api-client";

export interface LevelDto {
  id: string;
  levelNumber: number;
  seed: string;
  height: number;
  width: number;
  completed: boolean;
  bestTimeSeconds: number | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string | null;
}

export const STAGE_COUNT = 4;

const LEVEL_WIDTH = 43;
const LEVEL_HEIGHT = 29;

const generateSeed = (): string => {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
};

class LevelService {
  public list(): Promise<LevelDto[]> {
    return apiClient.get<LevelDto[]>("/levels");
  }

  public async getOrCreate(levelNumber: number): Promise<LevelDto> {
    const levels = await this.list();
    const existing = levels.find((level) => level.levelNumber === levelNumber);
    if (existing) {
      return existing;
    }

    try {
      return await apiClient.post<LevelDto>("/levels", {
        levelNumber,
        seed: generateSeed(),
        height: LEVEL_HEIGHT,
        width: LEVEL_WIDTH,
      });
    } catch (error) {
      if (error instanceof ApiError && error.status === 409 && error.code === "LEVEL_ALREADY_EXISTS") {
        const refreshed = await this.list();
        const found = refreshed.find((level) => level.levelNumber === levelNumber);
        if (found) {
          return found;
        }
      }
      throw error;
    }
  }

  public recordProgress(levelId: string, elapsedSeconds: number): Promise<LevelDto> {
    return apiClient.patch<LevelDto>(`/levels/${levelId}/progress`, { elapsedSeconds });
  }

  public async firstUnfinishedStage(): Promise<number> {
    const levels = await this.list();
    for (let n = 1; n <= STAGE_COUNT; n++) {
      const level = levels.find((item) => item.levelNumber === n);
      if (!level || !level.completed) {
        return n;
      }
    }
    return STAGE_COUNT;
  }
}

export const levelService = new LevelService();
