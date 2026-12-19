import { useAuth } from '../context/AuthContext';

export default function PermissionGate({ permission, any, fallback = null, children }) {
  const { has } = useAuth();
  const allowed = permission
    ? has(permission)
    : Array.isArray(any) && any.length > 0
      ? any.some((item) => has(item))
      : true;
  return allowed ? children : fallback;
}
