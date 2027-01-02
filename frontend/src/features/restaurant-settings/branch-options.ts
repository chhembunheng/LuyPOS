export type Branch = { id: number; code: string; name: string; address: string | null; isActive: boolean };
export type BranchEmployee = { id: number; username: string; enabled: boolean; displayName?: string | null; displayNameEn?: string | null };
export type BranchAssignments = { employees: BranchEmployee[]; employeeIds: number[] };

export function branchTablePage(branches: Branch[], page: number, pageSize: number, search = "", sortBy = "", descending = false) {
  const term = search.trim().toLowerCase();
  const filtered = branches.filter(branch => [branch.code, branch.name, branch.address ?? ""].some(value => value.toLowerCase().includes(term)));
  if (sortBy === "code" || sortBy === "name" || sortBy === "address" || sortBy === "isActive") {
    filtered.sort((first, second) => {
      const difference = sortBy === "isActive" ? Number(first.isActive) - Number(second.isActive) :
        (first[sortBy] ?? "").localeCompare(second[sortBy] ?? "");
      return descending ? -difference : difference;
    });
  }
  return { items: filtered.slice((page - 1) * pageSize, page * pageSize), page, pageSize, total: filtered.length };
}

export function updateEmployeeSelection(selected: number[], visible: number[], checked: boolean) {
  const ids = new Set(selected);
  for (const id of visible) {
    if (checked) ids.add(id);
    else ids.delete(id);
  }
  return [...ids];
}

export function visibleBranchEmployees(employees: BranchEmployee[], selected: number[], search: string, filter: "all" | "assigned" | "unassigned") {
  const term = search.trim().toLowerCase();
  return employees.filter(person => [person.username, person.displayName ?? "", person.displayNameEn ?? ""].some(name => name.toLowerCase().includes(term)) &&
    (filter === "all" || selected.includes(person.id) === (filter === "assigned")));
}
