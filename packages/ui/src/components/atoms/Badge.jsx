import React from "react";

export function Badge({ tone = 'neutral', children }) {
  return <span className={'espacio-badge espacio-badge--' + tone}>{children}</span>;
}
