import { db, config } from 'hatchable';
import { requireCampusStaff } from 'lib/campus-auth.js';
export const access = 'user';
export const methods = ['GET'];
export default async function(req,res){
 const role=await requireCampusStaff(req,res,config,db);if(!role)return;
 const [u,l,f,m,v,r,a]=await Promise.all([db.query('SELECT count(*)::int AS n FROM users'),db.query("SELECT count(*)::int AS n FROM items WHERE report_type='lost'"),db.query("SELECT count(*)::int AS n FROM items WHERE report_type='found'"),db.query("SELECT count(*)::int AS n FROM matches"),db.query("SELECT count(*)::int AS n FROM ownership_claims WHERE status='pending'"),db.query("SELECT count(*)::int AS n FROM recoveries WHERE status='recovered'"),db.query("SELECT count(*)::int AS n FROM items WHERE status IN ('open','matched','verification','approved')")]);
 res.json({role,users:u.rows[0].n,lost:l.rows[0].n,found:f.rows[0].n,matches:m.rows[0].n,pending_verifications:v.rows[0].n,recovered:r.rows[0].n,unresolved:a.rows[0].n});
}
