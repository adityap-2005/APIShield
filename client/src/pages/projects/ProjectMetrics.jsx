export default function ProjectMetrics({ metrics }) {
  return (
    <section className="project-metrics" aria-label="Project metrics">
      {metrics.map(([Icon, label, value, description]) => (
        <div className="project-card project-metric" key={label}>
          <span className="project-icon"><Icon size={22} strokeWidth={1.7} aria-hidden="true" /></span>
          <div><h2>{label}</h2><strong>{value ?? "—"}</strong><p>{description}</p></div>
        </div>
      ))}
    </section>
  );
}
