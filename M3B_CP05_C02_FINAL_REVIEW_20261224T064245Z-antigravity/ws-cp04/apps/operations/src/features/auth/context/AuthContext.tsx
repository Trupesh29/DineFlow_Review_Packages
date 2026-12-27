import { createContext, useCallback, useContext, useMemo, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { DineFlowApiError } from '@dineflow/api-client';
import type { AuthSessionResponse, StaffIdentityDto, StaffLoginInput } from '@dineflow/contracts';
import { opsApi } from '../../../lib/api.ts';

interface AuthContextValue {
  user: StaffIdentityDto | null;
  isLoading: boolean;
  sessionExpired: boolean;
  login: (input: StaffLoginInput) => Promise<AuthSessionResponse>;
  logout: () => Promise<void>;
  handleUnauthorized: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();

  const meQuery = useQuery<AuthSessionResponse | null, DineFlowApiError>({
    queryKey: ['auth', 'me'],
    queryFn: async () => {
      try {
        return await opsApi.getAuthMe();
      } catch (err) {
        if (err instanceof DineFlowApiError && err.status === 401) {
          opsApi.setCsrfToken(null);
          return null;
        }
        throw err;
      }
    },
    retry: false,
    staleTime: 30_000,
  });

  const loginMutation = useMutation({
    mutationFn: async (input: StaffLoginInput) => {
      queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== 'auth' });
      return opsApi.loginStaff(input);
    },
    onSuccess: (session) => {
      queryClient.setQueryData(['auth', 'me'], session);
    },
  });

  const logout = useCallback(async () => {
    try {
      await opsApi.logoutStaff();
    } finally {
      queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== 'auth' });
      queryClient.setQueryData(['auth', 'me'], null);
    }
  }, [queryClient]);

  const handleUnauthorized = useCallback(() => {
    opsApi.setCsrfToken(null);
    queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== 'auth' });
    queryClient.setQueryData(['auth', 'me'], null);
  }, [queryClient]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: meQuery.data?.user ?? null,
      isLoading: meQuery.isLoading,
      sessionExpired: meQuery.data === null && meQuery.isFetchedAfterMount,
      login: loginMutation.mutateAsync,
      logout,
      handleUnauthorized,
    }),
    [meQuery.data, meQuery.isLoading, meQuery.isFetchedAfterMount, loginMutation.mutateAsync, logout, handleUnauthorized],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
