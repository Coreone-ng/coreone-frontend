"use client";
import { Icon } from "@/features/dashboard/components";
import d from "@/features/dashboard/Dashboard.module.css";
import { createContext, useContext, useState, type ReactNode } from "react";
import {
  changeRecord,
  createRecords,
  type Row,
  type Collection,
  type Records,
} from "./model";
import { todayInLagos } from "@/features/workspace/model";

type Preview = {
  data: Records;
  cards: number[];
  setCards: (cards: number[]) => void;
  save: (key: Collection, row: Row, action: string, note?: string) => void;
  dark: boolean;
  setDark: (value: boolean) => void;
  read: boolean;
  markRead: () => void;
  collapsed: boolean;
  toggle: () => void;
};
const context = createContext<Preview | null>(null);
export function usePreview() {
  const preview = useContext(context);
  if (!preview) throw Error("Admin preview is required");
  return preview;
}
// This provider is intentionally independent of the business session and its API.
export function AdminPreview({
  children,
  live = false,
}: {
  children: ReactNode;
  live?: boolean;
}) {
  const [data, setData] = useState<Records>(() =>
    live
      ? {
          businesses: [],
          payments: [],
          policies: [],
          devices: [],
          audit: [],
          administration: [],
          subscriptions: [],
          regions: [],
          compliance: [],
        }
      : createRecords(),
  );
  const [cards, setCards] = useState([-1, -1, -1]);
  const [dark, setDark] = useState(false);
  const [read, markRead] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  function save(key: Collection, row: Row, action: string, note = "") {
    if (live) throw Error("Preview changes are disabled.");
    const today = todayInLagos();
    setData((current) => changeRecord(current, key, row, action, note, today));
  }
  return (
    <context.Provider
      value={{
        data,
        cards,
        setCards,
        save,
        dark,
        setDark,
        read,
        markRead: () => markRead(true),
        collapsed,
        toggle: () => setCollapsed(!collapsed),
      }}
    >
      {children}
    </context.Provider>
  );
}

export function Glyph({ name }: { name: string }) {
  return /^[A-Z]/.test(name) ? (
    <img className={d.icon} src={`/assets/admin/${name}.svg`} alt="" />
  ) : (
    <Icon name={name} />
  );
}
