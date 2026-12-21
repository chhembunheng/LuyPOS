"use client";

import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import "./thermal.css";

export function ThermalPrint({ children }: { children: ReactNode }) {
  const [width, setWidth] = useState("80");
  return <main className="thermal-preview" data-paper={width}>
    <div className="thermal-controls">
      <label className="flex items-center gap-2">Paper width
        <select className="min-h-11 rounded border bg-white px-2" value={width} onChange={event => setWidth(event.target.value)}>
          <option value="58">58 mm</option><option value="80">80 mm</option>
        </select>
      </label>
      <Button type="button" onClick={() => window.print()}>Print</Button>
    </div>
    <article className="thermal-paper">{children}</article>
  </main>;
}

