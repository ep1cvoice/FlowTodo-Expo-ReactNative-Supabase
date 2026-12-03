import { render, screen } from '@testing-library/react-native';
import TaskFilterBar from '@/features/tasks/components/filters/TaskFilterBar';
import type { Category, Tag } from '@/types';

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

const categories: Category[] = [{ id: 3, name: 'Home', color: '#2563eb', icon: 'Home' }];
const tags: Tag[] = [{ id: 7, name: 'urgent', color: '#dc2626' }];

const firstChildOf = (text: string) => screen.getByText(text).parent?.children[0];

function renderBar() {
  return render(
    <TaskFilterBar
      categories={categories}
      tags={tags}
      selectedCategoryIds={[3]}
      selectedTagIds={[7]}
      onOpen={jest.fn()}
      onClear={jest.fn()}
    />
  );
}

describe('TaskFilterBar active filters', () => {
  it('shows the category icon in each active category chip', async () => {
    await renderBar();

    expect(firstChildOf('Home')).toBe(screen.getByTestId('icon-Home'));
    expect(screen.getByTestId('icon-Home').props.color).toBe('#2563eb');
  });

  it('shows active tag chips as text only', async () => {
    await renderBar();

    expect(screen.getByText('#urgent').parent?.children).toHaveLength(1);
  });
});
