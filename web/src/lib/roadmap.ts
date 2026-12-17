export type StageStatus = 'planned' | 'in_progress' | 'done';

export interface RoadmapItem {
  title: string;
  done: boolean;
}

export interface RoadmapStage {
  key: string;
  title: string;
  summary: string;
  status: StageStatus;
  items: RoadmapItem[];
}

export interface Roadmap {
  version: number;
  updated: string;
  stages: RoadmapStage[];
}

export const STATUS_LABELS: Record<StageStatus, string> = {
  planned: 'запланирован',
  in_progress: 'в работе',
  done: 'готов',
};

const STATUSES: readonly StageStatus[] = ['planned', 'in_progress', 'done'];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Проверяет и нормализует данные витрины. Возвращает `null`, если формат неверный:
 * страница покажет заглушку вместо падения.
 */
export function parseRoadmap(raw: unknown): Roadmap | null {
  if (!isRecord(raw)) return null;
  const { version, updated, stages } = raw;
  if (typeof version !== 'number' || typeof updated !== 'string' || !Array.isArray(stages)) {
    return null;
  }

  const parsedStages: RoadmapStage[] = [];
  for (const stage of stages) {
    if (!isRecord(stage)) return null;
    const { key, title, summary, status, items } = stage;
    if (typeof key !== 'string' || typeof title !== 'string' || typeof summary !== 'string') {
      return null;
    }
    if (typeof status !== 'string' || !STATUSES.includes(status as StageStatus)) return null;
    if (!Array.isArray(items)) return null;

    const parsedItems: RoadmapItem[] = [];
    for (const item of items) {
      if (!isRecord(item) || typeof item.title !== 'string' || typeof item.done !== 'boolean') {
        return null;
      }
      parsedItems.push({ title: item.title, done: item.done });
    }

    parsedStages.push({
      key,
      title,
      summary,
      status: status as StageStatus,
      items: parsedItems,
    });
  }

  return { version, updated, stages: parsedStages };
}

/** Загружает `roadmap.json` из корня сайта. Бросает ошибку, если файла нет или он битый. */
export async function fetchRoadmap(signal?: AbortSignal): Promise<Roadmap> {
  const response = await fetch('/roadmap.json', {
    signal,
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    throw new Error(`roadmap.json: HTTP ${response.status}`);
  }
  const raw: unknown = await response.json();
  const roadmap = parseRoadmap(raw);
  if (!roadmap) {
    throw new Error('roadmap.json: неожиданный формат');
  }
  return roadmap;
}
