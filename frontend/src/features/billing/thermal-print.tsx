"use client";

import { Message } from "@/features/preferences/provider";
import { FieldSelect, SelectOption } from "@/components/field-select";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import "./thermal.css";

export function ThermalPrint({ children, defaultWidth = 80 }: { children: ReactNode; defaultWidth?: number }) {
  const [width, setWidth] = useState(String(defaultWidth));
  return <main className="thermal-preview" data-paper={width}>
    <div className="thermal-controls">
      <label className="flex items-center gap-2"><Message text="Paper width" />
        <FieldSelect value={width} onValueChange={selectedValue => setWidth(selectedValue)}>
          <SelectOption value="58">58 mm</SelectOption><SelectOption value="80">80 mm</SelectOption>
        </FieldSelect>
      </label>
      <Button type="button" onClick={() => window.print()}><Message text="Print" /></Button>
    </div>
    <article className="thermal-paper">{children}</article>
  </main>;
}

