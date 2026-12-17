import React from "react";

export function Card({ title, className = '', children }) {
  return (
    <article className={['espacio-card', className].filter(Boolean).join(' ')}>
      {title ? <h3 className="espacio-card__title">{title}</h3> : null}
      <div className="espacio-card__body">{children}</div>
    </article>
  );
}
