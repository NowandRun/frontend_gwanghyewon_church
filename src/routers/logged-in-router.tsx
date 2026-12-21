import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useMe } from '../hooks/useMe';

const LoggedInRouter = () => {
  const location = useLocation();
  const { data, loading, error } = useMe();

  if (loading && !data?.me) {
    return <div>Loading...</div>;
  }

  if (error || !data?.me) {
    return (
      <Navigate
        to="/admin/login"
        replace
        state={{ from: location.pathname }}
      />
    );
  }

  return <Outlet />;
};

export default LoggedInRouter;
