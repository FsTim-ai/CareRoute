import { MapPin, Menu, Phone, Siren, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { readJson } from '../lib/storage';
import { useApp } from '../state/AppState';
import { LocationDialog } from './LocationPicker';
import { ThemeToggle } from './ThemeToggle';

const NAV = [
  { to: '/', label: 'Beranda', end: true },
  { to: '/cari', label: 'Cari Rumah Sakit' },
  { to: '/asisten', label: 'Asisten Kesehatan' },
  { to: '/tersimpan', label: 'Tersimpan' },
  { to: '/tentang', label: 'Cara Kerja AI' },
];

const TITLES: Record<string, string> = {
  '/cari': 'Cari rumah sakit',
  '/asisten': 'Asisten kesehatan',
  '/tersimpan': 'Rumah sakit tersimpan',
  '/tentang': 'Cara kerja AI',
  '/privasi': 'Privasi',
  '/ketentuan': 'Ketentuan penggunaan',
};

/** Custom mark: a route line that resolves into a pulse, inside a rounded tile. */
function BrandMark() {
  return (
    <span className="brand-mark" aria-hidden>
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" focusable="false">
        <path d="M3 13h4l2.2-5 3.6 9 2.4-6H21" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}

function Brand({ onClick }: { onClick?: () => void }) {
  return (
    <Link to="/" className="brand" onClick={onClick}>
      <BrandMark />
      CareRoute
    </Link>
  );
}

/** True once the page has scrolled past the top, so the header can turn from transparent to glass. */
function useScrolled(threshold = 24) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > threshold);
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, [threshold]);
  return scrolled;
}

export function Layout() {
  const { location, locating, setLocationDialogOpen, emergencyNumbers } = useApp();
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();
  const main = useRef<HTMLElement>(null);
  const previous = useRef(pathname);
  const scrolled = useScrolled();
  const home = pathname === '/';

  useEffect(() => {
    document.title = TITLES[pathname] ? `${TITLES[pathname]} | CareRoute` : 'CareRoute';
    if (previous.current !== pathname) {
      previous.current = pathname;
      window.scrollTo(0, 0);
      main.current?.focus({ preventScroll: true });
    }
  }, [pathname]);

  // Kembali ke pencarian terakhir, bukan pencarian kosong.
  const target = (to: string) => (to === '/cari' ? `/cari${readJson('session', 'careroute.lastSearch', '')}` : to);
  const close = () => setMenuOpen(false);

  return (
    <div className={home ? 'app app-home' : 'app'}>
      <a className="skip-link" href="#main">Langsung ke isi halaman</a>
      <header className={home && !scrolled && !menuOpen ? 'site-header' : 'site-header site-header-solid'}>
        <div className="header-row">
          <Brand onClick={close} />

          <nav id="site-nav" className={menuOpen ? 'nav nav-open' : 'nav'} aria-label="Menu utama">
            {NAV.map((item) => (
              <NavLink key={item.to} to={target(item.to)} end={item.end} onClick={close}>{item.label}</NavLink>
            ))}
          </nav>

          <div className="header-actions">
            <button type="button" className="location-button" onClick={() => setLocationDialogOpen(true)}
              title="Ubah lokasi Anda">
              <MapPin size={16} aria-hidden />
              <span>{locating ? 'Mencari lokasi…' : (location?.label ?? 'Atur lokasi')}</span>
            </button>
            <Link to="/cari?service=emergency" className="button button-emergency" onClick={close}>
              <Siren size={15} aria-hidden /> Darurat
            </Link>
            <ThemeToggle />
            <button
              type="button"
              className="icon-button menu-button"
              aria-expanded={menuOpen}
              aria-controls="site-nav"
              aria-label="Menu"
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? <X size={22} aria-hidden /> : <Menu size={22} aria-hidden />}
            </button>
          </div>
        </div>
      </header>

      <main id="main" ref={main} tabIndex={-1}>
        <div key={pathname} className="page-enter">
          <Outlet />
        </div>
      </main>

      <footer className="footer">
        <div className="footer-top">
          <div className="footer-about">
            <Brand />
            <p>
              Membantu menemukan rumah sakit yang tepat di Medan dan kota besar Indonesia, lengkap dengan peta, rute,
              dan saran dari model AI.
            </p>
          </div>
          <nav aria-label="Footer" className="footer-links">
            <div>
              <h2>Menu</h2>
              <Link to="/cari">Cari Rumah Sakit</Link>
              <Link to="/asisten">Asisten Kesehatan</Link>
              <Link to="/tersimpan">Tersimpan</Link>
              <Link to="/tentang">Cara Kerja AI</Link>
            </div>
            <div>
              <h2>Hukum</h2>
              <Link to="/privasi">Kebijakan Privasi</Link>
              <Link to="/ketentuan">Ketentuan Penggunaan</Link>
            </div>
          </nav>
        </div>
        <p className="footer-note">
          Saran AI hanya informasi dan tidak menggantikan nasihat tenaga medis. CareRoute bukan layanan medis dan tidak
          mendiagnosis. Dalam keadaan darurat hubungi{' '}
          {emergencyNumbers.map((number, i) => (
            <span key={number}>
              {i > 0 && ' atau '}
              <a href={`tel:${number}`}><Phone size={13} aria-hidden /> {number}</a>
            </span>
          ))}
          .
        </p>
        <div className="footer-bottom">
          <p className="footer-copy">© {new Date().getFullYear()} CareRoute</p>
          <ThemeToggle />
        </div>
      </footer>
      <LocationDialog />
    </div>
  );
}
