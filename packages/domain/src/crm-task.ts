export const TASK_TYPES = ['FOLLOW_UP_CALL', 'EMAIL', 'WHATSAPP_FOLLOW_UP', 'VIEWING_PREPARATION', 'MEETING', 'INTERNAL'] as const;
export type TaskType = (typeof TASK_TYPES)[number];
export const TASK_PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'] as const;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];
export const TASK_STATUSES = ['OPEN', 'IN_PROGRESS', 'DONE', 'CANCELLED'] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export function isTaskOverdue(task: { status: TaskStatus; dueAt: string }, now: Date): boolean {
  return (task.status === 'OPEN' || task.status === 'IN_PROGRESS') && new Date(task.dueAt).getTime() < now.getTime();
}

export const ACTIVITY_TYPES = ['NOTE', 'CALL', 'EMAIL', 'WHATSAPP', 'SMS', 'MEETING', 'STAGE_CHANGE', 'ASSIGNMENT', 'ENQUIRY', 'VIEWING', 'PAYMENT', 'TASK'] as const;
export type ActivityType = (typeof ACTIVITY_TYPES)[number];
