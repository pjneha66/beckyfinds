import { lazy, Suspense } from 'react';
import { HashRouter, Link, Route, Routes } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { AppProvider } from './state/AppStore';
import { Layout } from './components/Layout';
import { EmptyState } from './components/ui';
import { HomePage } from './pages/HomePage';
import { FranchisesPage } from './pages/FranchisesPage';
import { FranchisePage } from './pages/FranchisePage';
import { WatchOrdersPage } from './pages/WatchOrdersPage';

const ExplorerPage = lazy(() => import('./pages/ExplorerPage').then((module) => ({ default: module.ExplorerPage })));
const MultiversePage = lazy(() => import('./pages/MultiversePage').then((module) => ({ default: module.MultiversePage })));
const CrossoversPage = lazy(() => import('./pages/CrossoversPage').then((module) => ({ default: module.CrossoversPage })));
const AtlasPage = lazy(() => import('./pages/AtlasPage').then((module) => ({ default: module.AtlasPage })));
const AdminPage = lazy(() => import('./pages/admin/AdminPage').then((module) => ({ default: module.AdminPage })));
import { WorkPage } from './pages/WorkPage';
import { SeriesPage } from './pages/SeriesPage';
import { SeasonPage } from './pages/SeasonPage';
import { EpisodePage } from './pages/EpisodePage';
import { CharacterPage } from './pages/CharacterPage';
import { WatchlistPage } from './pages/WatchlistPage';
import { ProgressPage } from './pages/ProgressPage';
import { CustomTimelinesPage } from './pages/CustomTimelinesPage';
import { SearchPage } from './pages/SearchPage';
import { SourcesPage } from './pages/SourcesPage';

function NotFoundPage() {
  return (
    <div className="page page-narrow">
      <div className="glass" style={{ marginTop: 24 }}>
        <EmptyState
          icon={Compass}
          title="Lost in the multiverse"
          action={<Link to="/" className="btn btn-primary btn-sm">Back to homepage</Link>}
        >
          This timeline route does not exist. Try the Timeline Atlas or search every franchise from the header.
        </EmptyState>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <HashRouter>
      <AppProvider>
        <Layout>
          <Suspense
            fallback={
              <div className="page">
                <div className="glass" style={{ padding: 48, textAlign: 'center' }}>
                  <div className="kicker">Loading timeline engine…</div>
                </div>
              </div>
            }
          >
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/franchises" element={<FranchisesPage />} />
            <Route path="/atlas" element={<AtlasPage />} />
            <Route path="/franchise/:slug" element={<FranchisePage />} />
            <Route path="/franchise/:slug/explorer" element={<ExplorerPage />} />
            <Route path="/franchise/:slug/watch-orders" element={<WatchOrdersPage />} />
            <Route path="/franchise/:slug/multiverse" element={<MultiversePage />} />
            <Route path="/franchise/:slug/crossovers" element={<CrossoversPage />} />
            <Route path="/franchise/:slug/movie/:id" element={<WorkPage />} />
            <Route path="/franchise/:slug/series/:id" element={<SeriesPage />} />
            <Route path="/franchise/:slug/series/:id/season/:season" element={<SeasonPage />} />
            <Route path="/franchise/:slug/series/:id/season/:season/episode/:episode" element={<EpisodePage />} />
            <Route path="/franchise/:slug/character/:id" element={<CharacterPage />} />
            <Route path="/watchlist" element={<WatchlistPage />} />
            <Route path="/watchlist/shared" element={<WatchlistPage shared />} />
            <Route path="/progress" element={<ProgressPage />} />
            <Route path="/custom-timelines" element={<CustomTimelinesPage />} />
            <Route path="/custom-timelines/shared" element={<CustomTimelinesPage shared />} />
            <Route path="/search" element={<SearchPage />} />
            <Route path="/sources" element={<SourcesPage />} />
            <Route path="/admin" element={<AdminPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
          </Suspense>
        </Layout>
      </AppProvider>
    </HashRouter>
  );
}
