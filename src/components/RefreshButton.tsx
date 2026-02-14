import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

interface RefreshButtonProps {
  onClick: () => void;
  loading?: boolean;
  label?: string;
}

export function RefreshButton({ onClick, loading = false, label }: RefreshButtonProps) {
  return (
    <Button size="sm" variant="ghost" onClick={onClick} disabled={loading}>
      <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
      {label && <span className="ml-1.5">{label}</span>}
    </Button>
  );
}
