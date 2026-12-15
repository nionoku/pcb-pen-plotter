export interface AppDialogProps {
  title: string;
  open: boolean;
  /** Закрывать ли кликом по подложке. Для форм с вводом лучше выключить. */
  closeOnBackdrop?: boolean;
}
