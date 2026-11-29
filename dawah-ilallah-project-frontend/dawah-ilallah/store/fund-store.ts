import { create } from 'zustand';
import { FundAccount, PendingTransaction, User } from '@/types/fund';

interface FundStore {
    currentUser: User | null;
    fundAccounts: FundAccount[];
    pendingTransactions: PendingTransaction[];
    selectedFundId: string | null;

    // Transaction filters
    searchQuery: string;
    branchFilter: string;
    statusFilter: string;
    actionTypeFilter: string;
    sortField: keyof PendingTransaction;
    sortOrder: 'asc' | 'desc';
    currentPage: number;
    rowsPerPage: number;

    // Actions
    setCurrentUser: (user: User) => void;
    setFundAccounts: (accounts: FundAccount[]) => void;
    setPendingTransactions: (transactions: PendingTransaction[]) => void;
    setSelectedFundId: (id: string | null) => void;

    // Filter actions
    setSearchQuery: (query: string) => void;
    setBranchFilter: (branch: string) => void;
    setStatusFilter: (status: string) => void;
    setActionTypeFilter: (type: string) => void;
    setSortField: (field: keyof PendingTransaction) => void;
    setSortOrder: (order: 'asc' | 'desc') => void;
    setCurrentPage: (page: number) => void;
    setRowsPerPage: (rows: number) => void;

    // Transaction actions
    updateTransaction: (id: string, updates: Partial<PendingTransaction>) => void;
    addFundAccount: (account: FundAccount) => void;
    addTransaction: (transaction: PendingTransaction) => void;
}

export const useFundStore = create<FundStore>((set) => ({
    currentUser: null,
    fundAccounts: [],
    pendingTransactions: [],
    selectedFundId: null,

    searchQuery: '',
    branchFilter: 'all',
    statusFilter: 'all',
    actionTypeFilter: 'all',
    sortField: 'requestedDate',
    sortOrder: 'desc',
    currentPage: 1,
    rowsPerPage: 10,

    setCurrentUser: (user) => set({ currentUser: user }),
    setFundAccounts: (accounts) => set({ fundAccounts: accounts }),
    setPendingTransactions: (transactions) => set({ pendingTransactions: transactions }),
    setSelectedFundId: (id) => set({ selectedFundId: id, currentPage: 1 }),

    setSearchQuery: (query) => set({ searchQuery: query, currentPage: 1 }),
    setBranchFilter: (branch) => set({ branchFilter: branch, currentPage: 1 }),
    setStatusFilter: (status) => set({ statusFilter: status, currentPage: 1 }),
    setActionTypeFilter: (type) => set({ actionTypeFilter: type, currentPage: 1 }),
    setSortField: (field) => set({ sortField: field }),
    setSortOrder: (order) => set({ sortOrder: order }),
    setCurrentPage: (page) => set({ currentPage: page }),
    setRowsPerPage: (rows) => set({ rowsPerPage: rows, currentPage: 1 }),

    // Update a single transaction in the local list (used after approve/reject API calls)
    updateTransaction: (id, updates) => set((state) => ({
        pendingTransactions: state.pendingTransactions.map(t =>
            t.id === id ? { ...t, ...updates } : t
        ),
    })),

    // Prepend a newly created fund account to the list
    addFundAccount: (account) => set((state) => ({
        fundAccounts: [account, ...state.fundAccounts],
    })),

    // Prepend a newly created transaction to the list
    addTransaction: (transaction) => set((state) => ({
        pendingTransactions: [transaction, ...state.pendingTransactions],
    })),
}));