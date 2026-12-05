import { Box, styled } from '@mui/material';
import Sidebar from './components/Sidebar/Sidebar';
import CalendarView from './components/CalendarView';
import { Tasks } from '../Tasks/Tasks';
import { TaskBar } from './components/Sidebar/types/Sidebar.types';
import { Insights } from '../Insights/Insights';
import Projects from '../Projects/Projects';
import { FocusMode } from './components/FocusMode/FocusMode';
import { TaskDetailModal } from '@/pages/Tasks/components/TaskDetailModal/TaskDetailModal';
import { useHome } from './hooks/useHome.hook';
import { Navigate } from 'react-router-dom';
import { profilePath } from '@/pages/Profile/profileSections';
import type { Task } from '@/redux/tasks/task.types';
import { GuideHost, type GuideSection } from '@/components/Guide';
import { AskAI } from '../AskAI/AskAI';
import { AIGeneratingIndicator } from '@/components/AI/AIGeneratingIndicator';

const LayoutContainer = styled(Box)(({ theme }) => ({
  display: 'flex',
  height: '100vh',
  overflow: 'hidden',
  backgroundColor: theme.palette.background.default,
}));

const MainContent = styled(Box)(({ theme }) => ({
  flexGrow: 1,
  display: 'flex',
  flexDirection: 'column',
  height: '100vh',
  overflow: 'hidden',
  [theme.breakpoints.down('md')]: {
    paddingBottom: '80px',
  },
}));

/** The guide for what's on screen: an open note has the editor's own. */
const guideSectionFor = (
  tab: TaskBar,
  isEditorOpen: boolean,
): GuideSection | null => {
  switch (tab) {
    case TaskBar.DailyPlan:
      return 'calendar';
    case TaskBar.Tasks:
      return 'tasks';
    case TaskBar.Workspace:
      return isEditorOpen ? 'editor' : 'workspaces';
    case TaskBar.Insights:
      return 'insights';
    case TaskBar.AskAI:
      return 'askAi';
    default:
      return null;
  }
};

export const Home = () => {
  const {
    activeTab,
    changeStatusTab,
    isWorkspaceEditorOpen,
    setIsWorkspaceEditorOpen,
    isWorkspaceSidebarOpen,
    setIsWorkspaceSidebarOpen,
    isFocusModeOpen,
    setIsFocusModeOpen,
    isFocusModeActive,
    setIsFocusModeActive,
    activeFocusTask,
    handleStartFocus,
    taskDetailsTask,
    isEditModalOpen,
    closeTaskDetails,
    handleSaveTask,
    deleteTask,
    initialStart,
    initialEnd,
    isAIScheduleEnabled,
    setIsAIScheduleEnabled,
  } = useHome();

  return (
    <>
      <LayoutContainer>
        <Sidebar activeTab={activeTab} changeStatusTab={changeStatusTab} />
        <MainContent id="joyride-main-content" key={activeTab}>
          {activeTab === TaskBar.DailyPlan && (
            <CalendarView
              onStartFocus={(task: Task) => handleStartFocus(task)}
            />
          )}
          {activeTab === TaskBar.Tasks && (
            <Tasks
              isAIScheduleEnabled={isAIScheduleEnabled}
              setIsAIScheduleEnabled={setIsAIScheduleEnabled}
              onStartFocus={handleStartFocus}
            />
          )}

          {activeTab === TaskBar.Workspace && (
            <Projects
              isEditorOpen={isWorkspaceEditorOpen}
              onEditorChange={setIsWorkspaceEditorOpen}
              onStartFocus={handleStartFocus}
              isSidebarOpen={isWorkspaceSidebarOpen}
              onSidebarChange={setIsWorkspaceSidebarOpen}
              activeFocusTaskId={isFocusModeActive ? activeFocusTask?.id : null}
            />
          )}
          {activeTab === TaskBar.Insights && (
            <Insights
              onStartFocus={() => handleStartFocus()}
              onPlanDay={() => changeStatusTab(TaskBar.DailyPlan)}
            />
          )}
          {/* Settings moved to its own page; old ?tab=Settings links land there */}
          {activeTab === TaskBar.Settings && (
            <Navigate to={profilePath()} replace />
          )}
          {activeTab === TaskBar.AskAI && <AskAI />}
        </MainContent>
      </LayoutContainer>

      <FocusMode
        key={activeFocusTask?.id ?? 'default-focus'}
        open={isFocusModeOpen}
        onClose={() => setIsFocusModeOpen(false)}
        task={activeFocusTask}
        onActiveChange={setIsFocusModeActive}
      />

      {activeTab !== TaskBar.AskAI && (
        <AIGeneratingIndicator
          onOpenChat={() => changeStatusTab(TaskBar.AskAI)}
        />
      )}

      {isEditModalOpen && (
        <TaskDetailModal
          key={
            taskDetailsTask?.google_event_id ||
            taskDetailsTask?.id ||
            'create-task-modal'
          }
          open={isEditModalOpen}
          onClose={closeTaskDetails}
          onSave={handleSaveTask}
          initialTask={taskDetailsTask as unknown as Task}
          initialStart={initialStart}
          initialEnd={initialEnd}
          handleDelete={deleteTask}
          isAIScheduleEnabled={isAIScheduleEnabled}
          setIsAIScheduleEnabled={setIsAIScheduleEnabled}
        />
      )}

      {/* Each section explains itself the first time it's opened */}
      <GuideHost section={guideSectionFor(activeTab, isWorkspaceEditorOpen)} />
    </>
  );
};

export default Home;
