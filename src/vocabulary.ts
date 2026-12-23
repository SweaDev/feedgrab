/** Every item content kind, in the order kinds are listed in (and ties are broken by). */
export const CONTENT_KINDS = ['post', 'image', 'video', 'audio', 'pdf'] as const;

/** Every attribute a field rule can locate, in report order. */
export const FIELD_NAMES = [
  'title',
  'text',
  'html',
  'author',
  'publishedAt',
  'image',
  'mediaUrl',
  'embedUrl',
  'poster',
  'duration',
] as const;
