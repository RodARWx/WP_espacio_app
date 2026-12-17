import React from "react";

export function Button({ variant = 'primary', size = 'md', className = '', children, ...props }) {
  const classes = ['espacio-button', 'espacio-button--' + variant, 'espacio-button--' + size, className].filter(Boolean).join(' ');
  return <button className={classes} {...props}>{children}</button>;
}
