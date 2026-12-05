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
  | 'file'
  | 'page_link';

export type TextAlign = 'left' | 'center' | 'right' | 'justify';

export interface Block {
  id: string;
  type: BlockType;
  content: string;
  align?: TextAlign;
  checked?: boolean;
  collapsed?: boolean;
  details?: string;
  language?: string;
  assetId?: string;
  linkedPageId?: string;
  fileName?: string;
  fileSize?: number;
  mimeType?: string;
  wide?: boolean;
}

export interface Folder {
  id: string;
  name: string;
  parentId: string | null;
  createdAt: string;
}

export interface Page {
  id: string;
  title: string;
  folderId: string | null;
  blocks: Block[];
  isPinned: boolean;
  isArchived: boolean;
  fontFamily?: string;
  fullWidth?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PageVersion {
  id: string;
  pageId: string;
  title: string;
  blocks: Block[];
  savedAt: string;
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

export type ThemeMode = 'light' | 'dark';
export type ThemeStyle = 'default' | 'dune';
export type PageWidth = 'normal' | 'bigger' | 'full';

export interface AppSettings {
  theme: ThemeMode;
  themeStyle: ThemeStyle;
  defaultFont: string;
  pageWidth: PageWidth;
  autohideHeader: boolean;
  leftOutlineOpen: boolean;
  rightToolbarOpen: boolean;
  sort: SortConfig;
}

export interface TabSession {
  openTabIds: string[];
  activeTabId: 'home' | string;
  closedTabIds: string[];
}
