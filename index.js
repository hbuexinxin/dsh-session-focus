import { z } from 'zod';

/** Latest-output budget kept for the client hover bubble. */
const EXCERPT_LIMIT = 8000;

const excerptSchema = z.object({
  text: z.string(),
  clipped: z.boolean(),
});

/** Concatenate the text blocks of one assistant message. */
function textOf(message) {
  if (!message || !Array.isArray(message.content)) return '';
  const parts = [];
  for (const block of message.content) {
    if (block && block.type === 'text' && typeof block.text === 'string' && block.text) {
      parts.push(block.text);
    }
  }
  return parts.join('\n').trim();
}

/**
 * Keep the whole answer when it fits the budget. Longer answers keep their
 * tail (the latest conclusion) and start at a line boundary instead of in
 * the middle of a word; the client marks the omission explicitly.
 */
function excerptOf(text) {
  if (text.length <= EXCERPT_LIMIT) return { text, clipped: false };
  let cut = text.slice(-EXCERPT_LIMIT);
  const newline = cut.indexOf('\n');
  if (newline >= 0 && newline < cut.length - 1) cut = cut.slice(newline + 1);
  return { text: cut, clipped: true };
}

/**
 * Host half: project the latest returned assistant output per Session so the
 * client hover bubble can preview it without opening the Session. The
 * registry drives the fold over committed events and checkpoints state.
 */
export const inject = ['sessionProjections'];

export async function apply(ctx) {
  const handle = await ctx.sessionProjections.register({
    key: 'sessionFocus.excerpt',
    stateSchema: excerptSchema,
    stateVersion: 2,
    init: () => ({ text: '', clipped: false }),
    apply: (state, event) => {
      if (!event || event.type !== 'assistant/message') return state;
      const text = textOf(event.data && event.data.message);
      if (!text) return state;
      const next = excerptOf(text);
      return next.text === state.text && next.clipped === state.clipped ? state : next;
    },
    wire: { viewSchema: excerptSchema, view: (state) => state },
  });
  ctx.effect(() => () => { void handle.dispose(); }, 'session-focus: excerpt projection');
}
