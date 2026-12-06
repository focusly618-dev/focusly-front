import { beforeAll, describe, expect, it, vi } from 'vitest';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import i18n from '@/i18n';
import { CreateDocumentModal } from '@/pages/Workspace/components/Library/modals/CreateDocumentModal/CreateDocumentModal';
import type { NewDocumentInput } from '@/pages/Workspace/components/Library/modals/CreateDocumentModal/CreateDocumentModal.types';

// The real picker is a large lazy grid; one emoji is enough to pick.
vi.mock('emoji-picker-react', () => ({
  default: ({
    onEmojiClick,
  }: {
    onEmojiClick: (data: { emoji: string }) => void;
  }) => (
    <button type="button" onClick={() => onEmojiClick({ emoji: '🦊' })}>
      pick fox
    </button>
  ),
}));

const projects = [
  { id: 'p1', name: 'Marketing', color: '#3b82f6' },
  { id: 'p2', name: 'Focusly App', color: '#22c55e' },
];

const open = (
  onCreate: (input: NewDocumentInput) => Promise<void> = vi.fn(async () => {}),
  defaultGroupId: string | null = 'p2',
) => {
  const onClose = vi.fn();
  render(
    <CreateDocumentModal
      open
      onClose={onClose}
      onCreate={onCreate}
      projects={projects}
      defaultGroupId={defaultGroupId}
    />,
  );
  return { onCreate, onClose };
};

const titleInput = () =>
  screen.getByRole('textbox', {
    name: i18n.t('createDocumentModal.nameLabel'),
  });
const createButton = () =>
  screen.getByRole('button', { name: i18n.t('createDocumentModal.create') });
const typeTitle = (value: string) =>
  fireEvent.change(titleInput(), { target: { value } });

beforeAll(async () => {
  await i18n.changeLanguage('es');
});

describe('CreateDocumentModal', () => {
  it('needs a title before it creates anything', () => {
    open();
    expect(createButton()).toBeDisabled();
    typeTitle('   ');
    expect(createButton()).toBeDisabled();
    typeTitle('Plan Q1');
    expect(createButton()).toBeEnabled();
  });

  it('the preview card shows the title and the project', () => {
    open();
    typeTitle('Plan de lanzamiento');
    expect(screen.getByText('Plan de lanzamiento')).toBeInTheDocument();
    // In the preview and as the chosen project
    expect(screen.getAllByText('Focusly App').length).toBeGreaterThan(0);
  });

  it('creates with the defaults: a document icon, no cover, this project', async () => {
    const { onCreate } = open();
    typeTitle('  Plan Q1  ');
    fireEvent.click(createButton());
    await waitFor(() =>
      expect(onCreate).toHaveBeenCalledWith({
        title: 'Plan Q1',
        emoji: '📄',
        background_color: undefined,
        groupId: 'p2',
      }),
    );
  });

  it('creates with the icon and cover picked', async () => {
    const { onCreate } = open();
    typeTitle('Ideas');
    fireEvent.click(
      screen.getByRole('button', {
        name: i18n.t('createDocumentModal.iconOption', { emoji: '🚀' }),
      }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Aurora' }));
    expect(screen.getByRole('button', { name: 'Aurora' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    fireEvent.click(createButton());
    await waitFor(() =>
      expect(onCreate).toHaveBeenCalledWith(
        expect.objectContaining({ emoji: '🚀', background_color: 'aurora' }),
      ),
    );
  });

  it('any emoji can come from the full picker, and the icon can be removed', async () => {
    const { onCreate } = open();
    typeTitle('Zorro');
    fireEvent.click(
      screen.getByRole('button', {
        name: i18n.t('createDocumentModal.moreIcons'),
      }),
    );
    fireEvent.click(await screen.findByText('pick fox'));
    fireEvent.click(createButton());
    await waitFor(() =>
      expect(onCreate).toHaveBeenLastCalledWith(
        expect.objectContaining({ emoji: '🦊' }),
      ),
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: i18n.t('createDocumentModal.removeIcon'),
      }),
    );
    fireEvent.click(createButton());
    await waitFor(() =>
      expect(onCreate).toHaveBeenLastCalledWith(
        expect.objectContaining({ emoji: undefined }),
      ),
    );
  });

  it('a document can go in another project, or in none', async () => {
    const { onCreate } = open();
    typeTitle('Suelto');
    fireEvent.mouseDown(screen.getByRole('combobox'));
    const list = within(screen.getByRole('listbox'));
    fireEvent.click(
      list.getByRole('option', {
        name: i18n.t('createDocumentModal.noProject'),
      }),
    );
    fireEvent.click(createButton());
    await waitFor(() =>
      expect(onCreate).toHaveBeenCalledWith(
        expect.objectContaining({ groupId: undefined }),
      ),
    );
  });

  it('Enter in the title creates it', async () => {
    const { onCreate } = open();
    typeTitle('Rápido');
    fireEvent.submit(titleInput().closest('form')!);
    await waitFor(() => expect(onCreate).toHaveBeenCalledTimes(1));
  });

  it('when it fails, says so and stays open to try again', async () => {
    const onCreate = vi.fn(async () => {
      throw new Error('boom');
    });
    const { onClose } = open(onCreate);
    typeTitle('Plan');
    fireEvent.click(createButton());
    expect(
      await screen.findByText(i18n.t('createDocumentModal.error')),
    ).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    expect(createButton()).toBeEnabled();
  });
});
