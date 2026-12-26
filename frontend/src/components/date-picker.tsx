"use client";

import { CalendarIcon } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Message, useMessages } from "@/features/preferences/provider";
import { calendarDateValue, displayDate, parseCalendarDate } from "@/lib/dates";
import { cn } from "@/lib/utils";

export function DatePicker({ label, name, value, defaultValue = "", onChange, required, disabled, className }: {
  label: string;
  name?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  required?: boolean;
  disabled?: boolean;
  className?: string;
}) {
  const t = useMessages();
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState(defaultValue);
  const selected = value ?? current;
  const date = parseCalendarDate(selected);

  function select(next: string) {
    if (value === undefined) setCurrent(next);
    onChange?.(next);
    setOpen(false);
  }

  return <>
    {name && <input type="hidden" name={name} value={selected} disabled={disabled} />}
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" disabled={disabled} aria-label={`${t(label)}: ${date ? displayDate(selected) : t("Select a date")}`}
          className={cn("h-10 min-w-36 justify-start bg-background font-normal", !date && "text-muted-foreground", className)}>
          <CalendarIcon aria-hidden="true" /> {date ? displayDate(selected) : "dd-mm-yyyy"}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto p-0">
        <Calendar mode="single" required={required === true ? true : undefined} selected={date}
          defaultMonth={date} onSelect={(next: Date | undefined) => { if (next || !required) select(next ? calendarDateValue(next) : ""); }} />
        {!required && <div className="border-t p-2"><Button type="button" size="sm" variant="ghost" onClick={() => select("")}>
          <Message text="Clear" />
        </Button></div>}
      </PopoverContent>
    </Popover>
  </>;
}
