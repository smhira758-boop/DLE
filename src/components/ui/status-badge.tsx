import { Badge, type Tone } from "@/components/ui/badge";
import {
  APPLICATION_STATUS_LABELS,
  LEASE_STATUS_LABELS,
  PROJECT_STATUS_LABELS,
  REPORT_STATUS_LABELS,
} from "@/lib/labels";
import type { ApplicationStatus, LeaseStatus, ProjectStatus, ReportStatus, ReviewStatus } from "@/types/domain";

const projectTones: Record<ProjectStatus, Tone> = {
  draft: "neutral",
  pending_review: "cream",
  changes_requested: "citrus",
  published: "success",
  rejected: "danger",
  paused: "outline",
  archived: "outline",
};

const applicationTones: Record<ApplicationStatus, Tone> = {
  pending: "cream",
  accepted: "success",
  declined: "neutral",
  withdrawn: "outline",
};

const leaseTones: Record<LeaseStatus, Tone> = {
  coordinating: "cream",
  handover: "sea",
  active: "success",
  completed: "brand",
  terminated: "neutral",
  cancelled: "outline",
};

const reportTones: Record<ReportStatus, Tone> = {
  open: "citrus",
  reviewing: "cream",
  resolved: "success",
  dismissed: "outline",
};

const reviewTones: Record<ReviewStatus, Tone> = { pending: "cream", reviewed: "success", rejected: "danger" };
const reviewLabels: Record<ReviewStatus, string> = { pending: "Awaiting review", reviewed: "Reviewed", rejected: "Not accepted" };

function Dot() {
  return <span className="size-1.5 rounded-full bg-current opacity-70" aria-hidden />;
}

export function ProjectStatusBadge({ status }: { status: ProjectStatus }) {
  return (
    <Badge tone={projectTones[status]} icon={<Dot />}>
      {PROJECT_STATUS_LABELS[status]}
    </Badge>
  );
}

export function ApplicationStatusBadge({ status }: { status: ApplicationStatus }) {
  return (
    <Badge tone={applicationTones[status]} icon={<Dot />}>
      {APPLICATION_STATUS_LABELS[status]}
    </Badge>
  );
}

export function LeaseStatusBadge({ status }: { status: LeaseStatus }) {
  return (
    <Badge tone={leaseTones[status]} icon={<Dot />}>
      {LEASE_STATUS_LABELS[status]}
    </Badge>
  );
}

export function ReportStatusBadge({ status }: { status: ReportStatus }) {
  return (
    <Badge tone={reportTones[status]} icon={<Dot />}>
      {REPORT_STATUS_LABELS[status]}
    </Badge>
  );
}

export function ReviewStatusBadge({ status }: { status: ReviewStatus }) {
  return (
    <Badge tone={reviewTones[status]} icon={<Dot />}>
      {reviewLabels[status]}
    </Badge>
  );
}
