import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import App from './App';

describe('стартовая страница', () => {
  it('показывает заглушку «0n26 v2 · скоро» и ссылку на /roadmap', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: '0n26 v2 · скоро' })).toBeInTheDocument();

    const link = screen.getByRole('link', { name: 'Дорожная карта' });
    expect(link).toHaveAttribute('href', '/roadmap');
  });

  it('показывает 404 для неизвестного адреса', () => {
    render(
      <MemoryRouter initialEntries={['/no-such-page']}>
        <App />
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: 'Страница не найдена' })).toBeInTheDocument();
  });
});
