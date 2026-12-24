import type { MouseEvent } from 'react';

import { Link } from '../router';

import { Icon } from './icons';

export function BackLink({ href, label, onClick }: { href: string; label: string; onClick?: (event: MouseEvent) => void }) {
  return <Link href={href} onClick={onClick} className="back"><Icon name="left" size={18} />{label}</Link>;
}
