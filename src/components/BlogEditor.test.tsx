import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, act, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import BlogEditor from './BlogEditor';
import * as service from '../services/blogService';
import type { Blog } from '../types';

vi.mock('../services/blogService');
vi.mock('react-toastify', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));

// TinyMCE loads from a CDN; a textarea stands in for it in tests.
vi.mock('@tinymce/tinymce-react', () => ({
  Editor: ({ value, onEditorChange }: { value: string; onEditorChange: (v: string) => void }) => (
    <textarea aria-label="content" value={value} onChange={(e) => onEditorChange(e.target.value)} />
  ),
}));

const saved = (fields: Partial<Blog>): Blog => ({
  id: 'new-id',
  title: '',
  content: '',
  tags: [],
  status: 'draft',
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-01-01T00:00:00.000Z',
  ...fields,
});

const renderEditor = () =>
  render(
    <MemoryRouter initialEntries={['/editor']}>
      <Routes>
        <Route path="/editor" element={<BlogEditor />} />
        <Route path="/editor/:id" element={<BlogEditor />} />
        <Route path="/" element={<p>home</p>} />
      </Routes>
    </MemoryRouter>,
  );

const type = (label: string | RegExp, value: string) =>
  fireEvent.change(
    typeof label === 'string' ? screen.getByPlaceholderText(label) : screen.getByLabelText(label),
    { target: { value } },
  );

const addTag = (tag: string) => {
  type('Add a tag and press Enter', tag);
  fireEvent.keyDown(screen.getByPlaceholderText('Add a tag and press Enter'), { key: 'Enter' });
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.mocked(service.saveBlogDraft).mockImplementation(async (b) => saved(b));
  vi.mocked(service.publishBlog).mockImplementation(async (b) => saved({ ...b, status: 'published' }));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('BlogEditor auto-save', () => {
  test('saves a draft 5 seconds after the last edit, not before', async () => {
    renderEditor();
    type('Title', 'My post');

    await act(async () => { vi.advanceTimersByTime(4999); });
    expect(service.saveBlogDraft).not.toHaveBeenCalled();

    await act(async () => { vi.advanceTimersByTime(1); });
    expect(service.saveBlogDraft).toHaveBeenCalledTimes(1);
    expect(vi.mocked(service.saveBlogDraft).mock.calls[0][0]).toMatchObject({ title: 'My post' });
  });

  test('restarts the 5-second timer on every keystroke', async () => {
    renderEditor();
    type('Title', 'M');
    await act(async () => { vi.advanceTimersByTime(3000); });
    type('Title', 'My');
    await act(async () => { vi.advanceTimersByTime(3000); });
    expect(service.saveBlogDraft).not.toHaveBeenCalled();

    await act(async () => { vi.advanceTimersByTime(2000); });
    expect(service.saveBlogDraft).toHaveBeenCalledTimes(1);
  });

  test('includes tags added after the last text edit', async () => {
    renderEditor();
    type('Title', 'Tagged post');
    addTag('react');

    await act(async () => { vi.advanceTimersByTime(5000); });
    const calls = vi.mocked(service.saveBlogDraft).mock.calls;
    const sent = calls[calls.length - 1]?.[0];
    expect(sent).toMatchObject({ title: 'Tagged post', tags: ['react'] });
  });

  test('does not auto-save an empty post', async () => {
    renderEditor();
    addTag('lonely-tag');
    await act(async () => { vi.advanceTimersByTime(10000); });
    expect(service.saveBlogDraft).not.toHaveBeenCalled();
  });
});

describe('BlogEditor publishing', () => {
  test('blocks publishing without a title', async () => {
    renderEditor();
    type(/content/, 'x'.repeat(60));
    fireEvent.click(screen.getByRole('button', { name: /publish/i }));
    expect(service.publishBlog).not.toHaveBeenCalled();
  });

  test('publishes a complete post and returns to the list', async () => {
    renderEditor();
    type('Title', 'Done');
    type(/content/, 'x'.repeat(60));

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /publish/i }));
    });

    expect(service.publishBlog).toHaveBeenCalledWith(expect.objectContaining({ title: 'Done' }));
    expect(screen.getByText('home')).toBeInTheDocument();
  });
});
