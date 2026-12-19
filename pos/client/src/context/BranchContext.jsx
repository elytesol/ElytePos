import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../api';
import { useAuth } from './AuthContext';

const BRANCH_KEY = 'elytepos_branch';

const BranchContext = createContext(null);

function readStoredBranch() {
  try {
    const raw = localStorage.getItem(BRANCH_KEY);
    if (raw === null || raw === '' || raw === undefined) return null;
    if (raw === 'all') return 'all';
    const value = Number(raw);
    return Number.isFinite(value) ? value : null;
  } catch {
    return null;
  }
}

function storeBranch(value) {
  try {
    localStorage.setItem(BRANCH_KEY, value === 'all' ? 'all' : String(value));
  } catch {
    /* storage unavailable */
  }
}

export function BranchProvider({ children }) {
  const { user } = useAuth();
  const canViewAll = Boolean(user?.canManageAllBranches);

  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(false);
  const [branchId, setBranchIdState] = useState(() => (
    canViewAll ? (readStoredBranch() ?? 'all') : (user?.branchId ?? null)
  ));

  const refresh = useCallback(async () => {
    if (!canViewAll) {
      setBranches([]);
      setLoading(false);
      return [];
    }
    setLoading(true);
    try {
      const res = await api.get('/branches');
      const rows = Array.isArray(res?.data) ? res.data : [];
      setBranches(rows);
      return rows;
    } catch {
      setBranches([]);
      return [];
    } finally {
      setLoading(false);
    }
  }, [canViewAll]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Keep the active branch tied to the signed-in user's permissions/account.
  useEffect(() => {
    if (canViewAll) {
      setBranchIdState(readStoredBranch() ?? 'all');
    } else {
      setBranchIdState(user?.branchId ?? null);
    }
  }, [canViewAll, user?.id, user?.branchId]);

  const setBranchId = useCallback((next) => {
    if (!canViewAll) return;
    const value = next === 'all' || next === '' || next === null || next === undefined ? 'all' : Number(next);
    setBranchIdState(value);
    storeBranch(value);
  }, [canViewAll]);

  // Drop a stale stored branch if it no longer exists.
  useEffect(() => {
    if (!canViewAll || loading || branches.length === 0) return;
    if (branchId !== 'all' && !branches.some((branch) => Number(branch.id) === Number(branchId))) {
      setBranchId('all');
    }
  }, [canViewAll, loading, branches, branchId, setBranchId]);

  const selectedBranchName = useMemo(() => {
    if (!canViewAll) return user?.branchName || 'Your branch';
    if (branchId === 'all') return 'All branches';
    return branches.find((branch) => Number(branch.id) === Number(branchId))?.name || 'Selected branch';
  }, [canViewAll, branchId, branches, user?.branchName]);

  const value = useMemo(() => ({
    branches,
    branchId,
    setBranchId,
    selectedBranchName,
    canViewAll,
    loading,
    refresh
  }), [branches, branchId, setBranchId, selectedBranchName, canViewAll, loading, refresh]);

  return <BranchContext.Provider value={value}>{children}</BranchContext.Provider>;
}

export function useBranch() {
  const context = useContext(BranchContext);
  if (!context) throw new Error('useBranch must be used inside BranchProvider');
  return context;
}
