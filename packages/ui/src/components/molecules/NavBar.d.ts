import type { ReactNode } from "react";

export interface NavBarLink {
  label: string;
  href: string;
}

export interface NavBarProps {
  brand?: string;
  links?: NavBarLink[];
}
export function NavBar(props: NavBarProps): ReactNode;
