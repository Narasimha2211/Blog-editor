import { test, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import ViewBlog from './ViewBlog';
import * as service from '../services/blogService';

vi.mock('../services/blogService');

test('renders the post but strips script and event-handler HTML', async () => {
  vi.mocked(service.fetchBlogById).mockResolvedValue({
    id: 'x',
    title: 'Safe post',
    content: '<p>Hello</p><img src="x" onerror="alert(1)"><script>alert(2)</script>',
    tags: ['security'],
    status: 'published',
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
  });

  const { container } = render(
    <MemoryRouter initialEntries={['/blog/x']}>
      <Routes>
        <Route path="/blog/:id" element={<ViewBlog />} />
      </Routes>
    </MemoryRouter>,
  );

  expect(await screen.findByRole('heading', { name: 'Safe post' })).toBeInTheDocument();
  const body = container.querySelector('.prose') as HTMLElement;
  expect(body).toHaveTextContent('Hello');
  expect(body.querySelector('script')).toBeNull();
  expect(body.querySelector('img')).not.toHaveAttribute('onerror');
  expect(service.fetchBlogById).toHaveBeenCalledWith('x');
});
