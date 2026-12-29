"use client";

import { useState } from "react";
import Image from "next/image";
import { UserRound } from "lucide-react";
import { cn } from "@/lib/utils";

export function AccountAvatar({ username, src, className }: { username: string; src?: string; className?: string }) {
  const [failed, setFailed] = useState<string>();
  const initial = Array.from(username.trim())[0]?.toLocaleUpperCase();
  return <span aria-hidden="true" className={cn("relative grid shrink-0 place-items-center overflow-hidden rounded-md bg-accent font-semibold text-accent-foreground", className)}>
    {src && src !== failed ? <Image src={src} alt="" fill unoptimized className="object-cover" onError={() => setFailed(src)} /> : initial || <UserRound />}
  </span>;
}
