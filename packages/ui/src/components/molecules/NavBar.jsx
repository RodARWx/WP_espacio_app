import React from "react";

export function NavBar({ brand = 'ESPACIO', links = [] }) {
  return (
    <nav className="espacio-navbar" aria-label="Primary">
      <span className="espacio-navbar__brand">{brand}</span>
      <ul className="espacio-navbar__links">
        {links.map((link) => <li key={link.label}><a className="espacio-navbar__link" href={link.href}>{link.label}</a></li>)}
      </ul>
    </nav>
  );
}
