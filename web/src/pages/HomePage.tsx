import { Link } from 'react-router-dom';

export default function HomePage() {
  return (
    <main className="page page-home">
      <p className="eyebrow">0n26 · новая версия</p>
      <h1>0n26 v2 · скоро</h1>
      <p className="lead">
        Собираем новую версию сайта и личной медиатеки: каталог, статусы, оценки и прогресс в одном месте.
      </p>
      <nav aria-label="Разделы сайта">
        <Link className="button" to="/roadmap">
          Дорожная карта
        </Link>
      </nav>
    </main>
  );
}
