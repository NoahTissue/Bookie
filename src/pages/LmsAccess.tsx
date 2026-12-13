import { lmsAccessItem } from '../core/storage';
import { openPage } from './components';

export function LmsAccess({ allowed }: { allowed: boolean }) {
  return (
    <section class="card shrink-0 gap-2 p-3" aria-label="School website access">
      <h2 class="text-sm">School website access</h2>
      <p class="text-xs text-bk-muted">Bookie uses your existing school login to read courses, deadlines, grades and assignment scores on supported sites. Bookie keeps these details in this browser to show tasks, grades and what-if estimates.</p>
      <p class="text-xs text-bk-muted">{allowed ? 'School website access is enabled on this device.' : 'After allowing access, reload any open school tabs.'} Bookie has no servers, analytics or tracking.</p>
      <div class="flex flex-wrap gap-2">
        <button type="button" class="btn" data-size="sm" onClick={() => void lmsAccessItem.setValue(!allowed)}>{allowed ? 'Turn off LMS access' : 'Allow LMS access'}</button>
        <button type="button" class="btn" data-size="sm" data-variant="outline" onClick={() => openPage('planner', 'sample')}>Try sample planner</button>
      </div>
    </section>
  );
}
