export function ModeCard({ icon, title, desc }) {
  return (
    <article className="mode">
      <div className="mode__icon" aria-hidden="true">{icon}</div>
      <div>
        <h3 className="mode__title">{title}</h3>
        <p className="mode__desc">{desc}</p>
      </div>
    </article>
  );
}
