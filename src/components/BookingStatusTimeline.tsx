"use client";

import { CheckCircle2, Circle, Clock, XCircle } from "lucide-react";
import type { BookingStatus } from "@/lib/types";
import { getTimelineStepIndex, TIMELINE_STEPS } from "@/lib/booking-timeline";

export default function BookingStatusTimeline({ status }: { status: BookingStatus }) {
  const activeIndex = getTimelineStepIndex(status);

  if (activeIndex === -1) {
    return (
      <div className="inline-flex items-center gap-2 rounded-xl border border-rose-400/25 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-200">
        <XCircle className="h-3.5 w-3.5" />
        <span>Booking {status}</span>
      </div>
    );
  }

  return (
    <div className="w-full overflow-x-auto py-1" aria-label={`Booking progress: ${status}`}>
      <ol className="flex min-w-[540px] items-center justify-between gap-2">
        {TIMELINE_STEPS.map((step, index) => {
          const isCompleted = index < activeIndex || (index === 5 && activeIndex === 5);
          const isCurrent = index === activeIndex && activeIndex !== 5;
          return (
            <li key={step} className="flex flex-1 items-center gap-1.5 last:flex-none">
              <div className="flex items-center gap-1.5">
                {isCompleted ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                ) : isCurrent ? (
                  <Clock className="h-4 w-4 shrink-0 text-amber-300" />
                ) : (
                  <Circle className="h-4 w-4 shrink-0 text-slate-600" />
                )}
                <span
                  className={`whitespace-nowrap text-[11px] font-medium ${
                    isCompleted
                      ? "text-emerald-200"
                      : isCurrent
                        ? "text-amber-200"
                        : "text-slate-500"
                  }`}
                >
                  {step}
                </span>
              </div>
              {index < TIMELINE_STEPS.length - 1 && (
                <div
                  className={`h-px flex-1 ${
                    index < activeIndex ? "bg-emerald-500/50" : "bg-white/10"
                  }`}
                />
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
