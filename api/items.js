import { db, storage, ai, email } from 'hatchable';
import crypto from 'node:crypto';
import { logAgent, scoreCandidate, imageIntelligenceAgent, ownershipQuestionsAgent } from 'lib/agents.js';
import { notifyUser } from 'lib/notifications.js';
export const access = 'user';
export const methods = ['GET','POST'];
const clean=v=>typeof v==='string'?v.trim().slice(0,2000):'';
const MAX_BYTES=5*1024*1024;
const fallbackQuestions=['Describe one distinctive feature that was not included in the public description.','What is a small mark, accessory, or detail that only the owner is likely to know?','Describe when or where you last remember having this item.'];
function validImage(file){
 if(!file||!file.buffer)return false;const b=file.buffer;
 if(file.contentType==='image/jpeg')return b[0]===255&&b[1]===216&&b[2]===255;
 if(file.contentType==='image/png')return b[0]===137&&b[1]===80&&b[2]===78&&b[3]===71;
 if(file.contentType==='image/webp')return b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP';
 return false;
}
export default async function(req,res){
 const uid=req.user.id;
 if(req.method==='GET'){
  const r=await db.query('SELECT id,report_type,item_name,category,description,color,brand,location,event_date,status,created_at,is_demo,vision_status FROM items WHERE user_id=$1 ORDER BY created_at DESC LIMIT 100',[uid]);
  return res.json({items:r.rows});
 }
 const b=req.body||{},type=b.report_type,dateValue=typeof b.event_date==='string'?b.event_date:'';
 const parsedDate=/^\d{4}-\d{2}-\d{2}$/.test(dateValue)?new Date(dateValue+'T00:00:00.000Z'):null;
 if(!['lost','found'].includes(type)||!clean(b.item_name)||!clean(b.category)||!clean(b.location)||!parsedDate||!Number.isFinite(parsedDate.getTime())||parsedDate.toISOString().slice(0,10)!==dateValue)return res.status(400).json({error:'Please enter a valid item name, category, location and calendar date.'});
 const file=(req.files||[]).find(f=>f.field==='image');
 if(file&&file.buffer.length>MAX_BYTES)return res.status(413).json({error:'Photo must be 5 MB or smaller.'});
 if(file&&!validImage(file))return res.status(415).json({error:'Upload a valid JPG, PNG or WEBP photo.'});
 const privateFeatures=clean(b.distinctive_features),privateDetails=clean(b.private_details);
 await logAgent(db,null,null,'Report Processing Agent','complete',{validation:'required fields passed',report_type:type});
 let imageKey=null,vision={status:'not_submitted',analysis:{}};
 if(file){
  const ext=file.contentType==='image/png'?'png':file.contentType==='image/webp'?'webp':'jpg';
  imageKey='item-images/'+uid+'/'+crypto.randomUUID()+'.'+ext;
  await storage.put(imageKey,file.buffer,file.contentType);
  vision=String(b.category||'').toLowerCase().includes('id card')||String(b.category||'').toLowerCase().includes('identity card')?{status:'skipped_sensitive_category',analysis:{},message:'Image analysis is disabled for ID-card reports to avoid processing personal information.'}:await imageIntelligenceAgent(ai,file);
 }
 let questionPack={questions:[],status:'not_needed'};
 if(type==='lost')questionPack=await ownershipQuestionsAgent(ai,{category:b.category,item_name:b.item_name,private_details:privateDetails,distinctive_features:privateFeatures});
 const ins=await db.query('INSERT INTO items(user_id,report_type,item_name,category,description,color,brand,location,event_date,image_key,image_analysis,vision_status,verification_questions) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12,$13::jsonb) RETURNING id',[uid,type,clean(b.item_name),clean(b.category),clean(b.description),clean(b.color),clean(b.brand),clean(b.location),b.event_date,imageKey,JSON.stringify(vision.analysis||{}),vision.status,JSON.stringify(questionPack.questions||[])]);
 const id=ins.rows[0].id;
 if(privateFeatures||privateDetails)await db.query('INSERT INTO item_secrets(item_id,user_id,distinctive_features,private_details) VALUES($1,$2,$3,$4)',[id,uid,privateFeatures,privateDetails]);
 await logAgent(db,id,null,'Image Intelligence Agent',file?vision.status:'skipped',{uploaded:!!file,analysis:vision.analysis||{},message:vision.message||''});
 if(type==='lost')await logAgent(db,id,null,'Ownership Verification Agent',questionPack.status,{question_count:(questionPack.questions||[]).length,created_at_report:true});
 const item={...b,image_analysis:vision.analysis||{},image_key:imageKey,verification_questions:questionPack.questions||[]};
 const opposite=type==='lost'?'found':'lost';
 const candidates=(await db.query("SELECT id,user_id,item_name,category,description,color,brand,location,event_date,image_key,image_analysis,verification_questions,is_demo FROM items WHERE report_type=$1 AND status='open' AND id<>$2 AND user_id<>$3 ORDER BY created_at DESC LIMIT 300",[opposite,id,uid])).rows;
 let count=0;
 for(const c of candidates){
  const s=scoreCandidate(item,c);if(s.score<35)continue;
  const lostId=type==='lost'?id:c.id,foundId=type==='found'?id:c.id;
  const exists=await db.query('SELECT id FROM matches WHERE lost_id=$1 AND found_id=$2',[lostId,foundId]);if(exists.rows.length)continue;
  const lostItem=type==='lost'?item:c;
  const questions=Array.isArray(lostItem.verification_questions)&&lostItem.verification_questions.length?lostItem.verification_questions:fallbackQuestions;
  const mr=await db.query('INSERT INTO matches(lost_id,found_id,score,factors,verification_questions) VALUES($1,$2,$3,$4::jsonb,$5::jsonb) RETURNING id',[lostId,foundId,s.score,JSON.stringify(s.factors),JSON.stringify(questions)]);
  const matchId=mr.rows[0].id;
  await db.query("UPDATE items SET status='matched' WHERE id IN ($1,$2)",[lostId,foundId]);
  await logAgent(db,id,matchId,'Ownership Verification Agent',questions.length?'complete':'fallback',{question_count:questions.length});
  const otherUser=c.user_id;
  const myNotice=await notifyUser(db,email,uid,'A possible match was found for '+clean(b.item_name)+'. Sign in to review it and complete ownership verification.','Possible item match found');
  let otherNotice={in_app:false,email_sent:false};
  if(otherUser!==uid&&otherUser!=='demo-seed')otherNotice=await notifyUser(db,email,otherUser,'A possible match was found for an item you reported. Sign in to review it.','Possible item match found');
  await logAgent(db,id,matchId,'Notification Agent','complete',{claimant_notice:myNotice,other_reporter_notice:otherNotice});
  count++;
 }
 await logAgent(db,id,null,'Matching Detective Agent','complete',{candidate_count:candidates.length,matches_created:count});
 await logAgent(db,id,null,'Recovery Coordination Agent','monitoring',{status:count?'matched':'open',next_step:'Await ownership claim and authorised staff review'});
 await db.query('INSERT INTO profiles(user_id) VALUES($1) ON CONFLICT(user_id) DO NOTHING',[uid]);
 res.status(201).json({id,possible_matches:count,vision_status:vision.status,vision_message:vision.message||null,verification_question_status:questionPack.status,matching_mode:'weighted candidate ranking: visual descriptor similarity 30%, description 25%, category 15%, colour/brand 10%, location 10%, time 10%; weights are renormalised when no image descriptor is available',note:'A match score is not proof of ownership; authorised staff must approve handover.'});
}
