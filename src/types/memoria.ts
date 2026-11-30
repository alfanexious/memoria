export type BlockType =
  | 'paragraph'
  | 'h1'
  | 'h2'
  | 'h3'
  | 'bullet_list'
  | 'numbered_list'
  | 'todo'
  | 'toggle'
  | 'quote'
  | 'callout'
  | 'code'
  | 'divider'
  | 'image'
  | 'file';

export interface Block {
  id: string;
  type: BlockType;
  content: string;
  checked?: boolean;
  collapsed?: boolean;
  details?: string;
  language?: string;
  assetId?: string;
  fileName?: string;
  fileSize?: number;
  mimeType?: string;
  wide?: boolean;
}

export interface Folder {
  id: string;
  name: string;
  parentId: string | null;
  isExpanded: boolean;
  createdAt: string;
}

export interface Page {
  id: string;
  title: string;
  folderId: string | null;
  icon?: string;
  coverColor?: string;
  blocks: Block[];
  isPinned: boolean;
  isArchived: boolean;
  fontStyle?: 'serif' | 'sans' | 'mono';
  fullWidth?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StoredAsset {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  dataUrl: string;
  createdAt: string;
}

export type SortOrder =
  | 'updated_desc'
  | 'updated_asc'
  | 'created_desc'
  | 'title_asc'
  | 'title_desc';

export interface SortConfig {
  order: SortOrder;
  pinnedFirst: boolean;
}

export type ThemeMode = 'light' | 'warm' | 'dark';
export type FontFamily = 'serif' | 'sans' | 'mono';
export type FontSize = 'small' | 'normal' | 'large';

export interface AppSettings {
  theme: ThemeMode;
  fontFamily: FontFamily;
  fontSize: FontSize;
  fullWidth: boolean;
  sidebarOpen: boolean;
  sort: SortConfig;
}
