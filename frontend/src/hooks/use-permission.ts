import * as React from 'react';
import { useDispatch, useSelector } from 'react-redux';

import { getUserRole, getUserScreens, setUserPermissions } from '@/domains/auth/slice';
import { getErrorMsg } from '@/utils/helpers/get-error-message';
import { useGetMyPermissionsQuery } from '@/domains/role-and-permission/api';

export const usePermission = () => {
  const dispatch = useDispatch();
  const routes = useSelector(getUserScreens);
  const role = useSelector(getUserRole);
  const { data, isLoading, isError, error } = useGetMyPermissionsQuery();

  React.useEffect(() => {
    if (data?.permissions) {
      const { menus, apis, uis } = data.permissions;
      dispatch(
        setUserPermissions({
          menus,
          apis,
          uis
        })
      );
    }
  }, [dispatch, data?.permissions]);

  const doesRouteExist = React.useCallback(
    (route: string) => {
      if (route === 'certificates') {
        return role?.toLowerCase() === 'admin';
      }
      return routes?.some((r) => r.path === route);
    },
    [role, routes]
  );

  const permissionState = React.useMemo(() => {
    return {
      isLoading,
      isError,
      errorMessage: isError ? getErrorMsg(error).message : '',
      hasData: Boolean(data),
      doesRouteExist
    };
  }, [isLoading, isError, error, data, doesRouteExist]);

  return permissionState;
};
