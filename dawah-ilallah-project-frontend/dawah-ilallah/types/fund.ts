export type UserRole = 'super_admin' | 'admin';

export type TransactionStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';

export type TransactionType = 'add_balance' | 'other';

export interface Branch {
    id: string;
    name: string;
    city: string;
    balance: number;
    createdAt: string;
}

export interface FundAccount {
    id: string;
    branchId: string;
    branchName: string;
    balance: number;
    createdAt: string;
}

export interface PendingTransaction {
    id: string;
    branchId: string;
    branchName: string;
    actionType: TransactionType;
    actionTypeLabel: string;
    amount: number;
    requestedBy: string;
    requestedById: string;
    status: TransactionStatus;
    requestedDate: string;
    description?: string;
    approvedBy?: string;
    approvedDate?: string;
}

export interface User {
    id: string;
    name: string;
    email: string;
    role: UserRole;
    branchId?: string; // Only for admin role
}