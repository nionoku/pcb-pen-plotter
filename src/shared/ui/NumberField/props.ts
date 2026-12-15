export interface NumberFieldProps {
  modelValue: number;
  label: string;
  id?: string;
  min?: number;
  max?: number;
  step?: number;
  hint?: string;
  disabled?: boolean;
  /** true — обновлять модель на каждый ввод, false — по завершении редактирования. */
  live?: boolean;
}
