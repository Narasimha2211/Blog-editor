import { describe, test, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import BlogList from './BlogList';
import * as service from '../services/blogService';
import type { Blog } from '../types';

vi.mock('../services/blogService');
vi.mock('react-toastify', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const blog = (overrides: Partial<Blog>): Blog => ({
  id: '1',
  title: 'Title',
  content: '<p>Body text</p>',
  tags: [],
  status: 'published',
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-01-02T00:00:00.000Z',
  ...overrides,
});

const BLOGS = [
  blog({ id: 'p1', title: 'Published one', tags: ['react'] }),
  blog({ id: 'p2', title: 'Published two' }),
  blog({ id: 'd1', title: 'Draft one', status: 'draft' }),
];

const renderList = () =>
  render(
    <MemoryRouter>
      <BlogList />
    </MemoryRouter>,
  );

beforeEach(() => {
  vi.mocked(service.fetchAllBlogs).mockResolvedValue(BLOGS);
  vi.mocked(service.deleteBlog).mockResolvedValue();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('BlogList', () => {
  test('shows published blogs and tab counts', async () => {
    renderList();
    expect(await screen.findByText('Published one')).toBeInTheDocument();
    expect(screen.getByText('Published two')).toBeInTheDocument();
    expect(screen.queryByText('Draft one')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Published (2)' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Drafts (1)' })).toBeInTheDocument();
  });

  test('switches to the drafts tab', async () => {
    const user = userEvent.setup();
    renderList();
    await user.click(await screen.findByRole('button', { name: 'Drafts (1)' }));
    expect(screen.getByText('Draft one')).toBeInTheDocument();
    expect(screen.queryByText('Published one')).not.toBeInTheDocument();
  });

  test('links each card to its view and edit pages', async () => {
    renderList();
    const card = (await screen.findByText('Published one')).closest('div.bg-white') as HTMLElement;
    expect(within(card).getByRole('link', { name: /view/i })).toHaveAttribute('href', '/blog/p1');
    expect(within(card).getByRole('link', { name: /edit/i })).toHaveAttribute('href', '/editor/p1');
  });

  test('deletes a blog after confirmation and removes it from the list', async () => {
    const user = userEvent.setup();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    renderList();

    await user.click(await screen.findByRole('button', { name: 'Delete Published one' }));

    expect(service.deleteBlog).toHaveBeenCalledWith('p1');
    expect(screen.queryByText('Published one')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Published (1)' })).toBeInTheDocument();
  });

  test('does nothing when the delete is cancelled', async () => {
    const user = userEvent.setup();
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    renderList();

    await user.click(await screen.findByRole('button', { name: 'Delete Published one' }));

    expect(service.deleteBlog).not.toHaveBeenCalled();
    expect(screen.getByText('Published one')).toBeInTheDocument();
  });

  test('keeps the blog when the delete request fails', async () => {
    const user = userEvent.setup();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    vi.mocked(service.deleteBlog).mockRejectedValue(new Error('boom'));
    renderList();

    await user.click(await screen.findByRole('button', { name: 'Delete Published one' }));

    expect(screen.getByText('Published one')).toBeInTheDocument();
  });

  test('shows the empty state when the API cannot be reached', async () => {
    vi.mocked(service.fetchAllBlogs).mockRejectedValue(new Error('down'));
    renderList();
    expect(await screen.findByText('No published blogs yet')).toBeInTheDocument();
  });
});
