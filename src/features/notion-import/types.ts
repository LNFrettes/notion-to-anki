export type WizardStep = 1 | 2 | 3;

export type HeadingLevel = 1 | 2 | 3;

export interface HeadingNode {
  id: string;
  level: HeadingLevel;
  title: string;
  parentId: string | null;
  childrenIds: string[];
  order: number;
}

export interface ToggleNode {
  id: string;
  title: string;
  titleHtml: string;
  contentHtml: string;
  contentText: string;
  headingIds: string[];
  headingPath: string[];
  order: number;
  imageCount: number;
}

export interface ParsedNotionDocument {
  headings: HeadingNode[];
  toggles: ToggleNode[];
  warnings: string[];
  totalImages: number;
}

export interface SelectionState {
  selectedToggleIds: string[];
}

export interface AnkiCard {
  deck: string;
  front: string;
  back: string;
  tags: string;
  sourceToggleId: string;
}

export interface MediaAsset {
  fileName: string;
  blob: Blob;
  objectUrl: string;
}

export interface ParseZipResult {
  parsed: ParsedNotionDocument;
  mediaAssets: MediaAsset[];
}

export interface WizardState {
  step: WizardStep;
  sourceName: string | null;
  sourceKind: "zip";
  parsed: ParsedNotionDocument | null;
  selection: SelectionState;
  deckName: string;
  isLoading: boolean;
  mediaAssets: MediaAsset[];
  error: string | null;
}
