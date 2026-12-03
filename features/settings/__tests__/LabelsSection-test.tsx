import { render, screen } from '@testing-library/react-native';
import LabelsSection from '@/features/settings/components/LabelsSection';

const mockCategories = [
  { id: 1, name: 'Home', color: '#2563eb', icon: 'Home' },
  { id: 2, name: 'Fitness', color: '#16a34a', icon: 'Dumbbell' },
  { id: 3, name: 'Old', color: '#9333ea', icon: 'not-an-icon' },
];
const mockTags = [{ id: 7, name: 'urgent', color: '#dc2626' }];

jest.mock('@/features/tasks/TasksContext', () => ({
  useTasksState: () => ({ categories: mockCategories, tags: mockTags }),
  useTasksActions: () => ({
    addCategory: jest.fn(),
    addTag: jest.fn(),
    deleteCategory: jest.fn(),
    deleteTag: jest.fn(),
  }),
}));

jest.mock('@/core/auth/AuthContext', () => ({
  useAuth: () => ({ user: null, updateProfile: jest.fn() }),
}));

jest.mock('@/shared/providers/ToastContext', () => ({
  useToast: () => ({ showToast: jest.fn(), hideToast: jest.fn(), toast: null }),
}));

jest.mock('@/shared/lib/useToastedAction', () => ({ useToastedAction: () => jest.fn() }));

jest.mock('@/shared/providers/ThemeContext', () => {
  const { lightColors } = jest.requireActual<typeof import('@/shared/constants/theme')>(
    '@/shared/constants/theme'
  );
  return { useTheme: () => ({ colors: lightColors, isDark: false }) };
});

// Child modals are not under test here.
jest.mock('@/features/tasks/components/form/LabelModal', () => ({
  __esModule: true,
  default: () => null,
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
});
