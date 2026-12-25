import { Link, useParams } from 'react-router-dom';
import { ArrowRight, UserRound } from 'lucide-react';
import { useApp } from '../state/AppStore';
import { useSeo } from '../components/Layout';
import { Breadcrumbs, CertaintyTag, EmptyState, SourceRefLine } from '../components/ui';
import { HeroJourney } from '../components/charts/HeroJourney';

export function CharacterPage() {
  const { slug, id } = useParams();
  const { activeIndex, previewDraft } = useApp();
  const franchise = slug ? activeIndex.franchiseBySlug.get(slug) : undefined;
  const character = id ? activeIndex.characterById.get(id) : undefined;
  const visible = franchise ? franchise.status === 'published' || (previewDraft && franchise.status !== 'upcoming') : false;
  const usable = franchise && visible && character && character.franchiseId === franchise.id ? franchise : undefined;
  useSeo(character ? `${character.name} Character Journey` : 'Character not found', character?.description);

  if (!usable || !character) {
    return (
      <div className="page">
        <div className="glass">
          <EmptyState icon={UserRound} title="Character not found" action={<Link to="/franchises" className="btn btn-primary btn-sm">Browse franchises</Link>}>
            This character is not in the active catalog.
          </EmptyState>
        </div>
      </div>
    );
  }

  return (
    <div className="page franchise-scope" style={{ ['--franchise-accent' as string]: usable.accent, ['--franchise-accent-2' as string]: usable.accent2 }}>
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Franchises', to: '/franchises' }, { label: usable.name, to: `/franchise/${usable.slug}` }, { label: 'Characters', to: `/franchise/${usable.slug}/explorer?chart=herojourney` }, { label: character.name }]} />
      <div className="page-hero" style={{ padding: '24px 26px' }}>
        <div className="chip-row" style={{ marginBottom: 7 }}>
          <span className="tag tag-accent">Character details</span>
          <CertaintyTag certainty={character.certainty} short />
          <span className="tag">Title-level associations</span>
        </div>
        <h1 style={{ fontSize: 'clamp(40px, 5.5vw, 74px)' }}>{character.name}</h1>
        <p className="lede">{character.alias} · {character.description}</p>
        <div className="page-hero-actions">
          <Link to={`/franchise/${usable.slug}/explorer?chart=herojourney`} className="btn btn-outline btn-sm">Open HeroJourney explorer <ArrowRight size={14} /></Link>
          <Link to={`/franchise/${usable.slug}/watch-orders`} className="btn btn-ghost btn-sm">Viewing orders</Link>
        </div>
      </div>

      <div className="chart-shell" style={{ marginTop: 16 }}>
        <div className="chart-header">
          <div>
            <h2>HeroJourney</h2>
            <p>All titles associated with {character.name} in the workbook, sorted chronologically by curated watch-order position or by the year in the workbook title. Mark titles watched to update UniversePulse.</p>
          </div>
          <span className="tag tag-warm">Not an episode-level appearance index</span>
        </div>
        <div className="chart-body">
          <HeroJourney franchise={usable} characterId={character.id} lockCharacter />
        </div>
      </div>

      <div className="card-grid-2" style={{ marginTop: 16, alignItems: 'start' }}>
        <div className="glass" style={{ padding: 20 }}>
          <div className="eyebrow" style={{ marginBottom: 8 }}>Evidence</div>
          <ul style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, color: 'var(--muted)', lineHeight: 1.5 }}>
            {character.evidence.map((line) => (
              <li key={line}>• {line}</li>
            ))}
          </ul>
          <div style={{ marginTop: 12 }}>
            <SourceRefLine refs={character.sourceRefs.slice(0, 10)} index={activeIndex} />
          </div>
        </div>
        <div className="glass" style={{ padding: 20 }}>
          <div className="kicker">Data accuracy note</div>
          <h2 className="display" style={{ fontSize: 28, marginTop: 4, marginBottom: 8 }}>No invented appearances</h2>
          <p className="muted" style={{ fontSize: 13, lineHeight: 1.6 }}>
            The Team Flocks workbook has episode rows and season orders, but it does not contain a character appearance dataset. HeroJourney therefore uses a transparent title-level rule: a work is associated with this character when the character’s name appears in its workbook title. Episode-level appearances can be added through the admin dataset schema when a verified source is available.
          </p>
        </div>
      </div>
    </div>
  );
}
