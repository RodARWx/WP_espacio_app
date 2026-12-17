import React from "react";

export function Toast({ tone = 'success', message }) {
  return (
    <div className={'espacio-toast espacio-toast--' + tone} role="status">
      <span className="espacio-toast__message">{message}</span>
    </div>
  );
}
