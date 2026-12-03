import { encryptedColumns } from '@/core/crypto/encryptedColumns';
import { mapCategory, mapTag } from '@/features/tasks/lib/taskMappers';
import { encryptTaskFields } from '@/features/tasks/lib/encryptTaskFields';
import type { AddCategoryInput, AddTagInput } from '@/features/tasks/lib/types';
import { supabase } from '@/core/supabase/client';
import type { Category, Tag } from '@/types';

export async function insertEncryptedTask(options: {
  userId: string;
  dek: Uint8Array;
  title: string;
  description: string;
  categoryId: number | null;
  tagIds: number[];
  scheduled: string | null;
  sortOrder: number;
}): Promise<number> {
  const enc = await encryptTaskFields(options.dek, options.title, options.description);

  const { data, error } = await supabase
    .from('tasks')
    .insert({
      user_id: options.userId,
      category_id: options.categoryId,
      sort_order: options.sortOrder,
      scheduled: options.scheduled,
      ...enc,
    })
    .select('id')
    .single();

  if (error) throw error;

  if (options.tagIds.length > 0) {
    const { error: tagError } = await supabase.from('task_tags').insert(
      options.tagIds.map((tag_id) => ({ task_id: data.id, tag_id }))
    );
    if (tagError) throw tagError;
  }

  return Number(data.id);
}

export async function updateEncryptedTask(options: {
  userId: string;
  dek: Uint8Array;
  id: number;
  title: string;
  description: string;
  categoryId: number | null;
  tagIds: number[];
}) {
  const enc = await encryptTaskFields(options.dek, options.title, options.description);

  // Single RPC => task update and tag replacement commit or roll back together.
  const { error } = await supabase.rpc('update_task_with_tags', {
    p_task_id: options.id,
    p_category_id: options.categoryId,
    p_title_enc: enc.title_enc,
    p_title_iv: enc.title_iv,
    p_description_enc: enc.description_enc,
    p_description_iv: enc.description_iv,
    p_tag_ids: options.tagIds,
  });

  if (error) throw error;
}

export async function insertEncryptedCategory(
  userId: string,
  dek: Uint8Array,
  input: AddCategoryInput
): Promise<Category> {
  const { data, error } = await supabase
    .from('categories')
    .insert({
      user_id: userId,
      color: input.color,
      icon: String(input.icon),
      ...(await encryptedColumns(dek, 'name', input.name, { hash: true })),
    })
    .select('*')
    .single();

  if (error) throw error;
  return mapCategory(data, dek);
}

export async function insertEncryptedTag(
  userId: string,
  dek: Uint8Array,
  input: AddTagInput
): Promise<Tag> {
  const { data, error } = await supabase
    .from('tags')
    .insert({
      user_id: userId,
      color: input.color,
      ...(await encryptedColumns(dek, 'name', input.name, { hash: true })),
    })
    .select('*')
    .single();

  if (error) throw error;
  return mapTag(data, dek);
}

export async function updateEncryptedCategory(
  userId: string,
  dek: Uint8Array,
  id: number,
  input: AddCategoryInput
): Promise<Category> {
  const { data, error } = await supabase
    .from('categories')
    .update({
      color: input.color,
      icon: String(input.icon),
      ...(await encryptedColumns(dek, 'name', input.name, { hash: true })),
    })
    .eq('id', id)
    .eq('user_id', userId)
    .select('*')
    .single();

  if (error) throw error;
  return mapCategory(data, dek);
}

export async function updateEncryptedTag(
  userId: string,
  dek: Uint8Array,
  id: number,
  input: AddTagInput
): Promise<Tag> {
  const { data, error } = await supabase
    .from('tags')
    .update({
      color: input.color,
      ...(await encryptedColumns(dek, 'name', input.name, { hash: true })),
    })
    .eq('id', id)
    .eq('user_id', userId)
    .select('*')
    .single();

  if (error) throw error;
  return mapTag(data, dek);
}

export async function deleteCategoryForUser(userId: string, id: number) {
  const { error } = await supabase.from('categories').delete().eq('id', id).eq('user_id', userId);
  if (error) throw error;
}

export async function deleteTagForUser(userId: string, id: number) {
  const { error } = await supabase.from('tags').delete().eq('id', id).eq('user_id', userId);
  if (error) throw error;
}

export async function setTaskScheduledRow(
  userId: string,
  id: number,
  scheduled: string | null
) {
  const { error } = await supabase
    .from('tasks')
    .update({ scheduled })
    .eq('id', id)
    .eq('user_id', userId);
  if (error) throw error;
}

/** `done` is derived from `completed_at` by the database, so only that column is written. */
export async function setTaskCompletedAtRow(
  userId: string,
  id: number,
  completedAt: string | null
) {
  const { error } = await supabase
    .from('tasks')
    .update({ completed_at: completedAt })
    .eq('id', id)
    .eq('user_id', userId);
  if (error) throw error;
}

export async function deleteTaskForUser(userId: string, id: number) {
  const { error } = await supabase.from('tasks').delete().eq('id', id).eq('user_id', userId);
  if (error) throw error;
}

export async function deleteTasksByDone(userId: string, done: boolean) {
  const { error } = await supabase.from('tasks').delete().eq('user_id', userId).eq('done', done);
  if (error) throw error;
}

export async function updateTaskSortOrders(
  _userId: string,
  items: { id: number; sortOrder: number }[]
) {
  if (items.length === 0) return;
  const { error } = await supabase.rpc('reorder_tasks', {
    p_items: items.map(({ id, sortOrder }) => ({ id, sort_order: sortOrder })),
  });
  if (error) throw error;
}
