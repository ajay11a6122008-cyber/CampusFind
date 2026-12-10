const splitEmails = value => String(value || '').split(/[;,\n]/).map(x => x.trim().toLowerCase()).filter(Boolean);

export async function campusRole(req, config, db) {
  const email = String(req.user?.email || '').trim().toLowerCase();
  if (!email) return null;
  let admins = [], staff = [];
  try { admins = splitEmails(await config.get('CAMPUS_ADMIN_EMAILS')); } catch (_) {}
  try { staff = splitEmails(await config.get('CAMPUS_STAFF_EMAILS')); } catch (_) {}
  if (admins.includes(email)) return 'admin';
  try {
    const r = await db.query('SELECT role FROM campus_roles WHERE email=$1 LIMIT 1', [email]);
    if (r.rows[0]?.role === 'admin') return 'admin';
    if (r.rows[0]?.role === 'staff') return 'staff';
  } catch (_) {}
  if (staff.includes(email)) return 'staff';
  return null;
}

export async function requireCampusStaff(req, res, config, db, adminOnly = false) {
  const role = await campusRole(req, config, db);
  if (!role || (adminOnly && role !== 'admin')) {
    res.status(403).json({
      error: 'campus_staff_access_required',
      message: adminOnly
        ? 'This action requires a campus administrator. Ask the project owner to add the first admin email in Hatchable Setup.'
        : 'This page is for authorised campus staff. Ask the campus administrator to add your verified email.'
    });
    return null;
  }
  return role;
}
