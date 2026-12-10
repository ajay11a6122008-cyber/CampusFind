import { db, email } from 'hatchable';
import { notifyUser } from 'lib/notifications.js';
import { logAgent } from 'lib/agents.js';
export const access = 'user';
export const methods = ['POST'];
export default async function(req,res){
 const id=Number(req.body?.match_id),answer=typeof req.body?.answer==='string'?req.body.answer.trim().slice(0,1500):'';
 if(!id||answer.length<4)return res.status(400).json({error:'Please provide answers to the ownership questions.'});
 const m=(await db.query('SELECT m.id,m.status,l.user_id AS lost_user,f.user_id AS found_user FROM matches m JOIN items l ON l.id=m.lost_id JOIN items f ON f.id=m.found_id WHERE m.id=$1',[id])).rows[0];
 if(!m||(m.lost_user!==req.user.id&&m.found_user!==req.user.id))return res.status(404).json({error:'Match not found.'});
 if(m.lost_user!==req.user.id)return res.status(403).json({error:'Only the person who reported the lost item can submit the ownership claim.'});
 const claim=await db.query(`
  WITH reserved AS (
   UPDATE matches SET status='review' WHERE id=$1 AND status='candidate' RETURNING id
  )
  INSERT INTO ownership_claims(match_id,claimant_id,answer,status)
  SELECT id,$2,$3,'pending' FROM reserved RETURNING id
 `,[id,req.user.id,answer]);
 if(!claim.rows.length)return res.status(409).json({error:'A claim has already been submitted for this match, or it is no longer available.'});
 if(m.found_user!=='demo-seed')await notifyUser(db,email,m.found_user,'An ownership claim has been submitted for an item you reported finding. Campus staff will review it.','Ownership verification requested');
 await logAgent(db,null,id,'Ownership Verification Agent','submitted_for_staff_review',{answer_received:true});
 res.status(201).json({ok:true,status:'pending_staff_review'});
}