"use client";

import { StatusScreen } from "@/features/errors/status-screen";

export default function WorkspaceError() {
  return <StatusScreen status={500} refresh embedded />;
}
