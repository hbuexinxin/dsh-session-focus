import { z } from 'zod';

/** Latest-output budget kept for the client hover bubble. */
const EXCERPT_LIMIT = 8000;

const excerptSchema = z.object({
  text: z.string(),
  clipped: z.boolean(),
});

/** Durable background-job lifecycle facts for one Session. */
const activitySchema = z.object({
  activeJobs: z.array(z.string()),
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

  // Background jobs register and settle through log-only events on their
  // owning Session. Folding those events gives the panel a cheap per-Session
  // "still running" fact that survives reloads without opening job streams.
  const activityHandle = await ctx.sessionProjections.register({
    key: 'sessionFocus.activity',
    stateSchema: activitySchema,
    stateVersion: 1,
    init: () => ({ activeJobs: [] }),
    apply: (state, event) => {
      if (!event) return state;
      const jobId = event.data && event.data.jobId;
      if (event.type === 'job/registered') {
        if (typeof jobId !== 'string' || jobId === '' || state.activeJobs.includes(jobId)) return state;
        return { activeJobs: [...state.activeJobs, jobId] };
      }
      if (event.type === 'job/settled') {
        if (typeof jobId !== 'string' || !state.activeJobs.includes(jobId)) return state;
        return { activeJobs: state.activeJobs.filter((id) => id !== jobId) };
      }
      return state;
    },
    wire: { viewSchema: activitySchema, view: (state) => state },
  });
  ctx.effect(() => () => { void activityHandle.dispose(); }, 'session-focus: activity projection');
}
