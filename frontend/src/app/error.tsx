"use client";

import { StatusScreen } from "@/features/errors/status-screen";

export default function AppError() {
  return <StatusScreen status={500} refresh />;
}
