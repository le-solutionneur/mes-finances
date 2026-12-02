import { Link } from '@tanstack/react-router';
import { Card, SectionTitle, cx } from '@/shared/components/ui';
import type { Advice } from '../lib/advice';
import { useAdvice, useHomeAlerts } from '../hooks/useAdvice';

const TONE: Record<Advice['level'], string> = { warn: 'bg-warn-soft', info: 'bg-primary-soft', good: 'bg-ok-soft' };

export function AdviceItem({ a }: { a: Advice }) {
  const body = (
    <div className="flex items-start gap-3 py-1">
      <span aria-hidden="true" className={cx('grid h-9 w-9 shrink-0 place-items-center rounded-xl text-[17px]', TONE[a.level])}>{a.emoji}</span>
      <span className="pt-1.5 text-[15px] leading-snug">{a.text}</span>
    </div>
  );
  return a.href ? <Link to={a.href} className="block">{body}</Link> : body;
}

export function AdviceCard() {
  const list = useAdvice();
  if (!list.length) return null;
  return (
    <Card>
      <SectionTitle action={<Link to="/plus/conseils" className="inline-flex min-h-11 items-center text-[13px] font-bold text-primary">Voir tous les conseils</Link>}>Conseils</SectionTitle>
      <div className="flex flex-col gap-2">{list.slice(0, 3).map((a) => <AdviceItem key={a.id} a={a} />)}</div>
    </Card>
  );
}

export function HomeAlerts() {
  const alerts = useHomeAlerts();
  return (
    <>
      {alerts.map((a) => (
        <Link key={a.key} to={a.to} className={cx('press mb-3.5 flex items-center gap-3 rounded-[20px] px-4 py-3.5 text-sm font-semibold', a.tone === 'danger' ? 'bg-danger-soft' : 'bg-warn-soft')}>
          <span aria-hidden="true">{a.icon}</span>
          <span>{a.text}</span>
        </Link>
      ))}
    </>
  );
}
