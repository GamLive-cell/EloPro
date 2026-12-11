export interface Bounds {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Ink extends Partial<Bounds> {
  kind: 'rect' | 'ellipse' | 'path' | 'text' | 'asset' | 'brand';
  fill?: string | null;
  stroke?: string | null;
  sw?: number;
  opacity?: number;
  r?: number;
  d?: string;
  str?: string;
  size?: number;
  weight?: number;
  align?: 'left' | 'center' | 'right';
  color?: string;
  tracking?: number;
  hidden?: boolean;
  src?: string;
  dark?: boolean;
}

export interface Field extends Bounds {
  kind: 'field';
  label: string;
  value: string;
  help?: string;
  icon?: string;
  glyph?: string;
  offset: number;
  invalid?: boolean;
  placeholder?: boolean;
  fieldType: 'text' | 'select' | 'email' | 'password' | 'textarea' | 'tel' | 'date';
}

export interface Tags extends Bounds {
  kind: 'tags';
  label: string;
  options: 'certs' | 'skills';
  value: string[];
}

export interface SceneAction extends Bounds {
  kind: 'button';
  label: string;
  target?: string;
  navigation?: boolean;
  roleOption?: boolean;
  disabled?: boolean;
  art: Ink[];
}

export interface Check extends Bounds {
  kind: 'check';
  label: string;
}

export interface Table extends Bounds {
  kind: 'table';
  type: 'opportunities' | 'candidates' | 'applications' | 'jobs';
}

export type Item = Ink | Field | Tags | SceneAction | Check | Table;

export interface Scene {
  key: string;
  name: string;
  title: string;
  role: 'engineer' | 'company' | null;
  bg: string;
  surface: Item[];
  dialog: Item[];
  compactCopy: { str: string; size: number; x: number; y: number }[];
  hasTable: boolean;
}
