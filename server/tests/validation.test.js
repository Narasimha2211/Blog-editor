import { validateBlogInput, LIMITS } from '../src/validation.js';

describe('validateBlogInput', () => {
  test('accepts a complete valid body and trims the title', () => {
    const { value, errors } = validateBlogInput({
      title: '  Hello  ',
      content: '<p>Hi</p>',
      tags: ['react', 'node'],
    });
    expect(errors).toEqual([]);
    expect(value).toEqual({ title: 'Hello', content: '<p>Hi</p>', tags: ['react', 'node'] });
  });

  test('returns only the fields that were sent (partial update)', () => {
    const { value, errors } = validateBlogInput({ content: 'only content' });
    expect(errors).toEqual([]);
    expect(value).toEqual({ content: 'only content' });
  });

  test('ignores fields the client may not set', () => {
    const { value } = validateBlogInput({ title: 'x', status: 'published', id: 'abc', created_at: 'then' });
    expect(value).toEqual({ title: 'x' });
  });

  test('dedupes tags and drops blank ones', () => {
    const { value } = validateBlogInput({ tags: ['a', ' a ', '', '  ', 'b'] });
    expect(value.tags).toEqual(['a', 'b']);
  });

  test.each([
    [null, 'Request body must be a JSON object'],
    [[], 'Request body must be a JSON object'],
    [{ title: 42 }, 'title must be a string'],
    [{ content: { html: 'x' } }, 'content must be a string'],
    [{ tags: 'react' }, 'tags must be an array of strings'],
    [{ tags: ['ok', 3] }, 'tags must be an array of strings'],
    [{ title: 'x'.repeat(LIMITS.title + 1) }, `title must be at most ${LIMITS.title} characters`],
    [{ tags: Array.from({ length: LIMITS.tags + 1 }, (_, i) => `t${i}`) }, `at most ${LIMITS.tags} tags are allowed`],
    [{ tags: ['x'.repeat(LIMITS.tag + 1)] }, `each tag must be at most ${LIMITS.tag} characters`],
  ])('rejects %j', (body, message) => {
    expect(validateBlogInput(body).errors).toContain(message);
  });
});
