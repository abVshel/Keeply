import { create } from 'zustand';

import {
  createCategory as createCategoryService,
  deleteCategory as deleteCategoryService,
  getAllCategories,
  updateCategory as updateCategoryService,
} from '@/services/categoryService';
import type {
  Category,
  CategoryWithCount,
  CreateCategoryInput,
  UpdateCategoryInput,
} from '@/types';

interface CategoryState {
  categories: CategoryWithCount[];
  isLoading: boolean;
  error: string | null;
  loadCategories: () => Promise<void>;
  createCategory: (input: CreateCategoryInput) => Promise<Category>;
  updateCategory: (id: string, input: UpdateCategoryInput) => Promise<Category>;
  deleteCategory: (id: string) => Promise<void>;
  clearError: () => void;
}

export const useCategoryStore = create<CategoryState>((set, get) => ({
  categories: [],
  isLoading: false,
  error: null,

  loadCategories: async () => {
    set({ isLoading: true, error: null });
    try {
      const categories = await getAllCategories();
      set({ categories, isLoading: false });
    } catch (error) {
      set({
        isLoading: false,
        error: error instanceof Error ? error.message : 'Failed to load categories.',
      });
    }
  },

  createCategory: async (input) => {
    set({ error: null });
    try {
      const created = await createCategoryService(input);
      await get().loadCategories();
      return created;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to create category.';
      set({ error: message });
      throw error;
    }
  },

  updateCategory: async (id, input) => {
    set({ error: null });
    try {
      const updated = await updateCategoryService(id, input);
      await get().loadCategories();
      return updated;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update category.';
      set({ error: message });
      throw error;
    }
  },

  deleteCategory: async (id) => {
    set({ error: null });
    try {
      await deleteCategoryService(id);
      await get().loadCategories();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete category.';
      set({ error: message });
      throw error;
    }
  },

  clearError: () => set({ error: null }),
}));
