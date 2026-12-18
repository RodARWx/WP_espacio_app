export function Modal({ open = false, title, onClose, children }) {
  if (!open) return null;
  return (
    <div className="espacio-modal__backdrop" role="presentation">
      <section className="espacio-modal" role="dialog" aria-modal="true" aria-label={title}>
        <header className="espacio-modal__header">
          <h2 className="espacio-modal__title">{title}</h2>
          <button type="button" className="espacio-modal__close" aria-label="Close" onClick={onClose}>&times;</button>
        </header>
        <div className="espacio-modal__body">{children}</div>
      </section>
    </div>
  );
}
