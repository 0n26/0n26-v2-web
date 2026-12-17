import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <main className="page page-home">
      <p className="eyebrow">404</p>
      <h1>Страница не найдена</h1>
      <p className="lead">Такой страницы пока нет.</p>
      <nav aria-label="Разделы сайта">
        <Link className="button" to="/">
          На главную
        </Link>
      </nav>
    </main>
  );
}
