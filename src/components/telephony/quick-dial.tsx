"use client";

/**
 * Discador avulso da página /telefonia: digita um número e liga
 * (sem lead associado). Reaproveita o <Softphone/>.
 */

import * as React from "react";
import { Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Softphone } from "./softphone";

export function QuickDial() {
  const [phone, setPhone] = React.useState("");
  const [open, setOpen] = React.useState(false);

  const cleaned = phone.trim();
  const canDial = cleaned.length >= 8;

  return (
    <div className="flex items-center gap-2">
      <Input
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
        placeholder="+55 11 99999-9999"
        inputMode="tel"
        className="w-48"
        onKeyDown={(e) => {
          if (e.key === "Enter" && canDial) setOpen(true);
        }}
      />
      <Button
        size="sm"
        disabled={!canDial}
        onClick={() => setOpen(true)}
      >
        <Phone /> Ligar
      </Button>
      {open && (
        <Softphone
          phone={cleaned}
          open={open}
          onClose={() => setOpen(false)}
        />
      )}
    </div>
  );
}
