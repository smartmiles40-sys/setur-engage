"use client";

import { useState, useRef, useEffect } from "react";
import { ChevronDown, LogOut } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { logout } from "@/app/login/actions";
import type { Profile } from "@/lib/database.types";

export function UserMenu({ profile }: { profile: Profile }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 rounded-lg p-1.5 pr-2 text-sm transition-colors hover:bg-accent"
      >
        <Avatar name={profile.full_name} src={profile.avatar_url} />
        <span className="hidden text-left sm:block">
          <span className="block font-medium leading-tight">
            {profile.full_name}
          </span>
          <span className="block text-xs leading-tight text-muted-foreground">
            {profile.role === "gestor" ? "Gestor" : "SDR"}
          </span>
        </span>
        <ChevronDown className="size-4 text-muted-foreground" />
      </button>

      {open && (
        <div className="absolute right-0 top-full z-50 mt-1 w-48 overflow-hidden rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-lg">
          <div className="px-3 py-2 text-xs text-muted-foreground">
            {profile.email}
          </div>
          <form action={logout}>
            <button
              type="submit"
              className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-danger transition-colors hover:bg-accent"
            >
              <LogOut className="size-4" />
              Sair
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
