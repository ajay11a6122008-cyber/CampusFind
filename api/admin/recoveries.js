import { db, config } from 'hatchable';
import { requireCampusStaff } from 'lib/campus-auth.js';
export const access = 'user';
export const methods = ['GET'];
export default async function(req,res){
 const role=await requireCampusStaff(req,res,config,db);if(!role)return;
 const r=await db.query("SELECT r.id,r.match_id,r.handover_location,r.status,r.created_at,l.item_name AS lost_item,f.item_name AS found_item FROM recoveries r JOIN matches m ON m.id=r.match_id JOIN items l ON l.id=m.lost_id JOIN items f ON f.id=m.found_id WHERE r.status='approved' ORDER BY r.created_at ASC LIMIT 100");
 res.json({recoveries:r.rows,role});
}
