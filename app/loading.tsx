export default function Loading() {
  return <main className="loading-page" aria-busy="true" aria-label="Loading DayLedger"><div className="skeleton skeleton-title" /><div className="skeleton-grid">{[1,2,3,4].map(item => <div className="skeleton" key={item} />)}</div><div className="skeleton skeleton-chart" /></main>;
}
