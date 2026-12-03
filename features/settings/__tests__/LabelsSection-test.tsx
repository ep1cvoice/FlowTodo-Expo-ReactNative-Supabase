import { fireEvent, render, screen } from '@testing-library/react-native';
import LabelsSection from '@/features/settings/components/LabelsSection';
import { strings } from '@/shared/lib/strings';

const mockCategories = [
  { id: 1, name: 'Home', color: '#2563eb', icon: 'Home' },
  { id: 2, name: 'Fitness', color: '#16a34a', icon: 'Dumbbell' },
  { id: 3, name: 'Old', color: '#9333ea', icon: 'not-an-icon' },
];
const mockTags = [{ id: 7, name: 'urgent', color: '#dc2626' }];

const mockActions = {
  addCategory: jest.fn(async () => ({})),
  addTag: jest.fn(async () => ({})),
  updateCategory: jest.fn(async () => ({})),
  updateTag: jest.fn(async () => ({})),
  deleteCategory: jest.fn(),
  deleteTag: jest.fn(),
};
const mockShowToast = jest.fn();
const mockLabelModal = jest.fn();

jest.mock('@/features/tasks/TasksContext', () => ({
  useTasksState: () => ({ categories: mockCategories, tags: mockTags }),
  useTasksActions: () => mockActions,
}));

jest.mock('@/core/auth/AuthContext', () => ({
  useAuth: () => ({ user: null, updateProfile: jest.fn() }),
}));

jest.mock('@/shared/providers/ToastContext', () => ({
  useToast: () => ({ showToast: mockShowToast, hideToast: jest.fn(), toast: null }),
}));

jest.mock('@/shared/lib/useToastedAction', () => ({
  useToastedAction: () => async (action: () => Promise<unknown>) => ({
    ok: true,
    value: await action(),
  }),
}));

jest.mock('@/shared/providers/ThemeContext', () => {
  const { lightColors } = jest.requireActual<typeof import('@/shared/constants/theme')>(
    '@/shared/constants/theme'
  );
  return { useTheme: () => ({ colors: lightColors, isDark: false }) };
});

// Child modals are not under test here; LabelModal only records the props it gets.
jest.mock('@/features/tasks/components/form/LabelModal', () => ({
  __esModule: true,
  default: (props: unknown) => {
    mockLabelModal(props);
    return null;
  },
}));
jest.mock('@/shared/ui/ConfirmModal', () => ({ __esModule: true, default: () => null }));

// Each icon renders a View tagged with its name, so the test can tell icons apart.
jest.mock('lucide-react-native', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return new Proxy(
    {},
    {
      get: (_target, name) =>
        function MockIcon(props: { color?: string }) {
          return <View testID={`icon-${String(name)}`} {...props} />;
        },
    }
  );
});

type ModalProps = {
  kind: 'category' | 'tag';
  visible: boolean;
  item: unknown;
  onSave: (...args: string[]) => Promise<void>;
};

const lastModalProps = (kind: ModalProps['kind']): ModalProps =>
  mockLabelModal.mock.calls.map(([props]) => props as ModalProps).findLast((p) => p.kind === kind)!;

beforeEach(() => {
  jest.clearAllMocks();
});

describe('LabelsSection', () => {
  it('lists categories and tags with their remove buttons', async () => {
    await render(<LabelsSection />);

    expect(screen.getByText('Home')).toBeTruthy();
    expect(screen.getByText('Fitness')).toBeTruthy();
    expect(screen.getByText('#urgent')).toBeTruthy();
    expect(screen.getByLabelText('Remove category Home')).toBeTruthy();
    expect(screen.getByLabelText('Remove tag urgent')).toBeTruthy();
  });

  it('shows each category icon in the category colour', async () => {
    await render(<LabelsSection />);

    expect(screen.getByText('Home').parent?.children[0]).toBe(screen.getByTestId('icon-Home'));
    expect(screen.getByTestId('icon-Home').props.color).toBe('#2563eb');
    expect(screen.getByTestId('icon-Dumbbell').props.color).toBe('#16a34a');
  });

  it('falls back to the default icon when the category icon is unknown', async () => {
    await render(<LabelsSection />);

    const icon = screen.getByText('Old').parent?.children[0];
    expect(icon).toBe(screen.getByTestId('icon-Briefcase'));
    expect(screen.getByTestId('icon-Briefcase').props.color).toBe('#9333ea');
  });

  it('shows a dot in the tag colour next to each tag', async () => {
    await render(<LabelsSection />);

    const tagRowStart = screen.getByText('#urgent').parent;
    expect(tagRowStart?.children[0]).toHaveStyle({ backgroundColor: '#dc2626' });
  });

  it('opens the category modal with the category and saves the changes', async () => {
    await render(<LabelsSection />);

    await fireEvent.press(screen.getByLabelText(strings.settings.labels.editCategory('Home')));
    const props = lastModalProps('category');
    expect(props.visible).toBe(true);
    expect(props.item).toBe(mockCategories[0]);

    await props.onSave('House', '#000000', 'Home');
    expect(mockActions.updateCategory).toHaveBeenCalledWith(1, {
      name: 'House',
      color: '#000000',
      icon: 'Home',
    });
    expect(mockActions.addCategory).not.toHaveBeenCalled();
    expect(mockShowToast).toHaveBeenCalledWith(strings.settings.labels.categoryUpdated);
  });

  it('opens the tag modal with the tag and saves the changes', async () => {
    await render(<LabelsSection />);

    await fireEvent.press(screen.getByLabelText(strings.settings.labels.editTag('urgent')));
    const props = lastModalProps('tag');
    expect(props.visible).toBe(true);
    expect(props.item).toBe(mockTags[0]);

    await props.onSave('later', '#000000');
    expect(mockActions.updateTag).toHaveBeenCalledWith(7, { name: 'later', color: '#000000' });
    expect(mockActions.addTag).not.toHaveBeenCalled();
    expect(mockShowToast).toHaveBeenCalledWith(strings.settings.labels.tagUpdated);
  });

  it('opens an empty modal for "Add category" after an edit', async () => {
    await render(<LabelsSection />);

    await fireEvent.press(screen.getByLabelText(strings.settings.labels.editCategory('Home')));
    await fireEvent.press(screen.getByText(strings.settings.labels.addCategory));
    const props = lastModalProps('category');
    expect(props.item).toBeNull();

    await props.onSave('New', '#000000', 'Star');
    expect(mockActions.addCategory).toHaveBeenCalledWith({
      name: 'New',
      color: '#000000',
      icon: 'Star',
    });
    expect(mockActions.updateCategory).not.toHaveBeenCalled();
  });
});
