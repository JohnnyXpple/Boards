import { useState } from "react";
import {
  Archive,
  Copy,
  Ellipsis,
  PencilLine,
  Plus,
  RotateCcw,
  Save,
  StickyNote,
  Trash2,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { PurgeDialog } from "@/components/PurgeDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/ui/page-header";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  BOARD_STATUSES,
  boardFilePath,
  formatShortDate,
  useWorkspace,
  type Board,
  type BoardStatus,
} from "@/lib/workspace";

const STATUS_ICONS: Record<BoardStatus, typeof Zap> = {
  current: Zap,
  draft: PencilLine,
  saved: Save,
  archived: Archive,
  deleted: Trash2,
};

export function BoardsPage({ onNavigate }: { onNavigate: (to: string) => void }) {
  const { boards, addBoard, duplicateBoard, setBoardStatus, purgeBoard, emptyTrash } =
    useWorkspace();
  const [tab, setTab] = useState<BoardStatus>("current");
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [purging, setPurging] = useState<Board | null>(null);
  const [purgeAllOpen, setPurgeAllOpen] = useState(false);

  const activeMeta = BOARD_STATUSES.find((s) => s.value === tab) ?? BOARD_STATUSES[0]!;
  const filtered = boards
    .filter((b) => b.status === tab)
    .sort((a, b) => b.updated - a.updated);
  const countFor = (status: BoardStatus) => boards.filter((b) => b.status === status).length;
  const deletedCount = countFor("deleted");

  const moveBoard = (board: Board, status: BoardStatus) => {
    setBoardStatus(board.id, status);
    toast(
      status === "deleted"
        ? `${board.name} moved to Deleted. You can restore it there.`
        : `${board.name} moved to ${BOARD_STATUSES.find((s) => s.value === status)?.label ?? status}`
    );
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Boards"
        description="Free-form canvases, sorted by where they are in their life."
      >
        <Button onClick={() => setCreateOpen(true)}>
          <Plus /> New board
        </Button>
      </PageHeader>

      <Tabs
        className="overflow-x-auto"
        value={tab}
        onValueChange={(val) => setTab(val as BoardStatus)}
      >
        <TabsList className="w-max">
          {BOARD_STATUSES.map((s) => {
            const Icon = STATUS_ICONS[s.value];
            return (
              <TabsTrigger key={s.value} value={s.value}>
                <Icon /> {s.label} boards{" "}
                <span className="text-xs text-muted-foreground">{countFor(s.value)}</span>
              </TabsTrigger>
            );
          })}
        </TabsList>
      </Tabs>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">{activeMeta.hint}</p>
        {tab === "deleted" && deletedCount > 0 ? (
          <Button variant="outline" size="sm" onClick={() => setPurgeAllOpen(true)}>
            <Trash2 className="text-destructive" /> Delete all forever
          </Button>
        ) : null}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title={`No ${activeMeta.label.toLowerCase()} boards`}
          description={
            tab === "deleted"
              ? "Nothing is waiting to be deleted for good."
              : "Move a board here from its menu, or start a new one."
          }
        >
          {tab === "deleted" ? undefined : (
            <Button onClick={() => setCreateOpen(true)}>
              <Plus /> New board
            </Button>
          )}
        </EmptyState>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((board) => (
            <Card key={board.id} className="h-full">
              <CardHeader>
                <CardTitle className="truncate">{board.name}</CardTitle>
                <CardDescription className="truncate font-mono text-xs">
                  {boardFilePath(board)}
                </CardDescription>
                <div className="col-start-2 row-span-2 row-start-1 self-start justify-self-end">
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      render={
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Actions for ${board.name}`}
                        />
                      }
                    >
                      <Ellipsis />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      {board.status === "deleted" ? (
                        <>
                          <DropdownMenuItem
                            onClick={() => {
                              setBoardStatus(board.id, board.previousStatus ?? "draft");
                              toast(`${board.name} restored`);
                            }}
                          >
                            <RotateCcw /> Restore
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            variant="destructive"
                            onClick={() => setPurging(board)}
                          >
                            <Trash2 /> Delete forever…
                          </DropdownMenuItem>
                        </>
                      ) : (
                        <>
                          {BOARD_STATUSES.filter(
                            (s) => s.value !== "deleted" && s.value !== board.status
                          ).map((s) => {
                            const Icon = STATUS_ICONS[s.value];
                            return (
                              <DropdownMenuItem
                                key={s.value}
                                onClick={() => moveBoard(board, s.value)}
                              >
                                <Icon /> Move to {s.label}
                              </DropdownMenuItem>
                            );
                          })}
                          <DropdownMenuItem
                            onClick={() => {
                              if (duplicateBoard(board.id) !== null) {
                                setTab("draft");
                                toast("Copy added to Draft boards");
                              }
                            }}
                          >
                            <Copy /> Duplicate
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            variant="destructive"
                            onClick={() => moveBoard(board, "deleted")}
                          >
                            <Trash2 /> Delete
                          </DropdownMenuItem>
                        </>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </CardHeader>

              <CardContent className="space-y-3">
                <a
                  href={`/boards/${board.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(`/boards/${board.id}`);
                  }}
                  aria-label={`Open ${board.name}`}
                  className="relative block h-24 overflow-hidden rounded-md border bg-muted/40 transition-colors hover:border-ring/50"
                >
                  {board.cards.slice(0, 8).map((card) => (
                    <span
                      key={card.id}
                      className="absolute rounded-sm border bg-card"
                      style={{
                        left: `${Math.min(88, card.x / 9)}%`,
                        top: `${Math.min(80, card.y / 6)}%`,
                        width: `${card.w / 10}%`,
                        height: `${Math.max(8, card.h / 10)}px`,
                      }}
                    />
                  ))}
                </a>

                <p className="flex items-center justify-between text-xs text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <StickyNote className="size-3" /> {board.cards.length} cards ·{" "}
                    {board.edges.length} links
                  </span>
                  {board.status === "deleted" && board.deletedAt !== undefined ? (
                    <Badge variant="outline">Deleted {formatShortDate(board.deletedAt)}</Badge>
                  ) : (
                    <span>{formatShortDate(board.updated)}</span>
                  )}
                </p>

                {board.status === "deleted" ? (
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setBoardStatus(board.id, board.previousStatus ?? "draft");
                        toast(`${board.name} restored`);
                      }}
                    >
                      <RotateCcw /> Restore
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => setPurging(board)}>
                      <Trash2 className="text-destructive" /> Delete forever
                    </Button>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="bg-background">
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              const trimmed = newName.trim();
              if (trimmed === "") return;
              const id = addBoard(trimmed);
              setCreateOpen(false);
              setNewName("");
              onNavigate(`/boards/${id}`);
            }}
          >
            <DialogHeader>
              <DialogTitle>New board</DialogTitle>
              <DialogDescription>
                New boards start as drafts. Move them to Current when they are ready.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-1.5">
              <Label htmlFor="board-name">Name</Label>
              <Input
                id="board-name"
                autoFocus
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Sprint planning"
              />
            </div>
            <DialogFooter>
              <Button type="submit" disabled={newName.trim() === ""}>
                Create board
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <PurgeDialog
        key={purging?.id ?? "none"}
        open={purging !== null}
        onOpenChange={(open) => {
          if (!open) setPurging(null);
        }}
        subject={purging?.name ?? "This board"}
        phrase={purging?.name ?? ""}
        onConfirm={() => {
          if (purging !== null) {
            purgeBoard(purging.id);
            toast(`${purging.name} deleted forever`);
          }
        }}
      />

      <PurgeDialog
        open={purgeAllOpen}
        onOpenChange={setPurgeAllOpen}
        subject={`All ${deletedCount} deleted boards`}
        phrase="delete all"
        onConfirm={() => {
          emptyTrash();
          toast("Deleted boards removed for good");
        }}
      />
    </div>
  );
}
