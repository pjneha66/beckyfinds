import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Bookmark,
  Building2,
  CalendarClock,
  CheckCircle2,
  Compass,
  Crosshair,
  Database,
  GitBranch,
  Home,
  Info,
  Layers,
  LayoutDashboard,
  ListOrdered,
  Menu,
  Moon,
  PlayCircle,
  Search,
  Settings2,
  Shield,
  Sparkles,
  Sun,
  UserRound,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useApp } from '../state/AppStore';
import { Brand } from './Logo';
import { SearchOverlay } from './SearchOverlay';
import { Toggle } from './ui';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  match?: (pathname: string) => boolean;
}

export function Layout({ children }: { children: ReactNode }) {
  const {
    activeCatalog,
    activeIndex,
    user,
    activeProfile,
    previewDraft,
    toast,
    clearToast,
    setPreviewDraft,
    updatePreferences,
    createProfile,
    switchProfile,
    resetProgress,
    notify,
  } = useApp();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [newProfileName, setNewProfileName] = useState('');
  const profileRef = useRef<HTMLDivElement>(null);

  const publishedFranchises = activeCatalog.franchises.filter((franchise) => franchise.status === 'published' || (previewDraft && franchise.status !== 'upcoming'));
  const featured = publishedFranchises.find((franchise) => franchise.featured) ?? publishedFranchises[0];

  const navItems: NavItem[] = [
    { to: '/', label: 'Home', icon: Home, match: (p) => p === '/' },
    { to: '/franchises', label: 'Franchises', icon: Building2, match: (p) => p === '/franchises' },
    { to: featured ? `/franchise/${featured.slug}/explorer` : '/franchises', label: 'Timeline', icon: Sparkles, match: (p) => p.includes('/explorer') },
    { to: featured ? `/franchise/${featured.slug}/crossovers` : '/franchises', label: 'Crossovers', icon: Crosshair, match: (p) => p.includes('/crossovers') },
    { to: '/atlas', label: 'Atlas', icon: Compass, match: (p) => p === '/atlas' },
    { to: '/watchlist', label: 'Watchlist', icon: Bookmark, match: (p) => p === '/watchlist' },
    { to: '/progress', label: 'Progress', icon: PlayCircle, match: (p) => p === '/progress' },
  ];

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    setMenuOpen(false);
    setProfileOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable);
      if ((event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey)) || (event.key === '/' && !typing)) {
        event.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  useEffect(() => {
    if (!profileOpen) return;
    const handler = (event: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) setProfileOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [profileOpen]);

  useEffect(() => {
    if (!menuOpen && !searchOpen) return;
    const handler = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [menuOpen, searchOpen]);

  const handleSwitchProfile = (id: string) => {
    switchProfile(id);
    const profile = user.profiles.find((item) => item.id === id);
    notify(`Switched to ${profile?.name ?? 'profile'}`, 'info');
  };

  const handleCreateProfile = () => {
    if (!newProfileName.trim()) return;
    const name = newProfileName.trim();
    createProfile(name);
    setNewProfileName('');
    notify(`Local profile "${name}" created and activated`, 'success');
  };

  const handleResetProgress = () => {
    if (window.confirm('Reset all watched episodes, watched titles and watch history for the active profile? Watchlist and custom timelines are kept.')) {
      resetProgress();
      notify('Progress reset for this profile', 'info');
    }
  };

  const toastIcon =
    toast?.kind === 'success' ? <CheckCircle2 size={17} /> : toast?.kind === 'warning' ? <AlertTriangle size={17} /> : toast?.kind === 'error' ? <AlertTriangle size={17} /> : <Info size={17} />;

  return (
    <div className={`app-shell ${previewDraft ? 'has-preview' : ''}`}>
      <header className="site-header">
        <div className="header-inner">
          <Link to="/" className="brand" aria-label="FlockSaga home">
            <Brand />
          </Link>
          <nav className="main-nav" aria-label="Primary">
            {navItems.map((item) => {
              const active = item.match ? item.match(location.pathname) : location.pathname === item.to;
              return (
                <Link key={item.label} to={item.to} className={`nav-link ${active ? 'active' : ''}`} aria-current={active ? 'page' : undefined}>
                  <item.icon size={15} aria-hidden="true" />
                  <span className="nav-label">{item.label}</span>
                </Link>
              );
            })}
          </nav>
          <div className="header-actions">
            <button type="button" className="header-search" onClick={() => setSearchOpen(true)} aria-label="Open global search">
              <Search size={15} aria-hidden="true" />
              <span>Search every timeline…</span>
              <kbd>⌘K</kbd>
            </button>
            <Link to="/admin" className="btn btn-icon btn-ghost header-admin-link" aria-label="Admin dashboard" title="Admin dashboard">
              <LayoutDashboard size={18} />
            </Link>
            <button type="button" className="btn btn-icon btn-ghost header-search-mobile mobile-only" onClick={() => setSearchOpen(true)} aria-label="Open global search" title="Search">
              <Search size={19} />
            </button>
            <div style={{ position: 'relative' }} ref={profileRef}>
              <button
                type="button"
                className="avatar-btn"
                onClick={() => setProfileOpen((prev) => !prev)}
                aria-haspopup="dialog"
                aria-expanded={profileOpen}
                aria-label="Profile and preferences"
              >
                <span className="avatar" style={{ background: activeProfile.color }}>
                  {activeProfile.name.slice(0, 1).toUpperCase()}
                </span>
                <span className="avatar-name">{activeProfile.name}</span>
              </button>
              {profileOpen && (
                <div className="popover" role="dialog" aria-label="Profile and preferences">
                  <h4>Your Flock</h4>
                  <p className="muted" style={{ fontSize: 12, lineHeight: 1.45 }}>
                    Guest mode and local profiles are saved in this browser with IndexedDB. No account sign-up is required.
                  </p>
                  <div className="profile-list">
                    {user.profiles.map((profile) => (
                      <button
                        key={profile.id}
                        type="button"
                        className={`profile-row ${profile.id === activeProfile.id ? 'active' : ''}`}
                        onClick={() => handleSwitchProfile(profile.id)}
                      >
                        <span className="avatar" style={{ background: profile.color, width: 24, height: 24, fontSize: 10 }}>
                          {profile.name.slice(0, 1).toUpperCase()}
                        </span>
                        <span>{profile.name}</span>
                        {profile.isGuest ? (
                          <span className="tag" style={{ marginLeft: 'auto' }}>Guest</span>
                        ) : (
                          <span className="tag tag-accent" style={{ marginLeft: 'auto' }}>Local</span>
                        )}
                      </button>
                    ))}
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input
                      className="field"
                      style={{ minHeight: 36, padding: '6px 10px' }}
                      placeholder="New local profile name"
                      value={newProfileName}
                      onChange={(event) => setNewProfileName(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') handleCreateProfile();
                      }}
                      aria-label="New local profile name"
                    />
                    <button type="button" className="btn btn-primary btn-sm" onClick={handleCreateProfile} disabled={!newProfileName.trim()}>
                      Add
                    </button>
                  </div>
                  <div className="popover-row">
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                      <Shield size={14} aria-hidden="true" /> Hide spoilers
                    </span>
                    <Toggle checked={user.preferences.hideSpoilers} onChange={(value) => updatePreferences({ hideSpoilers: value })} label="Hide spoilers" />
                  </div>
                  <div className="popover-row">
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                      <ListOrdered size={14} aria-hidden="true" /> Viewing orders
                    </span>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button
                        type="button"
                        className={`chip ${user.preferences.viewingLevel === 'beginner' ? 'active' : ''}`}
                        style={{ minHeight: 28, padding: '3px 9px', fontSize: 11.5 }}
                        onClick={() => updatePreferences({ viewingLevel: 'beginner' })}
                      >
                        Beginner
                      </button>
                      <button
                        type="button"
                        className={`chip ${user.preferences.viewingLevel === 'complete' ? 'active' : ''}`}
                        style={{ minHeight: 28, padding: '3px 9px', fontSize: 11.5 }}
                        onClick={() => updatePreferences({ viewingLevel: 'complete' })}
                      >
                        Complete
                      </button>
                    </div>
                  </div>
                  <div className="popover-row">
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                      <Moon size={14} aria-hidden="true" /> Theme
                    </span>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button
                        type="button"
                        className={`chip ${user.preferences.theme === 'dark' ? 'active' : ''}`}
                        style={{ minHeight: 28, padding: '3px 9px', fontSize: 11.5 }}
                        onClick={() => updatePreferences({ theme: 'dark' })}
                      >
                        <Moon size={12} /> Dark
                      </button>
                      <button
                        type="button"
                        className={`chip ${user.preferences.theme === 'light' ? 'active' : ''}`}
                        style={{ minHeight: 28, padding: '3px 9px', fontSize: 11.5 }}
                        onClick={() => updatePreferences({ theme: 'light' })}
                      >
                        <Sun size={12} /> Light
                      </button>
                    </div>
                  </div>
                  <div className="popover-row">
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                      <Settings2 size={14} aria-hidden="true" /> Reduce motion
                    </span>
                    <Toggle
                      checked={user.preferences.reducedMotion === true}
                      onChange={(value) => updatePreferences({ reducedMotion: value ? true : null })}
                      label="Reduce motion"
                    />
                  </div>
                  <div style={{ display: 'flex', gap: 6, marginTop: 10 }}>
                    <Link to="/progress" className="btn btn-outline btn-sm" style={{ flex: 1 }} onClick={() => setProfileOpen(false)}>
                      <PlayCircle size={14} /> My Progress
                    </Link>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={handleResetProgress} title="Reset progress for active profile">
                      Reset
                    </button>
                  </div>
                </div>
              )}
            </div>
            <button type="button" className="btn btn-icon btn-ghost mobile-menu-btn" onClick={() => setMenuOpen((prev) => !prev)} aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-expanded={menuOpen}>
              {menuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>
      </header>

      {previewDraft && (
        <div className="preview-banner" role="status">
          <EyeIcon />
          <span>Preview mode — showing the unpublished draft, not the live catalog.</span>
          <button
            type="button"
            className="btn btn-xs"
            style={{ background: 'rgba(20, 14, 4, 0.14)', borderColor: 'rgba(20, 14, 4, 0.25)', color: '#1b1203' }}
            onClick={() => navigate('/admin')}
          >
            Back to admin
          </button>
          <button
            type="button"
            className="btn btn-xs"
            style={{ background: '#1b1203', borderColor: '#1b1203', color: '#ffe0a8' }}
            onClick={() => {
              setPreviewDraft(false);
              notify('Exited preview — live catalog restored', 'info');
            }}
          >
            Exit preview
          </button>
        </div>
      )}

      {menuOpen && (
        <div className="mobile-drawer" role="dialog" aria-label="Mobile navigation">
          <div className="eyebrow">Browse FlockSaga</div>
          <nav className="flex flex-col gap-2" aria-label="Mobile primary">
            {navItems.map((item) => {
              const active = item.match ? item.match(location.pathname) : location.pathname === item.to;
              return (
                <Link key={item.label} to={item.to} className={`nav-link ${active ? 'active' : ''}`}>
                  <item.icon size={18} aria-hidden="true" />
                  {item.label}
                </Link>
              );
            })}
            <Link to="/atlas" className="nav-link">
              <Compass size={18} aria-hidden="true" /> Timeline Atlas
            </Link>
            <Link to="/custom-timelines" className="nav-link">
              <GitBranch size={18} aria-hidden="true" /> Custom Timelines
            </Link>
            <Link to="/sources" className="nav-link">
              <Database size={18} aria-hidden="true" /> Sources &amp; Credits
            </Link>
            <Link to="/admin" className="nav-link">
              <LayoutDashboard size={18} aria-hidden="true" /> Admin Dashboard
            </Link>
          </nav>
          <div className="glass-soft" style={{ padding: 14 }}>
            <div className="eyebrow" style={{ marginBottom: 8 }}>Active profile</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 10 }}>
              <span className="avatar" style={{ background: activeProfile.color }}>{activeProfile.name.slice(0, 1).toUpperCase()}</span>
              <div>
                <strong style={{ fontSize: 13.5 }}>{activeProfile.name}</strong>
                <div className="muted" style={{ fontSize: 11.5 }}>{user.preferences.hideSpoilers ? 'Spoilers hidden' : 'Spoilers visible'} · {user.preferences.viewingLevel} orders</div>
              </div>
            </div>
            <div className="chip-row">
              <button type="button" className="chip" onClick={() => updatePreferences({ hideSpoilers: !user.preferences.hideSpoilers })}>
                <Shield size={13} /> {user.preferences.hideSpoilers ? 'Show spoilers' : 'Hide spoilers'}
              </button>
              <button type="button" className="chip" onClick={() => updatePreferences({ theme: user.preferences.theme === 'dark' ? 'light' : 'dark' })}>
                {user.preferences.theme === 'dark' ? <Sun size={13} /> : <Moon size={13} />}
                {user.preferences.theme === 'dark' ? 'Light theme' : 'Dark theme'}
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="app-main">{children}</main>

      <footer className="site-footer">
        <div className="footer-inner">
          <div className="footer-brand">
            <Brand />
            <p>
              Every Universe. Every Timeline. In Order. FlockSaga is a Movies Flock project powered by the ChronoFlock chronology engine. It indexes release orders, curated watch orders and multiverse maps. It hosts no media.
            </p>
            <div className="chip-row" style={{ marginTop: 12 }}>
              <span className="tag tag-accent"><span className="dot dot-live" /> Arrowverse live</span>
              <span className="tag">PWA ready</span>
              <span className="tag">Local-first progress</span>
            </div>
          </div>
          <div className="footer-col">
            <h4>Explore</h4>
            <Link to="/franchises">All Franchises</Link>
            {featured && <Link to={`/franchise/${featured.slug}`}>{featured.name} Overview</Link>}
            {featured && <Link to={`/franchise/${featured.slug}/explorer`}>Interactive Timeline</Link>}
            {featured && <Link to={`/franchise/${featured.slug}/multiverse`}>Multiverse Explorer</Link>}
            {featured && <Link to={`/franchise/${featured.slug}/crossovers`}>Crossover Explorer</Link>}
            <Link to="/atlas">Timeline Atlas</Link>
          </div>
          <div className="footer-col">
            <h4>My Flock</h4>
            <Link to="/watchlist">My Watchlist</Link>
            <Link to="/progress">My Progress</Link>
            <Link to="/custom-timelines">Custom Timelines</Link>
            <Link to="/search">Global Search</Link>
            <Link to="/sources">Sources &amp; Credits</Link>
          </div>
          <div className="footer-col">
            <h4>Platform</h4>
            <Link to="/admin">Admin Dashboard</Link>
            <Link to="/admin?tab=imports">Data Imports</Link>
            <Link to="/admin?tab=audit">Continuity Review</Link>
            <span>Franchise engine v1</span>
            <span>No paid APIs required</span>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} FlockSaga · ChronoFlock · A Movies Flock project. Timeline data belongs to its credited sources.</span>
          <span>Arrowverse source: Team Flocks workbook · Artwork credited on <Link to="/sources" style={{ color: 'var(--accent)' }}>Sources &amp; Credits</Link></span>
        </div>
      </footer>

      <nav className="mobile-bottom-nav" aria-label="Mobile quick navigation">
        <NavLink to="/" end className={({ isActive }) => (isActive ? 'active' : '')}>
          <Home aria-hidden="true" />
          Home
        </NavLink>
        <NavLink to="/atlas" className={({ isActive }) => (isActive ? 'active' : '')}>
          <Compass aria-hidden="true" />
          Atlas
        </NavLink>
        <NavLink to="/watchlist" className={({ isActive }) => (isActive ? 'active' : '')}>
          <Bookmark aria-hidden="true" />
          Watchlist
        </NavLink>
        <NavLink to="/progress" className={({ isActive }) => (isActive ? 'active' : '')}>
          <PlayCircle aria-hidden="true" />
          Progress
        </NavLink>
        <button type="button" onClick={() => setSearchOpen(true)} style={{ background: 'transparent', border: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3, padding: '4px 0', fontSize: 9.5, fontWeight: 800, color: 'var(--faint)' }}>
          <Search aria-hidden="true" style={{ width: 19, height: 19 }} />
          Search
        </button>
      </nav>

      <SearchOverlay open={searchOpen} onClose={() => setSearchOpen(false)} />

      {toast && (
        <div className={`toast ${toast.kind}`} role="status" aria-live="polite">
          <span style={{ color: toast.kind === 'success' ? 'var(--success)' : toast.kind === 'warning' ? 'var(--warning)' : toast.kind === 'error' ? 'var(--danger)' : 'var(--info)' }}>{toastIcon}</span>
          <span>{toast.message}</span>
          <button type="button" onClick={clearToast} aria-label="Dismiss notification" style={{ background: 'transparent', border: 0, color: 'var(--faint)', display: 'grid', placeItems: 'center' }}>
            <X size={14} />
          </button>
        </div>
      )}
    </div>
  );
}

function EyeIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

export function useSeo(title: string, description?: string) {
  useEffect(() => {
    document.title = `${title} · FlockSaga`;
    if (description) {
      let meta = document.querySelector('meta[name="description"]');
      if (!meta) {
        meta = document.createElement('meta');
        meta.setAttribute('name', 'description');
        document.head.appendChild(meta);
      }
      meta.setAttribute('content', description);
    }
    return () => {
      document.title = 'FlockSaga · ChronoFlock — Every Universe. Every Timeline. In Order.';
    };
  }, [title, description]);
}

export function FranchiseLink({ slug, children, className }: { slug: string; children: ReactNode; className?: string }) {
  return (
    <Link to={`/franchise/${slug}`} className={className}>
      {children}
    </Link>
  );
}

// Re-export icons used by other modules through layout for convenience is intentionally avoided.
export const layoutIcons = { CalendarClock, UserRound };
