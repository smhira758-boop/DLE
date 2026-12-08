import { FlaskConical, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";

/**
 * The only review badge the platform issues. It states exactly what was
 * reviewed: ownership evidence. It says nothing about revenue or performance.
 */
export function OwnershipReviewedBadge() {
  return (
    <Badge
      tone="brand"
      icon={<ShieldCheck />}
      title="A reviewer checked the ownership evidence submitted for this listing. This does not verify revenue, traffic or future performance."
    >
      Ownership evidence reviewed
    </Badge>
  );
}

export function DemoBadge() {
  return (
    <Badge tone="citrus" icon={<FlaskConical />} title="Fictional record used for local development.">
      DEMO DATA — NOT A REAL LISTING
    </Badge>
  );
}
