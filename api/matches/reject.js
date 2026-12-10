import { db } from 'hatchable';
export const access = 'user';
export const methods = ['POST'];
export default async function(req,res){
 const id=Number(req.body?.match_id);
 if(!id)return res.status(400).json({error:'Match id required.'});
 const r=(await db.query("SELECT m.id,m.status,l.id AS lost_id,f.id AS found_id FROM matches m JOIN items l ON l.id=m.lost_id JOIN items f ON f.id=m.found_id WHERE m.id=$1 AND (l.user_id=$2 OR f.user_id=$2)",[id,req.user.id])).rows[0];
 if(!r)return res.status(404).json({error:'Match not found.'});
 if(!['candidate','review'].includes(r.status))return res.status(409).json({error:'This match can no longer be dismissed.'});
 await db.query("UPDATE matches SET status='rejected' WHERE id=$1 AND status IN ('candidate','review')",[id]);
 await db.query("UPDATE ownership_claims SET status='rejected' WHERE match_id=$1 AND status='pending'",[id]);
 await db.query(`UPDATE items i SET status='open'
  WHERE i.id IN ($1,$2) AND i.status='matched'
  AND NOT EXISTS (
   SELECT 1 FROM matches m WHERE (m.lost_id=i.id OR m.found_id=i.id) AND m.status<>'rejected'
  )`,[r.lost_id,r.found_id]);
 res.json({ok:true});
}