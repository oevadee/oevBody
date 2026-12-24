import { Avatar, IconButton } from 'oev-design-system/web';
import { personLines } from 'oev-design-system/tokens';
import { useEffect, useRef } from 'react';

import { usePerson } from '../account/person';
import { Link, useRouter } from '../router';

import { Icon, Logo } from './icons';

const LINKS = [
  { href: '/', label: 'Today', also: '/photo' },
  { href: '/foods', label: 'Foods', also: '/recipe' },
  { href: '/train', label: 'Train' },
];

/** The places of the iPhone's tabs in a bar, or on a small screen behind a menu button. styles.css picks which. */
export function NavBar() {
  const { path } = useRouter();
  const { person } = usePerson();
  const name = person && personLines(person).title;
  const menu = useRef<HTMLDialogElement>(null);
  const close = () => menu.current?.close();

  useEffect(close, [path]);
  useEffect(() => {
    // An open menu blocks the page, so it cannot stay when the screen turns wide. Same width as in styles.css.
    const wide = window.matchMedia('(min-width: 641px)');
    wide.addEventListener('change', close);
    return () => wide.removeEventListener('change', close);
  }, []);

  const links = LINKS.map(({ href, label, also }) => {
    const isHere = path === href || (href !== '/' && path.startsWith(href)) || (!!also && path.startsWith(also));
    return <Link key={href} href={href} aria-current={isHere ? 'page' : undefined} onClick={close}>{label}</Link>;
  });
  const brand = <span className="brand"><span className="brand-mark"><Logo /></span>oevBody</span>;
  return (
    <>
      <header className="bar">
        <div className="bar-content">
          {brand}
          <nav className="bar-links" aria-label="Main">{links}</nav>
          <div className="bar-end">
            <Link href="/settings" className="me" aria-label="Profile and settings" aria-current={path === '/settings' ? 'page' : undefined}>
              {name ? <Avatar name={name} url={person?.pictureUrl} seed={person?.id} size={32} /> : <Icon name="person" />}
            </Link>
            <IconButton className="menu-button" icon={<Icon name="menu" />} label="Menu" aria-haspopup="dialog" onPress={() => menu.current?.showModal()} />
          </div>
        </div>
      </header>
      <dialog
        ref={menu}
        className="menu"
        aria-label="Menu"
        onClick={(event) => {
          if (event.target === event.currentTarget) close();
        }}
      >
        <div className="menu-content">
          <div className="row between">
            {brand}
            <IconButton icon={<Icon name="close" />} label="Close menu" onPress={close} />
          </div>
          <nav className="menu-links" aria-label="Main">{links}</nav>
        </div>
      </dialog>
    </>
  );
}
