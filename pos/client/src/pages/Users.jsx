import { useEffect, useState } from 'react';
import { KeyRound, Pencil, Plus, Search, Shield, Trash2, UserCog } from 'lucide-react';
import { api, formatDateTime } from '../api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import Spinner from '../components/Spinner';
import { StatusBadge } from '../components/Badges';

const EMPTY_USER = { username: '', full_name: '', email: '', phone: '', role_id: '', branch_id: '', password: '', is_active: true };
const EMPTY_ROLE = { name: '', description: '', permissions: [] };

function roleLabel(name) {
  const value = String(name || '').trim();
  if (!value) return '—';
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function groupPermissions(permissions) {
  const groups = {};
  permissions.filter((permission) => permission !== '*').forEach((permission) => {
    const [group] = permission.split('.');
    if (!groups[group]) groups[group] = [];
    groups[group].push(permission);
  });
  return Object.entries(groups).map(([name, items]) => ({ name, items }));
}

export default function Users() {
  const toast = useToast();
  const { user: currentUser, has, refresh: refreshAuth } = useAuth();
  const [tab, setTab] = useState('users');
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [branches, setBranches] = useState([]);
  const [availablePermissions, setAvailablePermissions] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [userModal, setUserModal] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [userForm, setUserForm] = useState(EMPTY_USER);
  const [roleModal, setRoleModal] = useState(false);
  const [editingRole, setEditingRole] = useState(null);
  const [roleForm, setRoleForm] = useState(EMPTY_ROLE);
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState(null);

  const loadUsers = () => {
    let active = true;
    setLoading(true);
    api.get('/users', { limit: 200 })
      .then((res) => { if (active) setUsers(res.data || []); })
      .catch((err) => { if (active) toast.error(err.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  };

  const loadRoles = () => {
    let active = true;
    setLoading(true);
    api.get('/roles')
      .then((res) => {
        if (!active) return;
        setRoles(res.data || []);
        setAvailablePermissions(res.availablePermissions || []);
      })
      .catch((err) => { if (active) toast.error(err.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  };

  useEffect(() => { if (tab === 'users') loadUsers(); else loadRoles(); }, [tab]);

  useEffect(() => {
    let active = true;
    api.get('/branches')
      .then((res) => { if (active) setBranches(Array.isArray(res?.data) ? res.data : []); })
      .catch(() => { if (active) setBranches([]); });
    return () => { active = false; };
  }, []);

  const openNewUser = () => {
    setEditingUser(null);
    setUserForm({
      ...EMPTY_USER,
      role_id: roles[0]?.id ? String(roles[0].id) : '',
      branch_id: String(currentUser?.branchId || branches[0]?.id || '')
    });
    setUserModal(true);
  };
  const openEditUser = (user) => {
    setEditingUser(user);
    setUserForm({
      username: user.username, full_name: user.full_name || '', email: user.email || '', phone: user.phone || '',
      role_id: String(user.role_id), branch_id: String(user.branch_id || currentUser?.branchId || ''),
      password: '', is_active: Boolean(user.is_active)
    });
    setUserModal(true);
  };
  const openNewRole = () => { setEditingRole(null); setRoleForm({ ...EMPTY_ROLE, permissions: [] }); setRoleModal(true); };
  const openEditRole = (role) => {
    setEditingRole(role);
    setRoleForm({ name: role.name, description: role.description || '', permissions: [...(role.permissions || [])] });
    setRoleModal(true);
  };

  const saveUser = async () => {
    if (!userForm.full_name.trim() || (!editingUser && (!userForm.username.trim() || !userForm.password))) {
      toast.error('Username, full name, role and password are required for new users');
      return;
    }
    if (userForm.password && userForm.password.length < 6) { toast.error('Password must be at least 6 characters'); return; }
    if (!userForm.branch_id) { toast.error('Choose a branch for this user'); return; }
    const payload = {
      full_name: userForm.full_name, email: userForm.email, phone: userForm.phone,
      role_id: Number(userForm.role_id), branch_id: Number(userForm.branch_id), is_active: userForm.is_active
    };
    if (!editingUser) { payload.username = userForm.username; payload.password = userForm.password; }
    else if (userForm.password) { payload.password = userForm.password; }
    setSaving(true);
    try {
      if (editingUser) {
        await api.put(`/users/${editingUser.id}`, payload);
        toast.success('User updated');
        if (editingUser.id === currentUser?.id) await refreshAuth();
      } else {
        await api.post('/users', payload);
        toast.success('User created');
      }
      setUserModal(false);
      loadUsers();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const saveRole = async () => {
    if (!roleForm.name.trim()) { toast.error('Role name is required'); return; }
    setSaving(true);
    try {
      const payload = { name: roleForm.name, description: roleForm.description, permissions: roleForm.permissions };
      if (editingRole) {
        await api.put(`/roles/${editingRole.id}`, payload);
        toast.success('Role updated');
        if (editingRole.id === currentUser?.roleId) await refreshAuth();
      } else {
        await api.post('/roles', payload);
        toast.success('Role created');
      }
      setRoleModal(false);
      loadRoles();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const performDelete = async () => {
    if (!confirm) return;
    try {
      const res = await api.del(`/${confirm.type}s/${confirm.item.id}`);
      toast.success(res.message || `${confirm.type} removed`);
      setConfirm(null);
      if (confirm.type === 'user') loadUsers(); else loadRoles();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const togglePermission = (permission) => {
    setRoleForm((current) => {
      const perms = current.permissions;
      if (permission === '*') return { ...current, permissions: perms.includes('*') ? [] : ['*'] };
      const withoutAll = perms.filter((item) => item !== '*');
      return {
        ...current,
        permissions: withoutAll.includes(permission)
          ? withoutAll.filter((item) => item !== permission)
          : [...withoutAll, permission]
      };
    });
  };

  const filteredUsers = users.filter((user) => (
    !search || `${user.username} ${user.full_name || ''} ${user.email || ''}`.toLowerCase().includes(search.toLowerCase())
  ));

  return (
    <div className="page">
      <div className="page-header">
        <div><h1>Users & Roles</h1><p className="muted">Manage staff accounts and their permissions.</p></div>
      </div>
      <div className="tabs">
        <button className={`tab ${tab === 'users' ? 'tab-active' : ''}`} onClick={() => setTab('users')}><UserCog size={16} /> Users</button>
        <button className={`tab ${tab === 'roles' ? 'tab-active' : ''}`} onClick={() => setTab('roles')}><Shield size={16} /> Roles</button>
      </div>

      {loading ? (
        <div className="card panel-loading"><Spinner label="Loading…" /></div>
      ) : tab === 'users' ? (
        <div className="card">
          <div className="filters-bar">
            <div className="input-with-icon search-input"><Search size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search users…" /></div>
            {has('users.write') && <button className="btn btn-primary" onClick={openNewUser}><Plus size={16} /> New user</button>}
          </div>
          {filteredUsers.length === 0 ? <EmptyState icon={UserCog} title="No users found" /> : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Username</th><th>Full name</th><th>Role</th><th>Branch</th><th>Contact</th><th>Last login</th><th>Status</th><th className="text-right">Actions</th></tr></thead>
                <tbody>
                  {filteredUsers.map((user) => {
                    const isSelf = Number(user.id) === Number(currentUser?.id);
                    return (
                      <tr key={user.id}>
                        <td className="mono"><strong>{user.username}</strong>{isSelf && <span className="badge badge-info self-badge">You</span>}</td>
                        <td>{user.full_name}</td>
                        <td><span className="badge badge-muted">{roleLabel(user.role_name || user.role)}</span></td>
                        <td>{user.branch_name || '—'}</td>
                        <td>{user.email || user.phone || '—'}</td>
                        <td>{formatDateTime(user.last_login_at)}</td>
                        <td><StatusBadge status={user.is_active ? 'ACTIVE' : 'INACTIVE'} /></td>
                        <td className="text-right">
                          <div className="row-actions">
                            {has('users.write') && (
                              <button className="btn btn-icon" title="Edit" onClick={() => openEditUser(user)}><Pencil size={16} /></button>
                            )}
                            {has('users.write') && !isSelf && (
                              <button className="btn btn-icon danger-icon" title="Deactivate" onClick={() => setConfirm({ type: 'user', item: user })}><Trash2 size={16} /></button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="card">
          <div className="filters-bar">
            <div><h2>Roles</h2><p className="muted">System roles cannot be deleted.</p></div>
            {has('roles.write') && <button className="btn btn-primary" onClick={openNewRole}><Plus size={16} /> New role</button>}
          </div>
          {roles.length === 0 ? <EmptyState icon={Shield} title="No roles found" /> : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Role</th><th>Description</th><th>Users</th><th>Permissions</th><th>Type</th><th className="text-right">Actions</th></tr></thead>
                <tbody>
                  {roles.map((role) => {
                    const isSelf = Number(role.id) === Number(currentUser?.roleId);
                    return (
                      <tr key={role.id}>
                        <td><strong>{roleLabel(role.name)}</strong>{isSelf && <span className="badge badge-info self-badge">Your role</span>}</td>
                        <td>{role.description || '—'}</td>
                        <td>{role.user_count || 0}</td>
                        <td>{(role.permissions || []).includes('*') ? 'All' : (role.permissions || []).length}</td>
                        <td>{role.is_system ? <span className="badge badge-muted">System</span> : <span className="badge badge-success">Custom</span>}</td>
                        <td className="text-right">
                          <div className="row-actions">
                            {has('roles.write') && <button className="btn btn-icon" title="Edit" onClick={() => openEditRole(role)}><Pencil size={16} /></button>}
                            {has('roles.write') && !role.is_system && !isSelf && (
                              <button className="btn btn-icon danger-icon" title="Delete" onClick={() => setConfirm({ type: 'role', item: role })}><Trash2 size={16} /></button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <Modal
        open={userModal}
        onClose={() => setUserModal(false)}
        title={editingUser ? `Edit ${editingUser.username}` : 'New user'}
        size="md"
        footer={<><button className="btn btn-ghost" onClick={() => setUserModal(false)}>Cancel</button><button className="btn btn-primary" onClick={saveUser} disabled={saving}>{saving ? 'Saving…' : 'Save user'}</button></>}
      >
        <div className="form-grid">
          <label className="field"><span>Username</span><input value={userForm.username} disabled={Boolean(editingUser)} onChange={(event) => setUserForm((current) => ({ ...current, username: event.target.value }))} /></label>
          <label className="field"><span>Full name *</span><input value={userForm.full_name} onChange={(event) => setUserForm((current) => ({ ...current, full_name: event.target.value }))} /></label>
          <label className="field"><span>Email</span><input type="email" value={userForm.email} onChange={(event) => setUserForm((current) => ({ ...current, email: event.target.value }))} /></label>
          <label className="field"><span>Phone</span><input value={userForm.phone} onChange={(event) => setUserForm((current) => ({ ...current, phone: event.target.value }))} /></label>
          <label className="field"><span>Role</span><select value={userForm.role_id} disabled={Boolean(editingUser && editingUser.id === currentUser?.id)} onChange={(event) => setUserForm((current) => ({ ...current, role_id: event.target.value }))}><option value="">— Choose —</option>{roles.map((role) => <option key={role.id} value={role.id}>{roleLabel(role.name)}</option>)}</select></label>
          <label className="field"><span>Branch</span><select value={userForm.branch_id} onChange={(event) => setUserForm((current) => ({ ...current, branch_id: event.target.value }))}><option value="">— Choose —</option>{branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</select></label>
          <label className="field"><span>{editingUser ? 'Reset password (optional)' : 'Password *'}</span><div className="input-with-icon"><KeyRound size={16} /><input type="password" value={userForm.password} onChange={(event) => setUserForm((current) => ({ ...current, password: event.target.value }))} placeholder="At least 6 characters" /></div></label>
          <div className="field field-full">
            <label className="check-inline">
              <input type="checkbox" checked={userForm.is_active} disabled={Boolean(editingUser && editingUser.id === currentUser?.id)} onChange={(event) => setUserForm((current) => ({ ...current, is_active: event.target.checked }))} />
              Active account
            </label>
            {editingUser && editingUser.id === currentUser?.id && <small className="muted">You cannot deactivate or change your own role here.</small>}
          </div>
        </div>
      </Modal>

      <Modal
        open={roleModal}
        onClose={() => setRoleModal(false)}
        title={editingRole ? `Edit role: ${editingRole.name}` : 'New role'}
        size="lg"
        footer={<><button className="btn btn-ghost" onClick={() => setRoleModal(false)}>Cancel</button><button className="btn btn-primary" onClick={saveRole} disabled={saving}>{saving ? 'Saving…' : 'Save role'}</button></>}
      >
        <div className="form-grid">
          <label className="field"><span>Name *</span><input value={roleForm.name} onChange={(event) => setRoleForm((current) => ({ ...current, name: event.target.value }))} /></label>
          <label className="field"><span>Description</span><input value={roleForm.description} onChange={(event) => setRoleForm((current) => ({ ...current, description: event.target.value }))} /></label>
        </div>
        <h3 className="section-title">Permissions</h3>
        <label className="check-inline all-permissions">
          <input type="checkbox" checked={roleForm.permissions.includes('*')} onChange={() => togglePermission('*')} />
          <strong>All permissions (*)</strong>
        </label>
        {groupPermissions(availablePermissions).map((group) => (
          <div className="permission-group" key={group.name}>
            <h4>{group.name}</h4>
            <div className="permission-grid">
              {group.items.map((permission) => (
                <label className="check-inline" key={permission}>
                  <input type="checkbox" checked={roleForm.permissions.includes(permission)} onChange={() => togglePermission(permission)} />
                  {permission}
                </label>
              ))}
            </div>
          </div>
        ))}
        {editingRole && editingRole.id === currentUser?.roleId && roleForm.permissions.length === 0 && (
          <div className="form-error">Your own role must keep at least one permission.</div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(confirm)}
        title={confirm?.type === 'user' ? 'Deactivate user' : 'Delete role'}
        message={confirm?.type === 'user'
          ? `Deactivate “${confirm?.item?.username || ''}”? They will no longer be able to sign in.`
          : `Delete role “${confirm?.item?.name || ''}”? Roles assigned to users cannot be deleted.`}
        confirmLabel={confirm?.type === 'user' ? 'Deactivate' : 'Delete'}
        danger
        onCancel={() => setConfirm(null)}
        onConfirm={performDelete}
      />
    </div>
  );
}
