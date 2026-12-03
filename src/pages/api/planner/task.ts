// Saves from the Tasks and Today screens: Complete task, Undo, Add a note, and Change the due date.
import type { APIRoute } from 'astro';
import { apiGuard, json } from '../../../lib/planner/access';
import { robotConfigured } from '../../../lib/planner/sheets';
import { setTaskStatus, addTaskNote, setTaskDue, StaleRowError, NotWritableError, TASK_STATUSES, type TaskStatus } from '../../../lib/planner/commandCenter';
import { whoIs } from '../../../lib/planner/data';

export const prerender = false;

export const POST: APIRoute = async ({ request, url, cookies }) => {
  const g = await apiGuard(request, url, cookies);
  if (g instanceof Response) return g;
  const { row, task, action, status, note, due } = g.body || {};
  if (typeof row !== 'number' || typeof task !== 'string' || !task) return json(400, { ok: false, error: 'bad-request' });
  if (!robotConfigured()) return json(200, { ok: true, practice: true });
  try {
    if (action === 'status') {
      if (!TASK_STATUSES.includes(status)) return json(400, { ok: false, error: 'bad-status' });
      await setTaskStatus(row, task, status as TaskStatus);
      return json(200, { ok: true, status });
    }
    if (action === 'note') {
      if (typeof note !== 'string' || !note.trim() || note.length > 500) return json(400, { ok: false, error: 'bad-note' });
      const notes = await addTaskNote(row, task, whoIs(g.email ?? undefined), note);
      return json(200, { ok: true, notes });
    }
    if (action === 'due') {
      if (due !== null && typeof due !== 'string') return json(400, { ok: false, error: 'bad-date' });
      const r = await setTaskDue(row, task, whoIs(g.email ?? undefined), due || null);
      return json(200, { ok: true, due: r.due, notes: r.notes });
    }
    return json(400, { ok: false, error: 'bad-action' });
  } catch (e) {
    if (e instanceof StaleRowError) return json(409, { ok: false, error: 'stale' });
    if (e instanceof NotWritableError) return json(422, { ok: false, error: 'not-writable' });
    console.error('planner task save', (e as Error).message);
    return json(502, { ok: false, error: 'sheet' });
  }
};
