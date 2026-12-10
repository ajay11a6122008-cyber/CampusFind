import { db, storage } from 'hatchable';
export const access = 'scheduler';
export const methods = ['POST'];
export default async function(req,res){
 if(req.headers['x-hatchable-trigger']!=='user-deleting')return res.status(403).json({error:'Platform-invoked only.'});
 const user=req.body?.user||{},userId=String(user.id||''),email=String(user.email||'').trim().toLowerCase();
 const mode=req.body?.mode==='anonymize'?'anonymize':'delete';
 if(!userId)return res.status(400).json({error:'Missing deleted-user identity.'});
 const items=(await db.query('SELECT id,image_key FROM items WHERE user_id=$1',[userId])).rows;
 for(const row of items)if(row.image_key)await storage.del(row.image_key);
 const anonymisedId='deleted:'+userId;
 const common=[
  {sql:'DELETE FROM notifications WHERE user_id=$1',params:[userId]},
  {sql:'DELETE FROM profiles WHERE user_id=$1',params:[userId]}
 ];
 if(email)common.push({sql:'DELETE FROM campus_roles WHERE email=$1',params:[email]});
 const redactAgentDetails=`UPDATE agent_runs SET details='{"redacted":true}'::jsonb
  WHERE item_id IN (SELECT id FROM items WHERE user_id=$1)
     OR match_id IN (SELECT m.id FROM matches m JOIN items i ON (i.id=m.lost_id OR i.id=m.found_id) WHERE i.user_id=$1)`;
 if(mode==='anonymize'){
  await db.transaction([
   {sql:redactAgentDetails,params:[userId]},
   {sql:`UPDATE items SET user_id=$2,image_key=NULL,image_analysis='{}'::jsonb,
    vision_status=CASE WHEN image_key IS NULL THEN vision_status ELSE 'removed' END
    WHERE user_id=$1`,params:[userId,anonymisedId]},
   {sql:'DELETE FROM item_secrets WHERE user_id=$1',params:[userId]},
   {sql:"UPDATE ownership_claims SET claimant_id=$2,answer='[removed after account anonymisation]',admin_note='' WHERE claimant_id=$1",params:[userId,anonymisedId]},
   {sql:'UPDATE recoveries SET approved_by=$2 WHERE approved_by=$1',params:[userId,anonymisedId]},
   ...common
  ]);
  return res.json({ok:true,mode,anonymised_reports:items.length,images_removed:items.filter(x=>x.image_key).length,cleaned:['private item notes','claim answers and staff notes','notifications','profile','staff access','agent details']});
 }
 await db.transaction([
  {sql:redactAgentDetails,params:[userId]},
  {sql:'DELETE FROM ownership_claims WHERE claimant_id=$1',params:[userId]},
  {sql:'DELETE FROM items WHERE user_id=$1',params:[userId]},
  ...common
 ]);
 res.json({ok:true,mode,deleted_reports:items.length,images_removed:items.filter(x=>x.image_key).length,cleaned:['items and dependent matches/recoveries/private notes','claims submitted on other users reports','notifications','profile','staff access','agent details']});
}