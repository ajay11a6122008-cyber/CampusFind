import { db, email, config } from 'hatchable';
import { notifyUser } from 'lib/notifications.js';
import { requireCampusStaff } from 'lib/campus-auth.js';
export const access = 'user';
export const methods = ['POST'];
export default async function(req,res){
 const role=await requireCampusStaff(req,res,config,db);if(!role)return;
 const id=Number(req.body?.match_id);if(!id)return res.status(400).json({error:'Match id required.'});
 const r=(await db.query("SELECT id,lost_id,found_id FROM matches WHERE id=$1 AND status='approved'",[id])).rows[0];
 if(!r)return res.status(404).json({error:'Approved handover not found.'});
 await db.query("UPDATE recoveries SET status='recovered',recovered_at=now() WHERE match_id=$1",[id]);
 await db.query("UPDATE matches SET status='recovered' WHERE id=$1",[id]);
 await db.query("UPDATE items SET status='recovered' WHERE id IN ($1,$2)",[r.lost_id,r.found_id]);
 const u=(await db.query('SELECT DISTINCT user_id FROM items WHERE id IN ($1,$2)',[r.lost_id,r.found_id])).rows;
 for(const x of u){if(x.user_id!=='demo-seed')await notifyUser(db,email,x.user_id,'Campus staff confirmed the item recovery. This report is now closed.','Item recovered');}
 await db.query('INSERT INTO agent_runs(match_id,agent_name,status,details) VALUES($1,$2,$3,$4::jsonb)',[id,'Recovery Coordination Agent','recovered',JSON.stringify({confirmed_by:String(req.user.id),reviewer_role:role})]);
 res.json({ok:true,status:'recovered',role});
}
