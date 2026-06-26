import { UserMenu } from "./user-menu";
import { Logo } from "./logo";
import type { Profile } from "@/lib/database.types";

export function Header({ profile }: { profile: Profile }) {
  return (
    <header className="flex h-16 shrink-0 items-center justify-between border-b border-border bg-card px-4 md:px-6">
      <div className="md:hidden">
        <Logo dark compact />
      </div>
      <div className="hidden md:block" />
      <UserMenu profile={profile} />
    </header>
  );
}
