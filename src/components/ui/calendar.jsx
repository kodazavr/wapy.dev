"use client";
import * as React from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { Chevron, DayPicker } from "@daypicker/react"

import { cn } from "@/lib/utils"
import { buttonVariants } from "@/components/ui/button"

function Calendar({
  className,
  classNames,
  showOutsideDays = true,
  ...props
}) {
  const navButton = cn(
    buttonVariants({ variant: "outline" }),
    "pointer-events-auto h-7 w-7 bg-transparent p-0 opacity-50 hover:opacity-100"
  )

  return (
    <DayPicker
      showOutsideDays={showOutsideDays}
      className={cn("p-3", className)}
      classNames={{
        months: "relative flex flex-col gap-4 sm:flex-row",
        month: "space-y-4",
        month_caption: "flex min-h-7 items-center justify-center px-8",
        caption_label: "text-sm font-medium",
        nav: "pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between",
        button_previous: navButton,
        button_next: navButton,
        month_grid: "w-full border-collapse",
        weekdays: "flex",
        weekday:
          "text-muted-foreground rounded-md w-8 font-normal text-[0.8rem]",
        week: "mt-2 flex w-full",
        day: cn(
          "relative p-0 text-center text-sm focus-within:z-20",
          props.mode === "range"
            ? "first:data-[selected]:rounded-s-md last:data-[selected]:rounded-e-md"
            : "data-[selected]:rounded-md"
        ),
        day_button: cn(
          buttonVariants({ variant: "ghost" }),
          "h-8 w-8 p-0 font-normal"
        ),
        range_start: "rounded-s-md",
        range_end: "rounded-e-md",
        selected: "[&:not(.day-range-middle)>button]:bg-primary [&:not(.day-range-middle)>button]:text-primary-foreground",
        today: "bg-accent text-accent-foreground",
        outside: "text-muted-foreground data-[selected]:bg-accent/50",
        disabled: "text-muted-foreground opacity-50",
        range_middle: "day-range-middle bg-accent text-accent-foreground",
        hidden: "invisible",
        ...classNames,
      }}
      components={{
        Chevron: ({ orientation, className, ...props }) => {
          if (orientation === "left") {
            return <ChevronLeft className={cn("h-4 w-4", className)} aria-hidden />
          }
          if (orientation === "right") {
            return <ChevronRight className={cn("h-4 w-4", className)} aria-hidden />
          }
          return <Chevron orientation={orientation} className={className} {...props} />
        },
      }}
      {...props}
    />
  )
}
Calendar.displayName = "Calendar"

export { Calendar }
