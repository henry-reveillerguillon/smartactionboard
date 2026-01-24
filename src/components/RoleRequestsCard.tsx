import { Check, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type RoleRequestRow = {
  id: string;
  user_id: string;
  requested_role: "manager" | "equipe";
  status: string;
  created_at: string;
  updated_at: string;
  display_name: string | null;
  first_name: string | null;
  last_name: string | null;
  store_label: string | null;
};

export function RoleRequestsCard({
  rows,
  isLoading,
  isError,
  busyId,
  onDecide,
}: {
  rows: RoleRequestRow[];
  isLoading: boolean;
  isError: boolean;
  busyId: string | null;
  onDecide: (requestId: string, decision: "approve" | "reject") => Promise<void>;
}) {
  return (
    <Card className="rounded-2xl border-border bg-card p-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-foreground">Demandes manager</h2>
          <p className="mt-1 text-sm text-muted-foreground">Approuver ou refuser les demandes.</p>
        </div>
      </div>

      <div className="mt-4">
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Chargement…</p>
        ) : isError ? (
          <p className="text-sm text-destructive">Erreur de chargement.</p>
        ) : rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">Aucune demande en attente.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Utilisateur</TableHead>
                <TableHead>Magasin</TableHead>
                <TableHead>Demande</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => {
                const name =
                  [r.first_name, r.last_name].filter(Boolean).join(" ") || r.display_name || r.user_id.slice(0, 8);
                const disabled = busyId === r.id;
                return (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium text-foreground">{name}</TableCell>
                    <TableCell className="text-muted-foreground">{r.store_label ?? "—"}</TableCell>
                    <TableCell className="text-muted-foreground">{r.requested_role === "manager" ? "Manager" : "Équipe"}</TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-2">
                        <Button size="sm" onClick={() => void onDecide(r.id, "approve")} disabled={disabled}>
                          <Check className="mr-2 h-4 w-4" />
                          Approuver
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => void onDecide(r.id, "reject")}
                          disabled={disabled}
                        >
                          <X className="mr-2 h-4 w-4" />
                          Refuser
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </div>
    </Card>
  );
}
