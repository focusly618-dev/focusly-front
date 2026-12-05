import {
  refreshQueries,
  TASK_QUERIES,
  WORKSPACE_QUERIES,
} from '@/api/refreshQueries';
import { useState } from 'react';
import { useMutation } from '@apollo/client';
import { useTheme } from '@mui/material';
import { useAppSelector } from '@/redux/hooks';
import { useBilling } from '@/hooks/useBilling';
import type {
  UseEditorContentProps,
  UseEditorContentReturn,
} from './useEditorContent.types';
import {
  colorPalette,
  type HeaderColor,
  notify,
  getFriendlyErrorMessage,
} from '@/utils';
import { fetchEditResult } from '@/api/AI/apiAI';
import i18n from '@/i18n';
import { asMermaidBlock, diagramPrompt } from './diagram.utils';
import { CREATE_CANVAS } from '@/pages/Workspace/Canvas.graphql';
import type { Canvas } from '@/pages/Workspace/canvas.types';
import { canvasLink, canvasNameFrom } from './canvasLinks.utils';
import { canvasLimitError, useCanvasLimitNotice } from './canvasPlan';
import { CREATE_TASK } from '@/pages/Tasks/Tasks.graphql';
import { parseDuration } from '@/pages/Home/components/CreateTaskModal/CreateTaskModal.utils';
import type { TaskSearchItems } from '@/pages/Workspace/workspace.types';
import type { AITaskPreviewData } from '../AITaskPreviewModal/AITaskPreviewModal';

export const useEditorContent = ({
  setValue,
  watch,
  markdownEditorRef,
  canvasView,
}: UseEditorContentProps): UseEditorContentReturn => {
  const [createTaskMutation] = useMutation(CREATE_TASK);
  const [createCanvasMutation] = useMutation<{ createCanvas: Canvas }>(
    CREATE_CANVAS,
    // The header lists the document's canvases
    { refetchQueries: ['GetCanvasesByWorkspace'] },
  );
  const theme = useTheme();
  const canvasLimitNotice = useCanvasLimitNotice();
  const { user } = useAppSelector((state) => state.auth);
  // The editor's AI (rewrites, task from selection) is a Pro feature.
  const { isPro, openUpgrade } = useBilling();

  const persistedEmoji = watch?.('emoji');
  const persistedBg = watch?.('background_color');

  const [menuAnchor, setMenuAnchor] = useState<{
    mouseX: number;
    mouseY: number;
  } | null>(null);
  const [selectedText, setSelectedText] = useState('');
  const [selectedRange, setSelectedRange] = useState<{
    from: number;
    to: number;
  } | null>(null);
  const [colorAnchor, setColorAnchor] = useState<null | HTMLElement>(null);
  const [iconAnchor, setIconAnchor] = useState<null | HTMLElement>(null);
  const [isAIProcessing, setIsAIProcessing] = useState(false);

  const [aiTaskPreviewData, setAiTaskPreviewData] =
    useState<AITaskPreviewData | null>(null);
  const [isAITaskPreviewOpen, setIsAITaskPreviewOpen] = useState(false);
  const [isCreatingTask, setIsCreatingTask] = useState(false);

  const headerColor: HeaderColor =
    (persistedBg as HeaderColor | undefined) ?? 'none';
  const headerIcon: string = persistedEmoji ?? '';

  const currentBgGradient =
    colorPalette.find((c) => c.color === headerColor)?.gradient || 'none';
  const hasCover = headerColor !== 'none';

  const handleColorClick = (event: React.MouseEvent<HTMLElement>) => {
    setColorAnchor(event.currentTarget);
  };

  const handleIconClick = (event: React.MouseEvent<HTMLElement>) => {
    setIconAnchor(event.currentTarget);
  };

  const handleColorSelect = (color: HeaderColor) => {
    setValue?.('background_color', color === 'none' ? undefined : color, {
      shouldDirty: true,
      shouldValidate: true,
    });
    setColorAnchor(null);
  };

  const handleIconSelect = (iconName: string) => {
    setValue?.('emoji', iconName || undefined, {
      shouldDirty: true,
      shouldValidate: true,
    });
    setIconAnchor(null);
  };

  /**
   * Opens the text actions menu at (menuX, menuY). Without a selection, the
   * actions apply to the paragraph under `paragraphPoint`, which gets
   * selected so it's clear what will change. On a blank line the menu still
   * opens, with its actions disabled.
   */
  const openActionsMenu = (
    menuX: number,
    menuY: number,
    paragraphPoint: { x: number; y: number } | null,
  ) => {
    const editor = markdownEditorRef.current;
    if (!editor) return;
    let target: { text: string; from: number; to: number } | null =
      editor.getSelection();
    if (!target.text.trim()) {
      target = paragraphPoint
        ? editor.selectParagraphAt(paragraphPoint.x, paragraphPoint.y)
        : null;
    }
    setSelectedText(target?.text ?? '');
    setSelectedRange(target ? { from: target.from, to: target.to } : null);
    setMenuAnchor({ mouseX: menuX, mouseY: menuY });
  };

  const handleContextMenu = (event: React.MouseEvent) => {
    if (!markdownEditorRef.current) return;
    event.preventDefault();
    openActionsMenu(event.clientX - 2, event.clientY - 4, {
      x: event.clientX,
      y: event.clientY,
    });
  };

  /** The floating actions button: the menu opens under it, for the
   * selection or else the paragraph the cursor is in. */
  const handleActionsButton = (button: DOMRect) => {
    const editor = markdownEditorRef.current;
    if (!editor) return;
    const { from } = editor.getSelection();
    const caret = editor.coordsAtPos(from);
    openActionsMenu(
      button.left,
      button.bottom + 6,
      caret ? { x: caret.left + 1, y: (caret.top + caret.bottom) / 2 } : null,
    );
  };

  const handleClose = () => {
    setMenuAnchor(null);
  };

  const getLanguageLabel = (code: string) => {
    if (code === 'auto') return 'Detect Language';
    if (code === 'es') return 'Spanish';
    if (code === 'en') return 'English';
    if (code === 'fr') return 'French';
    if (code === 'de') return 'German';
    if (code === 'it') return 'Italian';
    if (code === 'pt') return 'Portuguese';
    return '';
  };

  const handleCreateTask = async () => {
    handleClose();
    if (!isPro) {
      openUpgrade('editor');
      return;
    }
    if (!selectedText) {
      notify.error({
        title: i18n.t('errors.ui.somethingWrong'),
        description: i18n.t('errors.ui.selectTextForTask'),
        duration: 3000,
      });
      return;
    }

    setIsAIProcessing(true);

    const aiPrompt = `You are a helpful productivity assistant. Analyze the selected text and turn it into a clear, actionable task.
    Respond with a single raw JSON object and no extra commentary, matching this schema exactly:
    {
      "title": "Short, action-oriented task title (max 60 chars)",
      "description": "A well-structured task description in rich Markdown. Use ## for sections, **bold** for key terms, - for bullet points, and \`code\` or \`\`\`lang\\n...\`\`\` for code snippets. Make it informative and scannable.",
      "priority": "High" | "Medium" | "Low",
      "duration": "15m" | "30m" | "1h" | "2h"
    }

    Text: "${selectedText}"`;

    const analyzeProcess = async () => {
      if (!user) throw new Error('User not logged in');

      const rawResult = await fetchEditResult(aiPrompt);
      let parsed: {
        title: string;
        description: string;
        priority?: 'High' | 'Medium' | 'Low';
        duration?: string;
      };

      try {
        let cleanText = rawResult.trim();
        if (cleanText.startsWith('```json')) {
          cleanText = cleanText.substring(7);
        } else if (cleanText.startsWith('```')) {
          cleanText = cleanText.substring(3);
        }
        if (cleanText.endsWith('```')) {
          cleanText = cleanText.substring(0, cleanText.length - 3);
        }
        parsed = JSON.parse(cleanText.trim());
      } catch (e) {
        console.warn(
          'AI returned non-JSON task formatting, falling back to manual mapping',
          e,
        );
        parsed = {
          title:
            selectedText.length > 50
              ? selectedText.slice(0, 50) + '...'
              : selectedText,
          description: selectedText,
          priority: 'Medium',
          duration: '30m',
        };
      }

      const estimateTimer = parseDuration(parsed.duration || '30m');
      const priorityLevel =
        parsed.priority === 'High' ? 4 : parsed.priority === 'Low' ? 1 : 2;

      const startDate = new Date();
      const endDate = new Date(
        startDate.getTime() + (estimateTimer || 1800) * 1000,
      );

      const previewData: AITaskPreviewData = {
        title: parsed.title || 'AI Task',
        description: parsed.description || selectedText,
        priority: parsed.priority || 'Medium',
        duration: parsed.duration || '30m',
        startDate,
        endDate,
        priorityLevel,
        estimateTimer,
        category: 'General',
        user_id: user.id || '',
      };

      return previewData;
    };

    try {
      const previewData = await notify.promise(analyzeProcess(), {
        loading: {
          title: 'AI Task Creator',
          description: 'Creating summary & analyzing task...',
        },
        success: {
          title: 'Task summary ready!',
          description: 'Review task details before scheduling.',
          duration: 3000,
        },
        error: {
          title: 'Error creating task summary',
          description: 'Could not generate task with AI.',
        },
      });

      if (previewData) {
        setAiTaskPreviewData(previewData);
        setIsAITaskPreviewOpen(true);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsAIProcessing(false);
    }
  };

  // "Create Canvas Page" first asks for a name and icon, in a popover right
  // under the text it was opened on. That text (and where it sits) is kept
  // for when the canvas is created.
  const [canvasDraft, setCanvasDraft] = useState<{
    sourceText: string;
    range: { from: number; to: number } | null;
    name: string;
    anchor: { top: number; left: number };
  } | null>(null);
  const [isCreatingCanvas, setIsCreatingCanvas] = useState(false);

  const handleGenerateCanvasPage = () => {
    // Below the selection's last line, lined up with where it starts; failing
    // that (the text scrolled out of view), where the menu was opened.
    const editor = markdownEditorRef.current;
    const start = selectedRange && editor?.coordsAtPos(selectedRange.from, 1);
    const end = selectedRange && editor?.coordsAtPos(selectedRange.to, -1);
    const anchor =
      start && end
        ? { top: end.bottom + 6, left: start.left }
        : { top: menuAnchor?.mouseY ?? 0, left: menuAnchor?.mouseX ?? 0 };

    handleClose();
    setCanvasDraft({
      sourceText: selectedText,
      range: selectedRange,
      name: canvasNameFrom(selectedText),
      anchor,
    });
  };

  const handleStartBlankCanvas = (anchor: { top: number; left: number }) => {
    setCanvasDraft({
      sourceText: '',
      range: null,
      name: canvasNameFrom(''),
      anchor,
    });
  };

  const handleCancelCanvasDraft = () => {
    if (!isCreatingCanvas) setCanvasDraft(null);
  };

  // The canvas is created first so its link carries the id the backend gave
  // it: [🎨 Name](#canvas-<id>). The selected text becomes its first card.
  const handleCreateCanvas = async (name: string, icon: string) => {
    if (!canvasDraft) return;
    const { sourceText, range } = canvasDraft;

    let canvas: Canvas | undefined;
    setIsCreatingCanvas(true);
    try {
      // Fetched now, not with the editor: it pulls in Excalidraw
      const { buildInitialCanvasData } = await import('./canvasScene.utils');
      const { data } = await createCanvasMutation({
        variables: {
          input: {
            name,
            icon,
            workspaceId: (watch?.('id') as string | undefined) || null,
            data: buildInitialCanvasData(sourceText, theme),
          },
        },
      });
      canvas = data?.createCanvas;
    } catch (e) {
      const limit = canvasLimitError(e);
      if (limit) {
        setCanvasDraft(null);
        canvasLimitNotice(limit);
        return;
      }
      notify.error({
        title: i18n.t('errors.ui.canvasCreate'),
        description: getFriendlyErrorMessage(e, i18n.t('errors.ui.tryAgain')),
      });
      return;
    } finally {
      setIsCreatingCanvas(false);
    }
    if (!canvas) return;
    setCanvasDraft(null);

    const link = canvasLink(canvas.id, canvas.name, canvas.icon);
    const editor = markdownEditorRef.current;
    if (range && editor) {
      editor.replaceRange(range.from, range.to, `${link}\n`);
    } else if (editor) {
      editor.insertLine(link);
    }

    canvasView.open(canvas.id, canvas.name, canvas.icon);
  };

  const handleConfirmAITask = async (finalData: AITaskPreviewData) => {
    if (!user) return;
    setIsCreatingTask(true);
    try {
      const currentWorkspaceId = watch?.('id');
      const createTaskInput = {
        title: finalData.title || 'AI Task',
        notes: finalData.description || '',
        estimate_timer: finalData.estimateTimer,
        real_timer: 0,
        tags: [],
        deadline: finalData.endDate
          ? finalData.endDate.toISOString()
          : new Date().toISOString(),
        priority_level: finalData.priorityLevel,
        category: finalData.category || 'General',
        color:
          finalData.priority === 'High'
            ? '#ef4444'
            : finalData.priority === 'Low'
              ? '#10b981'
              : '#3b82f6',
        links: [],
        user_id: user.id || '',
        status: 'Backlog',
        use_ai: true,
        workspace_id: currentWorkspaceId || undefined,
      };

      const { data } = await createTaskMutation({
        variables: { createTaskInput },
      });
      // The task lists, the documents and this document, fetched again once.
      await refreshQueries([
        ...TASK_QUERIES,
        ...WORKSPACE_QUERIES,
        'GetWorkspaceById',
      ]);

      if (data?.createTask) {
        const createdTask = data.createTask as unknown as TaskSearchItems;
        if (setValue && watch) {
          const currentTasks =
            (watch('tasks') as TaskSearchItems[] | undefined) || [];
          setValue('tasks', [...currentTasks, createdTask], {
            shouldDirty: true,
          });
          if (!watch('taskId')) {
            setValue('taskId', createdTask.id, { shouldDirty: true });
          }
        }
        notify.success({
          title: 'Task created!',
          description: 'New task has been added to your schedule.',
          duration: 3000,
        });
        setIsAITaskPreviewOpen(false);
        setAiTaskPreviewData(null);
      }
    } catch (e) {
      console.error('Error creating task:', e);
      notify.error({
        title: i18n.t('errors.ui.taskCreate'),
        description: getFriendlyErrorMessage(e, i18n.t('errors.ui.taskSave')),
      });
    } finally {
      setIsCreatingTask(false);
    }
  };

  /** The selection (or the whole code block it's in: a diagram drawn with
   * text characters) rewritten by Lumina as a Mermaid diagram, which the
   * editor draws. */
  const handleConvertToDiagram = async () => {
    handleClose();
    if (!isPro) {
      openUpgrade('editor');
      return;
    }
    const editor = markdownEditorRef.current;
    if (!editor || !selectedRange || !selectedText.trim()) return;
    const block = editor.fencedBlockAt(selectedRange.from);
    const range = block ?? selectedRange;
    const source = block ? block.text : selectedText;

    setIsAIProcessing(true);
    try {
      // A reply that isn't Mermaid fails here, so the toast says so
      const reply = fetchEditResult(diagramPrompt(source)).then((text) => {
        const mermaid = asMermaidBlock(text);
        if (!mermaid) throw new Error('The reply is not a Mermaid diagram');
        return mermaid;
      });
      const diagram = await notify.promise(reply, {
        loading: {
          title: 'Lumina',
          description: i18n.t('editor.textActions.diagramWorking'),
        },
        success: {
          title: i18n.t('editor.textActions.diagramDone'),
          duration: 3000,
        },
        error: {
          title: i18n.t('editor.textActions.diagramFailed'),
        },
      });
      editor.replaceRange(range.from, range.to, diagram);
    } catch (e) {
      console.error(e);
    } finally {
      setIsAIProcessing(false);
    }
  };

  const processTextWithAI = async (action: string) => {
    handleClose();
    if (!isPro) {
      openUpgrade('editor');
      return;
    }
    if (!selectedText || !markdownEditorRef.current) return;

    setIsAIProcessing(true);

    let promptDescription = 'Processing text...';
    let successTitle = 'Text updated';
    let aiPrompt = '';

    if (action === 'grammar') {
      promptDescription = 'Fixing grammar and spelling...';
      successTitle = 'Grammar & spelling fixed';
      aiPrompt = `Fix spelling and grammar in this text. Correct any typos and punctuation errors. Return ONLY the corrected text, with no conversational preamble, quotes, explanations, or introductory text:\n\n${selectedText}`;
    } else if (action === 'summarize') {
      promptDescription = 'Creating summary...';
      successTitle = 'Summary generated';
      aiPrompt = `Summarize the following text concisely using rich Markdown formatting. Use ## headers, ### subheaders, **bold** for key terms, bullet points (-), and \`\`\`code\`\`\` blocks where appropriate to produce a clear and well-structured summary. Return ONLY the formatted Markdown summary, with no conversational preamble, quotes, explanations, or introductory text:\n\n${selectedText}`;
    } else if (action === 'expand') {
      promptDescription = 'Expanding text...';
      successTitle = 'Text expanded';
      aiPrompt = `Expand this text by adding relevant detail and context while preserving the style. Return ONLY the expanded text, with no conversational preamble, quotes, explanations, or introductory text:\n\n${selectedText}`;
    } else if (action === 'shorten') {
      promptDescription = 'Shortening text...';
      successTitle = 'Text condensed';
      aiPrompt = `Condense this text, making it short and punchy. Return ONLY the shortened text, with no conversational preamble, quotes, explanations, or introductory text:\n\n${selectedText}`;
    } else if (action.startsWith('translate_')) {
      const langCode = action.replace('translate_', '');
      const langLabel = getLanguageLabel(langCode);
      promptDescription = `Translating to ${langLabel}...`;
      successTitle = `Translated to ${langLabel}`;
      aiPrompt = `Translate this text to ${langLabel}. Return ONLY the translated text, with no conversational preamble, quotes, explanations, or introductory text:\n\n${selectedText}`;
    } else if (action === 'tone_professional') {
      promptDescription = 'Changing tone to professional...';
      successTitle = 'Tone changed to Professional';
      aiPrompt = `Rewrite this text in a professional, clear, and business-appropriate tone. Return ONLY the rewritten text, with no conversational preamble, quotes, explanations, or introductory text:\n\n${selectedText}`;
    } else if (action === 'tone_casual') {
      promptDescription = 'Changing tone to casual...';
      successTitle = 'Tone changed to Casual';
      aiPrompt = `Rewrite this text in a friendly, casual, and conversational tone. Return ONLY the rewritten text, with no conversational preamble, quotes, explanations, or introductory text:\n\n${selectedText}`;
    }

    try {
      const fetchPromise = fetchEditResult(aiPrompt);

      await notify.promise(fetchPromise, {
        loading: {
          title: 'AI Assistant',
          description: promptDescription,
        },
        success: {
          title: successTitle,
          description: 'The selected text has been updated.',
          duration: 3000,
        },
        error: {
          title: 'AI Processing Error',
          description: 'Could not refine the selected text.',
        },
      });

      const refinedText = await fetchPromise;

      if (action === 'summarize') {
        markdownEditorRef.current.insertAtCursor(refinedText);
      } else if (selectedRange) {
        markdownEditorRef.current.replaceRange(
          selectedRange.from,
          selectedRange.to,
          refinedText,
        );
      } else {
        markdownEditorRef.current.insertAtCursor(refinedText);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsAIProcessing(false);
    }
  };

  return {
    menuAnchor,
    setMenuAnchor,
    selectedText,
    setSelectedText,
    colorAnchor,
    setColorAnchor,
    iconAnchor,
    setIconAnchor,
    headerColor,
    headerIcon,
    currentBgGradient,
    hasCover,
    handleColorClick,
    handleIconClick,
    handleColorSelect,
    handleIconSelect,
    handleContextMenu,
    handleActionsButton,
    handleConvertToDiagram,
    handleClose,
    getLanguageLabel,
    handleCreateTask,
    handleGenerateCanvasPage,
    handleStartBlankCanvas,
    canvasDraft: canvasDraft
      ? { name: canvasDraft.name, anchor: canvasDraft.anchor }
      : null,
    isCreatingCanvas,
    handleCancelCanvasDraft,
    handleCreateCanvas,

    processTextWithAI,
    isAIProcessing,
    aiTaskPreviewData,
    isAITaskPreviewOpen,
    setIsAITaskPreviewOpen,
    handleConfirmAITask,
    isCreatingTask,
  };
};
