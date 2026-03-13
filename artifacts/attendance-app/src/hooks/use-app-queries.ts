import { useQueryClient } from "@tanstack/react-query";
import { 
  useCreateCheckin,
  useUpdateUser,
  useUpdateSettings,
  getGetMyCheckinsQueryKey,
  getGetAllCheckinsQueryKey,
  getGetAllUsersQueryKey,
  getGetSettingsQueryKey
} from "@workspace/api-client-react";

export function useAppMutations() {
  const queryClient = useQueryClient();

  const createCheckin = useCreateCheckin({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetMyCheckinsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetAllCheckinsQueryKey() });
      }
    }
  });

  const updateUser = useUpdateUser({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetAllUsersQueryKey() });
      }
    }
  });

  const updateSettings = useUpdateSettings({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetSettingsQueryKey() });
      }
    }
  });

  return {
    createCheckin,
    updateUser,
    updateSettings
  };
}
