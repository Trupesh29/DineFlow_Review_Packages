import type { TableOperationalStatusDto } from '@dineflow/contracts';
import type { SemanticTone } from '@dineflow/ui';

// R04-H STATUS-01: one table-status semantic mapping for Owner and Waiter. The text label is always
// rendered, so colour is never the only cue.
const TONE_BY_STATUS: Record<TableOperationalStatusDto, SemanticTone> = {
  AVAILABLE: 'success',
  OCCUPIED: 'warning',
  CLEANING: 'info',
  DISABLED: 'neutral',
};

export function tableStatusPresentation(table: {
  active: boolean;
  operationalStatus: TableOperationalStatusDto;
}): { tone: SemanticTone; label: TableOperationalStatusDto } {
  const status: TableOperationalStatusDto = table.active ? table.operationalStatus : 'DISABLED';
  return { tone: TONE_BY_STATUS[status], label: status };
}
