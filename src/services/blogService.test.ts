import { describe, test, expect, vi, beforeEach } from 'vitest';
import {
  API_URL,
  fetchAllBlogs,
  fetchBlogById,
  saveBlogDraft,
  publishBlog,
  deleteBlog,
} from './blogService';

const fetchMock = vi.fn();

const jsonResponse = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('blogService', () => {
  test('fetchAllBlogs GETs the blogs collection', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, [{ id: '1' }]));
    await expect(fetchAllBlogs()).resolves.toEqual([{ id: '1' }]);
    expect(fetchMock).toHaveBeenCalledWith(`${API_URL}/blogs`);
  });

  test('fetchBlogById surfaces the API error message', async () => {
    fetchMock.mockResolvedValue(jsonResponse(404, { message: 'Blog not found' }));
    await expect(fetchBlogById('missing')).rejects.toThrow('Blog not found');
  });

  test('network failures are rethrown, not replaced with demo data', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(fetchAllBlogs()).rejects.toThrow('Failed to fetch');
  });

  test('saveBlogDraft creates a new draft when there is no id', async () => {
    fetchMock.mockResolvedValue(jsonResponse(201, { id: 'new' }));
    await saveBlogDraft({ title: 'T', content: 'C', tags: ['a'] });

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${API_URL}/blogs/save-draft`);
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body)).toEqual({ title: 'T', content: 'C', tags: ['a'] });
  });

  test('saveBlogDraft updates an existing draft by id', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { id: 'abc' }));
    await saveBlogDraft({ id: 'abc', title: 'T' });
    expect(fetchMock.mock.calls[0][0]).toBe(`${API_URL}/blogs/abc/save-draft`);
  });

  test('publishBlog targets the publish endpoints', async () => {
    fetchMock.mockImplementation(async () => jsonResponse(201, { id: 'x' }));
    await publishBlog({ title: 'New' });
    await publishBlog({ id: 'abc', title: 'Existing' });
    expect(fetchMock.mock.calls.map((c) => c[0])).toEqual([
      `${API_URL}/blogs/publish`,
      `${API_URL}/blogs/abc/publish`,
    ]);
  });

  test('deleteBlog sends DELETE and accepts an empty 204 response', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    await expect(deleteBlog('abc')).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenCalledWith(`${API_URL}/blogs/abc`, { method: 'DELETE' });
  });

  test('deleteBlog throws when the blog does not exist', async () => {
    fetchMock.mockResolvedValue(jsonResponse(404, { message: 'Blog not found' }));
    await expect(deleteBlog('missing')).rejects.toThrow('Blog not found');
  });
});
