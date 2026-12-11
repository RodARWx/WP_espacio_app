export function Card({ title, children }) {
  return (
    <article className="espacio-card">
      <h3 className="espacio-card__title">{title}</h3>
      <p className="espacio-card__body">{children}</p>
    </article>
  );
}
