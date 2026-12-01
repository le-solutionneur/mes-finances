import { Link } from '@tanstack/react-router';
import { Card, SectionTitle, cx } from '@/shared/components/ui';
import type { Advice } from '../lib/advice';
import { useAdvice, useHomeAlerts } from '../hooks/useAdvice';

const TONE: Record<Advice['level'], string> = { warn: 'border-l-warn', info: 'border-l-primary', good: 'border-l-ok' };

export function AdviceItem({ a }: { a: Advice }) {
  const body = (
    <div className={cx('flex gap-2.5 border-l-4 py-1.5 pl-3', TONE[a.level])}>
      <span aria-hidden="true">{a.emoji}</span>
      <span className="text-[15px]">{a.text}</span>
    </div>
  );
  return a.href ? <Link to={a.href} className="block">{body}</Link> : body;
}

export function AdviceCard() {
  const list = useAdvice();
  if (!list.length) return null;
  return (
    <Card>
      <SectionTitle action={<Link to="/plus/conseils" className="inline-flex min-h-11 items-center font-semibold text-primary">Voir tous les conseils</Link>}>Conseils</SectionTitle>
      <div className="flex flex-col gap-2">{list.slice(0, 3).map((a) => <AdviceItem key={a.id} a={a} />)}</div>
    </Card>
  );
}

export function HomeAlerts() {
  const alerts = useHomeAlerts();
  return (
    <>
      {alerts.map((a) => (
        <Link key={a.key} to={a.to} className={cx('mb-3.5 flex items-center gap-2.5 rounded-2xl px-3.5 py-3 text-sm', a.tone === 'danger' ? 'bg-danger-soft' : 'bg-warn-soft')}>
          <span aria-hidden="true">{a.icon}</span>
          <span>{a.text}</span>
        </Link>
      ))}
    </>
  );
}
