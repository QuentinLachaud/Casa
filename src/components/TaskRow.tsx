import {
  Archive,
  CalendarDays,
  CheckCircle2,
  Circle,
  Ellipsis,
  Pencil,
  Repeat,
  RotateCcw
} from 'lucide-react';
import type { PlannerTask, TaskState } from '../../shared/planner';
import type { Person } from '../types';
import { PersonIdentity } from './PersonIdentity';
import { pounds } from './PlannerMoney';

export function TaskRow({
  task,
  today,
  person,
  group,
  disabled,
  selected,
  onEdit,
  onState
}: {
  task: PlannerTask;
  today: string;
  person?: Person;
  group?: string;
  disabled: boolean;
  selected: boolean;
  onEdit: () => void;
  onState: (action: TaskState['action']) => void;
}) {
  const done = task.status === 'done';
  const future = task.repeatRule !== 'none' && task.dueDate !== null && task.dueDate > today;
  const overdue = !done && !task.archived && task.dueDate !== null && task.dueDate < today;
  const date = task.dueDate
    ? new Intl.DateTimeFormat('en-GB', {
        day: 'numeric',
        month: 'short',
        year: task.dueDate.slice(0, 4) !== today.slice(0, 4) ? 'numeric' : undefined,
        timeZone: 'UTC'
      }).format(new Date(task.dueDate + 'T00:00:00Z'))
    : null;
  return (
    <div className={'task-row' + (selected ? ' planner-selected' : '')}>
      <button
        className={'task-check pressable' + (done ? ' semantic-success' : '')}
        type="button"
        aria-label={(task.archived ? 'Restore ' : done ? 'Reopen ' : 'Complete ') + task.title}
        title={future && !done ? 'Next occurrence is not due yet' : undefined}
        disabled={disabled || (!task.archived && !done && future)}
        onClick={() => onState(task.archived ? 'restore' : done ? 'reopen' : 'complete')}
      >
        {task.archived ? (
          <RotateCcw size={21} aria-hidden="true" />
        ) : done ? (
          <CheckCircle2 size={24} aria-hidden="true" />
        ) : (
          <Circle size={24} aria-hidden="true" />
        )}
      </button>
      <button
        type="button"
        className="task-copy pressable"
        disabled={disabled || task.archived}
        aria-label={'Edit ' + task.title}
        onClick={onEdit}
      >
        <strong className={done ? 'planner-done' : undefined}>{task.title}</strong>
        <span className="task-meta">
          {task.quantity ? <span>{task.quantity}</span> : null}
          {date ? (
            <span className={overdue ? 'semantic-danger' : ''}>
              <CalendarDays size={13} aria-hidden="true" />
              {overdue ? 'Overdue · ' : task.dueDate === today ? 'Today · ' : ''}
              {date}
            </span>
          ) : null}
          {task.repeatRule !== 'none' ? (
            <span>
              <Repeat size={13} aria-hidden="true" />
              {task.repeatRule}
            </span>
          ) : null}
          {group ? <span>{group}</span> : null}
          {task.costPence !== null ? <span>{pounds(task.costPence)}</span> : null}
          {task.archived ? <span>Archived</span> : done ? <span>Completed</span> : null}
        </span>
        {task.notes ? <span className="task-note">{task.notes}</span> : null}
        {task.repeatRule !== 'none' && task.lastCompletedAt ? (
          <span className="task-meta">Last completed {task.lastCompletedAt.slice(0, 10)}</span>
        ) : null}
      </button>
      {person ? <PersonIdentity person={person} /> : <span className="task-assignee">Anyone</span>}
      {!task.archived ? (
        <details className="task-menu">
          <summary aria-label={'More actions for ' + task.title} title="More actions">
            <Ellipsis size={21} aria-hidden="true" />
          </summary>
          <div className="task-menu-actions">
            <button
              type="button"
              disabled={disabled}
              onClick={(event) => {
                event.currentTarget.closest('details')?.removeAttribute('open');
                onEdit();
              }}
            >
              <Pencil size={15} aria-hidden="true" />
              Edit
            </button>
            {task.previousDueDate ? (
              <button
                type="button"
                disabled={disabled}
                onClick={(event) => {
                  event.currentTarget.closest('details')?.removeAttribute('open');
                  onState('reopen');
                }}
              >
                <RotateCcw size={15} aria-hidden="true" />
                Undo last completion
              </button>
            ) : null}
            <button
              type="button"
              disabled={disabled}
              onClick={(event) => {
                event.currentTarget.closest('details')?.removeAttribute('open');
                onState('archive');
              }}
            >
              <Archive size={15} aria-hidden="true" />
              Archive
            </button>
          </div>
        </details>
      ) : null}
    </div>
  );
}
