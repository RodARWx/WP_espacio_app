import React from "react";

export function Select({ id, label, options = [], hint, error, className = '', ...props }) {
  const controlId = id || 'espacio-select';
  return (
    <div className="espacio-field">
      <label className="espacio-field__label" htmlFor={controlId}>{label}</label>
      <select id={controlId} className={'espacio-field__control ' + (error ? 'espacio-field__control--error ' : '') + className} {...props}>
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
      {error ? <span className="espacio-field__error" role="alert">{error}</span> : hint ? <span className="espacio-field__hint">{hint}</span> : null}
    </div>
  );
}
