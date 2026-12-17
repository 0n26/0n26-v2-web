import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import type { Roadmap } from '../lib/roadmap';

const testRoadmap: Roadmap = {
  version: 1,
  updated: '2026-12-17',
  stages: [
    {
      key: 'foundation',
      title: 'Фундамент',
      summary: 'Репозитории, приложения и каркас сайта.',
      status: 'in_progress',
      items: [
        { title: 'Репозитории проекта', done: true },
        { title: 'Каркас фронтенда', done: false },
      ],
    },
    {
      key: 'team',
      title: 'Команда агентов',
      summary: 'Пять ролей и вебхуки.',
      status: 'planned',
      items: [
        { title: 'Пять ролей', done: false },
        { title: 'Вебхуки', done: false },
      ],
    },
    {
      key: 'identity',
      title: 'Identity',
      summary: 'Вход через Discord.',
      status: 'done',
      items: [{ title: 'Discord OAuth', done: true }],
    },
  ],
};

function jsonResponse(body: unknown, ok = true, status = 200) {
  return {
    ok,
    status,
    json: async () => body,
  } as Response;
}

function renderRoadmap() {
  return render(
    <MemoryRouter initialEntries={['/roadmap']}>
      <App />
    </MemoryRouter>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('страница /roadmap', () => {
  it('открывается по прямому переходу и рисует этапы, статусы, прогресс и пункты', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(testRoadmap));
    vi.stubGlobal('fetch', fetchMock);

    renderRoadmap();

    expect(screen.getByRole('heading', { name: 'Дорожная карта' })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Фундамент' })).toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledWith('/roadmap.json', expect.anything());

    // Этапы идут по порядку и показывают название и описание.
    const stageHeadings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(stageHeadings).toEqual(['Фундамент', 'Команда агентов', 'Identity']);

    expect(screen.getByText('Репозитории, приложения и каркас сайта.')).toBeInTheDocument();
    expect(screen.getByText('Обновлено: 2026-12-17')).toBeInTheDocument();

    // Статусы переведены на русский.
    expect(screen.getByText('в работе')).toBeInTheDocument();
    expect(screen.getByText('запланирован')).toBeInTheDocument();
    expect(screen.getByText('готов')).toBeInTheDocument();

    // Прогресс: 1 из 2, 0 из 2, 1 из 1.
    const bars = screen.getAllByRole('progressbar');
    expect(bars).toHaveLength(3);
    expect(bars[0]).toHaveAttribute('aria-valuenow', '1');
    expect(bars[0]).toHaveAttribute('aria-valuemax', '2');
    expect(bars[1]).toHaveAttribute('aria-valuenow', '0');
    expect(bars[2]).toHaveAttribute('aria-valuenow', '1');
    expect(screen.getByText('Выполнено 1 из 2')).toBeInTheDocument();
    expect(screen.getByText('Выполнено 0 из 2')).toBeInTheDocument();
    expect(screen.getByText('Выполнено 1 из 1')).toBeInTheDocument();

    // Пункты с отметкой выполнения.
    const doneItem = screen.getByText('Репозитории проекта').closest('li');
    const pendingItem = screen.getByText('Каркас фронтенда').closest('li');
    expect(doneItem).toHaveTextContent('✓');
    expect(doneItem).toHaveTextContent('выполнено');
    expect(pendingItem).toHaveTextContent('○');
    expect(pendingItem).toHaveTextContent('не выполнено');
  });

  it('показывает заглушку, если roadmap.json ещё не опубликован (404)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({ message: 'Not Found' }, false, 404)));

    renderRoadmap();

    expect(await screen.findByText('Витрина скоро появится')).toBeInTheDocument();
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  });

  it('показывает заглушку, если файл не читается как JSON', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => {
          throw new SyntaxError('Unexpected token <');
        },
      } as unknown as Response),
    );

    renderRoadmap();

    expect(await screen.findByText('Витрина скоро появится')).toBeInTheDocument();
  });

  it('показывает заглушку, если формат файла неверный', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonResponse({ version: 1, stages: [{ title: 'Без обязательных полей' }] })),
    );

    renderRoadmap();

    expect(await screen.findByText('Витрина скоро появится')).toBeInTheDocument();
  });

  it('показывает заглушку, если сеть недоступна', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

    renderRoadmap();

    expect(await screen.findByText('Витрина скоро появится')).toBeInTheDocument();
  });
});
