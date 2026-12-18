import React from "react";

export function Input({ id, label, hint, error, className = '', ...props }) {
  const controlId = id || 'espacio-input';
  return (
    <div className="espacio-field">
      <label className="espacio-field__label" htmlFor={controlId}>{label}</label>
      <input id={controlId} className={'espacio-field__control ' + (error ? 'espacio-field__control--error ' : '') + className} {...props} />
      {error ? <span className="espacio-field__error" role="alert">{error}</span> : hint ? <span className="espacio-field__hint">{hint}</span> : null}
    </div>
  );
}
