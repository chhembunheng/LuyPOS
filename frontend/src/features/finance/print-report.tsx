"use client";

import { Button } from "@/components/ui/button";
import { Message } from "@/features/preferences/provider";
import "./print-report.css";

export function PrintReport() {
  return <Button type="button" className="report-print-control" onClick={() => window.print()}>
    <Message text="Print or save PDF" />
  </Button>;
}

