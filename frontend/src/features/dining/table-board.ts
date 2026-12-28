import type { DiningTable, TableState } from "./types";

export function summarizeTables(tables: DiningTable[]) {
  const counts: Record<TableState, number> = {
    AVAILABLE: 0, OCCUPIED: 0, BILL_REQUESTED: 0, CLEANING: 0, OUT_OF_SERVICE: 0,
  };
  for (const table of tables)
    counts[table.isActive ? table.state : "OUT_OF_SERVICE"]++;
  return counts;
}

export function groupTablesByArea(tables: DiningTable[]) {
  const groups = new Map<number, { id: number; name: string; tables: DiningTable[] }>();
  for (const table of tables) {
    const group = groups.get(table.diningAreaId);
    if (group) group.tables.push(table);
    else groups.set(table.diningAreaId, { id: table.diningAreaId, name: table.areaName, tables: [table] });
  }
  return [...groups.values()];
}
