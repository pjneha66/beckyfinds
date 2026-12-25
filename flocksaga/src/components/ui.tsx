import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CalendarClock,
  Check,
  ChevronRight,
  CircleHelp,
  Copy,
  GitBranch,
  Info,
  Layers,
  PenLine,
  ShieldCheck,
  X,
  type LucideIcon,
} from 'lucide-react';
import type { AuditAnomaly, Certainty, SourceRef, Work } from '../types';
import type { CatalogIndex } from '../lib/catalog';
import { formatSourceRef, getCanonLabel, getCertaintyLabel } from '../lib/catalog';

export function CertaintyTag({ certainty, short = false }: { certainty: Certainty | string; short?: boolean }) {
  const config: Record<string, { icon: LucideIcon; cls: string; shortLabel: string }> = {
    confirmed: { icon: ShieldCheck, cls: 'tag-info', shortLabel: 'Confirmed' },
    release: { icon: CalendarClock, cls: 'tag-info', shortLabel: 'Release' },
    editorial: { icon: PenLine, cls: 'tag-accent', shortLabel: 'Curated' },
    derived: { icon: GitBranch, cls: 'tag-purple', shortLabel: 'Derived' },
    unconfirmed: { icon: CircleHelp, cls: 'tag-warm', shortLabel: 'Unconfirmed' },
  };
  const item = config[certainty] ?? config.unconfirmed;
  const Icon = item.icon;
  return (
    <span className={`tag ${item.cls}`} title={getCertaintyLabel(certainty)}>
      <Icon size={11} aria-hidden="true" />
      {short ? item.shortLabel : getCertaintyLabel(certainty)}
    </span>
  );
}

export function CanonTag({ status }: { status: Work['canonStatus'] }) {
  const cls =
    status === 'main'
      ? 'tag-accent'
      : status === 'alternate'
        ? 'tag-info'
        : status === 'disputed'
          ? 'tag-warm'
          : status === 'non-canon'
            ? 'tag-danger'
            : 'tag';
  return <span className={`tag ${cls}`}>{getCanonLabel(status)}</span>;
}

export function KindTag({ kind }: { kind: Work['kind'] | string }) {
  const label = kind === 'series' ? 'Series' : kind === 'film' ? 'Film' : kind === 'comic' ? 'Comic' : kind;
  return <span className="tag">{label}</span>;
}

export function SeverityTag({ severity }: { severity: AuditAnomaly['severity'] }) {
  const cls = severity === 'error' ? 'tag-danger' : severity === 'warning' ? 'tag-warm' : 'tag-info';
  const Icon = severity === 'error' ? AlertTriangle : severity === 'warning' ? AlertTriangle : Info;
  return (
    <span className={`tag ${cls}`}>
      <Icon size={11} aria-hidden="true" />
      {severity}
    </span>
  );
}

export function StatusTag({ status }: { status: AuditAnomaly['status'] }) {
  const cls = status === 'open' ? 'tag-warm' : status === 'resolved' ? 'tag-accent' : 'tag';
  return <span className={`tag ${cls}`}>{status}</span>;
}

export function ProgressBar({ value, label, color }: { value: number; label?: string; color?: string }) {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div className="progress-track" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={clamped} aria-label={label ?? 'Progress'}>
      <div className="progress-fill" style={{ width: `${clamped}%`, background: color ? color : undefined }} />
    </div>
  );
}

export function ProgressRing({
  value,
  size = 96,
  stroke = 8,
  label,
  color,
  children,
}: {
  value: number;
  size?: number;
  stroke?: number;
  label?: string;
  color?: string;
  children?: ReactNode;
}) {
  const clamped = Math.max(0, Math.min(100, value));
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;
  return (
    <div className="progress-ring-wrap" style={{ width: size, height: size }} role="img" aria-label={label ?? `${clamped}% complete`}>
      <svg width={size} height={size} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="var(--surface-3)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color ?? 'var(--accent)'}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 0.5s cubic-bezier(0.2, 0.7, 0.2, 1)' }}
        />
      </svg>
      <div className="progress-ring-value" style={{ fontSize: size * 0.26 }}>
        {children ?? `${clamped}%`}
      </div>
    </div>
  );
}

export function SectionHead({
  kicker,
  title,
  sub,
  action,
}: {
  kicker?: string;
  title: ReactNode;
  sub?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="section-head">
      <div>
        {kicker && <div className="kicker" style={{ marginBottom: 7 }}>{kicker}</div>}
        <h2>{title}</h2>
        {sub && <p className="sub">{sub}</p>}
      </div>
      {action && <div style={{ flex: 'none' }}>{action}</div>}
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  children,
  action,
}: {
  icon: LucideIcon;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <div className="empty-icon">
        <Icon size={22} aria-hidden="true" />
      </div>
      <h3>{title}</h3>
      {children && <div style={{ maxWidth: '58ch' }}>{children}</div>}
      {action && <div style={{ marginTop: 6 }}>{action}</div>}
    </div>
  );
}

export function KpiCard({ label, value, note, icon: Icon, accent }: { label: string; value: ReactNode; note?: ReactNode; icon?: LucideIcon; accent?: string }) {
  return (
    <div className="kpi-card" style={accent ? { borderTopColor: accent } : undefined}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <span className="kpi-label">{label}</span>
        {Icon && (
          <span className="icon-badge" style={{ width: 30, height: 30, borderRadius: 9, background: accent ? `${accent}20` : undefined, color: accent }}>
            <Icon size={15} aria-hidden="true" />
          </span>
        )}
      </div>
      <span className="kpi-value tabular">{value}</span>
      {note && <span className="kpi-note">{note}</span>}
    </div>
  );
}

export function Breadcrumbs({ items }: { items: Array<{ label: string; to?: string }> }) {
  return (
    <nav className="crumbs" aria-label="Breadcrumb">
      {items.map((item, index) => (
        <span key={`${item.label}-${index}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          {index > 0 && <ChevronRight size={12} aria-hidden="true" />}
          {item.to ? <Link to={item.to}>{item.label}</Link> : <span>{item.label}</span>}
        </span>
      ))}
    </nav>
  );
}

export function CopyButton({ text, label = 'Copy', className = 'btn btn-outline btn-sm', notifyText }: { text: string; label?: string; className?: string; notifyText?: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const area = document.createElement('textarea');
        area.value = text;
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        document.execCommand('copy');
        area.remove();
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };
  return (
    <button type="button" className={className} onClick={copy} aria-live="polite">
      {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
      {copied ? 'Copied' : label}
      <span className="sr-only">{notifyText ?? ''}</span>
    </button>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (next: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} className="switch" onClick={() => onChange(!checked)} />
  );
}

export function SourceRefLine({ refs, index }: { refs: SourceRef[]; index: CatalogIndex }) {
  const valid = refs.filter((ref) => ref && (ref.sheet || ref.row || ref.note));
  if (valid.length === 0) return <span className="faint">No source row reference</span>;
  return (
    <span style={{ display: 'inline-flex', flexWrap: 'wrap', gap: '4px 10px' }}>
      {valid.map((ref, refIndex) => (
        <span key={`${ref.sourceId}-${ref.sheet}-${ref.row}-${refIndex}`} className="tag" style={{ whiteSpace: 'normal', textAlign: 'left', wordBreak: 'break-word', lineHeight: 1.4, alignItems: 'flex-start' }}>
          <Layers size={10} aria-hidden="true" style={{ marginTop: 2, flex: 'none' }} />
          {formatSourceRef(ref, index)}
        </span>
      ))}
    </span>
  );
}

export function Modal({
  title,
  children,
  onClose,
  footer,
  width = 620,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  footer?: ReactNode;
  width?: number;
}) {
  return (
    <div className="drawer-backdrop" style={{ justifyContent: 'center', alignItems: 'center', padding: 16 }} onClick={onClose} role="presentation">
      <div
        className="glass modal-card"
        style={{ width: 'min(100%, ' + width + 'px)', maxHeight: '88vh', overflowY: 'auto', padding: 22, borderRadius: 20, background: 'var(--surface-solid)' }}
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, marginBottom: 14 }}>
          <h2 className="display" style={{ fontSize: 30 }}>{title}</h2>
          <button type="button" className="btn btn-icon btn-sm btn-ghost" onClick={onClose} aria-label="Close dialog">
            <X size={17} />
          </button>
        </div>
        {children}
        {footer && <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'flex-end', marginTop: 18 }}>{footer}</div>}
      </div>
    </div>
  );
}
