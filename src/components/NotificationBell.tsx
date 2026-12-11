"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck } from "lucide-react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import type { NotificationItem } from "@/lib/types";

export default function NotificationBell({ userId }: { userId: string | null }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!userId || !isSupabaseConfigured()) {
      setItems([]);
      return;
    }

    let active = true;
    const loadNotifications = async () => {
      setLoading(true);
      const { data, error } = await createClient()
        .from("notifications")
        .select("id, title, message, category, link_url, is_read, created_at")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(15);

      if (!active) return;
      if (!error && data) {
        setItems(
          data.map((row) => ({
            id: row.id,
            title: row.title,
            message: row.message,
            category: (row.category || "system") as NotificationItem["category"],
            linkUrl: row.link_url,
            isRead: Boolean(row.is_read),
            createdAt: row.created_at,
          })),
        );
      }
      setLoading(false);
    };

    void loadNotifications();
    return () => {
      active = false;
    };
  }, [userId]);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  if (!userId) return null;

  const unreadCount = items.filter((item) => !item.isRead).length;

  const markAllRead = async () => {
    setItems((prev) => prev.map((item) => ({ ...item, isRead: true })));
    await createClient().rpc("mark_notifications_read", { p_notification_id: null });
  };

  const markOneRead = async (id: string) => {
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, isRead: true } : item)));
    await createClient().rpc("mark_notifications_read", { p_notification_id: id });
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Notifications"
        aria-expanded={open}
        className="relative rounded-xl border border-white/10 bg-white/5 p-2 text-slate-200 transition hover:bg-white/10"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-400 px-1 text-[10px] font-bold text-slate-950">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-white/15 bg-[#0b0f1c] p-3 shadow-2xl z-50">
          <div className="flex items-center justify-between border-b border-white/10 pb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Notifications ({unreadCount} unread)
            </span>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => void markAllRead()}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-300 hover:text-amber-200"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Mark all read
              </button>
            )}
          </div>

          <div className="mt-2 max-h-72 space-y-2 overflow-y-auto">
            {loading ? (
              <p className="py-4 text-center text-xs text-slate-400">Loading notifications…</p>
            ) : items.length === 0 ? (
              <p className="py-4 text-center text-xs text-slate-400">No notifications yet.</p>
            ) : (
              items.map((item) => (
                <div
                  key={item.id}
                  onClick={() => {
                    if (!item.isRead) void markOneRead(item.id);
                  }}
                  className={`rounded-xl border p-2.5 text-xs transition ${
                    item.isRead
                      ? "border-white/5 bg-white/[0.02] text-slate-400"
                      : "border-amber-400/20 bg-amber-500/5 text-slate-200"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold text-white">{item.title}</p>
                    <span className="shrink-0 text-[10px] text-slate-500">
                      {new Date(item.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="mt-1 leading-relaxed">{item.message}</p>
                  {item.linkUrl && (
                    <Link
                      href={item.linkUrl}
                      onClick={() => setOpen(false)}
                      className="mt-1.5 inline-block text-[11px] font-medium text-amber-300 hover:underline"
                    >
                      Open →
                    </Link>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
