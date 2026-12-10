import { db, config } from 'hatchable';
import { requireCampusStaff } from 'lib/campus-auth.js';
export const access = 'user';
export const methods = ['GET'];
export default async function(req,res){
 const role=await requireCampusStaff(req,res,config,db);if(!role)return;
 const r=await db.query('SELECT id,item_id,match_id,agent_name,status,details,created_at FROM agent_runs ORDER BY created_at DESC LIMIT 100');
 res.json({runs:r.rows,role});
}
