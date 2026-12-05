import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

const mockUseWorkspace = vi.fn();

vi.mock('@apollo/client', async () => {
  const actual =
    await vi.importActual<typeof import('@apollo/client')>('@apollo/client');
  return {
    ...actual,
    useMutation: () => [vi.fn(), { loading: false }],
  };
});

vi.mock('@/pages/Workspace/hooks/useWorkspace.hook', () => ({
  useWorkspace: (opts: unknown) => mockUseWorkspace(opts),
}));

vi.mock(
  '@/pages/Workspace/components/Library/WorkspaceLibrarySkeleton',
  () => ({
    WorkspaceLibrarySkeleton: () => (
      <div data-testid="workspace-library-skeleton" />
    ),
  }),
);

vi.mock('@/pages/Workspace/components/WorkspaceEditorSkeleton', () => ({
  WorkspaceEditorSkeleton: () => (
    <div data-testid="workspace-editor-skeleton" />
  ),
}));

vi.mock('@/pages/Workspace/components/Library/WorkspaceLibrary', () => ({
  WorkspaceLibrary: () => <div data-testid="workspace-library" />,
}));

vi.mock(
  '@/pages/Workspace/components/Library/modals/CreateProjectModal',
  () => ({
    CreateProjectModal: () => null,
  }),
);

vi.mock('@/components/ui/WorkspaceEmptyState', () => ({
  WorkspaceEmptyState: () => <div data-testid="workspace-empty-state" />,
}));

const { Workspace } = await import('@/pages/Workspace/Workspace');

const baseHookReturn = (search = '') => ({
  register: vi.fn(),
  setValue: vi.fn(),
  watch: vi.fn(),
  getValues: vi.fn(),
  saveState: 'saved',
  tasksData: [],
  handleSelectTask: vi.fn(),
  selectTask: null,
  handleUpdateTask: vi.fn(),
  workspaces: [],
  workspacesData: undefined,
  workspacesLoading: true,
  hasWorkspaces: false,
  isCreatingNew: false,
  handleSelectWorkspace: vi.fn(),
  handleCreateNew: vi.fn(),
  searchParams: new URLSearchParams(search),
  setSearchParams: vi.fn(),
  selectedGroupId: null,
  loadMore: vi.fn(),
});

describe('Workspace reload skeleton', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows only WorkspaceEditorSkeleton (not WorkspaceLibrarySkeleton) when reloading with workspaceId in URL', () => {
    mockUseWorkspace.mockReturnValue(
      baseHookReturn('tab=Projects&workspaceId=ws-123'),
    );

    render(
      <Workspace
        isEditorOpen={false}
        onEditorChange={vi.fn()}
        onStartFocus={vi.fn()}
        isSidebarOpen={false}
        onSidebarChange={vi.fn()}
      />,
    );

    expect(screen.getByTestId('workspace-editor-skeleton')).toBeInTheDocument();
    expect(
      screen.queryByTestId('workspace-library-skeleton'),
    ).not.toBeInTheDocument();
    expect(screen.queryByTestId('workspace-library')).not.toBeInTheDocument();
  });

  it('shows WorkspaceLibrarySkeleton when loading the library without workspaceId in URL', () => {
    mockUseWorkspace.mockReturnValue(baseHookReturn('tab=Projects'));

    render(
      <Workspace
        isEditorOpen={false}
        onEditorChange={vi.fn()}
        onStartFocus={vi.fn()}
        isSidebarOpen={false}
        onSidebarChange={vi.fn()}
      />,
    );

    expect(
      screen.getByTestId('workspace-library-skeleton'),
    ).toBeInTheDocument();
    expect(
      screen.queryByTestId('workspace-editor-skeleton'),
    ).not.toBeInTheDocument();
  });
});
