export const LIMITS = {
  title: 200,
  content: 100_000,
  tags: 20,
  tag: 40,
};

export const STATUSES = ['draft', 'published'];

/**
 * Checks a request body for creating or updating a blog.
 * Only title, content and tags are accepted; anything else is ignored.
 * Returns { value, errors }: value holds the cleaned fields that were present.
 */
export function validateBlogInput(body) {
  const errors = [];
  const value = {};

  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    return { value, errors: ['Request body must be a JSON object'] };
  }

  if (body.title !== undefined) {
    if (typeof body.title !== 'string') {
      errors.push('title must be a string');
    } else if (body.title.length > LIMITS.title) {
      errors.push(`title must be at most ${LIMITS.title} characters`);
    } else {
      value.title = body.title.trim();
    }
  }

  if (body.content !== undefined) {
    if (typeof body.content !== 'string') {
      errors.push('content must be a string');
    } else if (body.content.length > LIMITS.content) {
      errors.push(`content must be at most ${LIMITS.content} characters`);
    } else {
      value.content = body.content;
    }
  }

  if (body.tags !== undefined) {
    if (!Array.isArray(body.tags) || !body.tags.every((t) => typeof t === 'string')) {
      errors.push('tags must be an array of strings');
    } else {
      const tags = [...new Set(body.tags.map((t) => t.trim()).filter(Boolean))];
      if (tags.length > LIMITS.tags) {
        errors.push(`at most ${LIMITS.tags} tags are allowed`);
      } else if (tags.some((t) => t.length > LIMITS.tag)) {
        errors.push(`each tag must be at most ${LIMITS.tag} characters`);
      } else {
        value.tags = tags;
      }
    }
  }

  return { value, errors };
}
