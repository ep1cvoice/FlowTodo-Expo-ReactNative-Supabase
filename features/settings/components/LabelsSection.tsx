import { strings } from '@/shared/lib/strings';
import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { Pencil, Plus, Trash2 } from 'lucide-react-native';
import ConfirmModal from '@/shared/ui/ConfirmModal';
import CategoryIconGlyph from '@/shared/ui/CategoryIconGlyph';
import { useSettingsStyles } from '@/features/settings/components/settingsStyles';
import LabelModal from '@/features/tasks/components/form/LabelModal';
import {
  clampFilterLimit,
  FILTER_LIMIT_DEFAULT,
  FILTER_LIMIT_MAX,
  FILTER_LIMIT_MIN,
} from '@/shared/constants/filterLimits';
import { useAuth } from '@/core/auth/AuthContext';
import { useTasksActions, useTasksState } from '@/features/tasks/TasksContext';
import { useToast } from '@/shared/providers/ToastContext';
import { toastForError } from '@/shared/lib/networkError';
import { useToastedAction } from '@/shared/lib/useToastedAction';
import type { Category, CategoryIcon, Tag } from '@/types';

export default function LabelsSection() {
  const { user, updateProfile } = useAuth();
  const { colors, styles } = useSettingsStyles();
  const { showToast } = useToast();
  const runToasted = useToastedAction();
  const { categories, tags } = useTasksState();
  const { addCategory, addTag, updateCategory, updateTag, deleteCategory, deleteTag } =
    useTasksActions();
  const [filterLimit, setFilterLimit] = useState<string>(
    String(user?.settings?.maxFilterSelections ?? FILTER_LIMIT_DEFAULT)
  );
  const [filterLimitErr, setFilterLimitErr] = useState('');
  const [filterLimitSaving, setFilterLimitSaving] = useState(false);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [showTagModal, setShowTagModal] = useState(false);
  // The label being edited (null = adding a new one). Kept after closing so the modal title
  // does not flip to "Add" while it animates out.
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [editingTag, setEditingTag] = useState<Tag | null>(null);
  const [pendingRemove, setPendingRemove] = useState<
    | { kind: 'category'; id: number; name: string }
    | { kind: 'tag'; id: number; name: string }
    | null
  >(null);

  const handleFilterLimitsSave = async () => {
    setFilterLimitErr('');
    const value = Number(filterLimit);
    if (!Number.isFinite(value) || value < FILTER_LIMIT_MIN || value > FILTER_LIMIT_MAX) {
      setFilterLimitErr(
        strings.settings.labels.filterLimitRange(FILTER_LIMIT_MIN, FILTER_LIMIT_MAX)
      );
      return;
    }

    setFilterLimitSaving(true);
    const next = clampFilterLimit(value);
    const { error } = await updateProfile({ maxFilterSelections: next });
    setFilterLimitSaving(false);

    if (error) {
      showToast(toastForError(error, error), 'error');
      return;
    }
    setFilterLimit(String(next));
    showToast(strings.settings.labels.filterLimitSaved);
  };

  const confirmRemove = async () => {
    if (!pendingRemove) return;
    const current = pendingRemove;
    try {
      if (current.kind === 'category') {
        const result = await runToasted(
          () => deleteCategory(current.id),
          strings.settings.labels.removeCategoryFailed
        );
        if (result.ok) showToast(strings.settings.labels.categoryRemoved);
      } else {
        const result = await runToasted(
          () => deleteTag(current.id),
          strings.settings.labels.removeTagFailed
        );
        if (result.ok) showToast(strings.settings.labels.tagRemoved);
      }
    } finally {
      setPendingRemove(null);
    }
  };

  return (
    <>
      <View style={styles.sectionBody}>
        <Text style={styles.label}>{strings.settings.labels.filterLimit}</Text>
        <Text style={styles.description}>
          {strings.settings.labels.filterLimitDescription(FILTER_LIMIT_MIN, FILTER_LIMIT_MAX)}
        </Text>
        <View style={styles.filterLimitBlock}>
          <View style={styles.filterLimitRow}>
            <Text style={styles.filterLimitLabel}>{strings.settings.labels.maxSelected}</Text>
            <TextInput
              value={filterLimit}
              onChangeText={(val) => {
                if (val === '') return setFilterLimit('');
                if (/^\d{1,2}$/.test(val)) setFilterLimit(val);
              }}
              keyboardType="number-pad"
              style={styles.pomodoroInput}
              placeholderTextColor={colors.textMuted}
            />
            <Pressable
              style={({ pressed, hovered }) => [
                styles.primaryBtn,
                (hovered || pressed) && styles.primaryBtnPressed,
                filterLimitSaving && styles.primaryBtnDisabled,
              ]}
              disabled={filterLimitSaving}
              onPress={handleFilterLimitsSave}
            >
              <Text style={styles.primaryBtnText}>
                {filterLimitSaving ? strings.common.saving : strings.common.save}
              </Text>
            </Pressable>
          </View>
        </View>
        {!!filterLimitErr && <Text style={styles.errorInfo}>{filterLimitErr}</Text>}

        <View style={styles.labelBlock}>
          <View style={styles.labelBlockHeader}>
            <Text style={styles.label}>{strings.common.categories}</Text>
            <Pressable
              style={({ pressed, hovered }) => [
                styles.addLinkBtn,
                (hovered || pressed) && styles.addLinkBtnPressed,
              ]}
              onPress={() => {
                setEditingCategory(null);
                setShowCategoryModal(true);
              }}
            >
              <Plus size={14} color={colors.primary} />
              <Text style={styles.addLinkText}>{strings.settings.labels.addCategory}</Text>
            </Pressable>
          </View>
          {categories.length === 0 ? (
            <Text style={styles.description}>{strings.settings.labels.noCategories}</Text>
          ) : (
            <View style={styles.manageList}>
              {categories.map((cat) => (
                <View key={cat.id} style={styles.manageRow}>
                  <View style={styles.manageRowStart}>
                    <CategoryIconGlyph
                      icon={cat.icon}
                      size={16}
                      strokeWidth={2.2}
                      color={cat.color}
                    />
                    <Text style={styles.manageName} numberOfLines={1}>
                      {cat.name}
                    </Text>
                  </View>
                  <View style={styles.manageActions}>
                    <Pressable
                      onPress={() => {
                        setEditingCategory(cat);
                        setShowCategoryModal(true);
                      }}
                      hitSlop={8}
                      style={({ pressed, hovered }) => [
                        styles.manageEditBtn,
                        (hovered || pressed) && styles.manageEditBtnPressed,
                      ]}
                      accessibilityLabel={strings.settings.labels.editCategory(cat.name)}
                    >
                      <Pencil size={16} color={colors.textSecondary} />
                    </Pressable>
                    <Pressable
                      onPress={() =>
                        setPendingRemove({ kind: 'category', id: cat.id, name: cat.name })
                      }
                      hitSlop={8}
                      style={({ pressed, hovered }) => [
                        styles.manageDeleteBtn,
                        (hovered || pressed) && styles.manageDeleteBtnPressed,
                      ]}
                      accessibilityLabel={`Remove category ${cat.name}`}
                    >
                      <Trash2 size={16} color={colors.red} />
                    </Pressable>
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>

        <View style={styles.labelBlock}>
          <View style={styles.labelBlockHeader}>
            <Text style={styles.label}>{strings.common.tags}</Text>
            <Pressable
              style={({ pressed, hovered }) => [
                styles.addLinkBtn,
                (hovered || pressed) && styles.addLinkBtnPressed,
              ]}
              onPress={() => {
                setEditingTag(null);
                setShowTagModal(true);
              }}
            >
              <Plus size={14} color={colors.primary} />
              <Text style={styles.addLinkText}>{strings.settings.labels.addTag}</Text>
            </Pressable>
          </View>
          {tags.length === 0 ? (
            <Text style={styles.description}>{strings.settings.labels.noTags}</Text>
          ) : (
            <View style={styles.manageList}>
              {tags.map((tag) => (
                <View key={tag.id} style={styles.manageRow}>
                  <View style={styles.manageRowStart}>
                    <View style={[styles.manageDot, { backgroundColor: tag.color }]} />
                    <Text style={styles.manageName} numberOfLines={1}>
                      #{tag.name}
                    </Text>
                  </View>
                  <View style={styles.manageActions}>
                    <Pressable
                      onPress={() => {
                        setEditingTag(tag);
                        setShowTagModal(true);
                      }}
                      hitSlop={8}
                      style={({ pressed, hovered }) => [
                        styles.manageEditBtn,
                        (hovered || pressed) && styles.manageEditBtnPressed,
                      ]}
                      accessibilityLabel={strings.settings.labels.editTag(tag.name)}
                    >
                      <Pencil size={16} color={colors.textSecondary} />
                    </Pressable>
                    <Pressable
                      onPress={() => setPendingRemove({ kind: 'tag', id: tag.id, name: tag.name })}
                      hitSlop={8}
                      style={({ pressed, hovered }) => [
                        styles.manageDeleteBtn,
                        (hovered || pressed) && styles.manageDeleteBtnPressed,
                      ]}
                      accessibilityLabel={`Remove tag ${tag.name}`}
                    >
                      <Trash2 size={16} color={colors.red} />
                    </Pressable>
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>
      </View>
      <ConfirmModal
        visible={pendingRemove !== null}
        title={
          pendingRemove?.kind === 'tag'
            ? strings.settings.labels.removeTagTitle
            : strings.settings.labels.removeCategoryTitle
        }
        message={
          pendingRemove?.kind === 'tag'
            ? strings.settings.labels.removeTagMessage(pendingRemove.name)
            : strings.settings.labels.removeCategoryMessage(pendingRemove?.name ?? '')
        }
        confirmLabel={strings.settings.labels.remove}
        onClose={() => setPendingRemove(null)}
        onConfirm={confirmRemove}
      />
      <LabelModal
        kind="category"
        item={editingCategory}
        visible={showCategoryModal}
        onClose={() => setShowCategoryModal(false)}
        onSave={async (name, color, icon) => {
          const input = { name, color, icon: icon as CategoryIcon };
          const result = await runToasted(
            () =>
              editingCategory ? updateCategory(editingCategory.id, input) : addCategory(input),
            strings.settings.labels.saveCategoryFailed
          );
          if (!result.ok) throw new Error('category save failed');
          showToast(
            editingCategory
              ? strings.settings.labels.categoryUpdated
              : strings.settings.labels.categoryCreated
          );
        }}
      />
      <LabelModal
        kind="tag"
        item={editingTag}
        visible={showTagModal}
        onClose={() => setShowTagModal(false)}
        onSave={async (name, color) => {
          const result = await runToasted(
            () =>
              editingTag ? updateTag(editingTag.id, { name, color }) : addTag({ name, color }),
            strings.settings.labels.saveTagFailed
          );
          if (!result.ok) throw new Error('tag save failed');
          showToast(
            editingTag ? strings.settings.labels.tagUpdated : strings.settings.labels.tagCreated
          );
        }}
      />
    </>
  );
}
