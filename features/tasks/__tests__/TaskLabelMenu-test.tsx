import { render, screen } from '@testing-library/react-native';
import TaskLabelMenu from '@/features/tasks/components/item/taskDetail/TaskLabelMenu';
import { createTaskDetailStyles } from '@/features/tasks/components/item/taskDetail/taskDetailStyles';
import { lightColors } from '@/shared/constants/theme';

jest.mock('@/shared/providers/ThemeContext', () => {
  const { lightColors } = jest.requireActual<typeof import('@/shared/constants/theme')>(
    '@/shared/constants/theme'
  );
  return { useTheme: () => ({ colors: lightColors, isDark: false }) };
});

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

jest.mock('@/shared/ui/SheetFrame', () => ({
  __esModule: true,
  default: ({ visible, children }: { visible: boolean; children: React.ReactNode }) =>
    visible ? children : null,
}));

const styles = createTaskDetailStyles(lightColors, false);

const baseProps = {
  visible: true,
  title: 'Menu',
  selectedIds: [],
  emptyText: '',
  styles,
  onToggle: jest.fn(),
  onClose: jest.fn(),
};

const firstChildOf = (text: string) => screen.getByText(text).parent?.children[0];

describe('TaskLabelMenu', () => {
  it('shows a dot in the item colour next to each tag', async () => {
    await render(
      <TaskLabelMenu
        {...baseProps}
        kind="tag"
        items={[{ id: 1, name: '#urgent', color: '#dc2626' }]}
      />
    );

    expect(firstChildOf('#urgent')).toHaveStyle({ backgroundColor: '#dc2626' });
  });

  it('shows each category icon in its colour and a dashed circle for "no category"', async () => {
    await render(
      <TaskLabelMenu
        {...baseProps}
        kind="category"
        items={[
          { id: null, name: 'No category', color: '#999999' },
          { id: 3, name: 'Home', color: '#2563eb', icon: 'Home' },
          { id: 4, name: 'Old', color: '#9333ea', icon: 'not-an-icon' },
        ]}
      />
    );

    expect(firstChildOf('No category')).toBe(screen.getByTestId('icon-CircleDashed'));
    expect(screen.getByTestId('icon-CircleDashed').props.color).toBe('#999999');
    expect(firstChildOf('Home')).toBe(screen.getByTestId('icon-Home'));
    expect(screen.getByTestId('icon-Home').props.color).toBe('#2563eb');
    // An unknown icon name falls back to the default category icon.
    expect(firstChildOf('Old')).toBe(screen.getByTestId('icon-Briefcase'));
    expect(screen.getByTestId('icon-Briefcase').props.color).toBe('#9333ea');
  });
});
