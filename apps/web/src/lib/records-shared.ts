/** Garage record statuses (vehicle_incidents.status, ADR 0007). Client-safe. */
export const RECORD_STATUSES = ['done', 'open', 'planned'] as const;
export type RecordStatus = (typeof RECORD_STATUSES)[number];
export const RECORD_STATUS_LABEL: Record<RecordStatus, string> = {
  done: 'Done',
  open: 'Not fixed',
  planned: 'Planned',
};
export const isRecordStatus = (s: string): s is RecordStatus =>
  (RECORD_STATUSES as readonly string[]).includes(s);
export const recordStatus = (s: string): RecordStatus =>
  isRecordStatus(s) ? s : 'planned';
