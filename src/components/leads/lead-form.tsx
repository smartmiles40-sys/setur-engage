"use client";

import { useActionState } from "react";
import Link from "next/link";
import { saveLead, type LeadFormState } from "@/app/(app)/leads/actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Lead } from "@/lib/database.types";
import type { StageLite, OwnerLite } from "@/lib/leads-types";

type Props = {
  stages: StageLite[];
  owners: OwnerLite[];
  /** Gestor pode escolher o dono. */
  canChooseOwner: boolean;
  /** ID do dono atual (default no select / hidden p/ SDR). */
  currentUserId: string;
  /** Preenchido => modo edição. */
  lead?: Lead | null;
};

export function LeadForm({
  stages,
  owners,
  canChooseOwner,
  currentUserId,
  lead,
}: Props) {
  const [state, formAction, pending] = useActionState<LeadFormState, FormData>(
    saveLead,
    null,
  );

  const editing = Boolean(lead?.id);
  const cancelHref = editing ? `/leads/${lead!.id}` : "/leads";

  const selectCls =
    "h-9 w-full rounded-md border border-input bg-card px-3 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

  return (
    <form action={formAction} className="space-y-5">
      {editing && <input type="hidden" name="id" value={lead!.id} />}

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Nome" htmlFor="name" required className="sm:col-span-2">
          <Input
            id="name"
            name="name"
            defaultValue={lead?.name ?? ""}
            placeholder="Maria Souza"
            required
            autoFocus
          />
        </Field>

        <Field label="Empresa" htmlFor="company">
          <Input
            id="company"
            name="company"
            defaultValue={lead?.company ?? ""}
            placeholder="Acme Ltda"
          />
        </Field>

        <Field label="Telefone" htmlFor="phone">
          <Input
            id="phone"
            name="phone"
            type="tel"
            defaultValue={lead?.phone ?? ""}
            placeholder="(11) 99999-0000"
          />
        </Field>

        <Field label="E-mail" htmlFor="email">
          <Input
            id="email"
            name="email"
            type="email"
            defaultValue={lead?.email ?? ""}
            placeholder="maria@acme.com"
          />
        </Field>

        <Field label="Origem" htmlFor="source">
          <Input
            id="source"
            name="source"
            defaultValue={lead?.source ?? ""}
            placeholder="Landing page, indicação…"
          />
        </Field>

        <Field label="Estágio" htmlFor="stage_id">
          <select
            id="stage_id"
            name="stage_id"
            defaultValue={lead?.stage_id ?? stages[0]?.id ?? ""}
            className={selectCls}
          >
            {stages.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </Field>

        {canChooseOwner ? (
          <Field label="Dono" htmlFor="owner_id">
            <select
              id="owner_id"
              name="owner_id"
              defaultValue={lead?.owner_id ?? currentUserId}
              className={selectCls}
            >
              {owners.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.full_name ?? "Sem nome"}
                </option>
              ))}
            </select>
          </Field>
        ) : null}
      </div>

      {state?.error && (
        <p className="text-sm text-danger" role="alert">
          {state.error}
        </p>
      )}

      <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
        <Link
          href={cancelHref}
          className="inline-flex h-9 items-center rounded-md px-4 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          Cancelar
        </Link>
        <Button type="submit" disabled={pending}>
          {pending
            ? "Salvando…"
            : editing
              ? "Salvar alterações"
              : "Criar lead"}
        </Button>
      </div>
    </form>
  );
}

function Field({
  label,
  htmlFor,
  required,
  className,
  children,
}: {
  label: string;
  htmlFor: string;
  required?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <Label htmlFor={htmlFor}>
        {label}
        {required && <span className="text-danger"> *</span>}
      </Label>
      {children}
    </div>
  );
}
