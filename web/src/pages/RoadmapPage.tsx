import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { STATUS_LABELS, fetchRoadmap, type Roadmap } from '../lib/roadmap';

type RoadmapState =
  | { kind: 'loading' }
  | { kind: 'ready'; roadmap: Roadmap }
  | { kind: 'empty' };

export default function RoadmapPage() {
  const [state, setState] = useState<RoadmapState>({ kind: 'loading' });

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    fetchRoadmap(controller.signal)
      .then((roadmap) => {
        if (active) setState({ kind: 'ready', roadmap });
      })
      .catch(() => {
        if (active) setState({ kind: 'empty' });
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  return (
    <main className="page page-roadmap">
      <header className="roadmap-header">
        <Link className="back-link" to="/">
          ← На главную
        </Link>
        <p className="eyebrow">0n26 v2</p>
        <h1>Дорожная карта</h1>
        <p className="lead">Этапы развития проекта и что уже сделано.</p>
      </header>

      {state.kind === 'loading' && (
        <p className="notice" role="status">
          Загружаем витрину…
        </p>
      )}

      {state.kind === 'empty' && (
        <p className="notice" role="status">
          Витрина скоро появится
        </p>
      )}

      {state.kind === 'ready' && (
        <>
          <p className="updated">Обновлено: {state.roadmap.updated}</p>
          {state.roadmap.stages.length === 0 ? (
            <p className="notice" role="status">
              Витрина скоро появится
            </p>
          ) : (
            <ol className="stages">
              {state.roadmap.stages.map((stage) => {
                const total = stage.items.length;
                const doneCount = stage.items.filter((item) => item.done).length;
                const percent = total === 0 ? 0 : Math.round((doneCount / total) * 100);

                return (
                  <li key={stage.key} className="stage">
                    <div className="stage-head">
                      <h2>{stage.title}</h2>
                      <span className={`status status-${stage.status}`}>
                        {STATUS_LABELS[stage.status]}
                      </span>
                    </div>
                    <p className="stage-summary">{stage.summary}</p>
                    <div
                      className="progress"
                      role="progressbar"
                      aria-label={`Прогресс этапа «${stage.title}»`}
                      aria-valuemin={0}
                      aria-valuemax={total}
                      aria-valuenow={doneCount}
                    >
                      <div className="progress-bar" style={{ width: `${percent}%` }} />
                    </div>
                    <p className="progress-label">
                      Выполнено {doneCount} из {total}
                    </p>
                    <ul className="items">
                      {stage.items.map((item, index) => (
                        <li
                          key={`${stage.key}-${index}`}
                          className={item.done ? 'item item-done' : 'item'}
                        >
                          <span className="item-mark" aria-hidden="true">
                            {item.done ? '✓' : '○'}
                          </span>
                          <span>{item.title}</span>
                          <span className="visually-hidden">
                            {item.done ? ' — выполнено' : ' — не выполнено'}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </li>
                );
              })}
            </ol>
          )}
        </>
      )}
    </main>
  );
}
