import { db } from 'hatchable';
export const access = 'user';
export const methods = ['GET'];
export default async function(req,res){
 const r=await db.query("SELECT m.id,m.score,m.factors,m.status,l.item_name AS lost_name,f.item_name AS found_name,l.user_id AS lost_user,f.user_id AS found_user,m.verification_questions,l.is_demo AS lost_demo,f.is_demo AS found_demo FROM matches m JOIN items l ON l.id=m.lost_id JOIN items f ON f.id=m.found_id WHERE (l.user_id=$1 OR f.user_id=$1) AND m.status NOT IN ('rejected') ORDER BY m.score DESC,m.created_at DESC LIMIT 100",[req.user.id]);
 const matches=r.rows.map(x=>({
  id:x.id,score:x.score,factors:x.factors,status:x.status,lost_name:x.lost_name,found_name:x.found_name,
  can_claim:x.lost_user===req.user.id&&x.status==='candidate',
  verification_questions:x.lost_user===req.user.id&&x.status==='candidate'?x.verification_questions:[],
  lost_demo:x.lost_demo,found_demo:x.found_demo,
  claim_state:x.status==='review'?'Your request is with campus staff. They are checking it.':x.status==='approved'?'Your request is approved. Campus staff will arrange collection.':x.status==='recovered'?'Your item has been returned. This report is complete.':x.lost_user===req.user.id?'Answer a few questions to help confirm this item is yours.':'The person who reported the lost item still needs to check this possible match.',
  explanation:'This item looks similar based on its type, description, colour, place and date. This is only a suggestion. Campus staff will check ownership before the item is returned.'
 }));
 res.json({matches});
}