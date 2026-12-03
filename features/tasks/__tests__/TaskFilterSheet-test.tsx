import { render, screen } from '@testing-library/react-native';
import TaskFilterSheet from '@/features/tasks/components/filters/TaskFilterSheet';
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

jest.mock('@/shared/ui/SheetFrame', () => ({
  __esModule: true,
  default: ({ visible, children }: { visible: boolean; children: React.ReactNode }) =>
    visible ? children : null,
}));

const categories: Category[] = [{ id: 3, name: 'Home', color: '#2563eb', icon: 'Home' }];
const tags: Tag[] = [{ id: 7, name: 'urgent', color: '#dc2626' }];

const firstChildOf = (text: string) => screen.getByText(text).parent?.children[0];

function renderSheet() {
  return render(
    <TaskFilterSheet
      visible
      categories={categories}
      tags={tags}
      selectedCategoryIds={[]}
      selectedTagIds={[]}
      maxFilterSelections={5}
      onClearCategories={jest.fn()}
      onToggleCategory={jest.fn()}
      onClearTags={jest.fn()}
      onToggleTag={jest.fn()}
      onClear={jest.fn()}
      onClose={jest.fn()}
    />
  );
}

describe('TaskFilterSheet', () => {
  it('shows the category icon in each category chip', async () => {
    await renderSheet();

    expect(firstChildOf('Home')).toBe(screen.getByTestId('icon-Home'));
    expect(screen.getByTestId('icon-Home').props.color).toBe('#2563eb');
  });

  it('shows tag chips as text only', async () => {
    await renderSheet();

    expect(screen.getByText('#urgent').parent?.children).toHaveLength(1);
  });
});
