import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Download, RotateCcw, Upload, UserRound } from 'lucide-react';
import { useApp } from '../state/AppStore';
import { useSeo } from '../components/Layout';
import { Breadcrumbs } from '../components/ui';
import { UniversePulse } from '../components/charts/UniversePulse';
import { downloadTextFile, readFileText } from '../lib/share';

export function ProgressPage() {
  useSeo('My Progress', 'UniversePulse: completed titles, watched episodes, remaining content, completion percentage and progress by era, universe and season.');
  const { activeIndex, activeCatalog, progress, user, activeProfile, exportUserData, importUserData, resetProgress, notify } = useApp();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const published = activeCatalog.franchises.filter((franchise) => franchise.status === 'published');
  const franchise = published.find((item) => item.featured) ?? published[0];

  const handleExport = () => {
    downloadTextFile(`flocksaga-progress-${new Date().toISOString().slice(0, 10)}.json`, exportUserData());
    notify('Progress export downloaded as JSON', 'success');
  };

  const handleImportFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await readFileText(file);
      const result = importUserData(text);
      if (result.ok) notify('Progress imported and active profile restored', 'success');
      else notify(result.error ?? 'Could not import progress file', 'error');
    } catch (error) {
      notify((error as Error).message, 'error');
    }
  };

  const handleReset = () => {
    if (window.confirm('Reset watched episodes, watched works and watch history for the active profile? Watchlist and custom timelines are kept.')) {
      resetProgress();
      notify('Progress reset for the active profile', 'info');
    }
  };

  return (
    <div className="page">
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'My Progress' }]} />
      <div className="page-hero">
        <div className="chip-row" style={{ marginBottom: 7 }}>
          <span className="tag tag-accent">UniversePulse</span>
          <span className="tag"><UserRound size={11} /> Profile: {activeProfile.name}</span>
          <span className="tag">Guest / local-first</span>
        </div>
        <h1>My progress</h1>
        <p className="lede">
          Your personal UniversePulse across the active catalog. Guest mode works without an account and stores everything locally in IndexedDB. Use local profiles in the header for separate progress tracks, or export and import JSON to move your progress between devices.
        </p>
        <div className="page-hero-actions">
          <button type="button" className="btn btn-primary btn-sm" onClick={handleExport}><Download size={14} /> Export progress JSON</button>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => fileInputRef.current?.click()}><Upload size={14} /> Import progress JSON</button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            style={{ display: 'none' }}
            onChange={(event) => {
              void handleImportFile(event.target.files?.[0]);
              event.target.value = '';
            }}
            aria-label="Import progress JSON file"
          />
          <Link to="/custom-timelines" className="btn btn-ghost btn-sm">Custom timelines <ArrowRight size={14} /></Link>
          <Link to="/sources" className="btn btn-ghost btn-sm">Data accuracy</Link>
        </div>
      </div>

      {franchise ? (
        <>
          <div style={{ marginTop: 16 }}>
            <UniversePulse franchiseId={franchise.id} onExport={handleExport} onImport={() => fileInputRef.current?.click()} onReset={handleReset} />
          </div>
          {published.length > 1 && (
            <div className="glass" style={{ padding: 20, marginTop: 14 }}>
              <div className="kicker">Progress by franchise</div>
              <h2 className="display" style={{ fontSize: 30, marginTop: 4, marginBottom: 12 }}>All published franchises</h2>
              <div className="card-grid-2">
                {published.map((item) => (
                  <div key={item.id} className="inset" style={{ padding: 16 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'center', marginBottom: 8 }}>
                      <strong>{item.name}</strong>
                      <Link to={`/franchise/${item.slug}`} className="btn-link" style={{ fontSize: 12 }}>Open <ArrowRight size={12} /></Link>
                    </div>
                    <p className="muted" style={{ fontSize: 12.5 }}>Progress for additional published franchises will appear here automatically once imported.</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      ) : (
        <div className="glass" style={{ padding: 30, marginTop: 16, textAlign: 'center' }}>
          <h2 className="display" style={{ fontSize: 32 }}>No published franchise yet</h2>
          <p className="muted" style={{ marginTop: 8 }}>Progress tracking activates as soon as a franchise is published from the Admin Dashboard.</p>
          <Link to="/admin" className="btn btn-primary btn-sm" style={{ marginTop: 14 }}>Open Admin Dashboard</Link>
        </div>
      )}

      <div className="glass" style={{ padding: 20, marginTop: 14 }}>
        <div className="kicker"><RotateCcw size={12} style={{ display: 'inline', marginRight: 5 }} />Profiles &amp; sync</div>
        <h2 className="display" style={{ fontSize: 30, marginTop: 4, marginBottom: 8 }}>How progress is stored</h2>
        <div className="card-grid-3">
          <div className="inset" style={{ padding: 16 }}>
            <h3 style={{ fontSize: 14, fontWeight: 800, marginBottom: 5 }}>Guest mode</h3>
            <p className="muted" style={{ fontSize: 12.5, lineHeight: 1.55 }}>Default profile. Watched episodes, standalone works, watchlist, history, custom timelines and preferences live in IndexedDB on this device. Nothing leaves your browser.</p>
          </div>
          <div className="inset" style={{ padding: 16 }}>
            <h3 style={{ fontSize: 14, fontWeight: 800, marginBottom: 5 }}>Optional local profiles</h3>
            <p className="muted" style={{ fontSize: 12.5, lineHeight: 1.55 }}>Create separate profiles from the avatar menu in the header. Each profile has its own watched maps, watchlist, history and custom timelines. This is the optional registered-account layer for the static build.</p>
          </div>
          <div className="inset" style={{ padding: 16 }}>
            <h3 style={{ fontSize: 14, fontWeight: 800, marginBottom: 5 }}>Portable sync</h3>
            <p className="muted" style={{ fontSize: 12.5, lineHeight: 1.55 }}>Export a progress JSON file and import it on another device or browser. The format is versioned (<span className="mono">flocksaga-progress</span> v1) and validated on import.</p>
          </div>
        </div>
        {activeIndex.catalog.episodes.length > 0 && (
          <p className="faint" style={{ fontSize: 11.5, marginTop: 12 }}>
            Progress counts {activeIndex.catalog.episodes.length} canonical episodes plus standalone films, comics and non-episodic series. Duplicate spreadsheet rows do not inflate totals.
          </p>
        )}
      </div>
    </div>
  );
}
