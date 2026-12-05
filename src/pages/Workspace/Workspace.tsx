import { useState, lazy, Suspense } from 'react';
import { useMutation } from '@apollo/client';
import { useWorkspace } from './hooks/useWorkspace.hook';
import { WorkspaceLibrary } from './components/Library/WorkspaceLibrary';
import { WorkspaceLibrarySkeleton } from './components/Library/WorkspaceLibrarySkeleton';
import { CREATE_PROJECT_GROUP } from './Workspace.graphql';
import { CreateProjectModal } from './components/Library/modals/CreateProjectModal';
import { notify } from '@/utils';
import type { WorkspaceProps } from './workspace.types';

const WorkspaceEditor = lazy(() =>
  import('./components/Editor/WorkspaceEditor').then((m) => ({
    default: m.WorkspaceEditor,
  })),
);
import { WorkspaceEditorSkeleton } from './components/WorkspaceEditorSkeleton';
import { Box } from '@mui/material';
import { WorkspaceEmptyState } from '@/components/ui/WorkspaceEmptyState';

export const Workspace = ({
  isEditorOpen,
  onEditorChange,
  onStartFocus,
  isSidebarOpen,
  onSidebarChange,
  activeFocusTaskId,
}: WorkspaceProps) => {
  const [isCreateProjectModalOpen, setIsCreateProjectModalOpen] =
    useState(false);

  const [createProjectGroup] = useMutation(CREATE_PROJECT_GROUP, {
    refetchQueries: ['GetProjectGroups', 'GetWorkspacesPaginated'],
  });

  const handleCreateProject = async (name: string, color: string) => {
    try {
      await createProjectGroup({
        variables: {
          input: { name, color },
        },
      });
      const newParams = new URLSearchParams(searchParams);
      newParams.set('tab', 'Projects');
      newParams.delete('groupId');
      newParams.delete('workspaceId');
      setSearchParams(newParams);

      notify.success({
        title: 'Project created',
        description: `Project "${name}" created successfully.`,
        duration: 3000,
      });
    } catch (err) {
      console.error('Error creating project:', err);
    }
  };
  const {
    register,
    setValue,
    watch,
    getValues,
    saveState,
    tasksData,
    handleSelectTask,
    selectTask,
    handleUpdateTask,
    workspaces,
    workspacesData,
    workspacesLoading,
    hasWorkspaces,
    isCreatingNew,
    handleSelectWorkspace,
    handleCreateNew,
    searchParams,
    setSearchParams,
    selectedGroupId,
    loadMore,
  } = useWorkspace({ isEditorOpen, onEditorChange });

  const handleUnlinkTask = (): void => {
    handleSelectTask(null);
    setValue('taskId', null);
  };

  const workspaceIdParam = searchParams.get('workspaceId');
  const isLoadingEditorFromUrl = Boolean(workspaceIdParam) && !isEditorOpen;

  // Until the first answer, whether there are projects is unknown: the
  // page's shape while it loads, not a blank page nor the empty state.
  // If a workspaceId is in the URL, we are opening the editor directly, so
  // never flash the library cards skeleton.
  const isInitialLoading =
    workspacesLoading && !workspacesData && !isEditorOpen && !workspaceIdParam;
  if (isInitialLoading) return <WorkspaceLibrarySkeleton />;

  return (
    <Box
      sx={{
        display: 'flex',
        height: '100%',
        width: '100%',
        overflow: 'hidden',
      }}
    >
      {/* Main Workspace Workspace Content Area */}
      <Box
        sx={{
          flexGrow: 1,
          height: '100%',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {isLoadingEditorFromUrl ? (
          <WorkspaceEditorSkeleton />
        ) : isEditorOpen ? (
          <div
            id="joyride-workspace-editor"
            style={{ height: '100%', width: '100%' }}
          >
            <Suspense fallback={<WorkspaceEditorSkeleton />}>
              <WorkspaceEditor
                key={
                  isCreatingNew
                    ? 'new-workspace'
                    : watch('id') || 'workspace-editor'
                }
                onBack={() => {
                  onEditorChange(false);
                  const newParams = new URLSearchParams(searchParams);
                  newParams.delete('workspaceId');
                  setSearchParams(newParams);
                }}
                loadMore={loadMore}
                register={register}
                setValue={setValue}
                watch={watch}
                getValues={getValues}
                selectTask={selectTask}
                handleSelectTask={handleSelectTask}
                handleUpdateTask={handleUpdateTask}
                tasksData={tasksData}
                onStartFocus={onStartFocus}
                isRightSidebarOpen={isSidebarOpen}
                setIsRightSidebarOpen={onSidebarChange}
                workspaces={workspaces}
                activeFocusTaskId={activeFocusTaskId}
                onUnlinkTask={handleUnlinkTask}
                saveState={saveState}
              />
            </Suspense>
          </div>
        ) : hasWorkspaces ? (
          <div
            id="joyride-workspace-library"
            style={{ height: '100%', width: '100%' }}
          >
            <WorkspaceLibrary
              onCreate={handleCreateNew}
              onSelect={handleSelectWorkspace}
              selectedGroupId={selectedGroupId}
            />
          </div>
        ) : (
          <div
            id="joyride-workspace-empty"
            style={{ height: '100%', width: '100%' }}
          >
            <WorkspaceEmptyState
              onCreate={() => setIsCreateProjectModalOpen(true)}
            />
          </div>
        )}
      </Box>

      <CreateProjectModal
        open={isCreateProjectModalOpen}
        onClose={() => setIsCreateProjectModalOpen(false)}
        onCreate={handleCreateProject}
      />
    </Box>
  );
};

export default Workspace;
