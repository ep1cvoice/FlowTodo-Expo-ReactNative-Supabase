import { fireEvent, render, screen } from '@testing-library/react-native';
import TaskSelectionBar from '@/features/tasks/components/TaskSelectionBar';
import { lightColors } from '@/shared/constants/theme';
import { strings } from '@/shared/lib/strings';
import type { Category } from '@/types';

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

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('@/shared/ui/SheetFrame', () => ({
  __esModule: true,
  default: ({ visible, children }: { visible: boolean; children: React.ReactNode }) =>
    visible ? children : null,
}));
jest.mock('@/shared/ui/ConfirmModal', () => ({ __esModule: true, default: () => null }));

const categories: Category[] = [{ id: 3, name: 'Home', color: '#2563eb', icon: 'Home' }];

const firstChildOf = (text: string) => screen.getByText(text).parent?.children[0];

describe('TaskSelectionBar category picker', () => {
  it('lists "no category" and each category with its icon', async () => {
    const onSetCategory = jest.fn();
    await render(
      <TaskSelectionBar
        count={2}
        categories={categories}
        onCancel={jest.fn()}
        onDuplicate={jest.fn()}
        onSetCategory={onSetCategory}
        onDelete={jest.fn()}
      />
    );

    await fireEvent.press(screen.getByLabelText(strings.tasks.categorySelected));

    expect(firstChildOf(strings.form.noCategory)).toBe(screen.getByTestId('icon-CircleDashed'));
    expect(screen.getByTestId('icon-CircleDashed').props.color).toBe(lightColors.textMuted);
    expect(firstChildOf('Home')).toBe(screen.getByTestId('icon-Home'));
    expect(screen.getByTestId('icon-Home').props.color).toBe('#2563eb');

    await fireEvent.press(screen.getByText('Home'));
    expect(onSetCategory).toHaveBeenCalledWith(3);
  });
});
