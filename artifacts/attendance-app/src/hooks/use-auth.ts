import { useQueryClient } from "@tanstack/react-query";
import { 
  useGetMe, 
  useLogin, 
  useLogout, 
  useRegister, 
  getGetMeQueryKey 
} from "@workspace/api-client-react";

export function useAuth() {
  const queryClient = useQueryClient();
  const result = useGetMe({ 
    query: { 
      retry: false,
      staleTime: 5 * 60 * 1000,
      refetchOnMount: true,
    } 
  });

  const isLoading = result.isFetching && !result.isFetchedAfterMount && result.data === undefined && !result.isError;

  const login = useLogin({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
      }
    }
  });

  const register = useRegister({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
      }
    }
  });

  const logout = useLogout({
    mutation: {
      onSuccess: () => {
        queryClient.setQueryData(getGetMeQueryKey(), null);
        queryClient.clear();
      }
    }
  });

  return {
    user: result.isError ? undefined : result.data,
    isLoading,
    error: result.error,
    login,
    register,
    logout
  };
}
