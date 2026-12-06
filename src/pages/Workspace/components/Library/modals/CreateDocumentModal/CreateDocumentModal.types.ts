/** What the "new document" modal hands over: the document is created with it. */
export interface NewDocumentInput {
  title: string;
  emoji?: string;
  /** A `colorPalette` id; none for no cover. */
  background_color?: string;
  /** The project it goes in; none for no project. */
  groupId?: string;
}

export interface CreateDocumentProject {
  id: string;
  name: string;
  color?: string;
}

export interface CreateDocumentModalProps {
  open: boolean;
  onClose: () => void;
  /** Creates the document and opens it; rejects if it couldn't. */
  onCreate: (input: NewDocumentInput) => Promise<void>;
  projects: CreateDocumentProject[];
  /** The project open in the library, chosen to begin with. */
  defaultGroupId?: string | null;
}
