import type { ReactNode } from "react";
import { FileSearch, Lock, ShieldCheck, UserRound } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatDate, formatDurationMonths, formatLeasePrice, formatMoney, formatNumber, formatPercent } from "@/lib/format";
import { INTERVAL_OPTIONS, METRIC_LABELS, MONEY_METRICS, PRICING_MODEL_LABELS } from "@/lib/labels";
import type { LeaseTerms, MetricKey, ProjectMetric } from "@/types/domain";

export function Section({ id, title, description, children }: { id?: string; title: string; description?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 border-t border-line pt-9" aria-labelledby={id ? `${id}-title` : undefined}>
      <h2 id={id ? `${id}-title` : undefined} className="text-xl font-semibold tracking-tight text-ink">
        {title}
      </h2>
      {description ? <p className="mt-1.5 text-sm leading-relaxed text-muted">{description}</p> : null}
      <div className="mt-6">{children}</div>
    </section>
  );
}

export function TextBlock({ value, empty = "Not provided" }: { value: string | null | undefined; empty?: string }) {
  return value?.trim() ? (
    <p className="prose-plain text-[15px] text-ink-soft">{value}</p>
  ) : (
    <p className="text-sm text-muted italic">{empty}</p>
  );
}

const METRIC_ORDER: MetricKey[] = ["users", "monthly_visitors", "monthly_revenue", "monthly_expenses"];

export function MetricEvidenceBadge({ status }: { status: "creator_reported" | "evidence_reviewed" | "not_provided" }) {
  if (status === "evidence_reviewed")
    return (
      <Badge tone="brand" icon={<ShieldCheck />}>
        Evidence reviewed
      </Badge>
    );
  if (status === "creator_reported")
    return (
      <Badge tone="cream" icon={<UserRound />}>
        Creator reported
      </Badge>
    );
  return (
    <Badge tone="outline" icon={<FileSearch />}>
      Not provided
    </Badge>
  );
}

/**
 * Metric values when the viewer may read them; otherwise the metric names and badges
 * with the values blurred, and an unlock prompt underneath.
 */
export function MetricsTable({
  metrics,
  flags = [],
  unlock,
}: {
  metrics: ProjectMetric[];
  flags?: Array<Pick<ProjectMetric, "metric" | "evidence_status">>;
  unlock?: ReactNode;
}) {
  const byKey = new Map(metrics.map((m) => [m.metric, m]));
  const flagByKey = new Map(flags.map((f) => [f.metric, f]));
  const locked = flags.some((f) => !byKey.has(f.metric));
  return (
    <div className="overflow-hidden rounded-[14px] border border-line">
      <table className="w-full text-sm">
        <caption className="sr-only">Performance information and evidence status</caption>
        <thead className="bg-mist/70 text-left text-xs text-muted">
          <tr>
            <th scope="col" className="px-4 py-2.5 font-medium">
              Metric
            </th>
            <th scope="col" className="px-4 py-2.5 font-medium">
              Value
            </th>
            <th scope="col" className="px-4 py-2.5 text-right font-medium">
              Evidence status
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line bg-surface">
          {METRIC_ORDER.map((key) => {
            const m = byKey.get(key);
            const flag = m ?? flagByKey.get(key);
            if (!m && flag) {
              return (
                <tr key={key}>
                  <th scope="row" className="px-4 py-3.5 text-left font-normal text-ink-soft">
                    {METRIC_LABELS[key]}
                  </th>
                  <td className="px-4 py-3.5">
                    <span className="inline-flex items-center gap-2 text-muted">
                      <span aria-hidden className="select-none rounded bg-mist px-2 font-medium text-ink blur-[5px]">
                        {MONEY_METRICS.includes(key) ? "$8,888" : "8,888"}
                      </span>
                      <Lock className="size-3.5" aria-hidden />
                      <span className="sr-only">Value available with Basic</span>
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <MetricEvidenceBadge status={flag.evidence_status} />
                  </td>
                </tr>
              );
            }
            const value = m
              ? MONEY_METRICS.includes(key)
                ? formatMoney(m.value, m.currency ?? "USD")
                : formatNumber(m.value)
              : "—";
            return (
              <tr key={key}>
                <th scope="row" className="px-4 py-3.5 text-left font-normal text-ink-soft">
                  {METRIC_LABELS[key]}
                  {m?.period_note ? <span className="block text-xs text-muted">{m.period_note}</span> : null}
                </th>
                <td className="px-4 py-3.5 font-medium text-ink tabular-nums">{value}</td>
                <td className="px-4 py-3.5 text-right">
                  <MetricEvidenceBadge status={m ? m.evidence_status : "not_provided"} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {locked && unlock ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-mist/50 px-4 py-3">
          <p className="text-[13px] text-muted">Metric values are visible to Basic and Pro members.</p>
          {unlock}
        </div>
      ) : null}
    </div>
  );
}

export function LeaseSummary({ terms }: { terms: LeaseTerms }) {
  const price = formatLeasePrice(terms);
  const durations = [...terms.available_durations].sort((a, b) => a - b);
  return (
    <div>
      <p className="text-[13px] text-muted">{PRICING_MODEL_LABELS[terms.pricing_model]}</p>
      <p className="mt-1 text-[30px] leading-tight font-semibold tracking-tight text-ink tabular-nums">{price.primary}</p>
      {price.secondary ? <p className="text-sm font-medium text-ink-soft">{price.secondary}</p> : null}
      <p className="mt-1 text-xs text-muted">Proposed by the creator. Final terms are agreed with the operator.</p>

      <dl className="mt-5 space-y-3 border-t border-line pt-5 text-sm">
        <div className="flex justify-between gap-4">
          <dt className="text-muted">Currency</dt>
          <dd className="font-medium text-ink">{terms.currency}</dd>
        </div>
        {terms.payment_interval ? (
          <div className="flex justify-between gap-4">
            <dt className="text-muted">Payment interval</dt>
            <dd className="font-medium text-ink">{INTERVAL_OPTIONS[terms.payment_interval]}</dd>
          </div>
        ) : null}
        {terms.revenue_share_percent ? (
          <div className="flex justify-between gap-4">
            <dt className="text-muted">Revenue share</dt>
            <dd className="font-medium text-ink">{formatPercent(terms.revenue_share_percent)}</dd>
          </div>
        ) : null}
        <div className="flex justify-between gap-4">
          <dt className="text-muted">Durations</dt>
          <dd className="text-right font-medium text-ink">
            {durations.length ? durations.map((d) => formatDurationMonths(d)).join(", ") : "—"}
          </dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-muted">Custom duration</dt>
          <dd className="font-medium text-ink">{terms.allows_custom_duration ? "Available" : "Not offered"}</dd>
        </div>
      </dl>
      {terms.allows_custom_duration && terms.custom_duration_note ? (
        <p className="mt-3 rounded-[10px] bg-mist px-3 py-2 text-xs leading-relaxed text-ink-soft">{terms.custom_duration_note}</p>
      ) : null}
    </div>
  );
}

export function TermsDetails({ terms }: { terms: LeaseTerms }) {
  const rows: Array<[string, string | null]> = [
    ["Revenue definition", terms.revenue_definition],
    ["Services included by the creator", terms.included_services],
    ["Expenses covered by the creator", terms.included_expenses],
    ["Expenses covered by the operator", terms.excluded_expenses],
    ["Important conditions", terms.conditions],
  ];
  const visible = rows.filter(([, v]) => v?.trim());
  if (!visible.length) return <p className="text-sm text-muted italic">No additional terms were provided.</p>;
  return (
    <dl className="divide-y divide-line rounded-[14px] border border-line bg-surface">
      {visible.map(([label, value]) => (
        <div key={label} className="grid gap-1 px-5 py-4 sm:grid-cols-[220px_1fr] sm:gap-6">
          <dt className="text-[13px] text-muted">{label}</dt>
          <dd className="prose-plain text-sm text-ink">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function MemberSince({ date }: { date: string }) {
  return <span>Member since {formatDate(date)}</span>;
}
