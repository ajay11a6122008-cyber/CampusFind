import { db, email, config } from 'hatchable';
import { notifyUser } from 'lib/notifications.js';
import { requireCampusStaff } from 'lib/campus-auth.js';
export const access = 'user';
export const methods = ['GET','POST'];
export default async function(req,res){
 const role=await requireCampusStaff(req,res,config,db);if(!role)return;
 if(req.method==='GET'){
  const r=await db.query("SELECT v.id,v.match_id,v.claimant_id,v.answer,v.status,v.created_at,l.item_name AS lost_item,f.item_name AS found_item,l.location AS lost_location,f.location AS found_location,s.distinctive_features,s.private_details FROM ownership_claims v JOIN matches m ON m.id=v.match_id JOIN items l ON l.id=m.lost_id JOIN items f ON f.id=m.found_id LEFT JOIN item_secrets s ON s.item_id=l.id WHERE v.status='pending' AND m.status='review' ORDER BY v.created_at ASC LIMIT 100");
  return res.json({reviews:r.rows,role});
 }
 const id=Number(req.body?.verification_id),decision=req.body?.decision;
 if(!id||!['approved','rejected'].includes(decision))return res.status(400).json({error:'Choose an approval decision.'});
 const v=(await db.query("SELECT v.id,v.match_id,v.claimant_id,m.lost_id,m.found_id,l.user_id AS lost_user,f.user_id AS found_user FROM ownership_claims v JOIN matches m ON m.id=v.match_id JOIN items l ON l.id=m.lost_id JOIN items f ON f.id=m.found_id WHERE v.id=$1 AND v.status='pending' AND m.status='review'",[id])).rows[0];
 if(!v)return res.status(404).json({error:'Pending verification not found.'});
 const updated=await db.query("UPDATE ownership_claims SET status=$1,admin_note=$2 WHERE id=$3 AND status='pending' RETURNING id",[decision,String(req.body?.note||'').slice(0,500),id]);
 if(!updated.rows.length)return res.status(409).json({error:'This claim has already been reviewed.'});
 await db.query('UPDATE matches SET status=$1 WHERE id=$2 AND status=\'review\'',[decision==='approved'?'approved':'rejected',v.match_id]);
 if(decision==='approved'){
  await db.query("INSERT INTO recoveries(match_id,approved_by,handover_location,status) VALUES($1,$2,$3,'approved')",[v.match_id,String(req.user.id),String(req.body?.handover_location||'Campus lost-and-found desk').slice(0,200)]);
  await db.query("UPDATE items SET status='approved' WHERE id IN ($1,$2)",[v.lost_id,v.found_id]);
 }else{
  await db.query(`UPDATE items i SET status='open'
   WHERE i.id IN ($1,$2) AND i.status='matched'
   AND NOT EXISTS (
    SELECT 1 FROM matches m WHERE (m.lost_id=i.id OR m.found_id=i.id) AND m.status<>'rejected'
   )`,[v.lost_id,v.found_id]);
 }
 const recipients=[...new Set([v.claimant_id,v.found_user])];
 for(const userId of recipients){if(userId!=='demo-seed')await notifyUser(db,email,userId,decision==='approved'?'Ownership claim approved. Campus staff will coordinate a safe handover.':'Ownership claim not approved. Please contact authorised campus staff for assistance.',decision==='approved'?'Ownership claim approved':'Ownership claim update');}
 await db.query('INSERT INTO agent_runs(match_id,agent_name,status,details) VALUES($1,$2,$3,$4::jsonb)',[v.match_id,'Recovery Coordination Agent',decision,JSON.stringify({handover_location:String(req.body?.handover_location||'Campus lost-and-found desk').slice(0,200),reviewed_by_role:role})]);
 res.json({ok:true,status:decision,role});
}