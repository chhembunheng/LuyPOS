"use client";

import { ArrowDown, ArrowUp, ChevronRight, GripVertical, LockKeyhole, ChevronDown, Check, Plus, Pencil, Trash2 } from "lucide-react";
import axios from "axios";
import { toast } from "sonner";
import { useRef, useState, type PointerEvent, type FormEvent } from "react";
import { ConfirmActionDialog } from "@/components/confirm-action-dialog";
import { FieldSelect, SelectOption } from "@/components/field-select";
import { RowActions } from "@/components/row-actions";
import { DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useRouter } from "next/navigation";
import { Message, useMessages } from "@/features/preferences/provider";
import { getApiErrorMessage } from "@/lib/api-error";
import { dashboardRoute, workspaces, workspaceForPage, workspaceNodeLabel } from "./access";
import { flattenMenuNodes, flattenMenuOrder, menuIconChanges, moveMenuNode, reorderMenuNode, setMenuNodeIcon, type CapabilityNode, type MenuManagementOptions, type MenuNodeRequest } from "./role-types";
import { menuManagementApi, menuNodeApi } from "./role-routes";
import { menuIcons, MenuNodeIcon } from "./workspace-icon";

const kinds = { MODULE: "Sidebar menu", SUBMODULE: "Submenu", PAGE: "Page", PAGE_ACTION: "Page action" };
const childKinds = { MODULE: "SUBMODULE", SUBMODULE: "PAGE", PAGE: "PAGE_ACTION", PAGE_ACTION: null } as const;
const parentKinds = { MODULE: null, SUBMODULE: "MODULE", PAGE: "SUBMODULE", PAGE_ACTION: "PAGE" } as const;
const addLabels = { MODULE: "Add menu", SUBMODULE: "Add submenu", PAGE: "Add page", PAGE_ACTION: "Add page action" };
type NodeEditor = { kind: CapabilityNode["kind"]; parentId: number | null; node?: CapabilityNode };
type DropTarget = { id: number; position: "before" | "after" };
type DragState = { id: number; parent: string; pointer: number };
type SortControls = {
  busy: boolean;
  canEdit: boolean;
  dragged: number | undefined;
  target: DropTarget | null;
  move: (id: number, direction: -1 | 1) => void;
  start: (event: PointerEvent<HTMLButtonElement>, id: number, parent: string) => void;
  track: (event: PointerEvent<HTMLButtonElement>) => void;
  finish: (event: PointerEvent<HTMLButtonElement>) => void;
  cancel: () => void;
  changeIcon: (id: number, icon: string | null) => void;
  dirty: boolean;
  editNode: (editor: NodeEditor) => void;
  deleteNode: (node: CapabilityNode) => void;
};

function isDashboard(node: CapabilityNode) {
  return node.kind === "PAGE" && workspaceForPage(node)?.href === dashboardRoute;
}

export function MenuManagement({ catalog, options, canEdit }: { catalog: CapabilityNode[]; options: MenuManagementOptions; canEdit: boolean }) {
  const t = useMessages();
  const router = useRouter();
  const [nodes, setNodes] = useState(catalog);
  const [baseline, setBaseline] = useState(catalog);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [editor, setEditor] = useState<NodeEditor | null>(null);
  const [removing, setRemoving] = useState<CapabilityNode | null>(null);
  const [mutationError, setMutationError] = useState("");
  const [dragged, setDragged] = useState<number>();
  const [target, setTarget] = useState<DropTarget | null>(null);
  const drag = useRef<DragState | null>(null);
  const drop = useRef<DropTarget | null>(null);
  const scroll = useRef<HTMLDivElement>(null);

  function cancel() {
    drag.current = null;
    drop.current = null;
    setDragged(undefined);
    setTarget(null);
  }

  function start(event: PointerEvent<HTMLButtonElement>, id: number, parent: string) {
    if (!canEdit || busy || !event.isPrimary || event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { id, parent, pointer: event.pointerId };
    setDragged(id);
  }

  function track(event: PointerEvent<HTMLButtonElement>) {
    const source = drag.current;
    if (!source || source.pointer !== event.pointerId) return;
    const container = scroll.current;
    if (container) {
      const bounds = container.getBoundingClientRect();
      if (event.clientY < bounds.top + 32) container.scrollTop -= 12;
      else if (event.clientY > bounds.bottom - 32) container.scrollTop += 12;
    }
    const row = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>("[data-menu-sort-id]");
    const id = Number(row?.dataset.menuSortId);
    const valid = row && row.dataset.menuSortParent === source.parent && row.dataset.menuSortPinned !== "true" && id !== source.id;
    const rectangle = valid ? row.getBoundingClientRect() : null;
    const next: DropTarget | null = rectangle ? { id, position: event.clientY < rectangle.top + rectangle.height / 2 ? "before" : "after" } : null;
    drop.current = next;
    setTarget(next);
  }

  function finish(event: PointerEvent<HTMLButtonElement>) {
    const source = drag.current;
    if (!source || source.pointer !== event.pointerId) return;
    track(event);
    const destination = drop.current;
    if (destination) setNodes(previous => reorderMenuNode(previous, source.id, destination.id, destination.position));
    cancel();
  }

  async function save() {
    if (!canEdit) return;
    setBusy(true);
    setError("");
    try {
      await axios.put(menuManagementApi, { ids: flattenMenuOrder(nodes), icons: menuIconChanges(nodes, baseline) });
      setBaseline(nodes);
      toast.success(t("Menu changes saved."));
      router.refresh();
    } catch (failure) {
      setError(getApiErrorMessage(failure, t("Unable to save menu order.")));
    } finally { setBusy(false); }
  }

  const dirty = flattenMenuOrder(nodes).join() !== flattenMenuOrder(baseline).join() || menuIconChanges(nodes, baseline).length > 0;

  function editNode(value: NodeEditor) {
    setMutationError("");
    setEditor(value);
  }

  async function refreshCatalog() {
    const { data } = await axios.get<CapabilityNode[]>(menuManagementApi);
    setNodes(data);
    setBaseline(data);
    router.refresh();
  }

  async function saveNode(request: MenuNodeRequest) {
    if (!editor || !canEdit) return;
    setBusy(true);
    setMutationError("");
    try {
      if (editor.node) await axios.put(menuNodeApi(editor.node.id), request);
      else await axios.post(menuNodeApi(), request);
      setEditor(null);
      toast.success(t("Menu item saved."));
      await refreshCatalog().catch(() => window.location.reload());
    } catch (failure) { setMutationError(getApiErrorMessage(failure, t("Unable to save menu item."))); }
    finally { setBusy(false); }
  }

  async function deleteNode() {
    if (!removing || !canEdit) return;
    setBusy(true);
    setMutationError("");
    try {
      await axios.delete(menuNodeApi(removing.id));
      setRemoving(null);
      toast.success(t("Menu item deleted."));
      await refreshCatalog().catch(() => window.location.reload());
    } catch (failure) { setMutationError(getApiErrorMessage(failure, t("Unable to delete menu item."))); }
    finally { setBusy(false); }
  }

  const controls: SortControls = { busy, canEdit, dragged, target, start, track, finish, cancel, dirty,
    move: (id, direction) => setNodes(previous => moveMenuNode(previous, id, direction)),
    changeIcon: (id, icon) => setNodes(previous => setMenuNodeIcon(previous, id, icon)),
    editNode, deleteNode: node => { setMutationError(""); setRemoving(node); } };

  return <section className="flex w-full min-w-0 min-h-[calc(100dvh-7.5rem)] flex-col gap-5 md:h-[calc(100dvh-7.5rem)] md:min-h-[28rem] lg:h-[calc(100dvh-8.5rem)]">
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="space-y-1">
        <h1 className="text-3xl font-semibold">{t("Menu Management")}</h1>
        <p className="text-sm text-muted-foreground">{t("Organize navigation and choose icons for menus, submenus, pages and actions.")}</p>
      </div>
      {canEdit && <div className="flex flex-wrap gap-2">
        <Button variant="outline" disabled={busy || dirty || dragged !== undefined} onClick={() => editNode({ kind: "MODULE", parentId: null })}><Plus aria-hidden /><Message text="Add menu" /></Button>
        <Button variant="outline" disabled={busy || !dirty || dragged !== undefined} onClick={() => { setNodes(baseline); setError(""); }}><Message text="Reset" /></Button>
        <Button disabled={busy || !dirty || dragged !== undefined || nodes.length === 0} onClick={save}><Message text={busy ? "Saving…" : "Save changes"} /></Button>
      </div>}
    </div>
    {dirty && <p className="text-sm text-muted-foreground">{t("Save or reset layout changes before adding, editing or deleting menu items.")}</p>}
    {error && <Alert variant="destructive" role="alert">{error}</Alert>}
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border bg-card">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b px-4 py-3 sm:px-5">
        <h2 className="font-semibold">{t("Menu hierarchy")}</h2>
        {canEdit && <span className="text-xs text-muted-foreground">{t("Drag to reorder · Click icon to change")}</span>}
      </div>
      <div ref={scroll} className="max-h-[68dvh] min-h-64 flex-1 overflow-y-auto overscroll-contain p-3 sm:p-5 md:max-h-none md:min-h-0">
        <MenuItems nodes={nodes} parent="root" controls={controls} />
      </div>
    </div>
    {editor && <MenuNodeDialog key={editor.node?.id ?? editor.kind + editor.parentId} editor={editor} catalog={nodes} options={options} busy={busy} error={mutationError} onClose={() => setEditor(null)} onSave={saveNode} />}
    <ConfirmActionDialog confirmation={removing ? { title: t("Delete {name}?", { name: t(workspaceNodeLabel(removing)) }), description: "This removes the menu item and all its children from navigation. Existing access grants are kept.", label: "Delete", confirm: () => void deleteNode() } : null} busy={busy} error={mutationError} onClose={() => setRemoving(null)} />
  </section>;
}

function MenuItems({ nodes, parent, controls }: { nodes: CapabilityNode[]; parent: string; controls: SortControls }) {
  return <ul className="space-y-1.5">
    {nodes.map((node, index) => <MenuRow key={node.id} node={node} parent={parent} controls={controls}
      canMoveUp={index > 0 && !isDashboard(nodes[index - 1])} canMoveDown={index < nodes.length - 1 && !isDashboard(nodes[index + 1])} />)}
  </ul>;
}

function MenuRow({ node, parent, controls, canMoveUp, canMoveDown }: {
  node: CapabilityNode; parent: string; controls: SortControls; canMoveUp: boolean; canMoveDown: boolean;
}) {
  const t = useMessages();
  const [expanded, setExpanded] = useState(false);
  const label = t(workspaceNodeLabel(node));
  const pinned = isDashboard(node);
  const hasChildren = node.children.length > 0;
  const childKind = childKinds[node.kind];
  const activeTarget = controls.target?.id === node.id ? controls.target.position : undefined;
  const disabled = controls.busy || !controls.canEdit || pinned;

  return <li>
    <div data-menu-sort-id={node.id} data-menu-sort-parent={parent} data-menu-sort-pinned={pinned}
      data-drop={activeTarget} data-dragged={controls.dragged === node.id || undefined}
      className="relative flex min-h-12 items-center gap-1 rounded-lg border bg-card px-1 py-1 transition-colors data-[dragged=true]:opacity-50 data-[drop=before]:before:absolute data-[drop=before]:before:-top-1 data-[drop=before]:before:inset-x-0 data-[drop=before]:before:h-0.5 data-[drop=before]:before:rounded data-[drop=before]:before:bg-primary data-[drop=after]:after:absolute data-[drop=after]:after:-bottom-1 data-[drop=after]:after:inset-x-0 data-[drop=after]:after:h-0.5 data-[drop=after]:after:rounded data-[drop=after]:after:bg-primary">
      <Button type="button" variant="ghost" size="icon" disabled={disabled} className="size-8 shrink-0 touch-none cursor-grab text-muted-foreground active:cursor-grabbing" aria-label={t("Drag to reorder {name}", { name: label })}
        onPointerDown={event => controls.start(event, node.id, parent)} onPointerMove={controls.track} onPointerUp={controls.finish}
        onPointerCancel={controls.cancel} onLostPointerCapture={controls.cancel}>
        {pinned ? <LockKeyhole aria-hidden="true" /> : <GripVertical aria-hidden="true" />}
      </Button>
      {hasChildren ? <Button type="button" variant="ghost" size="icon" className="size-8 shrink-0 text-muted-foreground" disabled={controls.busy}
        aria-expanded={expanded} aria-label={`${label} · ${t("Show children")}`} onClick={() => setExpanded(!expanded)}>
        <ChevronRight aria-hidden="true" className={expanded ? "rotate-90" : ""} />
      </Button> : <span className="hidden size-8 shrink-0 sm:block" />}
      <MenuIconPicker node={node} label={label} disabled={controls.busy || !controls.canEdit || controls.dragged !== undefined} onChange={icon => controls.changeIcon(node.id, icon)} />
      <div className="min-w-0 flex-1 px-1"><p className="break-words text-sm font-medium sm:truncate">{label}</p><p className="text-xs text-muted-foreground">{t(pinned ? "Pinned to top" : kinds[node.kind])}</p></div>
      <Button type="button" variant="ghost" size="icon" className="hidden size-8 sm:inline-flex" disabled={disabled || !canMoveUp || controls.dragged !== undefined} aria-label={`${t("Move up")} ${label}`} onClick={() => controls.move(node.id, -1)}><ArrowUp /></Button>
      <Button type="button" variant="ghost" size="icon" className="hidden size-8 sm:inline-flex" disabled={disabled || !canMoveDown || controls.dragged !== undefined} aria-label={`${t("Move down")} ${label}`} onClick={() => controls.move(node.id, 1)}><ArrowDown /></Button>
      {controls.canEdit && <RowActions name={label} disabled={controls.busy || controls.dragged !== undefined}>
        {childKind && <DropdownMenuItem disabled={controls.dirty} onSelect={() => { setExpanded(true); controls.editNode({ kind: childKind, parentId: node.id }); }}><Plus aria-hidden /><Message text={addLabels[childKind]} /></DropdownMenuItem>}
        <DropdownMenuItem disabled={controls.dirty} onSelect={() => controls.editNode({ kind: node.kind, parentId: parent === "root" ? null : Number(parent), node })}><Pencil aria-hidden /><Message text="Edit" /></DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem className="sm:hidden" disabled={disabled || !canMoveUp} onSelect={() => controls.move(node.id, -1)}><ArrowUp aria-hidden /><Message text="Move up" /></DropdownMenuItem>
        <DropdownMenuItem className="sm:hidden" disabled={disabled || !canMoveDown} onSelect={() => controls.move(node.id, 1)}><ArrowDown aria-hidden /><Message text="Move down" /></DropdownMenuItem>
        <DropdownMenuItem variant="destructive" disabled={controls.dirty} onSelect={() => controls.deleteNode(node)}><Trash2 aria-hidden /><Message text="Delete" /></DropdownMenuItem>
      </RowActions>}
    </div>
    {hasChildren && expanded && <div className="mt-1.5 ml-3 border-l border-dashed pl-2 sm:ml-5 sm:pl-3">
      <MenuItems nodes={node.children} parent={String(node.id)} controls={controls} />
    </div>}
  </li>;
}

function MenuIconPicker({ node, label, disabled, onChange }: { node: CapabilityNode; label: string; disabled: boolean; onChange: (icon: string | null) => void }) {
  const t = useMessages();
  const [open, setOpen] = useState(false);
  return <Popover open={open} onOpenChange={setOpen}>
    <PopoverTrigger asChild>
      <Button type="button" variant="outline" size="sm" aria-label={t("Change icon for {name}", { name: label })} disabled={disabled} className="h-8 shrink-0 gap-1 px-2">
        <MenuNodeIcon node={node} className="size-4" />
        <ChevronDown aria-hidden className="size-3 text-muted-foreground" />
      </Button>
    </PopoverTrigger>
    <PopoverContent align="start" className="w-72 space-y-3 p-3">
      <h3 className="text-sm font-semibold">{t("Choose icon")}</h3>
      <div className="grid grid-cols-6 gap-1">
        {Object.entries(menuIcons).map(([key, Icon]) => <Button key={key} type="button" variant={node.icon === key ? "secondary" : "ghost"} size="icon" title={key} aria-label={key} aria-pressed={node.icon === key} className="size-9" onClick={() => { onChange(key); setOpen(false); }}>
          <Icon aria-hidden className="size-5" />
        </Button>)}
      </div>
      <Button type="button" variant="outline" size="sm" className="w-full" onClick={() => { onChange(null); setOpen(false); }}>{!node.icon && <Check aria-hidden />}<Message text="Use default icon" /></Button>
    </PopoverContent>
  </Popover>;
}

function MenuNodeDialog({ editor, catalog, options, busy, error, onClose, onSave }: {
  editor: NodeEditor; catalog: CapabilityNode[]; options: MenuManagementOptions; busy: boolean; error: string; onClose: () => void; onSave: (request: MenuNodeRequest) => void;
}) {
  const t = useMessages();
  const node = editor.node;
  const [name, setName] = useState(node ? workspaceNodeLabel(node) : "");
  const [parentId, setParentId] = useState(editor.parentId);
  const [route, setRoute] = useState(node?.route ?? "");
  const [permission, setPermission] = useState(node?.kind === "PAGE_ACTION" ? node.permission ?? "" : "");
  const allNodes = flattenMenuNodes(catalog);
  const parents = allNodes.filter(item => item.kind === parentKinds[editor.kind]);
  const linkedRoutes = new Set(allNodes.filter(item => item.id !== node?.id && item.route).map(item => item.route));
  const protectedRoute = node?.route === "/dashboard" || node?.route === "/roles" || node?.route === "/menu-management";
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSave({ name: name.trim(), kind: editor.kind, parentId, route: editor.kind === "PAGE" ? route || null : null, permission: editor.kind === "PAGE_ACTION" ? permission : null });
  }
  return <Dialog open onOpenChange={open => { if (!open && !busy) onClose(); }}>
    <DialogContent aria-describedby={undefined} className="max-w-md">
      <DialogTitle>{node ? t("Edit {name}", { name: t(kinds[editor.kind]) }) : t(addLabels[editor.kind])}</DialogTitle>
      <form className="space-y-4" onSubmit={submit}>
        <label className="grid gap-2 text-sm font-medium"><Message text="Name" /><Input value={name} onChange={event => setName(event.target.value)} required maxLength={100} disabled={busy} /></label>
        {parentKinds[editor.kind] && <label className="grid gap-2 text-sm font-medium"><Message text="Parent menu item" /><FieldSelect aria-label={t("Parent menu item")} value={parentId ?? ""} required disabled={busy} onValueChange={value => setParentId(Number(value) || null)}>
          <SelectOption value="">{t("Select parent")}</SelectOption>
          {parents.map(parent => <SelectOption key={parent.id} value={parent.id}>{t(workspaceNodeLabel(parent))}</SelectOption>)}
        </FieldSelect></label>}
        {editor.kind === "PAGE" && <label className="grid gap-2 text-sm font-medium"><Message text="Linked page" /><FieldSelect aria-label={t("Linked page")} value={route} disabled={busy || protectedRoute} onValueChange={setRoute}>
          <SelectOption value="">{t("Permission group only")}</SelectOption>
          {options.routes.map(path => <SelectOption key={path} value={path} disabled={linkedRoutes.has(path)}>{t(workspaces.find(workspace => workspace.href === path)?.label ?? path)}{linkedRoutes.has(path) ? " · " + t("Already linked") : ""}</SelectOption>)}
        </FieldSelect><span className="text-xs font-normal text-muted-foreground">{t("Choose an existing workspace page or a group for page actions.")}</span></label>}
        {editor.kind === "PAGE_ACTION" && <label className="grid gap-2 text-sm font-medium"><Message text="Permission" /><FieldSelect aria-label={t("Permission")} value={permission} required disabled={busy || node?.permission === "menu.update"} onValueChange={setPermission}>
          <SelectOption value="">{t("Select permission")}</SelectOption>
          {options.permissions.map(code => <SelectOption key={code} value={code}>{code}</SelectOption>)}
        </FieldSelect></label>}
        {error && <Alert variant="destructive" role="alert">{error}</Alert>}
        <div className="flex justify-end gap-2"><Button type="button" variant="outline" disabled={busy} onClick={onClose}><Message text="Cancel" /></Button><Button type="submit" disabled={busy || !name.trim()}><Message text={busy ? "Saving…" : "Save"} /></Button></div>
      </form>
    </DialogContent>
  </Dialog>;
}
