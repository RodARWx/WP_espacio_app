import type { ReactNode } from "react";

export interface ModalProps {
  open?: boolean;
  title?: string;
  onClose?: () => void;
  children?: ReactNode;
}
export function Modal(props: ModalProps): ReactNode;
