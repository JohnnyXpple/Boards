import React, { createContext, useCallback, useContext, useMemo, useState } from "react";

export type BoardStatus = "current" | "draft" | "saved" | "archived" | "deleted";
export type CardKind = "card" | "sticky" | "label";
export type CardTone = "plain" | "accent" | "primary" | "muted";
export type BrushKind =
  | "pen"
  | "highlighter"
  | "calligraphy"
  | "fountain"
  | "quill"
  | "bamboo"
  | "suede"
  | "charcoal";
export type InkColor = "foreground" | "primary" | "destructive" | "chart-2" | "chart-3";

export interface BoardCard {
  id: string;
  kind: CardKind;
  tone: CardTone;
  x: number;
  y: number;
  w: number;
  h: number;
  text: string;
}

export interface BoardEdge {
  id: string;
  from: string;
  to: string;
}

export interface StrokePoint {
  x: number;
  y: number;
}

export interface BoardStroke {
  id: string;
  kind: BrushKind | string;
  color: InkColor;
  width: number;
  points: StrokePoint[];
}

export interface Board {
  id: string;
  name: string;
  status: BoardStatus;
  previousStatus?: BoardStatus;
  deletedAt?: number;
  updated: number;
  cards: BoardCard[];
  edges: BoardEdge[];
  strokes?: BoardStroke[];
}

export interface BrushDef {
  value: BrushKind;
  label: string;
  hint: string;
}

export const BRUSH_KINDS: BrushDef[] = [
  { value: "pen", label: "Pen", hint: "Even, round line" },
  { value: "highlighter", label: "Highlighter", hint: "Wide, see-through marker" },
  { value: "calligraphy", label: "Calligraphy", hint: "Flat nib, thick and thin strokes" },
  { value: "fountain", label: "Fountain nib", hint: "Ink that thins as you move faster" },
  { value: "quill", label: "Quill", hint: "Sharp, high-contrast nib" },
  { value: "bamboo", label: "Bamboo", hint: "Tapered brush with dry edges" },
  { value: "suede", label: "Suede", hint: "Soft, velvety edge" },
  { value: "charcoal", label: "Charcoal", hint: "Grainy, layered strokes" },
];

export const INK_COLORS: InkColor[] = ["foreground", "primary", "destructive", "chart-2", "chart-3"];

export interface BoardStatusDef {
  value: BoardStatus;
  label: string;
  hint: string;
  folder: string;
}

export const BOARD_STATUSES: BoardStatusDef[] = [
  {
    value: "current",
    label: "Current",
    hint: "Boards you are working on right now.",
    folder: "current",
  },
  {
    value: "draft",
    label: "Draft",
    hint: "Rough ideas that are not ready yet.",
    folder: "drafts",
  },
  {
    value: "saved",
    label: "Saved",
    hint: "Finished boards kept for reference.",
    folder: "saved",
  },
  {
    value: "archived",
    label: "Archived",
    hint: "Out of the way, but not gone.",
    folder: "archive",
  },
  {
    value: "deleted",
    label: "Deleted",
    hint: "Recoverable until you delete them forever.",
    folder: ".trash",
  },
];

export const WORKSPACE_SLUG = "studio-notes";

const BASE_TIME = Date.UTC(2026, 11, 1, 18, 0);
const HOUR = 36e5;
const DAY = 24 * HOUR;

export function slugify(input: string): string {
  const s = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return s === "" ? "untitled" : s;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function formatShortDate(ts: number): string {
  const d = new Date(ts);
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  return `${MONTHS[d.getUTCMonth()] ?? ""} ${d.getUTCDate()}, ${hh}:${mm}`;
}

function makeCard(
  id: string,
  kind: CardKind,
  tone: CardTone,
  x: number,
  y: number,
  text: string
): BoardCard {
  const dims =
    kind === "sticky"
      ? { w: 180, h: 160 }
      : kind === "label"
        ? { w: 220, h: 48 }
        : { w: 240, h: 130 };
  return { id, kind, tone, x, y, text, ...dims };
}

const SEED_BOARDS: Board[] = [
  {
    id: "b1",
    name: "Product roadmap",
    status: "current",
    updated: BASE_TIME - 4 * HOUR,
    cards: [
      makeCard("c1", "label", "plain", 60, 30, "Q1 roadmap"),
      makeCard("c2", "card", "plain", 60, 120, "Onboarding flow\nWelcome tour and sample data"),
      makeCard("c3", "card", "plain", 380, 120, "Dashboard\nTotals, recent activity"),
      makeCard("c4", "sticky", "accent", 700, 100, "Ask beta testers what they miss most"),
      makeCard("c5", "card", "plain", 220, 330, "Public launch\nTarget: January"),
    ],
    edges: [
      { id: "e1", from: "c2", to: "c5" },
      { id: "e2", from: "c3", to: "c5" },
    ],
  },
  {
    id: "b2",
    name: "Brainstorm",
    status: "draft",
    updated: BASE_TIME - 2 * DAY,
    cards: [
      makeCard("d1", "sticky", "primary", 80, 80, "Weekly review template"),
      makeCard("d2", "sticky", "accent", 300, 120, "Share boards read-only"),
      makeCard("d3", "sticky", "muted", 520, 80, "Import from markdown"),
    ],
    edges: [],
  },
  {
    id: "b3",
    name: "Site map",
    status: "draft",
    updated: BASE_TIME - 8 * HOUR,
    cards: [
      makeCard("f1", "card", "plain", 80, 60, "Home\nDashboard overview"),
      makeCard("f2", "card", "plain", 380, 60, "Notes\nWriting space"),
    ],
    edges: [{ id: "g1", from: "f1", to: "f2" }],
  },
  {
    id: "b4",
    name: "Brand guidelines",
    status: "saved",
    updated: BASE_TIME - 6 * DAY,
    cards: [
      makeCard("h1", "label", "plain", 60, 40, "Voice and tone"),
      makeCard("h2", "sticky", "primary", 60, 120, "Plain, calm, direct"),
      makeCard("h3", "sticky", "accent", 280, 120, "No jargon"),
    ],
    edges: [],
  },
  {
    id: "b5",
    name: "Reading map",
    status: "saved",
    updated: BASE_TIME - 9 * DAY,
    cards: [makeCard("i1", "card", "plain", 80, 80, "Books to finish\nThree left")],
    edges: [],
  },
  {
    id: "b6",
    name: "Autumn sprint",
    status: "archived",
    updated: BASE_TIME - 30 * DAY,
    cards: [
      makeCard("j1", "card", "plain", 80, 80, "Sprint 12\nShipped"),
      makeCard("j2", "sticky", "muted", 360, 80, "Retro: good pace"),
    ],
    edges: [{ id: "k1e", from: "j1", to: "j2" }],
  },
  {
    id: "b7",
    name: "Abandoned idea",
    status: "deleted",
    previousStatus: "draft",
    deletedAt: BASE_TIME - 2 * DAY,
    updated: BASE_TIME - 12 * DAY,
    cards: [makeCard("l1", "sticky", "accent", 80, 80, "Voice notes app?")],
    edges: [],
  },
];

let idCounter = 100;
function nextId(prefix: string): string {
  idCounter += 1;
  return `${prefix}${idCounter}`;
}

const findStatusMeta = (status: BoardStatus) =>
  BOARD_STATUSES.find((s) => s.value === status) ?? BOARD_STATUSES[0]!;

export function boardFilePath(board: Board): string {
  const folder = findStatusMeta(board.status).folder;
  return board.status === "deleted"
    ? `.trash/boards/${slugify(board.name)}.canvas`
    : `boards/${folder}/${slugify(board.name)}.canvas`;
}

interface WorkspaceContextValue {
  boards: Board[];
  now: number;
  addBoard: (name: string, status?: BoardStatus) => string;
  renameBoard: (boardId: string, name: string) => void;
  duplicateBoard: (boardId: string) => string | null;
  setBoardStatus: (boardId: string, status: BoardStatus) => void;
  purgeBoard: (boardId: string) => void;
  emptyTrash: () => void;
  addCard: (boardId: string, kind: CardKind, x: number, y: number) => string;
  patchCard: (boardId: string, cardId: string, patch: Partial<BoardCard>) => void;
  removeCard: (boardId: string, cardId: string) => void;
  addEdge: (boardId: string, from: string, to: string) => void;
  removeEdge: (boardId: string, edgeId: string) => void;
  setStrokes: (boardId: string, strokes: BoardStroke[]) => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [boards, setBoards] = useState<Board[]>(SEED_BOARDS);
  const [now, setNow] = useState<number>(BASE_TIME);

  const tick = useCallback(() => {
    const t = Math.max(Date.now(), BASE_TIME + 1);
    setNow(t);
    return t;
  }, []);

  const addBoard = useCallback(
    (name: string, status: BoardStatus = "draft") => {
      const updated = tick();
      const board: Board = {
        id: nextId("b"),
        name,
        status,
        cards: [],
        edges: [],
        updated,
      };
      setBoards((prev) => [board, ...prev]);
      return board.id;
    },
    [tick]
  );

  const renameBoard = useCallback(
    (boardId: string, name: string) => {
      const updated = tick();
      setBoards((prev) => prev.map((b) => (b.id === boardId ? { ...b, name, updated } : b)));
    },
    [tick]
  );

  const duplicateBoard = useCallback(
    (boardId: string) => {
      const updated = tick();
      const source = boards.find((b) => b.id === boardId);
      if (source === undefined) return null;
      const copy: Board = {
        ...source,
        id: nextId("b"),
        name: `${source.name} copy`,
        status: "draft",
        previousStatus: undefined,
        deletedAt: undefined,
        updated,
      };
      setBoards((prev) => [copy, ...prev]);
      return copy.id;
    },
    [boards, tick]
  );

  const setBoardStatus = useCallback(
    (boardId: string, status: BoardStatus) => {
      const updated = tick();
      const existing = boards.find((b) => b.id === boardId);
      if (existing === undefined || existing.status === status) return;
      const next: Board = {
        ...existing,
        status,
        updated,
        previousStatus: status === "deleted" ? existing.status : undefined,
        deletedAt: status === "deleted" ? updated : undefined,
      };
      setBoards((prev) => prev.map((b) => (b.id === boardId ? next : b)));
    },
    [boards, tick]
  );

  const purgeBoard = useCallback((boardId: string) => {
    setBoards((prev) => prev.filter((b) => b.id !== boardId));
  }, []);

  const emptyTrash = useCallback(() => {
    setBoards((prev) => prev.filter((b) => b.status !== "deleted"));
  }, []);

  const addCard = useCallback(
    (boardId: string, kind: CardKind, x: number, y: number) => {
      const updated = tick();
      const defaultText = kind === "label" ? "Label" : kind === "sticky" ? "New sticky" : "New card";
      const card = makeCard(
        nextId("c"),
        kind,
        kind === "sticky" ? "accent" : "plain",
        x,
        y,
        defaultText
      );
      setBoards((prev) =>
        prev.map((b) => (b.id === boardId ? { ...b, cards: [...b.cards, card], updated } : b))
      );
      return card.id;
    },
    [tick]
  );

  const patchCard = useCallback(
    (boardId: string, cardId: string, patch: Partial<BoardCard>) => {
      const updated = tick();
      setBoards((prev) =>
        prev.map((b) =>
          b.id === boardId
            ? {
                ...b,
                updated,
                cards: b.cards.map((c) => (c.id === cardId ? { ...c, ...patch } : c)),
              }
            : b
        )
      );
    },
    [tick]
  );

  const removeCard = useCallback(
    (boardId: string, cardId: string) => {
      const updated = tick();
      setBoards((prev) =>
        prev.map((b) =>
          b.id === boardId
            ? {
                ...b,
                updated,
                cards: b.cards.filter((c) => c.id !== cardId),
                edges: b.edges.filter((e) => e.from !== cardId && e.to !== cardId),
              }
            : b
        )
      );
    },
    [tick]
  );

  const addEdge = useCallback(
    (boardId: string, from: string, to: string) => {
      const updated = tick();
      setBoards((prev) =>
        prev.map((b) => {
          if (b.id !== boardId) return b;
          const exists = b.edges.some(
            (e) => (e.from === from && e.to === to) || (e.from === to && e.to === from)
          );
          if (exists) return b;
          return {
            ...b,
            updated,
            edges: [...b.edges, { id: nextId("e"), from, to }],
          };
        })
      );
    },
    [tick]
  );

  const removeEdge = useCallback((boardId: string, edgeId: string) => {
    setBoards((prev) =>
      prev.map((b) =>
        b.id === boardId ? { ...b, edges: b.edges.filter((e) => e.id !== edgeId) } : b
      )
    );
  }, []);

  const setStrokes = useCallback(
    (boardId: string, strokes: BoardStroke[]) => {
      const updated = tick();
      setBoards((prev) =>
        prev.map((b) => (b.id === boardId ? { ...b, strokes, updated } : b))
      );
    },
    [tick]
  );

  const value = useMemo(
    () => ({
      boards,
      now,
      addBoard,
      renameBoard,
      duplicateBoard,
      setBoardStatus,
      purgeBoard,
      emptyTrash,
      addCard,
      patchCard,
      removeCard,
      addEdge,
      removeEdge,
      setStrokes,
    }),
    [
      boards,
      now,
      addBoard,
      renameBoard,
      duplicateBoard,
      setBoardStatus,
      purgeBoard,
      emptyTrash,
      addCard,
      patchCard,
      removeCard,
      addEdge,
      removeEdge,
      setStrokes,
    ]
  );

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (ctx === null) {
    throw new Error("useWorkspace must be used inside WorkspaceProvider");
  }
  return ctx;
}
