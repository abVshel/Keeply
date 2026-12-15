import { create } from 'zustand';

import {
  createDocument as createDocumentService,
  deleteDocument as deleteDocumentService,
  getDocuments,
  toggleDocumentFavorite as toggleDocumentFavoriteService,
  updateDocument as updateDocumentService,
} from '@/services/documentService';
import { useCategoryStore } from '@/store/useCategoryStore';
import type {
  CreateDocumentInput,
  DocumentQueryFilter,
  DocumentSortOption,
  DocumentStatus,
  DocumentWithMeta,
  FileTypeFilter,
  UpdateDocumentInput,
} from '@/types';
import { calculateDocumentStatus, getDaysUntilExpiration } from '@/utils/expirationHelper';

interface DocumentState {
  /** Master unfiltered list used by Dashboard stats, Taskbar badge, and Alerts center. */
  allDocuments: DocumentWithMeta[];
  /** Filtered & sorted list used by Vault explorer. */
  documents: DocumentWithMeta[];
  selectedCategoryId: string | null;
  searchQuery: string;
  fileTypeFilter: FileTypeFilter;
  statusFilter: DocumentStatus | 'all';
  favoritesOnly: boolean;
  sortBy: DocumentSortOption;
  isLoading: boolean;
  error: string | null;

  loadDocuments: (overrideFilter?: DocumentQueryFilter) => Promise<void>;
  addDocument: (input: CreateDocumentInput) => Promise<DocumentWithMeta>;
  updateDocument: (id: string, input: UpdateDocumentInput) => Promise<DocumentWithMeta>;
  deleteDocument: (id: string) => Promise<void>;
  toggleFavorite: (id: string) => Promise<DocumentWithMeta>;
  refreshStatuses: () => void;

  setSelectedCategoryId: (categoryId: string | null) => void;
  setSearchQuery: (query: string) => void;
  setFileTypeFilter: (fileType: FileTypeFilter) => void;
  setStatusFilter: (status: DocumentStatus | 'all') => void;
  setFavoritesOnly: (favoritesOnly: boolean) => void;
  setSortBy: (sortBy: DocumentSortOption) => void;
  resetFilters: () => void;
  clearError: () => void;
}

export const useDocumentStore = create<DocumentState>((set, get) => ({
  allDocuments: [],
  documents: [],
  selectedCategoryId: null,
  searchQuery: '',
  fileTypeFilter: 'all',
  statusFilter: 'all',
  favoritesOnly: false,
  sortBy: 'created_desc',
  isLoading: false,
  error: null,

  loadDocuments: async (overrideFilter) => {
    const state = get();
    const filter: DocumentQueryFilter = {
      categoryId:
        overrideFilter?.categoryId !== undefined
          ? overrideFilter.categoryId
          : state.selectedCategoryId,
      searchQuery:
        overrideFilter?.searchQuery !== undefined
          ? overrideFilter.searchQuery
          : state.searchQuery,
      fileType: overrideFilter?.fileType ?? state.fileTypeFilter,
      status: overrideFilter?.status ?? state.statusFilter,
      favoritesOnly: overrideFilter?.favoritesOnly ?? state.favoritesOnly,
      sortBy: overrideFilter?.sortBy ?? state.sortBy,
    };

    set({ isLoading: true, error: null });
    try {
      const [filteredDocs, masterDocs] = await Promise.all([
        getDocuments(filter),
        getDocuments({ sortBy: 'created_desc' }),
      ]);
      set({
        documents: filteredDocs,
        allDocuments: masterDocs,
        isLoading: false,
      });
    } catch (error) {
      set({
        isLoading: false,
        error: error instanceof Error ? error.message : 'Failed to load documents.',
      });
    }
  },

  addDocument: async (input) => {
    set({ error: null });
    try {
      const created = await createDocumentService(input);
      await Promise.all([
        get().loadDocuments(),
        useCategoryStore.getState().loadCategories(),
      ]);
      return created;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to save document.';
      set({ error: message });
      throw error;
    }
  },

  updateDocument: async (id, input) => {
    set({ error: null });
    try {
      const updated = await updateDocumentService(id, input);
      await Promise.all([
        get().loadDocuments(),
        useCategoryStore.getState().loadCategories(),
      ]);
      return updated;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update document.';
      set({ error: message });
      throw error;
    }
  },

  deleteDocument: async (id) => {
    set({ error: null });
    try {
      await deleteDocumentService(id);
      set((state) => ({
        documents: state.documents.filter((doc) => doc.id !== id),
        allDocuments: state.allDocuments.filter((doc) => doc.id !== id),
      }));
      await useCategoryStore.getState().loadCategories();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete document.';
      set({ error: message });
      throw error;
    }
  },

  toggleFavorite: async (id) => {
    set({ error: null });
    try {
      const updated = await toggleDocumentFavoriteService(id);
      set((state) => {
        const nextFiltered = state.documents.map((doc) => (doc.id === id ? updated : doc));
        const nextMaster = state.allDocuments.map((doc) => (doc.id === id ? updated : doc));
        return {
          allDocuments: nextMaster,
          documents: state.favoritesOnly
            ? nextFiltered.filter((doc) => doc.is_favorite)
            : nextFiltered,
        };
      });
      return updated;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update favorite.';
      set({ error: message });
      throw error;
    }
  },

  refreshStatuses: () => {
    const now = new Date();
    const recompute = (doc: DocumentWithMeta): DocumentWithMeta => ({
      ...doc,
      status: calculateDocumentStatus(doc.expiration_date, doc.reminder_days, now),
      days_until_expiration: getDaysUntilExpiration(doc.expiration_date, now),
    });
    set((state) => ({
      documents: state.documents.map(recompute),
      allDocuments: state.allDocuments.map(recompute),
    }));
  },

  setSelectedCategoryId: (selectedCategoryId) => set({ selectedCategoryId }),
  setSearchQuery: (searchQuery) => set({ searchQuery }),
  setFileTypeFilter: (fileTypeFilter) => set({ fileTypeFilter }),
  setStatusFilter: (statusFilter) => set({ statusFilter }),
  setFavoritesOnly: (favoritesOnly) => set({ favoritesOnly }),
  setSortBy: (sortBy) => set({ sortBy }),

  resetFilters: () =>
    set({
      selectedCategoryId: null,
      searchQuery: '',
      fileTypeFilter: 'all',
      statusFilter: 'all',
      favoritesOnly: false,
      sortBy: 'created_desc',
    }),

  clearError: () => set({ error: null }),
}));
