"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Repeat, Users, ListOrdered, Pencil, Power, Trash2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  toggleCadenceActive,
  deleteCadence,
  type CadenceWithStats,
} from "@/lib/cadences";

export function CadenceCard({
  cadence,
  canManage,
}: {
  cadence: CadenceWithStats;
  canManage: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();

  function onToggle() {
    startTransition(async () => {
      await toggleCadenceActive(cadence.id, !cadence.active);
      router.refresh();
    });
  }

  function onDelete() {
    if (
      !confirm(
        `Excluir a cadência "${cadence.name}"? Isso remove passos e inscrições.`,
      )
    )
      return;
    startTransition(async () => {
      await deleteCadence(cadence.id);
      router.refresh();
    });
  }

  return (
    <Card className="flex flex-col">
      <CardHeader>
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
              <Repeat className="size-4" />
            </span>
            <CardTitle className="leading-tight">{cadence.name}</CardTitle>
          </div>
          <Badge variant={cadence.active ? "success" : "default"}>
            {cadence.active ? "Ativa" : "Inativa"}
          </Badge>
        </div>
        {cadence.description && (
          <p className="line-clamp-2 text-sm text-muted-foreground">
            {cadence.description}
          </p>
        )}
      </CardHeader>

      <CardContent className="mt-auto space-y-4">
        <div className="flex items-center gap-4 text-sm text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <ListOrdered className="size-4" />
            {cadence.steps} {cadence.steps === 1 ? "passo" : "passos"}
          </span>
          <span className="flex items-center gap-1.5">
            <Users className="size-4" />
            {cadence.active_enrollments} ativos
          </span>
        </div>

        {canManage && (
          <div className="flex items-center gap-1">
            <Link
              href={`/cadencias/${cadence.id}`}
              className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
            >
              <Pencil className="size-4" /> Editar
            </Link>
            <Button
              variant="ghost"
              size="sm"
              onClick={onToggle}
              disabled={pending}
              title={cadence.active ? "Desativar" : "Ativar"}
            >
              <Power className="size-4" />
              {cadence.active ? "Desativar" : "Ativar"}
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={onDelete}
              disabled={pending}
              className="ml-auto text-muted-foreground hover:text-danger"
              title="Excluir"
            >
              <Trash2 className="size-4" />
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
